'use strict';
// Paired same-release alternatives in synthetic games. Not an NFL calibration.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {validateSource}=require('./full_game_smoke_test.cjs');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const games=validateSource(source,'imperfect',true,24,400,{maxSnapsPerGame:100});
const empty=()=>({attempts:0,complete:0,picks:0}), totals={selected:empty(),sameReceiverOtherTypes:empty(),otherReceivers:empty(),otherReceiversSameType:empty()};
const depth={}; let snaps=0; const byGame=[];
const add=(t,c,w=1)=>{t.attempts+=w;t.complete+=w*Number(c.result==='COMPLETE');t.picks+=w*Number(c.result==='INTERCEPTION');};
for(const game of games){
 const g={selected:empty(),otherReceivers:empty()};byGame.push(g);
 for(const row of game.throwAudit){
  const {receiver,type}=row.selected;
  const chosen=row.candidates.find(c=>c.receiver===receiver&&c.type===type); assert(chosen);
  snaps++;add(totals.selected,chosen);add(g.selected,chosen);
  const others=row.candidates.filter(c=>c.receiver!==receiver);assert(others.length);
  for(const c of others){add(totals.otherReceivers,c,1/others.length);add(g.otherReceivers,c,1/others.length);}
  const sameType=others.filter(c=>c.type===type);for(const c of sameType)add(totals.otherReceiversSameType,c,1/sameType.length);
  const sameReceiver=row.candidates.filter(c=>c.receiver===receiver&&c.type!==type);
  for(const c of sameReceiver)add(totals.sameReceiverOtherTypes,c,1/sameReceiver.length);
  const group=chosen.targetDepth<0?'behind_line':chosen.targetDepth<10?'0_9':chosen.targetDepth<20?'10_19':chosen.targetDepth<30?'20_29':'30_plus';
  assert(Number.isFinite(chosen.targetDepth));add(depth[group]??=empty(),chosen);
 }
}
assert.equal(snaps,games.reduce((a,g)=>a+g.attempts,0));
assert.equal(totals.selected.complete,games.reduce((a,g)=>a+g.completions,0));
assert.equal(totals.selected.picks,games.reduce((a,g)=>a+g.picks,0));
const summary=t=>({n:Math.round(t.attempts),completion:t.complete/t.attempts,interception:t.picks/t.attempts});
console.log(JSON.stringify({scope:'Synthetic scripted franchise outcomes: matched release, formation, pressure, and seed; alternative targets or trajectories, not NFL telemetry.',games:games.length,seed:400,snaps,mix:Object.fromEntries(Object.entries(totals).map(([k,t])=>[k,summary(t)])),selectedDepth:Object.fromEntries(Object.entries(depth).map(([k,t])=>[k,summary(t)])),gamesWhereChosenBeatOtherReceivers:byGame.filter(g=>summary(g.selected).completion>summary(g.otherReceivers).completion).length},null,2));
