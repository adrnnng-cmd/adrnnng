"""Tests for the self-healing Movers runtime: venv bootstrap, liveness, resume grace, install."""
import json
import os
import stat
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RUNTIME = ROOT / "scripts" / "hk-movers" / "runtime"
sys.path.insert(0, str(RUNTIME))

import recover_once as once  # noqa: E402
import runtime_guard as guard  # noqa: E402


FAKE_TIMER = """\
#!/usr/bin/env bash
set -u
DIR=${HK_MOVERS_DIR:-$(cd "$(dirname "$0")" && pwd)}
exec 8>"$DIR/.recover-timer.lock"
flock -n 8 || exit 0
echo $$ > "$DIR/recover-timer.pid"
trap 'rm -f "$DIR/recover-timer.pid"' EXIT
sleep 8 8>&-
"""

STALE_PID_TIMER = """\
#!/usr/bin/env bash
DIR=${HK_MOVERS_DIR:-$(cd "$(dirname "$0")" && pwd)}
echo 999999 > "$DIR/recover-timer.pid"
exit 0
"""


class BootstrapTests(unittest.TestCase):
    def test_missing_python_creates_venv_from_tmp_and_pins_futu(self):
        calls = []

        class Result:
            def __init__(self, code=0):
                self.returncode = code

        def runner(argv, cwd):
            calls.append((list(argv), cwd))
            if argv[1:3] == ["-m", "venv"]:
                venv = Path(argv[3])
                (venv / "bin").mkdir(parents=True)
                py = venv / "bin" / "python"
                py.write_text("#!/bin/sh\nexit 0\n")
                py.chmod(0o755)
            return Result(0)

        with tempfile.TemporaryDirectory() as tmp:
            venv = Path(tmp) / "futu" / ".venv"
            req = Path(tmp) / "requirements-futu.txt"
            req.write_text("futu-api==10.12.7208\n")
            result = guard.bootstrap_venv(venv, req, system_python="/usr/bin/python3", runner=runner, cwd="/tmp")
            self.assertTrue(result["ok"], result)
            self.assertTrue(result["created"])
            self.assertEqual(calls[0][1], "/tmp")
            self.assertEqual(calls[0][0][:3], ["/usr/bin/python3", "-m", "venv"])
            self.assertIn("pip", calls[1][0])
            self.assertIn(str(req), calls[1][0])
            self.assertTrue(all(cwd == "/tmp" for _argv, cwd in calls))
            self.assertIn("site-packages", calls[-1][0][-1])

    def test_ready_venv_does_not_reinstall(self):
        calls = []

        class Result:
            returncode = 0

        def runner(argv, cwd):
            calls.append(list(argv))
            return Result()

        with tempfile.TemporaryDirectory() as tmp:
            venv = Path(tmp) / ".venv"
            (venv / "bin").mkdir(parents=True)
            py = venv / "bin" / "python"
            py.write_text("#!/bin/sh\nexit 0\n")
            py.chmod(0o755)
            req = Path(tmp) / "requirements-futu.txt"
            req.write_text("futu-api==10.12.7208\n")
            result = guard.bootstrap_venv(venv, req, runner=runner, cwd="/tmp")
            self.assertEqual(result["reason"], "ready")
            self.assertFalse(result["created"])
            self.assertEqual(len(calls), 1)
            self.assertNotIn("pip", calls[0])

    def test_bootstrap_commands_run_outside_workspace(self):
        commands = guard.bootstrap_commands(
            "/usr/bin/python3", "/workspace/futu/.venv", "/workspace/futu/hk-movers/requirements-futu.txt",
        )
        self.assertEqual(commands[0][:3], ["/usr/bin/python3", "-m", "venv"])
        self.assertIn("futu-api==10.12.7208", Path(RUNTIME / "requirements-futu.txt").read_text())
        text = (RUNTIME / "ensure_running.sh").read_text()
        self.assertIn("cd /tmp", text)
        self.assertIn("/workspace/futu/.venv", text)
        self.assertNotIn("start_opend.sh", text.split("set -euo pipefail", 1)[-1])
        self.assertNotIn("window-size manual", text)


class LivenessTests(unittest.TestCase):
    def test_pid_file_alone_is_not_alive(self):
        with tempfile.TemporaryDirectory() as tmp:
            runtime = Path(tmp)
            (runtime / "recover-timer.pid").write_text("999999\n")
            self.assertFalse(guard.timer_alive(runtime))
            (runtime / "daemon.pid").write_text("999999\n")
            self.assertFalse(guard.supervisor_alive(runtime))

    def test_lock_and_matching_process_count_as_alive(self):
        with tempfile.TemporaryDirectory() as tmp:
            runtime = Path(tmp)
            script = runtime / "recover_timer.sh"
            script.write_text(FAKE_TIMER)
            script.chmod(0o755)
            env = dict(os.environ, HK_MOVERS_DIR=str(runtime))
            proc = subprocess.Popen(["bash", str(script)], env=env)
            self.addCleanup(lambda: proc.poll() is None and proc.kill())
            deadline = time.time() + 5
            while time.time() < deadline and not guard.timer_alive(runtime):
                time.sleep(0.05)
            self.assertTrue(guard.timer_alive(runtime))
            os.kill(proc.pid, 9)
            proc.wait(timeout=5)
            deadline = time.time() + 5
            while time.time() < deadline and guard.lock_held(runtime / ".recover-timer.lock"):
                time.sleep(0.05)
            self.assertFalse(guard.lock_held(runtime / ".recover-timer.lock"))
            self.assertFalse(guard.timer_alive(runtime))

    def test_ensure_running_starts_one_timer_and_is_idempotent(self):
        with tempfile.TemporaryDirectory() as tmp:
            runtime = Path(tmp)
            venv = Path(tmp) / ".venv"
            (venv / "bin").mkdir(parents=True)
            stub = venv / "bin" / "python"
            stub.write_text("#!/usr/bin/env bash\nexit 0\n")
            stub.chmod(0o755)
            timer = runtime / "recover_timer.sh"
            timer.write_text(FAKE_TIMER)
            timer.chmod(0o755)
            env = dict(os.environ, HK_MOVERS_DIR=str(runtime), HK_MOVERS_VENV=str(venv))
            first = subprocess.run(
                ["bash", str(RUNTIME / "ensure_running.sh"), "--dir", str(runtime), "--venv", str(venv), "--skip-recover"],
                capture_output=True, text=True, env=env, timeout=20,
            )
            self.assertEqual(first.returncode, 0, first.stderr + first.stdout)
            deadline = time.time() + 5
            while time.time() < deadline and not guard.timer_alive(runtime):
                time.sleep(0.05)
            self.assertTrue(guard.timer_alive(runtime), first.stdout + first.stderr)
            pid = (runtime / "recover-timer.pid").read_text().strip()
            second = subprocess.run(
                ["bash", str(RUNTIME / "ensure_running.sh"), "--dir", str(runtime), "--venv", str(venv), "--skip-recover"],
                capture_output=True, text=True, env=env, timeout=20,
            )
            self.assertEqual(second.returncode, 0, second.stderr)
            self.assertIn("recover_timer is alive", second.stdout)
            self.assertEqual((runtime / "recover-timer.pid").read_text().strip(), pid)
            os.kill(int(pid), 9)
            time.sleep(0.2)


class ResumeGraceTests(unittest.TestCase):
    def test_supervisor_clock_jump_writes_resume_state(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location("hk_runtime_supervisor_resume", RUNTIME / "supervisor.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)

        class Clock:
            def __init__(self):
                self._wall = 1_700_000_000.0
                self._mono = 1000.0

            def wall(self):
                return self._wall

            def mono(self):
                return self._mono

            def sleep(self, seconds):
                self._mono += seconds
                self._wall += seconds

        with tempfile.TemporaryDirectory() as tmp:
            cfg = module.Config(tmp, watch_timer=False)
            clock = Clock()
            sup = module.Supervisor(cfg, clock, env={"PATH": os.environ["PATH"]})
            clock._wall += 180
            gap = sup.observe()
            self.assertGreaterEqual(gap, 20)
            state = json.loads((Path(tmp) / "resume-state.json").read_text())
            self.assertEqual(state["resumed_at_epoch"], int(clock.wall()))
            self.assertTrue(guard.resume_grace_active(tmp, now=clock.wall() + 30))
            self.assertFalse(guard.resume_grace_active(tmp, now=clock.wall() + guard.RESUME_GRACE_S + 1))

    def test_stale_snapshot_during_resume_grace_is_not_stuck(self):
        from datetime import datetime, timedelta, timezone
        hkt = timezone(timedelta(hours=8))
        now = datetime(2026, 12, 18, 14, 16, tzinfo=hkt)
        world = once.assemble({
            "runtime_dir": "/workspace/futu/hk-movers",
            "now": now,
            "stamp": now - timedelta(seconds=900),
            "stamp_text": "2026-12-18 14:01:00",
            "published_at": now - timedelta(seconds=900),
            "api_open": True,
            "telnet_open": True,
            "pids": [1, 2],
            "supervisor_running": True,
            "binary_ready": True,
            "interpreter_ready": True,
            "qot_logined": True,
            "qot_reason": "qot_logined",
            "resume_grace": True,
        })
        decided = once.plan(world)
        self.assertEqual(decided["action"], "noop_resume_grace")
        self.assertEqual(decided["exec"], [])
        world["resume_grace"] = False
        decided = once.plan(world)
        self.assertEqual(decided["action"], "alert_stale_while_supervisor_running")

    def test_resume_grace_does_not_hide_a_sticky_auth_stop(self):
        from datetime import datetime, timedelta, timezone
        hkt = timezone(timedelta(hours=8))
        now = datetime(2026, 12, 18, 14, 16, tzinfo=hkt)
        world = once.assemble({
            "runtime_dir": "/workspace/futu/hk-movers",
            "now": now,
            "stamp": now - timedelta(seconds=900),
            "api_open": True,
            "telnet_open": True,
            "pids": [1, 2],
            "supervisor_running": False,
            "binary_ready": True,
            "interpreter_ready": True,
            "qot_logined": False,
            "sticky": "auth_failed",
            "resume_grace": True,
            "pane_prompt": "Please enter account",
        })
        decided = once.plan(world)
        self.assertEqual(decided["action"], "alert_auth_failed")
        self.assertEqual(decided["exec"], [])


class WatchdogTests(unittest.TestCase):
    def test_supervisor_restarts_a_dead_timer(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location("hk_runtime_supervisor_watch", RUNTIME / "supervisor.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)

        class Clock:
            def __init__(self):
                self._wall = time.time()
                self._mono = 1000.0

            def wall(self):
                return self._wall

            def mono(self):
                return self._mono

            def sleep(self, seconds):
                self._mono += seconds
                self._wall += seconds

        with tempfile.TemporaryDirectory() as tmp:
            runtime = Path(tmp)
            script = runtime / "recover_timer.sh"
            script.write_text(FAKE_TIMER)
            script.chmod(0o755)
            cfg = module.Config(runtime, watch_timer=True, always_run=True)
            sup = module.Supervisor(cfg, Clock(), env=dict(os.environ, HK_MOVERS_DIR=str(runtime)))
            self.assertFalse(guard.timer_alive(runtime))
            sup.ensure_recover_timer()
            deadline = time.time() + 5
            while time.time() < deadline and not guard.timer_alive(runtime):
                time.sleep(0.05)
            self.assertTrue(guard.timer_alive(runtime), (runtime / "daemon.log").read_text() if (runtime / "daemon.log").exists() else "no log")
            self.assertIn("recover_timer was not alive", (runtime / "daemon.log").read_text())
            pid = int((runtime / "recover-timer.pid").read_text())
            os.kill(pid, 9)
            time.sleep(0.3)

    def test_recover_timer_script_survives_a_failed_check(self):
        text = (RUNTIME / "recover_timer.sh").read_text()
        self.assertIn("recover_check exited", text)
        self.assertIn("clock jumped", text)
        self.assertIn(".recover-timer.lock", text)
        body = text.split("set -u", 1)[-1]
        self.assertNotIn("start_opend.sh", body)
        self.assertNotIn("window-size", body)
        self.assertNotIn("FUTU_LOGIN", body)


class InstallSyntaxTests(unittest.TestCase):
    def test_runtime_scripts_parse(self):
        for name in ("ensure_running.sh", "recover_timer.sh", "recover_check.sh", "install.sh", "rollback.sh", "daemon.sh"):
            done = subprocess.run(["bash", "-n", str(RUNTIME / name)], capture_output=True, text=True)
            self.assertEqual(done.returncode, 0, name + done.stderr)
        for name in ("runtime_guard.py", "supervisor.py", "recover_once.py"):
            done = subprocess.run(
                [sys.executable, "-c", "import ast,sys; ast.parse(open(sys.argv[1]).read(), sys.argv[1])", str(RUNTIME / name)],
                capture_output=True, text=True,
            )
            self.assertEqual(done.returncode, 0, name + done.stderr)

    def test_install_dry_run_lists_self_healing_files(self):
        with tempfile.TemporaryDirectory() as tmp:
            runtime = Path(tmp)
            (runtime / "hk_movers_sync.py").write_text("# collector\n")
            (runtime / "run_sync.sh").write_text(
                "ACCT=7b1182dd30b47ee48707e5705c8569f8\nNS=f6577e29d4b249dea5a81b4f00443082\n"
            )
            before = {p.name: p.read_bytes() for p in runtime.iterdir()}
            done = subprocess.run(
                ["bash", str(RUNTIME / "install.sh"), "--dir", str(runtime), "--dry-run"],
                capture_output=True, text=True,
            )
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertIn("dry run", done.stdout)
            self.assertIn("ensure_running.sh", done.stdout)
            self.assertIn("recover_timer.sh", done.stdout)
            self.assertIn("recover_check.sh", done.stdout)
            self.assertEqual({p.name: p.read_bytes() for p in runtime.iterdir()}, before)

    def test_install_does_not_rewrite_existing_runtime_env(self):
        with tempfile.TemporaryDirectory() as tmp:
            runtime = Path(tmp)
            (runtime / "hk_movers_sync.py").write_text("# collector\n")
            (runtime / "run_sync.sh").write_text("#!/usr/bin/env bash\necho old\n")
            env_path = runtime / "runtime.env"
            env_path.write_text("HK_MOVERS_KV_ACCOUNT_ID=keepacct\nHK_MOVERS_KV_NAMESPACE_ID=keepns\n")
            env_path.chmod(0o600)
            done = subprocess.run(
                ["bash", str(RUNTIME / "install.sh"), "--dir", str(runtime)],
                capture_output=True, text=True,
            )
            self.assertEqual(done.returncode, 0, done.stderr)
            self.assertEqual(env_path.read_text(), "HK_MOVERS_KV_ACCOUNT_ID=keepacct\nHK_MOVERS_KV_NAMESPACE_ID=keepns\n")
            self.assertEqual(stat.S_IMODE(env_path.stat().st_mode), 0o600)
            self.assertTrue((runtime / "ensure_running.sh").is_file())


if __name__ == "__main__":
    unittest.main()
