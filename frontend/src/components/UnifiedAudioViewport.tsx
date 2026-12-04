import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { AnalysisResult, frequencyColorRgb, frequencyColorGradient, FREQUENCY_COLOR_TICKS } from '../audio/analyzer';
import { renderSpectrogramToCanvas, SpectrogramFloorDb } from '../audio/spectrogramRender';
import { pointContrast } from '../audio/pointContrast';
import './UnifiedAudioViewport.css';
import { ViewMode } from '../types';
import { VIEW_MODES } from './viewModes';

const vertexShader = `
attribute vec3 tint; attribute float born; attribute float earliest; attribute float strength; attribute float contrast;
varying vec3 vTint; varying float vAlpha;
uniform float clockTime; uniform float trail; uniform float progressive; uniform float pixelRatio; uniform float pointSize; uniform float backgroundDimming;
void main(){
 float age=clockTime-born;
 float visible=progressive<0.5?1.0:step(born,clockTime)*step(clockTime-trail,earliest);
 float fade=progressive<0.5?1.0:0.10+0.90*clamp(1.0-age/max(trail,0.001),0.0,1.0);
 vTint=tint;vAlpha=visible*fade*(1.0-backgroundDimming*(1.0-contrast));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
 gl_PointSize=(pointSize+strength*3.0)*pixelRatio;
}`;
const pointFragment = `varying vec3 vTint;varying float vAlpha;
void main(){vec2 p=abs(gl_PointCoord-0.5);float r=max(p.x,p.y);
 float ring=step(0.31,r);float core=1.0-step(0.10,r);
 if(vAlpha<0.001 || (ring+core)<0.5) discard;
 gl_FragColor=vec4(vTint,vAlpha*0.9);
 #include <colorspace_fragment>
}`;
const lineFragment = `varying vec3 vTint;varying float vAlpha;uniform float opacity;
void main(){if(vAlpha<0.001) discard;gl_FragColor=vec4(vTint,vAlpha*opacity);
 #include <colorspace_fragment>
}`;

export function UnifiedAudioViewport({analysis,currentTime,isPlaying,liveBuild,onSeek,onPlayPause,onToggleLive,selectedSyllableId,speciesName,scientificName,photoUrl,photoCaption,onViewModeChange,sourceSelector,onOpenReport,specFloorDb=-60,specAttenuateBg=false}: {
  analysis:AnalysisResult;currentTime:number;isPlaying:boolean;liveBuild:boolean;onSeek:(t:number)=>void;
  onPlayPause:()=>void;onToggleLive:()=>void;selectedSyllableId:number|null;speciesName:string;scientificName:string;photoUrl?:string;photoCaption?:string;sourceSelector:React.ReactNode;onOpenReport:()=>void;onViewModeChange:(mode:ViewMode)=>void;specFloorDb?:SpectrogramFloorDb;specAttenuateBg?:boolean;
}) {
  const host=useRef<HTMLDivElement>(null),overlay=useRef<HTMLCanvasElement>(null);
  const [rotate,setRotate]=useState(true),[trajectory,setTrajectory]=useState(true),[neighbors,setNeighbors]=useState(false);
  const [trail,setTrail]=useState(6),[density,setDensity]=useState(2),[labels,setLabels]=useState(true),[isolate,setIsolate]=useState(false);
  const [backgroundDimming,setBackgroundDimming]=useState(0);
  const [expanded,setExpanded]=useState(true);
  const spectrum=useRef<HTMLCanvasElement>(null);
  const [error,setError]=useState('');
  const [failedPhoto,setFailedPhoto]=useState<string|null>(null);
  const reset=useRef<()=>void>(()=>{});
  const state=useRef({currentTime,isPlaying,liveBuild,rotate,trajectory,neighbors,trail,labels,backgroundDimming,onSeek});
  state.current={currentTime,isPlaying,liveBuild,rotate,trajectory,neighbors,trail,labels,backgroundDimming,onSeek};
  const model=analysis.manifold;
  const descriptors=analysis.mfcc;
  const coefficientCount=descriptors[0]?.length??0;
  const mode=VIEW_MODES[analysis.viewMode];
  const variance=analysis.pcaVariance;
  const hasPhoto=Boolean(photoUrl && failedPhoto!==photoUrl);
  // Cap the visible subset without changing the PCA fit or exported frame data.
  const isolatedId=isolate?selectedSyllableId:null;
  const subset=useMemo(()=>{
    const eligible=analysis.points.filter(p=>!p.isSilence&&(isolatedId==null||p.syllableId===isolatedId));
    const stride=Math.max(density,Math.ceil(eligible.length/1800));
    return eligible.filter((_,i)=>i%stride===0);
  },[analysis,density,isolatedId]);
  const contrast=useMemo(()=>pointContrast(analysis),[analysis]);
  const graph=useMemo(()=>{
    // Bounded exact search in descriptor space among at most 600 uniformly sampled visible frames.
    const candidates=subset.filter((_,i)=>i%Math.max(1,Math.ceil(subset.length/600))===0);
    const pairs:Array<[number,number]>=[];const seen=new Set<string>();
    candidates.forEach((p,i)=>{
      const best:Array<{j:number;d:number}>=[];
      candidates.forEach((q,j)=>{
        if(i===j||Math.abs(p.time-q.time)<0.05)return;
        let d=0;for(let c=0;c<coefficientCount;c++)d+=(descriptors[p.index][c]-descriptors[q.index][c])**2;
        best.push({j,d});
      });
      best.sort((a,b)=>a.d-b.d||a.j-b.j);
      best.slice(0,2).forEach(({j})=>{
        const a=p.index,b=candidates[j].index,key=`${Math.min(a,b)}:${Math.max(a,b)}`;
        if(!seen.has(key)){seen.add(key);pairs.push([a,b]);}
      });
    });
    return pairs;
  },[subset,descriptors,coefficientCount]);
  let frameIndex=0;
  // Binary search in the complete analysis, independent of display density.
  let lo=0,hi=analysis.points.length-1;
  while(lo<=hi){const mid=(lo+hi)>>1;if(analysis.points[mid].time<=currentTime){frameIndex=mid;lo=mid+1;}else hi=mid-1;}
  const frame=analysis.points[frameIndex];
  const coeffs=descriptors[frameIndex]||[];
  const mfccRange=useMemo(()=>{
    const ranges=Array(coefficientCount).fill(1);
    for(const row of descriptors) for(let j=0;j<coefficientCount;j++) ranges[j]=Math.max(ranges[j],Math.abs(row[j]));
    return ranges;
  },[descriptors,coefficientCount]);
  useEffect(()=>{
    const canvas=spectrum.current;if(!canvas)return;
    renderSpectrogramToCanvas(canvas,analysis.spectrogram,{floorDb:specFloorDb,attenuateBackground:specAttenuateBg});
  },[analysis,expanded,specFloorDb,specAttenuateBg]);
  useEffect(()=>{const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setExpanded(false);};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape);},[]);
  const totalVariance=variance?.reduce((a,b)=>a+b,0)??0;

  useEffect(()=>{
    const container=host.current,canvas=overlay.current;if(!container||!canvas)return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});setError('');}
    catch{setError('Could not initialize WebGL. The spectrogram and exports remain available.');return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.setClearColor(0x03070b);container.prepend(renderer.domElement);
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,0.1,1000);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enableDamping=true;controls.dampingFactor=0.07;controls.autoRotateSpeed=0.6;
    controls.minDistance=10;controls.maxDistance=200;
    // Fit each geometry without modifying data coordinates or stretching axes.
    const bounds=new THREE.Box3();
    analysis.points.forEach(p=>{if(!p.isSilence && [p.x,p.y,p.z].every(Number.isFinite))bounds.expandByPoint(new THREE.Vector3(p.x,p.y,p.z));});
    const center=bounds.isEmpty()?new THREE.Vector3():bounds.getCenter(new THREE.Vector3());
    const radius=bounds.isEmpty()?22:Math.max(3,bounds.getSize(new THREE.Vector3()).length()/2);
    const fit=()=>{
      const distance=(radius*1.25)/Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/Math.min(1,camera.aspect);
      camera.position.copy(center).add(new THREE.Vector3(distance*0.28,distance*0.15,distance));
      camera.far=Math.max(1000,distance*10);camera.updateProjectionMatrix();
      controls.maxDistance=Math.max(200,distance*4);
      controls.target.copy(center);controls.update();
    };reset.current=fit;
    const uniforms={clockTime:{value:0},trail:{value:6},progressive:{value:1},pixelRatio:{value:renderer.getPixelRatio()},pointSize:{value:5},backgroundDimming:{value:0}};
    const materials:THREE.ShaderMaterial[]=[];
    const build=(pairs:Array<[number,number]>|null,color?:THREE.Color)=>{
      const positions:number[]=[],tints:number[]=[],born:number[]=[],earliest:number[]=[],strength:number[]=[],prominence:number[]=[];
      const push=(idx:number,last:number,first:number,weight:number)=>{
        const p=analysis.points[idx],c=color||new THREE.Color(...frequencyColorRgb(p.frequency,p.loudness));
        positions.push(p.x,p.y,p.z);tints.push(c.r,c.g,c.b);born.push(last);earliest.push(first);strength.push(p.loudness);prominence.push(weight);
      };
      if(pairs) pairs.forEach(([a,b])=>{const end=Math.max(analysis.points[a].time,analysis.points[b].time),start=Math.min(analysis.points[a].time,analysis.points[b].time);const weight=Math.min(contrast[a],contrast[b]);push(a,end,start,weight);push(b,end,start,weight);});
      else subset.forEach(p=>push(p.index,p.time,p.time,contrast[p.index]));
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      g.setAttribute('contrast',new THREE.Float32BufferAttribute(prominence,1));
      g.setAttribute('tint',new THREE.Float32BufferAttribute(tints,3));g.setAttribute('born',new THREE.Float32BufferAttribute(born,1));
      g.setAttribute('earliest',new THREE.Float32BufferAttribute(earliest,1));g.setAttribute('strength',new THREE.Float32BufferAttribute(strength,1));
      const m=new THREE.ShaderMaterial({uniforms:{...uniforms,opacity:{value:color?0.15:0.65}},vertexShader,fragmentShader:pairs?lineFragment:pointFragment,transparent:true,depthWrite:false});
      materials.push(m);const object=pairs?new THREE.LineSegments(g,m):new THREE.Points(g,m);scene.add(object);return object;
    };
    const temporal:Array<[number,number]>=[];
    for(let i=1;i<subset.length;i++){
      const a=subset[i-1],b=subset[i];
      // Do not bridge different syllables, unassigned frames, silence, or long display gaps.
      if(a.syllableId!=null&&a.syllableId===b.syllableId&&b.time-a.time<=0.08 &&
        !analysis.points.slice(a.index,b.index+1).some(p=>p.isSilence))temporal.push([a.index,b.index]);
    }
    const cloud=build(null),path=build(temporal),network=build(graph,new THREE.Color('#a9b5d1'));
    const resize=()=>{
      const w=container.clientWidth,h=container.clientHeight;if(!w||!h)return;
      renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();
      const dpr=renderer.getPixelRatio();canvas.width=w*dpr;canvas.height=h*dpr;
    };
    resize();fit();const observer=new ResizeObserver(resize);observer.observe(container);
    const projected=new THREE.Vector3();
    const visible=(p:typeof frame)=>!state.current.liveBuild||(p.time<=state.current.currentTime&&p.time>=state.current.currentTime-state.current.trail);
    let pointerStart=[0,0];
    const down=(e:PointerEvent)=>{pointerStart=[e.clientX,e.clientY];};
    const pick=(e:PointerEvent)=>{
      if(Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5)return;
      const rect=renderer.domElement.getBoundingClientRect();let best=12,selected:typeof frame|undefined;
      subset.forEach(p=>{if(!visible(p))return;projected.set(p.x,p.y,p.z).project(camera);if(Math.abs(projected.z)>1)return;
        const dist=Math.hypot((projected.x+1)*rect.width/2-(e.clientX-rect.left),(1-projected.y)*rect.height/2-(e.clientY-rect.top));
        if(dist<best){best=dist;selected=p;}
      });if(selected)state.current.onSeek(selected.time);
    };
    renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointerup',pick);
    let request=0,last=performance.now();
    const animate=(now:number)=>{
      const dt=Math.min(.1,(now-last)/1000);last=now;
      const s=state.current;uniforms.clockTime.value=s.currentTime;uniforms.trail.value=s.trail;uniforms.progressive.value=Number(s.liveBuild);uniforms.backgroundDimming.value=s.backgroundDimming;
      path.visible=s.trajectory;network.visible=s.neighbors;controls.autoRotate=s.rotate;controls.update(dt);renderer.render(scene,camera);
      const ctx=canvas.getContext('2d');
      if(ctx){const dpr=renderer.getPixelRatio(),w=container.clientWidth,h=container.clientHeight;
        ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
        if(s.labels){
          const candidates=subset.filter(visible);
          const nearest=candidates.reduce<typeof frame|undefined>((best,p)=>Math.abs(p.time-s.currentTime)<Math.abs((best?.time??Infinity)-s.currentTime)?p:best,undefined);
          const current=nearest&&Math.abs(nearest.time-s.currentTime)<0.05?nearest:undefined;
          const step=Math.max(1,Math.ceil(candidates.length/24));
          const labelCandidates=s.backgroundDimming===0?candidates:candidates.filter(p=>1-s.backgroundDimming*(1-contrast[p.index])>=0.35);
          const selected=[...(current?[current]:[]),...labelCandidates.filter((_,i)=>i%step===0)];
          const boxes:Array<[number,number]>=[];
          selected.forEach(p=>{
            projected.set(p.x,p.y,p.z).project(camera);if(Math.abs(projected.z)>1)return;
            const x=(projected.x+1)*w/2,y=(1-projected.y)*h/2;
            if(x<12||x>w-125||y<70||y>h-65||(x<180&&y>h-230)||boxes.some(([a,b])=>Math.abs(a-x)<115&&Math.abs(b-y)<48))return;
            boxes.push([x,y]);ctx.font='11px ui-monospace, monospace';ctx.fillStyle=p===current?'#ffffff':'#b8c5d6';
            ctx.strokeStyle=ctx.fillStyle;ctx.strokeRect(x-4,y-4,8,8);
            ctx.fillText(`RMS ${p.loudness.toFixed(3)}`,x+8,y-7);
            ctx.fillText(`${(p.frequency/1000).toFixed(2)} kHz`,x+8,y+7);
            ctx.fillText(`${p.time.toFixed(2)} s`,x+8,y+21);
          });
        }
      }
      request=requestAnimationFrame(animate);
    };request=requestAnimationFrame(animate);
    return()=>{cancelAnimationFrame(request);observer.disconnect();controls.dispose();renderer.domElement.removeEventListener('pointerdown',down);renderer.domElement.removeEventListener('pointerup',pick);
      [cloud,path,network].forEach(o=>o.geometry.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();};
  },[analysis,subset,graph,contrast]);

  return <section className={`acoustic-manifold ${expanded?'manifold-expanded':''}`} aria-label="3D acoustic viewer">
    <div className="manifold-heading">
      <div className="viewer-heading-selectors"><label className="viewer-mode-label">Bird {sourceSelector}</label><div><label className="viewer-mode-label">Geometry <select aria-label="Viewer geometry" value={analysis.viewMode} onChange={e=>onViewModeChange(e.target.value as ViewMode)}>{(Object.entries(VIEW_MODES) as [ViewMode,typeof mode][]).map(([id,item])=><option key={id} value={id}>{item.title}</option>)}</select></label><span>{mode.description}</span></div></div>
      {variance ? <div className="manifold-variance"><strong>{totalVariance.toFixed(1)}%</strong> variance retained <span>{variance.map((v,i)=>`PC${i+1} ${v.toFixed(1)}%`).join(' · ')}</span></div> : <div className="manifold-variance">{mode.metric?'Acoustic coordinates':'Expressive representation'}</div>}
    </div>
    <div className="manifold-toolbar" onPointerDown={e=>e.stopPropagation()}>
      <label><input type="checkbox" checked={rotate} onChange={e=>setRotate(e.target.checked)}/> Rotation</label>
      <label><input type="checkbox" checked={trajectory} onChange={e=>setTrajectory(e.target.checked)}/> Temporal trajectory</label>
      <label title={`Two nearest neighbors in ${coefficientCount} MFCCs, among at most 600 visible points. Does not imply syllable identity.`}><input type="checkbox" checked={neighbors} onChange={e=>setNeighbors(e.target.checked)}/> MFCC neighbors</label>
      <label><input type="checkbox" checked={labels} onChange={e=>setLabels(e.target.checked)}/> Values</label>
      <label>Trail <select aria-label="Trail duration" value={trail} onChange={e=>setTrail(Number(e.target.value))}><option value={2}>2 s</option><option value={6}>6 s</option><option value={15}>15 s</option><option value={Math.max(analysis.duration,60)}>All</option></select></label>
      <label>Density <select aria-label="Viewer density" value={density} onChange={e=>setDensity(Number(e.target.value))}><option value={1}>High</option><option value={2}>Medium</option><option value={5}>Low</option></select></label>
      <label title="Dims points and links near the typical level of their frequency band. Display only.">3D background <select aria-label="3D background attenuation" value={backgroundDimming} onChange={e=>setBackgroundDimming(Number(e.target.value))}><option value={0}>Original</option><option value={0.65}>Soft</option><option value={0.94}>Strong</option></select></label>
      <label><input type="checkbox" checked={isolate} disabled={selectedSyllableId==null} onChange={e=>setIsolate(e.target.checked)}/> Isolate selection</label>
      <button onClick={()=>reset.current()}>Fit view</button>
      <button onClick={()=>{setExpanded(false);onOpenReport();}}>Acoustic report</button>
      <button onClick={()=>setExpanded(!expanded)}>{expanded?'Reduce viewer':'Expand viewer'}</button>
    </div>
    <div className="manifold-body">
      <div className="manifold-scene" ref={host}>
        <canvas ref={overlay} className="manifold-labels" aria-hidden="true"/>
        <div className="manifold-frequency"><span>Color · spectral peak (kHz)</span><div style={{background:frequencyColorGradient('to right')}}/><span className="manifold-ticks">{FREQUENCY_COLOR_TICKS.map((hz,i)=><span key={hz}>{i===0?'≤':i===5?'≥':''}{(hz/1000).toFixed(1)}</span>)}</span></div>
        {error&&<p className="manifold-empty" role="alert">{error}</p>}
        {!subset.length&&<p className="manifold-empty">No windows have sufficient energy to display a structure.</p>}
        {liveBuild&&currentTime===0&&subset.length>0&&<p className="manifold-empty">Press Play to unfold the recording, or select Full view.</p>}
        <figure className="viewer-bird-card">
          {hasPhoto ? <img key={photoUrl} src={photoUrl} alt={`Photograph of ${speciesName}`} onError={()=>setFailedPhoto(photoUrl??null)}/> : <div className="viewer-photo-placeholder">No photograph available</div>}
          <figcaption>{speciesName}{photoCaption && <small style={{display:"block"}}>{photoCaption}</small>}</figcaption>
        </figure>
        <div className="manifold-caption"><strong>{scientificName||speciesName}</strong><span>Drag to rotate · Scroll to zoom · Click a point to seek</span></div>
      </div>
      <aside className="manifold-inspector" aria-label="Current-frame descriptors">
        <div className="manifold-time">{currentTime.toFixed(2)} <small>s</small></div>
        <dl><dt>Normalized RMS</dt><dd>{frame?.loudness.toFixed(3)}</dd><dt>Spectral peak</dt><dd>{frame?.frequency.toFixed(0)} Hz</dd><dt>Centroid</dt><dd>{frame?.centroid.toFixed(0)} Hz</dd><dt>Spectral spread</dt><dd>{frame?.spread?.toFixed(0)} Hz</dd></dl>
        <p>MFCC C0–C{Math.max(0,coefficientCount-1)} <span>per-coefficient scale, fixed within each clip</span></p>
        <div className="manifold-bars">{coeffs.map((v,i)=><div className="manifold-coefficient" key={i} title={`C${i}: ${v.toFixed(4)}`}><span>C{i}</span><div><i style={{left:`${v<0?50-50*Math.abs(v)/mfccRange[i]:50}%`,width:`${50*Math.abs(v)/mfccRange[i]}%`,background:v<0?'#b8a5e8':'#6dd9ce'}}/></div><span>{v.toFixed(1)}</span></div>)}</div>
      </aside>
    </div>
    {expanded&&<div className="manifold-player">
      <div className="manifold-mini-spectrum" onClick={e=>{const r=e.currentTarget.getBoundingClientRect();onSeek(Math.max(0,Math.min(analysis.duration,(e.clientX-r.left)/r.width*analysis.duration)));}}>
        <canvas ref={spectrum} aria-label="Synchronized spectrogram"/>
        <span style={{left:`${100*currentTime/Math.max(analysis.duration,.001)}%`}}/>
        <small>0–{(analysis.spectrogram.maxFreq/1000).toFixed(1)} kHz · {specFloorDb} to 0 dB{specAttenuateBg?' · background attenuated (display)':' relative'}</small>
      </div>
      <div><button onClick={onPlayPause}>{isPlaying?'Pause':'Play'}</button><button onClick={()=>onSeek(0)}>To start</button>
      <button onClick={onToggleLive}>{liveBuild?'Full view':'Progressive view'}</button>
      <input aria-label="Viewer time" type="range" min={0} max={analysis.duration} step={.01} value={Math.min(currentTime,analysis.duration)} onChange={e=>onSeek(Number(e.target.value))}/>
      <span>{currentTime.toFixed(2)} / {analysis.duration.toFixed(2)} s</span></div>
    </div>}
    <div className="manifold-method">{subset.length} visible points · {model?`${model.fitFrames} PCA fitting windows · `:''}{variance?'Uniform spatial scale · distances relative to this clip.':mode.metric?'Axes have different units; 3D distance is not a similarity metric.':'Distances in this expressive geometry do not measure acoustic similarity.'}
      {backgroundDimming>0&&<span> Point opacity shows contrast against the frequency-band background.</span>}
      {neighbors&&<span> Faint network: 2 neighbors in {coefficientCount} MFCCs among ≤600 visible points; does not represent relatedness or identity.</span>}
      {model && model.parameters.emptyFilters>0&&<span role="alert"> Warning: {model.parameters.emptyFilters} Mel filters without spectral resolution.</span>}
      {model && !model.converged&&<span role="alert"> PCA did not reach the numerical tolerance.</span>}
      {variance && totalVariance<70&&<span> The projection omits a substantial share of acoustic variation.</span>}
    </div>
  </section>;
}
