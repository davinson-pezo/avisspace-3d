# Optional local catalogue

Local recordings and photographs are deliberately excluded from Git. Do not copy
unverified assets into the repository's tracked files.

`frontend/scripts/prepare-local-media.mjs` runs before development and production
builds. It discovers recordings with known catalogue IDs at
`audio/calls/<id>_real.mp3` and generates `frontend/src/audio/catalogAudio.ts`.
The catalogue only displays recordings installed locally, plus the synthetic Coda.
A clean clone contains no field recordings and starts with that explicit synthetic
demonstration. Uploaded audio is still supported. No missing field recording is
silently replaced with synthetic audio.

Photographs can be supplied in the ignored `frontend/local/birdImages.ts` module,
using the named `BIRD_IMG_*` exports listed in the preparation script. Without it,
empty image exports are generated; the interface can still use species-photo lookup
for identified uploads. Generated modules must not be committed.

The full local-catalogue regression requires the original 17 recordings. Run
`npm run build` followed by `npm run test:catalog`. The regular `npm test` suite
does not require those recordings or photographs.

Before distributing any media, record its source URL, author, license, permitted
modifications and attribution. A photograph's species identity is not evidence
that its license permits redistribution.
