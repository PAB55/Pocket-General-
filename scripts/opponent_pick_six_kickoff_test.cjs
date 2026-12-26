'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),root=path.resolve(__dirname,'..'),W=require('../engine/simulation-worker.js'),B=require(path.resolve(process.argv[2],'engine/simulation-worker.js'));
const s=fs.readFileSync(root+'/index.html','utf8'),w=fs.readFileSync(root+'/engine/simulation-worker.js','utf8');
const take=(src,a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert(i>=0&&j>i);return src.slice(i,j)};
const model=take(s,'const KICKOFF_PLACEMENT_2026=','const PUNT_PLACEMENT_2026=');assert.equal(model,take(w,'const KICKOFF_PLACEMENT_2026=','const PUNT_PLACEMENT_2026='));
const api=new Function(take(w,'function hash32(str)','function routeFor(')+model+take(s,'function validOpponentKickoff(','function validOpponentPhysics(')+'return {valid:validOpponentKickoff,sample:(seed,snap)=>sampleKickoffPlacement(rng(hash32(seed+\':cpu-pick-six-kickoff:\'+snap))())};')();
const cases=require('../data/diagnostics/opponent-native-v1.json').cases;
const rows=[],stats={paired:0,outsideExact:0,resumedDrives:0,restarts:0,changedRestarts:0,legacyExact:0,otExact:0,otWalkoff:0,otTieKickoff:0,repeat:0,expiredExact:0,changedTerminalOutcome:0};
const strip=x=>{const {kickoffRestarts,...a}=x;return a;};
for(let i=0;i<cases.length;i++)for(let j=0;j<120;j++){
 const input={...cases[i].input,seed:(cases[i].input.seed+((i+1)*1000+j)*37)>>>0,spot:[2,5,10,15,25,45][j%6],quarter:[1,2,3,4][Math.floor(j/6)%4],seconds:[150,240,350,600][(j+i)%4],available:150};
 const old=B.simulateOpponentDrive(input),p=W.simulateOpponentDrive(input);stats.paired++;assert(api.valid(p,input));
 const first=old.playLog.findIndex((v,k)=>v.deadReason==='PICK SIX'&&old.playLog[k+1]);
 if(first<0){assert.deepEqual(p,old);stats.outsideExact++;}
 else{
  stats.resumedDrives++;assert.deepEqual(p.playLog.slice(0,first+1),old.playLog.slice(0,first+1));assert.equal(old.playLog[first+1].spot,25);
  const r=p.kickoffRestarts[0],expected={afterSnap:first+1,...api.sample(input.seed,first+1)};assert.deepEqual(r,expected);
  assert.equal(p.playLog[first+1].spot,r.receivingSpot);assert.equal(p.playLog[first+1].down,1);assert.equal(p.playLog[first+1].need,Math.min(10,100-r.receivingSpot));
  stats.restarts+=p.kickoffRestarts.length;stats.changedRestarts+=p.kickoffRestarts.filter(x=>x.receivingSpot!==25).length;
  stats.changedTerminalOutcome+=+(p.kind!==old.kind||p.points!==old.points||p.defensivePoints!==old.defensivePoints);
  assert(!api.valid({...p,kickoffRestarts:undefined},input));assert(!api.valid({...p,kickoffRestarts:[{...r,receivingSpot:r.receivingSpot===99?98:r.receivingSpot+1},...p.kickoffRestarts.slice(1)]},input));
  assert(!api.valid({...p,playLog:p.playLog.map((x,k)=>k===first+1?{...x,spot:x.spot===99?98:x.spot+1}:x)},input));
  rows.push({input,old,p,first});
  if(first===0){
   const expired={...input,available:Math.ceil(old.playLog[0].end)+5};
   const a=B.simulateOpponentDrive(expired),z=W.simulateOpponentDrive(expired);
   if(a.playLog.length===1&&a.extraPossessions===1){assert.deepEqual(a,z);assert.equal(z.kickoffRestarts,undefined);assert(api.valid(z,expired));stats.expiredExact++;}
  }
 }
 if(j%12===0||first>=0){
  const legacy={...input};delete legacy.opponentKickoffModel;assert.deepEqual(B.simulateOpponentDrive(legacy),W.simulateOpponentDrive(legacy));stats.legacyExact++;
  const ot={...input,opponentOvertime:true},otLegacy={...ot};delete otLegacy.opponentKickoffModel;
  const otOld=W.simulateOpponentDrive(otLegacy),otNew=W.simulateOpponentDrive(ot);
  if(otOld.kind==='score / kickoff'&&otOld.duration<ot.available&&ot.lead+otOld.points===0){const {kickoff,nextSpot,...a}=otNew,{nextSpot:legacySpot,...b}=otOld;assert.deepEqual(a,b);assert.equal(nextSpot,kickoff.receivingSpot);stats.otTieKickoff++;}
  else{assert.deepEqual(otOld,otNew);stats.otExact++;if(otNew.overtimeWalkoff)stats.otWalkoff++;}
  assert.deepEqual(W.simulateOpponentDrive(input),p);stats.repeat++;
 }
}
assert(stats.resumedDrives>=4&&stats.changedRestarts>=3&&stats.outsideExact>100&&stats.expiredExact>=1);
console.log(JSON.stringify(stats));if(process.env.AUDIT_JSON)fs.writeFileSync(process.env.AUDIT_JSON,JSON.stringify({stats,rows}));
