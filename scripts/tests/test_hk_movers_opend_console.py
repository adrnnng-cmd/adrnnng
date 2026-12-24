import io
import unittest
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
RUNTIME = ROOT / "scripts" / "hk-movers" / "runtime"
sys.path.insert(0, str(RUNTIME))

import opend_console_login as oc  # noqa: E402
import opend_login as ol  # noqa: E402
import recover_once  # noqa: E402

ACCOUNT = "acct-not-a-real-login"
PASSWORD = "pw-not-a-real-secret"
REMEMBER = oc.REMEMBER_FULL
HOST_PANE = """Futu OpenD version info: 10.11.7108(20260916134500)
Start Time: 2026-11-25 15:05:05
Futu OpenD is running
Configuration file loaded successfully
Server started
Telnet Listening Address: 127.0.0.1:22222
API Listening Address: 127.0.0.1:11111
API RSA Enabled: No
Please enter account
>>>
"""
LOGGING_IN_PANE = (
    REMEMBER + " >>>Y Login Method: Log in with Account and Password Logging in\n"
)
READY_PANE = LOGGING_IN_PANE + "Required data is ready\n>>>\n"


def _hardwrap(text, width):
    return "\n".join(text[i:i + width] for i in range(0, len(text), width))


class Clock:
    def __init__(self):
        self.t = 0.0

    def __call__(self):
        return self.t

    def sleep(self, dt):
        self.t += dt


class Panes:
    def __init__(self, frames):
        self.frames = list(frames)
        self.pasted = []
        self.cleared = 0

    def capture(self):
        if len(self.frames) > 1:
            return self.frames.pop(0)
        return self.frames[0]

    def paste(self, line):
        self.pasted.append(line)

    def clear(self):
        self.cleared += 1


def _run(frames, step_wait=2, login_wait=2):
    panes = Panes(frames)
    clock = Clock()
    result = oc.run_console(
        ACCOUNT, PASSWORD,
        capture=panes.capture, paste=panes.paste, clear_history=panes.clear,
        clock=clock, sleep=clock.sleep, step_wait=step_wait, login_wait=login_wait,
    )
    return panes, result


def _text(result):
    return "\n".join(result["transcript"])


def _cli(panes, qot_logged=True, login_wait=2, clock=None, sleep=None):
    clock = clock or Clock()
    seen = {}

    def qot_runner(argv, cwd, timeout):
        seen["cwd"] = cwd
        seen["argv"] = argv
        seen["called"] = seen.get("called", 0) + 1
        return {"code": 0, "stdout": ol.format_qot_record(0, qot_logged), "timed_out": False}

    buf = io.StringIO()
    code = oc.main(
        ["--qot-timeout", "20", "--transcript", "", "--outcome", "",
         "--step-wait", "2", "--login-wait", str(login_wait)],
        env={"FUTU_LOGIN_ACCOUNT": ACCOUNT, "FUTU_LOGIN_PWD": PASSWORD, "HK_MOVERS_PYTHON": "/tmp/no-such-venv/bin/python"},
        capture=panes.capture,
        paste=panes.paste,
        clear_history=panes.clear,
        clock=clock,
        sleep=sleep if sleep is not None else clock.sleep,
        import_runner=lambda argv, cwd, timeout: {"code": 0, "stdout": '{"ok": true, "version": "10.12.7208"}', "timed_out": False},
        qot_runner=qot_runner,
        stdout=buf,
    )
    return code, buf.getvalue(), seen


class LastPrompt(unittest.TestCase):
    def test_unwrapped_remember_prompt(self):
        text = REMEMBER + "\n>>>\n"
        self.assertEqual(oc.last_prompt(text), REMEMBER)
        self.assertEqual(oc._active(text), "remember")

    def test_80_column_wrap_ends_with_paren_only(self):
        # Production failure on 2026-12-02: last_prompt was ")" and login timed out.
        self.assertEqual(len(REMEMBER), 81)
        wrapped = _hardwrap(REMEMBER, 80) + "\n>>>\n"
        self.assertIn("\n)\n", "\n" + wrapped)
        self.assertEqual(oc.last_prompt(wrapped), REMEMBER)
        self.assertEqual(oc._active(wrapped), "remember")
        naive = [line.strip() for line in wrapped.splitlines() if line.strip()]
        if naive and set(naive[-1]) <= {">"}:
            naive.pop()
        self.assertEqual(naive[-1], ")")

    def test_word_boundary_wrap_and_extra_spaces(self):
        text = (
            "Please choose whether to remember the password (Y to remember, N not to\n"
            "  remember)  \n"
            ">>>\n"
        )
        self.assertEqual(oc.last_prompt(text), REMEMBER)
        self.assertEqual(oc._active(text), "remember")

    def test_narrow_wrap_and_blank_padding(self):
        wrapped = _hardwrap(REMEMBER, 20)
        text = "Futu OpenD is running\n\n" + wrapped + "\n\n>>>\n"
        self.assertEqual(oc.last_prompt(text), REMEMBER)
        self.assertEqual(oc._active(text), "remember")

    def test_prompt_still_found_after_account_and_password_history(self):
        text = (
            HOST_PANE
            + ">>>" + ACCOUNT + "\nPlease enter password\n>>>\n"
            + _hardwrap(REMEMBER, 80)
            + "\n>>>\n"
        )
        self.assertEqual(oc.last_prompt(text), REMEMBER)
        self.assertEqual(oc._active(text), "remember")

    def test_irregular_spacing_on_single_line(self):
        text = "Please   choose whether   to remember the password\n>>>\n"
        self.assertEqual(oc._active(text), "remember")
        self.assertTrue(oc.last_prompt(text).lower().startswith("please choose whether"))

    def test_account_and_password_prompts_unchanged(self):
        self.assertEqual(oc.last_prompt(HOST_PANE), "Please enter account")
        self.assertEqual(oc._active(HOST_PANE), "account")
        self.assertEqual(oc.last_prompt("Please enter password\n>>>\n"), "Please enter password")
        self.assertEqual(oc._active("Please enter password\n>>>\n"), "password")

    def test_banner_only_is_not_a_prompt(self):
        text = "Futu OpenD version info: 10.11.7108\n>>>\n"
        self.assertEqual(oc.last_prompt(text), "Futu OpenD version info: 10.11.7108")
        self.assertEqual(oc._active(text), "")

    def test_empty_and_cursor_only(self):
        self.assertEqual(oc.last_prompt(""), "")
        self.assertEqual(oc.last_prompt("\n>>>\n"), "")
        self.assertEqual(oc._active(""), "")

    def test_logging_in_after_remember_is_in_progress_not_success(self):
        self.assertTrue(oc._in_progress(LOGGING_IN_PANE))
        self.assertEqual(oc._terminal(LOGGING_IN_PANE), "")
        self.assertEqual(oc._active(LOGGING_IN_PANE), "remember")


class ConsoleProtocol(unittest.TestCase):
    def test_host_pane_sends_one_cr_per_line_and_masks_nothing_into_the_transcript(self):
        password_pane = HOST_PANE + ">>>" + ACCOUNT + "\nPlease enter password\n>>>\n"
        remember = password_pane + REMEMBER + "\n>>>\n"
        success = remember + "Login successful\n"
        panes, result = _run([HOST_PANE, password_pane, remember, success])
        self.assertEqual(result["kind"], "ok")
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])
        for line in panes.pasted:
            self.assertNotIn("\n", line)
            self.assertEqual(line.count("\r"), 1)
            self.assertTrue(line.endswith("\r"))
        blob = _text(result)
        self.assertNotIn(ACCOUNT, blob)
        self.assertNotIn(PASSWORD, blob)
        self.assertIn("send <redacted:account>", blob)
        self.assertIn("send <redacted:password>", blob)
        self.assertIn("send Y", blob)
        self.assertIn("prompt " + REMEMBER, blob)
        self.assertEqual(panes.cleared, 1)

    def test_wrapped_remember_prompt_still_sends_y(self):
        password_pane = HOST_PANE + ">>>" + ACCOUNT + "\nPlease enter password\n>>>\n"
        remember = password_pane + _hardwrap(REMEMBER, 80) + "\n>>>\n"
        success = remember + "Login successful\n"
        panes, result = _run([HOST_PANE, password_pane, remember, success])
        self.assertEqual(result["kind"], "ok")
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])
        self.assertIn("prompt " + REMEMBER, _text(result))
        self.assertNotIn("prompt )", _text(result))

    def test_slow_logging_in_after_y_then_ready_is_success(self):
        password_pane = HOST_PANE + ">>>" + ACCOUNT + "\nPlease enter password\n>>>\n"
        remember = password_pane + REMEMBER + "\n>>>\n"
        panes, result = _run(
            [HOST_PANE, password_pane, remember, LOGGING_IN_PANE, LOGGING_IN_PANE, READY_PANE],
            login_wait=8,
        )
        self.assertEqual(result["kind"], "ok")
        self.assertTrue(result["login_successful"])
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])
        self.assertNotEqual(result["kind"], "protocol_unexpected")

    def test_required_data_ready_after_y_is_success_without_login_successful(self):
        password_pane = HOST_PANE + ">>>" + ACCOUNT + "\nPlease enter password\n>>>\n"
        remember = password_pane + REMEMBER + "\n>>>\n"
        panes, result = _run([HOST_PANE, password_pane, remember, READY_PANE])
        self.assertEqual(result["kind"], "ok")
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])

    def test_logging_in_timeout_is_not_protocol_unexpected(self):
        password_pane = HOST_PANE + ">>>" + ACCOUNT + "\nPlease enter password\n>>>\n"
        remember = password_pane + REMEMBER + "\n>>>\n"
        panes, result = _run(
            [HOST_PANE, password_pane, remember, LOGGING_IN_PANE],
            login_wait=1,
        )
        self.assertEqual(result["kind"], "protocol_timeout")
        self.assertFalse(result["login_successful"])
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])
        self.assertTrue(result["remember_sent"])

    def test_login_failed_does_not_answer_the_next_account_prompt(self):
        password_pane = "Please enter password\n>>>\n"
        remember = REMEMBER + "\n>>>\n"
        failed = (
            "Login failed,The account and password you've entered don't match. "
            "9 chances remained.\nPlease enter account\n>>>\n"
        )
        panes, result = _run([HOST_PANE, password_pane, remember, failed])
        self.assertEqual(result["kind"], "auth_failed")
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])
        self.assertFalse(result["retry"])

    def test_banner_without_account_prompt_sends_nothing(self):
        panes, result = _run(["Futu OpenD version info: 10.11.7108\n>>>\n"])
        self.assertEqual(result["kind"], "account_prompt_missing")
        self.assertEqual(panes.pasted, [])

    def test_remember_before_password_sends_nothing(self):
        panes, result = _run([_hardwrap(REMEMBER, 80) + "\n>>>\n"])
        self.assertEqual(result["kind"], "remember_before_password")
        self.assertEqual(panes.pasted, [])

    def test_password_prompt_before_our_account_sends_nothing(self):
        panes, result = _run(["Please enter password\n>>>\n"])
        self.assertEqual(result["kind"], "account_consumed")
        self.assertEqual(panes.pasted, [])

    def test_challenge_sends_no_code(self):
        panes, result = _run([HOST_PANE, "Input_phone_verify_code -code=\n"])
        self.assertEqual(result["kind"], "auth_challenge")
        self.assertEqual(panes.pasted, [ACCOUNT + "\r"])

    def test_challenge_after_remember_sends_no_code(self):
        panes, result = _run([
            HOST_PANE,
            "Please enter password\n>>>\n",
            REMEMBER + "\n>>>\n",
            "Input_phone_verify_code -code=\n",
        ])
        self.assertEqual(result["kind"], "auth_challenge")
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])
        self.assertNotIn("code=", "".join(panes.pasted))


class Cli(unittest.TestCase):
    def test_success_exits_0_only_when_qot_is_true_and_argv_has_no_secret(self):
        panes = Panes([
            HOST_PANE,
            "Please enter password\n>>>\n",
            REMEMBER + "\n>>>\n",
            "Login successful\n",
        ])
        code, out, seen = _cli(panes, qot_logged=True)
        self.assertEqual(code, 0)
        self.assertEqual(seen["cwd"], "/tmp")
        self.assertNotIn(ACCOUNT, " ".join(seen["argv"]))
        self.assertNotIn(PASSWORD, " ".join(seen["argv"]))
        self.assertIn("start_supervisor=true", out)
        self.assertNotIn(ACCOUNT, out)
        self.assertNotIn(PASSWORD, out)

    def test_post_y_timeout_with_qot_logined_exits_0(self):
        panes = Panes([
            HOST_PANE,
            "Please enter password\n>>>\n",
            REMEMBER + "\n>>>\n",
            LOGGING_IN_PANE,
        ])
        clock = Clock()
        code, out, seen = _cli(panes, qot_logged=True, login_wait=1, clock=clock, sleep=clock.sleep)
        self.assertEqual(code, 0)
        self.assertGreaterEqual(seen.get("called", 0), 1)
        self.assertIn("kind=ok", out)
        self.assertIn("qot_logined=true", out)
        self.assertIn("start_supervisor=true", out)
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])
        self.assertNotIn("protocol_unexpected", out)

    def test_auth_failure_exits_3_and_does_not_probe_as_success(self):
        panes = Panes([
            HOST_PANE,
            "Please enter password\n>>>\n",
            REMEMBER + "\n>>>\n",
            "Login failed,The account and password you've entered don't match.\nPlease enter account\n>>>\n",
        ])
        code, out, seen = _cli(panes, qot_logged=True)
        self.assertEqual(code, 3)
        self.assertIn("kind=auth_failed", out)
        self.assertIn("start_supervisor=false", out)
        self.assertEqual(seen.get("called", 0), 0)
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])

    def test_verify_code_after_y_exits_2_and_does_not_retry(self):
        panes = Panes([
            HOST_PANE,
            "Please enter password\n>>>\n",
            REMEMBER + "\n>>>\n",
            "Input_phone_verify_code -code=\n",
        ])
        code, out, seen = _cli(panes, qot_logged=True)
        self.assertEqual(code, 2)
        self.assertIn("kind=auth_challenge", out)
        self.assertIn("start_supervisor=false", out)
        self.assertEqual(seen.get("called", 0), 0)
        self.assertEqual(panes.pasted, [ACCOUNT + "\r", PASSWORD + "\r", "Y\r"])


class TmuxPaneSize(unittest.TestCase):
    def test_new_session_requests_200x50(self):
        argv = recover_once.opend_pty_command("/tmp/runtime-not-used")
        self.assertEqual(argv[0], "tmux")
        self.assertIn("new-session", argv)
        self.assertEqual(argv[argv.index("-x") + 1], "200")
        self.assertEqual(argv[argv.index("-y") + 1], "50")
        self.assertEqual(recover_once.OPEND_TMUX_WIDTH, 200)
        self.assertEqual(recover_once.OPEND_TMUX_HEIGHT, 50)

    def test_recover_tmux_conf_keeps_wide_pane_without_window_size_manual(self):
        conf = (RUNTIME / "recover-tmux.conf").read_text()
        self.assertIn("default-size 200x50", conf)
        self.assertIn("history-limit 0", conf)
        self.assertIn("mouse off", conf)
        self.assertNotIn("window-size manual", conf)
        prevention = (RUNTIME / "PREVENTION.md").read_text()
        self.assertIn("default-size 200x50", prevention)
        self.assertIn("window-size manual", prevention)
        self.assertIn("segfaults", prevention)


class RecoverOnceSticky(unittest.TestCase):
    def test_login_success_does_not_stick_login_stopped(self):
        remembered = recover_once.apply_login_result(
            {"fails": 2, "now": None, "sticky": ""}, 0,
        )
        self.assertEqual(remembered["sticky"], "")
        self.assertEqual(remembered["fails"], 0)

    def test_auth_failure_and_challenge_still_stick(self):
        failed = recover_once.apply_login_result({"fails": 0, "now": None}, 3)
        challenged = recover_once.apply_login_result({"fails": 0, "now": None}, 2)
        self.assertEqual(failed["sticky"], "auth_failed")
        self.assertEqual(challenged["sticky"], "auth_challenge")

    def test_three_protocol_misses_still_stick_login_stopped(self):
        current = {"fails": 0, "now": None, "sticky": ""}
        for _ in range(3):
            current = recover_once.apply_login_result(current, 4)
        self.assertEqual(current["sticky"], "login_stopped")


if __name__ == "__main__":
    unittest.main()
