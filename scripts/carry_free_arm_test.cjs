'use strict';
const fs=require('fs'),assert=require('assert/strict'),root=require('node:path').resolve(__dirname,'..'),W=require(root+'/engine/simulation-worker'),T=require(root+'/engine/engine2-timeline'),G=require(root+'/engine/tactical-locomotion'),F=require(root+'/engine/engine2-ground-contacts'),B=require(root+'/engine/engine2-live-preview'),M=require(root+'/engine/engine2-players3d'),S=require(root+'/engine/engine2-skinned-quarterback');
const BASE={retargetArms:(r,e,i,v)=>S.retargetArms(r,{...e,carryFree:0},i,v)};
const html=fs.readFileSync(root+'/index.html','utf8'),source=html.slice(html.indexOf('function eventPose('),html.indexOf('// Animate only a nearby opponent at the resolved tackle')),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),eventPose=new Function('cl',source+'return eventPose')(cl);
const fixture=require('../data/diagnostics/carry-arm-v1.json'),stats={},rows=[],globalV={old:[],now:[],elbowOld:[],elbowNow:[],corr:[]},large=[],guard=[],openVelocity={old:[],now:[],elbowOld:[],elbowNow:[]};
const metric=()=>({allCandidateWeight:0,actualFree:0,oldOppAll:0,newOppAll:0,oppositionAll:0,afterOpenOpp:0,changedAll:0,exactBall:0,legExact:0,leftMaxCorrection:0,elbowMaxCorrection:0,maxLeftBefore:0,maxLeftAfter:0,maxElbowBefore:0,maxElbowAfter:0,maxCorrectionDelta:0,guardOnly:0,plays:0,openPlays:0,frames:0,nonQb:0,open:0,grounded:0,oppositionSamples:0,opposed:0,maxOpenSeconds:0,minGap:Infinity,maxLeftHandStep:0,maxRightHandStep:0,leftTravel:0,rightTravel:0,nearTackle:0,baselineWeight:0,candidateWeight:0,changed:0});
let traces=0;
function audit(raw,label,x,job){
 if(!raw.play||raw.play.owner<=0||!['COMPLETE','INTERCEPTION','HANDOFF'].includes(raw.play.result))return;
 const clip=raw.version===3?T.createRunTimeline(raw):T.createPlayTimeline(raw),p=clip.play,arrival=raw.version===3?p.mesh:p.arrival;if(!Number.isFinite(arrival))return;
 const r=stats[p.result]??=metric(),poses=clip.createPose(),read=t=>{clip.sampleInto(t,poses);return clip.entities.map((_,i)=>({x:poses[2*i],z:poses[2*i+1]}));},roles=clip.entities.map(e=>e.role==='QB'?'qb':e.role==='OL'?'ol':e.role==='RUSH'?'ru':e.role==='COVER'?'cv':'rx'),cvN=roles.filter(v=>v==='cv').length,ownerRole=roles[p.owner],roleIdx=i=>roles.slice(0,i).filter(v=>v===roles[i]).length,idx=ownerRole==='cv'?roleIdx(p.owner):ownerRole==='ru'?cvN+roleIdx(p.owner):null;
 const event=raw.version===3?{i:4,result:'HANDOFF',catchAt:arrival,end:clip.limit,runFrames:[{}],deadReason:p.reason}:{i:p.receiver,result:p.result,release:p.release,catchAt:arrival,end:clip.limit,runFrames:[{}],deadReason:p.reason,pickDef:idx};
 const rush=roles.map((v,i)=>v==='ru'?i:-1).filter(i=>i>=0),block=roles.map((v,i)=>v==='ol'||v==='rx'&&(clip.entities[i].id==='RB'&&x.protection.extra>=1||clip.entities[i].id==='Y'&&x.protection.extra>=2)?i:-1).filter(i=>i>=0),lists=roles.map((v,i)=>rush.includes(i)?block:block.includes(i)?rush:null);
 const contactRead=t=>{if(raw.version!==3)return t>.16&&t<=arrival?lists:null;if(t<arrival)return t>.16?lists:null;const a=roles.map(()=>null),k=Math.max(0,Math.min(raw.blocks.length-1,Math.floor((t-arrival)*60+1e-8)));for(const [i,j] of raw.blocks[k]||[]){if(clip.entities[i].id==='RB')continue;(a[i]??=[]).push(j);(a[j]??=[]).push(i);}return a;};
 const track=G.createTrack(roles,read,contactRead,true),feet=F.create(roles,read,track),ordered=[...roles.map((v,i)=>v==='cv'?i:-1).filter(i=>i>=0),...roles.map((v,i)=>v==='ru'?i:-1).filter(i=>i>=0),...roles.map((v,i)=>v==='ol'?i:-1).filter(i=>i>=0),...roles.map((v,i)=>v==='rx'?i:-1).filter(i=>i>=0)],order=[0,...ordered],mapped=order.indexOf(p.owner);
 let openCount=0,streak=0,prev=null,allPrev=null,qual=0,oldOpp=0,newOpp=0,openRows=[],velocity={old:[],now:[],elbowOld:[],elbowNow:[],corr:[]};
 r.plays++;
 for(let step=Math.max(0,Math.floor(arrival*60)-1);step<=Math.floor(clip.limit*60);step++){
  const t=step/60,pts=read(t),m=track(t),f=feet(t),pose=i=>{
   const v=m[i],out={pace:v.pace,run:Math.min(1,v.pace/8.5),heading:{x:v.x,z:v.z},plant:v.plant,cycle:v.travel*2*Math.PI/2.2,...eventPose(event,t,roles[i],roleIdx(i),cvN)};
   if(i===0&&t<arrival&&(raw.version===3||p.release>t)){out.carry=true;}return out;
  };
  const c=order.map(i=>({...m[i],footLock:f[i]})),players=ordered.map(i=>({p:pts[i],d:roles[i]==='cv'||roles[i]==='ru',l:roles[i]==='ol'||roles[i]==='ru',i:roles[i]==='rx'?roleIdx(i):-1,pose:pose(i)})),v=B.frame(pts[0],pose(0),players,{offense:{},defense:{}},t,raw.version===3?arrival:null,true,false,c);assert(v.action.groundGait);
  if(v.action.owner!==mapped)continue;
  r.frames++;const e=v.timeline.entities[mapped],base=M.rig(e,v.xy,v.motion,v.contact,mapped,v.action,true,true,1.65*1.42),old=BASE.retargetArms(structuredClone(base),e,mapped,v),now=S.retargetArms(structuredClone(base),e,mapped,v),weight=S.carrierFreeArmWeight?.(base,e,mapped,v)||0;
  if(e.role!=='SKILL'){assert.deepEqual(old,now);continue;}r.nonQb++;
  const d3=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),sub=(a,b)=>a.map((x,i)=>x-b[i]),restored=structuredClone(now);restored.limbs[0].hand=old.limbs[0].hand;restored.limbs[0].elbow=old.limbs[0].elbow;assert.deepEqual(restored,old,'changed ball-bearing hand, feet, shoulders or non-left-arm pose');
  r.exactBall++;r.legExact++;r.allCandidateWeight+=weight;r.actualFree+=+(weight>0);r.changedAll+=+(d3(now.limbs[0].hand,old.limbs[0].hand)>1e-8);
  if(weight===0){assert.deepEqual(now,old);r.guardOnly++;}else{assert(e.carryFree>0&&v.action.owner===mapped&&!v.contact.kind[mapped]&&!v.contact.weight[mapped]&&!v.action.exchange&&!v.action.catching);}
  const dh=d3(now.limbs[0].hand,old.limbs[0].hand),de=d3(now.limbs[0].elbow,old.limbs[0].elbow);r.leftMaxCorrection=Math.max(r.leftMaxCorrection,dh);r.elbowMaxCorrection=Math.max(r.elbowMaxCorrection,de);
  const current={o:old.limbs[0].hand,n:now.limbs[0].hand,eo:old.limbs[0].elbow,en:now.limbs[0].elbow,cor:sub(now.limbs[0].hand,old.limbs[0].hand),frame:step,weight,foot:base.limbs[0].foot,phase:base.footPhase,plant:base.plant,heading:[v.motion[mapped*8],v.motion[mapped*8+1]],pace:m[p.owner].pace};
  if(allPrev&&step===allPrev.frame+1){const a=d3(current.o,allPrev.o),b=d3(current.n,allPrev.n),ea=d3(current.eo,allPrev.eo),eb=d3(current.en,allPrev.en),cor=d3(current.cor,allPrev.cor);r.maxLeftBefore=Math.max(r.maxLeftBefore,a);r.maxLeftAfter=Math.max(r.maxLeftAfter,b);r.maxElbowBefore=Math.max(r.maxElbowBefore,ea);r.maxElbowAfter=Math.max(r.maxElbowAfter,eb);r.maxCorrectionDelta=Math.max(r.maxCorrectionDelta,cor);if(cor>.06)large.push({label,at:step/60,delta:cor,oldStep:a,newStep:b,oldElbow:ea,newElbow:eb,before:allPrev,after:current});velocity.old.push(a);velocity.now.push(b);velocity.elbowOld.push(ea);velocity.elbowNow.push(eb);velocity.corr.push(cor);if(weight>0||allPrev.weight>0){openVelocity.old.push(a);openVelocity.now.push(b);openVelocity.elbowOld.push(ea);openVelocity.elbowNow.push(eb);}if((weight===0)!==(allPrev.weight===0))guard.push({label,at:step/60,delta:cor,oldStep:a,newStep:b,oldElbow:ea,newElbow:eb,wBefore:allPrev.weight,wAfter:weight});}
  allPrev=current;
  const point=pts[p.owner],gap=Math.min(...pts.filter((_,j)=>clip.entities[j].team!==clip.entities[p.owner].team).map(q=>Math.hypot(q.x-point.x,q.z-point.z))),pace=m[p.owner].pace,long=v.motion[mapped*8+2],allowed=t>=arrival+.32&&t<clip.limit-(p.reason==='TACKLED'?.24:0)&&gap>3&&pace>3&&Math.abs(long)>pace*.62&&Number.isFinite(base.footPhase)&&!v.contact.kind[mapped]&&!v.action.exchange;
  if(!allowed){streak=0;r.nearTackle+=+(t>=arrival+.32&&gap<=3);prev=null;continue;}
  r.open++;openCount++;streak++;r.maxOpenSeconds=Math.max(r.maxOpenSeconds,streak/60);r.minGap=Math.min(r.minGap,gap);r.baselineWeight+=S.freeArmWeight(base,e,mapped,v);r.candidateWeight+=weight;r.changed+=+(weight>0);
  const foot=old.limbs[0].foot[2]+.04,hand=old.limbs[0].hand[2]-old.limbs[0].shoulder[2];if(Math.abs(foot)>.04&&Math.abs(long)>.25){r.oppositionSamples++;r.opposed+=+(foot*hand<0);const nh=now.limbs[0].hand[2]-now.limbs[0].shoulder[2];r.afterOpenOpp+=+(foot*nh<0);qual++;oldOpp+=+(foot*hand<0);newOpp+=+(foot*nh<0);}
  if(weight>0&&Math.abs(foot)>.04&&Math.abs(long)>.25){r.oppositionAll++;r.oldOppAll+=+(foot*hand<0);r.newOppAll+=+(foot*(now.limbs[0].hand[2]-now.limbs[0].shoulder[2])<0);}r.grounded+=+(f[p.owner].feet[0].contact||f[p.owner].feet[1].contact);
  if(prev){const d=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i])),l=d(old.limbs[0].hand,prev.l),rr=d(old.limbs[1].hand,prev.r);r.leftTravel+=l;r.rightTravel+=rr;r.maxLeftHandStep=Math.max(r.maxLeftHandStep,l);r.maxRightHandStep=Math.max(r.maxRightHandStep,rr);}
  prev={l:old.limbs[0].hand,r:old.limbs[1].hand};
  if(openRows.length<3)openRows.push({t,gap,pace,foot,hand,left:old.limbs[0].hand,right:old.limbs[1].hand,ball:old.ballPoint,phase:base.footPhase});
 }
 if(openCount){r.openPlays++;rows.push({label,openCount,qual,oldOpp,newOpp,openRows,play:p});}
 for(const k in globalV)globalV[k].push(...velocity[k]);traces++;
}
for(const c of fixture.cases){const raw=W.calculateSimulation(c.input,c.job);assert.deepEqual(raw.play,c.play);assert.equal(raw.limit,c.limit);audit(raw,c.label,c.input,c.job);}
rows.sort((a,b)=>b.openCount-a.openCount);const summarize=x=>{x.sort((a,b)=>a-b);return {n:x.length,p50:x[Math.floor(x.length*.5)],p95:x[Math.floor(x.length*.95)],p99:x[Math.floor(x.length*.99)],max:x.at(-1)};};const guarded=guard.sort((a,b)=>b.delta-a.delta),openMetrics=Object.fromEntries(Object.entries(openVelocity).map(([k,v])=>[k,summarize(v)]));const metrics=Object.fromEntries(Object.entries(globalV).map(([k,x])=>{x.sort((a,b)=>a-b);return [k,{n:x.length,p50:x[Math.floor(x.length*.5)],p95:x[Math.floor(x.length*.95)],p99:x[Math.floor(x.length*.99)],max:x.at(-1)}]}));assert.equal(traces,5);assert(stats.COMPLETE.actualFree>0&&stats.HANDOFF.actualFree>0&&stats.INTERCEPTION.actualFree>0);
for(const v of Object.values(stats)){assert(v.guardOnly>0&&v.exactBall===v.nonQb&&v.leftMaxCorrection<=.12000001);}
assert(guarded[0].delta<.05);assert(Object.values(stats).reduce((a,r)=>a+r.afterOpenOpp,0)>Object.values(stats).reduce((a,r)=>a+r.opposed,0));
for(const r of Object.values(stats))assert(r.maxLeftAfter<=r.maxLeftBefore+.01&&r.maxElbowAfter<=r.maxElbowBefore+.01);
console.log(JSON.stringify({traces,stats,metrics,openMetrics,guardN:guard.length,guardMax:guarded[0].delta},null,2));

const c={i:2,result:'COMPLETE',release:1,catchAt:2,end:4,runFrames:[{}],deadReason:'TACKLED'};
assert.equal(eventPose(c,2.31,'rx',2,7).carryFree,undefined);assert(eventPose(c,2.55,'rx',2,7).carryFree>0);assert.equal(eventPose(c,3.8,'rx',2,7).carryFree,undefined);assert.equal(eventPose(c,2.55,'qb',-1,7).carryFree,undefined);assert.equal(eventPose(c,2.55,'rx',2,7,true).carryFree,undefined);assert.equal(eventPose({...c,result:'INCOMPLETE',runFrames:null},2.55,'rx',2,7).carryFree,undefined);assert.equal(eventPose(c,2.55,'rx',2,7).armGuard,1);
console.log('Guarded actual carry samples; no physics changes or new garment geometry.');
