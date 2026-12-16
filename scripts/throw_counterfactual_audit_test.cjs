'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {validateSource}=require('./full_game_smoke_test.cjs'),{summarize}=require('./throw_counterfactual_audit.cjs');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const base=validateSource(source,'imperfect',true,1,0),probed=validateSource(source,'imperfect',true,1,0,{maxSnapsPerGame:3});
const {throwAudit,...rest}=probed[0];
assert.deepEqual(rest,base[0],'Diagnostic must not change played game');
assert.equal(throwAudit.length,3);
for(const snap of throwAudit){assert.ok(snap.candidates.length>=3);assert.equal(snap.candidates.length%3,0);assert.equal(new Set(snap.candidates.map(x=>x.receiver+':'+x.type)).size,snap.candidates.length);}
const report=summarize(probed);assert.equal(report.sampledPassReleases,3);assert.equal(report.comparisons.all.attempts,throwAudit.reduce((n,x)=>n+x.candidates.length,0));assert.ok(report.comparisons.maxRisk.meanForecastRisk>=report.comparisons.minRisk.meanForecastRisk);
assert.throws(()=>summarize([]),/No sampled/);assert.throws(()=>validateSource(source,'imperfect',true,1,0,{maxSnapsPerGame:0}),/Invalid audit/);
console.log('All-target audit invariance, accounting and rejection checks passed.');
