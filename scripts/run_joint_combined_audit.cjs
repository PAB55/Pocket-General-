'use strict';
const fs=require('fs'),assert=require('assert/strict'),A=require(process.env.BASE_WORKER||'/tmp/pga-run-block-base.js'),B=require('../engine/simulation-worker');
const inputs=JSON.parse(fs.readFileSync(process.argv[2]||'/workspace/scratch/09c953b35b41/pg-v103-run-audit/actual-inputs.json','utf8'));
const enabled=['INSIDE ZONE','DUO','OUTSIDE ZONE','TOSS','SWEEP','POWER','COUNTER','PIN & PULL'],group={},rows=[],severe=[],firstLevel={};
const empty=()=>({n:0,gain:0,negative:0,explosive20:0,failed:0,meshSum:0,blocks:0,blockSamples:0,contacts:0,badContacts:0,maxJump:0,deep:0,deepPairs:{}});
const coordinates=(r,j,i)=>({x:r.positions[j*44+i*2],z:r.positions[j*44+i*2+1]});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function measure(r,agg,dir){
 const m=r.play.mesh,N=r.positions.length/44;agg.n++;agg.gain+=r.play.gain;agg.negative+=r.play.gain<0;agg.explosive20+=r.play.gain>=20;agg.failed+=m===null;agg.meshSum+=m??0;
 const side=(j,a,b)=>{const A=r.entities[a],B=r.entities[b];if(A.team!==B.team)return null;return (m===null||j/60<m?'pre':'carry')+'/'+(A.role==='OL'&&B.role==='OL'?'OL-OL':A.role==='RB'||B.role==='RB'?'RB-'+(A.role==='RB'?B.role:A.role):A.role==='OL'||B.role==='OL'?'OL-other':A.team==='defense'?'DEF-'+(A.role===B.role?A.role:'mixed'):A.role+'-'+B.role)};
 const deep={};let min=Infinity,worst=null;
 for(let j=0;j<N;j++)for(let a=0;a<22;a++){
  if(j>0){let d=dist(coordinates(r,j,a),coordinates(r,j-1,a));agg.maxJump=Math.max(agg.maxJump,d);}
  for(let b=a+1;b<22;b++){
   const k=side(j,a,b);if(!k)continue;
   let d=dist(coordinates(r,j,a),coordinates(r,j,b));min=Math.min(min,d);if(d<.35){deep[k]=(deep[k]||0)+1;agg.deep++;agg.deepPairs[k]=(agg.deepPairs[k]||0)+1;if(!worst||d<worst.d)worst={d,j,a,b,k};}
  }
 }
 // Same rusher/OL geometric pairs as the actual premesh trajectory. No fabricated assignment credit:
 // nearest opponent used as descriptive leverage geometry, not a claim of actual contact.
 const at=m===null?Math.min(N-1,45):Math.max(0,Math.min(N-1,Math.floor(m*60)-1));
 let leverage=0,close=0,lateral=0;
 for(let a=6;a<=10;a++){
   const p=coordinates(r,at,a),o=coordinates(r,0,a);lateral+=(p.x-o.x)*dir;
   const rs=r.entities.map((e,i)=>e.role==='RUSH'?i:-1).filter(i=>i>=0),opp=rs.reduce((best,i)=>best<0||dist(p,coordinates(r,at,i))<dist(p,coordinates(r,at,best))?i:best,-1);
   if(opp>=0&&dist(p,coordinates(r,at,opp))<=1.95){close++;leverage+=(p.x-coordinates(r,at,opp).x)*dir;}
 }
 for(let k=0;k<r.blocks.length;k++){
   const j=Math.min(N-1,Math.round((m+k/60)*60)),row=r.blocks[k]||[];agg.blocks+=row.length;agg.blockSamples++;
   for(let [a,b] of row){agg.contacts++;if(dist(coordinates(r,j,a),coordinates(r,j,b))>1.70001)agg.badContacts++;}
 }
 return {deep,min,worst,lateral:lateral/5,close,leverage};
}
let controls=0,meshChanged=0,changed=0,flagsOff=0,n=0;
for(const {input:v,team} of inputs){
 const cn=v.calledRun.name,dir=v.calledRun.dir,side=Math.sign(v.preState?.rx[4]?.x||v.s[6][4][0][0])===dir?'same':'cross',key=cn+'/'+side;
 const g=group[key]??=[empty(),empty()],active=enabled.includes(cn);
 const a=A.calculateSimulation(v,{kind:'render-run-timeline'}),off=B.calculateSimulation({...v,scenarioInfo:{...v.scenarioInfo,jointRunSweepShadow:false}},{kind:'render-run-timeline'}),b=B.calculateSimulation(v,{kind:'render-run-timeline'});
 assert.deepEqual(off,a,'flag-off changed');flagsOff++;
 if(!active){assert.deepEqual(b,a,'unaffected changed');controls++;}
 const m0=measure(a,g[0],dir),m1=measure(b,g[1],dir);
 meshChanged+=a.play.mesh!==b.play.mesh;changed+=a.play.gain!==b.play.gain||a.play.reason!==b.play.reason;
 const id=[team,v.seedPlay,cn,dir].join(':');
 for(const k of Object.keys(m1.deep))if(!m0.deep[k])severe.push({id,k,deep:m1.deep[k],worst:m1.worst});
 rows.push({id,cn,side,dir,team,active,a:{play:a.play,...m0},b:{play:b.play,...m1}});n++;
 const l=firstLevel[cn]??={n:0,baseLat:0,candLat:0,baseClose:0,candClose:0,baseLeverage:0,candLeverage:0};l.n++;l.baseLat+=m0.lateral;l.candLat+=m1.lateral;l.baseClose+=m0.close;l.candClose+=m1.close;l.baseLeverage+=m0.leverage;l.candLeverage+=m1.leverage;
}
for(const g of Object.values(firstLevel)){g.baseLat/=g.n;g.candLat/=g.n;g.baseLeverage/=g.baseClose||1;g.candLeverage/=g.candClose||1;}
console.log(JSON.stringify({n,controls,flagsOff,meshChanged,changed,firstLevel,group,severe,rows},null,2))
