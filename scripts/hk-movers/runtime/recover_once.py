#!/usr/bin/python3
"""One recovery pass. It does not publish and it does not kill OpenD.

A reboot leaves OpenD and the supervisor absent. This pass starts one
FutuOpenD in a tmux PTY when no OpenD process exists and both ports are
closed, runs the console login once when the pane asks for the account and
the quote check says not logged in, and starts the existing daemon once
when ``qot_logined`` is true. ``start_opend.sh`` is never used.

Auth failure and a verify-code prompt stick until a person clears the state
file. A quote-check timeout before login is not a login. Credentials are
the process environment. They are not arguments.

The process that runs this file is system Python. The SDK lives in
``.venv`` and was absent after the box replace, so a caller that starts
with that interpreter never reaches this file and cannot write an alert.
This pass does not create the venv. It names the pin ``futu-api==10.12.7208``
in a ``missing_deps`` event. ``updated_at_hkt`` is the collector start, and
``quote_as_of`` stays unknown.

``--run`` is required. Nothing in this repository starts the outside caller.
"""

from __future__ import annotations

import argparse
import fcntl
import json
import os
import socket
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import opend_console_login as console_login  # noqa: E402
import opend_login  # noqa: E402
import recover  # noqa: E402
import runtime_guard  # noqa: E402

OPEND_DIR = "/workspace/futu/opend/current"
DAEMON = "/workspace/futu/hk-movers/daemon.sh"
CONF_NAME = "recover-tmux.conf"
OPEND_TMUX_WIDTH = 200
OPEND_TMUX_HEIGHT = 50
ACCOUNT_PROMPT = "Please enter account"
PIN = "futu-api==10.12.7208"
SYSTEM_PYTHON = "/usr/bin/python3"
LOGIN_BLOCK = ("auth_failed", "auth_challenge", "login_stopped", "authmaterialmissing")

# Alerts that can be nothing more than OpenD reconnecting or the host resuming from a pause. They wake
# the webhook only after the same trouble is seen on consecutive passes (see ``debounce``). Everything else
# that starts with ``alert_`` (sticky auth stops, missing SDK or binary, protocol stops) needs a person
# and notifies at once, so the login safety rules are unchanged.
TRANSIENT_ACTIONS = (
    "alert_account_prompt_missing",
    "alert_qot_unconfirmed",
    "alert_opend_stuck",
    "alert_port_busy",
    "alert_stale_while_supervisor_running",
)
# A snapshot younger than this is not a stale alert yet: the page itself only flags 10 minutes. One slow or
# retried collect, or the first pass after a host pause, must not look like an outage.
STALE_ALERT_AGE = 600
DEBOUNCE_PASSES = 2
DEBOUNCE_IN_WINDOW_S = 240
DEBOUNCE_OUT_OF_WINDOW_S = 1800
# Passes further apart than this are not consecutive: the host was paused or the timer did not run.
STREAK_MAX_GAP_S = 450
# Before a pass settles on a transient alert it looks again, so a 2-4 s OpenD reconnect is gone by then.
SETTLE_RETRIES = 2
SETTLE_DELAY_S = 15


def opend_pty_command(runtime_dir, opend_dir=OPEND_DIR):
    conf = str(Path(runtime_dir) / CONF_NAME)
    inner = (
        "sleep 0.4; exec ./FutuOpenD -lang=en -api_ip=127.0.0.1 "
        "-api_port=11111 -telnet_ip=127.0.0.1 -telnet_port=22222"
    )
    return [
        "tmux", "-f", conf, "new-session", "-d", "-s", "opend",
        "-x", str(OPEND_TMUX_WIDTH), "-y", str(OPEND_TMUX_HEIGHT),
        "-c", opend_dir, inner,
    ]


def login_command(runtime_dir, sdk_python, helper_python=SYSTEM_PYTHON):
    return [
        helper_python, str(Path(runtime_dir) / "opend_console_login.py"),
        "--session", "opend",
        "--api-port", "11111",
        "--python", sdk_python,
        "--transcript", str(Path(runtime_dir) / "login-transcript.txt"),
        "--outcome", str(Path(runtime_dir) / "last_login_outcome.txt"),
        "--qot-timeout", "20",
    ]


def auth_material_from_env(env):
    """True only when both variables are already in this process. No file is read."""
    account = env.get("FUTU_LOGIN_ACCOUNT") or ""
    password = env.get("FUTU_LOGIN_PWD") or ""
    if not account or not password:
        return False
    if any(char in account or char in password for char in ("\n", "\r")):
        return False
    return True


def read_pin(text):
    """The one direct pin. Other lines are comments or not this package."""
    for line in (text or "").splitlines():
        item = line.strip()
        if item.startswith("futu-api=="):
            return item
    return ""


def bootstrap_command(system_python, venv_dir, requirements):
    """How a person would recreate the SDK. This pass does not run it."""
    venv_python = str(Path(venv_dir) / "bin" / "python")
    return [
        [system_python, "-m", "venv", venv_dir],
        [venv_python, "-m", "pip", "install", "--index-url", "https://pypi.org/simple", "-r", requirements],
    ]


def supervisor_command():
    return ["setsid", "nohup", "bash", DAEMON]


LOGIN_ENV_KEYS = ("FUTU_LOGIN_ACCOUNT", "FUTU_LOGIN_PWD")


def spawn_env(argv, env):
    """The OpenD process does not need the login variables. The helper does."""
    if argv[:1] == ["tmux"]:
        return {key: value for key, value in env.items() if key not in LOGIN_ENV_KEYS}
    return dict(env)


def daemon_log_path(runtime_dir):
    """Append daemon output here. This is not ``/dev/null``."""
    return Path(runtime_dir) / "daemon.log"


def port_flags(world):
    """Individual ports. A combined listening flag hides one busy port."""
    if "api_open" in world or "telnet_open" in world:
        return bool(world.get("api_open")), bool(world.get("telnet_open"))
    both = bool(world.get("opend_listening"))
    return both, both


def port_busy_reason(api_open, telnet_open):
    if api_open and telnet_open:
        return "ports_busy_unowned"
    if api_open:
        return "api_busy"
    return "telnet_busy"


def recovery_decision(previous_state, previous_collected_at, fresh):
    """One event when stale or missing becomes fresh, or a newer non-stale stamp.

    A healthy stamp that was already fresh returns nothing.
    """
    if previous_state not in ("stale_trading", "missing"):
        return None
    collected = fresh.get("collected_at") or ""
    newer = bool(previous_collected_at and collected and collected > previous_collected_at)
    if fresh["state"] == "fresh":
        reason = "stale_to_fresh" if previous_state == "stale_trading" else "missing_to_fresh"
    elif newer and fresh["state"] not in ("stale_trading", "missing"):
        reason = previous_state + "_to_newer"
    else:
        return None
    return {"action": "alert_recovered", "reason": reason, "freshness": fresh}


def plan(world):
    """Choose at most one process action. ``world`` is already observed."""
    now = world["now"]
    fresh = recover.freshness(now, world.get("stamp"), published_at=world.get("published_at"))
    sticky = world.get("sticky") or ""
    qot = world.get("qot_logined")
    base = {
        "retry": False,
        "pkill": False,
        "start_opend_sh": False,
        "freshness": fresh,
        "quote_as_of": "unknown",
        "collected_at_role": "collector_start",
        "exec": [],
        "pin": world.get("pin") or "",
    }

    def stop(action, reason, exec_cmd=None):
        decided = dict(base)
        decided["action"] = action
        decided["reason"] = reason
        decided["exec"] = list(exec_cmd or [])
        return decided

    if world.get("lock_held"):
        return stop("noop_duplicate", "recover_lock_held")
    api_open, telnet_open = port_flags(world)
    pids = list(world.get("opend_pids") or [])
    both_closed = not api_open and not telnet_open
    if both_closed and pids:
        return stop("alert_opend_stuck", "process_without_port")
    if both_closed and not world.get("binary_ready"):
        return stop("alert_opend_binary_missing", "binary_missing")
    if both_closed:
        return stop("start_opend_pty", "opend_absent", opend_pty_command(world["runtime_dir"]))
    if not pids:
        return stop("alert_port_busy", port_busy_reason(api_open, telnet_open))
    if api_open != telnet_open:
        return stop("alert_opend_stuck", "process_without_port")
    if qot is True and world.get("supervisor_running"):
        if fresh["state"] == "stale_trading":
            if recover.stale_alert_suppressed(world, fresh):
                decided = stop("noop_supervisor_running", "qot_logined")
                decided["stale_suppressed"] = True
                return decided
            if world.get("resume_grace"):
                return stop("noop_resume_grace", "post_resume_sync_retry")
            if (fresh.get("age_s") or 0) < STALE_ALERT_AGE:
                return stop("noop_stale_grace", "supervisor_already_running")
            return stop("alert_stale_while_supervisor_running", "supervisor_already_running")
        return stop("noop_supervisor_running", "qot_logined")
    if qot is True:
        return stop("start_supervisor_once", "qot_logined", supervisor_command())
    if not world.get("interpreter_ready"):
        return stop("alert_missing_deps", "venv_missing")
    if sticky in LOGIN_BLOCK:
        return stop("alert_" + sticky, sticky)
    if sticky == "qot_unconfirmed":
        return stop("alert_qot_unconfirmed", world.get("qot_reason") or "qot_unconfirmed")
    if world.get("qot_reason") == "bad_output":
        return stop("alert_qot_unconfirmed", "bad_output")
    delay = recover.backoff_delay(world.get("fails") or 0)
    last = world.get("last_attempt_at")
    if delay and last is not None and (now - last).total_seconds() < delay:
        return stop("noop_backoff", "backoff")
    prompt = (world.get("pane_prompt") or "").strip()
    if prompt != ACCOUNT_PROMPT:
        return stop("alert_account_prompt_missing", "account_prompt_missing")
    if qot is None and world.get("qot_reason") not in ("qot_not_logined", "constructor_timeout", None, ""):
        return stop("alert_qot_unconfirmed", world.get("qot_reason") or "qot_unconfirmed")
    return stop(
        "login_once", "account_prompt",
        login_command(
            world["runtime_dir"],
            world.get("python") or "python3",
            world.get("helper_python") or SYSTEM_PYTHON,
        ),
    )


def apply_login_result(world, code):
    """What the next observation should remember after one console login."""
    nxt = dict(world)
    nxt["fails"] = (world.get("fails") or 0) + 1
    nxt["last_attempt_at"] = world["now"]
    if code == 0:
        nxt["fails"] = 0
        nxt["sticky"] = ""
        nxt["qot_logined"] = True
        nxt["qot_reason"] = "qot_logined"
    elif code == 2:
        nxt["sticky"] = "auth_challenge"
    elif code == 3:
        nxt["sticky"] = "auth_failed"
    elif code == 8:
        nxt["sticky"] = "qot_unconfirmed"
        nxt["qot_logined"] = None
        nxt["qot_reason"] = "qot_unconfirmed"
    elif nxt["fails"] >= 3:
        nxt["sticky"] = "login_stopped"
    return nxt


def emit_event(previous, decision, now, stamp_text):
    return recover.next_alert(previous, decision, now, stamp_text)


def _annotate(event, world, reason):
    event["reason"] = reason
    event["quote_as_of"] = "unknown"
    event["collected_at_role"] = "collector_start"
    event["pin"] = world.get("pin") or ""
    return event


def format_event_line(event):
    pin = event.get("pin") or ""
    pin_bit = (" pin=" + pin) if pin else ""
    notify = "1" if event.get("notify") else "0"
    return "%s %s %s quote_as_of=unknown collected_at=collector_start notify=%s%s\n" % (
        event.get("at") or "", event.get("action") or "", event.get("reason") or "", notify, pin_bit,
    )


def state_payload(state):
    last = state.get("last_attempt_at")
    if hasattr(last, "strftime"):
        last = last.astimezone(recover.HKT).strftime("%Y-%m-%d %H:%M:%S")
    return {
        "fails": state.get("fails") or 0,
        "sticky": state.get("sticky") or "",
        "alert": state.get("alert"),
        "deps_alert": state.get("deps_alert"),
        "recovery_alert": state.get("recovery_alert"),
        "freshness_state": state.get("freshness_state") or "",
        "collected_at": state.get("collected_at") or "",
        "last_attempt_at": last or "",
        "streak": state.get("streak") or {},
        "outage_notified": bool(state.get("outage_notified")),
    }


HEALTHY_ACTIONS = ("noop_supervisor_running", "start_supervisor_once", "noop_stale_grace", "noop_resume_grace")


def _fmt(moment):
    return moment.astimezone(recover.HKT).strftime("%Y-%m-%d %H:%M:%S")


def debounce(decision, world, previous_streak):
    """Decide whether this pass may notify, and carry the streak to the next pass.

    Returns ``(notify, streak, detail)``. Only ``TRANSIENT_ACTIONS`` wait: the same trouble must be seen
    on ``DEBOUNCE_PASSES`` consecutive passes that span the debounce time, and a streak notifies once. A
    healthy pass clears the streak. A pass that is not consecutive (the host was paused, the timer
    skipped) starts it again, so the first pass after a resume can never be the second one.
    """
    now = world["now"]
    action = decision["action"]
    streak = dict(previous_streak or {})
    last = _parse_hkt(streak.get("last_at")) if streak.get("last_at") else None
    if last is not None and not 0 <= (now - last).total_seconds() <= STREAK_MAX_GAP_S:
        streak = {}
    if action not in TRANSIENT_ACTIONS or world.get("sticky"):
        if action in HEALTHY_ACTIONS:
            return False, {}, ""
        if action.startswith("alert_"):
            return True, streak, "immediate"
        return False, streak, ""
    if not streak:
        streak = {"count": 0, "first_at": _fmt(now), "notified": False}
    streak["count"] = int(streak.get("count") or 0) + 1
    streak["last_at"] = _fmt(now)
    first = _parse_hkt(streak.get("first_at")) or now
    need = DEBOUNCE_IN_WINDOW_S if decision["freshness"]["collect_window"] else DEBOUNCE_OUT_OF_WINDOW_S
    elapsed = (now - first).total_seconds()
    detail = "debounce pass=%d/%d held=%ds/%ds" % (streak["count"], DEBOUNCE_PASSES, elapsed, need)
    if streak.get("notified") or streak["count"] < DEBOUNCE_PASSES or elapsed < need:
        return False, streak, detail
    streak["notified"] = True
    return True, streak, detail


def execute(world, effects):
    """Run the one planned action. A login that returns 0 may start the daemon.

    A missing SDK still starts OpenD, and it also writes ``missing_deps``.
    Login is not attempted without the SDK or without both environment
    variables. This function does not create a venv and does not read a
    credential file.

    Only an event with ``notify=1`` is written to ``recover-events.log``, because that file is what wakes
    the outside routine. A transient trouble is written once it has lasted (``debounce``), and
    ``alert_recovered`` is written only to close an outage that was notified.
    """
    decision = plan(world)
    remembered = world
    if decision["action"] == "login_once" and not world.get("auth_material", True):
        decision = dict(decision)
        decision["action"] = "alert_authmaterialmissing"
        decision["reason"] = "authmaterialmissing"
        decision["exec"] = []
        remembered = dict(world)
        remembered["sticky"] = "authmaterialmissing"
    code = None
    if decision["exec"]:
        code = effects.spawn(decision["exec"])
    if decision["action"] == "login_once":
        remembered = apply_login_result(world, code if isinstance(code, int) else 4)
        if code == 0 and not world.get("supervisor_running"):
            effects.spawn(supervisor_command())
    event = _annotate(emit_event(
        world.get("previous_alert"), decision, world["now"],
        world.get("stamp_text") or "",
    ), world, decision["reason"])
    notify, streak, detail = debounce(decision, world, world.get("previous_streak"))
    if detail == "immediate":
        notify = not event["duplicate"]
    event["notify"] = notify
    event["debounce"] = detail if detail != "immediate" else ""
    outage_notified = bool(world.get("previous_outage_notified"))
    if notify:
        effects.write_event(event)
        outage_notified = True
    healthy = decision["action"] in HEALTHY_ACTIONS and decision["freshness"]["state"] not in ("stale_trading", "missing")
    recovery_saved = world.get("previous_recovery_alert")
    if healthy and outage_notified:
        previous_state = world.get("previous_freshness_state") or ""
        recovered = recovery_decision(
            previous_state, world.get("previous_collected_at") or "", decision["freshness"],
        ) or {"action": "alert_recovered", "reason": "outage_cleared", "freshness": decision["freshness"]}
        recovery_saved = _annotate(emit_event(
            None, recovered, world["now"], world.get("stamp_text") or "",
        ), world, recovered["reason"])
        recovery_saved["notify"] = True
        effects.write_event(recovery_saved)
        outage_notified = False
    deps_saved = None
    if not world.get("interpreter_ready") and decision["action"] != "alert_missing_deps":
        deps = _annotate(emit_event(
            world.get("previous_deps_alert"), {
                "action": "alert_missing_deps",
                "reason": "venv_missing",
                "freshness": decision["freshness"],
            }, world["now"], world.get("stamp_text") or "",
        ), world, "venv_missing")
        deps["notify"] = True
        deps_saved = deps
        if not deps["duplicate"]:
            effects.write_event(deps)
            outage_notified = True
    elif not world.get("interpreter_ready"):
        deps_saved = event
    effects.write_state(state_payload({
        "fails": remembered.get("fails") or 0,
        "sticky": remembered.get("sticky") or "",
        "alert": event,
        "deps_alert": deps_saved,
        "recovery_alert": recovery_saved,
        "freshness_state": recover.persist_freshness_state(
            world.get("previous_freshness_state"), decision,
        ),
        "collected_at": decision["freshness"].get("collected_at") or "",
        "last_attempt_at": remembered.get("last_attempt_at"),
        "streak": streak,
        "outage_notified": outage_notified,
    }))
    return decision, event


class Effects:
    def __init__(self):
        self.spawned = []
        self.events = []
        self.state = None

    def spawn(self, argv):
        self.spawned.append(list(argv))

    def write_event(self, event):
        self.events.append(dict(event))

    def write_state(self, state):
        self.state = dict(state)


def assemble(parts):
    """Build one observation from already collected facts. Touches nothing."""
    return {
        "runtime_dir": parts["runtime_dir"],
        "now": parts["now"],
        "stamp": parts.get("stamp"),
        "stamp_text": parts.get("stamp_text") or "",
        "published_at": parts.get("published_at"),
        "sync_lock_held": bool(parts.get("sync_lock_held")),
        "collect_elapsed_s": parts.get("collect_elapsed_s"),
        "api_open": bool(parts.get("api_open")),
        "telnet_open": bool(parts.get("telnet_open")),
        "opend_listening": bool(parts.get("api_open")) and bool(parts.get("telnet_open")),
        "previous_freshness_state": parts.get("previous_freshness_state") or "",
        "previous_collected_at": parts.get("previous_collected_at") or "",
        "previous_recovery_alert": parts.get("previous_recovery_alert"),
        "previous_streak": parts.get("previous_streak") or {},
        "previous_outage_notified": bool(parts.get("previous_outage_notified")),
        "opend_pids": list(parts.get("pids") or []),
        "supervisor_running": bool(parts.get("supervisor_running")),
        "binary_ready": bool(parts.get("binary_ready")),
        "interpreter_ready": bool(parts.get("interpreter_ready")),
        "pane_prompt": parts.get("pane_prompt") or "",
        "sticky": parts.get("sticky") or "",
        "qot_logined": parts.get("qot_logined"),
        "qot_reason": parts.get("qot_reason") or "",
        "fails": parts.get("fails") or 0,
        "last_attempt_at": parts.get("last_attempt_at"),
        "previous_alert": parts.get("previous_alert"),
        "python": parts.get("python") or "python3",
        "helper_python": parts.get("helper_python") or SYSTEM_PYTHON,
        "pin": parts.get("pin") or "",
        "auth_material": parts.get("auth_material", True),
        "lock_held": bool(parts.get("lock_held")),
        "resume_grace": bool(parts.get("resume_grace")),
    }


def _pids():
    found = []
    proc = Path("/proc")
    if not proc.exists():
        return found
    for entry in proc.iterdir():
        if not entry.name.isdigit():
            continue
        try:
            command = (entry / "cmdline").read_bytes().replace(b"\0", b" ")
        except OSError:
            continue
        if b"FutuOpenD" in command and not command.startswith(b"tmux"):
            found.append(int(entry.name))
    return found


def _port_open(port):
    try:
        sock = socket.create_connection(("127.0.0.1", port), 0.3)
    except OSError:
        return False
    sock.close()
    return True


def _pane_prompt():
    done = subprocess.run(
        ["tmux", "capture-pane", "-p", "-t", "opend"],
        check=False, capture_output=True, text=True,
    )
    if done.returncode != 0:
        return ""
    return console_login.last_prompt(done.stdout)


def _published_at(runtime_dir):
    path = Path(runtime_dir) / "latest.json"
    if not path.exists():
        return None
    try:
        return datetime.fromtimestamp(path.stat().st_mtime, recover.HKT)
    except OSError:
        return None


def _sync_progress(runtime_dir):
    """Whether ``run_sync.sh`` holds ``.sync.lock``, and how long it has held it."""
    path = Path(runtime_dir) / ".sync.lock"
    if not path.exists():
        return False, None
    held = False
    try:
        handle = path.open("a")
    except OSError:
        return False, None
    try:
        try:
            fcntl.flock(handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
            fcntl.flock(handle.fileno(), fcntl.LOCK_UN)
        except OSError:
            held = True
    finally:
        handle.close()
    elapsed = None
    if held:
        try:
            elapsed = time.time() - path.stat().st_mtime
        except OSError:
            elapsed = None
    return held, elapsed


def _stamp(runtime_dir):
    path = Path(runtime_dir) / "latest.json"
    if not path.exists():
        return None, ""
    try:
        payload = json.loads(path.read_text())
    except (OSError, json.JSONDecodeError):
        return None, ""
    text = str(payload.get("updated_at_hkt") or "")
    if not text:
        return None, ""
    try:
        stamp = datetime.strptime(text, "%Y-%m-%d %H:%M:%S").replace(tzinfo=recover.HKT)
    except ValueError:
        return None, text
    return stamp, text


def _state(runtime_dir):
    path = Path(runtime_dir) / "recover-state.json"
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text())
    except (OSError, json.JSONDecodeError):
        return {}


def collect_host(runtime_dir, python):
    """Read ports, processes, the pane, and one quote check. Starts nothing."""
    state = _state(runtime_dir)
    outcome = ""
    outcome_path = Path(runtime_dir) / "last_login_outcome.txt"
    if outcome_path.exists():
        try:
            outcome = outcome_path.read_text().strip()
        except OSError:
            outcome = ""
    sticky = state.get("sticky") or ""
    if outcome in ("auth_failed", "auth_challenge"):
        sticky = outcome
    api_open = _port_open(11111)
    telnet_open = _port_open(22222)
    interpreter = opend_login.probe_import(python) if Path(python).exists() else {
        "ready": False, "reason": "missing", "version": "",
    }
    qot = {"qot_logined": None, "reason": ""}
    if api_open and telnet_open and interpreter["ready"]:
        qot = opend_login.probe_qot(python, "127.0.0.1", 11111, timeout=20)
    last = None
    if state.get("last_attempt_at"):
        try:
            last = datetime.strptime(state["last_attempt_at"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=recover.HKT)
        except ValueError:
            last = None
    stamp, stamp_text = _stamp(runtime_dir)
    sync_lock_held, collect_elapsed_s = _sync_progress(runtime_dir)
    return assemble({
        "runtime_dir": runtime_dir,
        "now": datetime.now(recover.HKT),
        "stamp": stamp,
        "stamp_text": stamp_text,
        "published_at": _published_at(runtime_dir),
        "sync_lock_held": sync_lock_held,
        "collect_elapsed_s": collect_elapsed_s,
        "api_open": api_open,
        "telnet_open": telnet_open,
        "pids": _pids(),
        "supervisor_running": _supervisor_running(runtime_dir),
        "resume_grace": runtime_guard.resume_grace_active(runtime_dir),
        "binary_ready": (Path(OPEND_DIR) / "FutuOpenD").is_file(),
        "interpreter_ready": interpreter["ready"],
        "pane_prompt": _pane_prompt() if telnet_open else "",
        "sticky": sticky,
        "qot_logined": qot.get("qot_logined"),
        "qot_reason": qot.get("reason") or "",
        "fails": state.get("fails") or 0,
        "last_attempt_at": last,
        "previous_alert": state.get("alert"),
        "previous_freshness_state": state.get("freshness_state") or "",
        "previous_collected_at": state.get("collected_at") or "",
        "previous_recovery_alert": state.get("recovery_alert"),
        "previous_streak": state.get("streak") or {},
        "previous_outage_notified": bool(state.get("outage_notified")),
        "python": python,
        "helper_python": SYSTEM_PYTHON,
        "pin": read_pin(Path(__file__).with_name("requirements-futu.txt").read_text()) if Path(__file__).with_name("requirements-futu.txt").is_file() else "",
        "auth_material": auth_material_from_env(os.environ),
        "lock_held": False,
    })


def _supervisor_running(runtime_dir="/workspace/futu/hk-movers"):
    return runtime_guard.supervisor_alive(runtime_dir)


class HostEffects:
    """Perform the one argv. The daemon is detached. Nothing is published here."""

    def __init__(self, runtime_dir):
        self.runtime_dir = Path(runtime_dir)
        self.spawned = []
        self.events = []
        self.state = None

    def spawn(self, argv):
        self.spawned.append(list(argv))
        if argv[:1] == ["setsid"]:
            log_handle = daemon_log_path(self.runtime_dir).open("a")
            try:
                subprocess.Popen(
                    argv,
                    stdin=subprocess.DEVNULL,
                    stdout=log_handle,
                    stderr=subprocess.STDOUT,
                    start_new_session=True,
                    close_fds=True,
                )
            finally:
                log_handle.close()
            return 0
        done = subprocess.run(argv, check=False, env=spawn_env(argv, os.environ))
        return done.returncode

    def write_event(self, event):
        self.events.append(dict(event))
        line = format_event_line(event)
        path = self.runtime_dir / "recover-events.log"
        with path.open("a") as handle:
            handle.write(line)
        try:
            os_chmod(path)
        except OSError:
            pass

    def write_state(self, state):
        self.state = dict(state)
        payload = state_payload(state)
        path = self.runtime_dir / "recover-state.json"
        path.write_text(json.dumps(payload) + "\n")
        try:
            os_chmod(path)
        except OSError:
            pass


def os_chmod(path):
    import os
    os.chmod(path, 0o600)


def _parse_hkt(text):
    if not text:
        return None
    return datetime.strptime(text, "%Y-%m-%d %H:%M:%S").replace(tzinfo=recover.HKT)


def load_world(path, runtime_dir):
    """Load a fixture observation. Does not open ports or read credentials."""
    raw = json.loads(Path(path).read_text())
    raw["now"] = _parse_hkt(raw.get("now"))
    raw["stamp"] = _parse_hkt(raw.get("stamp"))
    raw["published_at"] = _parse_hkt(raw.get("published_at"))
    raw["last_attempt_at"] = _parse_hkt(raw.get("last_attempt_at"))
    raw["runtime_dir"] = runtime_dir
    world = assemble(raw)
    world["pane_prompt"] = raw.get("pane_prompt") or ""
    world["sticky"] = raw.get("sticky") or ""
    world["auth_material"] = raw.get("auth_material", True)
    world["interpreter_ready"] = raw.get("interpreter_ready", True)
    world["pin"] = raw.get("pin") or PIN
    saved = _state(runtime_dir)
    if saved.get("sticky"):
        world["sticky"] = saved["sticky"]
    if saved.get("alert"):
        world["previous_alert"] = saved["alert"]
    if saved.get("deps_alert"):
        world["previous_deps_alert"] = saved["deps_alert"]
    if saved.get("recovery_alert"):
        world["previous_recovery_alert"] = saved["recovery_alert"]
    world["previous_streak"] = saved.get("streak") or {}
    world["previous_outage_notified"] = bool(saved.get("outage_notified"))
    world["previous_freshness_state"] = saved.get("freshness_state") or ""
    world["previous_collected_at"] = saved.get("collected_at") or ""
    world["resume_grace"] = bool(raw.get("resume_grace")) or runtime_guard.resume_grace_active(runtime_dir)
    if saved.get("fails"):
        world["fails"] = saved["fails"]
    if saved.get("last_attempt_at"):
        world["last_attempt_at"] = _parse_hkt(saved["last_attempt_at"])
    return world


class FileEffects(Effects):
    """Record the action and write the event log. Does not start processes."""

    def __init__(self, runtime_dir):
        super().__init__()
        self.runtime_dir = Path(runtime_dir)

    def spawn(self, argv):
        self.spawned.append(list(argv))
        path = self.runtime_dir / "spawned.json"
        path.write_text(json.dumps(self.spawned) + "\n")
        return 0

    def write_event(self, event):
        super().write_event(event)
        path = self.runtime_dir / "recover-events.log"
        with path.open("a") as handle:
            handle.write(format_event_line(event))

    def write_state(self, state):
        super().write_state(state)
        path = self.runtime_dir / "recover-state.json"
        path.write_text(json.dumps(state_payload(state)) + "\n")


def settle(world, collect, sleep=time.sleep, retries=SETTLE_RETRIES, delay=SETTLE_DELAY_S):
    """Look again before accepting a transient alert.

    OpenD reconnects in a few seconds, the supervisor retries a failed collect after 30 s, and the first
    pass after a host pause sees all of that at once. A short wait and a fresh observation turns those into
    a healthy pass. A real outage is still there on the last look and goes on to the debounce.
    """
    for _ in range(retries):
        if world.get("sticky") or plan(world)["action"] not in TRANSIENT_ACTIONS:
            break
        sleep(delay)
        world = collect()
    return world


def main(argv=None, stdout=None, observe=None, effects=None, sleep=time.sleep):
    out = stdout or sys.stdout
    parser = argparse.ArgumentParser(description="One Movers recovery pass. Does not publish.")
    parser.add_argument("--run", action="store_true")
    parser.add_argument("--dir", default="/workspace/futu/hk-movers")
    parser.add_argument("--python", default="/workspace/futu/.venv/bin/python")
    parser.add_argument("--world", default="")
    args = parser.parse_args(argv)
    if not args.run:
        out.write("recover_once: not started. The 5-minute routine is not approved.\n")
        return 2
    if args.world:
        world = load_world(args.world, args.dir)
        effects = effects or FileEffects(args.dir)
        decision, event = execute(world, effects)
        out.write(
            "action=%s\nreason=%s\nduplicate=%s\nnotify=%s\nquote_as_of=%s\nfreshness=%s\ncollected_at_role=%s\n" % (
                decision["action"], decision["reason"], str(bool(event["duplicate"])).lower(),
                "1" if event.get("notify") else "0", decision["quote_as_of"], decision["freshness"]["state"],
                decision["collected_at_role"],
            )
        )
        return 0
    lock_handle = None
    if observe is None:
        lock_path = Path(args.dir) / ".recover.lock"
        lock_path.parent.mkdir(parents=True, exist_ok=True)
        lock_handle = lock_path.open("a")
        try:
            fcntl.flock(lock_handle.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            world = assemble({
                "runtime_dir": args.dir, "now": datetime.now(recover.HKT),
                "lock_held": True, "api_open": False, "telnet_open": False,
            })
            decision, event = execute(world, effects or Effects())
            out.write("action=%s\nreason=%s\nduplicate=%s\n" % (
                decision["action"], decision["reason"], str(bool(event["duplicate"])).lower(),
            ))
            return 0
        world = settle(
            collect_host(args.dir, args.python), lambda: collect_host(args.dir, args.python), sleep)
        effects = effects or HostEffects(args.dir)
    else:
        world = observe(args.dir)
        effects = effects or Effects()
    try:
        decision, event = execute(world, effects)
    finally:
        if lock_handle is not None:
            lock_handle.close()
    out.write("action=%s\nreason=%s\nduplicate=%s\nnotify=%s\n" % (
        decision["action"], decision["reason"], str(bool(event["duplicate"])).lower(),
        "1" if event.get("notify") else "0",
    ))
    if event.get("debounce"):
        out.write("%s\n" % event["debounce"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
