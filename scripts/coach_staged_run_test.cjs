'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function extract(name){const start=source.indexOf('function '+name+'('),begin=source.indexOf('{',start);assert(start>=0);let depth=0;for(let i=begin;i<source.length;i++){if(source[i]==='{')depth++;if(source[i]==='}'&&--depth===0)return source.slice(start,i+1);}throw Error(name);}
const make=new Function('cfg',`let {calledRun,limit,mesh}=cfg;const meshTime=()=>mesh;${extract('designedRunMesh')}return designedRunMesh();`);
let n=0;
for(const calledRun of [null,{qb:false},{qb:true},{qb:true,sneak:true},{option:true}]){
 for(const limit of [.05,.12,.3,.55,1.7,4])for(const mesh of [null,.35,.5,.85,NaN,Infinity]){
  const want=calledRun?(calledRun.option?mesh:calledRun.qb?(calledRun.sneak?.12:Math.min(.45,limit*.7)):mesh):null;
  const actual=make({calledRun,limit,mesh});
  assert.deepEqual(actual,Number.isFinite(want)&&want>=0&&want<=limit?{at:want,kind:calledRun.option?'option':calledRun.qb?'qb':'handoff'}:null);n++;
 }
}
const snap=extract('snap');
assert(snap.indexOf('pendingRunMesh=plan;')<snap.indexOf('startLiveSnap();return;'));
assert(snap.indexOf('if(!plan)')<snap.indexOf('pendingRunMesh=plan;'));
assert(extract('callRunBall').indexOf('if(hasCoachControls())')<extract('callRunBall').indexOf('snap();'));
assert(extract('callSpecialPass').includes("if(style==='screen')calledRun=null"));
assert(extract('liveControls').indexOf('if(pendingRunMesh)')<extract('liveControls').indexOf('targets(true)'));
console.log({meshAssertions:n,guards:5,scope:'exact legacy timing and blocked invalid exchange; real touch in companion test'});
