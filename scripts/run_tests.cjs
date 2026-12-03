const {spawnSync} = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const python = process.env.AVIS_PYTHON || 'python3';
// PCA reference consumes the fixture written by manifold-regression.cjs.
const commands = [
 ['node','frontend/scripts/prepare-local-media.mjs'],
 ['node','tests/audio-regression.cjs'],
 ['node','tests/manifold-regression.cjs'],
 [python,'tests/manifold-reference.py'],
 ['node','tests/report-regression.cjs'],
 ['node','tests/species-photo-regression.cjs'],
 [python,'tests/test_scientific_contracts.py'],
 [python,'tests/test_species_photo.py'],
];
for (const [command,...args] of commands) {
 const result = spawnSync(command,args,{cwd:root,stdio:'inherit'});
 if (result.error) console.error(result.error.message);
 if (result.status !== 0) process.exit(result.status || 1);
}
