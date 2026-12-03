# Verification

`npm test` runs audio and manifold regression tests, an independent NumPy PCA
reference, deterministic report assertions, exact species-photo matching, and
Python service contract tests. PCA reference verification follows the JS fixture
generator. No model is downloaded and no live inference is required for these tests.

Install frontend dependencies with `npm run setup` and Python test dependencies
with `python3 -m pip install -r requirements-dev.txt`. Use `AVIS_PYTHON` to select a
virtual-environment interpreter. `npm run build` checks TypeScript and creates the
single-file HTML. `npm run check:release` inspects Git-visible files for local
assets, generated artifacts and selected credential/path patterns.

The existing numerical reference work used Node 22.22.3, Python 3.14.4, NumPy 2.4.4
and SciPy 1.17.1 on Apple Silicon macOS. Requirements specify compatibility ranges,
not an exact cross-platform reproducibility lock. CI is configured for Node 22 and
Python 3.12 on Linux; its first remote execution must be checked after publication.

Passing software tests does not establish independent biological validity,
identification accuracy, browser performance or robustness on all recordings.
