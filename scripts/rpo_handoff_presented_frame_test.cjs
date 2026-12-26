'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),src=fs.readFileSync(require.resolve('../index.html'),'utf8');
const mesh=src.slice(src.indexOf('function meshTime(at){'),src.indexOf('function handoff(){'));
const handoff=src.slice(src.indexOf('function handoff(){'),src.indexOf('function away(){'));
const playback=src.match(/^function playbackStep\(.*$/m)[0];
const create=new Function('cfg',`
 let {t,limit,phase,extended,passStyle,locked,physicsPending,pendingRunMesh,gap}=cfg,queued=null,message='',closed=0,syncs=0;
 const DT=1/60,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),qb=()=>({x:0,z:0}),frameAt=()=>({rx:[null,null,null,null,{x:gap,z:0}]}),manualQBLocked=()=>locked,pocketClosed=()=>t>=limit,closePocket=()=>closed++,msg=x=>message=x,queueRunMesh=(at,kind)=>{queued={at,kind}};
 ${playback}
 const sync=()=>{syncs++;t=playbackStep(t,1000,1025).at};
 ${mesh}${handoff}
 handoff();return {t,queued,message,closed,syncs};
`);
const f={t:50/60,limit:3,phase:'live',extended:false,passStyle:'rpo',locked:false,physicsPending:false,pendingRunMesh:null,gap:.67};
assert.deepEqual(create(f),{t:50/60,queued:{at:50/60,kind:'handoff'},message:'',closed:0,syncs:0});
assert.equal(create({...f,t:.2}).queued.at,Math.ceil(.35*60)/60);
for(const x of [{t:.86},{extended:true}]){const a=create({...f,...x});assert.match(a.message,/Mesh window closed/);assert.equal(a.queued,null);}
for(const x of [{locked:true},{physicsPending:true},{pendingRunMesh:{at:.4}},{phase:'choose'},{passStyle:'standard'}])assert.deepEqual(create({...f,...x}).queued,null);
const noReach=create({...f,gap:2});assert.match(noReach.message,/No reachable handoff/);assert.equal(noReach.queued,null);
const sack=create({...f,limit:.8});assert.equal(sack.closed,1);assert.equal(sack.queued,null);
assert.equal(create({...f,t:.85}).queued.at,.85);
console.log('RPO uses last presented frame, early and exact deadline accepted; expired, extended, locked, pending, no mesh and pocket guards retained.');
