"""One-shot gate for Movers recovery. It does not start OpenD, collect, or publish.

The installed supervisor does not survive a reboot, and start_opend.sh pkills a
live gateway and then waits for an account prompt OpenD 10.11.7108 does not
print. This module decides what a person or an external timer may do next.
It never returns a pkill, never returns start_opend.sh, and never retries a
login that already failed, challenged, or left qot_logined unknown.

``updated_at_hkt`` is the collector start stamp. It is not a quote time.
``quote_as_of`` stays unknown. Lunch and closed sessions are not trading-stale.
Published snapshot age uses ``latest.json`` mtime when that is supplied, so it
matches the supervisor interval. A collect still in progress and within
``COLLECT_TIMEOUT`` does not raise ``alert_stale_while_supervisor_running``.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

HKT = timezone(timedelta(hours=8))
COLLECT_MAX_AGE = 300
COLLECT_TIMEOUT = 180
STALE_HARD_AGE = COLLECT_MAX_AGE + COLLECT_TIMEOUT
DAEMON = "/workspace/futu/hk-movers/daemon.sh"

# Weekday collect windows from the installed supervisor: 09:20-12:06 and 12:55-16:16.
def in_collect_window(moment):
    moment = moment.astimezone(HKT)
    if moment.weekday() >= 5:
        return False
    minutes = moment.hour * 60 + moment.minute
    return 9 * 60 + 20 <= minutes <= 12 * 60 + 6 or 12 * 60 + 55 <= minutes <= 16 * 60 + 16


def market_session(moment):
    moment = moment.astimezone(HKT)
    if moment.weekday() >= 5:
        return "closed"
    minutes = moment.hour * 60 + moment.minute
    if 9 * 60 <= minutes < 9 * 60 + 30:
        return "pre_open"
    if 9 * 60 + 30 <= minutes < 12 * 60:
        return "morning"
    if 12 * 60 <= minutes < 13 * 60:
        return "lunch"
    if 13 * 60 <= minutes < 16 * 60:
        return "afternoon"
    if 16 * 60 <= minutes < 16 * 60 + 10:
        return "closing_auction"
    return "closed"


def freshness(now, stamp, published_at=None):
    """How to read a published snapshot. Does not rewrite it.

    ``collected_at`` is when the collector started (``updated_at_hkt``). It is
    not an exchange as-of time. ``quote_as_of`` stays unknown.

    Published age, and therefore fresh vs ``stale_trading``, uses
    ``published_at`` (the ``latest.json`` mtime) when that is supplied.
    Without it, age falls back to ``stamp``, which is the previous behaviour.
    """
    session = market_session(now)
    window = in_collect_window(now)
    published = published_at if published_at is not None else stamp
    if published is None:
        state = "missing"
        age = None
    else:
        age = (now - published).total_seconds()
        if session in ("lunch", "closed", "pre_open", "closing_auction"):
            state = "expected"
        elif window and age > COLLECT_MAX_AGE:
            state = "stale_trading"
        elif window:
            state = "fresh"
        else:
            state = "expected"
    return {
        "state": state,
        "session": session,
        "collect_window": window,
        "age_s": age,
        "collected_at": stamp.astimezone(HKT).strftime("%Y-%m-%d %H:%M:%S") if stamp else None,
        "published_at": published.astimezone(HKT).strftime("%Y-%m-%d %H:%M:%S") if published else None,
        "quote_as_of": "unknown",
        "collected_at_role": "collector_start",
    }


def stale_alert_suppressed(obs, fresh=None):
    """True when a collect is in progress and still within COLLECT_TIMEOUT.

    ``sync_lock_held`` is the signal: the exclusive flock ``run_sync.sh`` takes
    on ``.sync.lock``. Elapsed time is ``collect_elapsed_s``, measured from
    that lock file's mtime (``run_sync.sh`` truncates the file when the collect
    starts). Unknown or negative elapsed time does not suppress. This is
    independent of how old the published file is; if the collect has already
    exceeded 180 s, or the lock is not held, this returns False.
    """
    del fresh
    if not obs.get("sync_lock_held"):
        return False
    elapsed = obs.get("collect_elapsed_s")
    if elapsed is None:
        return False
    try:
        elapsed = float(elapsed)
    except (TypeError, ValueError):
        return False
    return 0 <= elapsed <= COLLECT_TIMEOUT


def persist_freshness_state(previous_state, decision):
    """Keep a prior stale/missing mark across an in-timeout collect.

    Suppressing the stale alert must not rewrite freshness to stale_trading on
    a healthy cycle (that would emit a false alert_recovered after the write),
    and must not clear a real stale/missing mark (that would drop recovery).
    """
    if decision.get("stale_suppressed"):
        previous = previous_state or ""
        if previous in ("stale_trading", "missing"):
            return previous
        return previous or "fresh"
    freshness = decision.get("freshness") or {}
    return freshness.get("state") or previous_state or ""


def backoff_delay(fails, base=30, cap=120):
    if fails <= 0:
        return 0
    return min(cap, base * (2 ** (fails - 1)))


def _stop(action, reason, fresh, *, retry=False, commands=None, stale_suppressed=False):
    decided = {
        "action": action,
        "reason": reason,
        "retry": retry,
        "commands": commands or [],
        "pkill": False,
        "start_opend_sh": False,
        "freshness": fresh,
        "quote_as_of": "unknown",
    }
    if stale_suppressed:
        decided["stale_suppressed"] = True
    return decided


def decide(obs):
    """Return the single next action for one recovery pass.

    ``obs`` keys: recover_lock_held, opend_listening, supervisor_running,
    login_kind (None if the helper has not run), qot_logined (True/False/None),
    interpreter_ready, now, stamp, published_at, sync_lock_held,
    collect_elapsed_s, fails, last_attempt_at.
    """
    now = obs["now"]
    fresh = freshness(now, obs.get("stamp"), published_at=obs.get("published_at"))
    if obs.get("recover_lock_held"):
        return _stop("noop_duplicate", "recover_lock_held", fresh)
    if not obs.get("opend_listening"):
        return _stop("alert_opend_down", "opend_not_listening", fresh)
    kind = obs.get("login_kind")
    if kind in ("auth_challenge",):
        return _stop("alert_auth_challenge", kind, fresh)
    if kind in ("auth_failed",):
        return _stop("alert_auth_failed", kind, fresh)
    if kind in (
        "account_consumed", "protocol_timeout", "protocol_unexpected", "telnet_down",
        "account_prompt_missing", "remember_before_password", "password_not_sent",
    ):
        return _stop("alert_login_protocol", kind, fresh)
    delay = backoff_delay(obs.get("fails") or 0)
    last = obs.get("last_attempt_at")
    if delay and last is not None and (now - last).total_seconds() < delay:
        return _stop("noop_backoff", "backoff", fresh)
    qot = obs.get("qot_logined")
    if kind is None and qot is not True:
        # A PTY OpenD prints the account prompt on the console. Telnet stays the
        # version banner, so the one login is the console helper.
        return _stop("run_login_once", "login_not_verified", fresh, commands=["opend_console_login.py"])
    if not obs.get("interpreter_ready"):
        return _stop("alert_interpreter", "interpreter_not_ready", fresh)
    if qot is None:
        return _stop("alert_qot_unconfirmed", "constructor_timeout", fresh)
    if qot is not True:
        return _stop("alert_qot_not_logined", "qot_logined_false", fresh)
    if obs.get("supervisor_running"):
        if fresh["state"] == "stale_trading" and not stale_alert_suppressed(obs, fresh):
            return _stop("alert_stale_while_supervisor_running", "supervisor_already_running", fresh)
        suppressed = fresh["state"] == "stale_trading" and stale_alert_suppressed(obs, fresh)
        return _stop("noop_supervisor_running", "qot_logined", fresh, stale_suppressed=suppressed)
    commands = ["setsid", "nohup", "bash", DAEMON]
    decided = _stop("start_supervisor_once", "qot_logined", fresh, commands=commands)
    decided["collect_due"] = fresh["state"] in ("stale_trading", "missing") and fresh["collect_window"]
    return decided


def alert_fingerprint(decision, stamp_text):
    """Identity of one alert. The collector stamp is not part of it.

    ``stamp_text`` is accepted so callers can keep passing the collector
    start. A newer healthy ``updated_at_hkt`` must not change this value.
    ``quote_as_of`` stays unknown and is not included.
    """
    fresh = decision["freshness"]
    del stamp_text
    return "|".join([
        decision["action"],
        decision["reason"],
        fresh["state"],
        fresh["session"],
    ])


def next_alert(previous, decision, now, stamp_text):
    fingerprint = alert_fingerprint(decision, stamp_text)
    if previous and previous.get("fingerprint") == fingerprint:
        return {
            "fingerprint": fingerprint,
            "at": previous.get("at"),
            "repeat": previous.get("repeat", 1) + 1,
            "duplicate": True,
            "action": decision["action"],
        }
    return {
        "fingerprint": fingerprint,
        "at": now.astimezone(HKT).strftime("%Y-%m-%d %H:%M:%S"),
        "repeat": 1,
        "duplicate": False,
        "action": decision["action"],
    }
