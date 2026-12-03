import type { AnalysisResult } from './analyzer';

export type SpectrogramFloorDb = -80 | -60 | -45;

export interface SpectrogramDisplayOptions {
  floorDb: SpectrogramFloorDb;
  attenuateBackground: boolean;
}

/**
 * Renderiza el espectrograma en un canvas de forma estrictamente no destructiva.
 * No modifica el audio, el SHA-256, las medidas analíticas ni la entrada de BirdNET.
 */
export function renderSpectrogramToCanvas(
  canvas: HTMLCanvasElement,
  spectrogram: AnalysisResult['spectrogram'],
  options: SpectrogramDisplayOptions
): void {
  const { width, height, values } = spectrogram;
  const sourceSpanDb = Math.abs(spectrogram.floorDb || -80);
  const displayFloorDb = options.floorDb;
  const displaySpanDb = Math.max(10, Math.abs(displayFloorDb));

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let rowMediansDb: Float32Array | null = null;
  if (options.attenuateBackground && width > 0) {
    rowMediansDb = new Float32Array(height);
    const colBuf = new Float32Array(width);
    const mid = width >> 1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        colBuf[x] = (values[x * height + y] / 255 - 1) * sourceSpanDb;
      }
      colBuf.sort();
      rowMediansDb[y] = width % 2 === 1 ? colBuf[mid] : 0.5 * (colBuf[mid - 1] + colBuf[mid]);
    }
  }

  const img = ctx.createImageData(width, height);
  const bgMarginDb = 3; // Margen suave sobre la mediana para suprimir fluctuaciones de ruido estacionario
  const bgSpanDb = Math.max(20, displaySpanDb - 10);

  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const db = (values[x * height + y] / 255 - 1) * sourceSpanDb;
      let v: number;

      if (rowMediansDb) {
        const aboveBg = db - rowMediansDb[y] - bgMarginDb;
        const aboveFloor = db - displayFloorDb;
        const effectiveDb = Math.min(aboveBg, aboveFloor);
        v = effectiveDb <= 0 ? 0 : Math.min(1, effectiveDb / bgSpanDb);
      } else {
        v = db <= displayFloorDb ? 0 : Math.min(1, (db - displayFloorDb) / displaySpanDb);
      }

      const i = ((height - 1 - y) * width + x) * 4;
      if (v <= 0.001) {
        img.data[i] = 5;
        img.data[i + 1] = 10;
        img.data[i + 2] = 16;
        img.data[i + 3] = 255;
      } else {
        // Curva perceptualmente limpia sin amplificar artificialmente el suelo de ruido
        const r = Math.min(255, Math.round(5 + 250 * Math.pow(v, 1.55)));
        const g = Math.min(255, Math.round(10 + 225 * Math.pow(v, 1.15)));
        const b = Math.min(255, Math.round(16 + 135 * Math.pow(v, 0.95) * (1 - 0.35 * v)));
        img.data[i] = r;
        img.data[i + 1] = g;
        img.data[i + 2] = b;
        img.data[i + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}
