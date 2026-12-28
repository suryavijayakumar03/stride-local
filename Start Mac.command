#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ]; then
  echo "Please run Setup Mac.command first."
  read -r -p "Press Enter to close." _
  exit 1
fi
if [ -d node_modules/electron ] && command -v npm >/dev/null 2>&1; then
  npm start
else
  .venv/bin/python -m stride
fi

