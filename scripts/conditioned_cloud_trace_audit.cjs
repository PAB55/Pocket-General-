'use strict';
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const {make,cohorts}=require('./conditioned_cloud_exchange_audit.cjs'),{patch}=require('./conditioned_cloud_exchange_shadow.cjs');
const p=path.join(__dirname,'../engine/simulation-worker.js'),src=fs.readFileSync(p,'utf8');
let code=patch(src);
const one=(a,b)=>{assert.equal(code.split(a).length,2,a);code=code.replace(a,b);};
one('const exchangeTicks=[];','const exchangeTicks=[],exchangePairs=[];');
one('if(plan){exchangeAim.set(c,','if(plan){exchangePairs.push({time,side,out:plan.out,inside:plan.inside});exchangeAim.set(c,');
one('exchangeBeforeRelease:exchangeTicks.some(t=>t<=at),','exchangeBeforeRelease:exchangeTicks.some(t=>t<=at),exchangePairs:exchangePairs.filter(q=>q.time<=at),');
const m=new Module(p,module);m.filename=p;m.paths=Module._nodeModulePaths(path.dirname(p));m._compile(code,p);
const result={method:'Probe at 2.4 seconds, using the same synthetic fixtures. Report whether the proposed exchange occurred on the deliberately loaded side, the other side, or specifically between the designated outside and slot receivers.',cohorts:{}};
for(const seed of cohorts){
 const out=result.cohorts[seed]={};
 for(const [kind,n] of Object.entries({twin:48,flat:18,single:18})){
  const r=out[kind]={available:0,anyLoadedSide:0,anyOppositeSide:0,designatedPair:0,loadedPairIncludingAnotherRoute:0};
  for(let i=0;i<n;i++){
   const input=make(seed,kind,i),res=m.exports.calculateSimulation(input,{kind:'throw-probe',release:2.4,diagnostics:true});
   if(!res.available)continue;
   r.available++;
   const loaded=res.exchangePairs.filter(x=>x.side===input.mir);
   r.anyLoadedSide+=Number(loaded.length>0);
   r.anyOppositeSide+=Number(res.exchangePairs.some(x=>x.side!==input.mir));
   r.designatedPair+=Number(loaded.some(x=>x.out===3&&x.inside===2));
   r.loadedPairIncludingAnotherRoute+=Number(loaded.some(x=>x.out!==3||x.inside!==2));
  }
 }
}
console.log(JSON.stringify(result,null,2));
