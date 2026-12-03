import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (process.argv[2] === 'source') {
  copyFileSync(path.join(frontend, 'dev.html'), path.join(frontend, 'index.html'));
} else if (process.argv[2] === 'built') {
  copyFileSync(path.join(frontend, 'dist/index.html'), path.join(frontend, '../AvisSpace_3D.html'));
} else {
  throw Error('Expected source or built');
}
