import React, { useEffect, useRef } from 'react';
import { AnalysisResult } from '../audio/analyzer';
import { renderSpectrogramToCanvas, SpectrogramFloorDb } from '../audio/spectrogramRender';

export function EvidencePanel({
  analysis,
  currentTime,
  selectedSyllableId,
  onSeek,
  onSelect,
  minFrequency,
  onBandChange,
  specFloorDb,
  onSpecFloorDbChange,
  specAttenuateBg,
  onSpecAttenuateBgChange,
  provenance,
  inference,
}: {
  analysis: AnalysisResult;
  currentTime: number;
  selectedSyllableId: number | null;
  onSeek: (time: number) => void;
  onSelect: (id: number | null) => void;
  minFrequency: number;
  onBandChange: (hz: number) => void;
  specFloorDb: SpectrogramFloorDb;
  onSpecFloorDbChange: (db: SpectrogramFloorDb) => void;
  specAttenuateBg: boolean;
  onSpecAttenuateBgChange: (enabled: boolean) => void;
  provenance: unknown;
  inference: unknown;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    renderSpectrogramToCanvas(c, analysis.spectrogram, {
      floorDb: specFloorDb,
      attenuateBackground: specAttenuateBg,
    });
  }, [analysis, specFloorDb, specAttenuateBg]);
  const selected=analysis.syllables.find(s=>s.id===selectedSyllableId);
  const download=(format:'json'|'csv')=>{
    const segments=analysis.syllables.map(({points,center3D,...s})=>s);
    const data=format==='json'? JSON.stringify({schemaVersion:2, sampleId:analysis.sampleId,
      hashDefinition:'SHA-256 of mono IEEE float32 WAV sent to BirdNET',duration:analysis.duration,
      sampleRate:analysis.sampleRate,originalChannels:analysis.channels,provenance,inference,
      analysisParameters:{fftSize:1024,hop:320,window:'Hann',bandHz:analysis.bandHz,segmenter:'energy-hysteresis-v1',clustering:'heuristic-v1'},
      viewMode:analysis.viewMode,manifold:analysis.manifold ? {...analysis.manifold, frames:analysis.points.map(p=>({index:p.index,time:p.time,rms:p.loudness,frequency:p.frequency,centroid:p.centroid,spread:p.spread,isSilence:p.isSilence,syllableId:p.syllableId}))} : undefined,
      grammar:analysis.grammar,pcaVariance:analysis.pcaVariance,segments,
      limitations:['Scores are not calibrated probabilities','Clusters are not validated syllable types','No functional meaning inferred'],
      exportedAt:new Date().toISOString()},null,2):
      'sample_id,segment_id,type,start_s,end_s,peak_mean_hz,entropy\n'+segments.map(s=>[analysis.sampleId,s.id,s.typeCode,s.startTime,s.endTime,s.avgFrequency,s.avgEntropy].join(',')).join('\n');
    const url=URL.createObjectURL(new Blob([data],{type:format==='json'?'application/json':'text/csv'}));
    const a=document.createElement('a');a.href=url;a.download=`avis-${analysis.sampleId.slice(0,12)}.${format}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  return <section className="avis-evidence" style={{background:'#0c1420',padding:'8px 24px',borderTop:'1px solid #334155',fontSize:11,color:'#cbd5e1'}} aria-label="Acoustic evidence">
    <style>{`.avis-evidence button,.avis-evidence select {background:#172332;color:#e2e8f0;border:1px solid #475569;border-radius:4px;padding:3px 7px;cursor:pointer}.avis-evidence input{accent-color:#22d3ee}`}</style>
    <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap',marginBottom:6,alignItems:'center'}}>
      <span>
        Spectrogram · Hann 1024 / hop 320 · {specFloorDb} to 0 dB{specAttenuateBg ? ' · median background attenuation (display only)' : ' relative to maximum'} · maximum pooling for display
      </span>
      <span style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
        <label title="Spectrogram display dynamic range (does not change audio or BirdNET)">
          Floor{' '}
          <select aria-label="Spectrogram display floor in dB" value={specFloorDb} onChange={e=>onSpecFloorDbChange(Number(e.target.value) as SpectrogramFloorDb)}>
            <option value={-80}>−80 dB (Raw)</option>
            <option value={-60}>−60 dB (Field)</option>
            <option value={-45}>−45 dB (High contrast)</option>
          </select>
        </label>
        <label style={{display:'inline-flex',alignItems:'center',gap:4,cursor:'pointer'}} title="Attenuate stationary background using the temporal median in each band. Display only; does not change measurements or BirdNET.">
          <input type="checkbox" checked={specAttenuateBg} onChange={e=>onSpecAttenuateBgChange(e.target.checked)} />
          <span>Background attenuation (display)</span>
        </label>
        <label>Analysis band from <select aria-label="Minimum analysis frequency" value={minFrequency} onChange={e=>onBandChange(Number(e.target.value))}><option value={200}>200 Hz</option><option value={800}>800 Hz</option></select></label> · <button onClick={()=>download('json')}>Export JSON</button> <button onClick={()=>download('csv')}>CSV</button>
      </span>
    </div>
    <div style={{display:'flex',gap:8}}>
      <div style={{display:'flex',flexDirection:'column',justifyContent:'space-between',width:48}}><span>{(analysis.spectrogram.maxFreq/1000).toFixed(1)} kHz</span><span>0 Hz</span></div>
      <div style={{position:'relative',height:100,flex:1,cursor:'crosshair'}} onClick={e=>{
        const r=e.currentTarget.getBoundingClientRect();const t=Math.max(0,Math.min(analysis.duration,(e.clientX-r.left)/r.width*analysis.duration));
        onSeek(t);onSelect(analysis.syllables.find(s=>t>=s.startTime&&t<=s.endTime)?.id??null);
      }}>
        <canvas ref={canvas} style={{width:'100%',height:'100%'}} aria-label="Time–frequency spectrogram; use the time slider for keyboard navigation"/>
        {selected&&<div style={{position:'absolute',top:0,bottom:0,left:`${100*selected.startTime/analysis.duration}%`,width:`${100*selected.duration/analysis.duration}%`,border:'1px solid #fff',pointerEvents:'none'}}/>}
        <div style={{position:'absolute',top:0,bottom:0,left:`${100*currentTime/analysis.duration}%`,borderLeft:'2px solid #67e8f9',pointerEvents:'none'}}/>
      </div>
    </div>
    <input aria-label="Spectrogram time" type="range" min={0} max={analysis.duration} step={0.01} value={Math.min(currentTime,analysis.duration)} onChange={e=>onSeek(Number(e.target.value))} style={{width:'100%'}}/>
    <div style={{display:'flex',justifyContent:'space-between'}}><span>{currentTime.toFixed(2)} / {analysis.duration.toFixed(2)} s · SHA-256 {analysis.sampleId.slice(0,12)}</span><span>{selected?`Segment ${selected.typeCode}: ${selected.startTime.toFixed(2)}–${selected.endTime.toFixed(2)} s · mean peak ${selected.avgFrequency} Hz`:'Select a spectrogram segment to isolate it in 3D.'}</span></div>
  </section>;
}
