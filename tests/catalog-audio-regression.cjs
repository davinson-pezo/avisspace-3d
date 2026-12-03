const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ts=require('../frontend/node_modules/typescript');
const source=fs.readFileSync(__dirname+'/../frontend/src/audio/catalogAudio.ts','utf8');
const catalog={};
for(const m of source.matchAll(/import audio_(\w+) from '\.\.\/\.\.\/\.\.\/audio\/calls\/([^']+)\?inline'/g)) {
 const bytes=fs.readFileSync(__dirname+'/../audio/calls/'+m[2]);catalog[m[1]]='data:audio/mpeg;base64,'+bytes.toString('base64');
}
assert.equal(Object.keys(catalog).length,17);
const html=fs.readFileSync(__dirname+'/../AvisSpace_3D.html','utf8');
for(const url of Object.values(catalog)) assert.ok(html.includes(url),'HTML must embed original MP3 bytes');
const code=ts.transpileModule(fs.readFileSync(__dirname+'/../frontend/src/audio/birdSynth.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
async function scenario() {
 const requests=[];let fail=false;
 const scope={exports:{},require:n=>n==='./catalogAudio'?{CATALOG_AUDIO:catalog}:{},fetch:async url=>{requests.push(url);assert.ok(url.startsWith('data:'),'Must not depend on file paths or HTTP service');if(fail)throw Error('decode unavailable');return {ok:true,arrayBuffer:async()=>Buffer.from(url.split(',')[1],'base64')};}};
 vm.runInNewContext(code,scope);const engine=scope.exports.birdAudioEngine;
 engine.getContext=()=>({decodeAudioData:async bytes=>bytes});
 engine.generateBirdSong=()=>{throw Error('Unexpected synthetic replacement')};
 const loaded=await engine.loadRealPresetAudio('blackcap');
 assert.deepEqual(loaded,fs.readFileSync(__dirname+'/../audio/calls/blackcap_real.mp3'));
 assert.equal(engine.getLastProvenance().type,'recorded_call');
 fail=true;await assert.rejects(engine.loadRealPresetAudio('robin'),/It has not been replaced/);
 await assert.rejects(engine.loadRealPresetAudio('missing'),/No catalogue recording/);
 return loaded;
}
(async()=>{await scenario();console.log('PASS: all 17 original MP3s embedded; server-independent loading; explicit failures, no synthetic substitution');})().catch(e=>{console.error(e);process.exit(1)});
