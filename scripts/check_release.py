"""Check Git-visible files for accidental local assets and common secret formats.
This is a release hygiene check, not an exhaustive security or license audit.
"""
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]

def main():
    p = subprocess.run(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'],
                       cwd=ROOT, capture_output=True, check=True)
    files = sorted(set(p.stdout.decode().split('\0')) - {''})
    violations = []
    forbidden = {'node_modules', '.venv', '__pycache__', '.backups', 'dist', 'article'}
    for name in files:
        path = ROOT / name
        if not path.is_file():
            continue
        if (set(Path(name).parts) & forbidden or
                name in {'AvisSpace_3D.html', 'frontend/src/audio/birdImages.ts',
                         'frontend/src/audio/catalogAudio.ts'} or
                name.startswith(('frontend/local/', 'frontend/public/')) or
                path.suffix.lower() in {'.mp3', '.wav', '.flac', '.ogg', '.onnx', '.f32'} or
                path.name == '.env' or path.name.startswith('.env.')):
            violations.append(f'{name}: local/generated asset or environment file')
        if path.stat().st_size > 5 * 1024 * 1024:
            violations.append(f'{name}: unexpected file larger than 5 MiB')
        if path.suffix.lower() in {'.ts', '.tsx', '.js', '.cjs', '.mjs', '.py', '.json', '.html', '.md', '.command', '.yml'}:
            text = path.read_text(errors='replace')
            if re.search(r'data:(?:audio|image)/[^;]+;base64,[A-Za-z0-9+/=]{200,}', text):
                violations.append(f'{name}: embedded media')
            if re.search(r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}', text):
                violations.append(f'{name}: possible credential')
            if re.search(r'/(?:Users|Volumes)/[^\s"\']+', text):
                violations.append(f'{name}: machine-specific absolute path')
    if violations:
        print('\n'.join(violations))
        return 1
    print(f'PASS: {len(files)} Git-visible files; no excluded media, generated HTML, machine-specific paths or recognized credentials.')
    print('This check is not an exhaustive security or license audit. Review git diff before publishing.')
    return 0

if __name__ == '__main__':
    sys.exit(main())
