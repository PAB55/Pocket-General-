'use strict';
// Comparative lower-limb overlap proxy on actual V146 causal grounded rig.
const assert=require('node:assert/strict'),path=require('path'),T=require('../engine/engine2-timeline'),W=require('../engine/simulation-worker'),G=require('../engine/tactical-locomotion'),F=require('../engine/engine2-ground-contacts'),B=require('../engine/engine2-live-preview'),M=require('../engine/engine2-players3d'),S=require('../engine/engine2-skinned-quarterback'),team=require('../engine/engine2-skinned-team'),R=require('../engine/engine2-resident-mesh');
const base=process.argv[2];if(!base)throw Error('Pass exact V146 baseline checkout');const oldS=require(path.join(base,'engine/engine2-skinned-quarterback'));
const a=team.createFrame(S,M).assets,o=a.map(v=>oldS.asset(M,v.variant,v.lod)),frame=R.createFrame(),project=(x,z,w,h,c)=>{const u=(c.top-z)/c.depth,den=1-.32*Math.max(-.5,Math.min(1.15,u)),v=.68*u/den;return {x:w/2+x*((w-4)/(160/3))*(.83+.17*v),y:h*v,scale:.70/den}};
const clips=[...Array.from({length:8},(_,i)=>[T.demoInput(i%3-1,550114+i),{kind:'render-pass-timeline',receiver:1,type:'touch',releaseTick:82}]),...['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].flatMap(run=>[-1,1].map(direction=>[T.demoRunInput(run,direction,443011),{kind:'render-run-timeline'}]))];
function points(mesh,side,shoe){
 const bone=(shoe?5:4)+6*side;
 return Array.from({length:mesh.vertices.length/S.stride},(_,i)=>mesh.vertices.slice(i*S.stride,(i+1)*S.stride)).filter(v=>shoe?v[7]===bone&&v[9]===1&&(v[6]===6||v[6]===11):v[6]===14&&(v[7]===bone||v[8]===bone));
}
const sets=[o,a].map(assets=>assets.map(mesh=>[false,true].map(shoe=>[points(mesh,0,shoe),points(mesh,1,shoe)])));
const transform=(tex,i,v)=>{let x=team.readAffine(tex,i,v[7],v.slice(0,3)),y=team.readAffine(tex,i,v[8],v.slice(0,3));return x.map((n,j)=>n*v[9]+y[j]*v[10]);};
function bounds(pts){return [0,1,2].map(j=>[Math.min(...pts.map(p=>p[j])),Math.max(...pts.map(p=>p[j]))]);}
function overlap(a,b){
 const ds=a.map((v,j)=>Math.min(v[1],b[j][1])-Math.max(v[0],b[j][0]));
 return ds.every(v=>v>0)?Math.min(...ds):0;
}
let poses=0,steps=0,minimum=[Infinity,Infinity],clearance=[[],[]],calfOverlap=[[],[]],shoeOverlap=[[],[]];
for(const [input,job] of clips){
 const raw=W.calculateSimulation(input,job),clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),xy=clip.createPose(),read=t=>{clip.sampleInto(t,xy);return clip.entities.map((_,i)=>({x:xy[i*2],z:xy[i*2+1]}))},roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx'),track=G.createTrack(roles,read,null,true),feet=F.create(roles,read,track);
 for(let k=0;k<=Math.floor(clip.limit*12);k++){
  const t=k/12,pts=read(t),m=track(t),f=feet(t),pose=i=>({pace:m[i].pace,run:Math.min(1,m[i].pace/8.5),heading:{x:m[i].x,z:m[i].z},plant:m[i].plant,armGuard:0});
  const players=pts.slice(1).map((p,j)=>({p,d:clip.entities[j+1].team==='defense',l:['OL','RUSH'].includes(clip.entities[j+1].role),i:j,pose:pose(j+1)}));
  const v=B.frame(pts[0],pose(0),players,{offense:{},defense:{}},t,null,true,false,m.map((x,i)=>({...x,footLock:f[i]})));
  const b=R.buildInto(frame,v,M,384,400,{top:v.xy[1]+40,depth:72},project,S,team),pal=b.teamSkin;
  for(let i=0;i<22;i++){
   const g=pal.actors[i];if(g<0)continue;poses++;
   for(let arm=0;arm<2;arm++){
    const [calves,shoes]=sets[arm][g].map(s=>s.map(group=>group.map(v=>transform(pal.matrixTexture,i,v))));
    for(const side of shoes)for(const p of side){minimum[arm]=Math.min(minimum[arm],p[1]);assert(p.every(Number.isFinite)&&p[1]>=-1e-5);steps++;}
    const sb=shoes.map(bounds),cb=calves.map(bounds);
    shoeOverlap[arm].push(overlap(...sb));calfOverlap[arm].push(overlap(...cb));
    clearance[arm].push(sb[1][0][0]-sb[0][0][1]);
   }
  }
 }
}
function stat(x){x.sort((a,b)=>a-b);return {n:x.length,min:x[0],p50:x[Math.floor(x.length*.5)],p95:x[Math.floor(x.length*.95)],max:x.at(-1),over025:x.filter(v=>v>.025).length};}
console.log({poses,steps,minimum,shoeOverlap:shoeOverlap.map(stat),calfOverlap:calfOverlap.map(stat),lateralSeparation:clearance.map(stat)});
