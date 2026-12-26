'use strict';
const fs=require('fs'),assert=require('assert/strict'),A=require(process.env.BASE_WORKER),B=require('../engine/simulation-worker'),C=require(process.env.SHADOW_WORKER),I=JSON.parse(fs.readFileSync(process.env.ROSTER_INPUTS));
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const get=(s,name)=>{const a=s.split('\n'),i=a.findIndex(l=>l.startsWith('function '+name+'('));assert.ok(i>=0,name);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
const start=html.indexOf('const runConcepts='),end=html.indexOf('\n};',start)+3;
const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+html.slice(start,end)+'\n'+['routeFor','hash32','rng'].map(n=>get(html,n)).join('\n')+';return {runConcepts,routeFor,hash32,rng}')();
const selected=[...new Set(I.map(x=>x.team))].sort().flatMap(team=>I.filter(x=>x.team===team).sort((a,b)=>api.hash32('qb-path-audit:'+team+':'+a.slot+':'+a.k)-api.hash32('qb-path-audit:'+team+':'+b.slot+':'+b.k)).slice(0,2));
assert.equal(selected.length,24);
function input(old,name,dir){
 const x=structuredClone(old),s=x.s,props=api.runConcepts[name],set=['slant','quickout','hitch','slant','check'];
 x.calledRun={name,dir,...props};x.passStyle='rpo';x.protection={slide:0,extra:0};x.hot={};x.aud++;x.protectionChanged=true;s[0]='RPO SLANT';
 s[6]=s[6].map((a,i)=>{let [p,z]=a[0];return api.routeFor(set[i],p,z,i===4?(p<0?-1:1):(p<0?1:-1),s[2],100-Math.round(s[3]),i)});
 return x;
}
let n=0,controls=0;
for(const row of selected)for(const dir of [-1,1]){
 const x=input(row.input,'QB SNEAK',dir),off={...x,scenarioInfo:{...x.scenarioInfo,designedQBSneakPathShadow:false}},on={...x,scenarioInfo:{...x.scenarioInfo,designedQBPathShadow:'QB SNEAK'}};
 const a=A.calculateSimulation(x,null),b=B.calculateSimulation(x,null),c=C.calculateSimulation(on,null);
 assert.deepEqual(B.calculateSimulation(off,null),a);assert.deepEqual(b,c);
 const event={i:-1,result:'QB RUN',gain:0,score:0,end:.12,optionDecision:null,captureRunContacts:true},job=(M,p)=>({kind:'run',timeline:M.packSimulation(p),event});
 assert.deepEqual(B.calculateSimulation(off,job(A,a)),A.calculateSimulation(x,job(A,a)));
 assert.deepEqual(B.calculateSimulation(x,job(B,b)),C.calculateSimulation(on,job(C,c)));n++;
 for(const name of ['QB DRAW','QB POWER','QB SWEEP']){
 const y=input(row.input,name,dir),pa=A.calculateSimulation(y,null),pb=B.calculateSimulation(y,null);assert.deepEqual(pa,pb);
 const e={...event,end:Math.min(.45,pa.limit*.7)},j={kind:'run',timeline:A.packSimulation(pa),event:e};
 assert.deepEqual(B.calculateSimulation(y,j),A.calculateSimulation(y,j));controls++;
 }
}
console.log(JSON.stringify({standaloneSneaks:n,exactOptOut:n,exactPriorShadow:n,exactUnrelatedQBControls:controls}));
