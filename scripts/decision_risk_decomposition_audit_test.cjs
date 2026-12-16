'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {validateSource}=require('./full_game_smoke_test.cjs');
const {summarizeDecisionRisk,selfTest}=require('./decision_risk_decomposition_audit.cjs');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
console.log(selfTest(summarizeDecisionRisk));
const baseline=validateSource(source,'imperfect',true,1,0);
const diagnosed=validateSource(source,'imperfect',true,1,0,{maxSnapsPerGame:3,timing:true});
const {throwAudit,timingAudit,...game}=diagnosed[0];
assert.deepEqual(game,baseline[0],'Diagnostic must not change game results');
assert.equal(throwAudit.length,3);
assert.equal(timingAudit.length,3);
const report=summarizeDecisionRisk(diagnosed);
for(const w of report.windows){
 assert.equal(w.open+w.closed,report.passCalls);
 assert.equal(w.all.onTarget.attempts+w.all.offTarget.attempts,w.all.attempts);
 assert.equal(w.all.onTarget.interceptions+w.all.offTarget.interceptions,w.all.interceptions);
 assert.equal(w.riskBins.reduce((n,b)=>n+b.attempts,0),w.all.attempts);
 assert.equal(w.riskBins.reduce((n,b)=>n+b.interceptions,0),w.all.interceptions);
 for(const p of [w.receiverChoice,w.trajectoryChoice,w.receiverChoiceSeparated,w.trajectoryChoiceSeparated]){
  assert.equal(p.low.attempts,p.pairs);
  assert.equal(p.high.attempts,p.pairs);
  if(p.pairs)assert.ok(Math.abs((p.high.interceptionRate-p.low.interceptionRate)-p.pairedInterceptionRateDifference)<1e-12);
 }
}
console.log('Decision risk engine parity and accounting passed.');
