'use strict';
const assert=require('node:assert/strict');
const {createPerformanceMonitor}=require('../engine/performance.js');
function test(createPerformanceMonitor,assert){
 const p=createPerformanceMonitor(3);
 p.frame(0,'live','gpu-field');p.frame(16,'live','gpu-field');p.frame(32,'live','gpu-field');
 p.frame(500,'live','canvas-all22');p.frame(520,'live','canvas-all22');
 p.pause();p.frame(5000,'live','canvas-all22');p.frame(5017,'live','canvas-all22');
 p.frame(6000,'flight','canvas-all22');p.frame(6060,'flight','canvas-all22');
 p.draw(5,'live','gpu-field');p.draw(40,'post','gpu-field');p.draw(7,'live','canvas-all22');
 p.record('grade',31);p.record('benchmark',22);p.record('postPlay',40);
 let s=p.snapshot();
 assert.equal(s.backends['gpu-field'].frame.n,2);assert.equal(s.backends['gpu-field'].frame.max,16);
 assert.equal(s.backends['canvas-all22'].frame.n,3);assert.equal(s.backends['canvas-all22'].frame.max,60);
 assert.equal(s.backends['canvas-all22'].frame.over50,1);assert.equal(s.backends['gpu-field'].draw.n,1);
 assert.equal(s.backends['gpu-field'].draw.max,5);assert.equal(s.backends['gpu-sprites'].frame,null);
 assert.equal(s.frameInterval.n,3);assert.equal(s.grade.max,31);assert.equal(s.benchmark.max,22);assert.equal(s.postPlay.max,40);
 p.markSnap(7000);p.rendered(7012,'live');assert.equal(p.snapshot().snapToFirstDraw.max,12);
 p.frame(8000,'live','canvas-all22');p.frame(8008,'live','canvas-all22');
 assert.equal(p.snapshot().backends['canvas-all22'].frame.n,3);
 p.pause();p.frame(9000,'live','gpu-helmet');p.frame(9016,'live','gpu-helmet');p.draw(6,'live','gpu-helmet');p.draw(40,'film','gpu-helmet');
 p.frame(9500,'live','canvas-helmet');p.frame(9524,'live','canvas-helmet');p.draw(12,'live','canvas-helmet');s=p.snapshot();
 assert.equal(s.backends['gpu-helmet'].frame.n,1);assert.equal(s.backends['gpu-helmet'].frame.max,16);assert.equal(s.backends['gpu-helmet'].draw.n,1);assert.equal(s.backends['gpu-helmet'].draw.max,6);assert.equal(s.backends['canvas-helmet'].frame.max,24);assert.equal(s.backends['canvas-helmet'].draw.max,12);
 p.reset();s=p.snapshot();assert.equal(s.backends['gpu-helmet'].frame,null);assert.equal(s.frameInterval,null);assert.equal(s.grade,null);assert.equal(s.backends['gpu-field'].draw,null);
}
test(createPerformanceMonitor,assert);console.log('Performance diagnostics: renderer isolation, pauses, phase changes, bounded buffers, grading, and reset PASS');

const stall=createPerformanceMonitor(30);
stall.frame(100,'live','gpu-engine2-preview',.54);
stall.draw(3,'live','gpu-engine2-preview');
stall.draw(5,'live','gpu-engine2-preview');
stall.draw(7,'flight','gpu-engine2-preview');
stall.draw(31,'live','canvas-all22');
stall.frame(177,'live','gpu-engine2-preview',.58);
assert.deepEqual(stall.snapshot().stalls,[{gap:77,phase:'live',backend:'gpu-engine2-preview',at:.54,drawMs:8,drawCount:2}]);
stall.frame(240,'flight','gpu-engine2-preview',.58);
stall.pause();
stall.frame(300,'flight','gpu-engine2-preview',.58);
stall.frame(350,'flight','gpu-engine2-preview',.62);
assert.equal(stall.snapshot().stalls.length,1,'Ignore phase changes, paused gaps, and exactly 50 ms');
for(let i=1;i<=15;i++)stall.frame(350+60*i,'flight','gpu-engine2-preview',.62+i/20);
assert.equal(stall.snapshot().stalls.length,12);
assert(stall.snapshot().stalls.every(x=>x.gap===60&&x.drawMs===null&&x.drawCount===0));
stall.snapshot().stalls[0].gap=99;
assert.equal(stall.snapshot().stalls[0].gap,60);
stall.reset();
assert.deepEqual(stall.snapshot().stalls,[]);
console.log('Stall diagnostic: same-phase attribution, matching draw sums, bounded retention, and reset PASS');

{
 const s=createPerformanceMonitor(28),tick=(at,w,h,backend='gpu-field',phase='live')=>s.frame(at,phase,backend,0,w,h);
 tick(0,780,702);tick(41,780,702);tick(101,780,702);
 tick(250,683,614);tick(282,683,614);tick(315,683,614);
 assert.deepEqual(s.snapshot().surfaces.map(({backend,width,height,frame})=>[backend,width,height,frame.n,frame.p50,frame.p95,frame.over50]),[
  ['gpu-field',780,702,2,41,60,1],['gpu-field',683,614,2,32,33,0]
 ]);
 assert.equal(s.snapshot().stalls.length,1,'Do not count resize intervals as frame stalls');
 s.pause();tick(1500,683,614);tick(1532,683,614);
 assert.equal(s.snapshot().surfaces[1].frame.n,3);
 tick(1600,683,614,'gpu-field','flight');tick(1633,683,614,'gpu-field','flight');
 tick(1700,683,614,'canvas-all22','flight');tick(1733,683,614,'canvas-all22','flight');
 assert.equal(s.snapshot().surfaces[2].frame.n,1);
 for(let i=1;i<=8;i++){tick(1750+i*100,600+i,500);tick(1785+i*100,600+i,500);}
 assert.equal(s.snapshot().surfaces.length,6);
 s.reset();assert.deepEqual(s.snapshot().surfaces,[]);
}
console.log('Render sizes: separate distributions, no resize or pause intervals, six-size cap and reset.');

// Stage timers are separate bounded active-play JS wall-time samples.
{
 const p=createPerformanceMonitor(3);
 p.recordPreviewStage('bridge',2,'pre');p.recordPreviewStage('bridge',3,'film');
 p.recordPreviewStage('wrong',5,'live');p.recordPreviewStage('geometry',7,'live');
 p.recordPreviewStage('geometry',8,'flight');p.recordPreviewStage('geometry',9,'yac');p.recordPreviewStage('geometry',10,'scramble');
 p.recordPreviewStage('packing',2,'live');p.recordPreviewStage('submit',4,'live');
 let s=p.snapshot();assert.equal(s.previewStages.bridge,null);assert.equal(s.previewStages.geometry.n,3);
 assert.equal(s.previewStages.geometry.p50,9);assert.equal(s.previewStages.submit.max,4);
 p.record('grade',12);p.clearPreviewStages();s=p.snapshot();assert.equal(s.grade.max,12);
 assert(Object.values(s.previewStages).every(x=>x===null));
 p.recordPreviewStage('bridge',1,'live');p.reset();assert.equal(p.snapshot().previewStages.bridge,null);
}
console.log('3D stage diagnostics: active phases only, independent samples, clear and reset PASS');
