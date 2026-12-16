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
 assert.equal(s.phases.live.frame.n,3);assert.equal(s.phases.live.frame.max,20);assert.equal(s.phases.flight.frame.n,1);assert.equal(s.phases.flight.frame.max,60);
 assert.equal(s.phases.live.draw.n,2);assert.equal(s.phases.live.draw.max,7);assert.equal(s.phases.flight.draw,null);assert.equal(s.phases.scramble.frame,null);
 assert.equal(s.frameInterval.n,3);assert.equal(s.grade.max,31);assert.equal(s.benchmark.max,22);assert.equal(s.postPlay.max,40);
 p.markSnap(7000);p.rendered(7012,'live');assert.equal(p.snapshot().snapToFirstDraw.max,12);
 p.frame(8000,'live','canvas-all22');p.frame(8008,'live','canvas-all22');
 assert.equal(p.snapshot().backends['canvas-all22'].frame.n,3);
 p.pause();p.frame(9000,'live','gpu-helmet');p.frame(9016,'live','gpu-helmet');p.draw(6,'live','gpu-helmet');p.draw(40,'film','gpu-helmet');
 p.frame(9500,'live','canvas-helmet');p.frame(9524,'live','canvas-helmet');p.draw(12,'live','canvas-helmet');s=p.snapshot();
 assert.equal(s.backends['gpu-helmet'].frame.n,1);assert.equal(s.backends['gpu-helmet'].frame.max,16);assert.equal(s.backends['gpu-helmet'].draw.n,1);assert.equal(s.backends['gpu-helmet'].draw.max,6);assert.equal(s.backends['canvas-helmet'].frame.max,24);assert.equal(s.backends['canvas-helmet'].draw.max,12);
 p.reset();s=p.snapshot();assert.equal(s.phases.live.frame,null);assert.equal(s.phases.flight.frame,null);assert.equal(s.backends['gpu-helmet'].frame,null);assert.equal(s.frameInterval,null);assert.equal(s.grade,null);assert.equal(s.backends['gpu-field'].draw,null);
}
test(createPerformanceMonitor,assert);console.log('Performance diagnostics: renderer isolation, pauses, phase changes, bounded buffers, grading, and reset PASS');
