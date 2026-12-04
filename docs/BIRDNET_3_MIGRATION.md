# BirdNET+ 3.0.1 migration

The default and only production classifier is the pinned Global 12K FP32 b1
ONNX export. Install it with `python3 scripts/download_model.py`, build with
`npm run build` and restart the local service. The macOS launchers use port 8095.
If a previous service is running, stop it before using the updated launcher.

The model consumes mono 32 kHz audio in fixed 5 s windows. The wrapper preserves
input amplitude, uses a nominal 2.5 s hop, pads short clips and aligns the final
window to the end. The graph supplies sigmoid scores directly. Reports preserve
the model name and input parameters returned by the service. They display the
original analysis sample rate separately from the inference sample rate.

The model covers multiple taxa. AvisSpace accepts bird identifications only for
names found in its versioned Aves lookup. A leading class outside that lookup
triggers abstention. The optional regional prior and ambiguity thresholds are
heuristics. The migration does not fit thresholds to the pilot recordings.

On the reference local recordings, the service identified the blackcap and
bee-eater. It abstained on the magpie recording because the grey wagtail led by
maximum score while the magpie had much stronger sustained window support.
The four non-wildlife controls and the tree frog also triggered abstention.
These results do not estimate identification accuracy on new recordings.

The acoustic viewer and report generator still work without model weights.
This migration covers the desktop service and webapp. A native iOS port needs a
separate export and testing on an iPhone.
