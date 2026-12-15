#!/usr/bin/env bash
# One-time dev bootstrap for a fresh checkout: creates the Python venv every
# from-source flow expects at .venv — the browser dev flow runs its
# cognios-server directly, and the Tauri desktop shell falls back to it when
# no packaged sidecar binary is present (src-tauri/src/lib.rs, resolution step 3).
#
# Usage: bash packaging/setup_dev_env.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VENV="$ROOT/.venv"

# Windows (Git Bash) has `python` and puts the venv's programs in Scripts, not bin.
if [ "${OS:-}" = "Windows_NT" ]; then PY=python BIN="$VENV/Scripts"; else PY=python3 BIN="$VENV/bin"; fi

git -C "$ROOT" submodule update --init stt/moonshine-tiny # offline voice model
"$PY" -m venv "$VENV"
# The cogniwork package (server, engine, connectors) + inbound-messaging extras.
# aisuite comes in as a regular dependency (git-pinned in pyproject.toml until
# the next PyPI release).
"$BIN/python" -m pip install --quiet --upgrade pip
(cd "$ROOT" && "$BIN/python" -m pip install --quiet -e ".[messaging,dev]") # pip on Windows rejects /c/... paths

"$BIN/python" -c 'import aisuite, cogniwork' # fail loudly if the wiring broke
echo "Ready: $VENV"
echo "  server: $BIN/cognios-server --cwd /path/to/your/project --port 8765"
