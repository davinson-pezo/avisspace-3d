# Third-party materials

The MIT license in `LICENSE` applies to original AvisSpace code and documentation.
It does not relicense dependencies, model weights, recordings or photographs.

## BirdNET

BirdNET was developed by Stefan Kahl and collaborators. Cite Kahl et al. (2021),
*BirdNET: A deep learning solution for avian diversity monitoring*, Ecological
Informatics 61, 101236. https://doi.org/10.1016/j.ecoinf.2021.101236

The optional ONNX file is the initial FP32 conversion published by **justinchuby**:
[BirdNET-onnx, pinned revision](https://huggingface.co/justinchuby/BirdNET-onnx/tree/650fcdf750f271205fd12758fcc66953cb223a6f).
The [model card](https://huggingface.co/justinchuby/BirdNET-onnx/blob/650fcdf750f271205fd12758fcc66953cb223a6f/README.md)
declares **CC BY-NC-SA 4.0 for the model**, including a noncommercial restriction.
The converter repository's MIT code license does not override the model license.
Upstream project: https://github.com/birdnet-team/BirdNET-Analyzer
License terms: https://creativecommons.org/licenses/by-nc-sa/4.0/

Weights are not included in Git. `scripts/download_model.py` downloads the pinned
files and checks their SHA-256 hashes. The local filename is changed; the weights
are not modified. Saved source evidence is in `licenses/birdnet/`.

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
