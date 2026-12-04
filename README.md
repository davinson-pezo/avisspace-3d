# 🐦 AvisSpace 3D

[![CI](https://github.com/davinson-pezo/avisspace-3d/actions/workflows/ci.yml/badge.svg)](https://github.com/davinson-pezo/avisspace-3d/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Three.js-61DAFB.svg)](docs/ARCHITECTURE.md)
[![BirdNET](https://img.shields.io/badge/BirdNET-V3.0.1%20ONNX%20(11.7k%20classes)-blueviolet.svg)](models/README.md)
[![Python](https://img.shields.io/badge/python-3.11--3.13-blue.svg)](requirements.txt)
[![Local First](https://img.shields.io/badge/runtime-local%20%C2%B7%20no%20LLM-brightgreen.svg)](docs/ARCHITECTURE.md)

Explore birdsong through synchronized audio, spectrograms and three-dimensional acoustic trajectories. **AvisSpace 3D** computes measurements in the browser, optionally identifies candidate species with local **BirdNET ONNX**, and generates traceable deterministic acoustic reports **without an LLM or cloud subscription**.

> [!NOTE]
> **Scientific scope:** This is exploratory scientific software. BirdNET scores are uncalibrated classifier outputs, not probabilities of presence; heuristic acoustic clusters are not validated biological syllable types. The application does not translate birdsong or infer behavioral meaning (alarm, courtship, territoriality or emotional state).

---

## 📸 Screenshots

**Expanded 3D Acoustic Manifold (40 MFCCs → PCA) with synchronized frame descriptors and mini-spectrogram:**

![AvisSpace 3D expanded 40-MFCC acoustic manifold](docs/assets/screenshot-manifold.png)

**Time–Frequency–Amplitude view with synchronized spectrogram, candidate segments, and deterministic Markdown acoustic report (no LLM):**

![AvisSpace 3D spectrogram and deterministic acoustic report](docs/assets/screenshot-report.png)

---

## ✨ Features

| Feature | What it does |
| :--- | :--- |
| 🌌 **3D Acoustic Manifold** | Computes a 40-MFCC (64 triangular Mel filters, orthonormal DCT-II) + deterministic Jacobi PCA projection in the browser, plus alternative acoustic views. |
| 📊 **Synchronized Spectrogram** | Time–frequency view with non-destructive visual dB floor (`−80` / `−60` / `−45 dB`), optional median background attenuation, playback cursor and segment isolation. |
| 🔤 **Heuristic Event & Transition Summary** | Energy-hysteresis segmentation, online clustering and first-order empirical transition matrix with conditional entropy and repetition summary. |
| 🎧 **Local BirdNET+ V3.0.1 ONNX** | Optional loopback Python service (`127.0.0.1:8095`) running 11,725 classes on 5-s overlapping windows with temporal support and explicit abstention rules. |
| 📄 **Deterministic Evidence Reports** | Reproducible Markdown reports and JSON/CSV exports bound to the canonical mono WAV **SHA-256** hash — generated with zero LLM calls. |
| 📦 **Single-File Build** | Compiles via Vite into a standalone `AvisSpace_3D.html` with browser upload and microphone input. |

---

## 🧭 Architecture

![AvisSpace 3D system architecture](docs/assets/architecture.svg)

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for signal-processing conventions, numerical parameters and runtime network boundaries.

---

## 🚀 Quick Start: Viewer Only

Install **Node.js 22+** with npm. From the repository root:

```sh
npm run setup
npm run dev
```

Open the local address printed by Vite (normally `http://localhost:3000`). The viewer and measurements do not require Python or model weights.

A clean clone starts with **Coda**, a labeled synthetic demonstration. Use **Upload** for your own recording (WAV, MP3, etc.). Optional local catalogue recordings and photos are excluded from this repository; see [docs/LOCAL_MEDIA.md](docs/LOCAL_MEDIA.md).

Build the standalone application:

```sh
npm run build
```

This writes `AvisSpace_3D.html` at the repository root. Open it directly in a modern WebGL-capable browser. The generated HTML is not tracked in Git because it may embed local recordings and photographs. Browser audio/microphone permissions and codec support vary; WAV is a reliable interchange format, and microphone capture requires a permitted context such as `localhost`.

---

## 🧠 Enable Local BirdNET Identification

Use **Python 3.11–3.13** (or another version with prebuilt ONNX Runtime wheels). The numerical verification environment and limits are described in [docs/TESTING.md](docs/TESTING.md). From the repository root, on macOS/Linux:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python scripts/download_model.py
python scripts/avis_ai_service.py
```

The model is approximately 345 MB (329 MiB). Its separate **Apache 2.0** terms and upstream acceptable-use policy apply; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Downloads are pinned and verified by SHA-256. For an existing installation, see the [BirdNET migration notes](docs/BIRDNET_3_MIGRATION.md). FFmpeg is optional for the service's decoder fallback; install it separately if needed. No language model is installed or started.

The service listens on **`127.0.0.1:8095`**. Keep it local; it is not a public API (see [SECURITY.md](SECURITY.md)). Leave that terminal open while using the viewer, and press `Ctrl+C` to stop it. On Windows, use `.venv\Scripts\activate` and run the same Python commands.

On macOS, after building and installing the model, the local launchers also work:

- `Start_AvisSpace.command`: start BirdNET and open the built HTML.
- `Stop_AvisSpace.command`: stop the identified AvisSpace service on port 8095.

`AVIS_PYTHON` can point to a specific Python executable. `AVIS_BIRDNET_THREADS` controls inference threads (default: `2`). No language model is required or started.

---

## 🧪 Development and Tests

```sh
npm run setup
python3 -m pip install -r requirements-dev.txt
npm test
npm run build
npm run check:release
```

Set `AVIS_PYTHON=.venv/bin/python` when running tests with that virtual environment. With all 17 optional local recordings installed, also run `npm run test:catalog` after the build. CI runs the source-only build and regression suite without private recordings or model downloads. Passing software tests does not establish independent taxonomic accuracy.

---

## 📁 Repository Layout

```text
frontend/       React, TypeScript, Three.js and Vite
scripts/        BirdNET service, model download and repository checks
tests/          Numerical, report and photo-matching regression checks
docs/           Architecture, testing, diagrams and optional local media docs
models/         Model installation notes; downloaded binaries ignored
audio/          Local media notes; recordings ignored
licenses/       Saved provenance for third-party components
```

---

## 📜 License and Citation

Original AvisSpace code is licensed under **MIT**, copyright 2026 Davinson Pezo. Third-party assets retain their own licenses; see [LICENSE](LICENSE), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [CITATION.cff](CITATION.cff). No public release DOI has been assigned yet.

Author: **Davinson Pezo, PhD**, DataQuorum, Jülich, Germany.
[ORCID](https://orcid.org/0000-0001-8978-9498) · [DataQuorum](https://dataquorum.net) · [GitHub](https://github.com/davinson-pezo/avisspace-3d)
