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
const rows=traces.map(t=>({game:t.g,snap:t.n,result:t.result,plannedDepth:t.depth,releaseTime:t.release.t,release:classify(t,t.release),beforeRelease:t.earlier.map(v=>({t:v.t,...classify(t,v)})),observedCatchGap:t.observedCatchGap,precomputedArrival:t.arrival?classify(t,t.arrival):null}));
const a=rows.map(r=>r.release),isOther=r=>r.assignment>=0&&r.assignment!==r.target;
console.log(JSON.stringify({scope:'Precomputed defensive assignment; catch gap from resolved pass. Synthetic test games only.',n:a.length,otherSafetyAssignment:a.filter(isOther).length,unassigned:a.filter(r=>r.assignment<0).length,safetyAssignedTarget:a.filter(r=>r.assignment===r.target).length,outsideTarget:a.filter(r=>Math.abs(r.targetPosition.x)>18).length,meanLateralGap:a.reduce((n,x)=>n+x.lateralGap,0)/a.length,rows},null,2));
