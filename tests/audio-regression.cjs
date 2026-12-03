const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const ts=require('../frontend/node_modules/typescript');
const code=ts.transpileModule(fs.readFileSync(__dirname+'/../frontend/src/audio/analyzer.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const scope={exports:{},crypto:crypto.webcrypto,Float32Array,Uint8Array,DataView,ArrayBuffer,Math,console};vm.runInNewContext(code,scope);
const a=scope.exports.bioacousticAnalyzer;
const buffer=(channels,sr=48000)=>({sampleRate:sr,length:channels[0].length,duration:channels[0].length/sr,numberOfChannels:channels.length,getChannelData:i=>channels[i]});
(async()=>{
 const long=buffer([new Float32Array(65*8000)],8000);const id=await a.prepareSample(long);const wav=a.encodeCanonicalWav(long);
 assert.equal((wav.byteLength-44)/4/8000,65);assert.equal(id,crypto.createHash('sha256').update(Buffer.from(wav)).digest('hex'));
 const tail=new Float32Array(65*8000);tail[tail.length-1]=.5;assert.notEqual(await a.prepareSample(buffer([tail],8000)),id);
 const left=Float32Array.from({length:4800},(_,i)=>.3*Math.sin(2*Math.PI*3000*i/48000));const right=Float32Array.from(left,x=>-x);
 assert.deepEqual(a.getMonoMix(buffer([left,right])),left);
 const frames=l=>[{mfcc:new Float32Array([1,0,0]),normLoudness:l,time:0},{mfcc:new Float32Array([-1,0,0]),normLoudness:l,time:1}];
 assert.deepEqual(a.computePcaProjection(frames(1),3),a.computePcaProjection(frames(0),3));
 for(const samples of [new Float32Array(1),new Float32Array(1024),left]) {
  const b=buffer([samples]);await a.prepareSample(b);const r=a.analyze(b,'time-frequency');
  assert.ok(r.points.length>0);assert.ok(r.points.every(p=>[p.x,p.y,p.z].every(Number.isFinite)));assert.equal(r.spectrogram.values.length,r.spectrogram.width*r.spectrogram.height);
 }
 const b=buffer([left]);await a.prepareSample(b);const r=a.analyze(b,'time-frequency');
 assert.ok(r.points.every((p,i)=>i===0||p.x>r.points[i-1].x),'time axis must be monotonic');
 assert.equal(a.computeGrammarFromSequence(['A','B','A','B']).stereotypyIndex,1);
 console.log('PASS: hash, full duration, phase cancellation, PCA invariance, short audio, spectrum, time axis, grammar');
})().catch(e=>{console.error(e);process.exit(1)});
