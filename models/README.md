# Optional BirdNET model

Run `python3 scripts/download_model.py` from the repository root. It installs and
verifies the pinned ONNX and class labels without overwriting an unexpected file.
Weights and labels are ignored by Git; no language model is used.

- ONNX: `birdnet_model.onnx`, 51,722,453 bytes.
- SHA-256: `03f58f51eec117866e4896ceb90dda4723d3d3d9eb9a3be0e82a6e626274ce40`.
- Labels: `BirdNET_GLOBAL_6K_V2.4_Labels.txt`, 6,522 classes.
- Labels SHA-256: `b50b77b7c3dfe40cd637e8cccdca0173a0a4ddee8867b830ff3c1a566f477f16`.

Source and separate CC BY-NC-SA 4.0 conditions:
[third-party notices](../THIRD_PARTY_NOTICES.md). The repository's MIT license does
not cover these weights. Model identity does not establish classification accuracy
on a particular recording.
