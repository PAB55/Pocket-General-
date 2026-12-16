'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const make=new Function(src.match(/^function coverThreePracticeScenario\(repetition\)\{[^]*?^\}/m)[0]+';return coverThreePracticeScenario')();
const w=require('../engine/simulation-worker'),{fixture}=require('./open_pocket_audit.cjs');
const variants=[];
for(let n=0;n<2;n++){
 const rep=make(n),x={...fixture(0,914167),s:rep.play,scenarioInfo:rep.info},base=w.calculateSimulation(x);
 const off={...x,scenarioInfo:{...rep.info,practiceCoverThree:false}},active={...x,practiceCoverThree:true};
 assert.deepEqual(base,w.calculateSimulation({...off,practiceCoverThree:true}),'Mode flag alone must not activate');
 assert.deepEqual(base,w.calculateSimulation({...active,campaign:true}),'Campaign must not activate drill');
 const other={...active,s:active.s.map((v,i)=>i===5?'Cover 1':v)};
 assert.deepEqual(w.calculateSimulation(other),w.calculateSimulation({...other,practiceCoverThree:false}));
 const result=w.calculateSimulation(active);
 assert.equal(base.contactTime,result.contactTime);
 const a=base.sim[162],b=result.sim[162];
 assert.deepEqual(a.rx,b.rx);assert.deepEqual(a.ru,b.ru);assert.deepEqual(a.cv.slice(4),b.cv.slice(4),'All three deep zones stay unchanged');
 const gap=f=>Math.hypot(f.cv[3].x-f.rx[4].x,f.cv[3].z-f.rx[4].z);
 if(n===0){assert(gap(b)<gap(a)-2.5);assert(b.cv[3].z<a.cv[3].z-2.8);}
 else assert(b.cv[3].z>10);
 variants.push({rep:n+1,plainFlatGap:gap(a),drillFlatGap:gap(b),flatDepth:b.cv[3].z,deepDepth:b.cv[6].z});
}
assert.deepEqual(make(0),make(2));assert.deepEqual(make(1),make(3));
assert.deepEqual(make(0).play[6].slice(0,4),make(1).play[6].slice(0,4));
console.log({drillOnly:true,variants});
