"""Install the pinned BirdNET ONNX conversion and verify both file hashes."""
from pathlib import Path
import hashlib
import os
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
REVISION = '650fcdf750f271205fd12758fcc66953cb223a6f'
BASE = f'https://huggingface.co/justinchuby/BirdNET-onnx/resolve/{REVISION}/'
FILES = [
    ('model.onnx', 'birdnet_model.onnx', '03f58f51eec117866e4896ceb90dda4723d3d3d9eb9a3be0e82a6e626274ce40'),
    ('BirdNET_GLOBAL_6K_V2.4_Labels.txt', 'BirdNET_GLOBAL_6K_V2.4_Labels.txt', 'b50b77b7c3dfe40cd637e8cccdca0173a0a4ddee8867b830ff3c1a566f477f16'),
]

def sha256(path):
    h = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(chunk)
    return h.hexdigest()

def main():
    print('BirdNET model: CC BY-NC-SA 4.0, separate from the AvisSpace MIT license.')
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
