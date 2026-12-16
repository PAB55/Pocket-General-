'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),{fixture}=require('./open_pocket_audit.cjs'),worker=require('../engine/simulation-worker.js');
const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
const extract=source.match(/^function coverTwoPracticeScenario\(repetition\)\{[^]*?^\}/m);
assert(extract);
const make=new Function(extract[0]+';return coverTwoPracticeScenario')();
const simulations=[];
for(let n=0;n<2;n++){
 const sample=make(n),x=fixture(0,914167);x.s=sample.play;x.scenarioInfo=sample.info;
 const {practiceCoverTwo,...ordinary}=x.scenarioInfo,base=worker.calculateSimulation({...x,scenarioInfo:ordinary});
 assert.deepEqual(worker.calculateSimulation(x),base,'A scenario marker alone cannot enable the rule');
 assert.deepEqual(worker.calculateSimulation({...x,scenarioInfo:ordinary,practiceCoverTwo:true}),base,'A flag alone cannot enable the rule');
 const typed=worker.calculateSimulation({...x,practiceCoverTwo:true});
 assert.equal(typed.contactTime,base.contactTime);assert.equal(typed.limit,base.limit);
 const at=Math.round(2.35*60),a=base.sim[at],b=typed.sim[at],gap=(f,i)=>Math.hypot(f.cv[4].x-f.rx[i].x,f.cv[4].z-f.rx[i].z);
 assert.deepEqual(a.rx,b.rx);assert.deepEqual(a.ru,b.ru);
 if(n===0)assert(b.cv[4].z>a.cv[4].z+1.6);
 else assert(gap(b,4)<gap(a,4)-.65);
 const camp={...x,campaign:true,practiceCoverTwo:true};
 assert.deepEqual(worker.calculateSimulation(camp),worker.calculateSimulation({...camp,practiceCoverTwo:false}),'Campaign rejects practice flag');
 const other={...x,s:x.s.map((v,i)=>i===5?'Cover 2 Man':v)};
 assert.deepEqual(worker.calculateSimulation({...other,practiceCoverTwo:true}),worker.calculateSimulation(other));
 simulations.push({rep:n+1,baseCorner:a.cv[4].z,practiceCorner:b.cv[4].z,flatGap:gap(b,4)});
}
const a=make(0);a.play[6][0][0][0]=0;assert.equal(make(0).play[6][0][0][0],22);
assert.deepEqual(make(0),make(2));assert.deepEqual(make(1),make(3));
console.log({practiceOnly:true,alternatingReps:true,simulations});
