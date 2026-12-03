# AvisSpace 3D

Explore birdsong through synchronized audio, spectrograms and three-dimensional
acoustic trajectories. AvisSpace computes measurements in the browser, optionally
identifies candidate species with local BirdNET, and generates traceable acoustic
reports **without an LLM or subscription**.

This is exploratory scientific software. Species scores are not calibrated
probabilities; acoustic clusters are not validated biological syllable types.
The application does not translate birdsong or infer behavioral meaning.

## Features

- A 40-MFCC / PCA acoustic manifold and alternative acoustic views.
- Synchronized spectrogram, playback, frame descriptors and segment inspection.
- First-order transition summaries for candidate acoustic clusters.
- Local BirdNET GLOBAL 6K V2.4 ONNX identification with temporal evidence and abstention.
- Deterministic reports and JSON/CSV exports linked to a sample hash.
- English interface; browser upload and microphone input.

## Quick start: viewer only

Install Node.js 22 or later with npm. From this repository's root:

```sh
npm run setup
npm run dev
```

Open the local address printed by Vite (normally `http://localhost:3000`).
The viewer and measurements do not require Python or model weights.
A clean clone starts with **Coda**, a labeled synthetic demonstration. Use **Upload**
for your own recording. Optional local catalogue recordings and photos are excluded
from this repository; see [local media setup](docs/LOCAL_MEDIA.md).

Build the standalone application:

```sh
npm run build
```

This writes `AvisSpace_3D.html` at the repository root. Open it directly in a modern
WebGL-capable browser. The generated HTML is not tracked because it may contain
local recordings and photographs. Browser audio/microphone permissions and codec
support vary; WAV is a useful interchange format. Microphone capture requires a
browser context that permits it, such as localhost.

## Enable local BirdNET identification

Use Python 3.11–3.13 (or another version with prebuilt ONNX Runtime wheels). The
numerical verification environment and limits are described in [testing](docs/TESTING.md).
From the repository root, on macOS/Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python scripts/download_model.py
python scripts/avis_ai_service.py
```

The model is approximately 52 MB. Its separate **CC BY-NC-SA 4.0** conditions apply;
see [third-party notices](THIRD_PARTY_NOTICES.md). Downloads are pinned and verified.
FFmpeg is optional for the service's decoder fallback; install it separately if
needed. No language model is installed or started.

The service listens on **127.0.0.1:8095**. Keep it local; it is not a public API.
Leave that terminal open and use the viewer. `Ctrl+C` stops this foreground service.
On Windows, use `.venv\Scripts\activate` and run the same Python commands.

On macOS, after building and installing the model, the local launchers also work:

- `Start_AvisSpace.command`: start BirdNET and open the built HTML.
- `Stop_AvisSpace.command`: stop the identified AvisSpace service on port 8095.

`AVIS_PYTHON` can point to a specific Python executable. `AVIS_BIRDNET_THREADS`
controls inference threads (default: 2). No language model is required or started.

## Development and tests

```sh
npm run setup
python3 -m pip install -r requirements-dev.txt
npm test
npm run build
npm run check:release
```

Set `AVIS_PYTHON=.venv/bin/python` when running tests with that virtual environment.
With all 17 original local recordings installed, also run `npm run test:catalog`
after the build. CI runs the source-only build and regression suite without private
recordings or model downloads. These checks do not establish taxonomic accuracy.

## Repository layout

```text
frontend/       React, TypeScript, Three.js and Vite
scripts/        BirdNET service, model download and repository checks
tests/          Numerical, report and photo-matching regression checks
docs/           Architecture, testing and optional local media documentation
models/         Model installation notes; downloaded binaries ignored
audio/          Local media notes; recordings ignored
licenses/       Saved provenance for third-party components
```

## License and citation

Original AvisSpace code is **MIT**, copyright 2026 Davinson Pezo.
Third-party assets retain their own licenses. See `LICENSE`,
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and `CITATION.cff`.
No public release DOI has been assigned yet.

Author: **Davinson Pezo, PhD**, DataQuorum, Jülich, Germany.
[ORCID](https://orcid.org/0000-0001-8978-9498) · [DataQuorum](https://dataquorum.net)
