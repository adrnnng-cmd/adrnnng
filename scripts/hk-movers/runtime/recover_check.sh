#!/usr/bin/env bash
# One idempotent recovery pass. recover_once.py takes .recover.lock itself.
# The process is system Python so a missing SDK venv still reaches the pass.
# Credentials stay in the environment; they are never arguments.
set -euo pipefail
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
DIR=${HK_MOVERS_DIR:-$HERE}
SDK_PYTHON=${HK_MOVERS_SDK_PYTHON:-${HK_MOVERS_VENV:-/workspace/futu/.venv}/bin/python}
SCRIPT="$DIR/recover_once.py"
[ -f "$SCRIPT" ] || SCRIPT="$HERE/recover_once.py"
exec /usr/bin/python3 "$SCRIPT" --run --dir "$DIR" --python "$SDK_PYTHON"
