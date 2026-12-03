export interface AudioPoint {
  index: number;
  time: number; // in seconds
  frequency: number; // Spectral peak en banda 0.8-12 kHz (Hz)
  centroid: number; // Centroid espectral (Hz)
  loudness: number; // Normalized RMS 0 a 1
  spread?: number; // Desviación espectral ponderada por magnitud (Hz)
  entropy: number; // Entropía espectral normalizada de magnitudes 0 a 1
  isSilence: boolean; // true si es silencio o suelo de ruido sin canto
  // 3D coordinates calculated based on current view mode
  x: number;
  y: number;
  z: number;
  // Normalized visual color
  color: [number, number, number]; // RGB 0-1
  syllableId: number | null;
}

export interface Syllable {
  id: number;
  typeLabel: string; // e.g. "Cluster A (Pure whistle)", "Cluster B (Rapid trill)"
  typeCode: string; // "A", "B", "C"...
  morphologyType: 'whistle' | 'trill' | 'click' | 'complex';
  morphologySymbol: string; // "◇" | "◫" | "+" | "□"
  startTime: number;
  endTime: number;
  duration: number; // en segundos
  avgFrequency: number; // Spectral peak medio en Hz
  minFrequency: number;
  maxFrequency: number;
  frequencyBandwidth: number; // delta f = max - min (Hz)
  frequencySlope: number; // Hz/s (positivo: sweep ascendente, negativo: descendente)
  avgEntropy: number; // 0 a 1 (entropía espectral normalizada)
  avgCentroid: number; // en Hz (centroide espectral)
  avgLoudness: number;
  colorHex: string;
  colorRgb: [number, number, number];
  points: AudioPoint[];
  center3D: [number, number, number];
}

export interface Transition {
  from: string;
  to: string;
  count: number;
  probability: number;
}

export interface SongGrammar {
  transitions: Transition[];
  alphabet: string[];
  sequence: string[];
  transitionsCount: number; // Número total de transitions observadas (N - 1)
  entropyRate: number; // Tasa de entropía de Markov de 1er orden (bits/transition)
  stereotypyIndex: number; // 0 (alta variabilidad o sin repetición) a 1 (transiciones repetidas deterministas)
  stereotypyEstimable: boolean; // true solo si algún estado presenta transitions repetidas (n_i >= 2)
}

export type ViewMode = 'acoustic-manifold' | 'time-frequency' | 'pca-sculpture' | 'artistic-ribbon' | 'phase-space' | 'spiral-timeline' | 'attractor';

export interface BirdPreset {
  id: string;
  name: string;
  scientificName: string;
  description: string;
  icon: string;
  category: string;
  photoUrl: string;
}

export interface BirdNetCandidate {
  index: number;
  scientificName: string;
  commonName: string;
  englishName: string;
  rawScore: number;
  meanWindowScore?: number;
  priorAdjustedScore?: number;
  priorApplied?: boolean;
  confidence: number;
  isAvian: boolean;
  activeWindows: number;
  totalWindows: number;
  bestWindowSec: [number, number];
  windowScores?: Array<{start:number;end:number;rawScore:number;padded:boolean}>;
  activityThreshold?: number;
  abstained: boolean;
  status: string;
  statusMessage: string;
  photoUrl?: string;
}
