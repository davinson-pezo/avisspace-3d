import type { AnalysisResult } from './analyzer';

/**
 * Display weights from the peak's contrast against its frequency row's median.
 * The spectrogram is a pooled, quantized display image, so these are visual
 * weights, not SNR estimates or detections.
 */
export function pointContrast(analysis: AnalysisResult): Float32Array {
  const { points, sampleRate, spectrogram } = analysis;
  const { width, height, values, maxFreq, floorDb } = spectrogram;
  const weights = new Float32Array(points.length).fill(1);
  // Very short clips cannot support a useful stationary-background estimate.
  if (width < 12 || height < 1 || maxFreq <= 0 || values.length !== width * height) return weights;

  const background = new Float32Array(height);
  const histogram = new Uint32Array(256);
  const lowerMiddle = Math.floor((width - 1) / 2);
  const upperMiddle = Math.floor(width / 2);
  for (let row = 0; row < height; row++) {
    histogram.fill(0);
    for (let col = 0; col < width; col++) histogram[values[col * height + row]]++;
    let count = 0;
    let low = -1;
    for (let level = 0; level < histogram.length; level++) {
      count += histogram[level];
      if (low < 0 && count > lowerMiddle) low = level;
      if (count > upperMiddle) {
        background[row] = (low + level) / 2;
        break;
      }
    }
  }

  // Match the analyzer's display pooling: up to 1000 columns and 1024-sample FFT.
  const stride = Math.max(1, Math.ceil(points.length / 1000));
  const binHz = sampleRate / 1024;
  const lastBin = Math.min(511, Math.floor(maxFreq / binHz));
  for (const point of points) {
    if (!Number.isFinite(point.frequency) || point.frequency < 0 || point.frequency > maxFreq) continue;
    const bin = Math.min(lastBin, Math.round(point.frequency / binHz));
    // Last row whose lower bin is at or below the peak bin.
    const row = Math.min(height - 1, Math.ceil((bin + 1) * height / (lastBin + 1)) - 1);
    const column = Math.min(width - 1, Math.floor(point.index / stride));
    const aboveBackgroundDb = (values[column * height + row] - background[row]) * Math.abs(floorDb) / 255;
    weights[point.index] = Math.max(0, Math.min(1, (aboveBackgroundDb - 3) / 12));
  }
  return weights;
}
