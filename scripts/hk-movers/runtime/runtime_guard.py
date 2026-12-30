#!/usr/bin/env python3
"""Shared liveness, venv bootstrap, resume grace, and log trim for the Movers runtime.

The collector box has tini as PID 1 and neither cron nor systemd. This module is
the lock-aware helper that ``ensure_running.sh``, ``recover_timer.sh``,
``supervisor.py`` and ``recover_once.py`` share. It never kills OpenD, never
runs ``start_opend.sh``, and never reads or writes login secrets.
"""
from __future__ import annotations

import argparse
import errno
import fcntl
import json
import os
import subprocess
import sys
import time
from pathlib import Path

DEFAULT_DIR = "/workspace/futu/hk-movers"
DEFAULT_VENV = "/workspace/futu/.venv"
DEFAULT_REQUIREMENTS_NAME = "requirements-futu.txt"
SYSTEM_PYTHON = "/usr/bin/python3"
PIN = "futu-api==10.12.7208"
RESUME_GRACE_S = 300
LOG_KEEP_LINES = 2000
TIMER_LOCK = ".recover-timer.lock"
TIMER_PID = "recover-timer.pid"
DAEMON_LOCK = ".daemon.lock"
DAEMON_PID = "daemon.pid"
RESUME_STATE = "resume-state.json"
ENSURE_LOCK = ".ensure.lock"
BOOTSTRAP_LOCK = ".venv-bootstrap.lock"


def _read_pid(path):
    try:
        text = Path(path).read_text(encoding="utf-8").strip()
        pid = int(text)
    except (OSError, ValueError):
        return None
    return pid if pid > 1 else None


def pid_alive(pid):
    if not pid:
        return False
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return Path("/proc/%d" % pid).exists() if Path("/proc").exists() else True


def cmdline(pid):
    try:
        raw = Path("/proc/%d/cmdline" % pid).read_bytes()
    except OSError:
        return ""
    return raw.replace(b"\0", b" ").decode("utf-8", "replace")


def lock_held(path):
    """True when another process holds the exclusive flock on ``path``."""
    path = Path(path)
    if not path.exists():
        return False
    try:
        fd = os.open(str(path), os.O_RDWR)
    except OSError:
        return False
    try:
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError as exc:
        if exc.errno in (errno.EAGAIN, errno.EACCES):
            return True
        return False
    else:
        fcntl.flock(fd, fcntl.LOCK_UN)
        return False
    finally:
        os.close(fd)


def _cmdline_matches(pid, needles):
    text = cmdline(pid)
    return bool(text) and any(needle in text for needle in needles)


def process_alive(pid_path, lock_path, needles):
    """Liveness is the lock plus a matching live process, not the pid file alone."""
    held = lock_held(lock_path)
    pid = _read_pid(pid_path)
    if pid and pid_alive(pid) and _cmdline_matches(pid, needles):
        return True
    if held:
        proc = Path("/proc")
        if proc.exists():
            for entry in proc.iterdir():
                if not entry.name.isdigit():
                    continue
                other = int(entry.name)
                if pid_alive(other) and _cmdline_matches(other, needles):
                    return True
        return True
    return False


def supervisor_alive(runtime_dir):
    runtime_dir = Path(runtime_dir)
    return process_alive(
        runtime_dir / DAEMON_PID,
        runtime_dir / DAEMON_LOCK,
        ("supervisor.py", "daemon.sh"),
    )


def timer_alive(runtime_dir):
    runtime_dir = Path(runtime_dir)
    return process_alive(
        runtime_dir / TIMER_PID,
        runtime_dir / TIMER_LOCK,
        ("recover_timer.sh",),
    )


def write_pidfile(path, pid):
    path = Path(path)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text("%d\n" % pid, encoding="utf-8")
    os.replace(str(tmp), str(path))


def trim_log(path, keep=LOG_KEEP_LINES):
    path = Path(path)
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines(True)
    except OSError:
        return False
    if len(lines) <= keep:
        return False
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text("".join(lines[-keep:]), encoding="utf-8")
    os.replace(str(tmp), str(path))
    return True


def write_resume_state(runtime_dir, jump_s, now=None):
    runtime_dir = Path(runtime_dir)
    now = time.time() if now is None else float(now)
    payload = {
        "resumed_at_epoch": int(now),
        "jump_s": int(jump_s),
    }
    path = runtime_dir / RESUME_STATE
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(json.dumps(payload) + "\n", encoding="utf-8")
    os.replace(str(tmp), str(path))
    try:
        os.chmod(path, 0o600)
    except OSError:
        pass
    return payload


def read_resume_state(runtime_dir):
    path = Path(runtime_dir) / RESUME_STATE
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError, TypeError):
        return None
    if not isinstance(payload, dict):
        return None
    try:
        resumed = float(payload.get("resumed_at_epoch"))
    except (TypeError, ValueError):
        return None
    return {"resumed_at_epoch": resumed, "jump_s": payload.get("jump_s")}


def resume_grace_active(runtime_dir, now=None, grace_s=RESUME_GRACE_S):
    state = read_resume_state(runtime_dir)
    if not state:
        return False
    now = time.time() if now is None else float(now)
    age = now - state["resumed_at_epoch"]
    return 0 <= age < float(grace_s)


def venv_python(venv_dir):
    return Path(venv_dir) / "bin" / "python"


def venv_ready(venv_dir):
    return venv_python(venv_dir).is_file()


def bootstrap_commands(system_python, venv_dir, requirements):
    py = str(venv_python(venv_dir))
    return [
        [system_python, "-m", "venv", str(venv_dir)],
        [py, "-m", "pip", "install", "--index-url", "https://pypi.org/simple", "-r", str(requirements)],
        [py, "-c", 'import futu,sys; p=(getattr(futu,"__file__","") or "").replace("\\\\","/"); sys.exit(0 if "site-packages" in p else 2)'],
    ]


def _run(argv, cwd, runner):
    return runner(argv, cwd=cwd)


def bootstrap_venv(venv_dir, requirements, system_python=SYSTEM_PYTHON, runner=None, cwd="/tmp"):
    """Create the SDK venv from outside /workspace so ``futu`` is not shadowed.

    Returns a dict with ``ok``, ``created``, and ``reason``. Does not print secrets.
    """
    venv_dir = Path(venv_dir)
    requirements = Path(requirements)
    runner = runner or (lambda argv, cwd: subprocess.run(argv, cwd=cwd, check=False))
    if not requirements.is_file():
        return {"ok": False, "created": False, "reason": "requirements_missing"}
    created = False
    Path(cwd).mkdir(parents=True, exist_ok=True)
    py = str(venv_python(venv_dir))
    import_check = [py, "-c", 'import futu,sys; p=(getattr(futu,"__file__","") or "").replace("\\\\","/"); sys.exit(0 if "site-packages" in p else 2)']
    if venv_ready(venv_dir):
        done = _run(import_check, cwd, runner)
        if getattr(done, "returncode", 1) == 0:
            return {"ok": True, "created": False, "reason": "ready"}
    if not venv_ready(venv_dir):
        done = _run([system_python, "-m", "venv", str(venv_dir)], cwd, runner)
        if getattr(done, "returncode", 1) != 0 or not venv_ready(venv_dir):
            return {"ok": False, "created": False, "reason": "venv_create_failed"}
        created = True
        py = str(venv_python(venv_dir))
        import_check = [py, "-c", 'import futu,sys; p=(getattr(futu,"__file__","") or "").replace("\\\\","/"); sys.exit(0 if "site-packages" in p else 2)']
    done = _run(
        [py, "-m", "pip", "install", "--index-url", "https://pypi.org/simple", "-r", str(requirements)],
        cwd, runner,
    )
    if getattr(done, "returncode", 1) != 0:
        return {"ok": False, "created": created, "reason": "pip_install_failed"}
    done = _run(import_check, cwd, runner)
    if getattr(done, "returncode", 1) != 0:
        return {"ok": False, "created": created, "reason": "import_shadowed_or_failed"}
    return {"ok": True, "created": created, "reason": "ready"}


def start_detached(argv, log_path, cwd=None, env=None):
    log_path = Path(log_path)
    log_path.parent.mkdir(parents=True, exist_ok=True)
    handle = log_path.open("a")
    try:
        subprocess.Popen(
            argv,
            stdin=subprocess.DEVNULL,
            stdout=handle,
            stderr=subprocess.STDOUT,
            cwd=cwd,
            env=env,
            start_new_session=True,
            close_fds=True,
        )
    finally:
        handle.close()


def start_timer(runtime_dir):
    runtime_dir = Path(runtime_dir)
    if timer_alive(runtime_dir):
        return False
    script = runtime_dir / "recover_timer.sh"
    if not script.is_file():
        return False
    env = dict(os.environ)
    env["HK_MOVERS_DIR"] = str(runtime_dir)
    start_detached(
        ["setsid", "nohup", "bash", str(script)],
        runtime_dir / "recover-timer.log",
        cwd=str(runtime_dir),
        env=env,
    )
    return True


def ports_open(api_port=11111, telnet_port=22222):
    import socket
    flags = []
    for port in (api_port, telnet_port):
        try:
            sock = socket.create_connection(("127.0.0.1", port), 0.3)
        except OSError:
            flags.append(False)
        else:
            sock.close()
            flags.append(True)
    return flags[0], flags[1]


def quote_login_healthy(python):
    api_open, telnet_open = ports_open()
    if not (api_open and telnet_open):
        return False
    if not Path(python).is_file():
        return False
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import opend_login  # noqa: WPS433
    imported = opend_login.probe_import(python)
    if not imported.get("ready"):
        return False
    qot = opend_login.probe_qot(python, "127.0.0.1", 11111, timeout=20)
    return qot.get("qot_logined") is True


def needs_recovery(runtime_dir, python):
    if not supervisor_alive(runtime_dir):
        return True
    if not quote_login_healthy(python):
        return True
    return False


def main(argv=None):
    parser = argparse.ArgumentParser(description="Movers runtime liveness and bootstrap helper")
    parser.add_argument("command", choices=(
        "supervisor-alive", "timer-alive", "start-timer", "bootstrap-venv",
        "needs-recovery", "trim-log", "resume-grace", "write-resume",
    ))
    parser.add_argument("--dir", default=os.environ.get("HK_MOVERS_DIR", DEFAULT_DIR))
    parser.add_argument("--venv", default=os.environ.get("HK_MOVERS_VENV", DEFAULT_VENV))
    parser.add_argument("--python", default="")
    parser.add_argument("--requirements", default="")
    parser.add_argument("--system-python", default=SYSTEM_PYTHON)
    parser.add_argument("--log", default="")
    parser.add_argument("--keep", type=int, default=LOG_KEEP_LINES)
    parser.add_argument("--jump", type=int, default=0)
    args = parser.parse_args(argv)
    runtime_dir = Path(args.dir)
    python = args.python or str(venv_python(args.venv))
    requirements = args.requirements or str(runtime_dir / DEFAULT_REQUIREMENTS_NAME)

    if args.command == "supervisor-alive":
        return 0 if supervisor_alive(runtime_dir) else 1
    if args.command == "timer-alive":
        return 0 if timer_alive(runtime_dir) else 1
    if args.command == "start-timer":
        start_timer(runtime_dir)
        return 0 if timer_alive(runtime_dir) or (runtime_dir / "recover_timer.sh").is_file() else 1
    if args.command == "bootstrap-venv":
        result = bootstrap_venv(args.venv, requirements, args.system_python)
        sys.stdout.write("bootstrap ok=%s created=%s reason=%s\n" % (
            str(result["ok"]).lower(), str(result["created"]).lower(), result["reason"],
        ))
        return 0 if result["ok"] else 1
    if args.command == "needs-recovery":
        return 0 if needs_recovery(runtime_dir, python) else 1
    if args.command == "trim-log":
        trim_log(args.log or (runtime_dir / "recover-timer.log"), args.keep)
        return 0
    if args.command == "resume-grace":
        return 0 if resume_grace_active(runtime_dir) else 1
    if args.command == "write-resume":
        write_resume_state(runtime_dir, args.jump)
        return 0
    return 2


if __name__ == "__main__":
    sys.exit(main())
