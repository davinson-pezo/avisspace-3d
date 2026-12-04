import { CATALOG_AUDIO } from './catalogAudio';
import { BirdPreset } from '../types';
import {
  BIRD_IMG_BLACKCAP,
  BIRD_IMG_CHAFFINCH,
  BIRD_IMG_NIGHTINGALE,
  BIRD_IMG_SONG_THRUSH,
  BIRD_IMG_BLACKBIRD,
  BIRD_IMG_ROBIN,
  BIRD_IMG_SERIN,
  BIRD_IMG_REDSTART,
  BIRD_IMG_GOLDFINCH,
  BIRD_IMG_GREAT_TIT,
  BIRD_IMG_WREN,
  BIRD_IMG_OUTRO,
  BIRD_IMG_GOLDEN_ORIOLE,
  BIRD_IMG_BLUE_TIT,
  BIRD_IMG_SKYLARK,
  BIRD_IMG_CUCKOO,
  BIRD_IMG_HOOPOE,
  BIRD_IMG_KINGFISHER,
} from './birdImages';

export const BIRD_PRESETS: BirdPreset[] = [
  {
    id: 'blackcap',
    name: 'Eurasian Blackcap',
    scientificName: 'Sylvia atricapilla',
    description: "Catalogue recording of Eurasian Blackcap. Source: Xeno-canto XC425726.",
    icon: '🐦',
    category: 'Field recording',
    photoUrl: BIRD_IMG_BLACKCAP,
  },
  {
    id: 'chaffinch',
    name: 'Eurasian Chaffinch',
    scientificName: 'Fringilla coelebs',
    description: "Catalogue recording of Eurasian Chaffinch. Source: Xeno-canto XC477972.",
    icon: '🪶',
    category: 'Field recording',
    photoUrl: BIRD_IMG_CHAFFINCH,
  },
  {
    id: 'nightingale',
    name: 'Nightingale',
    scientificName: 'Luscinia megarhynchos',
    description: "Catalogue recording of Nightingale. Source: Xeno-canto XC546355.",
    icon: '🎶',
    category: 'Field recording',
    photoUrl: BIRD_IMG_NIGHTINGALE,
  },
  {
    id: 'song_thrush',
    name: 'Song Thrush',
    scientificName: 'Turdus philomelos',
    description: "Catalogue recording of Song Thrush. Source: Xeno-canto XC541754.",
    icon: '🎵',
    category: 'Field recording',
    photoUrl: BIRD_IMG_SONG_THRUSH,
  },
  {
    id: 'blackbird',
    name: 'Blackbird',
    scientificName: 'Turdus merula',
    description: "Catalogue recording of Blackbird. Source: Xeno-canto XC533763.",
    icon: '🦅',
    category: 'Field recording',
    photoUrl: BIRD_IMG_BLACKBIRD,
  },
  {
    id: 'robin',
    name: 'European Robin',
    scientificName: 'Erithacus rubecula',
    description: "Catalogue recording of European Robin. Source: Xeno-canto XC114615.",
    icon: '🍂',
    category: 'Field recording',
    photoUrl: BIRD_IMG_ROBIN,
  },
  {
    id: 'serin',
    name: 'European Serin',
    scientificName: 'Serinus serinus',
    description: "Catalogue recording of European Serin. Source: Xeno-canto XC483089.",
    icon: '⚡',
    category: 'Field recording',
    photoUrl: BIRD_IMG_SERIN,
  },
  {
    id: 'redstart',
    name: 'Redstart',
    scientificName: 'Phoenicurus phoenicurus',
    description: "Catalogue recording of Redstart. Source: Xeno-canto XC473246.",
    icon: '🔥',
    category: 'Field recording',
    photoUrl: BIRD_IMG_REDSTART,
  },
  {
    id: 'goldfinch',
    name: 'European Goldfinch',
    scientificName: 'Carduelis carduelis',
    description: "Catalogue recording of European Goldfinch. Source: Xeno-canto XC473287.",
    icon: '✨',
    category: 'Field recording',
    photoUrl: BIRD_IMG_GOLDFINCH,
  },
  {
    id: 'great_tit',
    name: 'Great Tit',
    scientificName: 'Parus major',
    description: "Catalogue recording of Great Tit. Source: Xeno-canto XC541197.",
    icon: '🔔',
    category: 'Field recording',
    photoUrl: BIRD_IMG_GREAT_TIT,
  },
  {
    id: 'wren',
    name: 'Eurasian Wren',
    scientificName: 'Troglodytes troglodytes',
    description: "Catalogue recording of Eurasian Wren. Source: Xeno-canto XC461185.",
    icon: '💥',
    category: 'Field recording',
    photoUrl: BIRD_IMG_WREN,
  },
  {
    id: 'golden_oriole',
    name: 'Eurasian Golden Oriole',
    scientificName: 'Oriolus oriolus',
    description: "Catalogue recording of Eurasian Golden Oriole. Source: Xeno-canto XC431707.",
    icon: '🌟',
    category: 'Field recording',
    photoUrl: BIRD_IMG_GOLDEN_ORIOLE,
  },
  {
    id: 'blue_tit',
    name: 'Eurasian Blue Tit',
    scientificName: 'Cyanistes caeruleus',
    description: "Catalogue recording of Eurasian Blue Tit. Source: Xeno-canto XC538220.",
    icon: '💠',
    category: 'Field recording',
    photoUrl: BIRD_IMG_BLUE_TIT,
  },
  {
    id: 'skylark',
    name: 'Eurasian Skylark',
    scientificName: 'Alauda arvensis',
    description: "Catalogue recording of Eurasian Skylark. Source: Xeno-canto XC528350.",
    icon: '🌾',
    category: 'Field recording',
    photoUrl: BIRD_IMG_SKYLARK,
  },
  {
    id: 'cuckoo',
    name: 'Common Cuckoo',
    scientificName: 'Cuculus canorus',
    description: "Catalogue recording of Common Cuckoo. Source: Xeno-canto XC554785.",
    icon: '🕰️',
    category: 'Field recording',
    photoUrl: BIRD_IMG_CUCKOO,
  },
  {
    id: 'hoopoe',
    name: 'Eurasian Hoopoe',
    scientificName: 'Upupa epops',
    description: "Catalogue recording of Eurasian Hoopoe. Source: Xeno-canto XC108366.",
    icon: '👑',
    category: 'Field recording',
    photoUrl: BIRD_IMG_HOOPOE,
  },
  {
    id: 'kingfisher',
    name: 'Common Kingfisher',
    scientificName: 'Alcedo atthis',
    description: "Catalogue recording of Common Kingfisher. Source: Xeno-canto XC476785.",
    icon: '💎',
    category: 'Field recording',
    photoUrl: BIRD_IMG_KINGFISHER,
  },
  {
    id: 'outro',
    name: 'Coda',
    scientificName: 'Polyphonic ensemble',
    description: "Procedural polyphonic demonstration combining synthetic motifs. Not a field recording.",
    icon: '🌅',
    category: 'Synthetic demonstration',
    photoUrl: BIRD_IMG_OUTRO,
  }
].filter(preset => preset.id === 'outro' || Boolean(CATALOG_AUDIO[preset.id]));

export interface AudioProvenanceInfo {
  type: 'recorded_call' | 'syllable_montage' | 'procedural_synthesis';
  badge: string;
  detail: string;
}

export class BirdAudioEngine {
  private ctx: AudioContext | null = null;
  private realAudioCache: Map<string, AudioBuffer> = new Map();
  private lastProvenance: AudioProvenanceInfo = {
    type: 'recorded_call',
    badge: 'Field recording',
    detail: 'Field audio from Xeno-canto / Wikimedia'
  };

  public getLastProvenance(): AudioProvenanceInfo {
    return this.lastProvenance;
  }

  public getContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtxClass({ sampleRate: 44100 });
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  private stripId3v2Header(buffer: ArrayBuffer): ArrayBuffer | null {
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 16 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
      return null;
    }
    const flags = bytes[5];
    const tagSize =
      ((bytes[6] & 0x7f) << 21) |
      ((bytes[7] & 0x7f) << 14) |
      ((bytes[8] & 0x7f) << 7) |
      (bytes[9] & 0x7f);
    const offset = 10 + tagSize + ((flags & 0x10) ? 10 : 0);
    if (offset >= bytes.length - 4) return null;
    return buffer.slice(offset);
  }

  private async decodeAudioArrayBuffer(rawBytes: ArrayBuffer): Promise<AudioBuffer> {
    const ctx = this.getContext();
    const backup = rawBytes instanceof ArrayBuffer ? rawBytes.slice(0) : null;
    try {
      return await ctx.decodeAudioData(rawBytes);
    } catch (firstError) {
      if (!backup) throw firstError;
      const stripped = this.stripId3v2Header(backup);
      if (stripped) {
        try {
          return await ctx.decodeAudioData(stripped.slice(0));
        } catch (_e) {
          // Fall through to native-rate context decode
        }
      }
      const AudioCtxClass =
        typeof window !== 'undefined'
          ? window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
          : undefined;
      if (AudioCtxClass) {
        const nativeCtx = new AudioCtxClass();
        try {
          return await nativeCtx.decodeAudioData((stripped ?? backup).slice(0));
        } finally {
          void nativeCtx.close?.();
        }
      }
      throw firstError;
    }
  }

  public async decodeAudioFile(file: File): Promise<AudioBuffer> {
    const arrayBuffer = await file.arrayBuffer();
    return await this.decodeAudioArrayBuffer(arrayBuffer);
  }

  /**
   * Carga la grabación bioacústica real de campo (Xeno-Canto / Wikimedia) para la especie seleccionada,
   * incluida en el HTML y sin depender del servidor de identificación.
   */
  public async loadRealPresetAudio(presetId: string): Promise<AudioBuffer> {
    if (presetId === 'outro') {
      this.lastProvenance = {
        type: 'procedural_synthesis',
        badge: 'Procedural synthesis',
        detail: 'Synthetic polyphonic composition (Seeing Birdsong Outro).'
      };
      return this.generateBirdSong('outro');
    }
    if (this.realAudioCache.has(presetId)) {
      this.lastProvenance = {
        type: 'recorded_call',
        badge: 'Field recording',
        detail: `Cached field recording (${presetId}_real.mp3).`
      };
      return this.realAudioCache.get(presetId)!;
    }

    const url = CATALOG_AUDIO[presetId];
    if (!url) throw new Error(`No catalogue recording is available for ${presetId}.`);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const decoded = await this.decodeAudioArrayBuffer(await response.arrayBuffer());
      this.realAudioCache.set(presetId, decoded);
      this.lastProvenance = {
        type: 'recorded_call', badge: 'Catalogue recording',
        detail: `Recording embedded in the application (${presetId}_real.mp3).`,
      };
      return decoded;
    } catch (error) {
      throw new Error(`Could not load recording ${presetId}_real.mp3. It has not been replaced with synthetic audio. ${error instanceof Error ? error.message : ''}`);
    }
  }

  public generateBirdSong(presetId: string): AudioBuffer {
    const ctx = this.getContext();
    const sampleRate = ctx.sampleRate;

    switch (presetId) {
      case 'blackcap':
        return this.synthBlackcap(ctx, sampleRate);
      case 'chaffinch':
        return this.synthChaffinch(ctx, sampleRate);
      case 'nightingale':
        return this.synthNightingale(ctx, sampleRate);
      case 'song_thrush':
        return this.synthSongThrush(ctx, sampleRate);
      case 'blackbird':
        return this.synthBlackbird(ctx, sampleRate);
      case 'robin':
        return this.synthRobin(ctx, sampleRate);
      case 'serin':
        return this.synthSerin(ctx, sampleRate);
      case 'redstart':
        return this.synthRedstart(ctx, sampleRate);
      case 'goldfinch':
        return this.synthGoldfinch(ctx, sampleRate);
      case 'great_tit':
        return this.synthGreatTit(ctx, sampleRate);
      case 'wren':
        return this.synthWren(ctx, sampleRate);
      case 'outro':
        return this.synthOutro(ctx, sampleRate);
      default:
        return this.synthBlackcap(ctx, sampleRate);
    }
  }

  // Helper común para agregar tonos FM/AM a un buffer
  private addTone(data: Float32Array, sampleRate: number, startT: number, dur: number, f1: number, f2: number, amp = 0.5, vibratoHz = 0, vibratoDepth = 0) {
    const startSample = Math.floor(startT * sampleRate);
    const numSamples = Math.floor(dur * sampleRate);
    let phase = 0;
    for (let i = 0; i < numSamples; i++) {
      const tRel = i / numSamples;
      let freq = f1 + (f2 - f1) * tRel;
      if (vibratoHz > 0) {
        freq += Math.sin((i / sampleRate) * Math.PI * 2 * vibratoHz) * vibratoDepth;
      }
      phase += (2 * Math.PI * freq) / sampleRate;
      const env = Math.sin(Math.PI * tRel) * amp;
      const sample = Math.sin(phase) * env;
      if (startSample + i < data.length) {
        data[startSample + i] += sample;
      }
    }
  }

  /** 1. Eurasian Blackcap (Curruca Capirotada) */
  private synthBlackcap(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 5.6;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Subsong gorjeo rápido
    let t = 0.25;
    for (let k = 0; k < 28; k++) {
      const fStart = 3100 + Math.sin(k * 1.4) * 1400 + (k % 3) * 350;
      const fEnd = fStart + (k % 2 === 0 ? -700 : 800);
      const dur = 0.05 + (k % 3) * 0.02;
      this.addTone(data, sampleRate, t, dur, fStart, fEnd, 0.42);
      t += dur + 0.025 + (k % 4) * 0.01;
    }

    t += 0.2;
    // Finale flauta ascendente potente
    const flutingNotes = [
      { f1: 4200, f2: 4400, dur: 0.22, amp: 0.65 },
      { f1: 4500, f2: 4800, dur: 0.24, amp: 0.72 },
      { f1: 4900, f2: 5400, dur: 0.28, amp: 0.82 },
      { f1: 5300, f2: 6000, dur: 0.32, amp: 0.90 },
      { f1: 5800, f2: 6600, dur: 0.36, amp: 0.96 },
      { f1: 6400, f2: 7100, dur: 0.42, amp: 1.00 },
    ];
    for (const fn of flutingNotes) {
      this.addTone(data, sampleRate, t, fn.dur, fn.f1, fn.f2, fn.amp, 18, 90);
      t += fn.dur + 0.08;
    }
    return buffer;
  }

  /** 2. Eurasian Chaffinch (Pinzón Vulgar) */
  private synthChaffinch(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 4.8;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Cascada acelerada de notas que bajan de tono
    let t = 0.3;
    const numNotes = 16;
    for (let i = 0; i < numNotes; i++) {
      const prog = i / numNotes;
      const freq = 5600 - prog * 2400 + Math.sin(i * 1.5) * 200;
      const dur = 0.12 - prog * 0.06;
      this.addTone(data, sampleRate, t, dur, freq, freq - 400, 0.55 + prog * 0.2);
      t += dur + (0.10 - prog * 0.07);
    }

    t += 0.18;
    // Florilegio final terminal: "churr-wheee-o"
    this.addTone(data, sampleRate, t, 0.18, 3200, 3100, 0.75, 45, 120);
    t += 0.16;
    this.addTone(data, sampleRate, t, 0.26, 3800, 6100, 0.90);
    t += 0.22;
    this.addTone(data, sampleRate, t, 0.32, 5900, 3900, 0.85);

    return buffer;
  }

  /** 3. Nightingale (Ruiseñor Común) */
  private synthNightingale(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 5.0;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Silbidos iniciales con crescendo creciente
    let t = 0.2;
    for (let k = 0; k < 5; k++) {
      const amp = 0.28 + k * 0.14;
      this.addTone(data, sampleRate, t, 0.28, 3100 + k * 120, 2400, amp, 12, 40);
      t += 0.38;
    }

    t += 0.1;
    // Trino gorgoteante rápido
    for (let k = 0; k < 16; k++) {
      const f = 4800 + Math.sin(k * 1.3) * 900;
      this.addTone(data, sampleRate, t, 0.045, f, f - 650, 0.65);
      t += 0.065;
    }

    t += 0.15;
    // Clímax final potente
    this.addTone(data, sampleRate, t, 0.35, 4200, 6200, 0.95, 22, 100);
    return buffer;
  }

  /** 4. Song Thrush (Zorzal Común) */
  private synthSongThrush(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 5.6;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    let t = 0.25;
    // Estrofa 1: 3 repeticiones de "kui-kui-kui"
    for (let i = 0; i < 3; i++) {
      this.addTone(data, sampleRate, t, 0.18, 4400, 3800, 0.7);
      t += 0.26;
    }
    t += 0.25;

    // Estrofa 2: 3 repeticiones de "did-he-do-it" (3 micro-notas rápidas)
    for (let i = 0; i < 3; i++) {
      this.addTone(data, sampleRate, t, 0.08, 3400, 4800, 0.65);
      this.addTone(data, sampleRate, t + 0.09, 0.08, 4800, 3200, 0.65);
      this.addTone(data, sampleRate, t + 0.18, 0.12, 3300, 5200, 0.75);
      t += 0.38;
    }
    t += 0.25;

    // Estrofa 3: 2 repeticiones de silbido aflautado resonante
    for (let i = 0; i < 2; i++) {
      this.addTone(data, sampleRate, t, 0.32, 2800, 4600, 0.85, 14, 80);
      t += 0.45;
    }

    return buffer;
  }

  /** 5. Blackbird (Mirlo Común) */
  private synthBlackbird(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 5.8;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Fraseo melódico aflautado reposado (tonalidad baja/media 1.8k - 3.8k Hz)
    const melody = [
      { t: 0.3, dur: 0.35, f1: 2200, f2: 2800, amp: 0.75 },
      { t: 0.7, dur: 0.42, f1: 2800, f2: 2400, amp: 0.80 },
      { t: 1.2, dur: 0.30, f1: 3100, f2: 3600, amp: 0.85 },
      { t: 1.6, dur: 0.45, f1: 3600, f2: 2600, amp: 0.85 },
      { t: 2.2, dur: 0.50, f1: 2400, f2: 3300, amp: 0.90 },
      { t: 2.8, dur: 0.38, f1: 3300, f2: 2100, amp: 0.80 },
    ];
    for (const m of melody) {
      this.addTone(data, sampleRate, m.t, m.dur, m.f1, m.f2, m.amp, 8, 40);
    }

    // Remate abrupto de chirridos agudos característico del mirlo
    let t = 3.6;
    for (let k = 0; k < 6; k++) {
      const f = 5200 + (k % 2) * 900;
      this.addTone(data, sampleRate, t, 0.05, f, f - 400, 0.55);
      t += 0.08;
    }

    // Respuesta final de silbido puro
    this.addTone(data, sampleRate, 4.4, 0.48, 2500, 3100, 0.7, 10, 50);

    return buffer;
  }

  /** 6. European Robin (Petirrojo Europeo) */
  private synthRobin(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 5.2;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Cascada cristalina muy aguda y trémula
    let t = 0.25;
    for (let i = 0; i < 24; i++) {
      const freq = 4600 + Math.sin(i * 0.9) * 2200 + Math.cos(i * 1.7) * 800;
      const dur = 0.06 + (i % 3) * 0.03;
      this.addTone(data, sampleRate, t, dur, freq, freq - 350, 0.55, 25, 120);
      t += dur + 0.04 + (i % 4) * 0.02;
    }
    // Goteo final cristalino descendente
    for (let i = 0; i < 8; i++) {
      const f = 6800 - i * 350;
      this.addTone(data, sampleRate, t, 0.05, f, f - 200, 0.6);
      t += 0.08;
    }
    return buffer;
  }

  /** 7. European Serin (Verdecillo) */
  private synthSerin(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 4.6;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Zumbido metálico chisporroteante ultra-rápido (6.2k - 8.4k Hz)
    let t = 0.3;
    for (let i = 0; i < 48; i++) {
      const f1 = 6400 + Math.sin(i * 1.8) * 1600;
      const f2 = f1 + (i % 2 === 0 ? 800 : -800);
      this.addTone(data, sampleRate, t, 0.035, f1, f2, 0.5, 60, 200);
      t += 0.042;
    }
    return buffer;
  }

  /** 8. Redstart (Colirrojo Real) */
  private synthRedstart(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 4.2;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Silbido inicial alto y puro: "wheeee"
    this.addTone(data, sampleRate, 0.3, 0.45, 4200, 4800, 0.85);
    // Click "tack-tack"
    this.addTone(data, sampleRate, 0.85, 0.04, 3200, 2400, 0.7);
    this.addTone(data, sampleRate, 0.95, 0.04, 3200, 2400, 0.7);

    // Gorjeo descendente crepitante
    let t = 1.15;
    for (let i = 0; i < 14; i++) {
      const f = 5200 - i * 160 + (i % 3) * 400;
      this.addTone(data, sampleRate, t, 0.06, f, f - 300, 0.6);
      t += 0.085;
    }
    return buffer;
  }

  /** 9. European Goldfinch (Jilguero Europeo) */
  private synthGoldfinch(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 5.0;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    let t = 0.25;
    // Trisilábico metálico "tswit-tswit-tswit"
    for (let i = 0; i < 4; i++) {
      this.addTone(data, sampleRate, t, 0.06, 5200, 6600, 0.75);
      this.addTone(data, sampleRate, t + 0.08, 0.06, 5400, 6800, 0.75);
      this.addTone(data, sampleRate, t + 0.16, 0.08, 6200, 4900, 0.80);
      t += 0.38;
    }

    // Secuencia de saltos canoros y trinos juguetones
    for (let i = 0; i < 18; i++) {
      const f = 4200 + Math.sin(i * 1.5) * 1600;
      this.addTone(data, sampleRate, t, 0.05, f, f + (i % 2 === 0 ? 500 : -500), 0.6);
      t += 0.075;
    }
    return buffer;
  }

  /** 10. Great Tit (Carbonero Común) */
  private synthGreatTit(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 4.6;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Clásico balancín de 2 tonos en campana: "tea-cher, tea-cher"
    let t = 0.35;
    for (let i = 0; i < 6; i++) {
      // Tono 1: Agudo (Tea)
      this.addTone(data, sampleRate, t, 0.18, 4800, 4700, 0.85);
      t += 0.22;
      // Tono 2: Grave (Cher)
      this.addTone(data, sampleRate, t, 0.20, 3400, 3300, 0.80);
      t += 0.38;
    }
    return buffer;
  }

  /** 11. Eurasian Wren (Chochín Común) */
  private synthWren(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 5.2;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Ráfaga estacato vertiginosa
    let t = 0.25;
    for (let i = 0; i < 16; i++) {
      const f = 5200 + (i % 4) * 600;
      this.addTone(data, sampleRate, t, 0.04, f, f - 500, 0.8);
      t += 0.058;
    }

    t += 0.1;
    // Trino mecánico seco prolongado en el centro del canto
    this.addTone(data, sampleRate, t, 0.65, 6800, 6700, 0.9, 70, 350);
    t += 0.75;

    // Ráfaga final furiosa
    for (let i = 0; i < 14; i++) {
      const f = 4800 + Math.sin(i * 1.2) * 1800;
      this.addTone(data, sampleRate, t, 0.035, f, f + 400, 0.85);
      t += 0.052;
    }
    return buffer;
  }

  /** 12. Outro (Seeing Birdsong Ensemble) */
  private synthOutro(ctx: AudioContext, sampleRate: number): AudioBuffer {
    const duration = 6.8;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);

    // Polifonía donde convergen melodías de varias especies
    // Capa 1: Flauta de fondo del Mirlo
    this.addTone(data, sampleRate, 0.4, 0.6, 2400, 3200, 0.6);
    this.addTone(data, sampleRate, 1.2, 0.7, 3200, 2600, 0.65);
    this.addTone(data, sampleRate, 2.8, 0.8, 2600, 3800, 0.7);

    // Capa 2: Silbidos del Ruiseñor
    this.addTone(data, sampleRate, 0.8, 0.35, 3600, 2800, 0.55);
    this.addTone(data, sampleRate, 1.8, 0.35, 3800, 3000, 0.6);

    // Capa 3: Cascada cristalina del Petirrojo
    let t = 2.2;
    for (let i = 0; i < 14; i++) {
      const f = 5800 + Math.sin(i * 1.4) * 1200;
      this.addTone(data, sampleRate, t, 0.05, f, f - 250, 0.45);
      t += 0.07;
    }

    // Capa 4: Crescendo final de la Curruca (fluting finale) elevándose hacia el silencio
    t = 4.2;
    const fluting = [4600, 5200, 5800, 6500, 7200];
    for (let i = 0; i < fluting.length; i++) {
      this.addTone(data, sampleRate, t, 0.35, fluting[i], fluting[i] + 400, 0.5 + i * 0.1, 16, 80);
      t += 0.32;
    }

    return buffer;
  }

}

export const birdAudioEngine = new BirdAudioEngine();
