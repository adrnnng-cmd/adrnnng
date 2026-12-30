#!/usr/bin/env bash
# Local 5-minute recovery loop. Holds .recover-timer.lock for the life of the
# process so a pid file alone cannot look alive. Survives a failed recover_check
# and a host pause/resume (wall clock jumps). Does not kill OpenD, does not run
# start_opend.sh, and does not put login secrets on argv or in the log.
set -u
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
DIR=${HK_MOVERS_DIR:-$HERE}
INTERVAL=${HK_MOVERS_TIMER_INTERVAL:-300}
JUMP=${HK_MOVERS_TIMER_JUMP:-20}
LOG="$DIR/recover-timer.log"
ONCE=0
if [ "${1:-}" = "--once" ]; then
  ONCE=1
fi

mkdir -p "$DIR"
cd "$DIR" || exit 1

log() {
  printf '[%s] %s\n' "$(TZ=Asia/Hong_Kong date '+%Y-%m-%d %H:%M:%S HKT')" "$*" >> "$LOG"
}

trim() {
  /usr/bin/python3 "$HERE/runtime_guard.py" trim-log --dir "$DIR" --log "$LOG" --keep 2000 >/dev/null 2>&1 8>&- || true
  /usr/bin/python3 "$HERE/runtime_guard.py" trim-log --dir "$DIR" --log "$DIR/daemon.log" --keep 2000 >/dev/null 2>&1 8>&- || true
}

wait_interval() {
  /usr/bin/python3 - "$INTERVAL" "$JUMP" 8>&- <<'PY'
import sys, time
interval = float(sys.argv[1])
jump = float(sys.argv[2])
wall0, mono0 = time.time(), time.monotonic()
deadline = mono0 + interval
while True:
    now_m = time.monotonic()
    now_w = time.time()
    if (now_w - wall0) - (now_m - mono0) >= jump:
        raise SystemExit(10)
    if now_m >= deadline:
        raise SystemExit(0)
    time.sleep(min(5.0, max(0.1, deadline - now_m)))
PY
}

run_pass() {
  local ensure="" check="" status=0
  if [ -f "$DIR/ensure_running.sh" ]; then
    ensure="$DIR/ensure_running.sh"
  elif [ -f "$HERE/ensure_running.sh" ]; then
    ensure="$HERE/ensure_running.sh"
  fi
  if [ -n "$ensure" ]; then
    # Recreate a missing venv after a box replace before the recovery pass.
    bash "$ensure" --dir "$DIR" --venv-only >> "$LOG" 2>&1 8>&- || log "venv bootstrap failed"
  fi
  if [ -f "$DIR/recover_check.sh" ]; then
    check="$DIR/recover_check.sh"
  else
    check="$HERE/recover_check.sh"
  fi
  bash "$check" >> "$LOG" 2>&1 8>&- || status=$?
  if [ "$status" != 0 ]; then
    log "recover_check exited $status"
  fi
  trim
}

# A second timer exits at once. The lock is the liveness signal.
exec 8>"$DIR/.recover-timer.lock"
if ! flock -n 8; then
  log "another recover_timer already holds .recover-timer.lock; exiting"
  exit 0
fi
printf '%s\n' "$$" > "$DIR/recover-timer.pid"
trap 'rm -f "$DIR/recover-timer.pid"' EXIT

log "recover_timer started pid=$$ interval=${INTERVAL}s"

# Outer loop: a transient failure must not take the timer down.
while true; do
  run_pass || log "recovery pass failed"
  if [ "$ONCE" = 1 ]; then
    break
  fi
  wait_interval
  status=$?
  if [ "$status" = 10 ]; then
    log "clock jumped ahead of the monotonic clock; running a recovery pass"
    /usr/bin/python3 "$HERE/runtime_guard.py" write-resume --dir "$DIR" --jump "$JUMP" >/dev/null 2>&1 8>&- || true
  elif [ "$status" != 0 ]; then
    log "wait_interval exited $status"
  fi
done

log "recover_timer stopped pid=$$"
exit 0
