"""Install the pinned BirdNET ONNX conversion and verify both file hashes."""
from pathlib import Path
import hashlib
import os
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
REVISION = '070e7e11f47cd8cf1ac57945ddb0665289a7a3e3'
BASE = f'https://huggingface.co/tphakala/BirdNET-Plus-V3.0/resolve/{REVISION}/full/'
FILES = [('birdnet-plus-v3.0.1-fp32-b1.onnx', 'birdnet-plus-v3.0.1-fp32-b1.onnx', '835efeb33c84c5ac8c1591d33dd99c61cdb306d5bc273e811290de625a19b88e'), ('birdnet-plus-v3.0.1-labels-b1.txt', 'birdnet-plus-v3.0.1-labels-b1.txt', 'ab212fdd39cc0f8be920308fbe7e793abad17d3dca07310b1590d032c36e4dc3')]

def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

def main():
    print('BirdNET model: Apache 2.0 with the upstream acceptable-use policy, separate from the AvisSpace MIT license.')
    print('See THIRD_PARTY_NOTICES.md for attribution and source conditions.')
    target = ROOT / 'models'
    target.mkdir(exist_ok=True)
    for remote, local, expected in FILES:
        destination = target / local
        if destination.exists():
            if sha256(destination) != expected:
                raise SystemExit(f'Hash mismatch: {destination}. Existing file was not overwritten.')
            print(f'Verified existing {local}')
            continue
        fd, name = tempfile.mkstemp(prefix='.download-', dir=target)
        os.close(fd)
        temp = Path(name)
        try:
            with urllib.request.urlopen(BASE + remote, timeout=120) as response, temp.open('wb') as out:
                while chunk := response.read(1024 * 1024):
                    out.write(chunk)
            if sha256(temp) != expected:
                raise SystemExit(f'Download hash mismatch for {remote}; file not installed.')
            temp.replace(destination)
            print(f'Installed and verified {local}')
        finally:
            temp.unlink(missing_ok=True)

if __name__ == '__main__':
    main()
