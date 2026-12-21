'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const worker=require('../engine/simulation-worker.js');
const {withoutIntermediateRollout}=require('./routine_catch_test.cjs');
const trial=require('./fixtures/short-rollout-arrival.json');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8');
const app=fs.readFileSync(path.join(root,'index.html'),'utf8');
const gate=/^    \/\/ Allow a fast-closing short rollout[^]*?(?=^    if\(!stillClosing&&!routineWait\)\{)/m;
assert(source.match(gate)?.[0]);assert.equal(source.match(gate)[0],app.match(gate)?.[0]);
const baseline={exports:{}};new Function('module',withoutIntermediateRollout(source))(baseline);
for(const {input,side,at,receiver,expected} of trial){
 const job={kind:'throw-probe',release:at,diagnostics:true};
 assert.deepEqual(worker.calculateSimulation(input,job),baseline.exports.calculateSimulation(input,job),'pocket unaffected');
 const roll={...input,extended:true,ex:.5,side,scenarioInfo:{...input.scenarioInfo,playerRollout:true}};
 const pick=engine=>engine.calculateSimulation(roll,job).candidates.find(c=>c.receiver===receiver&&c.type==='bullet');
 const a=pick(baseline.exports),b=pick(worker);
 assert.equal(a.result,'INCOMPLETE');assert.equal(b.result,expected);
 assert.equal(a.offTarget,false);assert.equal(b.offTarget,false);
 assert.equal(a.contact,null);assert.equal(b.contact,null);
 const old=a.diagnostics.actualAttempt,now=b.diagnostics.actualAttempt;
 assert(old.reach>.85&&now.reach<=.55&&old.reach-now.reach>=.30);
 assert(Math.abs(now.elapsed-old.elapsed-1/60)<1e-8);
}
console.log({rolloutFixtures:trial.length,pocketControl:true,matchingWorkerBrowserGate:true});
