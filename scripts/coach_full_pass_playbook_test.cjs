'use strict';
// Human Coach and modeled opponent catalog must use the same normal route library.
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.join(__dirname,'..'),source=fs.readFileSync(root+'/index.html','utf8'),worker=fs.readFileSync(root+'/engine/simulation-worker.js','utf8'),lines=source.split('\n');
const routeStart=lines.findIndex(l=>l.startsWith('const routeSets=')),routeEnd=lines.findIndex(l=>l.startsWith('Object.assign(routeSets,')),start=lines.findIndex(l=>l.startsWith('const coachFeaturedCalls=')),end=lines.findIndex(l=>l.startsWith('function coachCallPass('));
const catalog=[lines.find(l=>l.startsWith('const extraConcepts=')),lines.find(l=>l.startsWith('const conceptNames=')),lines.slice(routeStart,routeEnd+1).join('\n'),lines.find(l=>l.startsWith('function conceptFamily(')),lines.slice(start,end).join('\n')].join('\n');
const build=new Function('allowed','role','phase','backfield',`
 let menu=[],called=[],messages=[],opens=0;
 const hasCoachControls=()=>allowed,activeCoachRole=()=>role,setPlayMenu=x=>{if(x)opens++},adjustButtons=x=>menu=x,msg=x=>messages.push(x),preControls=()=>called.push('BACK'),coachCallPass=x=>called.push(x),canProtect=()=>backfield!==false,callSpecialPass=x=>called.push(x);
 `+catalog+`\nreturn {coachPassMenu,coachPassFamilyMenu,coachPassFamilyCalls,coachPassCalls,coachFeaturedCalls,routeSets,conceptFamily,labels:()=>menu.map(x=>x[0]),press:s=>menu.find(x=>x[0]===s)[1](),called,messages,opens:()=>opens};`);
const h=build(true,'both','pre'),declaration=worker.split('\n').find(l=>l.startsWith(' const cpuCoachPassMenus=')),cpu=JSON.parse(declaration.trim().slice('const cpuCoachPassMenus='.length,-1));
assert.equal(h.coachPassCalls.length,32);assert.equal(new Set(h.coachPassCalls).size,32);
assert.deepEqual(new Set(h.coachPassCalls),new Set(Object.keys(h.routeSets)));
let all=[];
h.coachPassMenu();assert.deepEqual(h.labels(),[...h.coachFeaturedCalls,'QUICK CONCEPTS · 12','INTERMEDIATE CONCEPTS · 10','DEEP CONCEPTS · 10','RB SCREEN','BACK']);
for(const [family,pol,n] of [['quick','quick',12],['intermediate','balanced',10],['deep','vertical',10]]){
 h.press(family.toUpperCase()+' CONCEPTS · '+n);const names=h.labels().slice(0,-1);
 assert.equal(names.length,n);assert.deepEqual(new Set(names),new Set(cpu[pol].map(v=>v.name)));
 for(const item of cpu[pol])assert.deepEqual(h.routeSets[item.name],item.routes);
 for(const name of names){h.press(name);all.push(name);}
 h.press('BACK TO PASS PLAYBOOK');assert(h.labels().includes('BACK'));
}
assert.equal(new Set(all).size,32);assert.deepEqual(h.called,all);
h.coachPassMenu();h.press('RB SCREEN');assert.equal(h.called.at(-1),'screen');
const coach=build(true,'coach','pre',true);coach.coachPassMenu();assert(coach.labels().includes('RB SCREEN'));coach.press('RB SCREEN');assert.deepEqual(coach.called,['screen']);
const noBack=build(true,'both','pre',false);noBack.coachPassMenu();assert(!noBack.labels().includes('RB SCREEN'));
for(const phase of ['live','choose','post']){const g=build(true,'both',phase);g.coachPassMenu();g.coachPassFamilyMenu('quick');assert.equal(g.opens(),0);}
for(const [allowed,role] of [[false,'both'],[true,'qb']]){const g=build(allowed,role,'pre');g.coachPassMenu();g.coachPassFamilyMenu('quick');assert.equal(g.opens(),0);}
const invalid=build(true,'both','pre');invalid.coachPassFamilyMenu('unsupported');assert.deepEqual(invalid.labels(),[]);assert.deepEqual(invalid.coachPassFamilyCalls('unsupported'),[]);
console.log('32 human call buttons, 12/10/10 families, exact CPU route parity, featured and back, QB/live ownership guards');
