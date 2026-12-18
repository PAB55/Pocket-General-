'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..');
const get=(src,name)=>src.match(new RegExp('^function '+name+'\\([\\s\\S]*?^}', 'm'))[0];
const worker=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
for(const name of ['rolloutRolesAt','scrambleBreakDelay','scrambleTarget','scrambleRoles'])
 assert.equal(get(html,name),get(worker,name),name);
const run=new Function(`
 let ids=[0,1,2,3,4],extra=0,side=1,calls=0;
 const isBlocker=i=>(i===4&&extra>=1)||(i===2&&extra>=2);
 const scrambleRoles=(a,i,s,p)=>({serial:++calls,a,i,s,p});
 ${get(worker,'rolloutRolesAt')}
 const first={rx:[1,2,3,4,5]},second={rx:[3,4,5,6,7]},memo={};
 const initial=rolloutRolesAt(first,true,memo);
 const cached=rolloutRolesAt(first,true,memo);
 const fresh=rolloutRolesAt(second,true,memo);
 side=-1;extra=2;
 const next=rolloutRolesAt(first,false,{});
 const ui=rolloutRolesAt(first,false);
 return {same:initial===cached,newAnchor:fresh!==initial,calls,next,ui};
 `)();
assert(run.same&&run.newAnchor&&run.calls===4);
assert.deepEqual(run.next.i,[0,1,3]);
assert.equal(run.next.s,-1);assert.equal(run.next.p,false);
assert.deepEqual(run.ui.i,run.next.i);assert.equal(run.ui.serial,4);
assert(worker.includes('const rollMemo=extended&&side!==0?{}:null;'));
console.log('Browser/worker parity, fixed-anchor memoization, new-play invalidation and uncached UI lookup passed.');
