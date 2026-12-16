'use strict';
// Integration test with the production completed-snap evidence recorder.
function verifyRecorder(source,worker){
 const lines=source.split("\n"),i=lines.findIndex(l=>l.startsWith("function recordOpponentBallEvidence(")),j=lines.findIndex((l,k)=>k>i&&l==="}");if(i<0||j<i)throw Error("Missing evidence recorder");const record=new Function("return "+lines.slice(i,j+1).join("\n"))();
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++};
 const club={roster:[{id:"cb1",pos:"CB"},{id:"cb2",pos:"CB"},{id:"edge1",pos:"EDGE"}]},info={defensiveTraits:{cv:[{id:"cb1"},{id:"cb2"}],ru:[{id:"edge1"}]}};
 const chance=(defender,rusher,outcome,pickChance,tipChance)=>({defender,rusher,outcome,pickChance,tipChance});
 const make=i=>({result:i<16?"INTERCEPTION":"INCOMPLETE",contactOpportunities:i<16?[chance(0,false,"pick",.08,.20)]:[chance(0,false,i<36?"tip":"miss",.08,.20)]});
 for(let i=0;i<100;i++){check(record(club,info,make(i),"snap:"+i)===1,"Record once");}
 check(record(club,info,make(0),"snap:0")===0,"Replay rejected");
 check(record(club,{...info,tracking:true},make(0),"tracking")===0,"Tracking exclusion");
 const cb=club.roster[0],other=club.roster[1],ledger=cb.ballContactDevelopment,raw=ledger.roles.coverage;
 check(raw.opportunities===100&&raw.picks===16&&raw.tips===20&&raw.misses===64,"Exact counts");
 check(Math.abs(raw.expectedPicks-8)<1e-9&&Math.abs(raw.expectedTips-20)<1e-9,"Expected totals");
 const frozen=JSON.stringify(club),skill=worker.contactSkillSnapshot(ledger,"coverage");
 check(skill.pick>1&&Math.abs(skill.tip-1)<1e-12,"Recorded evidence affects only relevant ability");
 check(JSON.stringify(worker.contactSkillSnapshot(other.ballContactDevelopment,"coverage"))==='{"pick":1,"tip":1}',"Other player unaffected");
 check(JSON.stringify(worker.contactSkillSnapshot(ledger,"rush"))==='{"pick":1,"tip":1}',"Other role unaffected");
 check(JSON.stringify(club)===frozen,"Snapshot does not mutate roster");
 check(JSON.stringify(worker.contactSkillSnapshot(JSON.parse(JSON.stringify(ledger)),"coverage"))===JSON.stringify(skill),"Save roundtrip");
 return {checks,skill};
}
module.exports={verifyRecorder};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');console.log(verifyRecorder(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js')));}
