# BirdNET+ V3.0.1

Run `python3 scripts/download_model.py` from the webapp root to install the pinned
Global 12K FP32 b1 ONNX conversion and its labels. The downloader verifies both files.
The runtime uses this exact pair. Older BirdNET files are not used by the service.

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `birdnet-plus-v3.0.1-fp32-b1.onnx` | 344,606,647 | `835efeb33c84c5ac8c1591d33dd99c61cdb306d5bc273e811290de625a19b88e` |
| `birdnet-plus-v3.0.1-labels-b1.txt` | 470,040 | `ab212fdd39cc0f8be920308fbe7e793abad17d3dca07310b1590d032c36e4dc3` |

The graph accepts mono 32 kHz audio in fixed 160,000-sample windows. AvisSpace uses
a 2.5 s nominal hop and ranks the 11,725 outputs by maximum score.
It uses the sigmoid scores already emitted by the graph.

[Upstream model](https://doi.org/10.5281/zenodo.24362980) · [Pinned conversion](https://huggingface.co/tphakala/BirdNET-Plus-V3.0/tree/070e7e11f47cd8cf1ac57945ddb0665289a7a3e3/full)

License: Apache 2.0 with the upstream acceptable-use policy. Both texts are in
`licenses/birdnet-3.0.1/`. The weights and original output labels are ignored by Git.
The avian lookup contains all 9,788 names with `taxon_group=Aves` in the
[official label table](https://zenodo.org/records/24362980/files/BirdNET%2B_V3.0_Global_12K_Labels.csv?download=1).
All 11,725 scientific names match the runtime labels in output order.
The official CSV SHA-256 is `88d976477fac81127ac8ac4c215c37749d0a6537944112ea606d321317cb7640`.
