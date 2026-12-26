'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function extract(name){
 const start=source.indexOf('function '+name+'(');
 assert(start>=0,'missing '+name);
 const open=source.indexOf('{',start);let depth=0;
 for(let i=open;i<source.length;i++){
  if(source[i]==='{')depth++;
  if(source[i]==='}'&&--depth===0)return source.slice(start,i+1);
 }
 throw Error('Unterminated '+name);
}

const names=['hasCoachControls','activeCoachRole','coachAutoQB','manualQBLocked','choose','releaseSelected','extend','look','run','handoff','away','liveControls','runMenu','callRunBall'];
const factory=new Function('config',`
 let {mode,role,pendingRunMesh,phase='live'}=config;
 let camp={coachRole:role},scrimmageCoachRole=role,physicsPending=false,t=0,pick=0,extended=false,passStyle='rpo',ids=['X','Y'],calls=[];
 const runConcepts={'INSIDE ZONE':{}};
 const sentinel=()=>{throw Error('MANUAL_PATH')};
 const isCampaign=()=>['season','career','dynasty'].includes(mode);
 const isBlocker=()=>false,pocketClosed=sentinel,sync=sentinel,canProtect=sentinel,setPlayMenu=sentinel;
 const targets=show=>{calls.push(['targets',show]);if(show)sentinel()};
 const adjustButtons=a=>calls.push(['adjust',a.length]),actions=a=>calls.push(['actions',a.length]),label={};
 const $=()=>label;
 `+names.map(extract).join('\n')+`
 return {choose,releaseSelected,extend,look,run,handoff,away,liveControls,runMenu,callRunBall,calls,label,manualQBLocked};
`);
const commands=[['choose',0],['releaseSelected','bullet'],['extend',null],['look',1],['run'],['handoff'],['away']];
let cases=0;
for(const mode of ['coach','dynasty','daily','season','career','drive','unlimited']){
 for(const role of ['coach','qb','both']){
  for(const pendingRunMesh of [null,{at:.55,kind:'handoff'}]){
   const h=factory({mode,role,pendingRunMesh});
   const locked=(['coach','dynasty'].includes(mode)&&role==='coach')||pendingRunMesh!==null;
   assert.equal(h.manualQBLocked(),locked);cases++;
   for(const [name,...args] of commands){
    if(locked)assert.doesNotThrow(()=>h[name](...args),name);
    else assert.throws(()=>h[name](...args),/MANUAL_PATH/,name);
    cases++;
   }
   if(locked){
    h.liveControls();
    assert.deepEqual(h.calls,[['targets',false],['adjust',0],['actions',0]]);
    cases++;
   }
  }
 }
}
for(const mode of ['coach','dynasty','daily','season','career','drive','unlimited']){
 for(const role of ['coach','qb','both']){
  const h=factory({mode,role,pendingRunMesh:null,phase:'pre'});
  const allowed=(['coach','dynasty'].includes(mode)&&role!=='qb')||['season','career'].includes(mode);
  for(const [name,...args] of [['runMenu'],['callRunBall','INSIDE ZONE',1]]){
   if(allowed)assert.throws(()=>h[name](...args),/MANUAL_PATH/);
   else assert.doesNotThrow(()=>h[name](...args));
   cases++;
  }
 }
}
assert(extract('coachQBStep').includes('throwBall(choice.type)'));
assert(!extract('throwBall').includes('manualQBLocked()'));
assert(extract('playRunMesh').includes('if(coachAutoQB())'));
for(const m of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].trim())new Function(m[1]);}
console.log({ownershipAssertions:cases+3,scope:'extracted production functions; no browser or device interaction'});
