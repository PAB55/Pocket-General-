'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..'),s=fs.readFileSync(root+'/index.html','utf8'),old=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):s;
function get(src,n){const l=src.split('\n'),i=l.findIndex(x=>x.startsWith('function '+n+'('));assert(i>=0,n);return l[i].endsWith('}')?l[i]:l.slice(i,l.findIndex((x,k)=>k>i&&x==='}')+1).join('\n');}
function load(src,newer){return new Function('const cl=(v,l,h)=>Math.max(l,Math.min(h,v)),cognitiveRating=(p,k)=>p.attrs[k]??75;\n'+['deepCount','manScheme','opponentDefensiveTraits',...(newer?['specialtyPersonnelNote']:[])].map(n=>get(src,n)).join('\n')+'\nreturn {traits:opponentDefensiveTraits'+(newer?',note:specialtyPersonnelNote':'')+'};')();}
const a=load(old,false),b=load(s,true),positions=['EDGE','EDGE','DT','DT','LB','LB','LB','CB','CB','S','S'],club={depth:positions.map((_,i)=>String(i)),roster:positions.map((pos,i)=>({id:String(i),pos,attrs:{defense:70+i,rush:72+i,coverageRecognition:74+i}}))};
const cv=t=>t.cv.map(p=>p.position),ru=t=>t.ru.map(p=>p.position),getTrait=(scheme,rush=4)=>b.traits(club,scheme,rush,11-rush,'BUF',true);
for(const [scheme,rush] of [['Cover 1',4],['Cover 2',4],['Cover 3',4],['Cover 4',4],['Cover 2 Man',4],['Cover 0 blitz',6],['Cover 6',5],['Cover 9',5],['Tampa 2',4],['Cover 1 Robber',4]]){
 assert.deepEqual(getTrait(scheme,rush),a.traits(club,scheme,rush,11-rush,'BUF'));
}
const l=getTrait('Cover 6'),r=getTrait('Cover 9'),sim=getTrait('Cover 3 Sim Pressure');
assert.deepEqual(cv(l).slice(4),['S','S','CB']);assert.equal(cv(r)[3],'CB');assert.deepEqual(cv(r).slice(4),['CB','S','S']);assert.deepEqual(ru(sim),['DT','DT','EDGE','LB']);assert.equal(cv(sim)[0],'EDGE');
for(const name of ['Cover 6','Cover 9']){
 const before=a.traits(club,name,4,7,'BUF'),after=getTrait(name);
 const changed=after.cv.map((v,i)=>v.id!==before.cv[i].id?i:-1).filter(i=>i>=0);
 assert.deepEqual(changed,name==='Cover 6'?[4,6]:[0,3]);assert.deepEqual(after.ru,before.ru);
}
for(const t of [l,r,sim])assert.equal(new Set(t.ru.concat(t.cv).map(p=>p.id)).size,11);
const injury=structuredClone(club);injury.roster[0].injury={weeks:2};
assert.deepEqual(b.traits(injury,'Cover 3 Sim Pressure',4,7,'BUF',true),a.traits(injury,'Cover 3 Sim Pressure',4,7,'BUF'));
const corrupt=structuredClone(club);corrupt.depth[1]=corrupt.depth[0];
assert.deepEqual(b.traits(corrupt,'Cover 3 Sim Pressure',4,7,'BUF',true),a.traits(corrupt,'Cover 3 Sim Pressure',4,7,'BUF'));

const noted=b.note({rush:4,defensiveTraits:sim},'Cover 3 Sim Pressure');assert.match(noted,/Dropping edge: EDGE · second-level rusher: LB · inside rush: DT \/ DT/);
assert.match(b.note({rush:4,defensiveTraits:l},'Cover 6'),/Half-field defender: S · inside quarter: S · outside quarter: CB/);assert.match(b.note({rush:4,defensiveTraits:r},'Cover 9'),/half-side underneath: CB/);assert.match(b.note({rush:4,defensiveTraits:getTrait('Tampa 2')},'Tampa 2'),/Middle runner: LB/);assert.match(b.note({rush:4,defensiveTraits:getTrait('Cover 1 Robber')},'Cover 1 Robber'),/Intermediate robber: S/);assert.equal(b.note({rush:4,defensiveTraits:sim,tracking:{}},'Cover 3 Sim Pressure'),'');assert.equal(b.note({rush:5,defensiveTraits:sim},'Cover 3 Sim Pressure'),'');
console.log('Specialty roles: existing six/core and non-four-rush exact; minimal Cover6/9 swaps, true simulated-pressure EDGE/LB/DT assignments, injury fallback and modeled review evidence.');
