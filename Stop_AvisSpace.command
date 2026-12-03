#!/bin/bash
set -euo pipefail
# Stop only the service that identifies itself as AvisSpace BirdNET on its own port.
python3 - <<'PY'
import json,urllib.request,sys
try:
    with urllib.request.urlopen('http://127.0.0.1:8095/api/status',timeout=3) as r:data=json.load(r)
except Exception:
    print('BirdNET is not responding on 8095. No process was stopped.');sys.exit(0)
if data.get('service')!='AvisSpace BirdNET Service':
    print('Port 8095 belongs to another service. It will not be modified.');sys.exit(1)
request=urllib.request.Request('http://127.0.0.1:8095/api/shutdown',data=b'',method='POST')
with urllib.request.urlopen(request,timeout=3) as r:result=json.load(r)
print(result.get('message','BirdNET stopped.'))
PY
