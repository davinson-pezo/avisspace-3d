#!/bin/bash
set -euo pipefail
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"
if [ ! -f "$DIR/AvisSpace_3D.html" ]; then
    echo "Build the application first: npm run build"
    exit 1
fi
PORT=8095
LOG_PATH="${TMPDIR:-/tmp}/avisspace-birdnet-${UID}.log"
PYTHON_BIN=""
for candidate in "${AVIS_PYTHON:-}" "$DIR/.venv/bin/python3" "$(command -v python3 || true)"; do
    if [ -n "$candidate" ] && [ -x "$candidate" ] && "$candidate" -c 'import numpy, onnxruntime' >/dev/null 2>&1; then
        PYTHON_BIN="$candidate"
        break
    fi
done
if [ -z "$PYTHON_BIN" ]; then
    echo "Python with numpy and onnxruntime is required. See README.md."
    exit 1
fi
check_status() {
    "$PYTHON_BIN" - <<'PY'
import json,urllib.request,sys
try:
    with urllib.request.urlopen('http://127.0.0.1:8095/api/status',timeout=2) as r:data=json.load(r)
    if data.get('service')!='AvisSpace BirdNET Service':sys.exit(2)
    if not data.get('birdnet',{}).get('checkpointVersion','').startswith('BirdNET+ V3.0.1'):sys.exit(4)
    if not data.get('birdnet',{}).get('available'):print(data.get('birdnet',{}).get('error'));sys.exit(3)
except Exception:sys.exit(1)
PY
}
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
    if ! check_status; then
        echo "Port $PORT is occupied by another service or BirdNET is unavailable. That process will not be modified."
        exit 1
    fi
else
    echo "Starting BirdNET+ V3.0.1 at 127.0.0.1:$PORT. No LLM is started."
    AVIS_PORT="$PORT" nohup "$PYTHON_BIN" -u scripts/avis_ai_service.py >"$LOG_PATH" 2>&1 &
    ready=0
    for attempt in {1..20}; do
        if check_status; then ready=1; break; fi
        sleep 1
    done
    if [ "$ready" != 1 ]; then
        echo "BirdNET failed to start. Log: $LOG_PATH"
        exit 1
    fi
fi
echo "BirdNET is available. Acoustic reporting uses no LLM."
open "$DIR/AvisSpace_3D.html"
