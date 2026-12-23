const fs=require('fs'),path=require('path'),root=require('node:path').resolve(process.argv[2]||require('node:path').join(__dirname,'..'));
const W=require(root+'/engine/simulation-worker'),T=require(root+'/engine/engine2-timeline');
const lab=require(root+'/scripts/diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require(root+'/scripts/physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
const agg={},tops=[],rows=[];let cases=0;
function audit(r,meta){
 const stride=44,limit=r.limit,hz=r.hz,count=r.positions.length/stride;cases++;
 const get=(k,j)=>[r.positions[k*stride+2*j],r.positions[k*stride+2*j+1]];
 const group=(role,when)=>agg[role+':'+when]??={intervals:0,over14:0,over20:0,over60acc:0,over150acc:0,peakSpeed:0,peakAcc:0,axis2:0,moving:0};
 for(let j=0;j<22;j++){let prevV=null,role=r.entities[j].role;
  for(let k=1;k<count;k++){
   const time=Math.min(k/hz,limit),dt=time-(k-1)/hz;if(dt<1/hz-1e-6)break; // exclude fractional terminal frame
   const a=get(k-1,j),b=get(k,j),v=[(b[0]-a[0])*hz,(b[1]-a[1])*hz],speed=Math.hypot(...v);
   const ac=prevV?Math.hypot(v[0]-prevV[0],v[1]-prevV[1])*hz:0;
   const when=r.play?.mesh!=null?(time>=r.play.mesh?'afterMesh':'beforeMesh'):r.play?.release!=null?(time>=r.play.arrival?'afterArrival':time>=r.play.release?'inFlight':'beforeRelease'):'pre';
   const m=group(role,when);m.intervals++;m.peakSpeed=Math.max(m.peakSpeed,speed);m.peakAcc=Math.max(m.peakAcc,ac);m.over14+=speed>14;m.over20+=speed>20;m.over60acc+=ac>60;m.over150acc+=ac>150;
   if(speed>2){m.moving++;m.axis2+=Math.min(Math.abs(v[0]),Math.abs(v[1]))/speed<Math.sin(Math.PI/90);}
   if(speed>14||ac>150){const item={...meta,role,when,j,k,time,dt,a,b,v,prevV,speed,acc:ac,events:r.play,limit};tops.push(item)}
   prevV=v;
  }
 }
 rows.push({meta,play:r.play,limit});
}
for(let i=0;i<60;i++){
 const q=lab.scenario('trajectory-audit-Dec23:'+i,true),cover=covers[i%6];
 for(const dir of [-1,0,1]){
  const v=lab.input(q,cover);if(dir){v.extended=true;v.ex=1.05;v.side=dir;v.scenarioInfo.playerRollout=true;}
  audit(W.calculateSimulation(v,{kind:'render-timeline'}),{i,dir,cover,kind:'pre',spot:q.spot,seed:v.seedPlay});
  for(const k of [0,1]){
   const job={kind:'render-pass-timeline',receiver:(i+k*2)%5,type:['bullet','touch','lob'][(i+k)%3],releaseTick:dir?90+k*24:65+k*40};
   try{audit(W.calculateSimulation(v,job),{i,dir,cover,kind:'pass',spot:q.spot,seed:v.seedPlay,job});}catch(e){rows.push({error:e.message,i,dir,job});}
  }
 }
}
for(let i=0;i<12;i++)for(const name of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const dir of [-1,1]){
 const v=T.demoRunInput(name,dir,552991+i);audit(W.calculateSimulation(v,{kind:'render-run-timeline'}),{i,dir,kind:'run',name,seed:v.seedPlay});
}
const rowsErr=rows.filter(r=>r.error);
console.log(JSON.stringify({cases,errors:rowsErr.length,errorTypes:Object.fromEntries([...new Set(rowsErr.map(r=>r.error))].map(e=>[e,rowsErr.filter(r=>r.error===e).length])),agg,topsSpeed:tops.sort((a,b)=>b.speed-a.speed).slice(0,35),topsAcc:tops.sort((a,b)=>b.acc-a.acc).slice(0,35),results:rows.reduce((a,r)=>(a[r.play?.result||'pre']=(a[r.play?.result||'pre']||0)+1,a),{})},null,2))
