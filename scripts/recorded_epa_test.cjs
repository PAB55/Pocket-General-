'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{ep,record,halfRemaining}=require('../engine/recorded-epa.js');
const {predict}=require('./train_game_ep.cjs');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const a=html.indexOf('function epKey('),b=html.indexOf('\nfunction epaFmt(',a);
const {epaTransition,calculateRecordedEPA,arcadeEP}=new Function('window','const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+html.slice(a,b)+';return {epaTransition,calculateRecordedEPA,arcadeEP}')({PGRecordedEPA:{record}});
const state=(down,need,spot,quarter=2,seconds=220)=>({down,need,spot,clock:{quarter,seconds}});
const play=(result,gain=0,end=4,extra={})=>({result,gain,end,...extra});
function check(e,s,expectedNext,points){
 const r=calculateRecordedEPA(e,s);assert.equal(r.points,points);
 assert.deepEqual(r.next,expectedNext);
 const before=ep(s.down,s.need,s.spot,halfRemaining(s.clock));
 assert.equal(r.before,before);
 if(expectedNext){const {d,n,p,sign}=expectedNext;assert.equal(r.value,points+sign*ep(d,n,p,r.halfAfter)-before);}
 else assert.equal(r.value,points-before);
 return r;
}
const at=(d,n,p,sign=1)=>({d,n,p,sign});
const s=state(2,8,30);
const incomplete=check(play('INCOMPLETE'),s,at(3,8,30),0);
const catch3=check(play('COMPLETE',3),s,at(3,5,33),0);
assert.ok(catch3.value>incomplete.value);
check(play('SACK',-8),s,at(3,16,22),0);
check(play('INTERCEPTION',0,8,{returnEnd:{z:12}}),s,at(1,10,58,-1),0);
check(play('INTERCEPTION',0,8,{returnTD:true}),s,at(1,10,25),-7);
check(play('HANDOFF',5),state(3,5,95),at(1,10,25,-1),7);
check(play('SACK',-5),state(4,2,5),at(1,10,35,-1),-2);
check(play('PUNT'),state(4,2,75),at(1,10,20,-1),0);
check(play('FIELD GOAL',0,4,{good:true}),state(4,2,75),at(1,10,25,-1),3);
check(play('FIELD GOAL',0,4,{good:false}),state(4,2,75),at(1,10,32,-1),0);
assert.equal(check(play('QB RUN',0,2.8),state(4,2,55,4,3),null,0).expired,true);
const period=check(play('COMPLETE',2,2.8),state(2,5,55,1,3),at(3,3,57),0);assert.equal(period.halfAfter,900);
assert.equal(calculateRecordedEPA(play('INCOMPLETE'),state(1,10,25,5,30)),null);
assert.equal(calculateRecordedEPA(play('INCOMPLETE',0,NaN),s),null);
assert.equal(calculateRecordedEPA(play('INTERCEPTION'),s),null);
const later=check(play('INCOMPLETE'),state(2,8,30,2,8),at(3,8,30),0);
assert.notEqual(later.before,incomplete.before);
const ma=html.indexOf('function migrateEPAStats('),mb=html.indexOf('function migrateCampaignEPA(',ma);
const migrate=new Function(html.slice(ma,mb)+';return migrateEPAStats')();
const old={epaSchema:'v2',epaCount:2,epaSum:3,epaEmpirical:1,legacyEPA:{count:1,sum:2,empirical:0},passYds:40};
migrate(old);assert.equal(old.epaSchema,'v3');assert.equal(old.epaSum,0);assert.equal(old.passYds,40);
assert.deepEqual(old.legacyEPAv2,{count:2,sum:3,empirical:1});assert.equal(old.legacyEPA.sum,2);
old.epaCount=1;old.epaSum=1.4;migrate(old);assert.equal(old.epaSum,1.4);
const aRead=calculateRecordedEPA(play('COMPLETE',3,4,{score:0,prob:.01}),s);
const bRead=calculateRecordedEPA(play('COMPLETE',3,4,{score:200,prob:.99}),s);
assert.deepEqual(aRead,bRead);
console.log('Recorded EPA: transitions, clock, no grade input, and fail-closed checks passed');
if(process.argv[2]){
 const rows=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),m={all:[0,0,0],retained:[0,0,0],turnover:[0,0,0]};
 for(const [, ,x,y,sign,label] of rows){
  const ex=ep(...x),ey=ep(...y);if(ex===null||ey===null)continue;
  const est=sign*ey-ex, baseline=sign*arcadeEP(...y)-arcadeEP(...x);
  for(const group of [m.all,sign===1?m.retained:m.turnover]){group[0]++;group[1]+=(est-label)**2;group[2]+=(baseline-label)**2;}
 }
 const report=Object.fromEntries(Object.entries(m).map(([k,[n,v,b]])=>[k,{n,trainedRMSE:Math.sqrt(v/n),arcadeRMSE:Math.sqrt(b/n)}]));
 assert.ok(report.all.n>10000&&report.turnover.n>300);
 for(const {trainedRMSE,arcadeRMSE} of Object.values(report))assert.ok(trainedRMSE<arcadeRMSE);
 console.log(JSON.stringify(report,null,2));
}
if(process.argv[3]){
 const {weights}=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
 for(let p=1;p<=99;p++)for(let d=1;d<=4;d++)for(const n of [1,Math.min(8,100-p),100-p])for(const half of [0,6,120,550,1800]){
  const expected=predict({spot:p,down:d,need:n,half,offTO:0,defTO:0,home:0,indoor:0,retractable:0},weights);
  assert.ok(Math.abs(ep(d,n,p,half)-expected)<1e-12);
 }
 console.log('5,940 runtime / training inference parity cases passed');
}
