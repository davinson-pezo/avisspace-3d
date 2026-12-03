import { fetchExactSpeciesPhoto, normalizeScientificName } from './audio/speciesPhoto';
import { UnifiedAudioViewport } from './components/UnifiedAudioViewport';
import { VIEW_MODES } from './components/viewModes';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { EvidencePanel } from './components/EvidencePanel';
import { AudioControls } from './components/AudioControls';
import { SyllableInspector } from './components/SyllableInspector';
import { GrammarGraph } from './components/GrammarGraph';
import { AcousticReportPanel } from './components/AcousticReportPanel';
import { birdAudioEngine, BIRD_PRESETS, AudioProvenanceInfo } from './audio/birdSynth';
import { bioacousticAnalyzer, AnalysisResult } from './audio/analyzer';
import type { SpectrogramFloorDb } from './audio/spectrogramRender';
import { Syllable, ViewMode, BirdNetCandidate } from './types';
import { Upload, Mic, MicOff, PanelRightOpen, Sparkles, X } from 'lucide-react';

/**
 * Codifica un AudioBuffer (mezclado a mono) en un contenedor RIFF WAVE IEEE Float de 32 bits
 * sin recortar muestras (preserva grabaciones >60s íntegras, V2-B).
 */
export function encodeMonoBufferToWavBlob(buffer: AudioBuffer): Blob {
  return new Blob([bioacousticAnalyzer.encodeCanonicalWav(buffer)], { type: 'audio/wav' });
}

export const App: React.FC = () => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(BIRD_PRESETS[0]?.id || 'outro');
  const [currentBuffer, setCurrentBuffer] = useState<AudioBuffer | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [minFrequency, setMinFrequency] = useState(800);
  const [specFloorDb, setSpecFloorDb] = useState<SpectrogramFloorDb>(-60);
  const [specAttenuateBg, setSpecAttenuateBg] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>('time-frequency');
  // Async decodes must use the latest requested projection, not the load callback's closure.
  const analysisSettingsRef = useRef({viewMode, minFrequency});
  analysisSettingsRef.current = {viewMode, minFrequency};
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [selectedSyllableId, setSelectedSyllableId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<'syllables' | 'grammar' | 'ai'>('syllables');
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [showDrawer, setShowDrawer] = useState<boolean>(false);
  const [liveBuild, setLiveBuild] = useState<boolean>(false);
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [identifiedSpecies, setIdentifiedSpecies] = useState<BirdNetCandidate | null>(null);
  const [topCandidates, setTopCandidates] = useState<BirdNetCandidate[]>([]);
  const [audioLoadError, setAudioLoadError] = useState<string | null>(null);
  const [identificationError, setIdentificationError] = useState<string | null>(null);
  const [isIdentifying, setIsIdentifying] = useState<boolean>(false);
  const [activeProvenance, setActiveProvenance] = useState<AudioProvenanceInfo>(
    birdAudioEngine.getLastProvenance()
  );

  // H03: Solo mantener especies descubiertas durante la sesión activa con su AudioBuffer real en memoria.
  // Limpiar cualquier residuo antiguo de localStorage que carecía de AudioBuffer y forzaba fallback a blackcap.
  const [discoveredPresets, setDiscoveredPresets] = useState<
    Array<{
      id: string;
      name: string;
      scientificName: string;
      description: string;
      icon: string;
      category: string;
      photoUrl?: string;
      candidate: BirdNetCandidate;
    }>
  >([]);
  const discoveredBuffersRef = useRef<Map<string, AudioBuffer>>(new Map());

  // Control de concurrencia y cancelación para evitar condiciones de carrera al cambiar rápido de audio (Sección 7, V2-A)
  const sourceEpoch = useRef(0);
  const [inferenceMeta, setInferenceMeta] = useState<any>(null);
  const beginSampleChange = () => {
    const epoch = ++sourceEpoch.current;
    cancelPendingIdentification();
    setCurrentTime(0); setSelectedSyllableId(null);
    setAnalysis(null); setCurrentBuffer(null); setIdentifiedSpecies(null);
    setTopCandidates([]); setInferenceMeta(null); setIdentificationError(null);
    return epoch;
  };
  const identifyReqIdRef = useRef<number>(0);
  const identifyAbortRef = useRef<AbortController | null>(null);

  const cancelPendingIdentification = () => {
    identifyReqIdRef.current += 1;
    if (identifyAbortRef.current) {
      identifyAbortRef.current.abort();
      identifyAbortRef.current = null;
    }
    setIsIdentifying(false);
  };

  // Audio Playback Node references
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const startTimeRef = useRef<number>(0);
  const playbackEndRef = useRef<number>(Infinity);
  const pauseOffsetRef = useRef<number>(0);
  const animFrameRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    try {
      localStorage.removeItem('avis_discovered_species');
    } catch (_e) {
      // ignore
    }
  }, []);

  // Local catalog match first; remote photos require an exact active avian taxon.
  const fetchSpeciesImageOnline = async (
    sciName: string
  ): Promise<{ photoUrl?: string; commonName?: string }> => {
    if (!sciName || sciName === 'Unidentified species' || sciName === 'No determinado') return {};
    const existing = BIRD_PRESETS.find(p =>
      normalizeScientificName(p.scientificName) === normalizeScientificName(sciName));
    if (existing?.photoUrl) return {photoUrl:existing.photoUrl,commonName:existing.name};
    return fetchExactSpeciesPhoto(sciName);
  };

  /**
   * Ruta unificada de inferencia bioacústica con BirdNET ONNX (:8095/api/identify)
   * Soporta cancelación por AbortController, prevención de respuestas obsoletas (reqId),
   * abstención explícita ante ruido/silencio/no-aviar y top-5 candidatos con ventanas temporales (H04, H05, H06).
   */
  const runUnifiedBirdNetIdentification = async (
    payloadBlob: Blob,
    decodedBuffer: AudioBuffer,
    registerIfCustom = false
  ) => {
    if (identifyAbortRef.current) {
      identifyAbortRef.current.abort();
    }
    const controller = new AbortController();
    identifyAbortRef.current = controller;
    const reqId = ++identifyReqIdRef.current;
    const epoch = sourceEpoch.current;
    const sampleId = bioacousticAnalyzer.computeFullBufferId(decodedBuffer);

    setIsIdentifying(true);
    setIdentificationError(null);

    try {
      const res = await fetch('http://127.0.0.1:8095/api/identify', {
        method: 'POST',
        headers: { 'Content-Type': payloadBlob.type || 'audio/wav', 'X-Sample-ID': sampleId },
        body: payloadBlob,
        signal: controller.signal,
      });

      if (reqId !== identifyReqIdRef.current || epoch !== sourceEpoch.current) return;

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setIdentificationError(
          errData.error || `HTTP ${res.status} from BirdNET service (:8095)`
        );
        return;
      }

      const data = await res.json();
      if (reqId !== identifyReqIdRef.current || epoch !== sourceEpoch.current) return;

      if (!data.success) {
        setIdentificationError(data.error || 'Could not complete acoustic identification.');
        return;
      }

      if (data.sampleId !== sampleId || data.payloadHash !== sampleId) {
        throw new Error('The response does not match the submitted audio.');
      }
      setInferenceMeta({ sampleId, audioHash48k: data.audioHash, analyzedRangeSec: data.analyzedRangeSec,
        duration: data.duration, signalQuality: data.signalQuality, model: data.model || 'BirdNET V2.4', sampleRate: data.sampleRate, status: data.status, statusMessage: data.statusMessage, windowSizeSec: data.windowSizeSec, hopSec: data.hopSec });
      const preds: BirdNetCandidate[] = Array.isArray(data.predictions) ? data.predictions : [];
      setTopCandidates(preds);

      if (preds.length > 0) {
        const top = { ...preds[0] };

        // Solo buscar foto ornitológica si el candidato principal es aviar y no está abstenido
        if (top.isAvian !== false && ['identified', 'ambiguous_candidates'].includes(top.status)) {
          let resolvedPhoto = '';
          let resolvedCommon = top.commonName || top.englishName;

          if (!resolvedPhoto) {
            const online = await fetchSpeciesImageOnline(top.scientificName);
            if (reqId !== identifyReqIdRef.current || epoch !== sourceEpoch.current) return;
            if (online.photoUrl) resolvedPhoto = online.photoUrl;
            if (online.commonName && (!resolvedCommon || resolvedCommon === top.englishName)) {
              resolvedCommon = online.commonName;
            }
          }
          top.photoUrl = resolvedPhoto || undefined;
          top.commonName = resolvedCommon;
        }

        setIdentifiedSpecies(top);

        // Registrar únicamente si hay evidencia aviar verificada (sin abstención y rawScore >= 25%)
        const rawScore = top.rawScore ?? top.confidence;
        if (registerIfCustom && !top.abstained && top.isAvian !== false && rawScore >= 25.0 && top.status === 'identified') {
          registerDiscoveredSpecies(top, decodedBuffer);
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      if (reqId === identifyReqIdRef.current) {
        setIdentificationError(
          err?.message || 'Local acoustic identification service (:8095) unavailable.'
        );
      }
    } finally {
      if (reqId === identifyReqIdRef.current) {
        setIsIdentifying(false);
      }
    }
  };

  const identifyBufferWithBirdNET = async (
    buffer: AudioBuffer,
    _presetIdHint: string,
    _sciHint: string,
    registerIfCustom = false
  ) => {
    const wavBlob = encodeMonoBufferToWavBlob(buffer);
    await runUnifiedBirdNetIdentification(wavBlob, buffer, registerIfCustom);
  };

  const registerDiscoveredSpecies = (
    sp: BirdNetCandidate,
    buffer: AudioBuffer
  ) => {
    const slug = 'disc_' + sp.scientificName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    discoveredBuffersRef.current.set(slug, buffer);
    const rawScore = sp.rawScore ?? sp.confidence;

    setDiscoveredPresets((prev) => {
      const existsInBuiltIn = BIRD_PRESETS.some(
        (p) => p.scientificName.toLowerCase() === sp.scientificName.toLowerCase()
      );
      if (existsInBuiltIn) return prev;

      const filtered = prev.filter((item) => item.id !== slug);
      return [
        {
          id: slug,
          name: `${sp.commonName}`,
          scientificName: sp.scientificName,
          description: `Identified in this session by BirdNET ONNX from uploaded audio (raw acoustic score ${rawScore}/100).`,
          icon: '',
          category: 'Identified in this session',
          photoUrl: sp.photoUrl,
          candidate: sp,
        },
        ...filtered,
      ];
    });
  };

  // 1. Initial Load: Load Eurasian Blackcap
  useEffect(() => {
    loadPreset(selectedPresetId);
  }, []);

  // 2. Load the same embedded recording independently of BirdNET availability.
  const loadPreset = async (presetId: string) => {
    stopPlayback();
    const epoch = beginSampleChange();
    setCustomFileName(null);
    setIdentifiedSpecies(null);
    setTopCandidates([]);
    setIdentificationError(null);
    setSelectedPresetId(presetId);
    setSelectedSyllableId(null);
    pauseOffsetRef.current = 0;
    setCurrentTime(0);

    setAudioLoadError(null);
    try {
    // H03: Verificar si es un ave descubierta en la sesión actual CON buffer real en memoria
    const disc = discoveredPresets.find((d) => d.id === presetId);
    if (disc) {
      const cachedBuf = discoveredBuffersRef.current.get(presetId);
      if (!cachedBuf) {
        throw new Error('This session recording is no longer available. Upload the file again.');
      }

      setCurrentBuffer(cachedBuf);
      setActiveProvenance({
        type: 'recorded_call',
        badge: 'Sample uploaded in this session',
        detail: `Audio in memory for ${disc.scientificName}.`,
      });
      setAnalysis(bioacousticAnalyzer.analyze(cachedBuf, analysisSettingsRef.current.viewMode, analysisSettingsRef.current.minFrequency));
      identifyBufferWithBirdNET(cachedBuf, presetId, disc.scientificName, false);
      return;
    }

    // Cargar grabación bioacústica real de la especie
    const targetPreset = BIRD_PRESETS.find((p) => p.id === presetId) || BIRD_PRESETS[0];
    const realBuffer = await birdAudioEngine.loadRealPresetAudio(presetId);
    const provenance = birdAudioEngine.getLastProvenance();
    await bioacousticAnalyzer.prepareSample(realBuffer);
    if (epoch !== sourceEpoch.current) return;
    setActiveProvenance(provenance);
    setCurrentBuffer(realBuffer);
    const result = bioacousticAnalyzer.analyze(realBuffer, analysisSettingsRef.current.viewMode, analysisSettingsRef.current.minFrequency);
    setAnalysis(result);

    // Ejecutar identificación real con BirdNET sobre la grabación cargada
    if (presetId !== 'outro') {
      identifyBufferWithBirdNET(realBuffer, presetId, targetPreset.scientificName, false);
    }
    } catch (error) {
      if (epoch !== sourceEpoch.current) return;
      setCurrentBuffer(null);
      setAnalysis(null);
      setAudioLoadError(error instanceof Error ? error.message : 'Could not load the recording.');
    }
  };

  // 3. Re-calculate 3D Coordinates when ViewMode changes
  useEffect(() => {
    if (!currentBuffer) return;
    const result = bioacousticAnalyzer.analyze(currentBuffer, analysisSettingsRef.current.viewMode, analysisSettingsRef.current.minFrequency);
    setAnalysis(result);
  }, [viewMode, minFrequency]);

  // Current amplitude calculation for the top-right overlay
  const currentAmplitude = useMemo(() => {
    if (!analysis || analysis.points.length === 0) return 0.3483;
    for (let i = 0; i < analysis.points.length; i++) {
      if (analysis.points[i].time >= currentTime) {
        return analysis.points[i].loudness;
      }
    }
    return analysis.points[analysis.points.length - 1].loudness;
  }, [analysis, currentTime]);

  const allPresets = useMemo(
    () => [...BIRD_PRESETS, ...discoveredPresets],
    [discoveredPresets]
  );
  const isCustom = selectedPresetId === 'custom' || selectedPresetId === 'mic';
  const currentPreset = isCustom
    ? null
    : allPresets.find((p) => p.id === selectedPresetId) || BIRD_PRESETS[0];

  const isAbstainedCustom = isCustom && identifiedSpecies?.abstained;
  const speciesName = isCustom
    ? isAbstainedCustom
      ? identifiedSpecies?.status === 'ambiguous_candidates'
        ? `${identifiedSpecies.commonName} · candidate for review`
        : 'Inconclusive identification'
      : identifiedSpecies
      ? identifiedSpecies.commonName
      : customFileName
      ? customFileName.replace(/\.[^/.]+$/, '')
      : 'Custom audio'
    : currentPreset
    ? currentPreset.name
    : 'Eurasian Blackcap';
  const scientificName = isCustom
    ? isAbstainedCustom
      ? identifiedSpecies?.status === 'ambiguous_candidates' ? identifiedSpecies.scientificName : `Status: ${identifiedSpecies?.status || 'abstained'}`
      : identifiedSpecies
      ? identifiedSpecies.scientificName
      : 'Unidentified species'
    : currentPreset
    ? currentPreset.scientificName
    : 'Sylvia atricapilla';
  const photoUrl = isCustom
    ? (!isAbstainedCustom || identifiedSpecies?.status === 'ambiguous_candidates')
      ? identifiedSpecies?.photoUrl
      : undefined
    : currentPreset?.photoUrl || (!identifiedSpecies?.abstained ? identifiedSpecies?.photoUrl : undefined);

  // 4. Playback Logic
  const playbackSessionRef = useRef<number>(0);

  const startPlayback = async (offsetSeconds = 0, buffer = currentBuffer, endSeconds = buffer?.duration, rate = playbackRate) => {
    if (!buffer) return;
    const end = Math.min(buffer.duration, endSeconds ?? buffer.duration);
    if (offsetSeconds < 0 || offsetSeconds >= end - 0.005) return;
    stopPlaybackNodes();
    const session = ++playbackSessionRef.current;

    const ctx = birdAudioEngine.getContext();
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch (_e) {
        // Ignore resume rejection if browser requires another gesture
      }
    }
    if (session !== playbackSessionRef.current) return;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    playbackEndRef.current = end;
    source.connect(ctx.destination);

    const startAudioTime = ctx.currentTime;
    startTimeRef.current = startAudioTime - offsetSeconds / rate;
    pauseOffsetRef.current = offsetSeconds;

    source.onended = () => {
      if (sourceNodeRef.current !== source) return;
      setIsPlaying(false);
      pauseOffsetRef.current = end;
      setCurrentTime(end);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };

    const durationToPlay = Math.max(0.01, end - offsetSeconds);
    source.start(0, offsetSeconds, durationToPlay);
    sourceNodeRef.current = source;
    setIsPlaying(true);

    const updateTime = () => {
      if (!ctx || !sourceNodeRef.current || session !== playbackSessionRef.current) return;
      const elapsed = (ctx.currentTime - startTimeRef.current) * rate;
      if (elapsed >= end) {
        setCurrentTime(end);
        setIsPlaying(false);
        pauseOffsetRef.current = 0;
        return;
      }
      setCurrentTime(elapsed);
      animFrameRef.current = requestAnimationFrame(updateTime);
    };
    animFrameRef.current = requestAnimationFrame(updateTime);
  };

  const stopPlaybackNodes = () => {
    playbackSessionRef.current += 1;
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch (_e) {
        // already stopped
      }
      sourceNodeRef.current = null;
    }
  };

  const pausePlayback = () => {
    stopPlaybackNodes();
    pauseOffsetRef.current = currentTime;
    setIsPlaying(false);
  };

  const stopPlayback = () => {
    stopPlaybackNodes();
    pauseOffsetRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(false);
  };

  const handlePlayPause = () => {
    if (isPlaying) {
      pausePlayback();
    } else {
      if (currentTime >= (currentBuffer?.duration || 0) - 0.05) {
        void startPlayback(0);
      } else {
        void startPlayback(currentTime);
      }
    }
  };

  const handleSeek = (newTime: number) => {
    pauseOffsetRef.current = newTime;
    setCurrentTime(newTime);
    if (isPlaying) {
      void startPlayback(newTime);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackRate(speed);
    if (sourceNodeRef.current) {
      sourceNodeRef.current.playbackRate.value = speed;
    }
    if (isPlaying) {
      startPlayback(currentTime, currentBuffer, playbackEndRef.current, speed);
    }
  };

  const handlePlaySyllable = (syl: Syllable) => {
    startPlayback(syl.startTime, currentBuffer, syl.endTime);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      stopPlayback();
      const epoch = beginSampleChange();
      const buffer = await birdAudioEngine.decodeAudioFile(file);
      await bioacousticAnalyzer.prepareSample(buffer);
      if (epoch !== sourceEpoch.current) return;
      setCurrentBuffer(buffer);
      setCustomFileName(file.name);
      setSelectedPresetId('custom');
      setSelectedSyllableId(null);
      setIdentifiedSpecies(null);
      setTopCandidates([]);
      setIdentificationError(null);
      setActiveProvenance({
        type: 'recorded_call',
        badge: 'User-uploaded file',
        detail: `${file.name} (${buffer.duration.toFixed(2)}s, ${buffer.sampleRate} Hz)`,
      });
      const result = bioacousticAnalyzer.analyze(buffer, analysisSettingsRef.current.viewMode, analysisSettingsRef.current.minFrequency);
      setAnalysis(result);

      // Send the exact canonical mono waveform used by the browser analysis.
      await runUnifiedBirdNetIdentification(encodeMonoBufferToWavBlob(buffer), buffer, true);
    } catch (err) {
      console.error('Could not decode audio:', err);
      alert('Could not read the audio file. Try a valid WAV or MP3 file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleIdentifyCurrentAudio = () => {
    if (!currentBuffer) return;
    identifyBufferWithBirdNET(
      currentBuffer,
      selectedPresetId,
      scientificName,
      selectedPresetId === 'custom' || selectedPresetId === 'mic'
    );
  };

  const toggleRecording = async () => {
    if (isRecording) {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    } else {
      try {
        const recordingEpoch = sourceEpoch.current;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        audioChunksRef.current = [];
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          stream.getTracks().forEach(track => track.stop());
          if (recordingEpoch !== sourceEpoch.current) return;
          stopPlayback();
          const epoch = beginSampleChange();
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const arrayBuffer = await audioBlob.arrayBuffer();
          const ctx = birdAudioEngine.getContext();
          const buffer = await ctx.decodeAudioData(arrayBuffer);
          stream.getTracks().forEach(track => track.stop());
          await bioacousticAnalyzer.prepareSample(buffer);
          if (epoch !== sourceEpoch.current) return;
          setCurrentBuffer(buffer);
          setSelectedPresetId('mic');
          setSelectedSyllableId(null);
          setIdentifiedSpecies(null);
          setTopCandidates([]);
          setActiveProvenance({
            type: 'recorded_call',
            badge: 'Live microphone recording',
            detail: `Direct capture (${buffer.duration.toFixed(2)}s, ${buffer.sampleRate} Hz)`,
          });
          const result = bioacousticAnalyzer.analyze(buffer, analysisSettingsRef.current.viewMode, analysisSettingsRef.current.minFrequency);
          setAnalysis(result);
          identifyBufferWithBirdNET(buffer, 'mic', '', true);
        };

        recorder.start();
        setIsRecording(true);
      } catch (err) {
        console.error('Microphone error:', err);
        alert('Could not access the microphone.');
      }
    }
  };

  // Both entry points share the catalogue, session sources and loader.
  const renderBirdSelector = (label: string) => (
          <select
            aria-label={label}
            value={selectedPresetId}
            onChange={(e) => loadPreset(e.target.value)}
            style={{
              background: 'rgba(20, 25, 35, 0.75)',
              backdropFilter: 'blur(10px)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#ffffff',
              padding: '5px 12px',
              borderRadius: 6,
              fontSize: 12,
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            <optgroup label="Field recording catalogue (17 species)">
              {BIRD_PRESETS.filter((p) => p.id !== 'outro').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.scientificName})
                </option>
              ))}
            </optgroup>
            <optgroup label="Synthetic composition (demonstration)">
              {BIRD_PRESETS.filter((p) => p.id === 'outro').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.scientificName})
                </option>
              ))}
            </optgroup>
            {discoveredPresets.length > 0 && (
              <optgroup label="Birds identified in this session (recorded audio)">
                {discoveredPresets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.scientificName})
                  </option>
                ))}
              </optgroup>
            )}
            {selectedPresetId === 'custom' && (
              <option value="custom">
                {identifiedSpecies && !identifiedSpecies.abstained ? `${identifiedSpecies.commonName} (${identifiedSpecies.scientificName})` : customFileName || 'Uploaded file'}
              </option>
            )}
            {selectedPresetId === 'mic' && <option value="mic">Microphone</option>}
          </select>
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100vw',
        height: '100vh',
        backgroundColor: '#000000',
        color: '#ffffff',
        fontFamily: "'Outfit', sans-serif",
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {audioLoadError && <div role="alert" style={{position:'absolute',top:60,left:16,right:16,zIndex:10000,padding:16,background:'#351c1c',color:'#fff'}}>{audioLoadError}</div>}
      {/* Minimal Top Header Bar */}
      <header
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 52,
          background: 'linear-gradient(to bottom, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0) 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          zIndex: 20,
          pointerEvents: 'auto',
        }}
      >
        {/* Title & PCA variance indicator (H08) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: -0.3, color: '#ffffff' }}>
            Seeing Birdsong <span style={{ color: '#00f2fe', fontSize: 11, fontWeight: 400 }}>3D Visualizer</span>
          </span>
          {viewMode === 'pca-sculpture' && analysis?.pcaVariance && (
            <span
              style={{
                fontSize: 11,
                color: '#94a3b8',
                background: 'rgba(0, 242, 254, 0.08)',
                border: '1px solid rgba(0, 242, 254, 0.22)',
                padding: '2px 8px',
                borderRadius: 5,
              }}
              title="Variance explained by the three leading eigenvectors of the 16-MFCC covariance matrix"
            >
              PCA MFCC: PC1 {analysis.pcaVariance[0]}% · PC2 {analysis.pcaVariance[1]}% · PC3 {analysis.pcaVariance[2]}%
            </span>
          )}
        </div>

        {/* Species selector, 3D Geometry Mode, and Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Selector de Geometry 3D (respaldo solo cuando no hay visor activo) */}
          {!analysis && (
            <select
              value={viewMode}
              onChange={(e) => setViewMode(e.target.value as ViewMode)}
              style={{
                background: 'rgba(15, 23, 42, 0.8)',
                border: '1px solid rgba(0, 242, 254, 0.3)',
                color: '#e2e8f0',
                padding: '5px 10px',
                borderRadius: 6,
                fontSize: 11,
                cursor: 'pointer',
                outline: 'none',
              }}
              title="3D projection mode"
            >
              {Object.entries(VIEW_MODES).map(([id,item])=><option key={id} value={id}>{item.title}</option>)}
            </select>
          )}

          {!analysis && renderBirdSelector('Catalogue bird')}

          {/* Toggle Live Construction in Header */}
          <button
            onClick={() => setLiveBuild(!liveBuild)}
            style={{
              background: liveBuild ? 'rgba(0, 242, 254, 0.2)' : 'rgba(255, 255, 255, 0.08)',
              border: liveBuild ? '1px solid #00f2fe' : '1px solid rgba(255, 255, 255, 0.15)',
              color: liveBuild ? '#00f2fe' : '#cbd5e1',
              padding: '5px 10px',
              borderRadius: 6,
              fontSize: 11,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
            title="Progressive visualization synchronized with audio"
          >
            <span>{liveBuild ? 'Progressive' : 'Full view'}</span>
          </button>

          {/* Upload Button */}
          <input ref={fileInputRef} type="file" accept="audio/*" onChange={handleFileUpload} style={{ display: 'none' }} />
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#cbd5e1',
              padding: '5px 10px',
              borderRadius: 6,
              fontSize: 11,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
            title="Upload a recording (WAV, MP3)"
          >
            <Upload size={13} />
            <span>Upload</span>
          </button>

          {/* Mic Button */}
          <button
            onClick={toggleRecording}
            style={{
              background: isRecording ? 'rgba(239, 68, 68, 0.25)' : 'rgba(255, 255, 255, 0.08)',
              border: isRecording ? '1px solid #ef4444' : '1px solid rgba(255, 255, 255, 0.15)',
              color: isRecording ? '#fca5a5' : '#cbd5e1',
              padding: '5px 10px',
              borderRadius: 6,
              fontSize: 11,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
            title="Record from microphone"
          >
            {isRecording ? <MicOff size={13} /> : <Mic size={13} />}
            <span>{isRecording ? 'Stop' : 'Mic'}</span>
          </button>

          {/* Toggle Syllable Analysis Panel */}
          <button
            onClick={() => setShowDrawer(!showDrawer)}
            style={{
              background: showDrawer ? 'rgba(0, 242, 254, 0.25)' : 'rgba(255, 255, 255, 0.08)',
              border: showDrawer ? '1px solid #00f2fe' : '1px solid rgba(255, 255, 255, 0.15)',
              color: showDrawer ? '#00f2fe' : '#cbd5e1',
              padding: '5px 12px',
              borderRadius: 6,
              fontSize: 11,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <PanelRightOpen size={13} />
            <span>Segment panel</span>
          </button>
        </div>
      </header>

      {/* Fullscreen 3D Viewport: 100% width and height in pure black */}
      <main style={{ flex: 1, width: '100%', height: '100%', position: 'relative' }}>
        {analysis && <UnifiedAudioViewport analysis={analysis} currentTime={currentTime} isPlaying={isPlaying} liveBuild={liveBuild}
          onSeek={time=>{handleSeek(time);setSelectedSyllableId(analysis.syllables.find(s=>time>=s.startTime&&time<=s.endTime)?.id??null);}}
          onPlayPause={handlePlayPause} onToggleLive={()=>setLiveBuild(v=>!v)} onViewModeChange={setViewMode}
          selectedSyllableId={selectedSyllableId} speciesName={speciesName} scientificName={scientificName} photoUrl={photoUrl} photoCaption={isCustom && identifiedSpecies ? (identifiedSpecies.abstained ? 'Candidate for review · illustrative photograph' : 'Leading candidate · illustrative photograph') : undefined} sourceSelector={renderBirdSelector('Viewer bird')} onOpenReport={()=>{setShowDrawer(true);setActiveTab('ai');}}
          specFloorDb={specFloorDb} specAttenuateBg={specAttenuateBg} />}
      </main>

      {/* Floating Collapsible Drawer for Syllables & Grammar */}
      {showDrawer && analysis && (
        <aside
          style={{
            position: 'absolute',
            top: 60,
            right: 20,
            bottom: 85,
            width: 450,
            maxWidth: 'calc(100vw - 32px)',
            background: 'rgba(5, 8, 14, 0.94)',
            backdropFilter: 'blur(16px)',
            border: '1px solid rgba(255, 255, 255, 0.15)',
            borderRadius: 12,
            boxShadow: '0 16px 40px rgba(0,0,0,0.85)',
            display: 'flex',
            flexDirection: 'column',
            zIndex: 30,
            overflow: 'hidden',
          }}
        >
          {/* Drawer Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 18px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <div style={{ display: 'flex', gap: 16 }}>
              <button
                onClick={() => setActiveTab('syllables')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: activeTab === 'syllables' ? '#00f2fe' : '#94a3b8',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                  borderBottom: activeTab === 'syllables' ? '2px solid #00f2fe' : 'none',
                  paddingBottom: 6,
                }}
              >
                Segments
              </button>
              <button
                onClick={() => setActiveTab('grammar')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: activeTab === 'grammar' ? '#00ff88' : '#94a3b8',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                  borderBottom: activeTab === 'grammar' ? '2px solid #00ff88' : 'none',
                  paddingBottom: 6,
                }}
              >
                Transitions
              </button>
              <button
                onClick={() => setActiveTab('ai')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: activeTab === 'ai' ? '#c084fc' : '#94a3b8',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                  borderBottom: activeTab === 'ai' ? '2px solid #c084fc' : 'none',
                  paddingBottom: 6,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Sparkles size={14} color={activeTab === 'ai' ? '#c084fc' : '#94a3b8'} />
                <span>Acoustic report</span>
              </button>
            </div>
            <button
              onClick={() => setShowDrawer(false)}
              style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Drawer Body */}
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {activeTab === 'syllables' && (
              <SyllableInspector
                bandHz={analysis.bandHz}
                syllables={analysis.syllables}
                selectedSyllableId={selectedSyllableId}
                onSelectSyllable={setSelectedSyllableId}
                onPlaySyllable={handlePlaySyllable}
              />
            )}
            {activeTab === 'grammar' && <GrammarGraph grammar={analysis.grammar} />}
            {activeTab === 'ai' && (
              <AcousticReportPanel
                speciesName={speciesName}
                scientificName={scientificName}
                analysis={analysis}
                topCandidates={topCandidates}
                identificationError={identificationError}
                activeProvenance={activeProvenance}
                inferenceMeta={inferenceMeta}
                hasRealBuffer={Boolean(currentBuffer)}
                onPlayInterval={(start,end)=>startPlayback(start,currentBuffer,end)}
                onIdentifyCurrentAudio={handleIdentifyCurrentAudio}
                isIdentifying={isIdentifying}
              />
            )}
          </div>
        </aside>
      )}

      {analysis && <EvidencePanel analysis={analysis} currentTime={currentTime} selectedSyllableId={selectedSyllableId}
        onSeek={handleSeek} onSelect={setSelectedSyllableId} minFrequency={minFrequency} onBandChange={setMinFrequency}
        specFloorDb={specFloorDb} onSpecFloorDbChange={setSpecFloorDb}
        specAttenuateBg={specAttenuateBg} onSpecAttenuateBgChange={setSpecAttenuateBg}
        provenance={activeProvenance} inference={inferenceMeta} />}
      {/* Sleek Floating Bottom Audio Controller */}
      {analysis && (
        <div style={{ position: 'relative', zIndex: 20 }}>
          <AudioControls
            isPlaying={isPlaying}
            currentTime={currentTime}
            duration={analysis.duration}
            playbackRate={playbackRate}
            syllables={analysis.syllables}
            selectedSyllableId={selectedSyllableId}
            onPlayPause={handlePlayPause}
            onSeek={handleSeek}
            onSpeedChange={handleSpeedChange}
            onSelectSyllable={setSelectedSyllableId}
          />
        </div>
      )}
    </div>
  );
};
