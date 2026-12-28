#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ]; then
  STRIDE_PYTHON=""
  for candidate in python3.12 python3.13 python3.11 python3; do
    if command -v "$candidate" >/dev/null 2>&1 && "$candidate" -c 'import sys; assert (3,11) <= sys.version_info[:2] < (3,14)' 2>/dev/null; then
      STRIDE_PYTHON="$candidate"
      break
    fi
  done
  if [ -z "$STRIDE_PYTHON" ]; then
    echo "Install Python 3.12 from python.org, then run this setup again."
    exit 1
  fi
  "$STRIDE_PYTHON" -m venv .venv
fi
.venv/bin/python -m pip install -r requirements.lock
if command -v npm >/dev/null 2>&1; then
  npm ci
  echo "Setup complete. Double-click Start Mac.command."
else
  echo "Python setup complete. Install Node.js LTS for the desktop window."
  echo "Start Mac.command will open the browser version for now."
fi
read -r -p "Press Enter to close." _

