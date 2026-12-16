'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{validateSource}=require('./full_game_smoke_test.cjs'),{summarize}=require('./release_window_audit.cjs');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const normal=validateSource(source,'imperfect',true,1,0,{maxSnapsPerGame:3}),timed=validateSource(source,'imperfect',true,1,0,{maxSnapsPerGame:3,timing:true});
const {timingAudit,...rest}=timed[0];assert.deepEqual(rest,normal[0]);assert.equal(timingAudit.length,3);
const report=summarize(timed);assert.equal(report.passCalls,3);assert.equal(report.windows.length,4);
for(let i=0;i<4;i++){const w=report.windows[i];assert.equal(w.available+w.closed,3);assert.equal(w.all.attempts,timingAudit.reduce((n,s)=>n+s.windows[i].candidates.length,0));if(i)assert.ok(w.available<=report.windows[i-1].available);assert.equal(report.matchedWindows[i].available,report.allFourMatchedCalls);}
const bad=JSON.parse(JSON.stringify(timed));bad[0].timingAudit[0].windows[0].available=false;assert.throws(()=>summarize(bad),/Invalid pocket/);assert.throws(()=>summarize([]),/No timing probes/);assert.throws(()=>validateSource(source,'imperfect',true,1,0,{maxSnapsPerGame:3,timing:1}),/Invalid timing/);
console.log('Release-window invariance, accounting and rejection checks passed.');
