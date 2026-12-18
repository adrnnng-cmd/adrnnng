"""Regression tests for the recovery pass notify policy.

The patterns come from the live logs of 2026-12-17 and 2026-12-18 (HKT): OpenD quote/trade dropped and
reconnected within 2-4 s while the console stayed logged in, and host pauses made the first pass after the
resume see a stale snapshot or a dead gateway that the next retry fixed. Each of those used to write a
``notify=1`` line and wake the webhook. Now only trouble that lasts, or that needs a person, does.
"""
import sys
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts" / "hk-movers" / "runtime"))

import recover_once as once  # noqa: E402

HKT = timezone(timedelta(hours=8))
RUNTIME = "/workspace/futu/hk-movers"


def at(hour, minute, second=0, day=17):
    return datetime(2026, 12, day, hour, minute, second, tzinfo=HKT)


def stamped(moment):
    return moment.strftime("%Y-%m-%d %H:%M:%S")


class Box:
    """Carries recover-state.json between passes the way the real files do."""

    def __init__(self):
        self.state = {}
        self.lines = []

    def observe(self, now, *, stamp=None, qot=True, prompt=">>>", supervisor=True, sticky="", **extra):
        stamp = stamp or now - timedelta(seconds=90)
        saved = self.state
        parts = {
            "runtime_dir": RUNTIME,
            "now": now,
            "stamp": stamp,
            "stamp_text": stamped(stamp),
            "api_open": True,
            "telnet_open": True,
            "pids": [1001, 1002],
            "supervisor_running": supervisor,
            "binary_ready": True,
            "interpreter_ready": True,
            "pane_prompt": prompt,
            "sticky": sticky or saved.get("sticky") or "",
            "qot_logined": qot,
            "qot_reason": "qot_logined" if qot else "qot_not_logined",
            "fails": saved.get("fails") or 0,
            "previous_alert": saved.get("alert"),
            "previous_recovery_alert": saved.get("recovery_alert"),
            "previous_streak": saved.get("streak") or {},
            "previous_outage_notified": saved.get("outage_notified"),
            "previous_freshness_state": saved.get("freshness_state") or "",
            "previous_collected_at": saved.get("collected_at") or "",
            "pin": once.PIN,
        }
        parts.update(extra)
        return once.assemble(parts)

    def run(self, world):
        effects = once.Effects()
        decision, event = once.execute(world, effects)
        self.state = effects.state
        self.lines.extend(once.format_event_line(e) for e in effects.events)
        return decision, event, effects

    def pass_at(self, now, **kwargs):
        return self.run(self.observe(now, **kwargs))

    def notifications(self):
        return [line for line in self.lines if "notify=1" in line]


class TransientOpenDBlip(unittest.TestCase):
    """12:12, 12:22, 12:32, 12:45 ... qotLogined=false for 2-4 s, console still at the >>> prompt."""

    def test_reconnect_blip_is_gone_on_the_second_look_and_writes_nothing(self):
        blip = Box().observe(at(12, 12, 5), qot=False)
        self.assertEqual(once.plan(blip)["action"], "alert_account_prompt_missing")
        sleeps = []
        calls = []

        def collect():
            calls.append(1)
            return Box().observe(at(12, 12, 20), qot=True)

        settled = once.settle(blip, collect, sleeps.append)
        self.assertEqual(sleeps, [once.SETTLE_DELAY_S])
        self.assertEqual(len(calls), 1)
        box = Box()
        decision, event, effects = box.run(settled)
        self.assertEqual(decision["action"], "noop_supervisor_running")
        self.assertEqual(effects.events, [])
        self.assertFalse(event["notify"])
        self.assertEqual(box.state["streak"], {})

    def test_blip_that_outlives_the_look_but_clears_by_the_next_pass_never_notifies(self):
        box = Box()
        for now in (at(12, 12, 5), ):
            decision, event, effects = box.pass_at(now, qot=False)
            self.assertEqual(decision["action"], "alert_account_prompt_missing")
            self.assertFalse(event["notify"])
            self.assertEqual(effects.events, [])
        decision, _event, effects = box.pass_at(at(12, 17, 5), qot=True)
        self.assertEqual(decision["action"], "noop_supervisor_running")
        self.assertEqual(box.lines, [])
        self.assertEqual(box.state["streak"], {})
        self.assertFalse(box.state["outage_notified"])

    def test_every_blip_time_from_the_log_stays_silent(self):
        times = [(17, h, m) for h, m in (
            (12, 12), (12, 22), (12, 32), (12, 45), (14, 40), (15, 31), (15, 46), (15, 55), (16, 13), (16, 30), (16, 40))]
        times += [(18, 11, 10), (18, 12, 50)]
        box = Box()
        for day, hour, minute in times:
            now = at(hour, minute, 5, day)
            box.pass_at(now, qot=False)
            box.pass_at(now + timedelta(minutes=5), qot=True)
        self.assertEqual(box.lines, [])

    def test_lunch_blip_that_lasts_two_passes_still_waits_for_the_long_closed_window(self):
        box = Box()
        for now in (at(12, 20), at(12, 25)):
            decision, event, _ = box.pass_at(now, qot=False)
            self.assertEqual(decision["freshness"]["session"], "lunch")
            self.assertFalse(event["notify"])
        self.assertEqual(box.lines, [])

    def test_closed_session_blip_does_not_notify(self):
        box = Box()
        for now in (at(16, 30), at(16, 35)):
            _decision, event, _ = box.pass_at(now, qot=False, stamp=at(16, 14))
            self.assertFalse(event["notify"])
        self.assertEqual(box.lines, [])


class HostPauseAndStale(unittest.TestCase):
    """13:18, 13:25, 14:16 ... a host pause left the snapshot old; the retry fixed it within a minute or two."""

    def test_snapshot_just_over_five_minutes_old_is_not_an_alert(self):
        box = Box()
        decision, event, _ = box.pass_at(at(13, 18), stamp=at(13, 18) - timedelta(seconds=420))
        self.assertEqual(decision["freshness"]["state"], "stale_trading")
        self.assertEqual(decision["action"], "noop_stale_grace")
        self.assertFalse(event["notify"])
        self.assertEqual(box.lines, [])

    def test_first_pass_after_resume_sees_stale_then_next_pass_is_fresh(self):
        box = Box()
        _d, event, _ = box.pass_at(at(13, 3, 10, 18), stamp=at(11, 53, 29, 18))
        self.assertFalse(event["notify"])
        decision, _event, _ = box.pass_at(at(13, 8, 10, 18), stamp=at(13, 4, 10, 18))
        self.assertEqual(decision["action"], "noop_supervisor_running")
        self.assertEqual(box.lines, [])
        self.assertFalse(box.state["outage_notified"])

    def test_stale_before_and_after_a_pause_are_not_two_consecutive_passes(self):
        box = Box()
        box.pass_at(at(14, 11, 40, 18), stamp=at(13, 50))
        _d, event, _ = box.pass_at(at(14, 24, 0, 18), stamp=at(13, 50))
        self.assertFalse(event["notify"])
        self.assertEqual(box.state["streak"]["count"], 1)
        self.assertEqual(box.lines, [])

    def test_stale_that_really_lasts_notifies_once_and_recovery_is_one_event(self):
        box = Box()
        stale = at(13, 50)
        results = []
        for minute in (0, 5, 10):
            _d, event, _ = box.pass_at(at(14, minute), stamp=stale)
            results.append(event["notify"])
        self.assertEqual(results, [False, True, False])
        self.assertEqual(len(box.notifications()), 1)
        self.assertIn("alert_stale_while_supervisor_running", box.lines[0])
        box.pass_at(at(14, 15), stamp=at(14, 12))
        box.pass_at(at(14, 20), stamp=at(14, 17))
        recovered = [line for line in box.lines if "alert_recovered" in line]
        self.assertEqual(len(recovered), 1)
        self.assertIn("stale_to_fresh", recovered[0])
        self.assertEqual(len(box.notifications()), 2)

    def test_stale_to_fresh_without_a_notified_outage_is_silent(self):
        box = Box()
        box.pass_at(at(14, 0), stamp=at(13, 50))
        box.pass_at(at(14, 5), stamp=at(14, 2))
        self.assertEqual(box.lines, [])


class RealOutage(unittest.TestCase):
    def test_persistent_gateway_trouble_notifies_once_then_recovers_once(self):
        box = Box()
        seen = []
        for minute in (0, 5, 10, 15):
            _d, event, _ = box.pass_at(at(14, minute), qot=False)
            seen.append(event["notify"])
        self.assertEqual(seen, [False, True, False, False])
        self.assertEqual(len(box.notifications()), 1)
        self.assertIn("alert_account_prompt_missing", box.lines[0])
        box.pass_at(at(14, 20), qot=True)
        box.pass_at(at(14, 25), qot=True)
        recovered = [line for line in box.lines if "alert_recovered" in line]
        self.assertEqual(len(recovered), 1)
        self.assertIn("outage_cleared", recovered[0])
        self.assertEqual(len(box.notifications()), 2)

    def test_outage_outside_the_collect_window_waits_thirty_minutes(self):
        box = Box()
        notified = []
        for minute in range(0, 40, 5):
            _d, event, _ = box.pass_at(at(16, 30) + timedelta(minutes=minute), qot=False, stamp=at(16, 14))
            notified.append(event["notify"])
        self.assertEqual(notified.index(True), 6)
        self.assertEqual(notified.count(True), 1)

    def test_settle_keeps_looking_and_gives_up_after_the_retries(self):
        down = Box().observe(at(14, 0), qot=False)
        sleeps = []
        again = once.settle(down, lambda: Box().observe(at(14, 0, 30), qot=False), sleeps.append)
        self.assertEqual(len(sleeps), once.SETTLE_RETRIES)
        self.assertEqual(once.plan(again)["action"], "alert_account_prompt_missing")


class StickyAndSafety(unittest.TestCase):
    def test_sticky_auth_stop_notifies_at_once_once_and_never_logs_in(self):
        box = Box()
        spawned = []
        for minute in (0, 5, 10):
            world = box.observe(at(9, 40) + timedelta(minutes=minute), qot=False, sticky="auth_failed",
                                prompt="Please enter account")
            decision, event, effects = box.run(world)
            spawned.extend(effects.spawned)
            self.assertEqual(decision["action"], "alert_auth_failed")
        self.assertEqual(spawned, [])
        self.assertEqual(len(box.notifications()), 1)
        self.assertIn("alert_auth_failed", box.lines[0])

    def test_sticky_state_skips_the_settle_wait(self):
        world = Box().observe(at(9, 40), qot=False, sticky="auth_challenge", prompt="Please enter account")
        sleeps = []
        once.settle(world, lambda: world, sleeps.append)
        self.assertEqual(sleeps, [])

    def test_missing_sdk_and_missing_binary_notify_without_debounce(self):
        box = Box()
        world = box.observe(at(9, 40), qot=None, interpreter_ready=False)
        decision, event, _ = box.run(world)
        self.assertEqual(decision["action"], "alert_missing_deps")
        self.assertTrue(event["notify"])
        box = Box()
        world = box.observe(at(9, 40), qot=None, api_open=False, telnet_open=False, pids=[], binary_ready=False)
        decision, event, _ = box.run(world)
        self.assertEqual(decision["action"], "alert_opend_binary_missing")
        self.assertTrue(event["notify"])

    def test_the_plan_never_kills_or_restarts_opend_for_a_transient_state(self):
        decision = once.plan(Box().observe(at(12, 12), qot=False))
        self.assertEqual(decision["exec"], [])
        self.assertFalse(decision["pkill"])
        self.assertFalse(decision["start_opend_sh"])

    def test_login_still_needs_the_account_prompt(self):
        world = Box().observe(at(14, 0), qot=False, prompt="Please enter account")
        self.assertEqual(once.plan(world)["action"], "login_once")


if __name__ == "__main__":
    unittest.main()
