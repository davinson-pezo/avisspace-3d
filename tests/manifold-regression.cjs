const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ts=require('../frontend/node_modules/typescript');
const code=ts.transpileModule(fs.readFileSync(__dirname+'/../frontend/src/audio/analyzer.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const scope={exports:{},crypto:crypto.webcrypto,Float32Array,Uint8Array,DataView,ArrayBuffer,Math,console};vm.runInNewContext(code,scope);
const {bioacousticAnalyzer:a,projectManifold}=scope.exports;
const params={version:'test',coefficients:40};
// Dense, correlated, deterministic 40-dimensional matrix (not diagonal).
const rows=Array.from({length:120},(_,i)=>Array.from({length:40},(_,j)=>Math.sin(i*.17+j*.23)*(j+1)+Math.cos(i*.11-j*.37)*3+Math.sin(i*j*.053)));
const active=rows.map((_,i)=>i%5!==0);
const p=projectManifold(rows,active,params);
assert.ok(p.converged);assert.equal(p.fitFrames,96);
assert.ok(p.explainedVariance.every(x=>x>=0));assert.ok(p.explainedVariance.reduce((a,b)=>a+b,0)<=100.000001);
for(let i=0;i<3;i++)for(let j=0;j<3;j++)assert.ok(Math.abs(p.components[i].reduce((s,x,k)=>s+x*p.components[j][k],0)-Number(i===j))<1e-10,'orthonormal components');
assert.deepEqual(p,projectManifold(rows,active,params),'deterministic fit and projection');
const constant=projectManifold([Array(40).fill(2),Array(40).fill(2)],[true,true],params);
assert.ok(constant.scores.flat().every(x=>x===0));assert.equal(constant.explainedVariance.reduce((a,b)=>a+b,0),0);
const empty=projectManifold(rows,rows.map(()=>false),params);assert.equal(empty.fitFrames,0);assert.ok(empty.scores.flat().every(x=>x===0));
const buffer=(samples,sr=48000)=>({sampleRate:sr,length:samples.length,duration:samples.length/sr,numberOfChannels:1,getChannelData:()=>samples});
(async()=>{
 for(const sr of [8000,44100,48000,96000]){
  const samples=Float32Array.from({length:sr},(_,i)=>{const t=i/sr;return t>.15&&t<.85?.2*Math.sin(2*Math.PI*(1100*t+900*t*t)):0;});
  const b=buffer(samples,sr);await a.prepareSample(b);const baseline=a.analyze(b,'time-frequency');const m=a.analyze(b,'acoustic-manifold');
  for(const mode of ['time-frequency','pca-sculpture','artistic-ribbon','phase-space','spiral-timeline','attractor']) {
   const other=a.analyze(b,mode);assert.equal(other.viewMode,mode);assert.ok(other.mfcc.every(row=>row.length===16&&row.every(Number.isFinite)));
   assert.ok(other.points.every(p=>[p.x,p.y,p.z].every(Number.isFinite)));assert.equal(other.manifold,undefined);
   assert.equal(Boolean(other.pcaVariance),mode==='pca-sculpture');
  }
  assert.equal(m.mfcc,m.manifold.mfcc,'reuse the 40D descriptors in the shared inspector');
  assert.equal(m.sampleId,baseline.sampleId);assert.deepEqual(m.grammar,baseline.grammar,'projection must not alter segmentation or grammar');
  assert.deepEqual(m.spectrogram,baseline.spectrogram);assert.equal(m.manifold.parameters.coefficients,40);assert.equal(m.manifold.parameters.melFilters,64);
  assert.ok(m.manifold.mfcc.every(row=>row.length===40&&row.every(Number.isFinite)));
  assert.ok(m.points.every(pt=>[pt.x,pt.y,pt.z,pt.spread].every(Number.isFinite)));
  assert.ok(m.manifold.converged);assert.ok(m.manifold.fitFrames>0);
  for(let i=0;i<m.points.length;i++){const pt=m.points[i],v=m.manifold.scores[i],scale=m.manifold.displayScale;assert.equal(pt.x,v[0]*scale);assert.equal(pt.y,v[1]*scale);assert.equal(pt.z,v[2]*scale);}
  const repeat=a.analyze(b,'acoustic-manifold');assert.deepEqual(m.manifold,repeat.manifold);
 }
 for(const n of [1,1024,48000]){const b=buffer(new Float32Array(n));await a.prepareSample(b);const r=a.analyze(b,'acoustic-manifold');assert.equal(r.manifold.fitFrames,0);assert.ok(r.points.every(p=>p.x===0&&p.y===0&&p.z===0));}
 fs.writeFileSync('/tmp/avis-manifold-reference.json',JSON.stringify({rows,active,result:p}));
 console.log('PASS: deterministic PCA, orthogonality, zero rank, empty fit, 40 MFCC, four sample rates, unchanged segmentation/spectrum, uniform geometry, silent/short audio');
})().catch(e=>{console.error(e);process.exit(1)});
