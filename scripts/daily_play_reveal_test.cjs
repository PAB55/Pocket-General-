'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),lines=source.split('\n');
function get(n){const i=lines.findIndex(x=>x.startsWith('function '+n+'(')),j=lines.findIndex((x,k)=>k>i&&x.startsWith('}'));if(i<0||j<0)throw Error(n);return lines.slice(i,j+1).join('\n');}
const reveal=new Function(get('recordedCatchHeight')+';'+get('dailyPlayReveal')+';return dailyPlayReveal;')(),pose=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+get('eventPose')+';return eventPose;')();
const pass={name:'WR1',route:'OUT',type:'bullet',release:1.75},base={result:'COMPLETE',gain:12,spot:40,need:10,yac:4,coverage:'Cover 3',variant:'BASE',concept:'FLOOD',actual:pass,best:{...pass,name:'TE'}};
assert.equal(reveal(base,{}).outcome,'COMPLETE');assert.equal(reveal(base,{}).detail,'+12 yd · 4 YAC · First down');assert.equal(reveal({...base,spot:90},{}).outcome,'TOUCHDOWN');
assert.equal(reveal({...base,result:'INTERCEPTION',gain:0},{returnTD:true}).outcome,'PICK SIX');assert.equal(reveal({...base,result:'SACK',deadReason:'SAFETY',actual:null},{}).outcome,'SAFETY');assert.equal(reveal({...base,result:'INCOMPLETE',passContact:{kind:'tip',rusher:true,nearLine:true}},{}).outcome,'BATTED PASS');assert.equal(reveal({...base,result:'INCOMPLETE',passContact:{kind:'tip',rusher:false}},{}).outcome,'PASS DEFLECTED');
assert.equal(reveal({...base,best:null,reference:pass},{}).recommendationLabel,'SAMPLED EARLIER REFERENCE');assert.equal(reveal({...base,best:null,actual:null},{}).recommendation,'No passing recommendation available');
const drop={result:'INCOMPLETE',deadReason:'DROPPED PASS',catchAttempt:{height:2.55}};
assert.equal(reveal({...base,...drop},drop).detail,'High catch attempt');
assert.equal(reveal({...base,...drop},{...drop,catchAttempt:{height:1.14}}).detail,'Low catch attempt');
for(const invalid of [undefined,NaN,-1,1.15,2.30]){
 assert.equal(reveal({...base,...drop},{...drop,catchAttempt:{height:invalid}}).detail,'DROPPED PASS');
}
assert.equal(reveal({...base,...drop},{...drop,offTarget:true}).detail,'Off-target throw');

const noAttempt={...base,result:'INCOMPLETE',gain:0,deadReason:'OFF TARGET · INCOMPLETE'};
for(const nearLine of [true,false])for(const offTarget of [true,false]){
 const tip={kind:'tip',rusher:nearLine,nearLine};
 const r=reveal({...noAttempt,passContact:tip},{offTarget,passContact:tip});
 assert.equal(r.outcome,nearLine?'BATTED PASS':'PASS DEFLECTED');
 assert.equal(r.detail,nearLine?'Batted at the line':'Defender got a hand on it first');
}
assert.equal(reveal(noAttempt,{offTarget:true}).detail,'Off-target throw');
assert.equal(reveal({...noAttempt,deadReason:'NO REACHABLE CATCH · TIMING / TRAJECTORY'},{offTarget:false}).detail,'NO REACHABLE CATCH · TIMING / TRAJECTORY');
assert.equal(reveal({...base,...drop},{...drop,offTarget:false,catchAttempt:{height:2.18,separation:5.2,reach:.73}}).detail,'DROPPED PASS');
const tipped={kind:'tip',rusher:false,nearLine:false};
assert.equal(reveal({...base,passContact:tipped},{offTarget:true,tipRecovery:{secured:true,offense:true}}).detail,'+12 yd · 4 YAC · First down');
assert.equal(reveal({...base,result:'INTERCEPTION',gain:0,passContact:tipped},{offTarget:true,returnYards:9,tipRecovery:{secured:true,offense:false}}).detail,'9 return yd');

const e={i:0,result:'COMPLETE',release:1,catchAt:2,end:3,deadReason:'TACKLED',runFrames:[{}]};
assert.equal(pose(e,.9,'qb',-1,7).throwBlend,0);assert.ok(pose(e,1.1,'qb',-1,7).throwBlend>.9);assert.equal(pose(e,1.1,'rx',1,7).throwBlend,0);assert.equal(pose(e,2,'rx',0,7).catchBlend,1);assert.ok(pose(e,2.85,'rx',0,7).tackle>0);assert.equal(pose(e,3,'rx',0,7).tackle,1);
assert.ok(source.includes("if(mode==='daily')appendDailyReveal(el,r,e);"));assert.ok(source.includes('t=e.end;quickReview(e);'));assert.ok(source.includes("sessionStats.snaps===5"));
console.log('Daily reveal, event animation and final-frame assertions passed.');
