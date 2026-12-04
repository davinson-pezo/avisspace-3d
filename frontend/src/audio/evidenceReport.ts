import type { AnalysisResult } from './analyzer';
import type { BirdNetCandidate } from '../types';

export interface ReportInput {
  analysis: AnalysisResult;
  speciesName: string;
  scientificName: string;
  provenance: {type:string;badge:string;detail:string};
  parentSampleId?: string|null;
  candidates: BirdNetCandidate[];
  inference: {sampleId?:string;model?:string;sampleRate?:number;analyzedRangeSec?:number[];signalQuality?:Record<string,number>;status?:string;statusMessage?:string;windowSizeSec?:number;hopSec?:number}|null;
}
export function hasMatchingInference(input: ReportInput): boolean {
  return input.inference?.sampleId===input.analysis.sampleId && input.candidates.length>0;
}
const value=(n:number|undefined,d=2)=>Number.isFinite(n)?Number(n).toFixed(d):'Not available';

/** A pure report of measured facts. No generated claims, remote calls or inferred vocal function. */
export function buildEvidenceReport(input: ReportInput): string {
  const {analysis:a,provenance:p}=input;
  const matched=hasMatchingInference(input),top=matched?input.candidates[0]:undefined;
  const vocal=a.points.filter(p=>!p.isSilence);
  const peak=vocal.reduce((acc,p)=>({min:Math.min(acc.min,p.frequency),max:Math.max(acc.max,p.frequency)}),{min:Infinity,max:-Infinity});
  const lines=[
    '# Reproducible acoustic report — no LLM',
    '',
    '## Conclusion for this recording',
    ...(top ? [
      top.status === 'identified'
        ? `Leading candidate: ${top.commonName} (${top.scientificName}). BirdNET favors this species; identification is automated.`
        : top.status === 'ambiguous_candidates'
          ? `Identification for review: ${top.commonName} (${top.scientificName}) leads the results, but other candidates have comparable temporal support. This may reflect multiple birds or acoustic confusion.`
          : `Inconclusive identification. ${top.statusMessage}`,
      `Temporal support for the leading candidate: ${top.activeWindows}/${top.totalWindows} windows meet the ${top.activityThreshold??15}/100 threshold; mean ${value(top.meanWindowScore,1)}/100 and maximum ${value(top.rawScore,1)}/100. Windows overlap and these figures do not express certainty.`,
      `Priority listening interval: ${value(top.bestWindowSec[0])}–${value(top.bestWindowSec[1])} s.`,
      ...input.candidates.slice(1).filter(c=>c.rawScore>=25).map(c=>
        `Secondary detection for review: ${c.commonName} (${c.scientificName}), best interval ${value(c.bestWindowSec[0])}–${value(c.bestWindowSec[1])} s; mean ${value(c.meanWindowScore,1)}/100 and ${c.activeWindows}/${c.totalWindows} active windows. An isolated maximum neither establishes presence nor invalidates the leading candidate by itself.`),
    ] : ['No inference is linked to the current audio; this report cannot propose a species.']),
    'Vocalization type: not determined by this system. Species identification does not classify song, calls or behavioral function. The file name does not confirm a subspecies either.',
    '',
    '## Sample and provenance',
    `Mono WAV SHA-256: ${a.sampleId}`,
    `Viewer label: ${input.speciesName} (${input.scientificName}). This is not an independent annotation of the recording.`,
    `Provenance: ${p.badge}. ${p.detail}`,
    ...(input.parentSampleId?[`Derived from: ${input.parentSampleId}`]:[]),
    `Duration: ${value(a.duration)} s. Sample rate: ${a.sampleRate} Hz. Original channels: ${a.channels}.`,
    '',
    '## Audio measurements',
    `STFT Hann: 1024 samples; hop: 320 samples. Band: ${a.bandHz[0]}–${a.bandHz[1]} Hz.`,
    `Heuristic segments: ${a.syllables.length}. Rate: ${value(a.duration>0?a.syllables.length/a.duration:0)} segments/s. These are not validated syllables.`,
    vocal.length?`Spectral peak in visible windows: ${value(peak.min,0)}–${value(peak.max,0)} Hz.`:'No windows exceed the viewer energy criterion.',
    `Observed transitions: ${a.grammar.transitionsCount}. Conditional entropy: ${value(a.grammar.entropyRate,3)} bits/transition.`,
    `Stereotypy: ${a.grammar.stereotypyEstimable?value(a.grammar.stereotypyIndex,3):'Not estimable: insufficient repeated transitions.'}`,
    'Groups describe similarities found by the analyzer; they do not identify biological syllable types. Entropy summarizes their transitions, not language complexity or the meaning of birdsong.',
    `Cluster sequence: ${a.grammar.sequence.join(' → ')||'No segments'}.`,
    '',
    '## BirdNET audio evidence',
  ];
  if(top){
    const range=input.inference?.analyzedRangeSec;
    lines.push(`Model: ${input.inference?.model||'Not recorded'}. Model input sample rate: ${input.inference?.sampleRate ? input.inference.sampleRate + ' Hz' : 'Not recorded'}.`,
      `Analyzed interval: ${range?`${value(range[0])}–${value(range[1])} s`:'Not recorded'}. Window duration: ${input.inference?.windowSizeSec ? value(input.inference.windowSizeSec,1) + ' s' : 'Not recorded'}. Nominal hop: ${input.inference?.hopSec ? value(input.inference.hopSec,1) + ' s' : 'Not recorded'}.`,
      `Status: ${top.status}. ${top.statusMessage}`,`Abstention: ${top.abstained?'yes':'no'}. The leading result is an acoustic candidate, not biological confirmation.`,
      'Scores are out of 100; they are not calibrated probabilities.');
    input.candidates.forEach((c,i)=>lines.push(`${i+1}. ${c.commonName} (${c.scientificName}): maximum ${value(c.rawScore,1)}/100; mean ${value(c.meanWindowScore,1)}/100; ${c.activeWindows}/${c.totalWindows} windows ≥${c.activityThreshold??15}/100; best interval ${value(c.bestWindowSec[0])}–${value(c.bestWindowSec[1])} s.`));
    const q=input.inference?.signalQuality;
    if(q)lines.push(`Global signal quality: RMS ${value(q.rms,5)}, peak ${value(q.peak,5)}, spectral flatness ${value(q.spectralFlatness,4)}, spectral crest ${value(q.spectralCrest,2)}. These are indicators, not an SNR estimate.`);
    if(top.windowScores?.some(w=>w.padded))lines.push('BirdNET received zero-padding for a short clip. Playback covers only the actual recording duration.');
  }else lines.push('No BirdNET results are linked to this sample. The report retains local measurements without inventing a species.');
  lines.push('', '## Scope and interpretation',
    'BirdNET processes the audio waveform. This report organizes its results and analyzer measurements; it is neither a listening language model nor a translation of birdsong.',
    'These measurements alone cannot determine alarm, contact, courtship, territoriality, sex or emotional state. Behavioral observations and field context are needed.',
    'Abstention compares maxima, means and window counts across candidates; this heuristic rule awaits validation and is not an error probability.',
    'Segmentation, clusters, abstention thresholds and window counts have not been independently validated here. Windows overlap and are not independent observations.',
    ...(p.type==='syllable_montage'||p.type==='procedural_synthesis'?['This sample is derived or synthetic: do not attribute its sequence to a natural vocalization or use it for taxonomic validation.']:[]),
    '', '## Recommended checks',
    top?'Listen to the best window and assess alternative candidates; inspect the spectrogram and record a human annotation.':'Start the BirdNET service and analyze the current sample if identification is required.',
    'Compare predictions with independently annotated recordings before interpreting system performance.',
    '', '## Method references, not validation of this recording',
    '- BirdNET+ V3.0.1 model release. https://doi.org/10.5281/zenodo.24362980',
    '- Kahl et al. (2021), BirdNET. https://doi.org/10.1016/j.ecoinf.2021.101236',
    '- Guo et al. (2017), On Calibration of Modern Neural Networks. https://proceedings.mlr.press/v70/guo17a.html');
  return lines.join('\n');
}
