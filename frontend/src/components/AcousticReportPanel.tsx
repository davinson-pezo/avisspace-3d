import React, { useEffect, useMemo, useState } from 'react';
import { AnalysisResult } from '../audio/analyzer';
import { BirdNetCandidate } from '../types';
import { AudioProvenanceInfo } from '../audio/birdSynth';
import { buildEvidenceReport, hasMatchingInference } from '../audio/evidenceReport';
import './AcousticReportPanel.css';

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenRegex = /(https?:\/\/[^\s)]+|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (/^https?:\/\//.test(part)) {
      const cleanUrl = part.replace(/[.,;]+$/, '');
      const trailing = part.slice(cleanUrl.length);
      return (
        <React.Fragment key={idx}>
          <a href={cleanUrl} target="_blank" rel="noopener noreferrer">{cleanUrl}</a>
          {trailing}
        </React.Fragment>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderParagraphLine(line: string, key: number): React.ReactNode {
  const kvMatch = line.match(/^([A-ZÁÉÍÓÚÜÑ][^:.]{1,42}):\s+(.+)$/);
  if (kvMatch) {
    return (
      <p key={key} className="report-md-kv">
        <strong>{kvMatch[1]}:</strong> {renderInlineMarkdown(kvMatch[2])}
      </p>
    );
  }
  return <p key={key}>{renderInlineMarkdown(line)}</p>;
}

function RenderedMarkdownReport({ content }: { content: string }) {
  const lines = content.split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i].trim();
    if (!raw) {
      i += 1;
      continue;
    }
    if (raw.startsWith('### ')) {
      nodes.push(<h6 key={i} className="report-md-h3">{renderInlineMarkdown(raw.slice(4))}</h6>);
      i += 1;
    } else if (raw.startsWith('## ')) {
      nodes.push(<h5 key={i} className="report-md-h2">{renderInlineMarkdown(raw.slice(3))}</h5>);
      i += 1;
    } else if (raw.startsWith('# ')) {
      nodes.push(<h4 key={i} className="report-md-h1">{renderInlineMarkdown(raw.slice(2))}</h4>);
      i += 1;
    } else if (/^[-*]\s+/.test(raw)) {
      const items: React.ReactNode[] = [];
      const startKey = i;
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(<li key={i}>{renderInlineMarkdown(lines[i].trim().replace(/^[-*]\s+/, ''))}</li>);
        i += 1;
      }
      nodes.push(<ul key={startKey} className="report-md-ul">{items}</ul>);
    } else if (/^\d+\.\s+/.test(raw)) {
      const items: React.ReactNode[] = [];
      const startKey = i;
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(<li key={i}>{renderInlineMarkdown(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>);
        i += 1;
      }
      nodes.push(<ol key={startKey} className="report-md-ol">{items}</ol>);
    } else {
      nodes.push(renderParagraphLine(raw, i));
      i += 1;
    }
  }

  return <article className="report-markdown" aria-label="Acoustic report content">{nodes}</article>;
}

export function AcousticReportPanel({speciesName,scientificName,analysis,topCandidates,identificationError,activeProvenance,parentSampleId,inferenceMeta,hasRealBuffer,onIdentifyCurrentAudio,isIdentifying,onPlayInterval}: {
 speciesName:string;scientificName:string;analysis:AnalysisResult|null;topCandidates:BirdNetCandidate[];
 identificationError:string|null;activeProvenance:AudioProvenanceInfo;parentSampleId?:string|null;inferenceMeta:any;
 hasRealBuffer:boolean;onIdentifyCurrentAudio:()=>void;isIdentifying:boolean;onPlayInterval:(start:number,end:number)=>void;
}) {
 const [status,setStatus]=useState<{online:boolean;available:boolean;classes:number;error:string;model:string}>({online:false,available:false,classes:0,error:'',model:''});
 const [copied,setCopied]=useState(false),[copyError,setCopyError]=useState('');
 useEffect(()=>{
  let alive=true;let controller:AbortController|null=null;
  const check=async()=>{
   controller?.abort();controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),2500);
   try{const response=await fetch('http://127.0.0.1:8095/api/status',{signal:controller.signal});if(!response.ok)throw Error('Service unavailable');
    const data=await response.json();if(alive)setStatus({online:true,available:Boolean(data.birdnet?.available),classes:data.birdnet?.totalClasses??0,error:data.birdnet?.error??'',model:data.birdnet?.checkpointVersion??'BirdNET'});
   }catch{if(alive)setStatus({online:false,available:false,classes:0,error:'',model:''});}finally{clearTimeout(timeout);}
  };
  void check();const timer=setInterval(check,8000);return()=>{alive=false;controller?.abort();clearInterval(timer);};
 },[]);
 const input=useMemo(()=>analysis?{analysis,speciesName,scientificName,provenance:activeProvenance,parentSampleId,candidates:topCandidates,inference:inferenceMeta}:null,[analysis,speciesName,scientificName,activeProvenance,parentSampleId,topCandidates,inferenceMeta]);
 const report=useMemo(()=>input?buildEvidenceReport(input):'', [input]);
 const candidates=input&&hasMatchingInference(input)?topCandidates:[];
 useEffect(()=>{setCopied(false);setCopyError('');},[report]);
 const play=(start:number,end:number)=>{if(analysis)onPlayInterval(Math.max(0,start),Math.min(analysis.duration,end));};
 const download=()=>{const url=URL.createObjectURL(new Blob([report],{type:'text/markdown;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=`acoustic-report-${analysis?.sampleId.slice(0,12)}.md`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 return <section className="acoustic-report" aria-label="Acoustic report without an LLM">
  <h3>Acoustic report</h3><p>Reproducible measurements and audio evidence. No LLM, subscription or language-model API.</p>
  <div className="report-status"><strong>{status.available?`${status.model} · ${status.classes} classes`:status.online?'BirdNET unavailable':'BirdNET service offline'}</strong>
   {!status.available&&<p>{status.error||'Open Start_AvisSpace.command to start BirdNET. Measurement reports also work without the service.'}</p>}
   <button disabled={!hasRealBuffer||!status.available||isIdentifying} onClick={onIdentifyCurrentAudio}>{isIdentifying?'Analyzing audio…':'Analyze audio with BirdNET'}</button>
   {identificationError&&<p role="alert">{identificationError}</p>}
  </div>
  <h4>Classifier evidence over time</h4>
  <p>BirdNET processes the audio. Listen to its windows to assess each candidate. Scores are out of 100 and are not calibrated probabilities.</p>
  {!candidates.length&&<p>No inference is linked to this sample. File names and catalogue labels are not used to assign a species.</p>}
  {candidates.map((c,index)=><article className="report-candidate" key={c.scientificName}>
   <strong>{index+1}. {c.commonName}</strong><em>{c.scientificName}</em>
   <p>Maximum {c.rawScore.toFixed(1)}/100 · mean {c.meanWindowScore?.toFixed(1)??'—'}/100</p>
   {index===0&&<p>{c.abstained?'Abstention. ':''}{c.statusMessage}</p>}
   <button onClick={()=>play(...c.bestWindowSec)}>Play best window · {c.bestWindowSec.map(x=>x.toFixed(2)).join('–')} s</button>
   <p>{c.activeWindows}/{c.totalWindows} windows ≥{c.activityThreshold??15}/100; windows may overlap.</p>
   <details><summary>View window scores</summary><div className="report-windows">
    {c.windowScores?.length?c.windowScores.map((w,i)=><div key={i}><button aria-label={`Play ${c.commonName}, ${w.start} to ${w.end} seconds`} onClick={()=>play(w.start,w.end)}>{w.start.toFixed(2)}–{w.end.toFixed(2)} s</button><meter min={0} max={100} value={w.rawScore} aria-label={`Score ${w.rawScore} out of 100`}/><span>{w.rawScore.toFixed(1)}</span>{w.padded&&<small>Zero-padded</small>}</div>):<p>This result has no window-level detail. Analyze the audio again with the updated service.</p>}
   </div></details>
  </article>)}
  <div className="report-actions"><button disabled={!report} onClick={download}>Download report</button><button disabled={!report} onClick={async()=>{try{await navigator.clipboard.writeText(report);setCopied(true);}catch{setCopyError('Could not copy. You can download the report instead.');}}}>{copied?'Copied':'Copy report'}</button></div>
  {copyError&&<p role="alert">{copyError}</p>}
  {report ? <RenderedMarkdownReport content={report} /> : <p className="report-empty">Load a recording to generate the report.</p>}
 </section>;
}
