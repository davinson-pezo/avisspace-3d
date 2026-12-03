import { AudioPoint, Syllable, SongGrammar, ViewMode } from '../types';

// Shared display scale, independent of the analysis band. Outside values saturate.
export const FREQUENCY_COLOR_STOPS = [
  {hz:2000, hex:'#6600cc'}, {hz:2750, hex:'#cc00ff'},
  {hz:3700, hex:'#ff2200'}, {hz:4800, hex:'#ffee00'},
  {hz:5900, hex:'#00ff66'}, {hz:7000, hex:'#00f2fe'},
];
export const FREQUENCY_COLOR_TICKS = [2000,3000,4000,5000,6000,7000];
export function frequencyColorGradient(direction: 'to right' | 'to bottom'): string {
  const stops=FREQUENCY_COLOR_STOPS.map(s=>({hex:s.hex,percent:(s.hz-2000)/50}));
  const ordered=direction==='to bottom'?stops.reverse().map(s=>({...s,percent:100-s.percent})):stops;
  return `linear-gradient(${direction}, ${ordered.map(s=>`${s.hex} ${s.percent}%`).join(', ')})`;
}
export function frequencyColorRgb(frequency: number, loudness=1): [number,number,number] {
  const hz=Math.max(2000,Math.min(7000,frequency));
  const upper=FREQUENCY_COLOR_STOPS.findIndex(s=>s.hz>=hz);
  const a=FREQUENCY_COLOR_STOPS[Math.max(0,upper-1)], b=FREQUENCY_COLOR_STOPS[upper];
  const t=a.hz===b.hz?0:(hz-a.hz)/(b.hz-a.hz);
  const brightness=0.55+0.45*Math.max(0,Math.min(1,loudness));
  // CSS legend is sRGB; Three.js vertex attributes are linear RGB.
  return [1,3,5].map(offset=>{
    const x=parseInt(a.hex.slice(offset,offset+2),16)/255;
    const y=parseInt(b.hex.slice(offset,offset+2),16)/255;
    const srgb=x+(y-x)*t;
    return (srgb<=0.04045?srgb/12.92:((srgb+0.055)/1.055)**2.4)*brightness;
  }) as [number,number,number];
}

const SYLLABLE_PALETTE: { hex: string; rgb: [number, number, number] }[] = [
  { hex: '#00f2fe', rgb: [0.0, 0.95, 1.0] }, // Cyan / Aqua
  { hex: '#ff007f', rgb: [1.0, 0.0, 0.5] }, // Neon Pink
  { hex: '#7928ca', rgb: [0.47, 0.16, 0.79] }, // Electric Violet
  { hex: '#00ff88', rgb: [0.0, 1.0, 0.53] }, // Lime Emerald
  { hex: '#ff9900', rgb: [1.0, 0.6, 0.0] }, // Amber Glow
  { hex: '#ff0055', rgb: [1.0, 0.0, 0.33] }, // Coral
  { hex: '#00b4d8', rgb: [0.0, 0.7, 0.85] }, // Deep Blue
  { hex: '#ffe600', rgb: [1.0, 0.9, 0.0] }, // Golden Yellow
];

export interface ManifoldData {
  mfcc: number[][];
  scores: number[][];
  mean: number[];
  components: number[][];
  eigenvalues: number[];
  explainedVariance: number[];
  displayScale: number;
  fitFrames: number;
  converged: boolean;
  parameters: { version: string; fftSize: number; hopSize: number; melFilters: number; coefficients: number;
    bandHz: [number, number]; emptyFilters: number; logFloor: number; dct: string; fitThreshold: number };
}

export interface AnalysisResult {
  mfcc: number[][]; // Descriptores disponibles para el inspector común de todos los modos.
  manifold?: ManifoldData;
  viewMode: ViewMode;

  sampleId: string; // Hash determinista del contenido completo del AudioBuffer (V2-A)
  spectrogram: { width: number; height: number; values: Uint8Array; maxFreq: number; floorDb: number };
  bandHz: [number, number];
  sampleRate: number;
  channels: number;
  points: AudioPoint[];
  syllables: Syllable[];
  grammar: SongGrammar;
  duration: number;
  filaments: Array<[number, number]>; // Pares de índices [i, j] de la red de filamentos 3D
  pcaVariance?: [number, number, number]; // Proporción de varianza explicada por PC1, PC2, PC3 (0-100%)
}

export class BioacousticAnalyzer {
  private lastPcaVariance: [number, number, number] = [0, 0, 0];

  private sampleIds = new WeakMap<AudioBuffer, string>();

  // SHA-256 of a canonical mono float32 WAV, shared with the inference request.
  public async prepareSample(buffer: AudioBuffer): Promise<string> {
    const existing = this.sampleIds.get(buffer);
    if (existing) return existing;
    const bytes = this.encodeCanonicalWav(buffer);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const id = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    this.sampleIds.set(buffer, id);
    return id;
  }

  public computeFullBufferId(buffer: AudioBuffer): string {
    const id = this.sampleIds.get(buffer);
    if (!id) throw new Error('The sample must be prepared before analysis.');
    return id;
  }

  public encodeCanonicalWav(buffer: AudioBuffer): ArrayBuffer {
    const mono = this.getMonoMix(buffer);
    const bytes = new ArrayBuffer(44 + mono.length * 4);
    const v = new DataView(bytes);
    const str = (at: number, text: string) => [...text].forEach((c, i) => v.setUint8(at+i, c.charCodeAt(0)));
    str(0, 'RIFF'); v.setUint32(4, bytes.byteLength-8, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16,16,true); v.setUint16(20,3,true); v.setUint16(22,1,true);
    v.setUint32(24,buffer.sampleRate,true); v.setUint32(28,buffer.sampleRate*4,true);
    v.setUint16(32,4,true); v.setUint16(34,32,true); str(36,'data'); v.setUint32(40,mono.length*4,true);
    mono.forEach((x,i) => v.setFloat32(44+i*4, Number.isFinite(x) ? x : 0,true));
    return bytes;
  }

  /**
   * Mezcla todos los canales de un AudioBuffer a mono protegiendo contra cancelación
   * destructiva por inversión de fase entre canales estéreo (H04, V2).
   */
  public getMonoMix(buffer: AudioBuffer): Float32Array {
    const nChannels = buffer.numberOfChannels || 1;
    const length = buffer.length;
    if (nChannels === 1) {
      return buffer.getChannelData(0);
    }
    const mono = new Float32Array(length);
    let maxChannelRms = 0;
    let bestChannelIdx = 0;

    for (let ch = 0; ch < nChannels; ch++) {
      const chData = buffer.getChannelData(ch);
      let sumSq = 0;
      for (let i = 0; i < length; i++) {
        const v = chData[i];
        mono[i] += v / nChannels;
        sumSq += v * v;
      }
      const chRms = length > 0 ? Math.sqrt(sumSq / length) : 0;
      if (chRms > maxChannelRms) {
        maxChannelRms = chRms;
        bestChannelIdx = ch;
      }
    }

    let meanSumSq = 0;
    for (let i = 0; i < length; i++) {
      meanSumSq += mono[i] * mono[i];
    }
    const meanRms = length > 0 ? Math.sqrt(meanSumSq / length) : 0;

    // Si los canales están en contrafase (cancelación >75% respecto al canal dominante),
    // preservar el canal con mayor energía para no destruir la señal bioacústica.
    if (maxChannelRms > 1e-6 && meanRms < 0.25 * maxChannelRms) {
      return new Float32Array(buffer.getChannelData(bestChannelIdx));
    }

    return mono;
  }

  /**
   * Calcula la gramática de Markov de primer orden, tasa de entropía de Shannon (bits/transition)
   * e índice de estereotipia por determinismo de pares repetidos (Simpson/Herfindahl) (H07, H10)
   */
  public computeGrammarFromSequence(sequence: string[]): SongGrammar {
    const transitionCounts: Record<string, Record<string, number>> = {};
    const symbolCounts: Record<string, number> = {};
    const alphabet = Array.from(new Set(sequence)).sort();

    alphabet.forEach((a) => {
      transitionCounts[a] = {};
      symbolCounts[a] = 0;
    });

    sequence.forEach((s) => {
      symbolCounts[s] = (symbolCounts[s] || 0) + 1;
    });

    for (let i = 0; i < sequence.length - 1; i++) {
      const from = sequence[i];
      const to = sequence[i + 1];
      transitionCounts[from][to] = (transitionCounts[from][to] || 0) + 1;
    }

    const transitions: Array<{ from: string; to: string; count: number; probability: number }> = [];
    let shannonEntropyRate = 0;
    const totalObservedTransitions = Math.max(0, sequence.length - 1);

    let weightedRepeatDeterminism = 0;
    let repeatedTransitionsWeight = 0;

    alphabet.forEach((from) => {
      const totalOut = Object.values(transitionCounts[from]).reduce((a, b) => a + b, 0);
      const pi_from = totalOut / Math.max(1, totalObservedTransitions);

      if (totalOut >= 2) {
        let pairRepeatSum = 0;
        Object.values(transitionCounts[from]).forEach((c) => {
          pairRepeatSum += c * (c - 1);
        });
        const stateDeterminism = pairRepeatSum / (totalOut * (totalOut - 1));
        weightedRepeatDeterminism += totalOut * stateDeterminism;
        repeatedTransitionsWeight += totalOut;
      }

      Object.entries(transitionCounts[from]).forEach(([to, count]) => {
        const prob = totalOut > 0 ? count / totalOut : 0;
        transitions.push({
          from,
          to,
          count,
          probability: prob
        });
        if (prob > 0 && totalOut > 0) {
          shannonEntropyRate -= pi_from * prob * Math.log2(prob);
        }
      });
    });

    const stereotypyEstimable = repeatedTransitionsWeight >= 2;
    const stereotypyIndex = stereotypyEstimable
      ? weightedRepeatDeterminism / repeatedTransitionsWeight
      : 0.0;

    return {
      transitions,
      alphabet,
      sequence,
      transitionsCount: totalObservedTransitions,
      entropyRate: Number(Math.max(0, shannonEntropyRate).toFixed(3)),
      stereotypyIndex: Number(stereotypyIndex.toFixed(2)),
      stereotypyEstimable
    };
  }

  /**
   * Realiza el análisis espectral y la extracción de trayectorias 3D
   */
  public analyze(buffer: AudioBuffer, viewMode: ViewMode = 'pca-sculpture', minFrequency = 800): AnalysisResult {
    const channelData = this.getMonoMix(buffer);
    const sampleRate = buffer.sampleRate;
    const duration = buffer.duration;

    const fftSize = 1024;
    const hopSize = 320; // ~7.2ms por frame para gran detalle y suavidad en la curva
    const numFrames = Math.max(1, 1 + Math.ceil(Math.max(0, channelData.length - fftSize) / hopSize));

    // Buffers para FFT
    const real = new Float64Array(fftSize);
    const imag = new Float64Array(fftSize);
    const window = new Float64Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      window[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
    }

    // Preparar bancos de filtros Mel para MFCC (26 filtros entre 800 Hz y 12000 Hz)
    const isManifold = viewMode === 'acoustic-manifold';
    const numFilters = isManifold ? 64 : 26;
    const numMfcc = isManifold ? 40 : 16;
    const minFreq = Math.min(minFrequency, sampleRate / 4);
    const maxFreq = Math.min(12000, sampleRate / 2);
    const melFilters = this.createMelFilterbank(numFilters, fftSize, sampleRate, minFreq, maxFreq, isManifold);

    const rawPoints: Array<{
      time: number;
      freq: number;
      centroid: number;
      loudness: number;
      entropy: number;
      spread: number;
      mfcc: Float32Array;
    }> = [];

    const specHeight = 128;
    const specStride = Math.max(1, Math.ceil(numFrames / 1000));
    const specWidth = Math.ceil(numFrames / specStride);
    const spec = new Float32Array(specWidth * specHeight);
    let specPeak = 1e-12;
    let maxLoudness = 0.0001;

    for (let f = 0; f < numFrames; f++) {
      const offset = f * hopSize;
      const time = (offset + fftSize / 2) / sampleRate;

      // Calcular RMS del frame
      let sumSq = 0;
      for (let i = 0; i < fftSize; i++) {
        const val = (channelData[offset + i] || 0) * window[i];
        real[i] = val;
        imag[i] = 0;
        sumSq += val * val;
      }
      const rms = Math.sqrt(sumSq / fftSize);
      if (rms > maxLoudness) maxLoudness = rms;

      // Realizar FFT rápida
      this.fft(real, imag);

      // Calcular magnitudes y espectro de potencia
      const halfSize = fftSize / 2;
      const magnitudes = new Float32Array(halfSize);
      const powerSpectrum = new Float32Array(halfSize);
      let totalEnergy = 0;
      let weightedSum = 0;
      let maxMag = 0;
      let peakBin = 0;

      const minBin = Math.max(1, Math.floor((minFreq * fftSize) / sampleRate));
      const maxBin = Math.min(halfSize - 1, Math.floor((maxFreq * fftSize) / sampleRate));

      for (let k = 0; k < halfSize; k++) {
        const p = real[k] * real[k] + imag[k] * imag[k];
        powerSpectrum[k] = p;
        const mag = Math.sqrt(p);
        magnitudes[k] = mag;

        if (k >= minBin && k <= maxBin) {
          totalEnergy += mag;
          weightedSum += mag * k;
          if (mag > maxMag) {
            maxMag = mag;
            peakBin = k;
          }
        }
      }

      // Interpolación parabólica de pico
      let refinedBin = peakBin;
      if (peakBin > minBin && peakBin < maxBin) {
        const alpha = magnitudes[peakBin - 1];
        const beta = magnitudes[peakBin];
        const gamma = magnitudes[peakBin + 1];
        const denom = 2 * (alpha - 2 * beta + gamma);
        if (Math.abs(denom) > 1e-6) {
          refinedBin += (alpha - gamma) / denom;
        }
      }

      const specColumn = Math.floor(f / specStride);
      const displayMaxBin = Math.min(halfSize-1, Math.floor(12000 * fftSize / sampleRate));
      for (let row=0; row<specHeight; row++) {
        const lo = Math.floor(row * (displayMaxBin+1) / specHeight);
        const hi = Math.max(lo+1, Math.floor((row+1) * (displayMaxBin+1) / specHeight));
        let peak = 0;
        for (let k=lo; k<hi; k++) peak = Math.max(peak, magnitudes[k] || 0);
        const at = specColumn * specHeight + row;
        spec[at] = Math.max(spec[at], peak); specPeak = Math.max(specPeak, peak);
      }
      const freqHz = (refinedBin * sampleRate) / fftSize;
      const centroidHz = totalEnergy > 1e-5 ? ((weightedSum / totalEnergy) * sampleRate) / fftSize : freqHz;

      // Entropía espectral
      let entropy = 0;
      if (totalEnergy > 1e-5) {
        for (let k = minBin; k <= maxBin; k++) {
          const p = magnitudes[k] / totalEnergy;
          if (p > 1e-7) {
            entropy -= p * Math.log2(p);
          }
        }
        entropy = entropy / Math.log2(maxBin - minBin + 1);
      }

      // Log-power Mel energies followed by DCT-II; orthonormal only in the new mode.
      const mfcc = this.computeMfcc(powerSpectrum, melFilters, numFilters, numMfcc);
      if (isManifold) for (let c=0;c<numMfcc;c++) mfcc[c] *= Math.sqrt((c === 0 ? 1 : 2) / numFilters);
      let varianceHz = 0;
      for (let k=minBin;k<=maxBin;k++) varianceHz += magnitudes[k] * (k*sampleRate/fftSize-centroidHz)**2;
      const spread = totalEnergy > 1e-5 ? Math.sqrt(varianceHz / totalEnergy) : 0;

      rawPoints.push({
        time,
        freq: freqHz,
        centroid: centroidHz,
        spread,
        loudness: rms,
        entropy,
        mfcc
      });
    }

    // Normalizar loudness
    const normalizedPoints = rawPoints.map((p) => ({
      ...p,
      normLoudness: Math.min(1, p.loudness / (maxLoudness || 1))
    }));

    // 1. SEGMENTACIÓN DE SÍLABAS CON HISTÉRESIS DUAL Y TOLERANCIA A MICRO-PAUSAS
    // Basado en Teng et al. (ICASSP 2026) y Ghaffari et al. (2025):
    // - Umbral de ataque (onset) para activar inicio de sílaba
    // - Umbral de sostenimiento (offset) para capturar la cola de disipación acústica
    // - Fusión de micro-pausas intra-silábicas (< 25 ms) para no fragmentar trinos/vibratos
    // - Restricción de duración mínima fisiológica (>= 35 ms)
    const onsetThreshold = 0.13;
    const offsetThreshold = 0.055;
    const minSyllableDuration = 0.035; // 35 ms límite fisiológico respiratorio
    const maxMergePause = 0.025; // 25 ms

    const rawIntervals: Array<{ startIdx: number; endIdx: number }> = [];
    let isVocalizing = false;
    let segStart = 0;
    let pauseCounter = 0;
    let pauseStart = 0;

    for (let i = 0; i < normalizedPoints.length; i++) {
      const loud = normalizedPoints[i].normLoudness;

      if (!isVocalizing) {
        if (loud >= onsetThreshold) {
          isVocalizing = true;
          segStart = i;
          pauseCounter = 0;
        }
      } else {
        if (loud >= offsetThreshold) {
          pauseCounter = 0;
        } else {
          if (pauseCounter === 0) pauseStart = i;
          pauseCounter++;
          const pauseDuration = normalizedPoints[i].time - normalizedPoints[pauseStart].time;
          if (pauseDuration >= maxMergePause) {
            isVocalizing = false;
            const dur = normalizedPoints[pauseStart].time - normalizedPoints[segStart].time;
            if (dur >= minSyllableDuration) {
              rawIntervals.push({ startIdx: segStart, endIdx: pauseStart });
            }
          }
        }
      }
    }
    if (isVocalizing) {
      const dur = normalizedPoints[normalizedPoints.length - 1].time - normalizedPoints[segStart].time;
      if (dur >= minSyllableDuration) {
        rawIntervals.push({ startIdx: segStart, endIdx: normalizedPoints.length - 1 });
      }
    }

    // 2. EXTRACCIÓN DE CARACTERÍSTICAS BIOACÚSTICAS MULTIDIMENSIONALES Y CLUSTERING
    // Basado en Teng et al. (2025) y SoundPlot (2026)
    interface ClusterArchetype {
      typeCode: string;
      label: string;
      morphologyType: 'whistle' | 'trill' | 'click' | 'complex';
      morphologySymbol: string;
      colorIdx: number;
      avgFreq: number;
      avgDur: number;
      avgEntropy: number;
      bandwidth: number;
      slope: number;
      sampleCount: number;
    }

    const clusters: ClusterArchetype[] = [];
    const detectedSyllables: Syllable[] = [];

    rawIntervals.forEach((interval, idx) => {
      const sylPts = normalizedPoints.slice(interval.startIdx, interval.endIdx + 1);
      const startTime = sylPts[0].time;
      const endTime = sylPts[sylPts.length - 1].time;
      const dur = Math.max(0.01, endTime - startTime);

      let maxLoud = 0;
      for (let pIdx = 0; pIdx < sylPts.length; pIdx++) {
        if (sylPts[pIdx].normLoudness > maxLoud) maxLoud = sylPts[pIdx].normLoudness;
      }

      // Evaluar métricas espectrales sobre el núcleo energético de la sílaba (>= 40% del pico local)
      // para evitar sesgos de discretización por fugas espectrales en los bordes de ataque/cola (H09)
      const corePts = sylPts.filter((pt) => pt.normLoudness >= maxLoud * 0.4);
      const evalPts = corePts.length >= 2 ? corePts : sylPts;

      let sumF = 0;
      let minF = Infinity;
      let maxF = -Infinity;
      let sumL = 0;
      let sumE = 0;
      let sumC = 0;
      let dFreqTotal = 0;

      for (let pIdx = 0; pIdx < evalPts.length; pIdx++) {
        const pt = evalPts[pIdx];
        sumF += pt.freq;
        sumL += pt.normLoudness;
        sumE += pt.entropy;
        sumC += pt.centroid;
        if (pt.freq < minF) minF = pt.freq;
        if (pt.freq > maxF) maxF = pt.freq;
        if (pIdx > 0) {
          dFreqTotal += Math.abs(pt.freq - evalPts[pIdx - 1].freq);
        }
      }

      const numPts = evalPts.length;
      const avgF = sumF / numPts;
      const avgL = sumL / numPts;
      const avgE = sumE / numPts;
      const avgC = sumC / numPts;
      const bandwidth = maxF - minF;
      const modulationRate = dFreqTotal / dur; // Hz/segundo

      // Pendiente espectral sobre el núcleo estable de la sílaba (slope): (f_end - f_start) / dur
      const fStart = evalPts[0].freq;
      const fEnd = evalPts[numPts - 1].freq;
      const slope = (fEnd - fStart) / dur;

      // Clasificación de Morfología Fonológica según literatura bioacústica
      let morphologyType: 'whistle' | 'trill' | 'click' | 'complex' = 'whistle';
      let morphologySymbol = '◇';
      let baseDescriptor = 'Whistle';

      if (dur < 0.065 && maxLoud > 0.35 && avgE > 0.22) {
        morphologyType = 'click';
        morphologySymbol = '+';
        baseDescriptor = 'Clic de ataque';
      } else if (modulationRate > 2200 || Math.abs(slope) > 3000) {
        morphologyType = 'trill';
        morphologySymbol = '◫';
        baseDescriptor = slope > 1500 ? 'Rising sweep' : slope < -1500 ? 'Falling sweep' : 'Rapid trill';
      } else if (avgE >= 0.26 || bandwidth > 2400) {
        morphologyType = 'complex';
        morphologySymbol = '□';
        baseDescriptor = 'Harmonic chatter';
      } else {
        morphologyType = 'whistle';
        morphologySymbol = '◇';
        if (slope > 1000) baseDescriptor = 'Rising whistle';
        else if (slope < -1000) baseDescriptor = 'Falling whistle';
        else if (avgF > 5200) baseDescriptor = 'High-pitched whistle';
        else baseDescriptor = 'Pure whistle';
      }

      // Agrupamiento heurístico online por distancia ponderada de rasgos espectrales-temporales (H09, V2.4)
      let matchedClusterIdx = -1;
      let minDistance = Infinity;

      for (let c = 0; c < clusters.length; c++) {
        const cl = clusters[c];
        // Solo agrupar si la morfología es compatible
        if (cl.morphologyType !== morphologyType) continue;

        const dFreqRel = Math.abs(cl.avgFreq - avgF) / ((cl.avgFreq + avgF) / 2);
        const dDurRel = Math.abs(cl.avgDur - dur) / Math.max(cl.avgDur, dur);
        const dEntropy = Math.abs(cl.avgEntropy - avgE);
        const dBandwidth = Math.abs(cl.bandwidth - bandwidth) / Math.max(cl.bandwidth, bandwidth, 800);
        const dSlope = Math.abs(cl.slope - slope) / Math.max(1500, Math.abs(cl.slope) + Math.abs(slope));

        // Distancia euclídea normalizada compuesta
        const compositeDist =
          0.35 * dFreqRel +
          0.22 * dDurRel +
          0.20 * dEntropy +
          0.13 * dBandwidth +
          0.10 * dSlope;

        if (compositeDist < 0.25 && compositeDist < minDistance) {
          minDistance = compositeDist;
          matchedClusterIdx = c;
        }
      }

      if (matchedClusterIdx === -1) {
        const newCode = String.fromCharCode(65 + clusters.length);
        const colorIdx = clusters.length % SYLLABLE_PALETTE.length;
        const newLabel = `Segment ${newCode} (${morphologySymbol} ${baseDescriptor})`;

        clusters.push({
          typeCode: newCode,
          label: newLabel,
          morphologyType,
          morphologySymbol,
          colorIdx,
          avgFreq: avgF,
          avgDur: dur,
          avgEntropy: avgE,
          bandwidth,
          slope,
          sampleCount: 1
        });
        matchedClusterIdx = clusters.length - 1;
      } else {
        // Refinamiento adaptativo de plantilla del cluster (Teng et al. 2025)
        const cl = clusters[matchedClusterIdx];
        const n = cl.sampleCount;
        cl.avgFreq = (cl.avgFreq * n + avgF) / (n + 1);
        cl.avgDur = (cl.avgDur * n + dur) / (n + 1);
        cl.avgEntropy = (cl.avgEntropy * n + avgE) / (n + 1);
        cl.bandwidth = (cl.bandwidth * n + bandwidth) / (n + 1);
        cl.slope = (cl.slope * n + slope) / (n + 1);
        cl.sampleCount += 1;
      }

      const activeCl = clusters[matchedClusterIdx];
      const pal = SYLLABLE_PALETTE[activeCl.colorIdx];

      detectedSyllables.push({
        id: idx + 1,
        typeCode: activeCl.typeCode,
        typeLabel: activeCl.label,
        morphologyType: activeCl.morphologyType,
        morphologySymbol: activeCl.morphologySymbol,
        startTime,
        endTime,
        duration: dur,
        avgFrequency: Math.round(avgF),
        minFrequency: Math.round(minF),
        maxFrequency: Math.round(maxF),
        frequencyBandwidth: Math.round(bandwidth),
        frequencySlope: Math.round(slope),
        avgEntropy: Number(avgE.toFixed(3)),
        avgCentroid: Math.round(avgC),
        avgLoudness: avgL,
        colorHex: pal.hex,
        colorRgb: pal.rgb,
        points: [],
        center3D: [0, 0, 0]
      });
    });

    // 3. ANÁLISIS DE SINTAXIS Y GRAMÁTICA (Transiciones de Markov y Entropía de Shannon)
    const sequence = detectedSyllables.map((s) => s.typeCode);
    const grammar = this.computeGrammarFromSequence(sequence);

    // 4. PROYECCIÓN ESTADÍSTICA REAL POR ANÁLISIS DE COMPONENTES PRINCIPALES (PCA SOBRE MFCC) (H08)
    let pcaCoords: Array<{ x: number; y: number; z: number }> | null = null;
    if (viewMode === 'pca-sculpture') {
      pcaCoords = this.computePcaProjection(normalizedPoints, numMfcc);
    }

    const manifold = isManifold ? projectManifold(
      normalizedPoints.map(p=>Array.from(p.mfcc)),
      normalizedPoints.map(p=>p.normLoudness >= 0.09 && p.loudness > 1e-8),
      { version: 'mfcc40-pca-v2-f64', fftSize, hopSize, melFilters: numFilters, coefficients: numMfcc,
        bandHz: [minFreq,maxFreq], emptyFilters: melFilters.filter(f=>!f.some(v=>v>0)).length,
        logFloor: 1e-8, dct: 'II-orthonormal', fitThreshold: 0.09 }
    ) : undefined;

    // 5. MAPEO A COORDENADAS 3D Y COLORES BASADOS EN BIOACÚSTICA REAL
    const points: AudioPoint[] = [];

    normalizedPoints.forEach((p, idx) => {
      let assignedSyllable: Syllable | null = null;
      for (const s of detectedSyllables) {
        if (p.time >= s.startTime && p.time <= s.endTime) {
          assignedSyllable = s;
          break;
        }
      }

      const isSilence = p.normLoudness < 0.09 || (assignedSyllable === null && p.normLoudness < 0.14);

      const prevF = idx > 0 ? normalizedPoints[idx - 1].freq : p.freq;
      const nextF = idx < normalizedPoints.length - 1 ? normalizedPoints[idx + 1].freq : p.freq;
      const dFreq = (nextF - prevF) * 0.05;

      let coords = { x: 0, y: 0, z: 0 };
      if (manifold) {
        const v=manifold.scores[idx];
        coords={x:v[0]*manifold.displayScale,y:v[1]*manifold.displayScale,z:v[2]*manifold.displayScale};
      } else if (viewMode === 'pca-sculpture' && pcaCoords && pcaCoords[idx]) {
        // Proyección PCA genuina calculada sobre la matriz de covarianza de los 16 MFCC (H08)
        coords = pcaCoords[idx];
      } else if (viewMode === 'time-frequency') {
        coords = { x: (p.time / Math.max(duration, 0.001) - 0.5) * 44, y: (p.freq / (sampleRate / 2) - 0.25) * 44, z: p.normLoudness * 14 - 7 };
      } else if (viewMode === 'artistic-ribbon') {
        // Cinta artística descriptiva Tiempo-Frecuencia (estilo Lucio Arese)
        coords = this.computeLucioAreseCoordinates(p, dFreq, duration, idx, assignedSyllable);
      } else {
        coords = this.compute3DCoordinates(p, dFreq, duration, viewMode, assignedSyllable);
      }

      // Color rigurosamente calibrado a la barra de frecuencia (2K - 7K Hz)
      const colorRgb = this.getLucioAreseColor(p.freq, p.normLoudness);

      const audioPt: AudioPoint = {
        index: idx,
        time: p.time,
        frequency: p.freq,
        centroid: p.centroid,
        loudness: p.normLoudness,
        entropy: p.entropy,
        spread: p.spread,
        isSilence,
        x: coords.x,
        y: coords.y,
        z: coords.z,
        color: colorRgb,
        syllableId: assignedSyllable ? assignedSyllable.id : null
      };

      points.push(audioPt);
      if (assignedSyllable && !isSilence) {
        assignedSyllable.points.push(audioPt);
      }
    });

    // 6. RED DE FILAMENTOS (PROXIMITY NETWORK THREADS ESTILO TOUCHDESIGNER)
    const filaments: Array<[number, number]> = [];
    const maxFilaments = 1500;
    const distThresholdSq = 6.0 * 6.0; // Distancia en el espacio PCA
    const maxTimeWindow = 35; // Ventana temporal de proximidad

    for (let i = 0; i < points.length && filaments.length < maxFilaments; i += 2) {
      if (points[i].isSilence || points[i].loudness < 0.12) continue;
      for (let j = i + 3; j < Math.min(points.length, i + maxTimeWindow); j += 2) {
        if (points[j].isSilence || points[j].loudness < 0.12) continue;
        const dx = points[i].x - points[j].x;
        const dy = points[i].y - points[j].y;
        const dz = points[i].z - points[j].z;
        const d2 = dx * dx + dy * dy + dz * dz;

        if (d2 < distThresholdSq && d2 > 0.8) {
          filaments.push([i, j]);
          if (filaments.length >= maxFilaments) break;
        }
      }
    }

    // Calcular centros 3D de cada sílaba
    detectedSyllables.forEach((s) => {
      if (s.points.length > 0) {
        let sx = 0,
          sy = 0,
          sz = 0;
        s.points.forEach((pt) => {
          sx += pt.x;
          sy += pt.y;
          sz += pt.z;
        });
        s.center3D = [sx / s.points.length, sy / s.points.length, sz / s.points.length];
      }
    });

    return {
      viewMode, manifold,
      mfcc: manifold?.mfcc ?? normalizedPoints.map(p=>Array.from(p.mfcc)),
      spectrogram: { width: specWidth, height: specHeight,
        values: Uint8Array.from(spec, x => Math.round(Math.max(0, 1 + 20*Math.log10(Math.max(x,1e-12)/specPeak)/80)*255)),
        maxFreq: Math.min(12000, sampleRate/2), floorDb: -80 },
      sampleId: this.computeFullBufferId(buffer),
      bandHz: [minFreq, maxFreq],
      sampleRate,
      channels: buffer.numberOfChannels || 1,
      points,
      syllables: detectedSyllables,
      grammar,
      duration,
      filaments,
      pcaVariance: manifold ? manifold.explainedVariance as [number,number,number] : viewMode === 'pca-sculpture' ? this.lastPcaVariance : undefined
    };
  }

  /**
   * Genera el degradado iridiscente rigurosamente calibrado a la barra de frecuencia (2K - 7K Hz)
   */
  public getLucioAreseColor(freq: number, loudness: number): [number, number, number] {
    return frequencyColorRgb(freq, loudness);
  }

  /**
   * Cálculo riguroso de coordenadas 3D bioacústicas estilo Lucio Arese:
   * - Y: Directa y estrictamente proporcional a la frecuencia física en Hz (calibrado a escala 2K-7K Hz)
   * - X: Dispersión temporal amplia (~34 unidades) con diferenciación lateral por cluster/tipo de sílaba
   * - Z: Planos de profundidad escalonados por sílaba, modulados por entropía y centroide espectral
   */
  private computeLucioAreseCoordinates(
    p: { freq: number; centroid: number; normLoudness: number; entropy: number; time: number },
    dFreq: number,
    duration: number,
    _index: number,
    assignedSyllable?: Syllable | null
  ): { x: number; y: number; z: number } {
    // 1. Eje Y: Frecuencia acústica física en Hz (calibrado a escala 2k - 7k Hz)
    const y = ((p.freq - 4500) / 2500) * 11.0;

    // 2. Eje X: Despliegue temporal amplio horizontal + nichos laterales por tipo de sílaba
    const tRel = p.time / (duration > 0 ? duration : 1.0);
    const xTime = (tRel - 0.5) * 34.0;

    // Separación lateral por cluster de sílaba (A, B, C...)
    let syllableLateral = 0;
    if (assignedSyllable) {
      const charCode = assignedSyllable.typeCode.charCodeAt(0) - 65; // A=0, B=1, C=2...
      syllableLateral = ((charCode % 5) - 2.0) * 3.2;
    }
    const slopeOffset = Math.max(-1.8, Math.min(1.8, dFreq * 0.4));
    const x = xTime + syllableLateral + slopeOffset;

    // 3. Eje Z: Profundidad tridimensional que separa nítidamente los grupos de sonidos
    // Escalonamiento de planos en Z por sílaba y enriquecimiento tímbrico
    let syllableZPlane = 0;
    if (assignedSyllable) {
      syllableZPlane = (((assignedSyllable.id * 3) % 7) - 3.0) * 2.8;
    }
    const harmonicSpread = Math.max(-1.5, Math.min(1.5, (p.centroid - p.freq) / 2000));
    const entropyDepth = (p.entropy - 0.35) * 6.0;
    const loudnessDepth = (p.normLoudness - 0.3) * 3.5;

    const z = syllableZPlane + entropyDepth + harmonicSpread * 2.2 + loudnessDepth;

    return { x, y, z };
  }

  /**
   * Proyección matemática por Análisis de Componentes Principales (PCA)
   * Reduce los vectores MFCC multidimensionales a las 3 dimensiones de mayor varianza
   */
  private computePcaProjection(
    frames: Array<{ mfcc: Float32Array; normLoudness: number; time: number }>,
    dim: number
  ): Array<{ x: number; y: number; z: number }> {
    const N = frames.length;
    if (N === 0) return [];

    // 1. Calcular media de cada dimensión MFCC
    const mean = new Float32Array(dim);
    for (let i = 0; i < N; i++) {
      const v = frames[i].mfcc;
      for (let d = 0; d < dim; d++) {
        mean[d] += v[d];
      }
    }
    for (let d = 0; d < dim; d++) mean[d] /= N;

    // 2. Calcular matriz de covarianza (dim x dim)
    const cov = new Float32Array(dim * dim);
    for (let i = 0; i < N; i++) {
      const v = frames[i].mfcc;
      for (let j = 0; j < dim; j++) {
        const diffJ = v[j] - mean[j];
        for (let k = j; k < dim; k++) {
          const diffK = v[k] - mean[k];
          const val = diffJ * diffK;
          cov[j * dim + k] += val;
          if (j !== k) cov[k * dim + j] += val;
        }
      }
    }
    for (let idx = 0; idx < dim * dim; idx++) cov[idx] /= N;

    // 3. Extraer los 3 autovectores principales mediante Iteración de Potencia con deflación
    let totalVariance = 0;
    for (let d = 0; d < dim; d++) {
      totalVariance += cov[d * dim + d];
    }
    const C = new Float32Array(cov);
    const eigen1 = this.powerIteration(C, dim, 0);
    this.deflate(C, eigen1.vector, eigen1.val, dim);

    const eigen2 = this.powerIteration(C, dim, 1);
    this.deflate(C, eigen2.vector, eigen2.val, dim);

    const eigen3 = this.powerIteration(C, dim, 2);

    if (totalVariance > 1e-9) {
      this.lastPcaVariance = [
        Math.round((Math.max(0, eigen1.val) / totalVariance) * 1000) / 10,
        Math.round((Math.max(0, eigen2.val) / totalVariance) * 1000) / 10,
        Math.round((Math.max(0, eigen3.val) / totalVariance) * 1000) / 10
      ];
    } else {
      this.lastPcaVariance = [0, 0, 0];
    }

    // 4. Proyectar cada frame
    const rawCoords: Array<{ x: number; y: number; z: number }> = [];
    let maxDistance = 0.001;

    for (let i = 0; i < N; i++) {
      const v = frames[i].mfcc;
      let pc1 = 0, pc2 = 0, pc3 = 0;
      for (let d = 0; d < dim; d++) {
        const centered = v[d] - mean[d];
        pc1 += centered * (eigen1.vector[d] || 0);
        pc2 += centered * (eigen2.vector[d] || 0);
        pc3 += centered * (eigen3.vector[d] || 0);
      }

      if (!isFinite(pc1)) pc1 = 0;
      if (!isFinite(pc2)) pc2 = 0;
      if (!isFinite(pc3)) pc3 = 0;

      const d = Math.sqrt(pc1 * pc1 + pc2 * pc2 + pc3 * pc3);
      if (d > maxDistance) maxDistance = d;

      rawCoords.push({ x: pc1, y: pc2, z: pc3 });
    }

    // Escalar uniformemente los scores PCA puros (PC1, PC2, PC3) sin deformación por sonoridad ni suavizado temporal (V2-D)
    const normScale = 22.0 / (maxDistance || 1);
    for (let i = 0; i < N; i++) {
      rawCoords[i].x = rawCoords[i].x * normScale;
      rawCoords[i].y = rawCoords[i].y * normScale;
      rawCoords[i].z = rawCoords[i].z * normScale;
    }

    return rawCoords;
  }

  /**
   * Algoritmo de iteración de potencia para encontrar el mayor autovector
   */
  private powerIteration(mat: Float32Array, dim: number, seedIdx = 0): { vector: Float32Array; val: number } {
    const v = new Float32Array(dim);
    for (let i = 0; i < dim; i++) {
      v[i] = ((i + seedIdx) % 2 === 0) ? 1.0 : -0.7;
    }

    for (let iter = 0; iter < 28; iter++) {
      const nextV = new Float32Array(dim);
      for (let r = 0; r < dim; r++) {
        let sum = 0;
        for (let c = 0; c < dim; c++) {
          sum += mat[r * dim + c] * v[c];
        }
        nextV[r] = sum;
      }
      let norm = 0;
      for (let i = 0; i < dim; i++) norm += nextV[i] * nextV[i];
      norm = Math.sqrt(norm);
      if (norm < 1e-8 || !isFinite(norm)) {
        v.fill(0);
        v[seedIdx % dim] = 1.0;
        break;
      }
      for (let i = 0; i < dim; i++) v[i] = nextV[i] / norm;
    }

    let rayleigh = 0;
    for (let r = 0; r < dim; r++) {
      let rowSum = 0;
      for (let c = 0; c < dim; c++) rowSum += mat[r * dim + c] * v[c];
      rayleigh += v[r] * rowSum;
    }

    return { vector: v, val: Math.max(0, rayleigh) };
  }

  /**
   * Deflación de Hotelling para remover la contribución del autovector encontrado
   */
  private deflate(mat: Float32Array, vec: Float32Array, val: number, dim: number) {
    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        mat[r * dim + c] -= val * vec[r] * vec[c];
      }
    }
  }

  /**
   * Construye el banco de filtros triangulares en la escala Mel
   */
  private createMelFilterbank(
    numFilters: number,
    fftSize: number,
    sampleRate: number,
    minHz: number,
    maxHz: number,
    continuous = false
  ): Float32Array[] {
    const hzToMel = (hz: number) => 2595 * Math.log10(1 + hz / 700);
    const melToHz = (mel: number) => 700 * (Math.pow(10, mel / 2595) - 1);

    const minMel = hzToMel(minHz);
    const maxMel = hzToMel(maxHz);
    const melStep = (maxMel - minMel) / (numFilters + 1);

    const binPoints: number[] = [];
    for (let i = 0; i <= numFilters + 1; i++) {
      const m = minMel + i * melStep;
      const hz = melToHz(m);
      binPoints.push(continuous ? hz * fftSize / sampleRate : Math.floor((hz * fftSize) / sampleRate));
    }

    const halfSize = fftSize / 2;
    const filterbank: Float32Array[] = [];

    for (let m = 1; m <= numFilters; m++) {
      const filter = new Float32Array(halfSize);
      const left = binPoints[m - 1];
      const center = binPoints[m];
      const right = binPoints[m + 1];

      if (continuous) {
        for (let k=0;k<halfSize;k++) filter[k]=Math.max(0,Math.min((k-left)/(center-left),(right-k)/(right-center)));
        filterbank.push(filter);
        continue;
      }
      for (let k = left; k < center && k < halfSize; k++) {
        filter[k] = (k - left) / (center - left || 1);
      }
      for (let k = center; k <= right && k < halfSize; k++) {
        filter[k] = (right - k) / (right - center || 1);
      }
      filterbank.push(filter);
    }

    return filterbank;
  }

  /**
   * Calcula los coeficientes cepstrales de frecuencia Mel (MFCC)
   */
  private computeMfcc(
    powerSpectrum: Float32Array,
    filterbank: Float32Array[],
    numFilters: number,
    numMfcc: number
  ): Float32Array {
    const halfSize = powerSpectrum.length;
    const logEnergies = new Float32Array(numFilters);

    for (let m = 0; m < numFilters; m++) {
      const filter = filterbank[m];
      let sum = 0;
      for (let k = 0; k < halfSize; k++) {
        sum += powerSpectrum[k] * filter[k];
      }
      logEnergies[m] = Math.log(Math.max(1e-8, sum));
    }

    // Transformada de Coseno Discreta (DCT-II)
    const mfcc = new Float32Array(numMfcc);
    for (let i = 0; i < numMfcc; i++) {
      let sum = 0;
      for (let m = 0; m < numFilters; m++) {
        sum += logEnergies[m] * Math.cos((Math.PI * i * (m + 0.5)) / numFilters);
      }
      mfcc[i] = sum;
    }
    return mfcc;
  }

  /**
   * Transforma características del audio a coordenadas tridimensionales
   */
  public compute3DCoordinates(
    p: { time: number; freq: number; centroid: number; normLoudness: number; entropy: number },
    dFreq: number,
    duration: number,
    mode: ViewMode,
    assignedSyllable?: Syllable | null
  ): { x: number; y: number; z: number } {
    const scale = 26;

    if (mode === 'spiral-timeline') {
      const angle = (p.time / duration) * (Math.PI * 8);
      const sylOffset = assignedSyllable ? (assignedSyllable.id % 3) * 2.5 : 0;
      const radius = 4 + (p.freq / 8000) * 14 + p.normLoudness * 5 + sylOffset;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      const z = (p.time / duration - 0.5) * scale * 2.4;
      return { x, y, z };
    }

    if (mode === 'attractor') {
      const sylZ = assignedSyllable ? (((assignedSyllable.id * 2) % 5) - 2) * 5 : 0;
      const x = ((p.freq - 4500) / 3200) * scale;
      const y = Math.max(-scale, Math.min(scale, (dFreq / 35) * scale));
      const z = (p.normLoudness - 0.5) * scale * 1.5 + sylZ;
      return { x, y, z };
    }

    // Default: 'phase-space'
    const sylOffset = assignedSyllable ? (((assignedSyllable.id * 3) % 7) - 3) * 4 : 0;
    const normFreq = ((p.freq - 4500) / 3600) * scale;
    const normCentroid = ((p.centroid - 5000) / 3600) * scale;
    const normLoudness = (p.normLoudness - 0.3) * scale + sylOffset;

    return {
      x: normFreq,
      y: normCentroid,
      z: normLoudness
    };
  }

  /**
   * Implementación de FFT Radix-2
   */
  private fft(real: Float64Array, imag: Float64Array) {
    const n = real.length;
    let j = 0;
    for (let i = 0; i < n - 1; i++) {
      if (i < j) {
        let tr = real[i];
        real[i] = real[j];
        real[j] = tr;
        let ti = imag[i];
        imag[i] = imag[j];
        imag[j] = ti;
      }
      let k = n >> 1;
      while (k <= j) {
        j -= k;
        k >>= 1;
      }
      j += k;
    }

    for (let len = 2; len <= n; len <<= 1) {
      const halfLen = len >> 1;
      const angle = (-2 * Math.PI) / len;
      const wStepR = Math.cos(angle);
      const wStepI = Math.sin(angle);
      for (let i = 0; i < n; i += len) {
        let wR = 1;
        let wI = 0;
        for (let k = 0; k < halfLen; k++) {
          const pos1 = i + k;
          const pos2 = pos1 + halfLen;
          const uR = real[pos1];
          const uI = imag[pos1];
          const vR = real[pos2] * wR - imag[pos2] * wI;
          const vI = real[pos2] * wI + imag[pos2] * wR;
          real[pos1] = uR + vR;
          imag[pos1] = uI + vI;
          real[pos2] = uR - vR;
          imag[pos2] = uI - vI;
          const nextWR = wR * wStepR - wI * wStepI;
          wI = wR * wStepI + wI * wStepR;
          wR = nextWR;
        }
      }
    }
  }
}

export const bioacousticAnalyzer = new BioacousticAnalyzer();

/** Float64 symmetric Jacobi eigensolver. Center only, no whitening or per-axis stretching.
 * Sign convention: the largest absolute loading on each component is positive.
 * The fit excludes low-energy frames; all frames are projected into that fixed basis.
 */
export function projectManifold(mfcc: number[][], active: boolean[], parameters: ManifoldData['parameters']): ManifoldData {
  const d=parameters.coefficients;
  const fit=mfcc.filter((_,i)=>active[i]);
  const mean=Array(d).fill(0) as number[];
  for(const row of fit) for(let j=0;j<d;j++) mean[j]+=row[j]/fit.length;
  const cov=Array.from({length:d},()=>Array(d).fill(0) as number[]);
  for(const row of fit) for(let j=0;j<d;j++) for(let k=j;k<d;k++) cov[j][k]+=(row[j]-mean[j])*(row[k]-mean[k])/Math.max(1,fit.length-1);
  for(let j=0;j<d;j++) for(let k=0;k<j;k++) cov[j][k]=cov[k][j];
  const vectors=Array.from({length:d},(_,j)=>Array.from({length:d},(_,k)=>Number(j===k)));
  const total=cov.reduce((s,row,j)=>s+row[j],0);
  const tolerance=Math.max(1e-12,total*1e-12);
  let converged=false;
  for(let sweep=0;sweep<80;sweep++) {
    let maxOff=0;
    for(let p=0;p<d;p++) for(let q=p+1;q<d;q++) {
      const off=cov[p][q];maxOff=Math.max(maxOff,Math.abs(off));
      if(Math.abs(off)<=tolerance) continue;
      const tau=(cov[q][q]-cov[p][p])/(2*off);
      const t=(tau>=0?1:-1)/(Math.abs(tau)+Math.sqrt(1+tau*tau));
      const c=1/Math.sqrt(1+t*t),s=t*c;
      cov[p][p]-=t*off;cov[q][q]+=t*off;cov[p][q]=cov[q][p]=0;
      for(let k=0;k<d;k++) {
        if(k!==p&&k!==q) {
          const a=cov[k][p],b=cov[k][q];
          cov[k][p]=cov[p][k]=c*a-s*b;cov[k][q]=cov[q][k]=s*a+c*b;
        }
        const a=vectors[k][p],b=vectors[k][q];vectors[k][p]=c*a-s*b;vectors[k][q]=s*a+c*b;
      }
    }
    if(maxOff<=tolerance){converged=true;break;}
  }
  const order=Array.from({length:d},(_,i)=>i).sort((a,b)=>cov[b][b]-cov[a][a]);
  const eigenvalues=order.slice(0,3).map(i=>Math.max(0,cov[i][i]));
  const components=order.slice(0,3).map(i=>{
    const v=vectors.map(row=>row[i]);let pivot=0;
    for(let j=1;j<d;j++) if(Math.abs(v[j])>Math.abs(v[pivot])) pivot=j;
    return v.map(x=>v[pivot]<0?-x:x);
  });
  const scores=mfcc.map(row=>components.map((v,k)=>eigenvalues[k]>tolerance ? v.reduce((sum,x,j)=>sum+x*(row[j]-mean[j]),0) : 0));
  let radius=0;
  scores.forEach((v,i)=>{if(active[i]) radius=Math.max(radius,Math.hypot(...v));});
  return {mfcc,scores,mean,components,eigenvalues,explainedVariance:eigenvalues.map(x=>total>tolerance?100*x/total:0),
    displayScale:radius>1e-9?22/radius:1,fitFrames:fit.length,converged,parameters};
}
