'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {fixture}=require('./open_pocket_audit.cjs'),w=require('../engine/simulation-worker');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const def=name=>src.match(new RegExp('^function '+name+'\\([^\\n]*\\)\\{[^]*?^\\}','m'))[0];
const make=new Function(def('coverTwoReadScenario')+'\n'+def('coveragePracticeScenario')+'\nreturn (n)=>coveragePracticeScenario("cover2read",n);')();
const deck=Array.from({length:6},(_,n)=>make(n));
assert.equal(new Set(deck.map(d=>d.info.id)).size,6);
assert.deepEqual(make(6),deck[0]);
const input=(d,mir)=>({...fixture(0,914167+(d.info.practicePair-1)*977),s:d.play,scenarioInfo:d.info,practiceCoverTwo:true,mir});
const firstDiff=(a,b,key)=>a.findIndex((f,j)=>JSON.stringify(f[key])!==JSON.stringify(b[j][key]));
const result=[];
for(let i=0;i<6;i+=2)for(const mir of [1,-1]){
 const [a,b]=deck.slice(i,i+2),wing=a.info.coverTwoReadWing*mir;
 assert.deepEqual(a.play.slice(0,6),b.play.slice(0,6));assert.deepEqual(a.play[7],b.play[7]);
 assert.deepEqual([a.info.practiceRep,b.info.practiceRep],[1,2]);assert.equal(a.info.practicePair,b.info.practicePair);
 const changed=a.play[6].map((r,k)=>JSON.stringify(r)!==JSON.stringify(b.play[6][k])?k:-1).filter(k=>k>=0);
 assert.deepEqual(changed,[i===0?1:4]);
 const aa=input(a,mir),bb=input(b,mir),base=w.calculateSimulation(aa),alt=w.calculateSimulation(bb);
 assert.equal(base.contactTime,alt.contactTime);
 const x=base.sim,y=alt.sim,route=firstDiff(x,y,'rx'),defense=firstDiff(x,y,'cv');
 assert(route>=48&&defense>=route+5,{i,route,defense});
 assert.deepEqual(x.slice(0,route),y.slice(0,route));
 for(let j=0;j<defense;j++)assert.deepEqual(x[j].cv,y[j].cv);
 for(let j=0;j<180;j++)for(const key of ['ru','ol'])assert.deepEqual(x[j][key],y[j][key]);
 const sample=i===4?140:160,m=x[sample],n=y[sample];
 assert(m.cv[4].z-n.cv[4].z>1,'Corner sinks less after the changed route declares');
 for(const f of [x[140],y[140]])assert(f.cv[6].x*wing>0&&f.cv[6].z>=f.rx[0].z,'Safety stays over outside threat in the comparison window');
 for(const d of [aa,bb]){
  const report=w.calculateSimulation(d,{kind:'throw-probe',release:2.35});
  assert(report.available);assert.equal(report.candidates.length,15);
 }
 result.push({set:i/2+1,side:wing>0?'right':'left',identicalOpeningFrames:route,identicalDefenseFrames:defense,cornerDepthDelta:Number((m.cv[4].z-n.cv[4].z).toFixed(2))});
}
console.table(result);
