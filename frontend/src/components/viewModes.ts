import { ViewMode } from '../types';

export const VIEW_MODES: Record<ViewMode, {title:string;description:string;metric:boolean}> = {
  'acoustic-manifold': {title:'Acoustic manifold · 40 MFCCs',description:'40 MFCC → PCA · X: PC1 · Y: PC2 · Z: PC3',metric:true},
  'time-frequency': {title:'Time · Frequency · Amplitude',description:'X: time (s) · Y: spectral peak (Hz) · Z: normalized RMS',metric:true},
  'pca-sculpture': {title:'PCA projection · 16 MFCCs',description:'16 MFCC → PCA · X: PC1 · Y: PC2 · Z: PC3',metric:true},
  'artistic-ribbon': {title:'Time–frequency ribbon',description:'Expressive view · time, frequency and segment offsets',metric:false},
  'phase-space': {title:'Phase space',description:'Expressive view · frequency and spectral variation',metric:false},
  'spiral-timeline': {title:'Temporal spiral',description:'Expressive view · time along a helical path',metric:false},
  'attractor': {title:'Dynamic attractor',description:'Expressive view · audio-driven geometry',metric:false},
};
