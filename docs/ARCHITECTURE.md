# Architecture and scientific scope

The React/TypeScript client uses Three.js for 3D rendering. Analysis runs in the
browser: mono waveform preparation, 1024-sample symmetric Hann STFT with 320-sample
hop, band-limited descriptors, 64 Mel filters, 40 MFCCs and a deterministic PCA
projection. Alternative views have different coordinate meanings; their distances
must not be treated as equivalent similarity measures.

Segmentation and grouping are heuristic. Transition entropy describes the observed
cluster sequence and is not a measure of language meaning. Spectrogram background
attenuation is a display operation; it does not denoise the BirdNET input waveform.

The client encodes canonical mono WAV and associates measurements/inference with a
SHA-256 sample identifier. The Python service resamples for BirdNET at 32 kHz and processes 5-second windows with a nominal 2.5-second hop.
The selected V3.0.1 ONNX graph applies sigmoid internally. The wrapper preserves
input amplitude and uses a versioned avian taxonomy list. Candidate window support and abstention are exposed in
the report. Scores are not calibrated probabilities, and thresholds are not an
independent estimate of classification accuracy.

The report is deterministic for identical complete inputs and generator versions.
There is no LLM, cloud inference subscription or claim to translate vocal behavior.

## Runtime boundaries

- Browser: decoding, measurements, rendering, local report generation and exports.
- Loopback `127.0.0.1:8095`: optional BirdNET inference and service status/shutdown.
- External requests: fonts, iNaturalist taxon metadata and photographic hosts.
  These lookups do not upload the recording. Internet access may be required for
  photos not available locally; audio processing itself remains local.

The generated single HTML embeds installed local catalogue assets. Never assume a
build artifact is safe to redistribute simply because the source code is MIT.

The viewer's `3D background` control changes point and link opacity using the
difference between a peak's display level and the temporal median in its
spectrogram row. It uses the existing pooled spectrogram and retains faint
background points. Original is the default. Continuous vocalizations and
overlapping sources can share the estimated background, so compare with
Original when interpreting the visualization.
