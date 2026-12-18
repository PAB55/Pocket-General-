'use strict';
const assert=require('node:assert/strict');
const {audit,fixture}=require('./deep_responsibility_checkpoint.cjs');
const a=fixture('fixture-test',0,'twin'),b=fixture('fixture-test',0,'curl'),c=fixture('fixture-test',0,'lateFlat');
assert.deepEqual(a.s[6][2].slice(0,2),b.s[6][2].slice(0,2));
assert.deepEqual(a.s[6][4].slice(0,2),c.s[6][4].slice(0,2));
for(const key of ['seedPlay','difficulty','mir','RECEIVERS','PROFILES','protection','scenarioInfo']){
 assert.deepEqual(a[key],b[key]);assert.deepEqual(a[key],c[key]);
}
for(const [sample,branch] of [[b,2],[c,4]])for(let i=0;i<5;i++)if(i!==branch)assert.deepEqual(a.s[6][i],sample.s[6][i]);
const report=audit(1,false);
for(const group of Object.values(report.summary))for(const cell of Object.values(group))assert.equal(cell.snaps,2);
assert.equal(report.summary['Cover 2'].twin.coachedHelp,0);
assert.equal(report.summary['Cover 3'].twin.coachedHelp,0);
assert.ok(report.summary['Cover 2 coached'].twin.coachedHelp>0);
assert.equal(report.summary['Cover 2'].twin.changes,0);
assert.ok(report.summary['Cover 2 coached'].curl.observedToTarget.min>=.08);
assert.ok(report.summary['Cover 2 coached'].lateFlat.observedToTarget.min>=.08);
console.log('Matched stems and physical inputs, isolated coached overlay and causal delayed branch checks.');
