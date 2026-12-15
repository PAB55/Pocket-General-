'use strict';
// Fixed-step trajectory kernel. Mirrored from index.html; parity test guards drift.
// Context is immutable per request; no UI, storage, network or random clock access.
function calculateSimulation(input){
 const {s,scenarioInfo,seedPlay,hot,eyes,extended,ex,side,mir,preState,motionLog,difficulty,selectedQB,PROFILES,RECEIVERS,protection,passStyle,calledRun,aud,protectionChanged,blockRatings,opponentPressure}=input;
 const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),ids=['X','H','Y','Z','RB'],goal=()=>100-Math.round(s[3]),man=()=>manScheme(s[5]);
 const DT=1/60,MAX_LIVE=8,CHIP_TIME=.75,camp=input.campaign?{roster:true}:null,isCampaign=()=>!!camp,rosterBlock=(_,k)=>blockRatings[k]||0,opponentIdentity=()=>({pressure:opponentPressure}),opponent=()=>null;
 let sim=[],limit=MAX_LIVE,contactTime=null;
const defensiveVariants=[
 {name:'BASE',press:0,shell:0,carry:1,leverage:0,flat:0,rush:'normal'},
 {name:'PRESS / INSIDE',press:-2.3,shell:0,carry:1.08,leverage:-.65,flat:-1.4,rush:'normal'},
 {name:'OFF / BAIL',press:2.8,shell:0,carry:.85,leverage:1.2,flat:1.7,rush:'normal'},
 {name:'DISGUISED ROTATION',press:0,shell:2,carry:1.05,leverage:.2,flat:0,rush:'normal'},
 {name:'MATCH / TIGHT WINDOWS',press:-.8,shell:0,carry:1.35,leverage:-.25,flat:.6,rush:'normal'},
 {name:'STUNT / PRESSURE',press:.3,shell:1,carry:.92,leverage:.1,flat:-.5,rush:'twist'}
];
function manScheme(name){return ['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 1 Robber'].includes(name);}
function deepCount(name){return ({'Cover 0 blitz':0,'Cover 1':1,'Cover 2':2,'Cover 2 Man':2,'Cover 3':3,'Cover 4':4,'Cover 6':3,'Cover 9':3,'Tampa 2':2,'Cover 1 Robber':1,'Cover 3 Sim Pressure':3})[name]||0}
function deepRole(name,index,count){return index>=count-deepCount(name)}
function modeledRole(name,i,count){
 if(name==='Tampa 2'&&i===2)return 'middle runner';
 if(name==='Cover 1 Robber'&&i===5)return 'robber';
 if(name==='Cover 3 Sim Pressure'&&i===0)return 'drop edge';
 return null;
}
function initialCoverageDepth(z,room,deep){return deep?Math.min(z,room+3,12):Math.min(z,Math.max(1.2,room*.55),5)}
function noise(k){let x=Math.sin((seedPlay+13)*93.783+k*78.233)*43758.5453;return x-Math.floor(x);}
function plan(i){return s[6][i];}
function bdbPoint(track,index,time){let n=cl(time*track.hz,0,track.frames.length-1),j=Math.floor(n),u=n-j,a=track.frames[j],b=track.frames[Math.min(j+1,track.frames.length-1)];return P(mix(a[index*2],b[index*2],u),mix(a[index*2+1],b[index*2+1],u))}
function bdbDuration(track){return (track.frames.length-1)/track.hz}
function bdbFrame(track,time,rush){let get=(offset,n)=>Array.from({length:n},(_,i)=>bdbPoint(track,offset+i,time));return {rx:get(1,5),ol:get(6,5),ru:get(11,rush),cv:get(11+rush,11-rush)}}
function bdbUnchanged(){return !!scenarioInfo?.tracking&&!aud&&!protectionChanged&&!motionLog.length&&!Object.keys(hot).length}
function bdbLiveAt(time){let track=scenarioInfo?.tracking;return bdbUnchanged()&&time<=bdbDuration(track)+1e-8&&(!extended||time<=ex)&&(!eyes.length||time<=eyes[0].at)}
function routeStep(p,i,time,q){
 let a=plan(i),j=Math.min(p.wp,a.length-1),w=a[j],target=P(w[0]*mir,w[1]),max=RECEIVERS[i][5]*(.95+.10*noise(1091+i*29)),acc=(14+RECEIVERS[i][1])*(.92+.16*noise(1093+i*31));
 if(extended&&side!==0&&time>=ex+.24+(i%3)*.045){target=scrambleTarget(p,i,time);if(dist(p,target)<.25&&Math.hypot(p.vx,p.vz)<.65){p.vx=0;p.vz=0;return;}move(p,target,max,acc,0,25.8,Math.max(-15,-s[3]-10),goal()+8);return;}
 // Route stems are followed until the break point; advance on crossing its plane as well as proximity.
 if(hot[i]==='OPTION'&&j>=a.length-1){if(!p.optionTarget){let closest=sim.at(-1).cv.slice().sort((a,b)=>dist(p,a)-dist(p,b))[0];let stem=a[Math.max(1,a.length-2)];if(closest&&dist(p,closest)<3.5){let side=closest.x>=p.x?-1:1;p.optionTarget=P(cl(p.x+side*8,-25.6,25.6),Math.min(goal()+6,stem[1]+.8))}else p.optionTarget=P(stem[0]*mir,Math.max(.5,stem[1]-.8));}target=p.optionTarget;move(p,target,max,acc,0);return}
 let through=0;
 if(j<a.length-1){let next=a[j+1],prev=a[j-1],ux=(w[0]-prev[0])*mir,uz=w[1]-prev[1],vx=(next[0]-w[0])*mir,vz=next[1]-w[1],angle=Math.acos(cl((ux*vx+uz*vz)/(Math.hypot(ux,uz)*Math.hypot(vx,vz)||1),-1,1)),d=dist(p,target),along=(p.x-target.x)*ux+(p.z-target.z)*uz,corner=cl(max*(1-angle/Math.PI*.86),1.5,max);
 if(d<.30||(along>=0&&d<1.4)||(d<1.0&&angle<.25)){p.wp++;w=a[p.wp];target=P(w[0]*mir,w[1]);}
 else{max=Math.min(max,Math.sqrt(corner*corner+2*acc*d));through=corner;}
 }
 // Settle on curls/hitches and at boundaries instead of oscillating around the last waypoint.
 if(p.wp>=a.length-1){let d=dist(p,target);if(d<.13&&Math.hypot(p.vx,p.vz)<.65){p.vx=0;p.vz=0;return}}
 move(p,target,max,acc,through,25.8,Math.max(-15,-s[3]-10),goal()+8);
}
function move(p,target,maxV,acc,through=0,maxX=26,minZ=Math.max(-15,-s[3]-10),maxZ=goal()+8){let dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);let speed=Math.min(maxV,Math.sqrt(through*through+2*acc*d));let vx=d?dx/d*speed:0,vz=d?dz/d*speed:0,ax=vx-p.vx,az=vz-p.vz,a=Math.hypot(ax,az),k=a?Math.min(1,acc*DT/a):0;p.vx+=ax*k;p.vz+=az*k;let vm=Math.hypot(p.vx,p.vz);if(vm>maxV){p.vx*=maxV/vm;p.vz*=maxV/vm}p.x=cl(p.x+p.vx*DT,-maxX,maxX);p.z=cl(p.z+p.vz*DT,minZ,maxZ);}
function baseQB(time){
 let track=scenarioInfo?.tracking;
 if(track&&bdbUnchanged())return bdbPoint(track,0,time);
 let origin=track?bdbPoint(track,0,0):P(0,-5);if(typeof calledRun!=='undefined'&&calledRun?.sneak)return P(0,-.9);let fake=['fake','rpo'].includes(passStyle);
 return P(origin.x+(fake?Math.sin(Math.PI*cl(time/.52,0,1))*.65:0),origin.z-(passStyle==='rpo'?1.1:2.1)*(1-Math.exp(-Math.max(0,time-(fake?.32:0))*3)));
}
function rolloutDistance(u,top){let acc=19,max=top*.94,run=max/acc;return Math.min(15,u<run?.5*acc*u*u:max*(u-run)+.5*acc*run*run);}
function qpos(time){
 if(!extended||time<=ex)return baseQB(time);
 let base=baseQB(ex),u=time-ex,top=PROFILES[selectedQB][6];
 if(side===0)return P(base.x,Math.min(-.75,base.z+Math.min(3.2,.5*9*u*u,top*.62*u)));
 // Arc behind the tackle, gain width first, then climb toward the line with eyes downfield.
 let lateral=rolloutDistance(u,top),retreat=.95*Math.sin(Math.PI*cl(u/.95,0,1)),climb=Math.min(4.0,.5*7*Math.max(0,u-.65)**2);
 return P(cl(base.x+side*lateral,-24,24),Math.min(-.85,base.z-retreat+climb));
}
function scrambleRoles(initial,eligible,rollSide){
 // One short outlet, one deep receiver, a comeback, and staggered crossing lanes.
 let order=eligible.slice().sort((a,b)=>initial[a].z-initial[b].z||a-b),roles={};
 if(!order.length)return roles;
 let outlet=order.includes(4)?4:order[0];roles[outlet]='outlet';order=order.filter(i=>i!==outlet);
 if(order.length)roles[order.pop()]='deep';
 if(order.length>1){let comeback=order.slice().sort((a,b)=>Math.abs(initial[a].x-rollSide*20)-Math.abs(initial[b].x-rollSide*20)||initial[b].z-initial[a].z)[0];roles[comeback]='comeback';order=order.filter(i=>i!==comeback);}
 for(let [k,i] of order.entries())roles[i]=k===0?'cross':'backside';
 return roles;
}
function scrambleAnchor(role,rollSide,depth){
 let end=depth+6,scale=Math.min(1,end/30),z=v=>cl(v*scale,1.2,end-.7);
 return role==='outlet'?P(rollSide*19,z(5)):role==='deep'?P(rollSide*15,z(27)):role==='comeback'?P(rollSide*23,z(17)):role==='cross'?P(rollSide*7,z(12)):P(-rollSide*12,z(21));
}
function scrambleTarget(p,i,time){
 let origin=sim[Math.min(sim.length-1,Math.floor(ex/DT))],eligible=ids.map((_,j)=>j).filter(j=>!isBlocker(j)),roles=scrambleRoles(origin.rx,eligible,side),role=roles[i]||'cross';
 // Receivers recognize the rollout after a short delay and re-evaluate spaced windows at intervals.
 if(p.drill&&time<p.drill.until)return p.drill.target;
 let delayed=sim[Math.max(0,Math.floor((time-.20)/DT))],anchor=scrambleAnchor(role,side,goal()),best=null;let start=origin.rx[i],q=qpos(Math.max(ex,time-.20));if(role==='deep')anchor.z=cl(Math.max(anchor.z,start.z+6),1,goal()+5.5);if(role==='comeback')anchor.z=cl(Math.min(anchor.z,Math.max(5,start.z-3)),1,goal()+5.5);if(role==='outlet')anchor.x=cl(q.x+side*7,-23,23);
 for(let dx of [-3,0,3])for(let dz of [-2,0,2]){
  let target=P(cl(anchor.x+dx,-24.5,24.5),cl(anchor.z+dz,1,goal()+5.5));
  let clearance=Math.min(...delayed.cv.map(d=>dist(d,target)),...delayed.ru.map(d=>dist(d,target)+1));
  let spacing=Math.min(...delayed.rx.filter((_,j)=>j!==i&&!isBlocker(j)).map(d=>dist(d,target)),8);
  let laneRisk=Math.min(...delayed.cv.concat(delayed.ru).map(d=>lane(d,q,target))),score=Math.min(7,clearance)*1.15+Math.min(5,spacing)*.65+Math.min(3,laneRisk)*.45-.27*dist(p,target)-.32*(Math.abs(dx)+Math.abs(dz));
  if(!best||score>best.score)best={score,target};
 }
 p.drill={target:best.target,until:time+.70+(i%3)*.09,role};return best.target;
}
function isBlocker(i){return i===4&&protection.extra>=1||i===2&&protection.extra>=2}
function protectionAssignments(ru,ol,extraRx,slide){
 const blockers=ol.concat(extraRx),m=blockers.length;
 // Minimum-cost one-to-one matching. A free rusher is allowed only when the defense outnumbers blockers.
 let memo=new Map(),free=Math.max(0,ru.length-m);
 function solve(i,mask,left){if(i===ru.length)return {cost:0,ids:[]};let key=i+':'+mask+':'+left;if(memo.has(key))return memo.get(key);let best={cost:Infinity,ids:[]},r=ru[i];
  if(left){let x=solve(i+1,mask,left-1),cost=x.cost+18+slide*r.x*.95;if(cost<best.cost)best={cost,ids:[-1,...x.ids]}}
  for(let k=0;k<m;k++)if(!(mask&(1<<k))){let p=blockers[k],x=solve(i+1,mask|(1<<k),left),cost=x.cost+Math.abs(p.x-r.x)*1.15+Math.abs(p.z-r.z)*.32+(k>=ol.length?1.1:0)+Math.abs(p.x+slide*1.25-r.x)*.4;if(cost<best.cost)best={cost,ids:[k,...x.ids]}}
  memo.set(key,best);return best
 }return solve(0,0,free).ids;
}
function defenseVariant(info){return info?.tracking?defensiveVariants[0]:defensiveVariants[info?.variant??0]||defensiveVariants[0]}
function shellAlignment(base,i,count,deep,variant,room){
 let x=base.x,z=initialCoverageDepth(base.z,room,deep);
 if(variant.shell===2&&count>=2){
  // Two-high presentation: deepest two cover players initially split the field.
  if(i>=count-2){x=(i===count-2?-1:1)*13;z=Math.min(room+3,12)}
  else if(deep){x=base.x*.8;z=Math.min(room+1,5.5)}
 }else if(variant.shell===1&&deep){x=base.x*.55;z=Math.min(room+3,9)}
 else if(!deep)z=Math.max(.8,z+variant.press);
 return P(x,z);
}
function adjustedZoneTarget(base,r,deep,eye,variant){
 if(!r)return zoneTarget(base,r,deep,eye);
 let iq=defenseIQ(difficulty),dx=r.x-base.x,dz=r.z-base.z,range=deep?22:18,k=cl(1-Math.max(0,Math.hypot(dx,dz)-10)/range,.22,.96)*iq.carry*variant.carry;
 if(variant.name==='MATCH / TIGHT WINDOWS'&&r.z>8&&Math.abs(dx)<12)k=Math.max(k,.94);
 return P(base.x+cl(dx*k,-15,15)+(deep&&eye?eye.side*iq.eyePull:0),base.z+cl(dz*k+(deep?1.35:.5)+(!deep&&r.z<9?variant.flat:0),-11,deep?17:18));
}
function defenseIQ(level){return level<.95?{recognition:.28,manLag:.23,carry:.66,leverage:1.5,rushDelay:.45,breakDelay:.30,eyePull:3.5}:level>1.05?{recognition:.085,manLag:.085,carry:1,leverage:.45,rushDelay:-.90,breakDelay:.10,eyePull:1.3}:{recognition:.15,manLag:.105,carry:.90,leverage:.85,rushDelay:0,breakDelay:.17,eyePull:2.1}}
function zoneAssignments(receivers,bases,deepFlags){let used=new Set(),assigned=Array(bases.length).fill(-1),pairs=[];for(let i=0;i<bases.length;i++)for(let j=0;j<receivers.length;j++){let b=bases[i],r=receivers[j],d=Math.hypot((r.x-b.x)*.9,(r.z-b.z)*.75);if(deepFlags[i])d+=r.z<12?12:0;else d+=r.z>22?10:0;pairs.push({i,j,d})}pairs.sort((a,b)=>a.d-b.d);for(let p of pairs){if(assigned[p.i]>=0||used.has(p.j)||p.d>20)continue;assigned[p.i]=p.j;used.add(p.j)}return assigned}
function zoneTarget(base,r,deep,eye){if(!r)return P(base.x+(deep&&eye?eye.side*2.5:0),base.z);let dx=r.x-base.x,dz=r.z-base.z,range=deep?22:18,k=cl(1-Math.max(0,Math.hypot(dx,dz)-10)/range,.22,.96)*defenseIQ(difficulty).carry;return P(base.x+cl(dx*k,-15,15)+(deep&&eye?eye.side*defenseIQ(difficulty).eyePull:0),base.z+cl(dz*k+(deep?1.35:.5),-11,deep?17:18))}
function competitiveZoneAssignments(receivers,bases,deepFlags,previous=[]){
 // Independent underneath/deep responsibilities allow a linebacker and a safety
 // to bracket a threat without leaving every other underneath zone vacant.
 let assigned=Array(bases.length).fill(-1);
 for(let layer of [false,true]){
  let pairs=[],used=new Set();
  for(let i=0;i<bases.length;i++)if(deepFlags[i]===layer)for(let j=0;j<receivers.length;j++){
   let b=bases[i],p=receivers[j],dx=Math.abs(p.x-b.x);
   if(p.z<-12||dx>(layer?18:16)||layer&&p.z<7||!layer&&p.z>21)continue;
   let cost=dx*.95+Math.abs(p.z-b.z)*(layer?.30:.55)-(layer?Math.max(0,p.z-14)*.19:0)-(previous[i]===j?2.4:0);
   pairs.push({i,j,cost});
  }
  pairs.sort((a,b)=>a.cost-b.cost);
  for(let q of pairs)if(assigned[q.i]<0&&!used.has(q.j)){assigned[q.i]=q.j;used.add(q.j)}
 }
 return assigned;
}
function competitiveZoneTarget(base,receiver,deep,eye,variant,time,initial){
 // Read delayed receiver positions, preserve width and depth; don't send a safety
 // straight to a distant landmark before a vertical threat develops.
 let depth=deep?Math.min(base.z,initial.z+4.0*time):base.z;
 let landmark=P(base.x,depth),shade=deep&&eye?eye.side*defenseIQ(difficulty).eyePull:0;
 if(!receiver)return P(landmark.x+shade,landmark.z);
 let dx=receiver.x-landmark.x;
 if(deep){
  let carry=cl((receiver.z-7)/7,0,1),x=landmark.x+cl(dx*.86,-10,10)*carry;
  let z=Math.max(Math.min(depth,receiver.z+5),receiver.z+(difficulty>1.05?2.5:1.8));
  return P(cl(x+shade,-25.5,25.5),cl(z,.8,goal()+6));
 }
 let x=landmark.x+cl(dx*.90,-10,10),z=cl(receiver.z+1.3+variant.flat*.45,Math.max(.8,landmark.z-4.5),Math.min(goal()+5,landmark.z+7));
 return P(cl(x,-25.5,25.5),z);
}
function specialtyTarget(name,role,base,receivers,initial,time,room,eyeSide=0){
 if(!role)return null;
 const live=receivers.filter(p=>p.z>-50);
 const pick=(pool,score)=>pool.reduce((best,p)=>!best||score(p)<score(best)?p:best,null);
 if(role==='middle runner'){
  let threat=pick(live.filter(p=>Math.abs(p.x)<13&&p.z>4),p=>Math.abs(p.x)*.65-p.z*.6);
  let depth=Math.min(room+4,Math.max(initial.z,Math.min(21,initial.z+4.8*time)));
  let x=threat?cl(threat.x*.65,-7,7):0;
  let z=threat?Math.max(depth,Math.min(room+4,threat.z+1.4)):depth;
  return P(x,cl(z,.8,room+6));
 }
 if(role==='robber'){
  let threat=pick(live.filter(p=>Math.abs(p.x)<16&&p.z>3&&p.z<19),p=>Math.abs(p.x)*.75+Math.abs(p.z-10));
  let depth=cl(Math.min(initial.z,12)-time*2.1,Math.min(5,room*.6),Math.min(12,room+3));
  return P(threat?cl(threat.x*.85,-13,13):0,cl(threat?threat.z+1.1:depth,Math.min(4,room),Math.min(16,room+4)));
 }
 if(role==='drop edge'){
  let sign=Math.sign(base.x)||-1,threat=pick(live.filter(p=>p.x*sign>3&&p.z<13),p=>Math.abs(p.x-base.x)+Math.abs(p.z-5));
  let depth=Math.min(room+3,Math.max(initial.z,Math.min(7,initial.z+4.8*time)));
  return P(cl(threat?base.x+cl((threat.x-base.x)*.75,-9,9):base.x,-25.5,25.5),cl(threat?Math.min(depth,Math.max(1,threat.z+1)):depth,.8,room+5));
 }
 return null;
}
function pressureAlignment(name,nr,mirror){
 return Array.from({length:nr},(_,i)=>name==='Cover 3 Sim Pressure'&&nr===4?P([0,3.5,7,-5.5][i]*mirror,i===3?3.5:2):P((i-(nr-1)/2)*3.5,2));
}
function rushProfiles(rushers,variant){
 let order=rushers.map((p,i)=>({i,x:p.x})).sort((a,b)=>a.x-b.x);
 return rushers.map((p,i)=>{
  let edge=rushers.length>=3&&(i===order[0].i||i===order.at(-1).i),dir=Math.sign(p.x)|| (i%2?1:-1),roll=noise(8460+i*19);
  let kind=variant.rush==='twist'&&!edge&&rushers.length>=4?'stunt':edge?(roll<.70?'speed':'power'):(roll<.42?'power':roll<.77?'swim':'rip');
  let cut=kind==='swim'?-dir:kind==='stunt'?-dir:dir;
  return {kind,edge,dir,cut,x:p.x,z:p.z,power:.85+noise(8471+i*29)*.3,contactX:null,contactZ:null,releaseX:null,releaseZ:null,releaseAt:null};
 });
}
function rushBattleTarget(plan,elapsed,hold,blocker,time){
 let progress=cl(elapsed/Math.max(.25,hold),0,1),wave=Math.sin(elapsed*5.5+plan.x*.23);
 let drive=(plan.kind==='power'?1.6:plan.edge?1.24:1.36)*plan.power;
 let lateral=plan.kind==='power'?wave*.24:plan.kind==='speed'?plan.dir*(.24+.85*progress):plan.cut*(.25+.76*progress)+wave*.18;
 let z=plan.contactZ-drive*elapsed-.24*Math.sin(progress*Math.PI);
 return P(cl(plan.contactX+lateral,-15,15),cl(z,-4.6,1.5));
}
function rushPursuitTarget(plan,p,q,time){
 if(plan.releaseAt!=null&&time-plan.releaseAt<.34&&plan.kind!=='power'){
  let u=cl((time-plan.releaseAt)/.34,0,1);
  return P(plan.releaseX+plan.cut*(1.15+.35*u),plan.releaseZ-.65-1.05*u);
 }
 if(plan.edge&&Math.abs(p.x-q.x)>2.5&&p.z>q.z+1.8)return P(q.x+plan.dir*2.1,q.z+.2);
 return q;
}
function buildSim(){let variant=defenseVariant(scenarioInfo),rx=s[6].map(a=>({x:a[0][0]*mir,z:a[0][1],vx:0,vz:0,wp:1}));let cv=s[7].map((a,i)=>{let base=P(a[0]*mir,a[1]),p=shellAlignment(base,i,s[7].length,deepRole(s[5],i,s[7].length),variant,goal());if(man()&&i<5&&!(variant.shell===2&&i>=s[7].length-2)){p=P(rx[i].x+variant.leverage*Math.sign(-rx[i].x),Math.max(.65,rx[i].z+1.8+variant.press))}if(s[5]==='Tampa 2'&&i===2)p=P(0,Math.min(5,goal()+1));if(s[5]==='Cover 3 Sim Pressure'&&i===0)p=P(-7*mir,1.9);return {...p,vx:0,vz:0}});let nr=scenarioInfo?.rush||(s[4]<2.5?6:4),ru=pressureAlignment(s[5],nr,mir).map(p=>({...p,vx:0,vz:0})),ol=Array.from({length:5},(_,i)=>({x:(i-2)*2.65,z:0,vx:0,vz:0}));if(preState){for(let [key,arr] of [['rx',rx],['cv',cv],['ru',ru],['ol',ol]])arr.forEach((p,i)=>{p.x=preState[key][i].x;p.z=preState[key][i].z;});}let extraIds=[4,2].filter(i=>isBlocker(i)||passStyle==='chip'&&i===4),blockers=ol.concat(extraIds.map(i=>rx[i])),assignments=protectionAssignments(ru,ol,extraIds.map(i=>rx[i]),protection.slide),shed=ru.map((p,i)=>Math.max(.32,s[4]-.43+(noise(900+i)*1.6-.8)+defenseIQ(difficulty).rushDelay+(isCampaign()&&camp?.roster?rosterBlock(camp,assignments[i])-(opponentIdentity(camp,opponent(camp)).pressure-1)*.9:0))),engagement=ru.map(()=>null),released=ru.map(()=>false),rushPlans=rushProfiles(ru,variant),zoneMemory=[],helped=new Set();let nextZoneReview=0;sim=[];let option=typeof calledRun!=='undefined'&&calledRun?.option?calledRun:null,readEdge=option?ru.reduce((best,p,i,a)=>-option.dir*p.x>-option.dir*a[best].x?i:best,0):-1;if(readEdge>=0)assignments[readEdge]=-1;let readCrash=option&&noise(5129+readEdge*17)<.54;
for(let j=0;j<=Math.ceil(12/DT);j++){let time=j*DT,q=qpos(time);if(bdbLiveAt(time)){let f=bdbFrame(scenarioInfo.tracking,time,nr),previous=bdbFrame(scenarioInfo.tracking,Math.max(0,time-DT),nr);for(let [key,arr] of [['rx',rx],['cv',cv],['ru',ru],['ol',ol]])arr.forEach((p,i)=>{p.x=f[key][i].x;p.z=f[key][i].z;p.vx=(p.x-previous[key][i].x)/DT;p.vz=(p.z-previous[key][i].z)/DT;if(key==='rx'){let a=plan(i);while(p.wp<a.length-1&&dist(p,P(a[p.wp][0]*mir,a[p.wp][1]))<1.0)p.wp++;if(time>=bdbDuration(scenarioInfo.tracking)-DT/2)p.wp=a.length-1;}});}sim.push({rx:rx.map(p=>P(p.x,p.z)),cv:cv.map(p=>P(p.x,p.z)),ru:ru.map(p=>P(p.x,p.z)),ol:ol.map(p=>P(p.x,p.z))});
if(bdbLiveAt(time+DT))continue;rx.forEach((p,i)=>{if(passStyle==='rpo'&&i===4&&time<.85){let mesh=P(q.x+(s[6][4][0][0]<0?-.7:.7),q.z+.55);move(p,mesh,8.8,19,0);return}if(passStyle==='fake'&&i===4&&time<.5){move(p,P(p.x*.6,-3.6),5.5,14,2);return}if(!isBlocker(i)&&!(passStyle==='chip'&&i===4&&time<CHIP_TIME))routeStep(p,i,time,q);else{let k=5+extraIds.indexOf(i),ri=assignments.indexOf(k),r=ri>=0?ru[ri]:null,side=p.x<0?-1:1,target=r?P(cl(r.x+r.vx*.20,-13,13),cl(r.z+r.vz*.20-1.15,-5.2,-1.2)):P(side*3.5,-3.5);move(p,target,6.2,16,0,25.8,Math.max(-15,-s[3]-10),goal()+8)}});
let bases=s[7].map((a,i)=>{let p=P(a[0]*mir,a[1]);if(preState&&motionLog.length){let initial=shellAlignment(p,i,s[7].length,deepRole(s[5],i,s[7].length),variant,goal());p.x=cl(p.x+cl(preState.cv[i].x-initial.x,-4,4),-25.5,25.5);}return p}),flags=s[7].map((a,i)=>deepRole(s[5],i,s[7].length)),iq=defenseIQ(difficulty),recognized=sim[Math.max(0,j-Math.round(iq.recognition/DT))].rx,zone=zoneMemory;if(!zoneMemory.length||time>=nextZoneReview){zone=(difficulty>1.05?competitiveZoneAssignments:zoneAssignments)(recognized.map((p,i)=>isBlocker(i)?P(p.x,-100):p),bases,flags,zoneMemory);zoneMemory=zone;nextZoneReview=time+(difficulty>1.05?.18:.24);}
cv.forEach((p,i)=>{let base=bases[i],eye=eyes.filter(e=>e.at<=time-.2).at(-1),deep=flags[i],target;if(man()&&i<5&&isBlocker(i)){target=P(cl(rx[i].x,-17,17),Math.max(1.2,Math.min(5,q.z+8)));}else if(man()&&i<5){let lag=cl(iq.manLag+(RECEIVERS[i][1]-3)*.045+(variant.name==='OFF / BAIL'?.06:variant.name==='PRESS / INSIDE'?-.035:0)+(noise(960+i*31)-.5)*.12,.055,.36),past=sim[Math.max(0,j-Math.round(lag/DT))].rx[i];let previous=sim[Math.max(0,j-Math.round((lag+.12)/DT))].rx[i],anticipation=difficulty>1.05?.065:0;target=P(past.x+(past.x-previous.x)/.12*anticipation+((i%2?-.45:.45)+variant.leverage*Math.sign(-past.x))*mir,past.z+(past.z-previous.z)/.12*anticipation+Math.max(.25,iq.leverage+variant.leverage));}else target=specialtyTarget(s[5],modeledRole(s[5],i,cv.length),base,recognized.filter((p,j)=>!isBlocker(j)),sim[0].cv[i],time,goal(),eye?.side??0)||(difficulty>1.05?competitiveZoneTarget(base,recognized[zone[i]],deep,eye,variant,time,sim[0].cv[i]):adjustedZoneTarget(base,recognized[zone[i]],deep,eye,variant));if(extended&&side!==0&&time>ex+.40&&!deep&&!(man()&&i<5)&&!modeledRole(s[5],i,cv.length)){let shift=cl((qpos(Math.max(ex,time-.25)).x-qpos(ex).x)*.32,-4,4);target=P(cl(target.x+shift,-25.5,25.5),target.z);}if((passStyle==='fake'||passStyle==='rpo')&&!deep&&!man()&&time<.65)target=P(target.x,Math.min(target.z,1.5));if(variant.shell&&time<.25)target=P(mix(p.x,target.x,time/.25),mix(p.z,target.z,time/.25));let speed=(deep?10.4:10.1)*(.94+.12*noise(991+i*17)),acc=18+4*noise(993+i*29);move(p,target,speed,acc);});
ru.forEach((p,i)=>{
 let k=assignments[i],blocker=k>=0?blockers[k]:null,gap=blocker?dist(p,blocker):Infinity,plan=rushPlans[i];
 if(k>=0&&!released[i]&&engagement[i]!==null&&!helped.has(i)&&passStyle!=='rpo'&&passStyle!=='screen'&&time-engagement[i]>.30){let helper=ol.findIndex((b,j)=>!assignments.includes(j)&&dist(b,p)<1.85&&b.z<=p.z+.3);if(helper>=0){shed[i]+=.25+noise(2571+i*13)*.35;helped.add(i);}}
 let releaseBlock=passStyle==='screen'&&time>=.55&&k>=0&&k<5&&Math.abs(k-2)<=1||passStyle==='chip'&&k===5&&time>=CHIP_TIME;
 if(blocker&&!released[i]&&engagement[i]===null&&gap<1.75){
  engagement[i]=time;plan.contactX=p.x;plan.contactZ=p.z;
 }
 if(!released[i]&&(releaseBlock||engagement[i]!==null&&(time-engagement[i]>=shed[i]||gap>3.0)||blocker&&engagement[i]===null&&time>.35&&p.z<blocker.z-1.1)){
  released[i]=true;plan.releaseAt=time;plan.releaseX=p.x;plan.releaseZ=p.z;
 }
 let engaged=blocker&&engagement[i]!==null&&!released[i],target;
 if(engaged){
  target=rushBattleTarget(plan,time-engagement[i],shed[i],blocker,time);
 }else if(blocker&&!released[i]&&engagement[i]===null){
  // Attack a shoulder instead of running straight into the middle of a blocker.
  let width=plan.edge?.75:.42,offset=plan.kind==='power'?.12:plan.cut*width;
  target=P(cl(blocker.x+offset,-14,14),blocker.z+.15);
  if(plan.kind==='stunt'&&time<.45)target=P(p.x+plan.cut*1.9,p.z-.9);
 }else{
  let seen=extended&&side!==0&&time>ex?qpos(Math.max(ex,time-.18)):q;
  target=rushPursuitTarget(plan,p,seen,time);
  if(extended&&side!==0&&plan.edge&&plan.dir===side&&time>ex+.32&&p.z>seen.z)target=P(cl(seen.x+side*.75,-25,25),seen.z+.4);
 }
 if(i===readEdge&&time<.95){target=readCrash?P(option.dir*1.5,Math.max(-3.1,q.z+1.5)):P(-option.dir*9,Math.max(-1.5,q.z+3.5));}else if(passStyle==='rpo'&&time<.53+noise(2481+i*31)*.26&&noise(2483+i*37)>(plan.edge?.18:.36)){let laneX=blocker?blocker.x+plan.cut*(plan.edge?.85:.50):p.x;target=P(cl(laneX,-15,15),engaged?-.55:Math.max(-1.15,target.z));}
 let speed=engaged?3.8:plan.edge?(difficulty>1.05?8.7:8.3):(difficulty>1.05?7.9:7.5);
 move(p,target,speed*(.92+noise(930+i)*.16),engaged?15:19,engaged?1.1:3.0);
});
ol.forEach((p,i)=>{
 let ri=assignments.indexOf(i),r=ri>=0?ru[ri]:null,base=(i-2)*2.65,plan=ri>=0?rushPlans[ri]:null;
 if(passStyle==='rpo'&&time<.85&&r){move(p,P(cl(r.x,base-2.5,base+2.5),Math.min(.8,r.z-1.0)),4.8,13,1.2);return}
 if(passStyle==='screen'&&time>.55&&Math.abs(i-2)<=1){let side=Math.sign(rx[4].x)||1;move(p,P(cl(rx[4].x+side*2+(i-2)*2.3,-25,25),Math.min(-.4,rx[4].z+2.2)),5.5,13);return}
 let target;
 if(r&&!released[ri]){
  // Kick-slide into the arc; interior linemen anchor and give ground under power.
  let setDepth=plan.edge?-Math.min(3.4,time*2.5):-Math.min(1.7,time*1.35);
  let setX=base+(plan.edge?plan.dir*Math.min(1.5,time*1.3):0)+protection.slide*.55;
  if(engagement[ri]!==null){
   let dx=q.x-r.x,dz=q.z-r.z,len=Math.hypot(dx,dz)||1;
   target=P(cl(r.x+dx/len*.85,base-3.5,base+3.5),cl(r.z+dz/len*.95,-5.1,.2));
  }else target=P(cl(mix(setX,r.x,.40),base-2.7,base+2.7),setDepth);
 }else if(r&&dist(p,r)<3.2&&r.z>q.z-.5){
  let dx=q.x-r.x,dz=q.z-r.z,len=Math.hypot(dx,dz)||1;
  target=P(cl(r.x+dx/len*.85,base-4.2,base+4.2),cl(r.z+dz/len*.95,-5.3,.2));
 }else{
  // An unoccupied blocker slides toward a nearby threat rather than standing at the snap point.
  let nearby=ru.map((d,j)=>({d,j,gap:dist(d,p)})).filter(x=>x.gap<4.5&&x.d.z>q.z&&x.d.z<2).sort((a,b)=>a.gap-b.gap)[0];
  target=nearby?P(cl(nearby.d.x,base-1.85,base+1.85),cl(nearby.d.z-1.0,-3.7,-.5)):P(base+protection.slide*.8,-1.6);
 }
 move(p,target,4.9,16,1.0);
});
// Soft body separation prevents teammates or opposing linemen occupying the same point.
// No movement teleport: correction is bounded to a small fraction of a yard per simulation step.
for(let r of ru)for(let b of blockers){
 let dx=r.x-b.x,dz=r.z-b.z,d=Math.hypot(dx,dz);
 if(d<.72&&d>.0001){let push=Math.min(.065,(.72-d)*.35),ux=dx/d,uz=dz/d;r.x+=ux*push;r.z+=uz*push;b.x-=ux*push;b.z-=uz*push;}
}
}refreshPocket();}
function refreshPocket(){contactTime=null;let wrap=0;for(let j=Math.ceil(.35/DT);j<=Math.floor(MAX_LIVE/DT);j++){let at=j*DT,q=qb(at),f=frameAt(at),gap=Infinity,nearest=null,rolling=extended&&side!==0&&at>ex;for(const p of f.ru){let d=dist(p,q);if(d<gap){gap=d;nearest=p;}}let reach=rolling?.95:.92;let shield=gap<reach&&nearest&&f.ol.concat(f.rx.filter((_,i)=>isBlocker(i))).some(b=>dist(b,nearest)<1.25&&dist(b,q)<gap&&lane(b,q,nearest)<.65);wrap=gap<reach&&!shield?wrap+DT:Math.max(0,wrap-DT*2);if(gap<.42||wrap>=(rolling?.13:.10)){contactTime=at;break;}}limit=contactTime??MAX_LIVE;}
function frameAt(time){let idx=cl(time/DT,0,sim.length-1),a=sim[Math.floor(idx)],b=sim[Math.min(sim.length-1,Math.ceil(idx))],u=idx-Math.floor(idx);return Object.fromEntries(['rx','cv','ru','ol'].map(k=>[k,a[k].map((p,i)=>P(mix(p.x,b[k][i].x,u),mix(p.z,b[k][i].z,u)))]));}
function samplePosition(key,i,time){let n=cl(time/DT,0,sim.length-1),j=Math.floor(n),u=n-j,a=sim[j][key][i],b=sim[Math.min(j+1,sim.length-1)][key][i];return P(mix(a.x,b.x,u),mix(a.z,b.z,u))}function route(i,time){return samplePosition('rx',i,time);}function cover(time){return frameAt(time).cv;}function qb(time){return qpos(time);}
function lane(p,a,b){let dx=b.x-a.x,dz=b.z-a.z,u=((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1);return u>.15&&u<.85?Math.hypot(p.x-a.x-dx*u,p.z-a.z-dz*u):99;}
 buildSim();
 return {sim,limit,contactTime};
}
function packSimulation(result){
 const keys=['rx','cv','ru','ol'],counts=keys.map(k=>result.sim[0][k].length),stride=counts.reduce((n,x)=>n+x*2,0),frames=new Float64Array(result.sim.length*stride);
 let at=0;for(const f of result.sim)for(const key of keys)for(const p of f[key]){frames[at++]=p.x;frames[at++]=p.z;}
 return {frames,counts,length:result.sim.length,limit:result.limit,contactTime:result.contactTime};
}
if(typeof self!=='undefined'&&typeof self.postMessage==='function'&&typeof document==='undefined')self.onmessage=event=>{
 const {id,input}=event.data||{};
 try{const started=performance.now(),result=packSimulation(calculateSimulation(input));self.postMessage({id,ok:true,result,computeMs:performance.now()-started},[result.frames.buffer]);}catch(error){self.postMessage({id,ok:false,error:String(error?.message||error)});}
};
if(typeof module!=='undefined')module.exports={calculateSimulation,packSimulation};
