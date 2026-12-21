'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {validateSource}=require('./full_game_smoke_test.cjs');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const classify=(row,snapshot)=>{
 const p=snapshot.rx[row.i],deep=snapshot.flags.flatMap((v,i)=>v?[i]:[]);assert.equal(deep.length,2);
 const same=deep.find(i=>Math.sign(snapshot.landmarks[i].x)===Math.sign(p.x));assert.notEqual(same,undefined);
 const d=snapshot.db[same],j=snapshot.zone[same],assigned=j<0?null:snapshot.rx[j];
 return {shot:row.types[row.i],target:row.i,targetPosition:p,assignment:j,assignedRoute:j<0?null:row.types[j],assignedPosition:assigned,safety:d,lateralGap:Math.abs(d.x-p.x),depthGap:d.z-p.z};
};
const traces=[];
for(const seed of process.argv.length>2?[Number(process.argv[2])]:[400,450]){
 const games=validateSource(source,'imperfect',true,24,seed,{maxSnapsPerGame:100,coverTwoTrace:true});
 const t=games.flatMap(g=>g.coverageTrace);
 assert.equal(t.length,seed===400?9:16);
 assert.equal(t.filter(x=>x.result==='COMPLETE').length,seed===400?7:14);
 traces.push(...t);
}
function digTiming(t){
 const sign=Math.sign(t.release.rx[t.i].x),safety=t.release.flags.findIndex((v,i)=>v&&Math.sign(t.release.landmarks[i].x)===sign);
 const idx=t.release.zone[safety];if(idx<0||t.types[idx]!=='dig')return null;
 const lateral=(x,y)=>Math.abs(x.rx[idx].x-y.rx[idx].x),deep=(x,y)=>Math.abs(x.rx[idx].z-y.rx[idx].z);
 // First sustained horizontal move for the already assigned route. 0.15s samples;
 // nothing from the receiver's future path is used to timestamp this marker.
 const cut=t.dense.findIndex((_,i,v)=>i>=6&&[0,3].every(k=>{const a=v[i-k],b=v[i-k-3];return lateral(a,b)>=.45&&lateral(a,b)>=1.5*deep(a,b);}));
 const time=cut<0?null:t.dense[cut].t,noticed=time===null?null:time+.085;
 const switchAt=t.dense.find(s=>noticed!==null&&s.t>=noticed&&s.zone[safety]===t.i)?.t??null;
 const corner=t.release.flags.map((f,i)=>f?null:i).filter(i=>i!==null).sort((a,b)=>sign*(t.release.landmarks[b].x-t.release.landmarks[a].x))[0];
 const depthLead=t.release.db[corner].z-t.release.rx[t.i].z;
 return {cutConfirmed:time,cueSeenAt:noticed,safetySwitchAt:switchAt,cornerDepthLeadAtRelease:depthLead,cornerAssignment:t.release.zone[corner]};
}
const rows=traces.map(t=>({game:t.g,snap:t.n,result:t.result,plannedDepth:t.depth,releaseTime:t.release.t,digTiming:digTiming(t),release:classify(t,t.release),beforeRelease:t.earlier.map(v=>({t:v.t,...classify(t,v)})),observedCatchGap:t.observedCatchGap,precomputedArrival:t.arrival?classify(t,t.arrival):null}));
const a=rows.map(r=>r.release),isOther=r=>r.assignment>=0&&r.assignment!==r.target;
console.log(JSON.stringify({scope:'Precomputed defensive assignment; catch gap from resolved pass. Synthetic test games only.',n:a.length,otherSafetyAssignment:a.filter(isOther).length,unassigned:a.filter(r=>r.assignment<0).length,safetyAssignedTarget:a.filter(r=>r.assignment===r.target).length,outsideTarget:a.filter(r=>Math.abs(r.targetPosition.x)>18).length,meanLateralGap:a.reduce((n,x)=>n+x.lateralGap,0)/a.length,rows},null,2));
