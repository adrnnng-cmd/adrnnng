#!/usr/bin/env bash
# Idempotent self-healing entrypoint for the Movers collector.
# Safe to call from any shell, a startup hook, or a rare fallback check.
# Lock-protected: a second caller exits 0 without starting duplicate daemons.
# Never kills OpenD, never runs start_opend.sh, never sets tmux window-size,
# and never puts FUTU_LOGIN_* on argv or in logs.
set -euo pipefail

DIR=${HK_MOVERS_DIR:-/workspace/futu/hk-movers}
VENV=${HK_MOVERS_VENV:-/workspace/futu/.venv}
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
VENV_ONLY=0
SKIP_RECOVER=0

while [ $# -gt 0 ]; do
  case "$1" in
    --dir) DIR=$2; shift 2 ;;
    --venv) VENV=$2; shift 2 ;;
    --venv-only) VENV_ONLY=1; shift ;;
    --skip-recover) SKIP_RECOVER=1; shift ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

export HK_MOVERS_DIR="$DIR"
export HK_MOVERS_VENV="$VENV"
SDK_PYTHON="$VENV/bin/python"
GUARD="$HERE/runtime_guard.py"
REQUIREMENTS="$DIR/requirements-futu.txt"
[ -f "$REQUIREMENTS" ] || REQUIREMENTS="$HERE/requirements-futu.txt"

mkdir -p "$DIR"

# Serialise callers. A concurrent ensure is a successful no-op.
exec 9>"$DIR/.ensure.lock"
if ! flock -n 9; then
  echo "ensure_running: another ensure holds $DIR/.ensure.lock"
  exit 0
fi

bootstrap_venv() {
  if [ -x "$SDK_PYTHON" ]; then
    # Present interpreter: still confirm the SDK import from /tmp.
    if (cd /tmp && "$SDK_PYTHON" -c 'import futu,sys; p=(getattr(futu,"__file__","") or "").replace("\\","/"); sys.exit(0 if "site-packages" in p else 2)'); then
      return 0
    fi
  fi
  echo "ensure_running: bootstrapping $VENV from $REQUIREMENTS (cwd /tmp)"
  /usr/bin/python3 "$GUARD" bootstrap-venv --dir "$DIR" --venv "$VENV" --requirements "$REQUIREMENTS"
}

bootstrap_venv

if [ "$VENV_ONLY" = 1 ]; then
  exit 0
fi

if /usr/bin/python3 "$GUARD" timer-alive --dir "$DIR"; then
  echo "ensure_running: recover_timer is alive"
else
  echo "ensure_running: starting recover_timer detached"
  /usr/bin/python3 "$GUARD" start-timer --dir "$DIR"
fi

if [ "$SKIP_RECOVER" = 1 ]; then
  exit 0
fi

if /usr/bin/python3 "$GUARD" needs-recovery --dir "$DIR" --python "$SDK_PYTHON"; then
  echo "ensure_running: supervisor or quote login is not healthy; running recover_check"
  bash "$HERE/recover_check.sh" || true
else
  echo "ensure_running: supervisor and quote login are healthy"
fi
