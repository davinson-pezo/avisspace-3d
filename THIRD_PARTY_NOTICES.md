# Third-party materials

The MIT license in `LICENSE` applies to original AvisSpace code and documentation.
It does not relicense dependencies, model weights, recordings or photographs.

## BirdNET

BirdNET was developed by Stefan Kahl and collaborators. Cite Kahl et al. (2021),
*BirdNET: A deep learning solution for avian diversity monitoring*, Ecological
Informatics 61, 101236. https://doi.org/10.1016/j.ecoinf.2021.101236

The active model is **BirdNET+ V3.0.1 Global 12K**, in the FP32 b1 ONNX conversion by tphakala.
The [upstream release](https://doi.org/10.5281/zenodo.24362980) and
[pinned conversion](https://huggingface.co/tphakala/BirdNET-Plus-V3.0/tree/070e7e11f47cd8cf1ac57945ddb0665289a7a3e3/full) provide the weights under **Apache 2.0**.
The upstream acceptable-use policy and license are reproduced in
`licenses/birdnet-3.0.1/`. The original AvisSpace code remains MIT.

The output labels and weights are verified by SHA-256. The avian allowlist contains
the 9,788 Aves labels from the official V3.0.1 release table. All model labels were
checked against that table in output order. See [model setup](models/README.md).

The old 2.4 checkpoint remains a historical research artifact under its original terms.

## Recordings and photographs

Optional local catalogue recordings and photographs are excluded from Git,
including generated TypeScript modules, public image copies and the built HTML
that embeds them. A clean clone contains a clearly labeled synthetic demonstration
and accepts user audio; it does not silently substitute synthetic sound for an
unavailable field recording.

Verify each asset's author, original URL, license and modifications before including
it in a public release. Runtime iNaturalist photographs retain their own attribution
and license; lookup does not transfer copyright or grant a blanket MIT license.

## Software dependencies and external services

JavaScript dependencies are listed and locked in `frontend/package-lock.json`.
Python runtime dependencies are in `requirements.txt`; additional test dependencies
are in `requirements-dev.txt`. Their upstream licenses remain applicable. FFmpeg is
an optional separately installed decoder and is not distributed here.

The UI can request Google Fonts, taxon metadata from iNaturalist and photographs
from external hosts. Audio measurements run locally; those requests do not upload
the recording. Consult `docs/ARCHITECTURE.md` for the network boundary.
