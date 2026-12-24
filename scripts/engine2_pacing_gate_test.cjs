'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createPerformanceMonitor}=require('../engine/performance');
const index=fs.readFileSync(require.resolve('../index.html'),'utf8');
const source=index.slice(index.indexOf('function createEngine2Qualification('),index.indexOf('function buildEngine2Qualification('));
const create=new Function(source+';return createEngine2Qualification;')();
const q=create(createPerformanceMonitor());
function snap(backend,count,width=840,variant='skinned team'){q.begin();for(let i=0;i<count;i++)q.frame(i*16.7,'live',backend,i/60,width,756,variant);q.finish();}
assert.match(q.report('3D'),/No active renderer samples yet/);
for(let i=0;i<4;i++)snap('gpu-engine2-preview',32);
assert.match(q.report('3D'),/4 completed same-renderer snaps · 124 recent intervals.*Need 5 snaps/);
snap('gpu-engine2-preview',32);
assert.match(q.report('3D'),/5 completed same-renderer snaps · 155 recent intervals.*Sample ready to compare/);
q.begin();q.frame(0,'live','gpu-engine2-preview',0,840,756);q.frame(16.7,'live','canvas-all22',0,840,756);q.finish();
assert.match(q.report('3D'),/1 mixed-renderer\/size or mesh or settings snaps/);
snap('gpu-engine2-preview',32,810);
assert.match(q.report('3D'),/gpu-engine2-preview 810×756: 1 completed same-renderer snaps · 31 recent intervals.*Need 5 snaps/);
q.reset();for(let i=0;i<5;i++)snap('gpu-field',6);
assert.match(q.report('standard'),/5 completed same-renderer snaps · 25 recent intervals.*Need 5 snaps and 120 intervals/);
q.reset();assert.match(q.report('standard'),/No active renderer samples yet/);
for(let i=0;i<5;i++)snap('gpu-engine2-preview',32,840,'skinned team');
assert.match(q.report('FULL-TEAM 3D'),/Sample ready to compare.*actual mesh: skinned team/);
q.begin();q.frame(0,'live','gpu-engine2-preview',0,840,756,'skinned team');q.frame(16.7,'live','gpu-engine2-preview',1/60,840,756,'rigid resident');q.finish();
assert.match(q.report('FULL-TEAM 3D'),/Mixed mesh paths; clear and repeat/);assert.match(q.report('FULL-TEAM 3D'),/1 mixed-renderer\/size or mesh or settings snaps/);
q.reset();for(let i=0;i<5;i++)snap('gpu-engine2-preview',32,840,'skinned QB only');
assert.match(q.report('FULL-TEAM 3D'),/Fallback only; not full-team qualification/);
q.reset();for(let n=0;n<5;n++){q.begin(n===4?'changed':'same');for(let i=0;i<32;i++)q.frame(i*16.7,'live','gpu-field',i/60,840,756);q.finish(n===4?'changed':'same');}
assert.match(q.report('STANDARD'),/Mixed play settings; clear and repeat/);assert.equal(q.readySamples('STANDARD','same').length,0);
q.reset();for(let i=0;i<5;i++)snap('gpu-field',32);
assert.match(q.report('STANDARD'),/Sample ready to compare/);

console.log('pacing gate tests passed: 5 snaps and 120 intervals, surface separation, fallback and reset');
