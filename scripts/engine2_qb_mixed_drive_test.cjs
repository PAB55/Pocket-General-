'use strict';
const assert=require('node:assert/strict');
const d=require('../engine/engine2-qb-drive'),api=require('../engine/engine2-timeline'),w=require('../engine/simulation-worker');
const runInput=(s,c,dir)=>d.runInput(s,c,dir,api.demoInput,api.demoRunInput);
let cases=0,goals=0,noMesh=0;
for(const spot of [1,35,88,98,99])for(const dir of [-1,1])for(const concept of d.runs){
 const state={...d.start(),spot,need:Math.min(10,100-spot)},input=runInput(state,concept,dir),s=JSON.stringify(input);
 const pass=d.input(state,api.demoInput);
 assert.equal(input.s[1],pass.s[1]);assert.equal(input.s[2],pass.s[2]);assert.equal(input.s[3],pass.s[3]);
 assert.equal(input.s[5],pass.s[5]);assert.equal(input.calledRun.dir,dir);assert.equal(input.calledRun.name,concept);
 const base=w.calculateSimulation(input,{kind:'agent-run',learningTrace:true});
 const before=w.calculateSimulation(input,{kind:'render-timeline'});
 const receipt=w.calculateSimulation(input,{kind:'render-run-timeline'}),t=api.createRunTimeline(receipt);
 assert.equal(JSON.stringify(input),s);assert.equal(t.play.result,base.result);assert.equal(t.play.gain,base.gain);
 assert.equal(t.limit,base.end);
 const prefix=t.play.mesh===null?1:Math.max(1,Math.ceil(t.play.mesh*60-1e-8));
 assert.deepEqual(before.positions.slice(0,prefix*44),receipt.positions.slice(0,prefix*44));
 const next=d.after(state,t.play);
 assert.equal(next.plays,1);
 if(t.play.mesh!==null){
  assert.equal(t.possessionAt(t.play.mesh/2),'qb');
  if(t.limit>t.play.mesh)assert.equal(t.possessionAt(t.play.mesh),'offense');
  if(t.play.reason==='TOUCHDOWN'){assert.equal(next.ending,'TOUCHDOWN');goals++;}
 }else noMesh++;
 cases++;
}
const first=d.start(),good=d.after(first,{result:'HANDOFF',gain:6});assert.deepEqual([good.spot,good.down,good.need],[41,2,4]);
const converted=d.after(good,{result:'COMPLETE',gain:5});assert.deepEqual([converted.spot,converted.down,converted.need],[46,1,10]);
const s=d.after({...d.start(),spot:1},{result:'HANDOFF',gain:-2});assert.equal(s.ending,'SAFETY');
assert.throws(()=>runInput(first,'NO SUCH RUN',1));
assert.throws(()=>runInput(first,'POWER',0));
const fixture=runInput(d.start(),'POWER',1);fixture.s[6][4][0][0]=26;
const missed=api.createRunTimeline(w.calculateSimulation(fixture,{kind:'render-run-timeline'}));
assert(missed.play.mesh===null&&missed.play.result==='SACK');
assert.equal(d.after(first,missed.play).down,2);
assert(goals>0);
console.log({cases,goals,noMesh,matchedMainRunResolver:true,firstDownAfterRunAndPass:true,failedMeshAdvancesDown:true});
