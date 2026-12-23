'use strict';
// Research-only paired counterfactual audit; does not modify gameplay or select using future outcomes.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'),browser=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js');
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),P=(x,z)=>({x,z}),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function extract(source,name){
 const lines=source.split('\n'),i=lines.findIndex(x=>x.startsWith('function '+name+'('));
 assert(i>=0,name);const end=lines[i].endsWith('}')?i:lines.findIndex((x,j)=>j>i&&x==='}');assert(end>=i,name);return lines.slice(i,end+1).join('\n');
}
for(const name of ['rolloutDistance','rolloutBrakingDistance','rolloutArc','pocketEscapeDirection'])assert.equal(extract(source,name),extract(browser,name),'browser/worker parity: '+name);
const legacy=new Function('cl','P','dist',"const scenarioInfo={playerRollout:true},PROFILES={QB:[0,0,0,0,0,0,7.2]},selectedQB='QB';"+['rolloutDistance','rolloutBrakingDistance','rolloutArc','pocketEscapeDirection'].map(n=>extract(source,n)).join('\n')+'\nreturn pocketEscapeDirection;')(cl,P,dist);
// Rejected hypothesis: weighting late clearance and longer extrapolation improves automatic roll direction.
function candidate(q,frame,previous){
 return [-1,1].map(dir=>{
  let worst=Infinity,late=Infinity,average=0;
  for(const u of [.15,.3,.45,.6,.85,1.2]){
   const speed=7.2*.94,run=speed/24,lat=u<run?12*u*u:speed*(u-run)+12*run*run;
   const pos=P(q.x+dir*lat,q.z-.78*Math.sin(Math.PI*cl(u/.95,0,1))+Math.min(4,.5*7*Math.max(0,u-.55)**2));
   let gap=Infinity;
   for(const [i,d] of frame.ru.entries()){
    const old=previous.ru[i],dx=d.x-old.x,dz=d.z-old.z,scale=Math.min(1,8*.12/Math.max(1e-6,Math.hypot(dx,dz)))/.12,h=Math.min(.55,u);
    const p=P(d.x+dx*scale*h,d.z+dz*scale*h),blocked=frame.ol.some(b=>dist(b,d)<1.55&&dist(b,pos)<dist(d,pos));
    gap=Math.min(gap,dist(pos,p)+(blocked?.4:0));
   }
   worst=Math.min(worst,gap);if(u>=.45)late=Math.min(late,gap);average+=Math.min(gap,5)/6;
  }
  return {dir,score:worst*.45+late*.8+average*.25};
 }).sort((a,b)=>b.score-a.score)[0].dir;
}
function fixture(i,start){
 const b={s:['ROLL','2nd',8,40,3.4,i%4===0?'Cover 1':i%4===1?'Cover 0 blitz':'Cover 3',[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:i%6,rush:4},seedPlay:start+i,hot:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'QB',PROFILES:{QB:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:Array(5).fill(i%2?-.45:.15),opponentPressure:1,campaign:false};
 if(i%4===1){b.scenarioInfo.rush=6;b.s[7]=b.s[7].slice(0,5);}
 return b;
}
function audit(start=443011,count=16){
 assert(Number.isSafeInteger(start)&&start>=0);assert(Number.isSafeInteger(count)&&count>0&&count<=256);
 const rows=[];let skipped=0;
 for(let i=0;i<count;i++){
  const b=fixture(i,start),open=worker.calculateSimulation(b);
  // Late stress timing uses baseline contact only to schedule the shared intervention, never to select its direction.
  const ex=Math.floor(Math.min(1.7+(i%3)*.25,open.limit-.20)*60)/60;
  if(ex<.6){skipped++;continue;}
  const frameIndex=Math.round(ex*60),f=open.sim[frameIndex],p=open.sim[Math.max(0,frameIndex-7)],q=P(0,-5-2.1*(1-Math.exp(-ex*3)));
  const a=legacy(q,f,true,p),d=candidate(q,f,p);
  assert([-1,1].includes(a));assert([-1,1].includes(d));
  const run=side=>{
   const r=worker.calculateSimulation({...b,extended:true,ex,side,scenarioInfo:{...b.scenarioInfo,playerRollout:true}});
   assert.deepEqual(r.sim.slice(0,frameIndex+1),open.sim.slice(0,frameIndex+1),'no pre-command changes');
   assert(r.limit>=ex,'live intervention cannot end before command');return r.limit;
  };
  rows.push({seed:b.seedPlay,scheme:b.s[5],ex,legacy:a,candidate:d,left:run(-1),right:run(1),base:open.limit});
 }
 const end=(r,k)=>r[k]<0?r.left:r.right,agg=k=>({totalLiveSeconds:rows.reduce((t,r)=>t+end(r,k)-r.ex,0),secondReads:rows.filter(r=>end(r,k)>r.ex+.6).length,blitzSecondReads:rows.filter(r=>r.scheme==='Cover 0 blitz'&&end(r,k)>r.ex+.6).length});
 return {scope:'Synthetic paired stress test; second read defined as live at +0.60 seconds, not necessarily an open receiver. No NFL calibration or prospective performance claim.',start,count,skipped,changedDirections:rows.filter(r=>r.legacy!==r.candidate).length,legacy:agg('legacy'),candidate:agg('candidate'),rows};
}
if(require.main===module)console.log(JSON.stringify(audit(Number(process.argv[2]??443011),Number(process.argv[3]??16)),null,2));
module.exports={audit};
