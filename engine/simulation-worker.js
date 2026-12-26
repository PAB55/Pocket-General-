'use strict';
// Fixed-step trajectory kernel. Mirrored from index.html; parity test guards drift.
// Context is immutable per request; no UI, storage, network or random clock access.
function contactSkillSnapshot(ledger,role){
 const neutral={pick:1,tip:1};
 if(!["rush","coverage"].includes(role)||ledger?.schema!==1)return neutral;
 const r=ledger.roles?.[role];
 if(!r||![r.opportunities,r.picks,r.tips,r.misses].every(x=>Number.isSafeInteger(x)&&x>=0)||r.picks+r.tips+r.misses!==r.opportunities||r.opportunities<25||![r.expectedPicks,r.expectedTips].every(x=>Number.isFinite(x)&&x>=0)||r.expectedPicks+r.expectedTips>r.opportunities+1e-9)return neutral;
 const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),shrink=r.opportunities/(r.opportunities+40);
 const fit=(actual,expected,prior,min)=>expected<min?1:cl(1+((actual+prior)/(expected+prior)-1)*shrink,.80,1.20);
 return {pick:fit(r.picks,r.expectedPicks,5,3),tip:fit(r.tips,r.expectedTips,8,5)};
}
function individualContactOdds(odds,skill){
 if(!skill||![skill.pick,skill.tip].every(x=>Number.isFinite(x)&&x>=.8&&x<=1.2)||skill.pick===1&&skill.tip===1)return odds;
 const miss=Math.max(0,1-odds.pick-odds.tip),p=odds.pick*skill.pick,t=odds.tip*skill.tip,total=p+t+miss;
 return total>0?{pick:p/total,tip:t/total}:odds;
}
// Shared offensive protection signal, computed only from visible front geometry.
// No coverage identity, future trajectory, outcome, or random stream is an input.
function coordinatedProtection(front,hasBack){
 if(!Array.isArray(front)||front.length>7||front.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.z)))return {slide:0,extra:0,overload:false};
 const near=front.filter(p=>p.z>=0&&p.z<=3.5&&Math.abs(p.x)<=14),left=near.filter(p=>p.x<-1).length,right=near.filter(p=>p.x>1).length;
 const overload=near.length>=6,slide=Math.abs(left-right)>=2?Math.sign(right-left):0;
 return {slide,extra:overload&&hasBack===true?1:0,overload};
}
// Joint zone assignments from delayed receiver positions, never future routes.
function coordinatedZoneAssignments(receivers,bases,flags,previous=[],eligible=[]){
 const result=Array(bases.length).fill(-1);
 for(const deep of [false,true]){
  const defenders=bases.map((b,i)=>({b,i})).filter(x=>flags[x.i]===deep&&eligible[x.i]!==false).sort((a,b)=>a.b.x-b.b.x||a.i-b.i);
  const candidates=defenders.map(({b,i},k)=>{
   const left=k?(b.x+defenders[k-1].b.x)/2:-26.5,right=k+1<defenders.length?(b.x+defenders[k+1].b.x)/2:26.5;
   return receivers.flatMap((p,j)=>{
    const carry=previous[i]===j,overlap=carry?3.2:1.4,dx=Math.abs(p.x-b.x);
    if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||p.z<-12||dx>(deep?19:17)||p.x<left-overlap||p.x>right+overlap||deep&&p.z<(carry?5.5:8)||!deep&&p.z>(carry?23:19))return [];
    return [{j,cost:dx*.95+Math.abs(p.z-b.z)*(deep?.30:.55)-(deep?Math.max(0,p.z-14)*.19:0)-(carry?5.5:0)}];
   });
  });
  const memo=new Map(),solve=(k,mask)=>{
   if(k===defenders.length)return {cost:0,ids:[]};
   const key=k+':'+mask;if(memo.has(key))return memo.get(key);
   const tail=solve(k+1,mask);let best={cost:22+tail.cost,ids:[-1,...tail.ids]};
   for(const {j,cost} of candidates[k])if(!(mask&(1<<j))){const next=solve(k+1,mask|(1<<j)),value=cost+next.cost;if(value<best.cost)best={cost:value,ids:[j,...next.ids]};}
   memo.set(key,best);return best;
  };
  const chosen=solve(0,0).ids;defenders.forEach(({i},k)=>result[i]=chosen[k]);
 }
 return result;
}
// The rush unit establishes complementary lanes from its own alignment before the snap.
function coordinatedRushLanes(front){
 if(!Array.isArray(front)||front.length<3||front.length>7||front.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.z)))return null;
 const order=front.map((p,i)=>({i,x:p.x})).sort((a,b)=>a.x-b.x||a.i-b.i),result=Array(front.length);
 order.forEach(({i},k)=>{const edge=k===0||k===order.length-1,side=edge?(k===0?-1:1):0;result[i]={role:edge?'contain':'compress',side,lane:edge?side*2.5:(k-(order.length-1)/2)*1.35};});
 return result;
}
function coordinatedRushTarget(plan,p,q,teammates){
 if(!plan||!Number.isFinite(p?.x)||!Number.isFinite(p?.z)||!Number.isFinite(q?.x)||!Number.isFinite(q?.z))return null;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 // The edge maintains outside leverage until the QB is level with him. Interior lanes narrow as they close.
 const gap=Math.hypot(p.x-q.x,p.z-q.z);
 if(gap<1.8)return {x:q.x,z:q.z};
 if(plan.role==='contain'&&p.z>q.z+1.1)return {x:clamp(q.x+plan.lane,-25,25),z:q.z+.35};
 if(plan.role==='compress'&&p.z>q.z+1.4){const separation=teammates.some(d=>d!==p&&Math.abs(d.x-p.x)<.8&&Math.abs(d.z-p.z)<1.4),offset=plan.lane*(separation?1.15:.75);return {x:clamp(q.x+offset,-25,25),z:q.z+.20};}
 return {x:q.x,z:q.z};
}
// Delayed-observation pressure decision: open grass alone is not a viable passing outlet.
function viablePocketOutlet(q,frame,eligible,gap,closing,processing=75){
 if(!Number.isFinite(gap)||!Number.isFinite(closing)||closing<=0)return false;
 const timeToContact=Math.max(0,(gap-1.12)/closing),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),proc=Number.isFinite(processing)?clamp(processing,55,99):75;
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 function lane(d,a,b){const dx=b.x-a.x,dz=b.z-a.z,k=clamp(((d.x-a.x)*dx+(d.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);return distance(d,{x:a.x+k*dx,z:a.z+k*dz});}
 return frame.rx.some((r,i)=>{
  if(!eligible[i]||r.z< -5)return false;
  const sep=Math.min(...frame.cv.map(d=>distance(d,r))),clearance=Math.min(5,...frame.cv.concat(frame.ru).filter(d=>distance(d,q)>1.1).map(d=>lane(d,q,r)));
  const prep=(r.z>18?.32:r.z>9?.25:.20)*clamp(.48+(75-proc)*.008,.35,.95);
  // Allow a short decision/aim margin, but never assume future receiver separation or future contact time.
  return sep>=2.0&&clearance>=1.35&&timeToContact>=prep+.12;
 });
}
// Called receiver and QB share a shallow stem; quarterback confirms an observed window,
// never the receiver's private option target or future trajectory.
function sharedOptionReadBonus(slot,i,stem,receiver,previous,separation,clearance){
 if(slot!==i||!Array.isArray(stem)||!receiver||!previous||![stem[0],stem[1],receiver.x,receiver.z,previous.x,previous.z,separation,clearance].every(Number.isFinite))return 0;
 if(receiver.z<stem[1]-1.25||Math.abs(receiver.x-stem[0])>6.5||separation<2||clearance<1.5)return 0;
 const horizontal=Math.abs(receiver.x-previous.x),vertical=Math.abs(receiver.z-previous.z);
 if(horizontal<.12&&vertical>.22)return 0; // still running the stem, no confirmed break or settle
 return Math.min(.45,.15+.10*(separation-2)+.12*(clearance-1.5));
}
// Research-only veto: consider the whole movement path instead of always picking a direction.
function saferPocketEscapeLane(q,frame,previous,scan,top,rollDistance){
 if(!Number.isFinite(scan)||scan<0||!Number.isFinite(top)||top<=0||!frame.ru.length||frame.ru.length!==previous.ru.length)return null;
 const cap=(x,a,b)=>Math.max(a,Math.min(b,x)),samples=[.10,.20,.30,.45,.60,.80];
 const rush=frame.ru.map((d,i)=>{
  const last=previous.ru[i],dx=d.x-last.x,dz=d.z-last.z,scale=Math.min(1,8*.12/Math.max(1e-6,Math.hypot(dx,dz)))/.12;
  return {x:d.x,z:d.z,vx:dx*scale,vz:dz*scale};
 });
 const gaps=(dir)=>{
  let worst=Infinity,late=Infinity;
  for(const u of samples){
   const x=dir===null||dir===0?q.x:cap(q.x+dir*rollDistance(u,top),-24,24);
   const z=dir===null?q.z:dir===0?Math.min(-.75,q.z+Math.min(3.2,.5*9*u*u,top*.62*u)):Math.min(-.85,q.z-.95*Math.sin(Math.PI*cap(u/.95,0,1))+Math.min(4,.5*7*Math.max(0,u-.65)**2));
   const horizon=Math.min(.55,scan+u);
   for(const d of rush){
    const gap=Math.hypot(x-d.x-d.vx*horizon,z-d.z-d.vz*horizon);
    worst=Math.min(worst,gap);
    if(u>=.30)late=Math.min(late,gap);
   }
  }
  return {worst,late};
 };
 const hold=gaps(null),options=[];
 for(const dir of [0,-1,1]){
  if(dir!==0&&Math.abs(q.x+dir*rollDistance(.80,top))>22.5)continue;
  const lane=gaps(dir);
  if(lane.worst<1.35||lane.late<1.8||lane.late<hold.late+.55||lane.worst<hold.worst-.15)continue;
  options.push({dir,score:lane.worst+lane.late*.40-(dir===0?0:.15)});
 }
 options.sort((a,b)=>b.score-a.score);
 return options.length?options[0].dir:null;
}
function calculateSimulation(input,job=null){
 const {s,scenarioInfo:requestedScenario,seedPlay,hot,eyes,mir,preState,motionLog,difficulty,selectedQB,PROFILES,RECEIVERS,protection,passStyle,calledRun,aud,protectionChanged,blockRatings,opponentPressure}=input;
 let scenarioInfo=requestedScenario;
 const cover3FlightPreview=input.cover3FlightPreview===true&&input.practiceCoverThree===true&&!input.campaign&&s[5]==='Cover 3'&&!scenarioInfo?.tracking;
 for(const key of ['practiceCoverTwo','practiceCoverThree']){
  if(scenarioInfo?.[key]===true&&(input[key]!==true||input.campaign))scenarioInfo={...scenarioInfo,[key]:false};
 }
 let {extended,ex,side}=input;
 const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),ids=['X','H','Y','Z','RB'],goal=()=>100-Math.round(s[3]),man=()=>manScheme(s[5]);
 const coverageModel=['agent-snap','throw-probe'].includes(job?.kind)?job.coverageModel??null:null;
 const contactModel=['agent-snap','throw-probe'].includes(job?.kind)?job.contactModel??null:null;if(contactModel!==null&&!['reachable-v1','individual-v1'].includes(contactModel))throw Error('Invalid contact model');
 if(coverageModel!==null&&!['intercept-v1','flat-v1','leverage-v1','observed-leverage-v1'].includes(coverageModel))throw Error('Invalid coverage model');
 const DT=1/60,MAX_LIVE=8,CHIP_TIME=.75,camp=input.campaign?{roster:true}:null,isCampaign=()=>!!camp,rosterBlock=(_,k)=>blockRatings[k]||0,opponentIdentity=()=>({pressure:opponentPressure}),opponent=()=>null;
 const snapCalibration=input.calibrationLeague?{league:input.calibrationLeague}:null,calibrationTeam=()=>input.calibrationDefense||null;
 let sim=[],limit=MAX_LIVE,contactTime=null,contactRusher=null;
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
// Noise is a pure function of the play seed and key. Bound reuse to one seed.
function noise(k){if(!noise.cache||noise.seed!==seedPlay){noise.seed=seedPlay;noise.cache=new Map();}let cached=noise.cache.get(k);if(cached!==undefined)return cached;let x=Math.sin((seedPlay+13)*93.783+k*78.233)*43758.5453,v=x-Math.floor(x);if(noise.cache.size<8192)noise.cache.set(k,v);return v;}
function plan(i){return s[6][i];}
function bdbPoint(track,index,time){let n=cl(time*track.hz,0,track.frames.length-1),j=Math.floor(n),u=n-j,a=track.frames[j],b=track.frames[Math.min(j+1,track.frames.length-1)];return P(mix(a[index*2],b[index*2],u),mix(a[index*2+1],b[index*2+1],u))}
function bdbDuration(track){return (track.frames.length-1)/track.hz}
function bdbFrame(track,time,rush){let get=(offset,n)=>Array.from({length:n},(_,i)=>bdbPoint(track,offset+i,time));return {rx:get(1,5),ol:get(6,5),ru:get(11,rush),cv:get(11+rush,11-rush)}}
function bdbUnchanged(){return !!scenarioInfo?.tracking&&!aud&&!protectionChanged&&!motionLog.length&&!Object.keys(hot).length}
function bdbLiveAt(time){let track=scenarioInfo?.tracking;return bdbUnchanged()&&time<=bdbDuration(track)+1e-8&&(!extended||time<=ex)&&(!eyes.length||time<=eyes[0].at)}
function pressReleaseFactor(time,receiver,defender,skill){
 // A nearby press defender disrupts the initial release, not the entire route.
 if(!defender||time>=.55||time<0||receiver.z<-2||defender.z<receiver.z||Math.abs(receiver.x-defender.x)>1.65||defender.z-receiver.z>2.3)return 1;
 let strength=cl(.32-(skill-3)*.045,.17,.43),envelope=1-cl(time/.55,0,1);
 return 1-strength*envelope*envelope;
}
function routeCornerSpeed(max,angle,skill){
 // Preserve speed on rounded stems; hard cuts require a plant and deceleration.
 let turn=cl(angle/Math.PI,0,1),ability=cl((skill-3)*.055,-.13,.13);
 return cl(max*(1-turn*(.94-ability)),Math.min(1.5,max),max);
}
function defenderTurnFactor(p,target){
 let vx=p.vx,vz=p.vz,dx=target.x-p.x,dz=target.z-p.z,speed=Math.hypot(vx,vz),gap=Math.hypot(dx,dz);
 if(speed<2||gap<.2)return 1;
 let alignment=cl((vx*dx+vz*dz)/(speed*gap),-1,1),turn=(1-alignment)*.5;
 return 1-.32*turn*cl((speed-2)/5,0,1);
}
// Receiver endpoint braking: do not discard remaining momentum in
// one frame when a low-speed route runner reaches his spot.
function settleReceiverStop(p,acc){
 const speed=Math.hypot(p.vx,p.vz),remaining=Math.max(0,speed-acc*DT),ratio=remaining/(speed||1);
 p.vx*=ratio;p.vz*=ratio;
 p.x=cl(p.x+p.vx*DT,-25.8,25.8);
 p.z=cl(p.z+p.vz*DT,Math.max(-15,-s[3]-10),goal()+8);
}
function routeStep(p,i,time,q,rollMemo){
 let a=plan(i),j=Math.min(p.wp,a.length-1),w=a[j],target=P(w[0]*mir,w[1]),max=RECEIVERS[i][5]*(.95+.10*noise(1091+i*29)),acc=(14+RECEIVERS[i][1])*(.92+.16*noise(1093+i*31));
 let modeledCompetitive=difficulty>1.05&&!scenarioInfo?.tracking,skill=RECEIVERS[i][1];if(!scenarioInfo?.tracking)acc*=snapAcceleration(time,i===4?.55:.42,i===4?.30:.38);
 if(modeledCompetitive&&time<.55&&i!==4&&man()&&defenseVariant(scenarioInfo).name==='PRESS / INSIDE'){let initial=sim[0],factor=pressReleaseFactor(time,initial.rx[i],initial.cv[i],skill);max*=factor;acc*=factor;}
 if(extended&&side!==0&&(scenarioInfo?.playerRollout===true&&!scenarioInfo?.tracking?time>=ex+.16&&(time>=ex+.33||time>=ex+scrambleBreakDelay(i,rollMemo)):time>=ex+.24+(i%3)*.045)){target=scrambleTarget(p,i,time,rollMemo);if(dist(p,target)<.25&&Math.hypot(p.vx,p.vz)<.65){if(scenarioInfo?.settleBrake!==false&&!scenarioInfo?.tracking)settleReceiverStop(p,acc);else{p.vx=0;p.vz=0;}return;}move(p,target,max,acc,0,25.8,Math.max(-15,-s[3]-10),goal()+8);return;}
 // Route stems are followed until the break point; advance on crossing its plane as well as proximity.
 if(hot[i]==='OPTION'&&j>=a.length-1&&!scenarioInfo?.tracking){
  if(!p.optionTarget){
   // Commit once at the called stem using observed defender motion; no future frames or actual coverage label.
   const stem=a[Math.max(1,a.length-2)],anchor=P(stem[0]*mir,stem[1]),readLag=scenarioInfo?.hybridReceiverReads?cl(cl(.18-(skill-2.8)*.045,.10,.26)-(cl(RECEIVERS[i][8]??75,55,99)-75)*.003,.07,.34):.12,seen=sim[Math.max(0,sim.length-1-Math.round(readLag/DT))],prior=sim[Math.max(0,sim.length-1-Math.round((readLag+.12)/DT))];
   const defenders=seen.cv.map((d,k)=>P(d.x+cl((d.x-prior.cv[k].x)*1.5,-1.4,1.4),d.z+cl((d.z-prior.cv[k].z)*1.5,-1.4,1.4)));
   const nearest=Math.min(...seen.cv.map(d=>dist(d,p))),context=nearest<3.5?'option-tight':'option-space',candidates=[];
   for(const dx of [0,-4.5,4.5]){
    const t=P(cl(anchor.x+dx,-25.4,25.4),cl(anchor.z+(dx===0?-.8:.5),.5,goal()+5));
    if(dx!==0&&Math.abs(t.x-anchor.x)<2)continue;
    const clearance=Math.min(7,...defenders.map(d=>dist(d,t))),spacing=Math.min(7,...seen.rx.filter((_,k)=>k!==i&&!isBlocker(k)).map(r=>dist(r,t)));
    const anticipation=scenarioInfo?.hybridReceiverReads?cl((skill-1.2)/3.6+(cl(RECEIVERS[i][8]??75,55,99)-75)*.012,0,1):0,fit=1+.35*anticipation;const score=clearance+Math.min(5,spacing)*.30-.22*dist(p,t)+(dx===0&&nearest>=3.5?.70:0)+positionalActionBias(RECEIVERS[i][6],context,p.x,t.x)*fit+(scenarioInfo?.hybridReceiverReads?anticipation*.18*Math.min(3,spacing):0);
    candidates.push({t,score});
   }
   p.optionTarget=candidates.sort((a,b)=>b.score-a.score)[0].t;
  }
  target=p.optionTarget;
  // A receiver who sits or breaks into an option window must settle there
  // with the same bounded endpoint braking as an ordinary closed route.
  if(scenarioInfo?.settleBrake!==false&&scenarioInfo?.optionSettleShadow!==false&&dist(p,target)<.13&&Math.hypot(p.vx,p.vz)<.65){settleReceiverStop(p,acc);return;}
  move(p,target,max,acc,0,25.8,Math.max(-15,-s[3]-10),goal()+8);return;
 }
 let through=0;
 if(j<a.length-1){let next=a[j+1],prev=a[j-1],ux=(w[0]-prev[0])*mir,uz=w[1]-prev[1],vx=(next[0]-w[0])*mir,vz=next[1]-w[1],angle=Math.acos(cl((ux*vx+uz*vz)/(Math.hypot(ux,uz)*Math.hypot(vx,vz)||1),-1,1)),d=dist(p,target),along=(p.x-target.x)*ux+(p.z-target.z)*uz,corner=modeledCompetitive?routeCornerSpeed(max,angle,skill):cl(max*(1-angle/Math.PI*.86),1.5,max);
 if(d<.30||(along>=0&&d<1.4)||(d<1.0&&angle<.25)){p.wp++;w=a[p.wp];target=P(w[0]*mir,w[1]);}
 else{max=Math.min(max,Math.sqrt(corner*corner+2*acc*d));through=corner;}
 }
 // Settle on curls/hitches and at boundaries instead of oscillating around the last waypoint.
 if(p.wp>=a.length-1){let d=dist(p,target);if(d<.13&&Math.hypot(p.vx,p.vz)<.65){if(scenarioInfo?.settleBrake!==false&&!scenarioInfo?.tracking)settleReceiverStop(p,acc);else{p.vx=0;p.vz=0;}return}}
 move(p,target,max,acc,through,25.8,Math.max(-15,-s[3]-10),goal()+8);
}
// Smooth acceleration onset; no change to top speed or tracking replay coordinates.
function snapAcceleration(time,initial=.42,duration=.38){const u=cl(time/duration,0,1);return initial+(1-initial)*u*u*(3-2*u);}
function move(p,target,maxV,acc,through=0,maxX=26,minZ=Math.max(-15,-s[3]-10),maxZ=goal()+8){let dx=target.x-p.x,dz=target.z-p.z,d=Math.hypot(dx,dz);let speed=Math.min(maxV,Math.sqrt(through*through+2*acc*d));let vx=d?dx/d*speed:0,vz=d?dz/d*speed:0,ax=vx-p.vx,az=vz-p.vz,a=Math.hypot(ax,az),k=a?Math.min(1,acc*DT/a):0;p.vx+=ax*k;p.vz+=az*k;p.x=cl(p.x+p.vx*DT,-maxX,maxX);p.z=cl(p.z+p.vz*DT,minZ,maxZ);}
// Cross-face designed handoff: QB and offset back approach distinct
// exchange points from settled alignment, using the called gap and existing
// movement limits. Same-side/option/QB/draw/ordinary RPO retain their paths.
function designedHandoffAnchor(){
 if(scenarioInfo?.tracking||passStyle!=='rpo'||typeof calledRun==='undefined'||!calledRun||calledRun.qb||calledRun.option||calledRun.sneak||calledRun.delay)return null;
 const g=calledRun.dir*calledRun.gap,shifted=preState?.rx?.[4],rb=Number.isFinite(shifted?.x)&&Number.isFinite(shifted?.z)?shifted:P(s[6][4][0][0]*mir,s[6][4][0][1]);
 if(![g,rb.x,rb.z].every(Number.isFinite)||Math.sign(rb.x)*calledRun.dir!==-1)return null;
 const mid=P(rb.x/2,(rb.z-5)/2),dx=g-mid.x,dz=-mid.z,d=Math.hypot(dx,dz);
 return d>1e-9?P(mid.x+.55*dx/d,mid.z+.55*dz/d):mid;
}
// Ordinary same-side runs open toward the actual aligned back.
// Use the existing bounded QB fake footwork, not the legacy sine impulse.
function sameSideDesignedMesh(){
 if(scenarioInfo?.tracking||passStyle!=='rpo'||!calledRun||calledRun.qb||calledRun.option||calledRun.sneak||calledRun.delay||!['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER','DUO','MID ZONE'].includes(calledRun.name))return false;
 return Math.sign(preState?.rx?.[4]?.x??s[6][4][0][0]*mir)*calledRun.dir===1;
}
// A standalone shotgun RPO uses an offset back's actual cross-face mesh.
 // Same inside-zone exchange geometry as the designed run, but no called-run
 // label is supplied to defenders and no handoff is guaranteed by this path.
function standaloneRPOAnchor(){
 if(scenarioInfo?.tracking||passStyle!=='rpo'||calledRun)return null;
 const shift=preState?.rx?.[4],rb=Number.isFinite(shift?.x)&&Number.isFinite(shift?.z)?shift:P(s[6][4][0][0]*mir,s[6][4][0][1]);
 if(![rb.x,rb.z].every(Number.isFinite))return null;
 const side=Math.sign(rb.x)||mir,mid=P(rb.x/2,(rb.z-5)/2),dx=-side*2.65-mid.x,dz=-mid.z,d=Math.hypot(dx,dz);
 return d>1e-9?P(mid.x+.55*dx/d,mid.z+.55*dz/d):mid;
}
// Under-center sneak retains QB possession and starts from the actual aligned stance.
function designedQBSneakPathActive(concept){
 return !scenarioInfo?.tracking&&passStyle==='rpo'&&concept?.qb&&concept.sneak&&!concept.option&&concept.name==='QB SNEAK'&&scenarioInfo?.designedQBSneakPathShadow!==false;
}
function designedQBSneakPath(time,concept){
 const origin=P(0,-.9),target=P(concept.dir*.55,origin.z+2);
 const dx=target.x-origin.x,dz=target.z-origin.z,d=Math.hypot(dx,dz);
 const u=rolloutBrakingDistance(time,d,3.8,16)/d;
 return P(origin.x+dx*u,origin.z+dz*u);
}
// Same existing deterministic fixed-point mesh planning for DUO/WHAM.
function crossFaceNeedsBrake(anchor,initial){
 const start={...initial,vx:initial.vx||0,vz:initial.vz||0},side=Math.sign(start.x)||Math.sign(calledRun.dir)||1,mesh=P(anchor.x+.7*side,anchor.z+.55);
 for(let j=0;j*DT<=.85;j++){
  const at=j*DT;if(at>=.35&&dist(start,qpos(at))<=1.25)return false;
  const dx=mesh.x-start.x,dz=mesh.z-start.z,d=Math.hypot(dx,dz),through=d>1e-9?Math.max(0,(start.vx*dx+start.vz*dz)/d):0;
  move(start,mesh,8.8,19,Math.min(8.8,through));
 }
 return true;
}
function baseQB(time){
 let track=scenarioInfo?.tracking;
 if(track&&bdbUnchanged())return bdbPoint(track,0,time);
 if(designedQBSneakPathActive(typeof calledRun==='undefined'?null:calledRun))return designedQBSneakPath(time,calledRun);
 let origin=track?bdbPoint(track,0,0):P(0,-5);if(typeof calledRun!=='undefined'&&calledRun?.sneak)return P(0,-.9);let fake=['fake','rpo'].includes(passStyle);
 // A called quarterback run does not use a generic rightward handoff
 // fake. Power drives toward its authored inside lane; sweep opens
 // toward its authored perimeter landmark. Draw presents a pass set.
 // The same bounded QB launch envelope, no future defensive results.
 if(!track&&passStyle==='rpo'&&calledRun?.qb&&!calledRun.option&&scenarioInfo?.jointRunSweepShadow!==false){
  const top=PROFILES[selectedQB][6]*.62;
  if(calledRun.name==='QB DRAW')return P(origin.x,origin.z-rolloutBrakingDistance(time,1.1,top,9));
  if(calledRun.name==='QB POWER'||calledRun.name==='QB SWEEP'){
   const sweep=calledRun.name==='QB SWEEP',target=P(calledRun.dir*(sweep?calledRun.edge:calledRun.gap),sweep?Math.min(2.2,origin.z+3.6):2.2),dx=target.x-origin.x,dz=target.z-origin.z,d=Math.hypot(dx,dz);
   const u=d>0?rolloutBrakingDistance(time,d,top,9)/d:0;
   return P(origin.x+dx*u,origin.z+dz*u);
  }
 }

 const anchor=designedHandoffAnchor();if(anchor){const dx=anchor.x-origin.x,dz=anchor.z-origin.z,d=Math.hypot(dx,dz);if(d<1e-9)return origin;const k=rolloutBrakingDistance(time,d,PROFILES[selectedQB][6]*.62,9)/d;return P(origin.x+dx*k,origin.z+dz*k);}
 if(sameSideDesignedMesh()){
  const initial=preState?.rx?.[4]??P(s[6][4][0][0]*mir,s[6][4][0][1]),side=Math.sign(initial.x),top=PROFILES[selectedQB][6]*.62;
  return P(origin.x+side*rolloutBrakingDistance(time,.65,top,9),origin.z-rolloutBrakingDistance(Math.max(0,time-.65),1.1,top,9));
 }
 const rpoAnchor=standaloneRPOAnchor();if(rpoAnchor){
  const top=PROFILES[selectedQB][6]*.62,dx=rpoAnchor.x-origin.x,dz=rpoAnchor.z-origin.z,d=Math.hypot(dx,dz),peak=Math.min(top,Math.sqrt(d*9)),duration=peak>0?2*peak/9+Math.max(0,(d-peak*peak/9)/peak):0;
  const retreatStart=Math.max(.85,duration);
  if(time<=retreatStart){const u=d>1e-9?rolloutBrakingDistance(time,d,top,9)/d:0;return P(origin.x+dx*u,origin.z+dz*u);}
  const end=P(origin.x,origin.z-1.1),vx=end.x-rpoAnchor.x,vz=end.z-rpoAnchor.z,room=Math.hypot(vx,vz),u=room>1e-9?rolloutBrakingDistance(time-retreatStart,room,top,9)/room:0;
  return P(rpoAnchor.x+vx*u,rpoAnchor.z+vz*u);
 }
 if(passStyle==='fake'&&!scenarioInfo?.tracking&&!calledRun){
  const side=Math.sign(preState?.rx?.[4]?.x??s[6][4][0][0]*mir)||mir,top=PROFILES[selectedQB][6]*.62;
  // Existing fake sidestep and .65s fake window, with the same bounded
  // acceleration/braking as the designed mesh. Plant before pulling back.
  return P(origin.x+side*rolloutBrakingDistance(time,.65,top,9),origin.z-rolloutBrakingDistance(Math.max(0,time-.65),2.1,top,9));
 }
 // A modeled standard dropback starts at rest and settles at the same
 // intended depth. Reuse the established QB acceleration/braking envelope;
 // no instant speed at the snap and no change to recorded tracking or other calls.
 if(['standard','chip','screen'].includes(passStyle)&&!track&&!calledRun)return P(origin.x,origin.z-rolloutBrakingDistance(time,2.1,PROFILES[selectedQB][6]*.62,9));
 return P(origin.x+(fake?Math.sin(Math.PI*cl(time/.52,0,1))*.65:0),origin.z-(passStyle==='rpo'?1.1:2.1)*(1-Math.exp(-Math.max(0,time-(fake?.32:0))*3)));
}
function rolloutDistance(u,top,player=false){
 let acc=player?24:19,max=top*.94,run=max/acc;
 if(player&&scenarioInfo?.smoothRollout===true)return rolloutBrakingDistance(u,15,max,acc);
 return Math.min(15,u<run?.5*acc*u*u:max*(u-run)+.5*acc*run*run);
}
// Symmetric acceleration/braking envelope: no velocity jump at the destination.
function rolloutBrakingDistance(u,distance,max,acc){
 if(u<=0)return 0;
 const peak=Math.min(max,Math.sqrt(distance*acc)),ramp=peak/acc,rampDistance=.5*acc*ramp*ramp,coast=Math.max(0,(distance-2*rampDistance)/peak);
 if(u<ramp)return .5*acc*u*u;
 if(u<ramp+coast)return rampDistance+peak*(u-ramp);
 const remaining=Math.max(0,2*ramp+coast-u);
 return distance-.5*acc*remaining*remaining;
}
function rolloutArc(u,top,player=false){
 const t=cl(u/.95,0,1),climbTime=Math.max(0,u-(player?.55:.65));
 if(player&&scenarioInfo?.smoothRollout===true)return {x:rolloutDistance(u,top,player),z:-.78*Math.sin(Math.PI*t)**2+rolloutBrakingDistance(climbTime,4,Infinity,7)};
 return {x:rolloutDistance(u,top,player),retreat:(player?.78:.95)*Math.sin(Math.PI*t),climb:Math.min(4,.5*7*climbTime**2)};
}
function qpos(time){
 if(!extended||time<=ex)return baseQB(time);
 let base=baseQB(ex),u=time-ex,top=PROFILES[selectedQB][6];
 if(side===0){
  const room=Math.max(0,Math.min(3.2,-.75-base.z));
  if(scenarioInfo?.smoothStepUp===true&&!scenarioInfo?.tracking&&room>0){
   // Preserve the dropback momentum at the input. Brake before climbing,
   // then ease to a legal, stationary endpoint instead of stopping in one tick.
   const span=Math.min(DT,ex),v=span>0?Math.min(0,(base.z-baseQB(ex-span).z)/span):0,brake=-v/9;
   if(u<brake)return P(base.x,base.z+v*u+4.5*u*u);
   const retreat=v*brake/2;
   return P(base.x,base.z+retreat+rolloutBrakingDistance(u-brake,room-retreat,top*.62,9));
  }
  return P(base.x,Math.min(-.75,base.z+Math.min(3.2,.5*9*u*u,top*.62*u)));
 }
 // Arc behind the tackle, gain width first, then climb toward the line with eyes downfield.
 let player=scenarioInfo?.playerRollout===true&&!scenarioInfo?.tracking,arc=rolloutArc(u,top,player);
 if(player&&scenarioInfo?.smoothRollout===true&&['standard','chip','screen'].includes(passStyle)&&!calledRun){
  // Roll laterally while braking the actual incoming backward movement.
  // As in a pocket climb, preserve the observed velocity at the input;
  // the existing vertical retreat/climb arc starts only after that brake.
  const span=Math.min(DT,ex),v=span>0?Math.min(0,(base.z-baseQB(ex-span).z)/span):0,brake=-v/9;
  const z=u<brake?v*u+4.5*u*u:v*brake/2+rolloutArc(u-brake,top,true).z;
  return P(cl(base.x+side*arc.x,-24,24),Math.min(-.85,base.z+z));
 }
 return P(cl(base.x+side*arc.x,-24,24),Math.min(-.85,arc.z!==undefined?base.z+arc.z:base.z-arc.retreat+arc.climb));
}
function scrambleRoles(initial,eligible,rollSide,player=false){
 // One short outlet, one deep receiver, a comeback, and staggered crossing lanes.
 let order=eligible.slice().sort((a,b)=>initial[a].z-initial[b].z||a-b),roles={};
 if(!order.length)return roles;
 // Offer the QB a nearby, reachable outlet instead of dragging the back across the formation.
 let outlet=player?order.slice().sort((i,j)=>{
  const cost=p=>Math.hypot((p.x-rollSide*8)*.9,(p.z-3.5)*1.15);
  return cost(initial[i])-cost(initial[j])||i-j;
 })[0]:order.includes(4)?4:order[0];roles[outlet]='outlet';order=order.filter(i=>i!==outlet);
 if(order.length)roles[order.pop()]='deep';
 if(order.length>1){let comeback=order.slice().sort((a,b)=>Math.abs(initial[a].x-rollSide*20)-Math.abs(initial[b].x-rollSide*20)||initial[b].z-initial[a].z)[0];roles[comeback]='comeback';order=order.filter(i=>i!==comeback);}
 for(let [k,i] of order.entries())roles[i]=k===0?'cross':'backside';
 return roles;
}
// The saved frame at the rollout command is fixed within this trajectory.
function rolloutRolesAt(origin,player,memo){
 if(memo?.roles&&memo.origin===origin)return memo.roles;
 const roles=scrambleRoles(origin.rx,ids.map((_,j)=>j).filter(j=>!isBlocker(j)),side,player);
 if(memo){memo.origin=origin;memo.roles=roles;}
 return roles;
}
function scrambleBreakDelay(i,rollMemo){
 const player=scenarioInfo?.playerRollout===true&&!scenarioInfo?.tracking;
 if(!player)return .24+(i%3)*.045;
 const origin=sim[Math.min(sim.length-1,Math.floor(ex/DT))];
 const roles=rolloutRolesAt(origin,true,rollMemo);
 return roles[i]==='outlet'?.16:.24+(i%3)*.045;
}
function scrambleAnchor(role,rollSide,depth){
 let end=depth+6,scale=Math.min(1,end/30),z=v=>cl(v*scale,1.2,end-.7);
 return role==='outlet'?P(rollSide*19,z(5)):role==='deep'?P(rollSide*15,z(27)):role==='comeback'?P(rollSide*23,z(17)):role==='cross'?P(rollSide*7,z(12)):P(-rollSide*12,z(21));
}
function positionalActionBias(profile,context,fromX,toX){
 const delta=Math.abs(toX)-Math.abs(fromX),action=delta>.8?'outside':delta<-.8?'inside':'hold',v=profile?.[context]?.[action];
 return Number.isFinite(v)?cl(v,-.45,.45):0;
}
function scrambleTarget(p,i,time,rollMemo){
 // Receivers recognize the rollout after a short delay and re-evaluate spaced windows at intervals.
 if(p.drill&&time<p.drill.until)return p.drill.target;
 let origin=sim[Math.min(sim.length-1,Math.floor(ex/DT))],player=scenarioInfo?.playerRollout===true&&!scenarioInfo?.tracking,roles=rolloutRolesAt(origin,player,rollMemo),role=roles[i]||'cross';
 let readLag=scenarioInfo?.hybridReceiverReads?cl(.20-(cl(RECEIVERS[i][8]??75,55,99)-75)*.004,.10,.30):.20,delayed=sim[Math.max(0,Math.floor((time-readLag)/DT))],policyContext='scramble'+(Math.min(...delayed.cv.concat(delayed.ru).map(d=>dist(d,p)))<3.5?'-congested':'-open'),anchor=scrambleAnchor(role,side,goal()),best=null;let start=origin.rx[i],q=qpos(Math.max(ex,time-readLag));if(role==='deep')anchor.z=cl(Math.max(anchor.z,start.z+6),1,goal()+5.5);if(role==='comeback')anchor.z=cl(Math.min(anchor.z,Math.max(5,start.z-3)),1,goal()+5.5);if(role==='outlet'){anchor.x=cl(q.x+side*7,-23,23);if(player)anchor.z=cl(start.z,2,Math.min(6,goal()+3));}
 for(let dx of [-3,0,3])for(let dz of [-2,0,2]){
  let target=P(cl(anchor.x+dx,-24.5,24.5),cl(anchor.z+dz,1,goal()+5.5));
  let clearance=Math.min(...delayed.cv.map(d=>dist(d,target)),...delayed.ru.map(d=>dist(d,target)+1));
  let spacing=Math.min(...delayed.rx.filter((_,j)=>j!==i&&!isBlocker(j)).map(d=>dist(d,target)),8);
  let laneRisk=Math.min(...delayed.cv.concat(delayed.ru).map(d=>lane(d,q,target))),score=Math.min(7,clearance)*1.15+Math.min(5,spacing)*.65+Math.min(3,laneRisk)*.45-.27*dist(p,target)-.32*(Math.abs(dx)+Math.abs(dz))+positionalActionBias(RECEIVERS[i][6],policyContext,p.x,target.x);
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
// Reserve the actual backside power guard from the first step. The
// remaining real blockers still use the existing one-to-one front matching.
function powerPullSlot(){return !scenarioInfo?.tracking&&passStyle==='rpo'&&scenarioInfo?.jointRunSweepShadow!==false&&calledRun&&!calledRun.option&&['POWER','QB POWER'].includes(calledRun.name)?(calledRun.dir>0?1:3):-1;}
// A pulling guard can bend downhill as soon as the actual line is
// clear. Use swept point-to-segment body clearance, not a fixed timer.
function powerPullLaneClear(p,aim,linemen,index){
 const dx=aim.x-p.x,dz=aim.z-p.z,len=dx*dx+dz*dz;
 return linemen.every((other,i)=>{if(i===index)return true;const u=len>0?cl(((other.x-p.x)*dx+(other.z-p.z)*dz)/len,0,1):0;return Math.hypot(other.x-p.x-u*dx,other.z-p.z-u*dz)>=.72;});
}
function powerBaseAssignments(ru,ol,extra,slide){
 const pull=powerPullSlot();if(pull<0)return protectionAssignments(ru,ol,extra,slide);
 const active=ol.filter((_,i)=>i!==pull),ids=protectionAssignments(ru,active,extra,slide);
 return ids.map(i=>i>=pull?i+1:i);
}
// Hinge the actual backside tackle into the vacated inside gap if
// that threat is free and the existing assignment is wider outside.
// No added blocker: the real outside defender remains in pursuit.
function powerHingePlan(ru,ol,extra,slide){
 const ids=powerBaseAssignments(ru,ol,extra,slide),pull=powerPullSlot();
 if(pull<0||extra.length)return {ids,changed:false};
 const dir=calledRun.dir,tackle=dir>0?0:4,outer=ids.indexOf(tackle),b=ol[tackle],g=ol[pull];
 if(outer<0||dir*(ru[outer].x-b.x)>=0)return {ids,changed:false};
 const inside=ru.map((d,j)=>({d,j})).filter(({d,j})=>ids[j]<0&&dir*(d.x-b.x)>0&&dir*(d.x-g.x)<=0&&dist(b,d)<3).sort((a,b2)=>dist(b,a.d)-dist(b,b2.d)||a.j-b2.j)[0];
 if(!inside)return {ids,changed:false};
 ids[outer]=-1;ids[inside.j]=tackle;return {ids,changed:true,outer};
}
function powerRunAssignments(ru,ol,extra,slide){return powerHingePlan(ru,ol,extra,slide).ids;}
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
function defenseIQ(level){return level<.95?{recognition:.28,manLag:.23,carry:.66,leverage:1.5,rushDelay:.45,breakDelay:.30,eyePull:3.5}:level>1.05?{recognition:.085,manLag:.085,carry:1,leverage:.45,rushDelay:-1.15,breakDelay:.10,eyePull:1.3}:{recognition:.15,manLag:.105,carry:.90,leverage:.85,rushDelay:0,breakDelay:.17,eyePull:2.1}}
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
function patternZoneAssignments(receivers,bases,deepFlags,previous=[],eligible=[]){
 // Each layer maintains lateral territory; a carried threat gets a wider release boundary.
 let assigned=Array(bases.length).fill(-1);
 for(let deep of [false,true]){
  let defenders=bases.map((b,i)=>({b,i})).filter(x=>deepFlags[x.i]===deep&&eligible[x.i]!==false).sort((a,b)=>a.b.x-b.b.x||a.i-b.i),pairs=[],used=new Set();
  for(let k=0;k<defenders.length;k++){
   let {b,i}=defenders[k],left=k?(b.x+defenders[k-1].b.x)/2:-26.5,right=k+1<defenders.length?(b.x+defenders[k+1].b.x)/2:26.5;
   for(let j=0;j<receivers.length;j++){
    let p=receivers[j],carry=previous[i]===j,overlap=carry?3.2:1.4,dx=Math.abs(p.x-b.x);
    if(p.z<-12||dx>(deep?19:17)||p.x<left-overlap||p.x>right+overlap)continue;
    if(deep&&p.z<(carry?5.5:8)||!deep&&p.z>(carry?23:19))continue;
    let cost=dx*.95+Math.abs(p.z-b.z)*(deep?.30:.55)-(deep?Math.max(0,p.z-14)*.19:0)-(carry?5.5:0);
    pairs.push({i,j,cost});
   }
  }
  pairs.sort((a,b)=>a.cost-b.cost||a.i-b.i||a.j-b.j);
  for(let q of pairs)if(assigned[q.i]<0&&!used.has(q.j)){assigned[q.i]=q.j;used.add(q.j)}
 }
 return assigned;
}
function competitiveManTarget(past,previous,help,variant,mirror,room,older=null){
 // Use only observed movement and nearby deep help; play the opposite shoulder.
 const inside=Math.sign(-past.x)||mirror,helpSide=help&&Math.abs(help.x-past.x)>2?Math.sign(help.x-past.x):0;
 const shoulder=variant.name==='PRESS / INSIDE'?inside:helpSide?-helpSide:inside;
 // A defender reads a break from delayed movement, not the receiver's future route.
 const dx=past.x-previous.x,dz=past.z-previous.z,ox=older?previous.x-older.x:dx,oz=older?previous.z-older.z:dz,mag=Math.hypot(dx,dz)*Math.hypot(ox,oz),turn=mag>.09?cl((1-(dx*ox+dz*oz)/mag)*.5,0,1):0;
 const leadX=cl(mix(dx,ox,turn*.65)/.12*.085,-1.05,1.05),leadZ=cl(mix(dz,oz,turn*.65)/.12*.085,-1.05,1.05);
 const cushion=variant.name==='OFF / BAIL'?1.15:variant.name==='PRESS / INSIDE'?.25:.55;
 return P(cl(past.x+leadX+shoulder*.65,-25.5,25.5),cl(past.z+leadZ+cushion,-8,room+6));
}
function competitiveReadPoint(past,previous){
 if(!past||!previous||past.z<-50)return past;
 return P(cl(past.x+cl((past.x-previous.x)*.75,-1.1,1.1),-25.5,25.5),past.z+cl((past.z-previous.z)*.75,-1.1,1.1));
}
function disguiseTarget(initial,target,time,roll){
 // Hold the two-high presentation briefly, then rotate smoothly to the real assignment.
 const start=.16+.14*roll,duration=.48+.12*roll,u=cl((time-start)/duration,0,1),smooth=u*u*(3-2*u);
 return P(mix(initial.x,target.x,smooth),mix(initial.z,target.z,smooth));
}
function competitiveZoneTarget(base,receiver,deep,eye,variant,time,initial,scheme='',bounds=null){
 // Zone defenders drop to their own landmark, then carry observed threats within their responsibility.
 const room=goal(),wide=Math.abs(base.x)>15,half=scheme==='Cover 2'||scheme==='Cover 2 Man'||scheme==='Tampa 2',quarters=scheme==='Cover 4'||scheme==='Cover 6'||scheme==='Cover 9';
 const u=cl(time/(deep?1.65:.95),0,1),drop=u*u*(3-2*u);
 const depth=deep?Math.min(room+4,Math.min(base.z,initial.z+(half?8:quarters?6.5:9)*drop)):Math.min(room+3,mix(initial.z,Math.min(base.z,wide&&half?6.5:wide?8:11),drop));
 const landmark=P(base.x,depth),shade=deep&&eye?eye.side*defenseIQ(difficulty).eyePull:0,lo=Math.max(-25.5,bounds?.left??-25.5),hi=Math.min(25.5,bounds?.right??25.5),width=hi-lo;
 if(!receiver)return P(cl(landmark.x+shade,lo,hi),cl(landmark.z,.8,room+6));
 const dx=receiver.x-landmark.x;
 if(deep){
  const carry=cl((receiver.z-7)/7,0,1),x=landmark.x+cl(dx*(half?.80:quarters?.94:.88),-width*.53,width*.53)*carry;
  const cushion=quarters?2.2:half?3.6:3.0,z=Math.max(depth-1.2,receiver.z+cushion);
  return P(cl(x+shade,lo,hi),cl(z,.8,room+6));
 }
 const flat=wide&&half,carry=cl((time-.18)/.65,0,1),x=landmark.x+cl(dx*(flat?.83:.90),-width*.60,width*.60)*carry;
 const targetZ=cl(receiver.z+(flat?.65:1.25)+variant.flat*.25,Math.max(.8,landmark.z-(flat?4.5:3.8)),Math.min(room+5,landmark.z+(flat?3.2:5.0)));
 return P(cl(x,lo,hi),cl(mix(depth,targetZ,carry),.8,room+5));
}
function zoneResponsibility(bases,flags,index,eligible){
 const layer=bases.map((p,i)=>({p,i})).filter(x=>flags[x.i]===flags[index]&&eligible[x.i]!==false).sort((a,b)=>a.p.x-b.p.x||a.i-b.i),k=layer.findIndex(x=>x.i===index);
 if(k<0)return null;const x=bases[index].x,margin=flags[index]?2.2:2.0;
 return {left:k?(x+layer[k-1].p.x)/2-margin:-25.5,right:k+1<layer.length?(x+layer[k+1].p.x)/2+margin:25.5};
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
function observedLeverage(target,past,previous,older,opts){
 const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
 if(!past||!previous||!older||![target.x,target.z,past.x,past.z,previous.x,previous.z,older.x,older.z,opts.room].every(Number.isFinite)||past.z<-6)return target;
 const vx=(past.x-previous.x)/.12,vz=(past.z-previous.z)/.12,ox=(previous.x-older.x)/.12,oz=(previous.z-older.z)/.12,speed=Math.hypot(vx,vz),prior=Math.hypot(ox,oz);
 if(speed<2||prior<2)return target;
 const alignment=cl((vx*ox+vz*oz)/(speed*prior),-1,1);
 const stability=cl((alignment-.35)/.65,0,1)*cl(1-Math.abs(speed-prior)/8,0,1);
 const rating=Number.isFinite(opts.rating)?cl(opts.rating,55,99):75;
 const lead=(.05+.095*(rating-55)/44)*stability;
 const dx=cl(vx*lead,-.85,.85),dz=cl(vz*lead,-.85,.85);
 const shift=(v,d,lo,hi)=>d>0?Math.min(d,Math.max(0,hi-v)):Math.max(d,Math.min(0,lo-v));
 // Deep zone cannot jump a route downhill; underneath defenders keep their responsibility.
 return {x:target.x+shift(target.x,dx,opts.left??-25.5,opts.right??25.5),z:target.z+shift(target.z,opts.deep?Math.max(0,dz):dz,opts.man?-8:.8,opts.room+(opts.man||opts.deep?6:5))};
}
// Tackle contact belongs to a specific rusher. A blocked defender cannot
// mask another defender, and two defenders cannot share a wrap clock.
function pocketContactStep(frame,q,reach,hold,clocks){
 let blockers=null;
 for(let i=0;i<frame.ru.length;i++){
  const r=frame.ru[i],gap=dist(r,q);
  if(gap<.42)return i;
  let shield=false;
  if(gap<reach){
   blockers??=frame.ol.concat(frame.rx.filter((_,j)=>isBlocker(j)));
   shield=blockers.some(b=>dist(b,r)<1.25&&dist(b,q)<gap&&lane(b,q,r)<.65);
  }
  clocks[i]=gap<reach&&!shield?clocks[i]+DT:Math.max(0,clocks[i]-DT*2);
  if(clocks[i]>=hold)return i;
 }
 return -1;
}
function lineSpacingShadow(){return scenarioInfo?.lineSpacingShadow!==false&&!scenarioInfo?.tracking&&!calledRun&&['standard','fake','chip'].includes(passStyle);}
function separateTeammates(players){
 for(let i=0;i<players.length;i++)for(let k=i+1;k<players.length;k++){
  const a=players[i],b=players[k],dx=b.x-a.x,dz=b.z-a.z;
  if(dx*dx+dz*dz>=.72*.72)continue;
  const d=Math.hypot(dx,dz);
  const ux=d>.0001?dx/d:1,uz=d>.0001?dz/d:0,closing=(b.vx-a.vx)*ux+(b.vz-a.vz)*uz;
  if(closing<0){const impulse=-closing/2;a.vx-=ux*impulse;a.vz-=uz*impulse;b.vx+=ux*impulse;b.vz+=uz*impulse;}
  const push=Math.min(.065,(.72-d)*.35);
  a.x-=ux*push;a.z-=uz*push;b.x+=ux*push;b.z+=uz*push;
 }
}
function separateFromQB(players,prior,current){
 const vx=(current.x-prior.x)/DT,vz=(current.z-prior.z)/DT;
 for(const p of players){
  const dx=p.x-current.x,dz=p.z-current.z;
  if(dx*dx+dz*dz>=.72*.72)continue;
  const d=Math.hypot(dx,dz),ux=d>.0001?dx/d:1,uz=d>.0001?dz/d:0,closing=(p.vx-vx)*ux+(p.vz-vz)*uz;
  if(closing<0){p.vx-=ux*closing;p.vz-=uz*closing;}
  const push=Math.min(.065,(.72-d)*.35);
  p.x+=ux*push;p.z+=uz*push;
 }
}
// Swept same-team contact uses the existing body radius, not blanket position projection.
function runLineAdvance(players,prior,immovable=null,eligiblePair=null){
 const radius=.72;
 // Clip only approaching relative displacement at the observed contact plane.
 // A separating pair (including initially close shoulders) is not pushed apart.
 for(let pass=0;pass<6;pass++){let corrected=false;for(let i=0;i<players.length;i++)for(let j=i+1;j<players.length;j++){
  if(eligiblePair&&!eligiblePair(i,j))continue;
  const a=players[i],b=players[j],oldA=prior[i],oldB=prior[j];
  const x=oldB.x-oldA.x,z=oldB.z-oldA.z,xx=b.x-a.x,zz=b.z-a.z;
  // A linear sweep cannot meet this disc if either axis stays outside
  // it on the same side. This culls distant pairs without changing contact.
  if(x>radius&&xx>radius||x<-radius&&xx<-radius||z>radius&&zz>radius||z<-radius&&zz<-radius)continue;
  const ia=immovable?.has(i)?0:1,ib=immovable?.has(j)?0:1,inv=ia+ib;if(!inv)continue;
  const start=Math.hypot(x,z);if(start<1e-8)continue;
  const dx=xx-x,dz=zz-z,qa=dx*dx+dz*dz,qb=x*dx+z*dz;
  if(qb>=0||qa<1e-12)continue;
  const rr=Math.min(start,radius),qc=start*start-rr*rr,det=qb*qb-qa*qc;
  if(det<0)continue;
  const t=(-qb-Math.sqrt(det))/qa;
  if(t<0||t>=1)continue;
  const ux=(x+t*dx)/rr,uz=(z+t*dz)/rr;
  const closing=(dx*ux+dz*uz)*(1-t);
  if(closing>=0)continue;
  const push=-closing/inv;corrected=true;
  a.x-=ux*push*ia;a.z-=uz*push*ia;b.x+=ux*push*ib;b.z+=uz*push*ib;
  const relative=(b.vx-a.vx)*ux+(b.vz-a.vz)*uz;
  if(relative<0){const impulse=-relative/inv;a.vx-=ux*impulse*ia;a.vz-=uz*impulse*ia;b.vx+=ux*impulse*ib;b.vz+=uz*impulse*ib;}
 }if(!corrected)break;}
}
// A direct snap during an automatic defensive shift keeps the actual incoming
// velocity of the frozen alignment; receipt is derived from the same analytic path.
function integrateContactStep(input, dt=1/60, radius=.72, {epsilon=1e-10,maxEvents=32,maxIterations=256,eligiblePair=null,broadphase=false}={}) {
 const states=input.map(p=>({...p})).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 if(new Set(states.map(x=>x.id)).size!==states.length||!states.every(p=>[p.x,p.z,p.vx,p.vz,p.invMass].every(Number.isFinite)&&p.invMass>=0)||!Number.isFinite(dt)||dt<=0||radius<=0)throw Error('invalid step input');
 const pairs=[];
 for(let i=0;i<states.length;i++)for(let j=i+1;j<states.length;j++){
  const a=states[i],b=states[j];if(eligiblePair&&!eligiblePair(a,b))continue;const r=Math.min(radius,Math.hypot(b.x-a.x,b.z-a.z));
  if(a.invMass+b.invMass>0){if(r<=epsilon)return {ok:false,reason:'coincident initial bodies',time:0,states,trace:[],segments:[]};pairs.push({i,j,r});}
 }
 const trace=[],segments=[];let left=dt,time=0;
 const advance=t=>{if(t<=0)return;segments.push({from:time,duration:t,velocities:states.map(p=>({id:p.id,vx:p.vx,vz:p.vz}))});for(const p of states){p.x+=p.vx*t;p.z+=p.vz*t;}time+=t;left=Math.max(0,left-t);};
 function rel(pair){const a=states[pair.i],b=states[pair.j],x=b.x-a.x,z=b.z-a.z,dx=b.vx-a.vx,dz=b.vz-a.vz;return {a,b,x,z,dx,dz,d:Math.hypot(x,z)};}
 function collision(pair){
  // Conservative swept-axis rejection during the current remaining step.
  // Recomputed after every impulse, so newly reachable contacts are kept.
  if(broadphase){const a=states[pair.i],b=states[pair.j];if(Math.abs(b.x-a.x)>pair.r+Math.abs(b.vx-a.vx)*left+epsilon*10||Math.abs(b.z-a.z)>pair.r+Math.abs(b.vz-a.vz)*left+epsilon*10)return Infinity;}
  const {x,z,dx,dz,d}=rel(pair),q=x*dx+z*dz;if(q>=-epsilon)return Infinity;if(d<=pair.r+epsilon)return 0;const a=dx*dx+dz*dz,c=d*d-pair.r*pair.r,disc=q*q-a*c;if(a<=epsilon||disc<0)return Infinity;const t=c/(-q+Math.sqrt(disc));return t>=0&&t<=left+epsilon?t:Infinity;}
 for(let event=0;left>epsilon;event++){
  if(event>=maxEvents)return {ok:false,reason:'event limit',time,states,trace,segments};
  const times=pairs.map(collision),first=Math.min(...times);
  if(!Number.isFinite(first)||first>left){advance(left);break;}
  advance(Math.min(left,first));
  // Include the entire touching cluster, including pairs currently separating:
  // another impulse can make that pair close. Stable IDs make order explicit.
  const active=pairs.filter(p=>{if(broadphase){const a=states[p.i],b=states[p.j],r=p.r+epsilon*10;if(Math.abs(b.x-a.x)>r||Math.abs(b.z-a.z)>r)return false;}return rel(p).d<=p.r+epsilon*10;}).map(p=>{const r=rel(p);return {...p,nx:r.x/r.d,nz:r.z/r.d,impulse:0,pre:r.dx*r.x/r.d+r.dz*r.z/r.d};});
  if(!active.length)return {ok:false,reason:'missing contact',time,states,trace,segments};
  const normal=p=>{const a=states[p.i],b=states[p.j];return (b.vx-a.vx)*p.nx+(b.vz-a.vz)*p.nz;};
  let converged=false;
  for(let iter=0;iter<maxIterations;iter++){
   for(const p of active){const a=states[p.i],b=states[p.j],delta=Math.max(0,p.impulse-normal(p)/(a.invMass+b.invMass))-p.impulse;p.impulse+=delta;
    a.vx-=delta*p.nx*a.invMass;a.vz-=delta*p.nz*a.invMass;b.vx+=delta*p.nx*b.invMass;b.vz+=delta*p.nz*b.invMass;}
   if(active.every(p=>normal(p)>=-epsilon&&(p.impulse<=epsilon||Math.abs(normal(p))<=epsilon))){converged=true;break;}
  }
  if(!converged)return {ok:false,reason:'cluster convergence',time,states,trace,segments};
  const applied=active.filter(p=>p.impulse>epsilon);
  if(!applied.length)return {ok:false,reason:'zero impulse closure',time,states,trace,segments};
  for(const p of applied){const a=states[p.i],b=states[p.j];trace.push({time,a:a.id,b:b.id,normal:[p.nx,p.nz],impulse:p.impulse,pre:p.pre,post:normal(p),radius:p.r,positions:[{x:a.x,z:a.z},{x:b.x,z:b.z}],kinematic:a.invMass===0||b.invMass===0});}
 }
 if(left>0)advance(left);
 return {ok:true,time,states,trace,segments};
}

function runLineAdvanceImpulse(players,prior,group,stats){
 const free=players.map((p,i)=>({id:String(i).padStart(2,'0'),x:prior[i].x,z:prior[i].z,vx:p.vx,vz:p.vz,invMass:1}));
 const residual=Math.max(...free.map((p,i)=>Math.hypot(p.x+p.vx*DT-players[i].x,p.z+p.vz*DT-players[i].z)));
 stats.calls++;stats.maxResidual=Math.max(stats.maxResidual,residual);
 if(residual>1e-8){stats.incompatible++;if(stats.examples.length<8)stats.examples.push({kind:'incompatible',group,residual});return runLineAdvance(players,prior);}
 const out=integrateContactStep(free,DT);
 if(!out.ok){stats.unresolved++;if(stats.examples.length<8)stats.examples.push({kind:'unresolved',group,reason:out.reason});return runLineAdvance(players,prior);}
 if(!out.trace.length)return; // exact original free proposal, no extra arithmetic
 stats.contacts+=out.trace.length;stats.stepsWithContact++;
 for(let i=0;i<players.length;i++){
  const q=out.states[i],p=players[i],initial=free[i];let x=initial.x,z=initial.z;
  for(const seg of out.segments){const u=seg.velocities[i];x+=seg.duration*u.vx;z+=seg.duration*u.vz;}
  stats.maxReintegrate=Math.max(stats.maxReintegrate,Math.hypot(q.x-x,q.z-z));
  stats.maxVelocityChange=Math.max(stats.maxVelocityChange,Math.hypot(p.vx-q.vx,p.vz-q.vz));stats.maxPosChange=Math.max(stats.maxPosChange,Math.hypot(p.x-q.x,p.z-q.z));
  p.x=q.x;p.z=q.z;p.vx=q.vx;p.vz=q.vz;
 }
}
// A physical body-normal contact is distinct from a successful tackle.
// Keep the actual tackle decisions and cooldown intact; integrate the
// carrier against real opponent bodies only, never a fabricated wrap.
// Only commit the shared path when an actual cross-group impulse occurred.
function runCarrierLineAdvanceImpulse(off,def,priorOff,priorDef,carrier,ctx,stats){
 const recovering=new Set();for(let j=0;j<def.length;j++)if((ctx?.cooldown[j]||0)>ctx.time)recovering.add(j);
 const separate=()=>{runLineAdvanceImpulse(off,priorOff,'off',stats);runLineAdvanceImpulse(def,priorDef,'def',stats);};
 const players=off.concat(def),prior=priorOff.concat(priorDef),free=players.map((p,i)=>({id:String(i).padStart(2,'0'),team:i<off.length?'off':'def',carrier:i===carrier,recovering:i>=off.length&&recovering.has(i-off.length),x:prior[i].x,z:prior[i].z,vx:p.vx,vz:p.vz,invMass:1}));
 const runner=free[carrier],reachable=def.some((_,j)=>{const d=free[off.length+j],dx=d.x-runner.x,dz=d.z-runner.z;return Math.hypot(dx,dz)<=.72+DT*(Math.hypot(runner.vx,runner.vz)+Math.hypot(d.vx,d.vz));});
 if(!reachable)return separate();
 const residual=Math.max(...free.map((p,i)=>Math.hypot(p.x+p.vx*DT-players[i].x,p.z+p.vz*DT-players[i].z)));
 const fallback=reason=>{stats.carrierFallback=(stats.carrierFallback||0)+1;if(stats.examples.length<8)stats.examples.push({kind:'carrier',reason,residual});return separate();};
 if(residual>1e-8)return fallback('incompatible');
 const eligible=(a,b)=>a.team===b.team||a.carrier||b.carrier;
 const result=integrateContactStep(free,DT,.72,{eligiblePair:eligible});
 if(!result.ok)return fallback(result.reason);
 const crossing=result.trace.filter(c=>free[Number(c.a)].team!==free[Number(c.b)].team);
 if(!crossing.length)return separate();
 stats.carrierSteps=(stats.carrierSteps||0)+1;stats.carrierContacts=(stats.carrierContacts||0)+crossing.length;stats.recoveryContacts=(stats.recoveryContacts||0)+crossing.filter(c=>free[Number(c.a)].recovering||free[Number(c.b)].recovering).length;stats.contacts+=result.trace.length;stats.stepsWithContact++;
 stats.carrierMaxImpulse=Math.max(stats.carrierMaxImpulse||0,...crossing.map(c=>c.impulse));
 for(let i=0;i<players.length;i++){
  const q=result.states[i],p=players[i],initial=free[i];let x=initial.x,z=initial.z;
  for(const seg of result.segments){const u=seg.velocities[i];x+=seg.duration*u.vx;z+=seg.duration*u.vz;}
  stats.maxReintegrate=Math.max(stats.maxReintegrate,Math.hypot(q.x-x,q.z-z));stats.maxVelocityChange=Math.max(stats.maxVelocityChange,Math.hypot(p.vx-q.vx,p.vz-q.vz));stats.maxPosChange=Math.max(stats.maxPosChange,Math.hypot(p.x-q.x,p.z-q.z));p.x=q.x;p.z=q.z;p.vx=q.vx;p.vz=q.vz;
 }
}
// One continuous contact solve for the actual normal designed run actors.
// Kinematic QB follows the existing authored fake, never a phantom collider.
function runFullBodyContactAdvance(players,prior,offN,carrier,qbIndex,ctx,stats){
 const fixed=qbIndex!==carrier?new Set([qbIndex]):null;
 const free=players.map((p,i)=>({id:String(i).padStart(2,'0'),x:prior[i].x,z:prior[i].z,vx:p.vx,vz:p.vz,invMass:fixed?.has(i)?0:1}));
 const residual=Math.max(...free.map((p,i)=>Math.hypot(p.x+p.vx*DT-players[i].x,p.z+p.vz*DT-players[i].z)));
 if(stats){stats.calls++;stats.maxResidual=Math.max(stats.maxResidual,residual);}
 if(residual>1e-8){if(stats){stats.incompatible++;if(stats.examples.length<8)stats.examples.push({kind:'incompatible',group:'all',residual});}return runLineAdvance(players,prior,fixed);}
 const result=integrateContactStep(free,DT,.72,{broadphase:true});
 if(!result.ok){if(stats){stats.unresolved++;if(stats.examples.length<8)stats.examples.push({kind:'unresolved',group:'all',reason:result.reason});}return runLineAdvance(players,prior,fixed);}
 if(!result.trace.length)return;
 if(stats){
  const isDef=i=>i>=offN&&i!==qbIndex;
  const crossing=result.trace.filter(c=>{const a=Number(c.a),b=Number(c.b);return (a===carrier||b===carrier)&&isDef(a)!==isDef(b);});
  stats.contacts+=result.trace.length;stats.stepsWithContact++;
  if(crossing.length){stats.carrierSteps=(stats.carrierSteps||0)+1;stats.carrierContacts=(stats.carrierContacts||0)+crossing.length;stats.carrierMaxImpulse=Math.max(stats.carrierMaxImpulse||0,...crossing.map(c=>c.impulse));stats.recoveryContacts=(stats.recoveryContacts||0)+crossing.filter(c=>[Number(c.a),Number(c.b)].some(i=>isDef(i)&&(ctx?.cooldown[i-offN]||0)>ctx.time)).length;}
 }
 for(let i=0;i<players.length;i++){
  if(fixed?.has(i))continue;
  const q=result.states[i],p=players[i];
  if(stats){let x=free[i].x,z=free[i].z;for(const seg of result.segments){const u=seg.velocities[i];x+=seg.duration*u.vx;z+=seg.duration*u.vz;}stats.maxReintegrate=Math.max(stats.maxReintegrate,Math.hypot(q.x-x,q.z-z));stats.maxVelocityChange=Math.max(stats.maxVelocityChange,Math.hypot(p.vx-q.vx,p.vz-q.vz));stats.maxPosChange=Math.max(stats.maxPosChange,Math.hypot(p.x-q.x,p.z-q.z));}
  p.x=q.x;p.z=q.z;p.vx=q.vx;p.vz=q.vz;
 }
}
function snapShiftKey(seed,audit,mirror,scenario,play){
 return JSON.stringify([seed,audit,mirror,scenario?.id??null,play[0],play[5]]);
}
function sampledShiftActor(a,b,u,key,i){
 const d=dist(a,b);if(d<.12)return {x:a.x,z:a.z,vx:0,vz:0};
 const begin=key==='ru'?.06+(i%2)*.035:.30+(i%3)*.065,end=Math.min(.92,begin+.28+d*.105),t=cl((u-begin)/(end-begin),0,1),ease=t*t*t*(t*(t*6-15)+10);
 const rate=t>0&&t<1?30*t*t*(1-t)*(1-t)/((end-begin)*1.95):0;
 return {x:mix(a.x,b.x,ease),z:mix(a.z,b.z,ease),vx:(b.x-a.x)*rate,vz:(b.z-a.z)*rate};
}
function readSnapShiftMomentum(receipt,key,state){
 if(!receipt||receipt.schema!==1||receipt.key!==key||!Number.isFinite(receipt.u)||receipt.u<=0||receipt.u>=1||!state)return null;
 const result={cv:[],ru:[]};let moving=false;
 for(const group of ['cv','ru']){
  const a=receipt.base?.[group],b=receipt.target?.[group],p=state[group];
  if(!Array.isArray(a)||!Array.isArray(b)||!Array.isArray(p)||a.length!==p.length||b.length!==p.length||p.length<1||p.length>10)return null;
  for(let i=0;i<p.length;i++){
   if(![a[i]?.x,a[i]?.z,b[i]?.x,b[i]?.z,p[i]?.x,p[i]?.z].every(Number.isFinite))return null;
   const v=sampledShiftActor(a[i],b[i],receipt.u,group,i);
   if(v.x!==p[i].x||v.z!==p[i].z||!Number.isFinite(v.vx)||!Number.isFinite(v.vz))return null;
   if(v.vx!==0||v.vz!==0)moving=true;
   result[group].push(v);
  }
 }
 return moving?result:null;
}

function buildSim(){
 const rollMemo=extended&&side!==0?{}:null;
 function coverTwoCloud(now,prior,older,sign,room,memory=null){
  const clip=(n,a,b)=>Math.min(b,Math.max(a,n)), vertical=[],flat=[];
  for(let i=0;i<now.length;i++){
   const a=now[i],b=prior[i],c=older[i];if(!a||!b||!c)continue;
   const x=sign*a.x,u=(a.z-b.z)/.12,v=(b.z-c.z)/.12,dx=sign*(a.x-b.x)/.12;
   const lateral=x>=9&&x<=26&&a.z>=-4&&a.z<=6.5&&dx>2.8&&dx>.75*Math.max(0,u);
   const seated=x>=13&&x<=26&&a.z>=.5&&a.z<=7.5&&Math.abs(u)<3&&v<4.2;
   const emerging=x>=7&&x<13&&a.z>=-4&&a.z<=3.8&&dx>4.5&&sign*(b.x-c.x)/.12>3.5&&u<4;
   const held=memory?.flat===i&&x>=9&&x<=26&&a.z>=-4&&a.z<=8&&dx>=-1.2&&!((u>6.4&&v>5.8)&&dx<u*.58);
   if(lateral||seated||emerging||held){
    flat.push({i,x:emerging?x+dx*.28:x,z:a.z});continue;
   }
   if(x>=1&&a.z>=4.5&&a.z<room+3&&Math.min(u,v)>4.5&&Math.abs(dx)<Math.min(u,v)*1.15)
    vertical.push({i,x,z:a.z,u:Math.min(u,v)});
  }
  vertical.sort((a,b)=>b.x-a.x||a.i-b.i);flat.sort((a,b)=>b.x-a.x||a.i-b.i);
  if(memory)memory.flat=flat[0]?.i??null;
  if(vertical.length<2||vertical[0].x<11||vertical[0].z<6.6)return null;
  const out=vertical[0],inside=vertical.find(k=>k.x<=out.x-4&&k.z>=Math.max(6,out.z-5));
  if(!inside)return null;
  const arrival=flat[0]??null;
  const deepX=arrival?out.x*.43+inside.x*.57:out.x*.22+inside.x*.78;
  const safety={x:sign*clip(deepX,1,25.3),z:clip(Math.max(out.z,inside.z)+3.5,.8,room+5.5)};
  const corner=arrival?{x:sign*clip(arrival.x,12,25.3),z:clip(arrival.z+1.15,1,7.2)}
                      :{x:sign*clip(out.x-.8,12,25.3),z:clip(out.z-1.5,5.5,Math.min(13,room+1))};
  return {out:out.i,inside:inside.i,flat:arrival?.i??null,corner,safety};
 }
 const cloudHistory=[];let variant=defenseVariant(scenarioInfo),rx=s[6].map(a=>({x:a[0][0]*mir,z:a[0][1],vx:0,vz:0,wp:1}));let cv=s[7].map((a,i)=>{let base=P(a[0]*mir,a[1]),p=shellAlignment(base,i,s[7].length,deepRole(s[5],i,s[7].length),variant,goal());if(man()&&i<5&&!(variant.shell===2&&i>=s[7].length-2)){p=P(rx[i].x+variant.leverage*Math.sign(-rx[i].x),Math.max(.65,rx[i].z+1.8+variant.press))}if(s[5]==='Cover 3'&&scenarioInfo?.practiceCoverThree===true&&scenarioInfo.id==='practice-cover1-zone'&&(i===4||i===6))p=P(p.x,Math.min(7.5,goal()+1));if(s[5]==='Tampa 2'&&i===2)p=P(0,Math.min(5,goal()+1));if(s[5]==='Cover 3 Sim Pressure'&&i===0)p=P(-7*mir,1.9);return {...p,vx:0,vz:0}});let nr=scenarioInfo?.rush||(s[4]<2.5?6:4),ru=pressureAlignment(s[5],nr,mir).map(p=>({...p,vx:0,vz:0})),ol=Array.from({length:5},(_,i)=>({x:(i-2)*2.65,z:0,vx:0,vz:0}));if(preState){for(let [key,arr] of [['rx',rx],['cv',cv],['ru',ru],['ol',ol]])arr.forEach((p,i)=>{p.x=preState[key][i].x;p.z=preState[key][i].z;});}const snapMomentum=!scenarioInfo?.tracking&&!calledRun?readSnapShiftMomentum(input.snapShiftReceipt,snapShiftKey(seedPlay,aud,mir,scenarioInfo,s),preState):null;if(snapMomentum)for(const [key,arr] of [['cv',cv],['ru',ru]])arr.forEach((p,i)=>{p.vx=snapMomentum[key][i].vx;p.vz=snapMomentum[key][i].vz;});let extraIds=[4,2].filter(i=>isBlocker(i)||passStyle==='chip'&&i===4),blockers=ol.concat(extraIds.map(i=>rx[i])),hinge=powerHingePlan(ru,ol,extraIds.map(i=>rx[i]),protection.slide),assignments=hinge.ids,shed=ru.map((p,i)=>Math.max(.32,s[4]-.43+(noise(900+i)*1.6-.8)+defenseIQ(difficulty).rushDelay-cl(((scenarioInfo?.defensiveTraits?.ru?.[i]?.rating??75)-75)*.025,-.35,.45)+(isCampaign()&&camp?.roster?rosterBlock(camp,assignments[i])-(opponentIdentity(camp,opponent(camp)).pressure-1)*.9:0))),engagement=ru.map(()=>null),released=ru.map(()=>false),rushPlans=rushProfiles(ru,variant),rushUnit=input.rushCoordination==='contain-v1'&&!scenarioInfo?.tracking&&!calledRun&&passStyle==='standard'?coordinatedRushLanes(ru):null,zoneMemory=[],helped=new Set();let nextZoneReview=0;sim=[];let option=typeof calledRun!=='undefined'&&calledRun?.option?calledRun:null,readEdge=option?ru.reduce((best,p,i,a)=>-option.dir*p.x>-option.dir*a[best].x?i:best,0):-1;if(readEdge>=0)assignments[readEdge]=-1;let readCrash=option&&noise(5129+readEdge*17)<.54;
// Lineup, landmarks and zone bounds remain fixed within this trajectory.
const bases=s[7].map((a,i)=>{let p=P(a[0]*mir,a[1]);if(preState&&motionLog.length){let initial=shellAlignment(p,i,s[7].length,deepRole(s[5],i,s[7].length),variant,goal());p.x=cl(p.x+cl(preState.cv[i].x-initial.x,-4,4),-25.5,25.5);}return p}),flags=s[7].map((a,i)=>deepRole(s[5],i,s[7].length)),iq=defenseIQ(difficulty),roles=bases.map((_,i)=>modeledRole(s[5],i,cv.length)),zoneEligible=bases.map((_,i)=>!(man()&&i<5)&&!roles[i]),zoneBounds=bases.map((_,i)=>zoneResponsibility(bases,flags,i,zoneEligible));
const spacingActors=scenarioInfo?.lineSpacingShadow!==false&&lineSpacingShadow()?{offense:ol.concat(rx),defense:ru.concat(cv)}:null;
const runMeshImmovable=new Set([9,10]);
 // Plan the DUO exchange from the known offensive alignment, not a
 // future defensive result. The physical through-step is the preferred
 // path; only brake at its fixed point if that path cannot enter reach.
 // Actual availability still uses the live QB/RB receipt and pocket limit.
 let duoBrake=false;
 const duoAnchor=['DUO','WHAM'].includes(calledRun?.name)&&!scenarioInfo?.tracking?designedHandoffAnchor():null;
 if(duoAnchor)duoBrake=crossFaceNeedsBrake(duoAnchor,rx[4]);
let fakeMeshTick=null;
const fakeGuard=passStyle==='fake'&&!scenarioInfo?.tracking&&!calledRun?((Math.sign(preState?.rx?.[4]?.x??s[6][4][0][0]*mir)||mir)>0?3:1):-1;
// Standalone RPO already puts the guards into real run-block steps.
// Use the actual back's offset lane to identify one eligible run-fit key.
const standaloneRPO=passStyle==='rpo'&&!scenarioInfo?.tracking&&!calledRun;
const readGuard=fakeGuard>=0?fakeGuard:standaloneRPO?((Math.sign(preState?.rx?.[4]?.x??s[6][4][0][0]*mir)||mir)>0?3:1):-1;
const readGuardX=readGuard<0?0:(readGuard-2)*2.65;
const meshReader=readGuard<0?-1:bases.map((p,i)=>({p,i})).filter(({p,i})=>{
 const position=scenarioInfo?.defensiveTraits?.cv?.[i]?.position;
 const bounds=zoneBounds[i];
 return !flags[i]&&!man()&&!roles[i]&&(position?position==='LB':Math.abs(p.x)<=8)&&bounds&&readGuardX>=bounds.left&&readGuardX<=bounds.right;
}).sort((a,b)=>Math.abs(a.p.x-readGuardX)-Math.abs(b.p.x-readGuardX)||a.i-b.i)[0]?.i??-1;
// Screen-only contact storage is reused for the whole trajectory. The
// body ordering and exact per-step prior coordinates match the swept solver.
const screenEnabled=passStyle==='screen'&&!scenarioInfo?.tracking&&!calledRun&&scenarioInfo?.lineSpacingShadow!==false;
const screenAnchor=screenEnabled?{x:0,z:0,vx:0,vz:0}:null;
const screenLine=screenEnabled?ol.concat(ru,[screenAnchor]):null,screenAll=screenEnabled?ol.concat(ru,rx,cv,[screenAnchor]):null;
const makeScreenPrior=b=>b?.map(()=>P(0,0));
const screenLinePrior=makeScreenPrior(screenLine),screenAllPrior=makeScreenPrior(screenAll),screenLineQB=screenLine?.length-1,screenAllQB=screenAll?.length-1;
const screenLineFixed=screenEnabled?new Set([screenLineQB]):null,screenAllFixed=screenEnabled?new Set([screenAllQB]):null;
const screenLinePair=(i,j)=>j!==screenLineQB||i>=5;
for(let j=0;j<=Math.ceil(12/DT);j++){let time=j*DT,q=qpos(time);if(bdbLiveAt(time)){let f=bdbFrame(scenarioInfo.tracking,time,nr),previous=bdbFrame(scenarioInfo.tracking,Math.max(0,time-DT),nr);for(let [key,arr] of [['rx',rx],['cv',cv],['ru',ru],['ol',ol]])arr.forEach((p,i)=>{p.x=f[key][i].x;p.z=f[key][i].z;p.vx=(p.x-previous[key][i].x)/DT;p.vz=(p.z-previous[key][i].z)/DT;if(key==='rx'){let a=plan(i);while(p.wp<a.length-1&&dist(p,P(a[p.wp][0]*mir,a[p.wp][1]))<1.0)p.wp++;if(time>=bdbDuration(scenarioInfo.tracking)-DT/2)p.wp=a.length-1;}});}sim.push({rx:rx.map(p=>P(p.x,p.z)),cv:cv.map(p=>P(p.x,p.z)),ru:ru.map(p=>P(p.x,p.z)),ol:ol.map(p=>P(p.x,p.z))});
if(bdbLiveAt(time+DT))continue;
if(passStyle==='fake'&&!scenarioInfo?.tracking&&!calledRun&&fakeMeshTick===null&&time>=.35&&time<=.65&&dist(q,rx[4])<=1.25)fakeMeshTick=j;
const jointEnabled=scenarioInfo?.jointRunSweepShadow!==false&&!scenarioInfo?.tracking&&(standaloneRPO||calledRun&&!calledRun.qb&&!calledRun.option);
const jointPrior=jointEnabled?{off:ol.concat(rx,[q]).map(p=>P(p.x,p.z)),def:ru.concat(cv).map(p=>P(p.x,p.z))}:null;
const screenRollContact=extended&&side!==0&&scenarioInfo?.playerRollout===true&&scenarioInfo?.smoothRollout===true&&time>=ex;
const screenBodies=screenEnabled&&(time>.55||screenRollContact)?(screenRollContact?screenAll:screenLine):null,screenPrior=screenBodies?(screenRollContact?screenAllPrior:screenLinePrior):null;
if(screenPrior){for(let i=0;i<screenBodies.length-1;i++){screenPrior[i].x=screenBodies[i].x;screenPrior[i].z=screenBodies[i].z;}const priorQB=screenPrior[screenBodies.length-1];priorQB.x=q.x;priorQB.z=q.z;}
// Preserve actual approach of the pulling guard and coverage actors:
// the old pass-rush-only contact loop does not include this pairing.
const pullSlot=powerPullSlot(),pullCoveragePrior=pullSlot>=0?[ol[pullSlot],...cv].map(p=>P(p.x,p.z)):null;
 const downSlots=pullSlot<0?[]:ol.map((_,i)=>i).filter(i=>{const j=assignments.indexOf(i);return j>=0&&calledRun.dir*sim[0].ol[i].x>0&&calledRun.dir*(sim[0].ol[i].x-sim[0].ru[j].x)>.36;});
 const downBodies=downSlots.length?downSlots.map(i=>ol[i]).concat(cv):null,downPrior=downBodies?.map(p=>P(p.x,p.z));

 // A real unblocked edge may cross a releasing eligible receiver's
 // path. Use the same swept body contact, excluding the QB/RB mesh.
 const hingeBodies=hinge?.changed?[ru[hinge.outer],...rx.slice(0,4)]:null,hingePrior=hingeBodies?.map(p=>P(p.x,p.z));


rx.forEach((p,i)=>{if(passStyle==='rpo'&&i===4&&time<.85){
 if(!scenarioInfo?.tracking&&calledRun?.qb&&!calledRun.option&&scenarioInfo?.jointRunSweepShadow!==false&&['QB POWER','QB DRAW','QB SWEEP'].includes(calledRun.name)){
  // QB keeps on a direct call. The back leads into the same called run
  // lane, not into the quarterback's handoff pocket. Existing run aiming
  // landmark and RB motor; no invisible block or extra acceleration.
  const lane=calledRun.name==='QB SWEEP'?calledRun.edge:calledRun.gap;
  move(p,P(calledRun.dir*lane,2.2),8.8,19,0);return;
 }
 const anchor=designedHandoffAnchor();
 if(anchor&&calledRun.name==='COUNTER'&&time<.12){
  const origin=preState?.rx?.[4]??P(s[6][4][0][0]*mir,s[6][4][0][1]);
  move(p,P(origin.x-calledRun.dir*1.1,origin.z),8.8,19,0);return;
 }
 if(anchor){const initialX=preState?.rx?.[4]?.x??s[6][4][0][0]*mir,side=Math.sign(initialX)||Math.sign(calledRun.dir)||1,mesh=P(anchor.x+.7*side,anchor.z+.55),dx=mesh.x-p.x,dz=mesh.z-p.z,d=Math.hypot(dx,dz),through=d>1e-9?Math.max(0,(p.vx*dx+p.vz*dz)/d):0;
  // Brake a planned unreachable through-step at the actual exchange point.
  move(p,mesh,8.8,19,duoBrake?0:Math.min(8.8,through));}
 else {const rpo=standaloneRPOAnchor();if(rpo){const initialX=preState?.rx?.[4]?.x??s[6][4][0][0]*mir,side=Math.sign(initialX)||mir,mesh=P(rpo.x+.7*side,rpo.z+.55);move(p,mesh,8.8,19,0);}
 else{const side=sameSideDesignedMesh()?Math.sign(preState?.rx?.[4]?.x??s[6][4][0][0]*mir):(s[6][4][0][0]<0?-1:1);let mesh=P(q.x+side*.7,q.z+.55);move(p,mesh,8.8,19,0);}}return}if(passStyle==='fake'&&i===4&&!scenarioInfo?.tracking&&!calledRun&&time<.65&&(fakeMeshTick===null||time<.5)){
 const side=Math.sign(preState?.rx?.[4]?.x??s[6][4][0][0]*mir)||mir;
 // The back approaches the same reachable exchange geometry as a handoff.
 // This is a fake: possession stays with the QB and no handoff is emitted.
 move(p,P(q.x+side*.7,q.z+.55),8.8,19,0);return
 }if(passStyle==='fake'&&i===4&&(scenarioInfo?.tracking||calledRun)&&time<.5){move(p,P(p.x*.6,-3.6),5.5,14,2);return}if(!isBlocker(i)&&!(passStyle==='chip'&&i===4&&time<CHIP_TIME))routeStep(p,i,time,q,rollMemo);else{let k=5+extraIds.indexOf(i),ri=assignments.indexOf(k),r=ri>=0?ru[ri]:null,side=p.x<0?-1:1,target=r?P(cl(r.x+r.vx*.20,-13,13),cl(r.z+r.vz*.20-1.15,-5.2,-1.2)):P(side*3.5,-3.5);move(p,target,6.2,16,0,25.8,Math.max(-15,-s[3]-10),goal()+8)}});
let recognized=sim[Math.max(0,j-Math.round(iq.recognition/DT))].rx,priorRecognized=sim[Math.max(0,j-Math.round((iq.recognition+.12)/DT))].rx,zone=zoneMemory;if(!zoneMemory.length||time>=nextZoneReview){let threats=recognized.map((p,i)=>isBlocker(i)?P(p.x,-100):p);zone=input.defensiveCoordination==='zone-handoff-v1'&&!scenarioInfo?.tracking&&difficulty>=.95?coordinatedZoneAssignments(threats,bases,flags,zoneMemory,zoneEligible):difficulty>=.95?patternZoneAssignments(threats,bases,flags,zoneMemory,zoneEligible):zoneAssignments(threats,bases,flags);zoneMemory=zone;nextZoneReview=time+(difficulty>1.05?.18:.24);}
const eye=eyes.filter(e=>e.at<=time-.2).at(-1);
cv.forEach((p,i)=>{const cognition=scenarioInfo?.tracking?75:cl(scenarioInfo?.defensiveTraits?.cv?.[i]?.coverageRecognition??75,55,99),shift=(75-cognition)*.003,recognition=shift===0?iq.recognition:cl(iq.recognition+shift,.04,.40),recognized=sim[Math.max(0,j-Math.round(recognition/DT))].rx,priorRecognized=sim[Math.max(0,j-Math.round((recognition+.12)/DT))].rx;let base=bases[i],deep=flags[i],target;if(man()&&i<5&&isBlocker(i)){target=P(cl(rx[i].x,-17,17),Math.max(1.2,Math.min(5,q.z+8)));}else if(man()&&i<5){let lag=cl(iq.manLag+shift+(RECEIVERS[i][1]-3)*.045+(variant.name==='OFF / BAIL'?.06:variant.name==='PRESS / INSIDE'?-.035:0)+(noise(960+i*31)-.5)*.12,.055,.36),past=sim[Math.max(0,j-Math.round(lag/DT))].rx[i];if(coverageModel==='leverage-v1'){let rating=cl(scenarioInfo?.defensiveTraits?.cv?.[i]?.rating??75,55,99);lag=cl(lag-(rating-75)*.004,.055,.36);past=sim[Math.max(0,j-Math.round(lag/DT))].rx[i];}let previous=sim[Math.max(0,j-Math.round((lag+.12)/DT))].rx[i],anticipation=difficulty>1.05?.065:0;target=P(past.x+(past.x-previous.x)/.12*anticipation+((i%2?-.45:.45)+variant.leverage*Math.sign(-past.x))*mir,past.z+(past.z-previous.z)/.12*anticipation+Math.max(.25,iq.leverage+variant.leverage));if(difficulty>1.05){let observed=sim[Math.max(0,j-Math.round(iq.recognition/DT))].cv,help=null;for(let k=0;k<observed.length;k++){let d=observed[k];if(k!==i&&flags[k]&&d.z>=past.z+1&&Math.abs(d.x-past.x)<14&&(!help||dist(d,past)<dist(help,past)))help=d;}let older=sim[Math.max(0,j-Math.round((lag+.24)/DT))].rx[i];target=competitiveManTarget(past,previous,help,variant,mir,goal(),older);if(scenarioInfo?.hybridDefense&&!scenarioInfo.tracking&&time>.45){const memory=scenarioInfo.hybridDefense,raw=scenarioInfo.defensiveTraits?.cv?.[i]?.rating,rating=Number.isFinite(raw)?cl(raw,55,99):75,fit=cl((rating-55)/44,0,1),signal=k=>Number.isFinite(memory[k])?cl(memory[k],-.4,.4):0,inside=Math.sign(-past.x)||mir,helpInside=help&&Math.sign(help.x-past.x)===inside&&Math.abs(help.x-past.x)>2,dx=inside*signal('middle')*fit*(helpInside?.20:.70),dz=signal('deep')*fit*.65;if(dx||dz){const bound=(v,d,lo,hi)=>d>0?Math.min(d,Math.max(0,hi-v)):Math.max(d,Math.min(0,lo-v));target=P(target.x+bound(target.x,dx,-25.5,25.5),target.z+bound(target.z,dz,-8,goal()+6));}}}}else target=(roles[i]&&specialtyTarget(s[5],roles[i],base,recognized.filter((p,j)=>!isBlocker(j)),sim[0].cv[i],time,goal(),eye?.side??0))||(difficulty>=.95?competitiveZoneTarget(base,difficulty>1.05?competitiveReadPoint(recognized[zone[i]],priorRecognized[zone[i]]):recognized[zone[i]],deep,eye,variant,time,sim[0].cv[i],s[5],zoneBounds[i]):adjustedZoneTarget(base,recognized[zone[i]],deep,eye,variant));if(coverageModel==='leverage-v1'&&difficulty>=.95&&!(man()&&i<5)&&!modeledRole(s[5],i,cv.length)&&zone[i]>=0){const threat=recognized[zone[i]],prior=priorRecognized[zone[i]],bounds=zoneBounds[i],rating=cl(scenarioInfo?.defensiveTraits?.cv?.[i]?.rating??75,55,99),lead=cl(.45+(rating-75)*.012,.20,.75),projected=P(threat.x+cl((threat.x-prior.x)*lead,-.9,.9),threat.z+cl((threat.z-prior.z)*lead,-.9,.9));if(deep&&threat.z>9){const cap=Math.min(goal()+6,Math.max(threat.z+1.6,target.z));target=P(cl(mix(target.x,projected.x,.30),bounds?.left??-25.5,bounds?.right??25.5),cap);}else if(!deep&&threat.z>=0&&threat.z<=19&&time>.7){target=P(cl(mix(target.x,projected.x,.38),bounds?.left??-25.5,bounds?.right??25.5),cl(mix(target.z,projected.z+.65,.35),.8,goal()+5));}}if(coverageModel==='flat-v1'&&difficulty>=.95&&!(man()&&i<5)&&!deep&&!modeledRole(s[5],i,cv.length)&&time>.45){const bounds=zoneBounds[i],lo=bounds?.left??-25.5,hi=bounds?.right??25.5,flatThreat=recognized.map((r,k)=>({r,k})).filter(({r,k})=>!isBlocker(k)&&r.x>=lo&&r.x<=hi&&r.z>=-6&&r.z<7).sort((a,b)=>dist(a.r,p)-dist(b.r,p))[0];if(flatThreat&&(zone[i]<0||recognized[zone[i]].z<7)){const r=flatThreat.r,prior=priorRecognized[flatThreat.k];target=P(cl(r.x+cl((r.x-prior.x)*.45,-.8,.8),lo,hi),cl(r.z+1.0,0,goal()+5));}}if(scenarioInfo?.hybridDefense&&difficulty>=.95&&!scenarioInfo.tracking&&!(man()&&i<5)&&!modeledRole(s[5],i,cv.length)&&time>.45){const memory=scenarioInfo.hybridDefense,trait=scenarioInfo.defensiveTraits?.cv?.[i],rating=Number.isFinite(trait?.rating)?cl(trait.rating,55,99):75,fit=cl((rating-55)/44,0,1),signal=k=>Number.isFinite(memory[k])?cl(memory[k],-.4,.4):0,bounds=zoneBounds[i],inward=cl(-target.x,-1,1),inside=signal('middle')*fit*.85,vertical=(deep?signal('deep')*.95:-signal('short')*.65)*fit;const dx=inward*inside,dz=vertical,shift=(v,d,lo,hi)=>d>0?Math.min(d,Math.max(0,hi-v)):d<0?Math.max(d,Math.min(0,lo-v)):0;if(dx||dz)target=P(target.x+shift(target.x,dx,bounds?.left??-25.5,bounds?.right??25.5),target.z+shift(target.z,dz,.8,goal()+5));}if(coverageModel==='observed-leverage-v1'&&difficulty>1.05&&!scenarioInfo?.tracking&&!calledRun&&time>.45&&!modeledRole(s[5],i,cv.length)){
 const locked=man()&&i<5,k=locked?i:zone[i];
 if(k>=0&&!isBlocker(k)){
  const lag=locked?cl(iq.manLag+(RECEIVERS[i][1]-3)*.045+(variant.name==='OFF / BAIL'?.06:variant.name==='PRESS / INSIDE'?-.035:0)+(noise(960+i*31)-.5)*.12,.055,.36):iq.recognition;
  const seen=offset=>sim[Math.max(0,j-Math.round((lag+offset)/DT))].rx[k];
  const bounds=locked?null:zoneResponsibility(bases,flags,i,zoneEligible);
  target=observedLeverage(target,seen(0),seen(.12),seen(.24),{rating:scenarioInfo?.defensiveTraits?.cv?.[i]?.rating,room:goal(),man:locked,deep:deep&&!locked,left:bounds?.left,right:bounds?.right});
 }
}if(scenarioInfo?.practiceCoverTwo===true&&s[5]==='Cover 2'&&difficulty>1.05&&!scenarioInfo?.tracking&&!calledRun&&passStyle==='standard'&&!extended&&time>.48&&time<3.8&&goal()>15&&(deep||Math.abs(base.x)>=17)){
  const older=sim[Math.max(0,j-Math.round((recognition+.24)/DT))].rx,blocked=recognized.map((_,k)=>isBlocker(k)),
   mask=pts=>pts.map((r,k)=>blocked[k]?null:r),side=base.x<0?-1:1;
  const m=coverTwoCloud(mask(recognized),mask(priorRecognized),mask(older),side,goal(),cloudHistory[i]??={flat:null});
  if(m){
   const aim=deep?m.safety:m.corner,w=cl((time-.48)/.36,0,1)*(deep?.55:m.flat===null?.74:.88);
   target=P(mix(target.x,aim.x,w),mix(target.z,deep?Math.max(target.z,aim.z):aim.z,w));
  }
 }if(scenarioInfo?.practiceCoverThree===true&&s[5]==='Cover 3'&&difficulty>1.05&&!deep&&Math.abs(base.x)>=16&&!scenarioInfo?.tracking&&!calledRun&&passStyle==='standard'&&!extended&&time>.55&&time<4.1&&goal()>15){
  // A landmark Cover 3 curl/flat defender expands only to a live threat he has seen.
  const side=base.x<0?-1:1;
  const flat=recognized.reduce((best,r,k)=>!isBlocker(k)&&r.x*side>15.5&&r.z>=0&&r.z<=5.8&&(!best||r.x*side>best.x*side)?r:best,null);
  const blend=cl((time-.55)/.38,0,1)*(flat?.83:.25);
  target=P(mix(target.x,flat?cl(flat.x+side*.6,-25,25):base.x,blend),mix(target.z,flat?cl(flat.z+1.2,2.5,7):Math.max(8.8,Math.min(target.z,12)),blend));
 }if(extended&&side!==0&&time>ex+.40&&!deep&&!(man()&&i<5)&&!modeledRole(s[5],i,cv.length)){let shift=cl((qpos(Math.max(ex,time-.25)).x-qpos(ex).x)*.32,-4,4);target=P(cl(target.x+shift,-25.5,25.5),target.z);}// Play-action has a real backfield mesh, but a pass-setting line is
 // not a guaranteed run key. Zone defenders already read the delayed
 // actual receiver motion; don't give them the play-call label.
 // Preserve legacy designed-run and tracking responses; standalone RPO
 // uses the same observed conflict key as play-action, never its call label.
 if((passStyle==='rpo'&&!standaloneRPO||passStyle==='fake'&&(scenarioInfo?.tracking||calledRun))&&!deep&&!man()&&time<.65)target=P(target.x,Math.min(target.z,1.5));
 if(i===meshReader&&readGuard>=0){
  const observedTick=Math.max(0,j-Math.round(recognition/DT)),earlier=Math.max(0,observedTick-1);
  const seen=sim[observedTick],last=sim[earlier],guard=seen.ol[readGuard],previousGuard=last.ol[readGuard],init=sim[0].ol[readGuard],at=observedTick*DT;
  // The underneath run-fit defender keys his own guard, not the play label.
  // A real forward guard step and approaching back are both observed first.
  if(observedTick>earlier&&at<=(standaloneRPO?.85:.65)&&guard.z>init.z&&guard.z>previousGuard.z&&dist(seen.rx[4],qpos(at))<dist(last.rx[4],qpos(earlier*DT))){
   const bounds=zoneBounds[i];target=P(cl(guard.x,bounds.left,bounds.right),Math.min(target.z,1.5));
  }
 }if(difficulty>1.05&&variant.shell===2)target=disguiseTarget(sim[0].cv[i],target,time,noise(9841+i*19));else if(variant.shell&&time<.25)target=P(mix(p.x,target.x,time/.25),mix(p.z,target.z,time/.25));let rating=cl(scenarioInfo?.defensiveTraits?.cv?.[i]?.rating??75,55,99),speed=(deep?10.4:10.1)*(.94+.12*noise(991+i*17))*cl(1+(rating-75)*.003,.94,1.07),acc=(18+4*noise(993+i*29))*cl(1+(rating-75)*.006,.88,1.14);if(difficulty>1.05&&!scenarioInfo?.tracking){acc*=defenderTurnFactor(p,target);if(man()&&i<5&&!isBlocker(i)){speed*=.97+noise(11441+i*23)*.06;}}move(p,target,speed,acc*(scenarioInfo?.tracking?1:snapAcceleration(time,.55,.32)));});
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
  // One counter per engagement, based on the blocker's delayed movement, not the future release.
  if(scenarioInfo?.hybridTrenches&&!scenarioInfo.tracking&&!calledRun&&['standard','fake'].includes(passStyle)&&k<5&&plan.kind!=='stunt'){
   const physical=cl(scenarioInfo.defensiveTraits?.ru?.[i]?.rating??75,55,99),rating=cl(physical+(cl(scenarioInfo.defensiveTraits?.ru?.[i]?.rushRecognition??75,55,99)-75)*.65,55,99),elapsed=time-engagement[i],lag=cl(.18-(rating-75)*.003,.10,.26),seen=sim[Math.max(0,j-Math.round(lag/DT))],prior=sim[Math.max(0,j-Math.round((lag+.18)/DT))],b=seen.ol[k],r=seen.ru[i],drift=b.x-prior.ol[k].x;
   if(plan.counter===undefined&&elapsed>=cl(.62-(rating-75)*.008,.40,.80)&&Math.abs(drift)>.14&&Math.abs(b.x-r.x)<1.8){const direction=-Math.sign(drift);if(direction&&Math.abs(r.x+direction*.7)<14.5){plan.counter={at:time,dir:direction,strength:cl((rating-55)/44,0,1)};}}
   if(plan.counter){const u=cl((time-plan.counter.at)/.32,0,1),shift=plan.counter.dir*plan.counter.strength*.85*u*u*(3-2*u);target=P(cl(target.x+shift,-15,15),target.z);}
  }
 }else if(blocker&&!released[i]&&engagement[i]===null){
  // Attack a shoulder instead of running straight into the middle of a blocker.
  let width=plan.edge?.75:.42,offset=plan.kind==='power'?.12:plan.cut*width;
  target=P(cl(blocker.x+offset,-14,14),blocker.z+.15);
  if(plan.kind==='stunt'&&time<.45)target=P(p.x+plan.cut*1.9,p.z-.9);
 }else{
  let seen=extended&&side!==0&&time>ex?qpos(Math.max(ex,time-.18)):q;
  target=rushPursuitTarget(plan,p,seen,time);
  if(rushUnit&&time>.45&&(plan.releaseAt===null||time-plan.releaseAt>=.34)){const delayed=sim[Math.max(0,j-Math.round(.15/DT))],observed=delayed.ru[i],qbSeen=qpos(Math.max(0,time-.15)),shared=coordinatedRushTarget(rushUnit[i],observed,qbSeen,delayed.ru);if(shared)target=P(shared.x,shared.z);}
  if(extended&&side!==0&&plan.edge&&plan.dir===side&&time>ex+.32&&p.z>seen.z)target=P(cl(seen.x+side*.75,-25,25),seen.z+.4);
 }
 if(i===readEdge&&time<.95){target=readCrash?P(option.dir*1.5,Math.max(-3.1,q.z+1.5)):P(-option.dir*9,Math.max(-1.5,q.z+3.5));}
 else if(standaloneRPO){
  // Read the assigned lineman's actual forward block, not the coordinator's RPO label.
  // Use the existing delayed trench recognition and contact radius; no blind run-fit timer.
  if(engaged&&k>=0&&k<5){
   const physical=cl(scenarioInfo?.defensiveTraits?.ru?.[i]?.rating??75,55,99),recognition=cl(physical+(cl(scenarioInfo?.defensiveTraits?.ru?.[i]?.rushRecognition??75,55,99)-75)*.65,55,99),lag=cl(.18-(recognition-75)*.003,.10,.26);
   const observedTick=Math.max(0,j-Math.round(lag/DT)),earlier=Math.max(0,observedTick-1),seen=sim[observedTick],prior=sim[earlier],b=seen.ol[k],r=seen.ru[i];
   if(observedTick>earlier&&observedTick*DT<=.85&&b.z>sim[0].ol[k].z&&b.z>prior.ol[k].z&&dist(b,r)<1.75){
    // Keep the actual blocker's shoulder and line leverage while fighting that block.
    target=P(cl(b.x+plan.cut*(plan.edge?.85:.50),-15,15),Math.max(target.z,b.z+.15));
   }
  }
 }else if(passStyle==='rpo'&&time<.53+noise(2481+i*31)*.26&&noise(2483+i*37)>(plan.edge?.18:.36)){let laneX=blocker?blocker.x+plan.cut*(plan.edge?.85:.50):p.x;target=P(cl(laneX,-15,15),engaged?-.55:Math.max(-1.15,target.z));}
 let speed=engaged?3.8:plan.edge?(difficulty>1.05?8.7:8.3):(difficulty>1.05?7.9:7.5);
 let rating=cl(scenarioInfo?.defensiveTraits?.ru?.[i]?.rating??75,55,99);move(p,target,speed*(.92+noise(930+i)*.16)*cl(1+(rating-75)*.003,.94,1.07),(engaged?15:19)*cl(1+(rating-75)*.005,.90,1.12)*(scenarioInfo?.tracking?1:snapAcceleration(time,.72,.24)),engaged?1.1:3.0);
});
ol.forEach((p,i)=>{
 let ri=assignments.indexOf(i),r=ri>=0?ru[ri]:null,base=(i-2)*2.65,plan=ri>=0?rushPlans[ri]:null;
 if(i===powerPullSlot()){
  // Begin the actual pull at the snap: backwards and to the called
  // side to clear the center, then across behind the actual line.
  // Existing physical radius and RPO lineman motor, no added speed.
  const origin=sim[0].ol[i],dir=calledRun.dir,depth=Math.min(origin.z-.72,ol[2].z-.72);
  const clearing=dir*(p.x-origin.x)<.72&&p.z>depth;
  const x=clearing?origin.x+dir*.72:dir*calledRun.gap,aim=P(dir*calledRun.gap,2.2);
  move(p,!clearing&&powerPullLaneClear(p,aim,ol,i)?aim:P(x,depth),4.8,13,1.2);return;
 }

 if(i===fakeGuard&&fakeGuard>=0&&time<.65&&fakeMeshTick===null&&r){
  // Sell the inside run with the assigned guard, then return to pass protection.
  move(p,P(cl(r.x,base-2.5,base+2.5),Math.min(.8,r.z-1.0)),4.8,13,1.2);return;
 }
 if(passStyle==='rpo'&&time<.85&&r){
  // Designed stretch reach and backside cutoff aim at the assigned defender's playside shoulder.
  const reach=scenarioInfo?.jointRunSweepShadow!==false&&scenarioInfo?.schemeReachShadow!==false&&!scenarioInfo?.tracking&&calledRun&&!calledRun.option&&!calledRun.qb&&['OUTSIDE ZONE','TOSS','SWEEP'].includes(calledRun.name);
  // On a direct Power call a playside guard or tackle with an actual
  // inside-shaded assignment takes the playside shoulder rather than
  // chasing the defender's center. Keep the same reach and motor.
  const down=pullSlot>=0&&calledRun.dir*(sim[0].ol[i].x-sim[0].ru[ri].x)>.36&&calledRun.dir*sim[0].ol[i].x>0;
  move(p,P(cl(r.x+(reach||down?calledRun.dir*.72:0),base-2.5,base+2.5),Math.min(.8,r.z-1.0)),4.8,13,1.2);return
 }
 // A covered/uncovered combination starts at the snap on the standard four-rusher front.
 if(scenarioInfo?.jointRunSweepShadow!==false&&scenarioInfo?.schemeComboShadow!==false&&!scenarioInfo?.tracking&&passStyle==='rpo'&&time<.85&&calledRun&&!calledRun.option&&!calledRun.qb&&['INSIDE ZONE','DUO'].includes(calledRun.name)&&ru.length===4&&!r){
  const dir=calledRun.dir,partner=i+dir,opp=partner>=0&&partner<ol.length?assignments.indexOf(partner):-1,def=opp>=0?ru[opp]:null;
  if(def&&dist(p,def)<3.2){
   const teammate=ol[partner],shoulder=def.x-dir*.95,clear=teammate.x-dir*.95,x=dir>0?Math.min(shoulder,clear):Math.max(shoulder,clear);
   move(p,P(cl(x,base-2.5,base+2.5),Math.min(.8,def.z-1.0)),4.8,13,1.2);return
  }
 }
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
 // An assigned blocker reads the rusher's actual lateral movement; maintain inside leverage without changing assignments.
 if(scenarioInfo?.hybridTrenches&&!scenarioInfo.tracking&&!calledRun&&['standard','fake'].includes(passStyle)&&r&&time>.30&&!released[ri]){
  const grade=cl(rosterBlock(camp,i)+(cl(scenarioInfo?.blockRecognition?.[i]??75,55,99)-75)*.035,-.9,1.25),skill=cl(.50+grade*.35,.15,.90),lag=cl(.20-grade*.055,.12,.27),seen=sim[Math.max(0,j-Math.round(lag/DT))].ru[ri],prior=sim[Math.max(0,j-Math.round((lag+.15)/DT))].ru[ri],lateral=cl((seen.x-prior.x)/.15,-5,5),towardInside=Math.sign(q.x-seen.x)||0;
  const redirect=cl(lateral*.09+towardInside*.18,-.55,.55)*skill;target=P(cl(target.x+redirect,base-3.5,base+3.5),target.z);
 }
 move(p,target,4.9,16,1.0);
});
// Soft body separation prevents teammates or opposing linemen occupying the same point.
// No movement teleport: correction is bounded to a small fraction of a yard per simulation step.
for(let r of ru)for(let b of blockers){
 let dx=r.x-b.x,dz=r.z-b.z,d=Math.hypot(dx,dz);
 if(d<.72&&d>.0001){let push=Math.min(.065,(.72-d)*.35),ux=dx/d,uz=dz/d;r.x+=ux*push;r.z+=uz*push;b.x-=ux*push;b.z-=uz*push;}
}
if(jointPrior){
 const nextQB=qpos(time+DT),virtual={...nextQB,vx:(nextQB.x-q.x)/DT,vz:(nextQB.z-q.z)/DT};
 // QB/RB are kinematic during their intended exchange; other offensive
 // bodies cannot close through them. The pair itself is not a collision.
 runLineAdvance(ol.concat(rx,[virtual]),jointPrior.off,runMeshImmovable);
 runLineAdvance(ru.concat(cv),jointPrior.def);
}
// A pulling guard can meet an actual box/coverage defender before
// possession continuation. Resolve that swept cross-contact only;
// preserve the existing teammate solver and actual QB/RB exchange.
if(pullCoveragePrior)runLineAdvance([ol[pullSlot],...cv],pullCoveragePrior,null,(i,j)=>i===0);
if(downPrior)runLineAdvance(downBodies,downPrior,null,(i,j)=>i<downSlots.length&&j>=downSlots.length);
if(hingePrior)runLineAdvance(hingeBodies,hingePrior,null,(i,j)=>i===0);
// The three releasing interior screen blockers can meet a teammate or
// a rusher across their new escort path. Resolve the observed swept
// shoulder contact without changing the assignment or catch decision.
// A contact impulse can redirect a rusher toward another rusher.
// Treat the actual coupled trench cluster as one swept step.
if(screenPrior){
 // The quarterback is kinematic, but a rusher's actual terminal
 // contact must not pass through his body while the tackle clock
 // closes. Keep the same .72 contact radius, existing sack clock
 // and actual incoming QB motion. Straight screens use rushers only;
 // the rollout step includes all actual approaching bodies.
 const next=qpos(time+DT);
 screenAnchor.x=next.x;screenAnchor.z=next.z;screenAnchor.vx=(next.x-q.x)/DT;screenAnchor.vz=(next.z-q.z)/DT;
 // On a real screen rollout, the recognized scramble lanes carry
 // a receiver through the escort and coverage can enter the trench.
 // Include all actual bodies only for this screen rollout; resolve
 // approaching contact, never rearrange or set a new assignment.
 runLineAdvance(screenBodies,screenPrior,screenRollContact?screenAllFixed:screenLineFixed,screenRollContact?null:screenLinePair);
}
// Same-team contact uses the same extant body radius and correction budget.
if(spacingActors) { separateTeammates(spacingActors.offense);separateTeammates(spacingActors.defense);separateFromQB(spacingActors.offense,q,qpos(time+DT)); }
}refreshPocket();}
function refreshPocket(){contactTime=null;contactRusher=null;let wrap=0;const perRusher=difficulty>1.05&&!scenarioInfo?.tracking?new Float64Array(sim[0].ru.length):null;for(let j=Math.ceil(.35/DT);j<=Math.floor(MAX_LIVE/DT);j++){let at=j*DT,q=qb(at),f=frameAt(at),gap=Infinity,nearest=null,rolling=extended&&side!==0&&at>ex;if(perRusher){const r=pocketContactStep(f,q,rolling?.95:1.12,rolling?.13:.10,perRusher);if(r>=0){contactTime=at;contactRusher=r;break;}continue;}for(const p of f.ru){let d=dist(p,q);if(d<gap){gap=d;nearest=p;}}let reach=rolling?.95:difficulty>1.05?1.12:.92;let shield=gap<reach&&nearest&&f.ol.concat(f.rx.filter((_,i)=>isBlocker(i))).some(b=>dist(b,nearest)<1.25&&dist(b,q)<gap&&lane(b,q,nearest)<.65);wrap=gap<reach&&!shield?wrap+DT:Math.max(0,wrap-DT*2);if(gap<.42||wrap>=(rolling?.13:.10)){contactTime=at;break;}}limit=contactTime??MAX_LIVE;}
function frameAt(time){let idx=cl(time/DT,0,sim.length-1),a=sim[Math.floor(idx)],b=sim[Math.min(sim.length-1,Math.ceil(idx))],u=idx-Math.floor(idx);return Object.fromEntries(['rx','cv','ru','ol'].map(k=>[k,a[k].map((p,i)=>P(mix(p.x,b[k][i].x,u),mix(p.z,b[k][i].z,u)))]));}
function samplePosition(key,i,time){let n=cl(time/DT,0,sim.length-1),j=Math.floor(n),u=n-j,a=sim[j][key][i],b=sim[Math.min(j+1,sim.length-1)][key][i];return P(mix(a.x,b.x,u),mix(a.z,b.z,u))}function route(i,time){return samplePosition('rx',i,time);}function cover(time){return frameAt(time).cv;}function qb(time){return qpos(time);}
function lane(p,a,b){let dx=b.x-a.x,dz=b.z-a.z,u=((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1);return u>.15&&u<.85?Math.hypot(p.x-a.x-dx*u,p.z-a.z-dz*u):99;}

function copyFrame(f){return Object.fromEntries(['rx','cv','ru','ol'].map(k=>[k,f[k].map(p=>P(p.x,p.z))]))}
function pocketEscapeDirection(q,frame,rollOnly=false,previous=null){
 let candidates=(rollOnly?[-1,1]:[0,-1,1]).map(dir=>{
 let score=Infinity;
 for(let u of [.25,.50,.85,1.2]){
  let player=scenarioInfo?.playerRollout===true&&!scenarioInfo?.tracking,arc=rolloutArc(u,PROFILES[selectedQB][6],player),lateral=dir*arc.x,z=dir?(arc.z!==undefined?q.z+arc.z:q.z-arc.retreat+arc.climb):Math.min(-.85,q.z+Math.min(3.2,.5*9*u*u));
  let at=P(cl(q.x+lateral,-24,24),Math.min(-.85,z));
  for(let [i,d] of frame.ru.entries()){
   let old=previous?.ru[i],vx=old?cl((d.x-old.x)/.12,-8,8):0,vz=old?cl((d.z-old.z)/.12,-8,8):0;
   let prediction=P(d.x+vx*Math.min(.3,u),d.z+vz*Math.min(.3,u)),blocked=frame.ol.some(b=>dist(b,d)<1.55);
   let edge=dir!==0&&Math.sign(d.x-q.x)===dir&&d.z>=q.z-1.5&&Math.abs(d.x-q.x)>2.5;score=Math.min(score,dist(at,prediction)+(blocked?.85:0)-(edge?.45:0));
  }
 }
 return {dir,score:score+(dir===0?.25:0)-Math.max(0,Math.abs(q.x+dir*12)-21)};
 });return candidates.sort((a,b)=>b.score-a.score)[0].dir;
}
function decisionState(){return {down:['','1st','2nd','3rd','4th'].indexOf(s[1]),need:s[2],spot:s[3],clock:typeof gameBoard==='undefined'?null:gameBoard}}
function ballAt(e,elapsed){let u=elapsed/e.travel;return P(mix(e.from.x,e.target.x,u),mix(e.from.z,e.target.z,u))}
function passReactions(at,travel,target){
 let releaseFrame=frameAt(at),prior=frameAt(Math.max(0,at-.12)),q=qb(at);return releaseFrame.cv.map((d,i)=>{let vx=(d.x-prior.cv[i].x)/.12,vz=(d.z-prior.cv[i].z)/.12,dx=target.x-d.x,dz=target.z-d.z,range=Math.hypot(dx,dz),toward=(vx*dx+vz*dz)/Math.max(1,range),turn=Math.max(0,-toward)/10,deep=deepRole(s[5],i,releaseFrame.cv.length),manLocked=man()&&i<5&&!isBlocker(i),assignment=manLocked?releaseFrame.rx[i]:null;let eyesAway=manLocked?cl((vz*(d.z-q.z)+vx*(d.x-q.x))/(Math.max(1,Math.hypot(vx,vz))*Math.max(1,dist(d,q))),0,1):0;let delay=defenseIQ(difficulty).breakDelay+.075+turn*.25+noise(1113+i*19)*.055+eyesAway*.22;let speed=(i%2?9.7:10.3)*(.94+.12*noise(1117+i*17));let assignmentPenalty=manLocked&&dist(assignment,d)<2.5&&dist(assignment,target)>9?.28:0,depthPenalty=deep&&target.z<d.z-9?.12:0;delay+=assignmentPenalty+depthPenalty;if(coverageModel==='leverage-v1'){const rating=cl(scenarioInfo?.defensiveTraits?.cv?.[i]?.rating??75,55,99);delay=cl(delay-(rating-75)*.004-.035,.10,.95);speed*=cl(1+(rating-75)*.003,.94,1.07);}else if(difficulty>1.05&&!scenarioInfo?.tracking){const trait=scenarioInfo?.defensiveTraits?.cv?.[i],raw=trait?.rating;if(trait?.id&&Number.isFinite(raw)&&raw!==75){const rating=cl(raw,55,99);delay+=cl(-(rating-75)*.003,-.072,.060);speed*=cl(1+(rating-75)*.003,.94,1.07);}}return {i,d:range,delay,speed,manFacingAway:!scenarioInfo?.tracking&&manLocked&&Math.hypot(vx,vz)>=3&&eyesAway>=.55,weight:range<6?1:.8,eta:range/Math.max(1,speed)+delay-.04*Math.max(0,toward)};}).filter(x=>x.eta<travel+.65).sort((a,b)=>a.eta-b.eta).slice(0,difficulty>1.05?3:2);
}
function capturePlayers(at){
 let f=frameAt(at),prev=frameAt(Math.max(0,at-DT));
 return Object.fromEntries(['rx','cv','ru','ol'].map(k=>[k,f[k].map((p,i)=>({...p,vx:(p.x-prev[k][i].x)/DT,vz:(p.z-prev[k][i].z)/DT}))]))
}
function passContactOdds({rusher,nearLine,engaged,distance,height,elapsed,speed,receiverReach,receiverDistance}){
 let reach=rusher?.85:1.05;
 if(distance>reach||height<.35||height>3.05||elapsed<=.14)return {pick:0,tip:0};
 let center=cl(1-distance/reach,0,1),fast=cl((speed-16)/16,0,1),reaction=cl((elapsed-.12)/.42,0,1),hands=cl(1-Math.abs(height-1.75)/1.4,0,1);
 if(rusher){
  let clean=cl((center-.25)/.75,0,1)*hands;
  let pick=((nearLine?.008:.025)+clean*(nearLine?.045:.12))*(1-.80*fast)*(engaged?.22:1)*(.25+.75*reaction);
  let tip=(.015+.63*center*center)*(.65+.35*fast)*(engaged?.55:1)*cl((height-.35)/.65,0,1);
  return {pick:cl(pick,0,.15),tip:cl(tip,0,.72)};
 }
 let advantage=!receiverReach||distance+.26<receiverDistance;
 let pick=advantage?(.17+.67*center)*(.32+.68*reaction)*(.55+.45*hands)*(1-.36*fast)*(receiverReach?.65:1):0;
 if(nearLine&&elapsed<.32)pick*=.55;
 let l=snapCalibration?.league,d=calibrationTeam(isCampaign()&&camp?opponent(camp):scenarioInfo?.defense,'defense');if(l)pick*=cl((d?.interception??l.interception)/.025,.70,1.30);let tip=(.06+.46*center)*(receiverReach?1:.75)*(.6+.4*fast);
 return {pick:cl(pick,0,.78),tip:cl(tip,0,1-cl(pick,0,.78))};
}
// A manual rollout does not cost the full moving-throw penalty before the QB
// has moved, or after he settles. Use only observed QB motion before release.
function releaseMovement(at){
 if(!extended||side===0)return 0;
 if(scenarioInfo?.playerRollout!==true||scenarioInfo?.tracking)return 1;
 const prior=Math.max(0,at-5*DT);
 if(!(at>prior))return 0;
 const here=qb(at),back=qb(prior);
 return cl((dist(here,back)/(at-prior)-.65)/4.2,0,1);
}
// Pocket distance alone is not release pressure: an engaged protector
// directly between the QB and a rusher can buy a little space. Require
// the same body to have held that lane in both observed frames.
function protectedReleaseGap(at,rawGap){
 if(rawGap>=2.2||difficulty<=1.05||scenarioInfo?.tracking||at<.12)return rawGap;
 const now=frameAt(at),prior=frameAt(at-.10),q=qb(at),pq=qb(at-.10);
 const blockers=f=>f.ol.concat(f.rx.filter((_,i)=>isBlocker(i)));
 const a=blockers(now),b=blockers(prior);
 const screens=(line,passer,rusher,gap)=>line&&dist(line,rusher)<1.25&&dist(line,passer)<gap&&lane(line,passer,rusher)<.58;
 let gap=Infinity;
 for(let i=0;i<now.ru.length;i++){
  const r=now.ru[i],p=prior.ru[i],d=dist(q,r),old=dist(pq,p);
  const covered=d>=.92&&d<2.2&&a.some((l,j)=>screens(l,q,r,d)&&screens(b[j],pq,p,old));
  gap=Math.min(gap,covered?Math.min(2.2,d+.55):d);
 }
 return Math.max(rawGap,gap);
}
// Deliberate discard, not a targeted catch. Only render a qualified clear
// loft when the observed release geometry supports it. The pressure/contact
// abstraction remains explicit; no future player positions or catch roll.
function clearDiscardArc(from,room,frame,tracking){
 if(tracking||!Number.isFinite(from?.x)||!Number.isFinite(from.z)||!Number.isFinite(room)||room<=0||from.z>=0||Math.abs(from.x)<=6.5||Math.abs(from.x)>=80/3||!frame?.ru?.length)return null;
 const defenders=frame.ru.concat(frame.cv||[]);
 if(defenders.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))return null;
 const edge=80/3,ax=Math.abs(from.x),target=P(Math.sign(from.x)*(edge+10),Math.max(Math.min(room+4,7),from.z+(5-from.z)*(edge+10-ax)/(edge-ax)));
 const len=dist(from,target),travel=Math.max(1.75,len/20),samplePadding=(len/travel+13)/120,gravity=10.72,vz=(.1-2.15+.5*gravity*travel*travel)/travel,height=u=>Math.max(0,2.15+vz*u-.5*gravity*u*u);
 if(travel>2.5)return null;
 const dx=target.x-from.x,dz=target.z-from.z,edgeTime=travel*(edge-ax)/(Math.abs(target.x)-ax);
 // Keep the already validated deterministic clear-window path, including
 // its nominal early reach check. No uncertainty is added to its outcome.
 let nominal=defenders.every(p=>dist(p,from)>=2.5);
 if(nominal)for(let u=1/120;u<=.14+1e-9;u+=1/120){
  const h=height(u),point=P(from.x+dx*u/travel,from.z+dz*u/travel);
  if(h>=.35&&h<=3.05&&defenders.some(p=>dist(p,point)<=1.05+13*u+samplePadding)){nominal=false;break;}
 }
 if(nominal&&!(edgeTime>.14&&(height(.14)<=3.05||height(edgeTime)<=3.05)))return {from,target,travel,height};
 // For a closer defender, qualify a discard only if the whole bounded aim
 // corridor is clear of the observed reachable envelope. 4.15 yd is the
 // existing pass-placement maximum perpendicular miss (.85+3.30).
 // No future player positions, new random roll, or pretend contact outcome.
 const nx=dz/len,nz=-dx/len,uncertainty=4.15,pad=(Math.hypot(len,uncertainty)/travel+13)/120;
 for(let u=1/120;u<=.14+1e-9;u+=1/120){
  const h=height(u),point=P(from.x+dx*u/travel,from.z+dz*u/travel),span=uncertainty*u/travel;
  if(h>=.35&&h<=3.05&&defenders.some(p=>{
   const t=Math.max(-span,Math.min(span,(p.x-point.x)*nx+(p.z-point.z)*nz));
   return Math.hypot(p.x-point.x-nx*t,p.z-point.z-nz*t)<=1.05+13*u+pad;
  }))return null;
 }
 // Both extreme miss rays must land out of bounds and cross the LOS first;
 // intermediate crossings are monotone. Check the latest sideline crossing
 // is still above the modeled contact envelope, not just the nominal one.
 const crossings=[-uncertainty,uncertainty].map(shift=>{
  const tx=target.x+nx*shift,tz=target.z+nz*shift,frac=(edge-ax)/(Math.abs(tx)-ax);
  return Math.abs(tx)>edge&&tz>0&&from.z+(tz-from.z)*frac>=0?travel*frac:NaN;
 });
 if(!crossings.every(Number.isFinite))return null;
 const last=Math.max(...crossings);
 if(last>.14&&(height(.14)<=3.05||height(last)<=3.05))return null;
 return {from,target,travel,height,discardEnvelope:true};
}
function releaseAccuracy(depth,pressure,accuracy,offPlatform,type,level){let deep=Math.max(0,depth-12),stress=Math.max(0,2.2-pressure),longBullet=type==='bullet'?Math.max(0,depth-28)*.002:0;return cl((level>1.05?.945:.985)+cl(accuracy,-10,10)*.0025-deep*(level>1.05?.0050:.0030)-stress*(level>1.05?.085:.045)-(.060*offPlatform)-longBullet,.45,.995);}
function receiverCatchChance(separation,reach,pressure,hands,accuracy,offPlatform,depth=0){
 const competitive=difficulty>1.05,rookie=difficulty<.95,contest=cl((separation-.55)/(competitive?3.05:rookie?2.1:2.65),0,1);
 const league=snapCalibration?.league,def=calibrationTeam(isCampaign()&&camp?opponent(camp):scenarioInfo?.defense,'defense'),adjust=league?cl(((def?.completion??league.completion)-.65)*.35,-.035,.035):0;
 const clean=(competitive?.92:rookie?.98:.96)+cl((hands-75)*.0015,-.045,.035)+adjust*.5;
 const tight=(competitive?.36:rookie?.64:.51)+cl((hands-75)*.005,-.12,.10)+adjust;
 // Separation and physical reach drive the catch; QB pressure/accuracy are already priced at release.
 const reachPenalty=Math.max(0,reach-.40)*(competitive?.16:rookie?.07:.11);
 return cl(mix(tight,clean,contest)-reachPenalty,.10,.985);
}
// Routine catches are judged at arrival, with the ball in a normal catch
// window and the defender well clear. Do not remove the reach cost on a stretch.
function routineCatchChance(chance,sep,reach,height,hands){
 const shape=cl((1.02-reach)/.28,0,1)*cl((sep-3.75)/.75,0,1)*Math.min(cl((height-.85)/.30,0,1),cl((2.65-height)/.35,0,1));
 const target=.945+cl((hands-75)*.001,-.025,.025);
 const standard=chance+Math.max(0,target-chance)*shape;
 // Keep contested and stretch catches on the existing model. Only a ball
 // within a normal two-hand window can use the higher routine-catch floor.
 const pocket=cl((.85-reach)/.15,0,1)*cl((sep-4.5)/.75,0,1)*Math.min(cl((height-1.15)/.25,0,1),cl((2.30-height)/.25,0,1));
 const secure=.975+cl((hands-75)*.0006,-.012,.013);
 return standard+Math.max(0,secure-standard)*pocket;
}
// A downfield defensive tip keeps the rebound arc. The original target or a
// different nearby coverage defender gets one chance, depending on who reaches it.
// No next-frame scouting: start from observed position and momentum at the tip.
function tipDrill(e,players,elapsed,point,height,tipper){
 if(difficulty<=1.05||scenarioInfo?.tracking||point.z<4||height<1.35||tipper>=players.cv.length)return null;
 const nearby=players.cv.map((p,i)=>i!==tipper&&dist(p,point)<=3.2?i:-1).filter(i=>i>=0);
 const receiverNearby=players.rx[e.i]&&dist(players.rx[e.i],point)<=3.2;
 if(!nearby.length&&!receiverNearby)return null;
 const groups=['rx','cv','ru','ol'],copy=Object.fromEntries(groups.map(key=>[key,players[key].map(p=>({...p}))])),path=[];
 const rebound={...e,deflection:{at:elapsed,point,height}};
 for(let k=1;k<=24;k++){
  const u=k*DT,visual=visibleBall(rebound,elapsed+u),p=visual.p,z=visual.height;
  if(z<.65||Math.abs(p.x)>=26.5||p.z>goal()+9.8||p.z< -s[3]-9.8)return null;
  for(const key of groups)for(let i=0;i<copy[key].length;i++){
   const d=copy[key][i];
   const receiving=key==='rx'&&receiverNearby&&i===e.i;
   if((receiving||key==='cv'&&nearby.includes(i))&&u>=.11){
    const target=visibleBall(rebound,elapsed+u+.055).p;
    move(d,target,receiving?Math.min(9.5,RECEIVERS[e.i][5]):9.5,18,1.5);
   }else{
    d.x=cl(d.x+d.vx*DT,-26.4,26.4);d.z=cl(d.z+d.vz*DT,Math.max(-15,-s[3]-10),goal()+8);
   }
  }
  path.push(copyFrame(copy));
  if(u<.16||z>2.8)continue;
  const candidates=nearby.map(i=>({i,reach:dist(copy.cv[i],p),offense:false}));
  if(receiverNearby)candidates.push({i:e.i,reach:dist(copy.rx[e.i],p),offense:true});
  candidates.sort((a,b)=>a.reach-b.reach||Number(a.offense)-Number(b.offense)||a.i-b.i);
  const d=candidates[0];if(!d||d.reach>.72)continue;
  const hands=d.offense?cl((RECEIVERS[e.i][2]-75)*.002,-.04,.04):0;
  const secure=cl(.46-.38*d.reach-.09*Math.abs(z-1.65)+hands,.12,.50);
  return {offense:d.offense,...(d.offense?{receiver:e.i}:{defender:d.i}),time:elapsed+u,point:p,height:z,reach:d.reach,chance:secure,path};
 }
 return null;
}
function resolvePassFlight(e,forecast=false){
 const releaseGap=protectedReleaseGap(e.release,e.pressure);
 const execution=releaseAccuracy(Math.max(0,e.target.z),releaseGap,PROFILES[selectedQB][3],releaseMovement(e.release),e.type,difficulty);e.executionChance=execution;
 if(!forecast&&noise(8251+e.i*137+Math.round(e.release*100)*3+({bullet:1,touch:2,lob:3}[e.type])*71)>=execution){let dx=e.target.x-e.from.x,dz=e.target.z-e.from.z,len=Math.hypot(dx,dz)||1,sign=noise(8267+e.i*43)<.5?-1:1,miss=.85+Math.pow(noise(8279+e.i*31+Math.round(e.release*100)),1.6)*3.3;e.intendedTarget={...e.target};e.target=P(e.target.x+sign*dz/len*miss,e.target.z-sign*dx/len*miss);e.reactions=passReactions(e.release,e.travel,e.target);e.offTarget=true;}
 const intendedDepth=(e.intendedTarget??e.target).z;
 const players=capturePlayers(e.release),frames=[],speed=RECEIVERS[e.i][5],reactionMap=new Map(e.reactions.map(x=>[x.i,x]));
 const spacingActors=scenarioInfo?.lineSpacingShadow!==false&&lineSpacingShadow()?{offense:players.ol.concat(players.rx),defense:players.ru.concat(players.cv)}:null;
 // For clean, on-target passes, do not force an early fringe attempt while the ball is still closing.
 // Once an accurate pass is in flight, catch difficulty comes from
 // the ball and defenders, not the QB's throwing platform.
 const catchContext=!extended||side!==0&&scenarioInfo?.playerRollout===true&&e.release>=ex;
 const cleanWindow=difficulty>1.05&&catchContext&&!scenarioInfo?.tracking&&!e.offTarget&&e.pressure>=2.5&&e.target.z>=0&&e.target.z<=18&&
  players.cv.concat(players.ru).every(d=>dist(d,players.rx[e.i])>=3);
 // Behind-LOS screen throws can approach the hands in the same way as
 // downfield passes. Reuse only the existing arrival sampling, not the
 // downfield routine catch floor. No extra catch draw or contact suppression.
 const screenHandsWindow=scenarioInfo?.screenHandsShadow!==false&&passStyle==='screen'&&e.i===4&&!extended&&!calledRun&&difficulty>1.05&&catchContext&&!scenarioInfo?.tracking&&!e.offTarget&&e.pressure>=2.5&&e.target.z<0&&e.target.z>e.from.z&&
  players.cv.concat(players.ru).every(d=>dist(d,players.rx[e.i])>=3);
 // The same physical arrival issue also occurs on ordinary RB outlets
 // (e.g. a swing read) still behind the LOS but forward of the release.
 // Preserve the original catch roll, floor, and defender contact sampling.
 const outletHandsWindow=scenarioInfo?.outletHandsShadow!==false&&passStyle==='standard'&&e.i===4&&!extended&&!calledRun&&difficulty>1.05&&catchContext&&!scenarioInfo?.tracking&&!e.offTarget&&e.pressure>=2.5&&e.target.z<0&&e.target.z>e.from.z&&
  players.cv.concat(players.ru).every(d=>dist(d,players.rx[e.i])>=3);
 const approachWindow=cleanWindow||screenHandsWindow||outletHandsWindow;
 let cleanWaitUntil=null,routineWaitStart=null;
 let result='INCOMPLETE',reason='INCOMPLETE · DEAD BALL',catchAt=null,pickDef=null,catchPoint=null,deflection=null;
 const contactSeed=4110+e.i*97+Math.round(e.release*100)+({bullet:1,touch:2,lob:3}[e.type])*39,catchRoll=noise(7120+e.i*67+Math.round(e.release*100)+({bullet:1,touch:2,lob:3}[e.type])*47),contacted=new Set(),assisted=cover3FlightPreview?new Set():null;
 let steps=Math.ceil((e.ground+.8)/DT),blocked=false,forecastRisk=0,forecastCatch=0,forecastTip=0,forecastPickPoint=null,forecastReturnSample=null,largestPick=0,survival=1,passContact=null,tipRecovery=null,forecastTipCatch=0,forecastTipSample=null,contactOpportunities=[];
 for(let k=0;k<=steps;k++){
  let elapsed=k*DT,at=e.release+elapsed,visual=visibleBall({...e,deflection},elapsed),ball=visual.p,z=visual.height,receiver=players.rx[e.i],defenders=players.cv.concat(players.ru);
  frames.push(copyFrame(players));
  if(elapsed>.12&&(Math.abs(ball.x)>26.67||ball.z>goal()+10||ball.z<-s[3]-10)){if(!blocked)reason='PASS OUT OF BOUNDS';catchAt=at;break}
  if(!blocked&&elapsed>.14&&z<=3.05&&z>=.35){
   let reach=dist(receiver,ball),inBounds=Math.abs(receiver.x)<26.5&&receiver.z<=goal()+9.8&&receiver.z>=-s[3]-9.8,wrReach=inBounds&&reach<=1.45;
   let catching=elapsed>=Math.max(.14,e.travel*.82),speed=dist(e.from,e.target)/Math.max(.05,e.travel),nearLine=ball.z<=3&&elapsed<.5;
   let eligible=defenders.map((p,i)=>({p,i,d:dist(p,ball),rusher:i>=players.cv.length})).filter(x=>!contacted.has(x.i)&&x.d<=(x.rusher?.85:1.05)).sort((a,b)=>a.d-b.d);
   // One mutually exclusive catch/tip opportunity per defender. A miss cannot be re-rolled each frame.
   for(let d of eligible){
    let engaged=d.rusher&&players.ol.concat(players.rx.filter((_,i)=>isBlocker(i))).some(p=>dist(p,d.p)<1.65);
    let odds=passContactOdds({rusher:d.rusher,nearLine,engaged,distance:d.d,height:z,elapsed,speed,receiverReach:wrReach,receiverDistance:reach});
    if(contactModel==='individual-v1'&&difficulty>1.05&&!scenarioInfo?.tracking){const trait=d.rusher?scenarioInfo?.defensiveTraits?.ru?.[d.i-players.cv.length]:scenarioInfo?.defensiveTraits?.cv?.[d.i];if(trait?.id)odds=individualContactOdds(odds,trait.ballContactSkill);}

    // Reaching a ball and securing it are distinct. For a defender who
    // broke off the baseline path, test recent setup, chest height and
    // lateral balance. Preserve the same overall probability of contact.
    if(odds.pick&&!d.rusher&&assisted?.has(d.i)&&!deflection){
     const older=frames[k-2]?.cv[d.i],prior=frames[k-1]?.cv[d.i];
     const d0=visibleBall(e,elapsed-2*DT).p,d1=visibleBall(e,elapsed-DT).p;
     const dx=ball.x-d0.x,dz=ball.z-d0.z,len=Math.hypot(dx,dz)||1;
     const lateral=Math.abs(d.p.vx*dz-d.p.vz*dx)/len;
     const setup=older&&prior?cl((2.15-Math.max(dist(older,d0),dist(prior,d1)))/.90,0,1):0;
     const chest=Math.min(cl((z-.70)/.50,0,1),cl((2.80-z)/.80,0,1));
     const balance=cl((7.5-lateral)/4,0,1);
     const clean=cl((.95-d.d)/.55,0,1);
     const secure=setup*chest*balance*clean;
     const pick=odds.pick*secure;
     odds={pick,tip:odds.tip+(odds.pick-pick)};
    }
    if(!odds.pick&&!odds.tip)continue;
    if(contactModel==='reachable-v1'&&!d.rusher&&d.d>.75&&elapsed<e.travel-.06)continue; // Wait for an actionable catch window, not first fringe contact.
    contacted.add(d.i);
    if(forecast){
     const secondary=odds.tip?tipDrill(e,players,elapsed,ball,z,d.i):null;
     const pick=survival*odds.pick,tip=survival*odds.tip,recovered=tip*(secondary?.chance??0);
     forecastRisk+=pick+(secondary?.offense?0:recovered);forecastTip+=tip-recovered;survival*=Math.max(0,1-odds.pick-odds.tip);
     if(pick>largestPick){largestPick=pick;forecastPickPoint=ball;if(e.captureForecastReturn)forecastReturnSample={point:ball,end:at,defender:d.i,frame:frames.at(-1)};}
     if(secondary?.offense&&recovered>0){
      forecastTipCatch+=recovered*execution;
      if(!forecastTipSample||recovered>forecastTipSample.weight)forecastTipSample={...secondary,weight:recovered,start:k+1};
     }else if(recovered>largestPick){largestPick=recovered;forecastPickPoint=secondary.point;if(e.captureForecastReturn)forecastReturnSample={point:secondary.point,end:e.release+secondary.time,defender:secondary.defender,frame:secondary.path.at(-1)};}
    }else{
     let roll=noise(contactSeed+d.i*173);contactOpportunities.push({defender:d.i,rusher:d.rusher,pickChance:odds.pick,tipChance:odds.tip,outcome:roll<odds.pick?'pick':roll<odds.pick+odds.tip?'tip':'miss'});
     if(roll<odds.pick){result='INTERCEPTION';reason='INTERCEPTION';pickDef=d.i;catchAt=at;catchPoint=ball;passContact={kind:'pick',rusher:d.rusher,nearLine,defender:d.i,at:elapsed,point:ball};break;}
     if(roll<odds.pick+odds.tip){
      blocked=true;reason=d.rusher&&nearLine?'BATTED AT LINE':'PASS DEFLECTED';
      deflection={at:elapsed,point:ball,height:z};passContact={kind:'tip',rusher:d.rusher,nearLine,defender:d.i,at:elapsed,point:ball};
      const second=tipDrill(e,players,elapsed,ball,z,d.i);
      if(second){
       const {path,...receipt}=second,secured=noise(14113+contactSeed*13+d.i*157+(second.offense?22+e.i:second.defender)*203)<second.chance;
       tipRecovery={...receipt,secured};
       if(secured){
        frames.push(...path);result=second.offense?'COMPLETE':'INTERCEPTION';
        reason=second.offense?'CATCH OFF DEFLECTION':'INTERCEPTION OFF DEFLECTION';
        pickDef=second.defender??null;catchAt=e.release+second.time;catchPoint=second.point;
       }
      }
      break;
     }
    }
   }
   if(result!=='INCOMPLETE')break;
   if(wrReach&&catching&&!blocked){
    let nearest=Math.min(...defenders.map(p=>dist(p,receiver))),chance=receiverCatchChance(nearest,reach,e.pressure,RECEIVERS[e.i][2],PROFILES[selectedQB][3],extended&&side!==0,Math.max(0,e.target.z));
    if(approachWindow&&nearest>=4.2&&reach>1.0&&elapsed<e.travel-.030&&e.height(elapsed+DT)>=.35){
     const dx=ball.x-receiver.x,dz=ball.z-receiver.z,vx=(e.target.x-e.from.x)/e.travel-receiver.vx,vz=(e.target.z-e.from.z)/e.travel-receiver.vz;
     const nextReach=Math.hypot(dx+DT*vx,dz+DT*vz);
     if(cleanWaitUntil===null&&nextReach<Math.min(1.29,reach-.18))cleanWaitUntil=elapsed+DT;
    }
    // If a truly wide-open receiver will get both hands closer in the next
    // 50 ms, sample those frames before ruling on the ball. Recheck actual
    // coverage and reach every frame; defenders still get their normal contacts.
    let routineWait=false;
    if(approachWindow&&nearest>=4.2&&reach>.85&&elapsed<e.travel-DT&&e.height(elapsed+DT)>=1.05){
     const dx=ball.x-receiver.x,dz=ball.z-receiver.z,vx=(e.target.x-e.from.x)/e.travel-receiver.vx,vz=(e.target.z-e.from.z)/e.travel-receiver.vz;
     const bestT=cl(-(dx*vx+dz*vz)/(vx*vx+vz*vz||1),0,Math.min(3*DT,e.travel-elapsed));
     const bestReach=Math.hypot(dx+bestT*vx,dz+bestT*vz),nextReach=Math.hypot(dx+DT*vx,dz+DT*vz);
     const standardApproach=nearest>=4.65&&bestReach<.90&&nextReach<=reach-.15;
     const handsWindow=bestReach<=.85&&nextReach<=reach-.075&&e.height(elapsed+bestT)>=1.1&&e.height(elapsed+bestT)<=2.45;
     if(bestT>=DT&&(standardApproach||handsWindow)){
      // A newly admitted hands window shares the earlier fringe-wait budget.
      if(routineWaitStart===null)routineWaitStart=standardApproach||cleanWaitUntil===null?elapsed:Math.min(elapsed,cleanWaitUntil-DT);
      routineWait=elapsed<routineWaitStart+3*DT-1e-9;
     }
    }
    const stillClosing=cleanWaitUntil!==null&&elapsed<cleanWaitUntil-1e-9&&nearest>=4.2&&reach>1.0;

    // Allow a fast-closing short rollout to reach the hands on the next frame.
    // Do not grant a second draw or stack this wait with the clean-window rule.
    if(!routineWait&&!stillClosing&&catchContext&&extended&&side!==0&&difficulty>1.05&&
        !cleanWindow&&!scenarioInfo?.tracking&&!e.offTarget&&e.pressure>=2.5&&e.target.z>=0&&e.target.z<=15&&
        nearest>=3.2&&reach>.85&&elapsed<e.travel-DT&&z>=1.1&&z<=2.35&&routineWaitStart===null&&
        frames[0].cv.concat(frames[0].ru).every(d=>dist(d,frames[0].rx[e.i])>=2.4)){
      const dx=ball.x-receiver.x,dz=ball.z-receiver.z,vx=(e.target.x-e.from.x)/e.travel-receiver.vx,vz=(e.target.z-e.from.z)/e.travel-receiver.vz;
      const nextReach=Math.hypot(dx+DT*vx,dz+DT*vz),height=e.height(elapsed+DT);
      if(nextReach<=.55&&nextReach<=reach-.30&&height>=1.1&&height<=2.35){
        routineWaitStart=elapsed;routineWait=true;
      }
    }
    // The same bounded two-frame hands approach as a short pocket bullet,
    // with actual rollout motion. A clean release does not imply wide-open
    // arrival, so this additional window is independent of cleanWindow.
    if(!routineWait&&!stillClosing&&scenarioInfo?.shortRolloutHandsPredictiveShadow!==false&&catchContext&&extended&&side!==0&&difficulty>1.05&&
       !scenarioInfo?.tracking&&!e.offTarget&&e.type==='bullet'&&e.pressure>=2.5&&e.target.z>=0&&e.target.z<=12&&
       nearest>=3.2&&reach>.85&&elapsed<e.travel-DT&&z>=1.10&&z<=2.35&&
       frames[0].cv.concat(frames[0].ru).every(d=>dist(d,frames[0].rx[e.i])>=2.4)){
      const dx=ball.x-receiver.x,dz=ball.z-receiver.z,vx=(e.target.x-e.from.x)/e.travel-receiver.vx,vz=(e.target.z-e.from.z)/e.travel-receiver.vz;
      const remaining=routineWaitStart===null?2*DT:Math.max(0,routineWaitStart+2*DT-elapsed);
      const bestT=cl(-(dx*vx+dz*vz)/(vx*vx+vz*vz||1),0,Math.min(remaining,e.travel-elapsed));
      const nextReach=Math.hypot(dx+DT*vx,dz+DT*vz),bestReach=Math.hypot(dx+bestT*vx,dz+bestT*vz),height=e.height(elapsed+bestT);
      if(bestT>=DT-1e-9&&bestReach<=.45&&nextReach<=reach-.25&&height>=1.1&&height<=2.35){
        if(routineWaitStart===null)routineWaitStart=elapsed;
        routineWait=elapsed<routineWaitStart+2*DT-1e-9;
      }
    }
    // A modeled deep throw can reach an uncontested hands window
    // a few ticks after the initial stretch. Reuse the existing rollout
    // approach for an on-target, open-release standard pocket throw.
    // Observe current velocity, recheck defenders, keep the same catch roll.
    const deepRollout=catchContext&&extended&&side!==0&&scenarioInfo?.deepRolloutHandsShadow!==false;
    const deepPocket=!extended&&passStyle==='standard'&&!calledRun&&scenarioInfo?.deepPocketHandsShadow!==false&&frames[0].cv.concat(frames[0].ru).every(d=>dist(d,frames[0].rx[e.i])>=3);
    if(!routineWait&&!stillClosing&&(deepRollout||deepPocket)&&difficulty>1.05&&
       !cleanWindow&&!scenarioInfo?.tracking&&!e.offTarget&&e.pressure>=2.5&&e.target.z>18&&nearest>=4.65&&reach>.85&&elapsed<e.travel-DT&&z>=1.10&&z<=2.50){
      const dx=ball.x-receiver.x,dz=ball.z-receiver.z,vx=(e.target.x-e.from.x)/e.travel-receiver.vx,vz=(e.target.z-e.from.z)/e.travel-receiver.vz;
      const remaining=routineWaitStart===null?3*DT:Math.max(0,routineWaitStart+3*DT-elapsed);
      const bestT=cl(-(dx*vx+dz*vz)/(vx*vx+vz*vz||1),0,Math.min(remaining,e.travel-elapsed));
      const nextReach=Math.hypot(dx+DT*vx,dz+DT*vz),bestReach=Math.hypot(dx+bestT*vx,dz+bestT*vz),height=e.height(elapsed+bestT);
      if(bestT>=DT-1e-9&&bestReach<=.70&&nextReach<=reach-.15&&height>=1.1&&height<=2.35){
        if(routineWaitStart===null)routineWaitStart=elapsed;
        routineWait=elapsed<routineWaitStart+3*DT-1e-9;
      }
    }
    // A short, protected pocket bullet approaching an immediately
    // reachable two-hand window. No change to the existing clean-catch gate,
    // no extra catch draw; recheck coverage and defender contact each tick.
    if(!routineWait&&!stillClosing&&scenarioInfo?.shortPocketHandsShadow!==false&&!extended&&passStyle==='standard'&&!calledRun&&difficulty>1.05&&!cleanWindow&&
       !scenarioInfo?.tracking&&!e.offTarget&&e.type==='bullet'&&e.pressure>=2.5&&e.target.z>=0&&e.target.z<=12&&
       nearest>=3.2&&reach>.85&&elapsed<e.travel-DT&&z>=1.10&&z<=2.35&&
       frames[0].cv.concat(frames[0].ru).every(d=>dist(d,frames[0].rx[e.i])>=2.4)){
      const dx=ball.x-receiver.x,dz=ball.z-receiver.z,vx=(e.target.x-e.from.x)/e.travel-receiver.vx,vz=(e.target.z-e.from.z)/e.travel-receiver.vz;
      const remaining=routineWaitStart===null?2*DT:Math.max(0,routineWaitStart+2*DT-elapsed);
      const bestT=cl(-(dx*vx+dz*vz)/(vx*vx+vz*vz||1),0,Math.min(remaining,e.travel-elapsed));
      const nextReach=Math.hypot(dx+DT*vx,dz+DT*vz),bestReach=Math.hypot(dx+bestT*vx,dz+bestT*vz),height=e.height(elapsed+bestT);
      if(bestT>=DT-1e-9&&bestReach<=.45&&nextReach<=reach-.25&&height>=1.1&&height<=2.35){
        if(routineWaitStart===null)routineWaitStart=elapsed;
        routineWait=elapsed<routineWaitStart+2*DT-1e-9;
      }
    }
    if(!stillClosing&&!routineWait){
    if(cleanWindow)chance=routineCatchChance(chance,nearest,reach,z,RECEIVERS[e.i][2]);
    if(e.captureCatchAttempt)e.catchAttempt={elapsed,reach,separation:nearest,height:z,chance};if(forecast)forecastCatch=survival*chance*execution;
    if(forecast||catchRoll<chance){result='COMPLETE';reason='CATCH';catchAt=at;catchPoint=ball;break}
    blocked=true;reason=nearest<1.4?'CONTESTED PASS BREAKUP':e.offTarget?'OFF TARGET · DIFFICULT CATCH':nearest<3||reach>.85?'DIFFICULT CATCH · INCOMPLETE':'DROPPED PASS';deflection={at:elapsed,point:ball,height:z};
    }
   }
  }
  if(z<=0&&elapsed>0){catchAt=at;break}
  if(blocked&&z<=0){catchAt=at;break}
  let baseline=frameAt(at+.16);
  for(const key of ['rx','cv','ru','ol'])players[key].forEach((p,i)=>{
   let target=baseline[key][i],v=key==='rx'?RECEIVERS[i][5]:key==='cv'?10.2:key==='ru'?7.6:4.4,acc=key==='rx'?18:key==='cv'?19:14,through=2.5;
   if(key==='rx'&&i===e.i&&elapsed>=.09){let remaining=e.travel-elapsed;
    if(remaining<Math.max(.42,e.travel*.7)){target=e.target;v=speed;acc=23;let future=frameAt(e.release+e.travel+.10).rx[i],past=frameAt(e.release+e.travel-.10).rx[i],routeSpeed=dist(future,past)/.20;through=cl(routeSpeed,0,speed*.85);if(remaining<.20&&routeSpeed>3){let dx=future.x-past.x,dz=future.z-past.z,len=Math.hypot(dx,dz)||1,carry=Math.min(.65,routeSpeed*.075);target=P(cl(e.target.x+dx/len*carry,-26.3,26.3),cl(e.target.z+dz/len*carry,-s[3]-9.8,goal()+8));}}
    else target=frameAt(at+Math.min(.24,Math.max(DT,remaining))).rx[i];
   }else if(key==='cv'&&reactionMap.has(i)&&elapsed>=reactionMap.get(i).delay){
    let remaining=Math.max(0,e.travel-elapsed),react=reactionMap.get(i),seen=Math.max(0,elapsed-.09),lead=Math.min(remaining+.09,.24+elapsed*.72);
    // A trailing man defender initially reads the receiver, not the exact landing point.
    if(react.manFacingAway&&intendedDepth>=0&&intendedDepth<=18&&elapsed<react.delay+.30)lead=Math.min(lead,.32);
    target=ballAt(e,Math.min(e.travel,seen+lead));v=react.speed;
   if(coverageModel==='intercept-v1'){
    // Observe a delayed flight segment and pursue a reachable interception point.
    const seenAt=Math.max(0,elapsed-.09),seenBall=ballAt(e,seenAt),earlier=ballAt(e,Math.max(0,seenAt-.06)),dt=Math.max(DT,Math.min(.06,seenAt)),vx=(seenBall.x-earlier.x)/dt,vz=(seenBall.z-earlier.z)/dt;
    let intercept=null;
    for(let h=.10;h<=Math.max(.10,remaining+.10);h+=.10){
     const candidate=P(cl(seenBall.x+vx*(h+.09),-26.3,26.3),cl(seenBall.z+vz*(h+.09),-s[3]-9.8,goal()+8));
     const available=react.speed*Math.max(0,h-.08)+.85;
     intercept=candidate;if(dist(p,candidate)<=available)break;
    }
    if(intercept)target=intercept;
   }

   // Opt-in practice: observe the lagged arc, not its known destination.
   if(assisted&&s[5]==='Cover 3'&&deepRole(s[5],i,players.cv.length)&&!scenarioInfo?.tracking&&!deflection&&elapsed>=.30&&difficulty>1.05){
    const sample=elapsed-.09,span=.10,a=visibleBall(e,sample),b=visibleBall(e,sample-span),g=10.72;
    const vx=(a.p.x-b.p.x)/span,vz=(a.p.z-b.p.z)/span,up=(a.height-b.height)/span-g*span/2;
    const cross=y=>{const disc=up*up+2*g*(a.height-y);return disc>=0?(up+Math.sqrt(disc))/g:NaN;};
    const terminal=cross(1.85);
    if(a.height>2.35&&a.p.z+vz*terminal>=32.5&&vz>10&&terminal-.09>.18){
     const loc=P(a.p.x+vx*terminal,a.p.z+vz*terminal),start=frames[0],
       primary=start.cv.map((d,k)=>({i:k,gap:dist(d,loc)})).filter(r=>deepRole(s[5],r.i,players.cv.length)).sort((a,b)=>a.gap-b.gap||a.i-b.i)[0];
     // Only the primary deep defender may break, and only when he had
     // existing route leverage. No use of the actual target receiver's id.
     const anchor=start.cv[i],src=start.rx,seen=frames[Math.floor(sample/DT)]?.rx,prior=frames[Math.max(0,Math.floor(sample/DT)-4)]?.rx;
     // Identify the lead route by delayed movement to the projected arrival,
     // not an arbitrary nearby vertical and never the actual target identity.
     const horizon=terminal, ranked=seen&&prior?seen.map((r,j)=>{
      const back=prior[j],f=4*DT,ux=cl((r.x-back.x)/f,-10.8,10.8),uz=cl((r.z-back.z)/f,-10.8,10.8);
      const projected=P(cl(r.x+ux*horizon,-26,26),r.z+uz*horizon);
      return {j,error:dist(projected,loc),forward:uz};
     }).sort((a,b)=>a.error-b.error||a.j-b.j):[];
     const lead=ranked[0],r=lead&&src[lead.j];
     const threat=r&&r.z>=11&&lead.forward>=2.5&&lead.error<=6&&(!ranked[1]||ranked[1].error-lead.error>=1.7)&&dist(r,anchor)<3.5&&anchor.z>=r.z-1;
     if(primary?.i===i&&threat){
     let best=null;
     for(const level of [2.95,2.6,2.2,1.85]){
      const h=cross(level),t=h-.09,x=a.p.x+vx*h,z=a.p.z+vz*h;
      if(!Number.isFinite(t)||t<.12||t>2.1||Math.abs(x)>26.25||z>goal()+9.5)continue;
      const aim=P(x,z),d=dist(p,aim),along=(p.vx*(x-p.x)+p.vz*(z-p.z))/Math.max(1,d),u=cl(along,0,react.speed);
      const acc=18*defenderTurnFactor(p,aim),ramp=cl((react.speed-u)/acc,0,t);
      const reach=u*ramp+.5*acc*ramp*ramp+react.speed*(t-ramp);
      if(d<=reach+.55){best=aim;break;}
     }
     if(best){assisted.add(i);target=P(mix(target.x,best.x,.55),mix(target.z,best.z,.55));}
     }
    }
   }
   acc=18*defenderTurnFactor(p,target);
   }
   // A non-target receiver whose baseline route has already stopped
   // must not restart a through-speed run toward the identical landmark.
   // Preserve the established stopping envelope and actual target pursuit.
   if(key==='rx'&&i!==e.i&&!isBlocker(i)&&!scenarioInfo?.tracking&&scenarioInfo?.settleBrake!==false&&scenarioInfo?.offBallSettleShadow!==false&&
      dist(p,target)<.13&&Math.hypot(p.vx,p.vz)<.65&&
      Math.abs(p.x)+Math.abs(p.vx)*DT<=25.8&&p.z-Math.abs(p.vz)*DT>=Math.max(-15,-s[3]-10)&&p.z+Math.abs(p.vz)*DT<=goal()+8&&
      dist(target,samplePosition('rx',i,Math.max(0,at+.16-DT)))<1e-8&&dist(target,samplePosition('rx',i,Math.max(0,at+.16-2*DT)))<1e-8){settleReceiverStop(p,acc);return;}
   move(p,target,v,acc,through,key==='rx'?26.65:26.4);
  });
  if(spacingActors){separateTeammates(spacingActors.offense);separateTeammates(spacingActors.defense);separateFromQB(spacingActors.offense,qb(at),qb(at+DT));}
 }
 // Prefer a direct catch as the yardage representative. If only a tip can
 // yield a catch, use the likeliest actual rebound branch for that estimate.
 if(forecast&&result!=='COMPLETE'&&forecastTipSample){
  const f=forecastTipSample;
  frames.splice(f.start,frames.length-f.start,...f.path);
  result='COMPLETE';reason='CATCH OFF DEFLECTION';catchAt=e.release+f.time;catchPoint=f.point;
 }
 if(forecast){e.forecastRisk=cl(forecastRisk,0,1);e.forecastCatch=cl(forecastCatch+forecastTipCatch,0,1-e.forecastRisk);e.forecastTip=cl(forecastTip,0,1-e.forecastRisk-e.forecastCatch);e.forecastPickPoint=forecastPickPoint;if(e.captureForecastReturn)e.forecastReturnSample=forecastReturnSample;}if(e.offTarget&&result==='INCOMPLETE'&&reason==='INCOMPLETE · DEAD BALL')reason='OFF TARGET · INCOMPLETE';else if(result==='INCOMPLETE'&&reason==='INCOMPLETE · DEAD BALL')reason='NO REACHABLE CATCH · TIMING / TRAJECTORY';e.passContact=passContact;if(tipRecovery)e.tipRecovery=tipRecovery;e.contactOpportunities=contactOpportunities;e.airFrames=frames;e.end=catchAt??e.release+(frames.length-1)*DT;e.result=result;e.deadReason=reason;e.pickDef=pickDef;e.pickPoint=catchPoint;e.catchPoint=catchPoint;e.deflection=deflection;e.gain=0;
 if(result==='COMPLETE'){e.gain=cl(Math.round(frames.at(-1).rx[e.i].z),-s[3],goal());e.catchPosition={...frames.at(-1).rx[e.i]};e.actualSeparation=Math.min(...frames.at(-1).cv.concat(frames.at(-1).ru).map(d=>dist(d,e.catchPosition)));}
 return e;
}
function visibleBall(e,elapsed){if(e.deflection&&elapsed>=e.deflection.at){let d=e.deflection,u=elapsed-d.at;return {p:P(d.point.x+(e.target.x-e.from.x)/e.travel*u*.22,d.point.z+(e.target.z-e.from.z)/e.travel*u*.22),height:Math.max(0,d.height-2*u-12*u*u)}}return {p:ballAt(e,elapsed),height:e.height(elapsed)}}
function tackleContact(carrier,defenders,contact,dt,screened=null,runContext=null,tacklers=null,observe=null){
 let wrapped=false;const mark=i=>{wrapped=true;if(observe)observe('tackle',i);if(tacklers&&!tacklers.includes(i))tacklers.push(i);};
 defenders.forEach((d,i)=>{
  let dx=d.x-carrier.x,dz=d.z-carrier.z,distance=Math.hypot(dx,dz),speed=Math.hypot(carrier.vx,carrier.vz);if(screened?.has(i)&&distance>.55){contact[i]=Math.max(0,contact[i]-dt*2);return;}let alignment=speed>.1&&distance>.01?(carrier.vx*dx+carrier.vz*dz)/(speed*distance):0;
  // A square-up tackle in front is harder to escape than a glancing reach from behind.
  let relative=Math.hypot(carrier.vx-d.vx,carrier.vz-d.vz),radius=(alignment>.25?1.30:1.06)+(difficulty>1.05&&runContext?.designed&&carrier.z>=0?.18:0);
  if(distance<radius){let rate=alignment>.25?1.6:alignment<-.25?.88:1.15;rate*=cl(1.12-relative*.045,.68,1.12);contact[i]+=dt*rate}
  else contact[i]=Math.max(0,contact[i]-dt*2.5);
  // A defender recovering from a broken wrap cannot bypass its own existing
  // cooldown via the immediate close-contact shortcut. Other defenders can tackle.
  let threshold=alignment>.25?(difficulty>1.05?.085:.115):alignment<-.25?.145:.115;if(runContext&&contact[i]>=threshold){let attempt=runContext.attempts[i]||0;if((runContext.cooldown[i]||0)>runContext.time){contact[i]=0;return;}let glancing=alignment<.15,burst=cl((speed-5)/4,0,1),relativeSpeed=cl(relative/7,0,1),chance=cl(.025+(glancing?.09:.015)+burst*.055+relativeSpeed*.025+(runContext.power-75)*.002-(distance<.55?.07:0),.01,.24);runContext.attempts[i]=attempt+1;if(noise(3281+i*157+attempt*31)<chance){runContext.cooldown[i]=runContext.time+.38;runContext.broken++;if(observe)observe('broken',i);contact[i]=0;carrier.vx*=.83;carrier.vz*=.83;d.vx*=.25;d.vz*=.25;return;}mark(i);}else if(!runContext&&(contact[i]>=(difficulty>1.05?.085:.115)||distance<.48))mark(i);else if(runContext&&distance<.48&&alignment>.25&&(runContext.cooldown[i]||0)<=runContext.time)mark(i);
 });
 return wrapped;
}
// Adaptive run reads use only delayed recorded defender and blocker positions.
function adaptiveRunGap(p,frames,k,concept,rating,previous,profile,downRead=false){
 const skill=cl((rating-55)/44,0,1),lag=cl(.30-.17*skill,.13,.30),at=Math.max(0,k-Math.ceil(lag/DT)),older=Math.max(0,at-Math.ceil(.12/DT)),f=frames[at],old=frames[older],elapsed=k*DT;
 const defenders=f.cv.concat(f.ru),prior=old.cv.concat(old.ru),blocks=f.ol.concat([f.rx[2]]),dt=Math.max(DT,(at-older)*DT),called=concept.dir*concept.gap;
 const candidates=[...new Set((concept.stretch?[-10,-7.5,-5.3,-2.65,0,2.65,5.3,7.5,10,called]:[-5.3,-2.65,0,2.65,5.3,called]))].filter(x=>Math.abs(x-p.x)<=8);
 // Direct Power reads the actual lane between its inside-shaded
 // playside guard and tackle. Add a candidate which crosses that
 // real gap at its current depth; the existing risk score can reject it.
 const crossing=x=>mix(p.x,x,cl(-p.z/(2.2-p.z),0,1));
 if(downRead&&p.z<-.25){
  const g=f.ol[concept.dir>0?3:1],t=f.ol[concept.dir>0?4:0],depth=(g.z+t.z)*.5,span=2.2-p.z,u=(depth-p.z)/span;
  if(concept.dir*(t.x-g.x)>=1.44&&u>.10&&u<=1){
   const mid=(g.x+t.x)*.5,x=p.x+(mid-p.x)/u;
   if(Math.abs(x-p.x)<=8&&Math.abs(x)<=25.5)candidates.push(x);
  }
 }
 const evaluate=x=>{let value=Infinity;
  for(const u of [.25,.5,.75,1]){const point=P(mix(p.x,x,u),mix(p.z,2.2,u));
   for(let i=0;i<defenders.length;i++){const d=defenders[i],a=prior[i],projected=P(d.x+cl((d.x-a.x)/dt*.16*u,-1.25,1.25),d.z+cl((d.z-a.z)/dt*.16*u,-1.25,1.25));
    const leverage=blocks.some(b=>dist(b,d)<1.8&&dist(b,point)<dist(d,point)&&lane(b,point,d)<.85);
    value=Math.min(value,dist(point,projected)+(leverage?1.15:0));
   }
  }
  const commitment=elapsed<Math.min(.55,concept.read??.7)?(concept.stretch?.45:.68):.25;
  return Math.min(value,6)-Math.abs(x-p.x)*.18-Math.abs((downRead?crossing(x):x)-called)*commitment-(p.vx*(x-p.x)<-.5?.85:0)+positionalActionBias(profile,'gap'+(Math.min(...defenders.map(d=>dist(d,p)))<3.5?'-congested':'-open'),p.x,x);
 };
 if(!candidates.length)return previous||P(cl(called,-12,12),2.2);
 const best=candidates.map(x=>({x,z:2.2,score:evaluate(x)})).sort((a,b)=>b.score-a.score||Math.abs(a.x-called)-Math.abs(b.x-called)||a.x-b.x)[0];
 if(previous&&Math.abs(previous.x-p.x)<8&&best.score<evaluate(previous.x)+(.85-.45*skill))return previous;
 return P(best.x,best.z);
}
function runPlayGrade(gain,hand,reason){let down=decisionState().down,need=s[2],success=gain>=need||(down===1&&gain>=Math.ceil(need*.4))||(down===2&&gain>=Math.ceil(need*.6));if(reason==='SAFETY')return 0;if(gain>=goal())return hand?175:185;let base=hand?62:48,grade=base+gain*(hand?7:8)+(success?35:0)+(gain>=need?20:0)-(down>=3&&gain<need?35:0);return cl(Math.round(grade),0,170);}
function runAfterCatch(e,renderTrace=null){
 let hand=e.result==='HANDOFF',designed=e.result==='QB RUN',concept=(hand||designed)&&typeof calledRun!=='undefined'?calledRun:null,carrier=hand?4:e.i,isQB=e.i<0&&!hand,base=copyFrame(isQB||hand?frameAt(e.end):flightSample(e,e.end)),origin=isQB?qb(e.end):base.rx[carrier],p={...origin,vx:0,vz:0},oldAt=Math.max(isQB||hand?0:e.release,e.end-.1),old=isQB||hand?frameAt(oldAt):flightSample(e,oldAt),prev=isQB?qb(oldAt):old.rx[carrier],dt=Math.max(DT,e.end-oldAt),speed=isQB?(concept?.sneak?3.8:cl(PROFILES[selectedQB][6]*1.12,6.7,10.2)):RECEIVERS[carrier][5],acc=isQB?16:13,catchZ=p.z,catchAt=e.end;
 // Opt-in presentation receipts: same engaged pairs already used by the solver.
 const runContactFrames=e.captureRunContacts===true&&(hand||designed)?[]:null;delete e.captureRunContacts;
 const contactIntegration=hand&&concept&&!concept.qb&&!concept.option&&!scenarioInfo?.tracking&&['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER','DUO','MID ZONE'].includes(concept.name)?{calls:0,incompatible:0,unresolved:0,contacts:0,stepsWithContact:0,maxResidual:0,maxVelocityChange:0,maxPosChange:0,maxReintegrate:0,examples:[]}:null;
 let ds=base.cv.concat(base.ru).map((d,i)=>{let oldD=old.cv.concat(old.ru)[i],max=i<base.cv.length?10:8;return {...d,vx:cl((d.x-oldD.x)/dt,-max,max),vz:cl((d.z-oldD.z)/dt,-max,max)}});
 let support=base.rx.concat(base.ol).map((d,i)=>{let before=old.rx.concat(old.ol)[i];return {...d,vx:(d.x-before.x)/dt,vz:(d.z-before.z)/dt}});
 // A free off-ball player's actual last step is the incoming momentum.
 // The 100 ms average erased acceleration / direction at the exchange.
 // Keep contact-heavy actors on the established collision continuation;
 // do not change option reads, tracked plays, receiver catches or runner motion.
 if((hand||designed)&&concept&&!concept.option&&!scenarioInfo?.tracking&&scenarioInfo?.jointRunSweepShadow!==false){
  const previous=Math.max(0,e.end-DT),span=e.end-previous;
  if(span>DT*.99){
   const prior=frameAt(previous),actors=support.concat(ds),before=prior.rx.concat(prior.ol,prior.cv,prior.ru),q=qb(e.end),oldQ=qb(previous);
   for(let i=0;i<actors.length;i++){
    if(i===carrier)continue;
    const d=actors[i],oldD=before[i];
    // The same 1.7 yd current-contact radius used in run engagements;
    // both observed endpoints must be free of other bodies.
    if(dist(d,q)<1.7||dist(oldD,oldQ)<1.7||actors.some((a,j)=>j!==i&&(dist(d,a)<1.7||dist(oldD,before[j])<1.7)))continue;
    const vx=(d.x-oldD.x)/span,vz=(d.z-oldD.z)/span;
    if(Number.isFinite(vx)&&Number.isFinite(vz)){d.vx=vx;d.vz=vz;}
   }
  }
 }

 const recoveredWham=hand&&concept?.name==='WHAM'&&designedHandoffAnchor()&&crossFaceNeedsBrake(designedHandoffAnchor(),sim[0].rx[4]);
 const spacingActors=!hand&&!isQB&&e.result==='COMPLETE'&&scenarioInfo?.lineSpacingShadow!==false&&lineSpacingShadow()?support.map((d,i)=>i===carrier?p:d):null;
 // A free teammate needs his own pursuit lane, rather than all nine
 // off-ball players chasing two coincident points. Keep actual block
 // assignments unchanged; order fallback lanes from catch-side geometry.
 const yacLanes=spacingActors&&scenarioInfo?.yacLaneShadow!==false?(()=>{
  const slots=new Float64Array(support.length),left=[],right=[];
  support.forEach((d,i)=>{if(i===carrier)return;(d.x<origin.x?left:right).push({i,x:d.x});});
  left.sort((a,b)=>b.x-a.x||a.i-b.i);right.sort((a,b)=>a.x-b.x||a.i-b.i);
  left.forEach((d,i)=>{slots[d.i]=-(5+2.65*i);});right.forEach((d,i)=>{slots[d.i]=5+2.65*i;});
  return {slots,min:Math.min(0,...slots),max:Math.max(0,...slots)};
 })():null;

 let frames=[],tacklers=[],reason='FORWARD PROGRESS',contact=ds.map(()=>0),runContext=hand||isQB?{attempts:{},cooldown:{},time:0,broken:0,designed:hand||designed,power:hand?75+cl((speed-9.2)*10,-12,12):cl(67+(PROFILES[selectedQB][6]-7.2)*15,55,92)}:null,runLocks=new Map(),runSheds=new Set(),runDoubleHelp=new Set(),runHelpers=new Map(),runBlockSamples=new Map(),escapeDir=isQB?pocketEscapeDirection(p,base):0,runTarget=null,nextCut=0,screened=new Set(),learnedCuts=[];p.vx=cl((p.x-prev.x)/dt,-speed,speed);p.vz=cl((p.z-prev.z)/dt,-speed,speed);
 const goalLineBall=Number.isFinite(speed)&&speed<=11&&!hand&&!isQB&&e.result==='COMPLETE'&&!scenarioInfo?.tracking&&Number.isFinite(e.catchPoint?.z)&&Number.isFinite(e.catchPoint?.x)&&Math.abs(e.catchPoint.x)<=25&&Math.abs(origin.x)<=25&&dist(e.catchPoint,origin)<=1.45&&Math.max(e.catchPoint.z,origin.z)>=goal()-1.45&&Math.min(e.catchPoint.z,origin.z)<=goal()+1.45;
 let settledBallZ=catchZ;
 if(goalLineBall)e.goalLineBall=true;else delete e.goalLineBall;
 // Seed a caught pass with the observed final flight-frame velocity
 // instead of a 100 ms average. Preserve its direction while bounding speed
 // by the receiver's own trait. Do not retime the catch, boost catch odds or
 // alter handoff, designed QB run, scramble, tracking or pre-catch choices.
 if(!hand&&!isQB&&e.result==='COMPLETE'&&scenarioInfo?.yacMomentum!==false&&!scenarioInfo?.tracking){
  const arrived=e.end,previous=Math.max(e.release,arrived-DT),span=arrived-previous;
  if(span>DT*.99){const seen=flightSample(e,previous).rx[carrier],vx=(p.x-seen.x)/span,vz=(p.z-seen.z)/span,mag=Math.hypot(vx,vz),scale=Math.min(1,speed/(mag||1));
   if(Number.isFinite(mag)){p.vx=vx*scale;p.vz=vz*scale;}
   // The remaining players also carry their actual incoming momentum across
   // a completed pass. The pursuit/blocking acceleration bounds handle
   // the transition from the observed flight frame, without teleports.
   if(scenarioInfo?.yacTeamMomentum!==false){
    const previousFrame=flightSample(e,previous),priorDefense=previousFrame.cv.concat(previousFrame.ru),priorSupport=previousFrame.rx.concat(previousFrame.ol);
    const seed=(actor,prior)=>{const vx=(actor.x-prior.x)/span,vz=(actor.z-prior.z)/span;if(Number.isFinite(vx)&&Number.isFinite(vz)){actor.vx=vx;actor.vz=vz;}};
    ds.forEach((d,i)=>seed(d,priorDefense[i]));
    support.forEach((d,i)=>{if(i!==carrier)seed(d,priorSupport[i]);});
   }
  }
 }
 if(hand||isQB){if(hand||designed){
   // A standalone RPO is an actual reachable exchange, too. Preserve
   // the back's incoming velocity; possession does not grant free forward speed.
   const standalone=hand&&passStyle==='rpo'&&!calledRun&&!scenarioInfo?.tracking;
   const priorAt=Math.max(0,e.end-DT),span=e.end-priorAt,prior=hand&&(designedHandoffAnchor()||standalone||sameSideDesignedMesh())&&span>DT*.99?frameAt(priorAt).rx[carrier]:null;
   if(prior){const vx=(p.x-prior.x)/span,vz=(p.z-prior.z)/span,mag=Math.hypot(vx,vz),scale=Math.min(1,speed/(mag||1));p.vx=vx*scale;p.vz=vz*scale;}
   else if(designed&&isQB&&(designedQBSneakPathActive(concept)||!scenarioInfo?.tracking&&scenarioInfo?.jointRunSweepShadow!==false&&!concept?.option&&['QB POWER','QB DRAW','QB SWEEP'].includes(concept?.name))){
    // Keep the observed designed QB momentum at possession continuation.
    const previous=qb(priorAt),vx=(p.x-previous.x)/span,vz=(p.z-previous.z)/span,mag=Math.hypot(vx,vz),scale=Math.min(1,speed/(mag||1));
    if(span>DT*.99&&Number.isFinite(mag)){p.vx=vx*scale;p.vz=vz*scale;}
   }
   else{p.vz=Math.max(p.vz,concept?.sneak?3:concept?.delay?1.4:2.4);p.vx*=.65;if(concept?.name==='COUNTER')p.vx-=concept.dir*1.3;}
  }else{p.vz=Math.max(p.vz,2.5);if(escapeDir)p.vx+=escapeDir*2.5;}const snapHinge=powerPullSlot()>=0&&protection.extra===0?powerHingePlan(sim[0].ru,sim[0].ol,[],protection.slide):null,assignments=snapHinge?.changed?snapHinge.ids:powerBaseAssignments(base.ru,base.ol,[],protection.slide);for(let j=0;j<assignments.length;j++){let b=assignments[j],d=base.ru[j];if(b>=0&&!(concept?.option&&j===concept.readEdge)&&!(concept&&(concept.name==='POWER'||concept.name==='COUNTER'||concept.scheme==='pull')&&b===(concept.dir>0?1:3))&&dist(base.ol[b],d)<(hand||designed?3.0:1.85)&&(!isQB||designed||base.ol[b].z<=d.z+.60))runLocks.set(b+5,{j:base.cv.length+j,until:(hand||designed)?cl(.85+noise(2081+j*23)*1.05+(isCampaign()&&camp?.roster?rosterBlock(camp,b)*.35:0),.40,2.4):.45+noise(2081+j*23)*.9});}}
 // Once the pass is secured, the noncarrier quarterback decelerates
 // from the actual incoming rollout motion instead of continuing a stale
 // scramble route. This recorded path never changes catch/run decisions.
 const rolloutFollow=!hand&&!isQB&&e.result==='COMPLETE'&&extended&&side!==0&&scenarioInfo?.playerRollout===true&&!scenarioInfo?.tracking?(()=>{
  const q=qb(catchAt),priorAt=Math.max(0,catchAt-DT),span=catchAt-priorAt,prior=qb(priorAt),vx=span>0?(q.x-prior.x)/span:0,vz=span>0?(q.z-prior.z)/span:0;return {state:{...q,vx,vz},target:P(q.x+vx*Math.abs(vx)/18,q.z),top:Math.max(PROFILES[selectedQB][6],Math.hypot(vx,vz))};
 })():null;
 // A special HB handoff without a recorded QB path must not freeze a
 // moving quarterback. Keep the observed last-step velocity, then brake
 // with the same 9 yd/s² limit used by existing bounded QB fake footwork.
 const specialFollow=hand&&concept&&!concept.qb&&!concept.sneak&&!scenarioInfo?.tracking&&((!concept.option&&['SPLIT ZONE','ISO','TRAP','WHAM','TOSS','PIN & PULL','SWEEP','LEAD OUTSIDE','DRAW'].includes(concept.name))||(concept.option&&e.optionDecision==='GIVE'&&['ZONE READ','POWER READ'].includes(concept.name)))&&!designedHandoffAnchor()&&!standaloneRPOAnchor()&&!sameSideDesignedMesh()?(()=>{
  const q=qb(catchAt),priorAt=Math.max(0,catchAt-DT),span=catchAt-priorAt,prior=qb(priorAt),vx=span>0?(q.x-prior.x)/span:0,vz=span>0?(q.z-prior.z)/span:0,v=Math.hypot(vx,vz);
  return Number.isFinite(v)&&v>0?{q,v,vx,vz}:null;
 })():null;
 for(let k=0;k<=Math.ceil(18/DT);k++){
  let frame=copyFrame(base);
  frame.rx=support.slice(0,5).map(d=>P(d.x,d.z));frame.ol=support.slice(5).map(d=>P(d.x,d.z));
  if(isQB||hand)frame.runner=P(p.x,p.z);if(!isQB)frame.rx[carrier]=P(p.x,p.z);
  // Preserve the same bounded quarterback path through the actual handoff.
  // A standalone RPO's QB carries out the fake as the back continues the run.
  if(hand&&(designedHandoffAnchor()||standaloneRPOAnchor()||sameSideDesignedMesh()))frame.qb=qb(catchAt+k*DT);
  else if(specialFollow){const {q,v,vx,vz}=specialFollow,t=Math.min(k*DT,v/9),d=t*(1-4.5*t/v);frame.qb=P(q.x+vx*d,q.z+vz*d);}
  if(rolloutFollow){const {state,target,top}=rolloutFollow;frame.qb=P(state.x,state.z);if(dist(state,target)<.13&&Math.hypot(state.vx,state.vz)<.65)rolloutFollow.settling=true;if(rolloutFollow.settling)settleReceiverStop(state,9);else move(state,target,top,9,0,27,-s[3]-10,goal()+8);}
  frame.cv=ds.slice(0,base.cv.length).map(d=>P(d.x,d.z));frame.ru=ds.slice(base.cv.length).map(d=>P(d.x,d.z));frames.push(frame);if(runContactFrames)runContactFrames.push([]);
  // For a confirmed pass at the goal line, start the ball at its contact
  // coordinate and blend to the carrier over the existing 120 ms tuck.
  // The runner's center alone cannot determine an immediate touchdown.
  const tuck=goalLineBall?cl(k*DT/.12,0,1):0,ballZ=goalLineBall?p.z+(e.catchPoint.z-catchZ)*(1-tuck*tuck*(3-2*tuck)):p.z;
  if(goalLineBall)settledBallZ=ballZ;
  if(ballZ>=goal()){reason='TOUCHDOWN';break}
  if(p.z<=-s[3]-9.95){reason='SAFETY';break}
  if(Math.abs(p.x)>=26.55){reason=p.z<-s[3]?'SAFETY':'OUT OF BOUNDS';break}
  let near=ds.slice().sort((a,b)=>dist(a,p)-dist(b,p))[0];
  if(runContext)runContext.time=k*DT;if(k>0&&tackleContact(p,ds,contact,DT,screened,runContext,tacklers,renderTrace?(kind,i)=>renderTrace.events.push({kind,frame:k,defender:i,x:p.x,z:p.z}):null)){reason=p.z<-s[3]?'SAFETY':'TACKLED';break}
  // Only nearby teammates can engage an approaching defender. One assignment per blocker and defender.
  let assignments=new Map(),covered=new Set(),pairs=[];
  const powerPull=powerPullSlot(),powerWaiting=powerPull>=0&&concept.dir*(support[powerPull+5].x-support[7].x)<.72;

  if(hand||isQB){for(let [i,lock] of runLocks){let d=ds[lock.j],b=support[i];if(k*DT>=lock.until||dist(b,d)>((hand||designed)&&k*DT<.35?3.2:2.35)){runLocks.delete(i);runSheds.add(lock.j);continue}assignments.set(i,lock.j);covered.add(lock.j)}}
  // Double teams reserve the second lineman before ordinary one-to-one assignments.
  for(let [i,help] of runHelpers){if(k*DT>=help.until||runLocks.get(help.primary)?.j!==help.j||dist(support[i],ds[help.j])>2.8){runHelpers.delete(i);continue;}assignments.set(i,help.j);}
  if(concept?.scheme==='double'||concept?.name==='INSIDE ZONE'||concept?.name==='MID ZONE'){for(let [i,lock] of runLocks){if(i<5||runDoubleHelp.has(lock.j)||k*DT>.85)continue;let helper=support.findIndex((b,j)=>j>=5&&j!==i&&!assignments.has(j)&&Math.abs(j-i)===1&&dist(b,ds[lock.j])<2.1);if(helper>=0){let duration=.35+noise(2801+lock.j*19)*.35;lock.until+=duration;runDoubleHelp.add(lock.j);runHelpers.set(helper,{j:lock.j,primary:i,until:k*DT+duration});assignments.set(helper,lock.j);}}}
  // A cleared puller works downhill to the actual playside fit, not
  // back toward a generic nearest backside defender. Prefer an observed
  // roster linebacker in reach; never displace another valid assignment.
  if(powerPull>=0&&!powerWaiting){
   const i=powerPull+5,g=support[i],dir=concept.dir;
   if(!assignments.has(i)){
    const eligible=ds.map((d,j)=>({d,j})).filter(({d,j})=>!covered.has(j)&&dir*d.x>=0&&d.z>=g.z-.35&&dist(g,d)<7&&Math.abs(d.x-dir*concept.gap)<=5.3).map(({d,j})=>({d,j,lb:j<base.cv.length&&scenarioInfo?.defensiveTraits?.cv?.[j]?.position==='LB',score:dist(g,d)+Math.abs(d.x-dir*concept.gap)}));
    eligible.sort((a,b)=>Number(b.lb)-Number(a.lb)||a.score-b.score||a.j-b.j);
    const lead=eligible[0];if(lead){assignments.set(i,lead.j);covered.add(lead.j);}
   }
  }
  for(let i=0;i<support.length;i++)if(i!==carrier&&!(powerPull>=0?i===powerPull+5:concept&&(concept.name==='POWER'||concept.name==='COUNTER'||concept.scheme==='pull')&&i===(concept.dir>0?6:8)&&k*DT<.68&&Math.abs(support[i].x-base.ol[i-5].x)<1.6)&&dist(support[i],p)<(hand||isQB?14:7)&&(hand||isQB||i<5||p.z<=3))for(let j=0;j<ds.length;j++)if(!(concept?.option&&j===base.cv.length+concept.readEdge&&k*DT<.45)&&dist(ds[j],p)<(hand||isQB?13:8)){
   let d=dist(support[i],ds[j]);if(d<(hand||isQB?7:3.0)&&support[i].z>=p.z-4){let schemeBias=concept&&i>=5?Math.max(0,(ds[j].x-support[i].x)*concept.dir)*(concept.stretch?.38:.22):0;if(concept?.stretch&&i>=5&&Math.sign(support[i].x)===concept.dir)schemeBias+=Math.max(0,concept.dir*(ds[j].x-support[i].x))*.25;if(concept?.scheme==='split'&&i===2)schemeBias+=Math.max(0,-concept.dir*ds[j].x)*.35;if(concept?.scheme==='lead'&&i===2)schemeBias+=Math.max(0,concept.dir*ds[j].x)*.25;pairs.push({i,j,d:d-(hand&&i>=5&&j>=base.cv.length?1.2:0)-schemeBias});}
  }
  pairs.sort((a,b)=>a.d-b.d);for(let a of pairs)if(!assignments.has(a.i)&&!covered.has(a.j)){assignments.set(a.i,a.j);covered.add(a.j)}

   // A reserved run-block assignment can recontact, but it cannot constrain a detached defender.
   // Use the same current physical radius as real block frames and screening.
   const currentContact=!!(contactIntegration||(hand||designed)&&concept&&!concept.option&&!scenarioInfo?.tracking&&scenarioInfo?.jointRunSweepShadow!==false);
   let engaged=new Set();for(let [i,j] of assignments){let b=support[i],d=ds[j],gap=dist(b,d);if((hand||isQB)&&(i>=5||((hand||designed)&&i===2)||isQB&&p.z>=0&&b.z>=p.z-1)&&!runSheds.has(j)&&!runLocks.has(i)&&!runHelpers.has(i)&&gap<1.7&&b.z<=d.z+.35&&dist(d,p)>1.35)runLocks.set(i,{j,until:k*DT+(i>=5?.65:.35)+noise(2010+j*17)*(i>=5?1.65:.95)});if(contactIntegration&&runLocks.get(i)?.j===j&&gap>=1.7&&dist(d,p)>1.05){contactIntegration.detachedLocks=(contactIntegration.detachedLocks||0)+1;contactIntegration.maxDetachedGap=Math.max(contactIntegration.maxDetachedGap||0,gap);}if(((hand||isQB)&&runLocks.get(i)?.j===j&&(!currentContact||gap<1.7)||gap<1.1)&&dist(d,p)>1.05)engaged.add(j)}
  screened=new Set([...engaged].filter(j=>[...assignments].some(([i,d])=>d===j&&dist(support[i],ds[j])<1.7&&dist(support[i],p)<dist(ds[j],p)&&lane(support[i],p,ds[j])<.85)));
  if(renderTrace||runContactFrames){const pairs=[...assignments].filter(([i,j])=>engaged.has(j)&&dist(support[i],ds[j])<1.7);if(renderTrace)renderTrace.blocks[k]=pairs;if(runContactFrames)runContactFrames[k]=pairs;}
  // Sample each individual block in the actual run, not from the final gain.
  if((hand||designed)&&p.z<=3&&k*DT<=2.5)for(const [i,j] of assignments){
   if(i===carrier||i<5&&i!==2||!support[i]||!ds[j])continue;
   const b=support[i],d=ds[j],gap=dist(b,d);
   // Use the same actual modeled engaged-contact receipt as run animation;
   // an assigned nearby or detached defender is not a physical block sample.
   if(gap>=1.7||!engaged.has(j)||dist(d,p)>9)continue;
   const key=i+':'+j,r=runBlockSamples.get(key)||{blocker:i,defender:j,contact:0,control:0,pullDistance:0,help:0};
   r.contact+=DT;const leverage=dist(b,p)<dist(d,p)&&lane(b,p,d)<1.25;
   if(engaged.has(j)&&leverage)r.control+=DT;
   if(runHelpers.has(i))r.help+=DT;
   if(i>=5)r.pullDistance=Math.max(r.pullDistance,concept?Math.max(0,(b.x-base.ol[i-5].x)*concept.dir):0);
   runBlockSamples.set(key,r);
  }
  let choices=[-1,-.6,-.25,0,.25,.6,1].map(dx=>{if(!runContext){let x=p.x+dx*6,z=p.z+6,clear=Math.min(...ds.map((d,i)=>Math.hypot(x-(d.x+d.vx*.32),z-(d.z+d.vz*.32))+(engaged.has(i)?1.5:0)));return {x,z,v:Math.min(clear,8)-Math.abs(dx)*.9-(Math.abs(x)>26.5?2:0)-(p.vx*dx<0?.35:0)+positionalActionBias(RECEIVERS[carrier][6],'yac'+(dist(near,p)<3.5?'-congested':'-open'),p.x,x)}}let x=cl(p.x+dx*6,-25.4,25.4),z=p.z+(isQB?9:7),clear=Infinity;for(let u of [.3,.6,1]){let a=P(mix(p.x,x,u),mix(p.z,z,u));for(let [i,d] of ds.entries()){if(runContext&&(runContext.cooldown[i]||0)>k*DT)continue;clear=Math.min(clear,dist(a,P(d.x+d.vx*u*.42,d.z+d.vz*u*.42))+(engaged.has(i)?2.0:0));}}return {x,z,v:Math.min(clear,10)-Math.abs(dx)*(isQB?.95:.75)-(Math.abs(x)>25?1.0:0)-(p.vx*dx<-.5?.85:0)+(hand&&p.z>=0?positionalActionBias(RECEIVERS[carrier][6],'run'+(dist(near,p)<3.5?'-congested':'-open'),p.x,x):0)}});
  let target=choices.sort((a,b)=>b.v-a.v)[0];if((hand||designed)&&p.z<0){let gaps=[...new Set([-7.5,-5.3,-2.65,0,2.65,5.3,7.5,...(concept?[concept.dir*concept.gap,-concept.dir*1.8]:[])])].map(x=>{let clear=Infinity;for(let u of [.25,.5,.75,1]){let at=P(mix(p.x,x,u),mix(p.z,2.2,u));for(let [i,d] of ds.entries())clear=Math.min(clear,dist(at,P(d.x+d.vx*u*.20,d.z+d.vz*u*.20))+(screened.has(i)?2.25:engaged.has(i)?.75:0));}return {x,z:2.2,score:clear-Math.abs(x-p.x)*.22+(hand?positionalActionBias(RECEIVERS[carrier][6],'gap'+(dist(near,p)<3.5?'-congested':'-open'),p.x,x):0)};}).sort((a,b)=>b.score-a.score);if(concept){let desired=concept.dir*concept.gap,elapsed=k*DT;if(concept.name==='COUNTER'&&elapsed<.12&&!designedHandoffAnchor())desired=-concept.dir*1.1;let reads=gaps.map(g=>({...g,score:g.score-Math.abs(g.x-desired)*(elapsed<Math.min(.36,concept.read)?cl(1.85/(concept.width||2.5),.45,1.30):.16)})).sort((a,b)=>b.score-a.score);target=reads[0];if(concept.stretch&&elapsed<.20){const edgeX=concept.dir*(concept.edge||8.6),edgeRead=reads.reduce((best,g)=>Math.abs(g.x-edgeX)<Math.abs(best.x-edgeX)?g:best,reads[0]);if(edgeRead.score>=reads[0].score-1.15)target=P(edgeX,Math.min(2.2,p.z+3.6));}if(concept.delay&&elapsed<concept.delay)target=P(p.x,Math.min(0,p.z+.5));}else target=gaps[0]}if(isQB&&!designed&&p.z<0){
   let paths=[-1,-.65,-.3,0,.3,.65,1].map(dx=>{
    let x=cl(p.x+dx*5,-25,25),z=p.z+(Math.abs(dx)>.6?3.5:5.8),clear=Infinity;
    for(let u of [.25,.5,.75,1]){let at=P(mix(p.x,x,u),mix(p.z,z,u));for(let [i,d] of ds.entries())clear=Math.min(clear,dist(at,P(d.x+d.vx*u*.32,d.z+d.vz*u*.32))+(engaged.has(i)?1.8:0));}
    return {x,z,v:clear*1.8+(.47*(z-p.z))-.25*Math.abs(dx)+(k*DT<.85&&Math.sign(dx)===escapeDir?.7:0)-(p.vx*dx<-.3?.8:0)};
   });target=paths.sort((a,b)=>b.v-a.v)[0];
  }if(Math.abs(p.x)>24.7&&dist(near,p)<2.4)target=P(Math.sign(p.x)*29,p.z+5);
  // Preserve scripted mesh, sneak, initial stretch and delay; choose only at a decision boundary.
  const adaptiveRun=!!(scenarioInfo?.hybridRunReads&&!scenarioInfo.tracking&&hand&&concept&&!concept.sneak);
  const runVision=cl(Number.isFinite(RECEIVERS[carrier]?.[7])?RECEIVERS[carrier][7]:75,55,99);
  const powerGuard=powerPull>=0?(concept.dir>0?3:1):-1,powerGuardLock=powerGuard>=0?runLocks.get(powerGuard+5):null,
   powerDownRead=powerGuardLock&&powerGuardLock.j>=base.cv.length&&concept.dir*(sim[0].ol[powerGuard].x-sim[0].ru[powerGuardLock.j-base.cv.length].x)>.36;

  if(adaptiveRun&&p.z<0&&k*DT>=Math.max(concept.delay||0,concept.stretch?.20:concept.name==='COUNTER'?.12:0)&&!(Math.abs(p.x)>24.7&&dist(near,p)<2.4)){
   target=adaptiveRunGap(p,frames,k,concept,runVision,runTarget,RECEIVERS[carrier][6],!!powerDownRead);
  }
  if(concept?.sneak)target=P(concept.dir*.55,p.z+2);if(!runTarget||k*DT>=nextCut||dist(p,runTarget)<1.3||concept?.delay&&k*DT>=concept.delay&&(k-1)*DT<concept.delay){if(!isQB){const kind=hand?(p.z<0?'gap':'run'):'yac',context=kind+(dist(near,p)<3.5?'-congested':'-open');if(learnedCuts.length&&!Number.isInteger(learnedCuts.at(-1).end))learnedCuts.at(-1).end=k;if(kind!=='run'&&!learnedCuts.some(r=>r.context===context)&&!(hand&&concept?.delay&&k*DT<concept.delay)&&!(hand&&concept?.sneak)&&!(hand&&concept?.stretch&&k*DT<.20)&&!(Math.abs(p.x)>24.7&&dist(near,p)<2.4)){const delta=Math.abs(target.x)-Math.abs(p.x);learnedCuts.push({context,action:delta>.8?'outside':delta<-.8?'inside':'hold',start:k});}}if(renderTrace&&runTarget&&Math.abs(runTarget.x-target.x)>=2)renderTrace.events.push({kind:'cut',frame:k,x:p.x,z:p.z,targetX:target.x,targetZ:target.z});runTarget=target;nextCut=k*DT+(adaptiveRun&&p.z<0?cl(.30-(runVision-55)*.0025,.19,.30):hand&&p.z<0?.18:hand||isQB?.31:.22)+noise(2400+Math.floor(k/5)*19)*.12;}const fullRun=!!((hand||designed)&&concept&&!concept.option&&!scenarioInfo?.tracking&&scenarioInfo?.jointRunSweepShadow!==false),jointPrior=(fullRun||scenarioInfo?.jointRunSweepShadow!==false&&hand&&!scenarioInfo?.tracking&&(concept&&!concept.option||standaloneRPOAnchor()))?{off:support.map(d=>P(d.x,d.z)),def:ds.map(d=>P(d.x,d.z)),qb:fullRun?P(isQB?p.x:(frame.qb||qb(catchAt)).x,isQB?p.z:(frame.qb||qb(catchAt)).z):null}:null;
  move(p,runTarget,speed,acc,Math.min(6,speed*.7),27,-s[3]-10,goal()+8);
  ds.forEach((d,i)=>{let lead=cl(dist(d,p)/Math.max(8,speed)*(difficulty>1.05?1.02:.72),.06,1.05),deep=i<base.cv.length&&deepRole(s[5],i,base.cv.length),wide=i<base.cv.length&&Math.abs(base.cv[i].x)>14,max=i<base.cv.length?(difficulty>1.05?10.5:10.0):8.0;if(runContext){max=i<base.cv.length?(deep||wide?10.4:9.75):8.0;max*=.92+noise(3261+i*29)*.16;}if(runContext&&(runContext.cooldown[i]||0)>k*DT){move(d,P(d.x+d.vx*.12,d.z+d.vz*.12),max*.35,8,0,26.65,-s[3]-10,goal()+8);return;}
   let lock=(hand||isQB)?[...runLocks].find(([b,l])=>l.j===i):null;if(lock&&engaged.has(i)){let b=support[lock[0]],side=Math.sign(d.x-b.x)||Math.sign(d.x-p.x)||1;move(d,P(b.x+side*.85,b.z+.9),max*((hand||designed)?.32:.46),10,0,26.65,-s[3]-10,goal()+8)}else {let ahead=d.z>p.z+2&&i<base.cv.length,aim=P(p.x+p.vx*lead,p.z+p.vz*lead);if(runContext&&k>6&&d.z<p.z-1){let j=Math.max(0,k-6),seen=frames[j].runner;aim.x=mix(aim.x,seen.x+p.vx*lead,.22);aim.z=mix(aim.z,seen.z+p.vz*lead,.22);}if(runContext&&isQB&&!designed){let read=.18+noise(3273+i*37)*.34+(deep?1.12:.72)+(man()?.55:0),backTurn=man()&&i<5&&d.vz>2&&d.z>p.z+4;let unaware=i<base.cv.length&&(k*DT<read||backTurn&&p.z<1&&k*DT<read+.55);if(unaware){let original=frameAt(Math.min(12,catchAt+k*DT)).cv[i];move(d,original,max*.90,15,1,26.65,-s[3]-10,goal()+8);return;}}if(hand||designed){let read=i<base.cv.length?.18+noise(2451+i*43)*.24+(deep?.18:wide?.08:0):.06+noise(2451+i*43)*.15;if(k*DT<read){let original=i<base.cv.length?base.cv[i]:base.ru[i-base.cv.length];aim=P(original.x+cl(d.vx*.10,-1,1),Math.max(original.z-.6,d.z-.5));move(d,aim,max*.65,14,0,26.65,-s[3]-10,goal()+8);return;}}if(ahead&&difficulty>=.95&&!(difficulty>1.05&&(hand||designed))){aim.z=Math.max(aim.z,p.z+Math.min(3,(d.z-p.z)*.5));aim.x=cl(aim.x,-25.8,25.8);}if(runContext&&i<base.cv.length&&!deep&&Math.abs(d.x-p.x)>6&&d.z>p.z&&!(difficulty>1.05&&(hand||designed)&&p.z>=0)){aim.x+=Math.sign(d.x-p.x)*Math.min(1.8,Math.abs(d.x-p.x)*.18);}if(concept&&i<base.cv.length&&!deep&&k*DT<.65&&p.z<1&&d.z>0){
    let fit;
    if(hand&&!concept.option&&!scenarioInfo?.tracking){
     // Run support reads the actual ballcarrier after its existing
     // recognition delay. Counter action and cutbacks are not known in advance.
     const lag=.18+noise(2451+i*43)*.24+(deep?.18:wide?.08:0),idx=Math.max(0,k-Math.ceil(lag/DT)),olderIdx=Math.max(0,idx-Math.ceil(.12/DT)),seen=frames[idx].runner,older=frames[olderIdx].runner,span=Math.max(DT,(idx-olderIdx)*DT);
     const dx=cl((seen.x-older.x)/span,-10,10),h=cl(lag+dist(d,seen)/Math.max(8,max),.18,.80);
     fit=cl(seen.x+dx*h,-25.8,25.8);
    }else fit=concept.dir*(concept.stretch?7.0:concept.gap);
    const leverage=cl((d.x-fit)*.28,-3,3);aim.x=mix(aim.x,fit+leverage,.45);aim.z=Math.max(aim.z,1.0);
   }if(adaptiveRun&&i<base.cv.length&&!deep&&!engaged.has(i)&&scenarioInfo.defensiveTraits?.cv?.[i]?.position==='LB'){
    const raw=scenarioInfo.defensiveTraits.cv[i].runRecognition??scenarioInfo.defensiveTraits.cv[i].rating,rating=cl(Number.isFinite(raw)?raw:75,55,99),lag=cl(.34-(rating-55)*.0045,.14,.34),idx=Math.max(0,k-Math.ceil(lag/DT)),prevIdx=Math.max(0,idx-Math.ceil(.12/DT)),seen=frames[idx].runner,older=frames[prevIdx].runner,span=Math.max(DT,(idx-prevIdx)*DT);
    const dx=cl((seen.x-older.x)/span,-10,10),dz=cl((seen.z-older.z)/span,-10,10),h=cl(lag+dist(d,seen)/Math.max(8,max),.18,.80),fit=cl(seen.x+dx*h,-25.8,25.8);
    aim=P(fit,cl(seen.z+dz*h+.65,-s[3]-9.8,goal()+5));
   }move(d,aim,engaged.has(i)?max*(hand||isQB?(difficulty>1.05&&(hand||designed)&&p.z>=2?.82:.60):.84):max,runContext?(i>=base.cv.length?17:deep||wide?20:18):20,2,26.65,-s[3]-10,goal()+8)}});
  const yacCenter=yacLanes?cl(p.x,-25-yacLanes.min,25-yacLanes.max):0;
  support.forEach((d,i)=>{if(i===carrier){Object.assign(d,p);return}if(isQB&&!designed&&i<5&&k*DT<.55&&p.z<0){let route=frameAt(Math.min(12,catchAt+k*DT)).rx[i];move(d,route,RECEIVERS[i][5],15,2,26.65,-s[3]-10,goal()+8);return;}let j=assignments.get(i),target=j==null?P(yacLanes?yacCenter+yacLanes.slots[i]:cl(p.x+(i%2?5:-5),-25,25),Math.min(goal(),p.z+4)):P(ds[j].x,ds[j].z-(hand&&i>=5?1.0:.45));if(runHelpers.has(i)){let help=runHelpers.get(i),defender=ds[help.j],side=i<help.primary?-1:1;target=P(defender.x+side*.95,defender.z-.65);}else if((hand||isQB)&&runLocks.has(i)){let d=ds[j],dx=p.x-d.x,dz=p.z-d.z,len=Math.hypot(dx,dz)||1;target=P(d.x+dx/len*.85,d.z+dz/len*.85)}else if(concept&&i>=5&&j==null&&p.z<2){let pull=(concept.name==='POWER'||concept.name==='COUNTER'||concept.scheme==='pull')&&i===(concept.dir>0?6:8);target=pull?P(concept.dir*concept.gap,powerWaiting?(powerPullLaneClear(d,P(concept.dir*concept.gap,2.2),support.slice(5),i-5)?2.2:Math.min(d.z,support[7].z-.72)):powerPull>=0?Math.max(2.2,p.z+2.5):p.z+2.5):P(cl(d.x+concept.dir*(concept.stretch?2.0:concept.scheme==='zone'?1.3:.8),-25,25),Math.max(d.z,p.z+2.0));}move(d,target,i<5?RECEIVERS[i][5]*.86:5.5,13,1.5,26.65,-s[3]-10,goal()+8)});
  if(jointPrior){
   // The runner's proposed physical movement participates in the same
   // continuous constraint system; no actor teleports or synthetic block.
   const off=support.map((d,i)=>i===carrier?p:d);
   if(fullRun){
     // Actual existing 0.72 body contact sweep, not extra success odds.
     // The previously authored QB fake remains kinematic.
     if(isQB)runFullBodyContactAdvance(off.concat(ds,[p]),jointPrior.off.concat(jointPrior.def,[jointPrior.qb]),off.length,off.length+ds.length,off.length+ds.length,runContext,contactIntegration);
     else{
       const t=(k+1)*DT;let after=qb(catchAt);
       if(designedHandoffAnchor()||standaloneRPOAnchor()||sameSideDesignedMesh())after=qb(catchAt+t);
       else if(specialFollow){const {q,v,vx,vz}=specialFollow,u=Math.min(t,v/9),d=u*(1-4.5*u/v);after=P(q.x+vx*d,q.z+vz*d);}
       const before=jointPrior.qb,virtual={...after,vx:(after.x-before.x)/DT,vz:(after.z-before.z)/DT};
       runFullBodyContactAdvance(off.concat(ds,[virtual]),jointPrior.off.concat(jointPrior.def,[before]),off.length,carrier,off.length+ds.length,runContext,contactIntegration);
     }
   }else if(recoveredWham){
    const before=qb(catchAt+k*DT),after=qb(catchAt+(k+1)*DT),virtual={...after,vx:(after.x-before.x)/DT,vz:(after.z-before.z)/DT};
    runLineAdvance(off.concat(ds,[virtual]),jointPrior.off.concat(jointPrior.def,[before]),new Set([off.length+ds.length]));
   }else if(contactIntegration){runCarrierLineAdvanceImpulse(off,ds,jointPrior.off,jointPrior.def,carrier,runContext,contactIntegration);}
   else{runLineAdvance(off,jointPrior.off);runLineAdvance(ds,jointPrior.def);}
   if(carrier>=0)Object.assign(support[carrier],p);
  }
  if(spacingActors){
   separateTeammates(spacingActors);separateTeammates(ds);Object.assign(support[carrier],p);
  }
 }
 const last=isQB||hand?frames.at(-1).runner:frames.at(-1).rx[carrier];if(last.z<-s[3]&&reason==='FORWARD PROGRESS')reason='SAFETY';e.catchAt=catchAt;e.catchGain=Math.round(catchZ);e.gain=cl(Math.round(goalLineBall?settledBallZ:last.z),-s[3],goal());
 if(goalLineBall)e.catchGain=e.catchPoint.z>=goal()?goal():Math.min(goal()-1,Math.round(e.catchPoint.z));
 if(reason==='TOUCHDOWN'){
  e.gain=goal();
  // A reception secured in the end zone is already a scoring play. Keep its
  // actual catch position for film, but credit receiving yards only to the
  // goal line and zero yards AFTER the catch. Negative YAC on real retreats
  // in the field of play remains possible.
  if(!isQB&&!hand&&(goalLineBall?e.catchPoint.z>=goal():catchZ>=goal()))e.catchGain=e.gain;
 }else e.gain=Math.min(goal()-1,e.gain);
 if(!isQB&&!hand)e.yac=e.gain-e.catchGain;else e.score=runPlayGrade(e.gain,hand,reason);
 e.deadReason=reason;if(hand||designed)e.runConcept=concept?concept.name+' '+(concept.dir<0?'LEFT':'RIGHT')+(e.optionDecision?' · '+e.optionDecision:''):'RPO HANDOFF';if(e.optionDecision&&concept?.readAdvice)e.optionAdvice=concept.readAdvice;e.brokenTackles=runContext?.broken||0;if(concept)e.doubleTeams=runDoubleHelp.size;
 if(hand||designed)e.runBlockSamples=[...runBlockSamples.values()].filter(r=>r.contact>=.25);
 if(contactIntegration)e.contactIntegration=contactIntegration;if(runContactFrames)e.runContactFrames=runContactFrames;e.runFrames=frames;e.tacklers=tacklers;e.learnedCuts=learnedCuts.map(r=>({...r,end:Math.min(r.end??frames.length-1,frames.length-1)}));e.end=catchAt+(frames.length-1)*DT;return e;
}
function runInterception(e,projectionFrame=null){
 let at=e.end,base=copyFrame(projectionFrame||flightSample(e,at)),all=base.cv.concat(base.ru),idx=e.pickDef??all.map((p,i)=>({i,d:dist(p,e.pickPoint||e.target)})).sort((a,b)=>a.d-b.d)[0].i,
 p={...all[idx],vx:0,vz:0},origin=P(p.x,p.z),off=base.rx.concat(base.ol,[qb(at)]).map(a=>({...a,vx:0,vz:0})),frames=projectionFrame?null:[],reason='FORWARD PROGRESS',last=0,lastX=p.x,lastZ=p.z;
 if(frames)delete e.returnTackler;
 // A turnover changes the players' direction of pursuit. Only the
 // recorded noncarrier defenders move here; the return model and
 // offensive pursuit do not consume these visual support positions.
 const renderedReturn=typeof job==='undefined'||job?.kind!=='agent-snap'||job?.learningTrace===true;
 const returnSupport=renderedReturn&&frames&&scenarioInfo?.intSupportShadow!==false&&!scenarioInfo?.tracking&&e.result==='INTERCEPTION'?(()=>{
  const prevAt=Math.max(e.release??0,at-DT),span=at-prevAt,prev=flightSample(e,prevAt),old=prev.cv.concat(prev.ru);
  const order=all.map((d,i)=>({x:d.x,i})).sort((a,b)=>a.x-b.x||a.i-b.i),rank=order.findIndex(d=>d.i===idx);
  return all.map((d,i)=>{if(i===idx)return null;const top=i<base.cv.length?10.5:8.0,prior=old[i],vx=span>DT*.5?(d.x-prior.x)/span:0,vz=span>DT*.5?(d.z-prior.z)/span:0,scale=Math.min(1,top/(Math.hypot(vx,vz)||1));return {...d,vx:vx*scale,vz:vz*scale,top,lane:(order.findIndex(a=>a.i===i)-rank)*2.65,depth:d.z<origin.z?-2.65:2.65};});
 })():null;
 const friends=returnSupport?.filter(Boolean)??null;
 // Rule 11-2-1(d): a legally secured loose ball across the scoring
 // plane is already a touchdown. Our actual direct-pick receipt
 // supplies that modeled ball point; a center short of the line is
 // not a reason to continue the return. Do not change own-end-zone
 // touchback/momentum decisions (which require grounded possession).
 const point=e.pickPoint,contact=e.passContact;
 const provenPoint=projectionFrame||contact?.kind==='pick'&&contact.defender===idx&&contact.point&&point&&dist(contact.point,point)<1e-8;
 const pickSixAtCatch=e.result==='INTERCEPTION'&&Number.isInteger(e.pickDef)&&e.pickDef===idx&&provenPoint&&
  !(typeof scenarioInfo!=='undefined'&&scenarioInfo?.tracking)&&Number.isFinite(point?.x)&&Number.isFinite(point?.z)&&
  Math.abs(point.x)<=25&&Math.abs(origin.x)<=25&&point.z<=-s[3]&&point.z>=-s[3]-9.8&&origin.z>-s[3]&&dist(point,origin)<=1.05+1e-9;
 if(pickSixAtCatch)e.pickSixAtCatch=true;else delete e.pickSixAtCatch;
 // Interception in the defending end zone is a touchback in this arcade rule set.
 for(let k=0;k<=Math.ceil(12/DT);k++){
  last=k;lastX=p.x;lastZ=p.z;if(frames){let f=copyFrame(base);if(returnSupport){f.cv=base.cv.map((d,i)=>returnSupport[i]?P(returnSupport[i].x,returnSupport[i].z):d);f.ru=base.ru.map((d,i)=>returnSupport[base.cv.length+i]?P(returnSupport[base.cv.length+i].x,returnSupport[base.cv.length+i].z):d);}f.runner=P(p.x,p.z);if(idx<base.cv.length)f.cv[idx]=P(p.x,p.z);else f.ru[idx-base.cv.length]=P(p.x,p.z);f.rx=off.slice(0,5).map(a=>P(a.x,a.z));f.ol=off.slice(5,10).map(a=>P(a.x,a.z));f.qb=P(off[10].x,off[10].z);frames.push(f);}
  if(k===0&&p.z>=goal()){reason='TOUCHBACK';break}
  if(p.z<=-s[3]||k===0&&pickSixAtCatch){reason='PICK SIX';e.returnTD=true;break}
  if(Math.abs(p.x)>=26.55){reason='OUT OF BOUNDS';break}
  let nearest=off.slice().sort((a,b)=>dist(a,p)-dist(b,p))[0];if(k*DT>=.18&&dist(nearest,p)<.95){reason='TACKLED';if(frames)e.returnTackler=off.indexOf(nearest);break}
  let lanes=[-1,-.5,0,.5,1].map(dx=>{let x=p.x+dx*6,z=p.z-6,clear=Math.min(...off.map(a=>Math.hypot(x-a.x,z-a.z)));return {x,z,score:Math.min(8,clear)-Math.abs(dx)*.6-(Math.abs(x)>26.5?3:0)}}).sort((a,b)=>b.score-a.score);
  const priorCarrier=friends?P(p.x,p.z):null,priorOff=friends?off.map(d=>P(d.x,d.z)):null;
  move(p,lanes[0],8.8,13,3,27,-s[3],goal()+8);
  // Pursuers may be in their own end zone; only the ballcarrier stops at the goal line.
  off.forEach((a,i)=>{move(a,P(p.x+p.vx*.28,p.z+p.vz*.28),i>=5&&i<10?5.6:9.3,15,2,27,-s[3]-10,goal()+8)})
  if(scenarioInfo?.lineSpacingShadow!==false&&lineSpacingShadow())separateTeammates(off);
  if(friends){
   const offSpeeds=off.map(o=>Math.hypot(o.vx,o.vz));
   for(const d of friends){
    // If an actual opponent body was already in contact at the start of
    // this step, remove only incoming normal velocity before locomotion.
    // The bounded position correction still runs once, after movement.
    for(let j=0;j<off.length;j++){
     const old=priorOff[j],o=off[j],dx=d.x-old.x,dz=d.z-old.z;
     if(dx*dx+dz*dz>=.72*.72)continue;
     const span=Math.hypot(dx,dz),ux=span>.0001?dx/span:1,uz=span>.0001?dz/span:0,vx=(o.x-old.x)/DT,vz=(o.z-old.z)/DT,closing=(d.vx-vx)*ux+(d.vz-vz)*uz;
     if(closing<0){d.vx-=ux*closing;d.vz-=uz*closing;}
    }
    const aim=P(cl(p.x+d.lane,-25.8,25.8),cl(Math.min(d.z,p.z+d.depth),-s[3]-10,goal()+8));
    // Assess the player's own reachable next velocity against observed
    // opponent positions/motion, rather than sending him through a pursuer.
    const ahead=.18,near=[];
    for(let i=0;i<off.length;i++){const o=off[i],dx=d.x-o.x,dz=d.z-o.z,r=.72+ahead*(d.top+offSpeeds[i]);if(dx*dx+dz*dz<=r*r)near.push(o);}
    if(!near.length){move(d,aim,d.top,20,2,26.65,-s[3]-10,goal()+8);continue;}
    const clearance=v=>{let min=Infinity;for(const o of near){
     const dx=v.x-o.x,dz=v.z-o.z,vx=v.vx-o.vx,vz=v.vz-o.vz,h=cl(-(dx*vx+dz*vz)/(vx*vx+vz*vz||1),0,ahead);
     min=Math.min(min,Math.hypot(dx+vx*h,dz+vz*h));
    }return min;};
    const step=target=>{const v={...d};move(v,target,d.top,20,2,26.65,-s[3]-10,goal()+8);return v;};
    let best=step(aim),safe=clearance(best);
    if(safe<.72)for(const target of [P(aim.x-2.65,aim.z),P(aim.x+2.65,aim.z),P(d.x-2.65,d.z),P(d.x+2.65,d.z),P(d.x,d.z+2.65),P(d.x,d.z)]){
     const next=step(target),gap=clearance(next);if(gap>safe){best=next;safe=gap;}
    }
    Object.assign(d,best);
   }
   separateTeammates(friends);separateFromQB(friends,priorCarrier,p);
   for(let j=0;j<off.length;j++)separateFromQB(friends,priorOff[j],off[j]);
  }
 }
 e.catchAt=at;if(frames)e.runFrames=frames;e.returnEnd=frames?frames.at(-1).runner:P(lastX,lastZ);e.returnYards=Math.max(0,Math.round(origin.z-e.returnEnd.z));e.deadReason=reason;e.end=at+last*DT;return e
}
function flightSample(e,at){
 if(!e.airFrames||at<=e.release)return frameAt(at);
 let n=cl((at-e.release)/DT,0,e.airFrames.length-1),j=Math.floor(n);
 return interpolateFrame(e.airFrames[j],e.airFrames[Math.min(j+1,e.airFrames.length-1)],n-j)
}
function interpolateFrame(a,b,u){return Object.fromEntries(['rx','cv','ru','ol'].map(k=>[k,a[k].map((p,i)=>P(mix(p.x,b[k][i].x,u),mix(p.z,b[k][i].z,u)))]))}
 // Review-only inputs are provided by an independent worker transaction.
 const CONTACT=.85,GRADE_TOLERANCE=.03,TRAJECTORY_TOLERANCE=.08,EYES_TOLERANCE=.10;
 const snapEPTable=input.reviewEP?new Map(input.reviewEP):null,gameBoard=input.reviewClock||null,clockPolicy=input.reviewClockPolicy||'normal';
function benchmarkPasses(pocket,evaluator,pressureAt,count=5){
 const types=['bullet','touch','lob'],step=.15,first=.35,shortlist=new Map();let tested=0;
 for(let k=0,at=first;at<pocket-.04;k++,at=first+k*step){
  if(pressureAt(at)<=CONTACT)break;
  for(let i=0;i<count;i++)if(availableReceiver(i,at))for(let type of types){
   let e=evaluator(i,type,at);if(!Number.isFinite(e.decisionEPA))continue;tested++;
   let key=i+':'+type,prior=shortlist.get(key);if(!prior||footballReadOrder(e,prior)<0)shortlist.set(key,e);
  }
 }
 if(!shortlist.size)return null;
 let refined=[...shortlist.values()].map(refineRead).sort(footballReadOrder),best=refined[0],atBest=readOptions(best.release);
 best=atBest[0]||best;
 let perReceiver=refined.filter((e,i,all)=>all.findIndex(x=>x.i===e.i)===i);
 let freeze=e=>Object.freeze({i:e.i,type:e.type,release:e.release,score:e.score,prob:e.prob,risk:e.risk,sep:e.sep,space:e.space,pressure:e.pressure,expectedGain:e.expectedGain,decisionEPA:e.decisionEPA,decisionValue:e.decisionValue,tdProbability:e.tdProbability,conversionProbability:e.conversionProbability,forecastCatchYards:e.forecastCatchYards,forecastYAC:e.forecastYAC,forecastWhistle:e.forecastWhistle,forecastClock:e.forecastClock,refined:true,target:Object.freeze({...e.target}),from:Object.freeze({...e.from})});
 // Retain the best already-evaluated sampled window for each receiver
 // and exact trajectory. No new forecasts, chance rolls, or grade changes.
 let perType=[...refined,...atBest].sort(footballReadOrder).filter((e,i,all)=>all.findIndex(x=>x.i===e.i&&x.type===e.type)===i);
 return Object.freeze({best:freeze(best),tested,refined:refined.length+atBest.length,step,byReceiver:Object.freeze(perReceiver.map(freeze)),byType:Object.freeze(perType.map(freeze))});
}
function availableReceiver(i,at){return !isBlocker(i)&&!(passStyle==='chip'&&i===4&&at<CHIP_TIME)&&!(passStyle==='screen'&&i===4&&at<.55)&&!(passStyle==='rpo'&&i===4&&at<.85)}
function pocketSpace(at){let q=qb(at),min=Infinity;for(let i=0;i<sim[0].ru.length;i++)min=Math.min(min,dist(samplePosition('ru',i,at),q));return min}
function leadThrow(from,type,at,routeAt,arm,maxZ,weather='clear'){
 const multiplier=weather==='rain'?({bullet:.91,touch:.95,lob:.98}[type]):weather==='headwind'?({bullet:.97,touch:.92,lob:.86}[type]):1;
 const speed=({bullet:33,touch:26,lob:23}[type])*arm*multiplier,minT={bullet:.22,touch:.65,lob:1.08}[type],limit={bullet:2.05,touch:2.65,lob:2.95}[type],leadSeconds={bullet:.035,touch:.075,lob:.105}[type],gravity=10.72;
 const desired=t=>{let p=routeAt(at+t+leadSeconds);return P(cl(p.x,-26.4,26.4),cl(p.z,-15,maxZ))};
 let lo=minT,hi=minT,found=false;
 for(let t=minT;t<=limit+.00001;t+=.035){hi=Math.min(t,limit);if(dist(from,desired(hi))<=speed*hi){found=true;break}lo=hi}
 if(!found){hi=limit;if(dist(from,desired(hi))<=speed*hi)found=true}
 if(found)for(let k=0;k<12;k++){let m=(lo+hi)/2;if(dist(from,desired(m))<=speed*m)hi=m;else lo=m}
 let travel=found?hi:limit,target=desired(travel),d=dist(from,target),range=speed*travel;
 if(d>range)target=P(from.x+(target.x-from.x)*range/d,from.z+(target.z-from.z)*range/d);
 let receiver=routeAt(at+travel),vz=(1.85-2.15+.5*gravity*travel*travel)/travel,height=u=>Math.max(0,2.15+vz*u-.5*gravity*u*u),ground=(vz+Math.sqrt(vz*vz+2*gravity*2.15))/gravity;
 return {travel,target,receiver,height,ground,miss:dist(target,receiver),lead:dist(routeAt(at),target),speed:dist(from,target)/travel};
}
function breakToward(p,target,elapsed,react){
 let d=dist(p,target),u=Math.max(0,elapsed-react.delay),ramp=react.speed/18,run=u<ramp?9*u*u:react.speed*(u-ramp/2),step=Math.min(Math.max(0,d-.35),run*react.weight,3.4);
 return d?P(p.x+(target.x-p.x)*step/d,p.z+(target.z-p.z)*step/d):P(p.x,p.z);
}
function passFrame(at,e){
 let f=frameAt(at);if(!e?.reactions||at<=e.release)return f;
 let elapsed=cl(at-e.release,0,e.travel);for(let rx of e.reactions)if(f.cv[rx.i])f.cv[rx.i]=breakToward(f.cv[rx.i],e.target,elapsed,rx);return f;
}
function epKey(d,n,p){return d+':'+(n<=2?0:n<=5?1:n<=10?2:3)+':'+Math.min(9,Math.floor(p/10))}
function arcadeEP(d,n,p){return cl(-1.4+6.25*Math.pow(cl(p,0,100)/100,.95)-([0,0,.40,.94,1.65][d]||0)-.085*(Math.min(n,25)-10),-3.8,5.8)}
function lookupEP(d,n,p,table){let a=table?.get(epKey(d,n,p));return a&&a.n>=25?a.sum/a.n:null}
// EP is measured from the team in possession; EPA stays in the original offense's perspective.
// Game-specific kickoff/punt rules are intentionally consistent with the franchise simulator.
function interceptionSpot(e,spot){
 if(e.deadReason==='TOUCHBACK')return 20;
 const z=e.returnEnd?.z??e.returnEndZ??e.pickPoint?.z??e.target?.z;
 if(!Number.isFinite(z))return null;
 const p=spot+z;return p>=100?20:cl(Math.round(100-p),1,99);
}
// Read a verified punt placement consistently in field progression and EPA.
// Legacy or malformed receipts retain the previous fixed-net approximation.
function validPuntPlacement(r,spot){
 return r?.schema===1&&r.model==='nflverse-clean-punt-w1-12'&&r.spot===spot&&Number.isSafeInteger(spot)&&spot>=1&&spot<=60&&Number.isSafeInteger(r.receivingSpot)&&r.receivingSpot>=1&&r.receivingSpot<=99&&Number.isSafeInteger(r.net)&&r.net===100-spot-r.receivingSpot&&typeof r.touchback==='boolean'&&(!r.touchback||r.receivingSpot===20)&&Number.isSafeInteger(r.sampleCount)&&r.sampleCount>=25;
}
function puntReceivingSpot(e,spot){
 const r=e?.punt;return validPuntPlacement(r,spot)?r.receivingSpot:spot+40>=100?20:cl(100-spot-40,1,99);
}
function normalizeSack(e,spot){
 if(e.result==='SACK'&&Number.isFinite(e.gain)&&spot+Math.round(e.gain)<=0){e.gain=-spot;e.deadReason='SAFETY';}
 return e;
}
function epaTransition(e,{down,need,spot,clock=null}){
 const results=['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','SCRAMBLE','QB RUN','HANDOFF','THROW AWAY','PUNT','FIELD GOAL'];
 if(!e||!results.includes(e.result)||!Number.isInteger(down)||down<1||down>4||!Number.isFinite(spot)||spot<1||spot>99||!Number.isFinite(need)||need<1||need>100-spot)return null;
 const scrimmageGain=['COMPLETE','SACK','SCRAMBLE','QB RUN','HANDOFF'].includes(e.result);
 if(scrimmageGain&&!Number.isFinite(e.gain))return null;
 const gain=scrimmageGain?Math.round(e.gain):0,p=spot+gain,td=['COMPLETE','SCRAMBLE','QB RUN','HANDOFF'].includes(e.result)&&p>=100;
 let points=0,next=null,kind='continue';
 const first=(pos,sign)=>{pos=cl(Math.round(pos),1,99);return {d:1,n:Math.min(10,100-pos),p:pos,sign};};
 if(e.result==='INTERCEPTION'&&(e.returnTD||e.deadReason==='PICK SIX')){points=-7;next=first(25,1);kind='pick-six';}
 else if(e.deadReason==='SAFETY'||e.result==='SACK'&&p<=0){points=-2;next=first(35,-1);kind='safety';}
 else if(td){points=7;next=first(25,-1);kind='touchdown';}
 else if(e.result==='FIELD GOAL'){
  if(typeof e.good!=='boolean')return null;
  points=e.good?3:0;next=first(e.good?25:cl(100-spot+7,20,99),-1);kind=e.good?'field-goal':'missed-field-goal';
 }else if(e.result==='PUNT'){next=first(puntReceivingSpot(e,spot),-1);kind='punt';}
 else if(e.result==='INTERCEPTION'){const pos=interceptionSpot(e,spot);if(pos===null)return null;next=first(pos,-1);kind='interception';}
 else if(down===4&&gain<need){next=first(100-p,-1);kind='downs';}
 else if(gain>=need){next=first(p,1);kind='first-down';}
 else {const pos=cl(p,1,99);next={d:down+1,n:cl(need-gain,1,100-pos),p:pos,sign:1};}
 const expired=clock&&[2,4].includes(clock.quarter)&&Number.isFinite(clock.seconds)&&Number.isFinite(e.end)&&e.end>=clock.seconds;
 if(expired)next=null;
 return {points,next,kind,expired:!!expired};
}
function calculateEPA(e,state,table){
 const t=epaTransition(e,state);if(!t)return null;
 const {down,need,spot}=state,after=t.next;
 let before=lookupEP(down,need,spot,table),next=after?lookupEP(after.d,after.n,after.p,table):0;
 const empirical=before!=null&&next!=null;
 if(!empirical){before=arcadeEP(down,need,spot);next=after?arcadeEP(after.d,after.n,after.p):0;}
 const end=t.points+(after?after.sign*next:0);
 return {value:end-before,before,after:end,method:empirical?'historical':'arcade',points:t.points,next:after,transition:t.kind,expired:t.expired};
}
function expectedPassEPA(prob,risk,expectedGain,target,state,table){
 let c=calculateEPA({result:'COMPLETE',gain:expectedGain},state,table),m=calculateEPA({result:'INCOMPLETE',gain:0},state,table),p=calculateEPA({result:'INTERCEPTION',gain:0,target},state,table);
 // Avoid mixing models inside a single decision.
 if(!c||!m||!p)return 0;if(new Set([c.method,m.method,p.method]).size>1)return expectedPassEPA(prob,risk,expectedGain,target,state,null);
 return prob*c.value+(1-prob-risk)*m.value+risk*p.value;
}
function gradeParts(v){
 const pct=x=>cl(x,0,1),pts=(x,m)=>Math.round(pct(x)*m),safe=Math.max(0,v.prob-v.risk*1.15),
 window=pct((v.sep-.55)/3.0),lane=pct((v.space-.65)/2.4),reach=pct(1-v.catchReach/1.65),pocket=pct((v.pressure-.85)/2.5),
 // Reward passing into a window that remains viable at arrival, not a currently open receiver.
 anticipation=pct(.5+(v.sep-v.releaseSep)/3),timingWindow=pct((v.sep-.6)/2.8),
 conversion=v.need<=0?1:pct(v.expectedGain/v.need),late=v.down>=3,
 value=pct((v.decisionEPA+.65)/2.15),conversionValue=late?pct(v.prob*conversion-v.risk*.75):pct(.55+v.prob*conversion*.5-v.risk);
 let read=pts(safe/.88,54)+pts(window,26),
 timing=pts(pocket,16)+pts(timingWindow,16)+pts(anticipation,8),
 pass=pts(lane,9)+pts(reach,6)+pts(v.trajectoryQuality,5),
 eyeScore=v.eyeBenefit>=.6?20:v.eyeBenefit>=.25?17:v.eyeBenefit<=-.35?6:v.eyeBenefit<=-.1?9:13,
 chains=pts(value,24)+pts(conversionValue,16);
 return {read,timing,pass,eyeScore,chains,score:read+timing+pass+eyeScore+chains,components:{safe:pts(safe/.88,54),window:pts(window,26),pocket:pts(pocket,16),timingWindow:pts(timingWindow,16),anticipation:pts(anticipation,8),lane:pts(lane,9),reach:pts(reach,6),trajectory:pts(v.trajectoryQuality,5),value:pts(value,24),conversion:pts(conversionValue,16)}};
}
function lateClockValue(e,state,table,clock){
 let ep=calculateEPA(e,{...state,clock:clock||state.clock},table);if(!ep)return 0;
 if(!clock||![2,4].includes(clock.quarter)||clock.seconds>25)return ep.value;
 if(ep.expired||ep.points!==0||ep.next?.sign===-1)return ep.value;
 let left=clock.seconds-e.end;
 if(left<=0)return ep.value;
 if(['COMPLETE','SCRAMBLE','QB RUN','HANDOFF','SACK'].includes(e.result)&&e.deadReason!=='OUT OF BOUNDS'&&left<10&&!(clock.timeouts>0&&clockPolicy==='timeout'))return ep.after*cl((left-2)/8,0,1)-ep.before;
 return ep.value;
}
function forecastValue(prob,risk,caught,miss,pick,state,table,clock){
 let events=[caught,miss,pick],outcomes=events.map(e=>calculateEPA(e,{...state,clock:clock||state.clock},table));
 if(outcomes.some(e=>!e))return {epa:0,value:0};
 if(new Set(outcomes.map(e=>e.method)).size>1)return forecastValue(prob,risk,caught,miss,pick,state,null,clock);
 let weights=[prob,Math.max(0,1-prob-risk),risk];
 return {epa:outcomes.reduce((n,e,i)=>n+weights[i]*e.value,0),value:events.reduce((n,e,i)=>n+weights[i]*lateClockValue(e,state,table,clock),0)};
}
function refineRead(e){
 let f=resolvePassFlight({...e},true),canCatch=f.result==='COMPLETE',risk=cl(f.forecastRisk||0,0,1),prob=canCatch?cl(f.forecastCatch,0,1-risk):0;
 let caught=canCatch?runAfterCatch(f):{result:'COMPLETE',gain:0,end:f.end,deadReason:'TACKLED'},state=decisionState(),miss={result:'INCOMPLETE',gain:0,end:e.release+e.ground},pick={result:'INTERCEPTION',gain:0,target:f.forecastPickPoint||e.target,end:e.release+e.travel};
 let clock=typeof gameBoard==='undefined'?null:gameBoard,values=forecastValue(prob,risk,caught,miss,pick,state,snapEPTable,clock),sep=canCatch?f.actualSeparation:e.sep,expectedGain=canCatch?caught.gain:0,td=canCatch&&caught.deadReason==='TOUCHDOWN',reach=canCatch?dist(f.catchPoint,f.catchPosition):Math.max(1.65,e.catchReach);
 let parts=gradeParts({prob,risk,sep,space:e.space,catchReach:reach,pressure:e.pressure,releaseSep:e.releaseSep,eyeBenefit:e.eyeBenefit,trajectoryQuality:e.trajectoryQuality??.5,decisionEPA:values.value,expectedGain,down:state.down,need:state.need});
 return {...e,...parts,gradeParts:parts.components,prob,risk,sep,catchReach:reach,expectedGain,decisionEPA:values.epa,decisionValue:values.value,tdProbability:td?prob:0,conversionProbability:canCatch&&expectedGain>=state.need?prob:0,forecastTip:f.forecastTip||0,forecastCatchYards:canCatch?caught.catchGain:null,forecastYAC:canCatch?caught.yac:null,forecastWhistle:canCatch?caught.deadReason:f.deadReason,forecastEnd:canCatch?caught.end:f.end,forecastClock:clock&&[2,4].includes(clock.quarter)?Math.max(0,clock.seconds-(canCatch?caught.end:f.end)):null,refined:true};
}
function footballReadValue(e){return Number.isFinite(e.decisionValue)?e.decisionValue:e.decisionEPA}
function footballReadOrder(a,b){let delta=footballReadValue(b)-footballReadValue(a);return Math.abs(delta)>1e-6?delta:(b.tdProbability||0)-(a.tdProbability||0)||a.risk-b.risk||b.score-a.score||a.release-b.release}
function decisionDeduction(gap,max,rate){return cl(Math.round(Math.max(0,gap-GRADE_TOLERANCE)*rate),0,max)}
function rankReads(options,context={}){
 let valid=options.filter(e=>Number.isFinite(footballReadValue(e)));if(!valid.length)return options;
 let best=Math.max(...valid.map(footballReadValue)),targets=new Map(),viable=new Map();
 for(let e of valid){targets.set(e.i,Math.max(targets.get(e.i)??-Infinity,footballReadValue(e)));if(e.prob>0&&(!viable.has(e.i)||footballReadOrder(e,viable.get(e.i))<0))viable.set(e.i,e);}
 let overall=Math.max(best,Number.isFinite(context.escapeValue)?context.escapeValue:-Infinity),window=Math.max(overall,Number.isFinite(context.timingValue)?context.timingValue:-Infinity);
 for(let e of valid){
 let value=footballReadValue(e),targetGap=Math.max(0,best-targets.get(e.i)),trajectoryGap=Math.max(0,targets.get(e.i)-value),timingGap=Math.max(0,window-overall),situationGap=Math.max(0,overall-value),eyeBase=context.eyeBaselines?.[e.i+':'+e.type],eyeGap=Number.isFinite(eyeBase)?Math.max(0,eyeBase-value):0;
 let bestFlight=viable.get(e.i),flightGap=bestFlight?Math.max(0,footballReadValue(bestFlight)-value):0;
 let readLoss=decisionDeduction(targetGap,80,48),timingLoss=decisionDeduction(timingGap,40,24),passLoss=!bestFlight?0:e.prob<=0?20:cl(Math.round(Math.max(0,flightGap-TRAJECTORY_TOLERANCE)*20),0,20),eyeLoss=cl(Math.round(Math.max(0,eyeGap-EYES_TOLERANCE)*16),0,20),situationLoss=e.prob<=0?40:decisionDeduction(situationGap,40,24);
 e.read=80-readLoss;e.timing=40-timingLoss;e.pass=20-passLoss;e.eyeScore=20-eyeLoss;e.chains=40-situationLoss;
 e.rawOpportunity??=e.gradeParts;e.gradeParts={version:4,targetGap,trajectoryGap:flightGap,timingGap,eyeGap,situationGap,timingCompared:Number.isFinite(context.timingValue),timingRelease:Number.isFinite(context.timingRelease)?context.timingRelease:null,eyesCompared:Number.isFinite(eyeBase),eyeDelta:Number.isFinite(eyeBase)?value-eyeBase:null,eyeAction:context.eyeAction||'neutral',bestTrajectory:bestFlight?.type??null,bestTrajectoryValue:bestFlight?footballReadValue(bestFlight):null,trajectoryComparable:!!bestFlight};
 e.readLoss=readLoss;e.situationLoss=situationLoss;e.opportunityCost=readLoss+passLoss+situationLoss;e.valueGap=Math.max(0,best-value);e.score=e.read+e.timing+e.pass+e.eyeScore+e.chains;
 }return options.sort(footballReadOrder)
}
function readOptions(at){let choices=[];for(let i=0;i<ids.length;i++)if(availableReceiver(i,at))for(let type of ['bullet','touch','lob'])choices.push(refineRead(evaluate(i,type,at)));return rankReads(choices)}
function evaluate(i,type,at){let from=qb(at),prof=PROFILES[selectedQB],rec=RECEIVERS[i],aim=leadThrow(from,type,at,time=>route(i,time),prof[5],goal()+8,scenarioInfo?.throwWeather),{travel,target,height}=aim,reactions=passReactions(at,travel,target),flightPlan={release:at,travel,target,reactions},arrival=passFrame(at+travel,flightPlan),sep=Math.min(...arrival.cv.map(d=>dist(d,target))),space=99,intercept=null;
for(let u=.08;u<=travel;u+=.025){let b=P(mix(from.x,target.x,u/travel),mix(from.z,target.z,u/travel)),h=height(u),ds=passFrame(at+u,flightPlan);for(let [j,d] of ds.cv.concat(ds.ru).entries()){let dd=dist(d,b);if(h<3.15){space=Math.min(space,dd);if(dd<.85&&u>.13&&u<travel-.1&&!intercept&&j<ds.cv.length)intercept={u,b,j};}}}
let pressure=Math.min(...frameAt(at).ru.map(d=>dist(d,from))),risk=intercept||sep<=2.15?cl(.025+(2.4-sep)*.055+(1.9-Math.min(space,1.9))*.12+(intercept?.48:0),.008,.85):0,prob=cl(.58+(rec[2]-65)*.006+(sep-2)*.085+(prof[3]/100)-(extended&&side!==0?.10:0)-Math.max(0,2-pressure)*.12-(intercept?.56:0)-Math.max(0,aim.miss-.85)*.18,.025,.93);prob=Math.min(prob,1-risk);let roll=noise(i*17+Math.round(at*60)+({bullet:0,touch:100,lob:200}[type])),result=roll<risk?'INTERCEPTION':roll<risk+prob?'COMPLETE':'INCOMPLETE';let expectedGain=Math.min(goal(),Math.max(0,Math.round(target.z+Math.max(0,sep-1.5)*.55+rec[4]*.6))),gain=result==='COMPLETE'?expectedGain:0;let decisionEPA=expectedPassEPA(prob,risk,expectedGain,target,{down:['','1st','2nd','3rd','4th'].indexOf(s[1]),need:s[2],spot:s[3]},snapEPTable),releaseSep=Math.min(...cover(at).map(d=>dist(d,route(i,at)))),eye=eyes.filter(e=>e.at<=at-.2).at(-1),deep=s[7].map((d,j)=>({d,j})).filter(x=>deepRole(s[5],x.j,s[7].length)),nearestDeep=deep.sort((a,b)=>dist(arrival.cv[a.j],target)-dist(arrival.cv[b.j],target))[0],eyeBenefit=eye&&nearestDeep?cl((arrival.cv[nearestDeep.j].x-target.x)*eye.side/Math.max(3,Math.abs(arrival.cv[nearestDeep.j].x-target.x)),-1,1)*defenseIQ(difficulty).eyePull*.65:0,trajectoryQuality=cl(.5+Math.min(space,3)/6-Math.max(0,travel-.9)*Math.max(0,2.5-sep)*.12-(intercept?.6:0),0,1),parts=gradeParts({prob,risk,sep,space,catchReach:aim.miss,pressure,releaseSep,eyeBenefit,trajectoryQuality,decisionEPA,expectedGain,down:['','1st','2nd','3rd','4th'].indexOf(s[1]),need:s[2]}),{read,timing,pass,eyeScore,chains,score}=parts;return {i,type,release:at,from,travel,target,sep,space,prob,risk,pressure,result,gain,read,timing,pass,eyeScore,chains,score,end:result==='INTERCEPTION'&&intercept?at+intercept.u:at+travel,pickPoint:result==='INTERCEPTION'&&intercept?intercept.b:target,pickDef:result==='INTERCEPTION'&&intercept?intercept.j:null,height,ground:aim.ground,expectedGain,decisionEPA,reactions,lead:aim.lead,catchReach:aim.miss,releaseSep,eyeBenefit,trajectoryQuality,gradeParts:parts.components};}


function flightSample(e,at){
 if(!e.airFrames||at<=e.release)return frameAt(at);
 let n=cl((at-e.release)/DT,0,e.airFrames.length-1),j=Math.floor(n);
 return interpolateFrame(e.airFrames[j],e.airFrames[Math.min(j+1,e.airFrames.length-1)],n-j)
}
 function calculateReference(){const scan=benchmarkPasses(limit,evaluate,pocketSpace);return scan?{scan,frame:copyFrame(frameAt(scan.best.release))}:null;}
 // Offline self-play uses the same physical outcome kernel. The policy observes only the current frame.
 // Attribution is based on recorded contact, not nearest-player guesses for coverage.
function passBlockObservations(players,assignments,frames,release,step){
 if(!Array.isArray(frames)||!frames.length||!Number.isFinite(release)||release<1.0||!Number.isFinite(step)||step<=0)return [];
 const end=Math.min(frames.length-1,Math.floor(release/step+1e-6)),out=[];
 for(let j=0;j<assignments.length;j++){
  const k=assignments[j],p=players[k];if(k<0||!p?.id||!['LT','LG','C','RG','RT','RB'].includes(p.pos))continue;
  let contact=0,beaten=0,peak=0,streak=0;
  for(let n=Math.ceil(.25/step);n<=end;n++){
   const f=frames[n],r=f?.ru?.[j],block=k<5?f?.ol?.[k]:f?.rx?.[p.receiverIndex];if(!r||!block)continue;
   const distance=Math.hypot(r.x-block.x,r.z-block.z);
   if(distance<=1.85)contact+=step;
   // A defender who gets behind his assigned blocker with lateral separation has won the lane.
   if(r.z<block.z-.9&&distance>1.4){streak+=step;peak=Math.max(peak,streak);}else streak=0;
   if(peak>=.22)beaten=1;
  }
  if(contact<.20&&!beaten)continue;
  out.push({source:'individual-assignment',method:'modeled-pocket-trajectory',playerId:p.id,role:p.pos==='C'?'Anchor':'Pass protector',success:!beaten});
 }
 return out;
}
function runBlockObservations(players,samples,concept){
 const results=[],byPlayer=new Map();if(!Array.isArray(samples))return results;
 for(const r of samples){
  const p=players[r.blocker];if(!p?.id||!['LT','LG','C','RG','RT','TE'].includes(p.pos)||!Number.isFinite(r.contact)||!Number.isFinite(r.control)||r.contact<.25||r.control<0||r.control>r.contact+1e-6)continue;
  const prior=byPlayer.get(r.blocker);if(!prior||r.contact>prior.contact)byPlayer.set(r.blocker,r);
 }
 for(const [i,r] of byPlayer){
  const p=players[i],zone=concept&&(concept.scheme==='zone'||/ZONE/.test(concept.name)),pull=concept&&(concept.name==='POWER'||concept.name==='COUNTER'||concept.scheme==='pull')&&i===(concept.dir>0?6:8)&&r.pullDistance>=2;
  let role=p.pos==='TE'?'Inline blocker':pull&&['LG','RG'].includes(p.pos)?'Pulling guard':zone?'Zone blocker':p.pos==='LG'||p.pos==='RG'?'Mauler':p.pos==='C'?'Power blocker':'Run blocker';
  results.push({playerId:p.id,source:'individual-assignment',method:'modeled-run-contact-v2',role,success:r.control>=.20&&r.control/r.contact>=.55});
 }
 return results;
}
function observedCutSample(e){
 if(!['HANDOFF','COMPLETE'].includes(e?.result)||!Array.isArray(e.runFrames)||!Array.isArray(e.learnedCuts))return null;
 const kind=e.result==='HANDOFF'?'gap':'yac',i=e.result==='HANDOFF'?4:e.i;if(!Number.isInteger(i)||i<0||i>4)return null;
 for(const cut of e.learnedCuts){if(![kind+'-open',kind+'-congested'].includes(cut.context)||!['inside','outside','hold'].includes(cut.action)||!Number.isInteger(cut.start)||!Number.isInteger(cut.end)||cut.start<0||cut.end>=e.runFrames.length||cut.end-cut.start<8)continue;
  const first=e.runFrames[cut.start],last=e.runFrames[cut.end],a=kind==='gap'?first.runner:first.rx?.[i],b=kind==='gap'?last.runner:last.rx?.[i];if(!a||!b)continue;
  const clearance=(f,p)=>Math.min(...(f.cv||[]).concat(f.ru||[]).map(d=>Math.hypot(d.x-p.x,d.z-p.z)));const start=clearance(first,a),end=clearance(last,b);if(!Number.isFinite(start)||!Number.isFinite(end))continue;
  const reward=Math.max(0,Math.min(1,.40+(b.z-a.z)*.12+(end-start)*.10));return {i,context:cut.context,action:cut.action,reward};
 }return null;
}

function observedOptionSample(frames,i,stem,mirror,stop,step){
 if(!Array.isArray(frames)||!Number.isInteger(i)||i<0||i>4||!Array.isArray(stem)||!Number.isFinite(stop)||!Number.isFinite(step)||step<=0)return null;
 const end=Math.min(frames.length-1,Math.floor(stop/step)),duration=Math.ceil(.45/step);
 for(let j=1;j+duration<=end;j++){
  const p=frames[j]?.rx?.[i];if(!p||Math.hypot(p.x-stem[0]*mirror,p.z-stem[1])>1.0)continue;
  const f=frames[j+duration],q=f?.rx?.[i],seen=frames[Math.max(0,j-Math.round(.12/step))];if(!q||!seen?.cv?.length||!f?.cv?.length)return null;
  const initial=Math.min(...seen.cv.map(d=>Math.hypot(d.x-p.x,d.z-p.z))),final=Math.min(...f.cv.map(d=>Math.hypot(d.x-q.x,d.z-q.z))),dx=Math.abs(q.x)-Math.abs(p.x);
  if(!Number.isFinite(initial)||!Number.isFinite(final))return null;
  return {i,context:initial<3.5?'option-tight':'option-space',action:dx>.8?'outside':dx<-.8?'inside':'hold',reward:Math.max(0,Math.min(1,.5+(final-initial)*.15))};
 }return null;
}
 // Compact, attributable offensive observations; no trace leaves the worker.
 function physicalOffenseEvidence(e){
  const slots=input.offensiveLearning;
  if(!slots||!Array.isArray(slots.receivers)||!Array.isArray(slots.line))return [];
  const rx=slots.receivers,ol=slots.line;
  if(rx.length!==5||ol.length!==5)return [];
  const seen=new Set(),out=[],add=v=>{if(v?.playerId&&!seen.has(v.playerId)){seen.add(v.playerId);out.push(v);}};
  if(e.result==='HANDOFF'){
   const cut=observedCutSample(e),p=rx[4];if(cut&&p?.pos==='RB')add({kind:'movement',playerId:p.id,context:cut.context,action:cut.action,reward:cut.reward});
   for(const v of runBlockObservations(rx.concat(ol),e.runBlockSamples,calledRun))if(ol.some(p=>p?.id===v.playerId))add({...v,kind:'assignment'});
  }else if(['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','THROW AWAY'].includes(e.result)&&!extended&&sim[0]){
   const extra=[4,2].filter(i=>isBlocker(i)),a=protectionAssignments(sim[0].ru,sim[0].ol,extra.map(i=>sim[0].rx[i]),protection.slide);
   for(const v of passBlockObservations(ol,a,sim,e.i>=0?e.release:e.end,DT))add({...v,kind:'assignment'});
   for(let i=0;i<4;i++){const p=rx[i];if(hot[i]!=='OPTION'||!p?.id||!['WR','TE'].includes(p.pos))continue;const a=plan(i),sample=observedOptionSample(sim,i,a[Math.max(1,a.length-2)],mir,e.i>=0?e.release:e.end,DT);if(sample)add({kind:'movement',playerId:p.id,context:sample.context,action:sample.action,reward:sample.reward});}
  }
  return out;
 }

 function physicalDefenseEvidence(e){
  const traits=scenarioInfo?.defensiveTraits;if(!traits)return [];
  const all=(traits.cv||[]).concat(traits.ru||[]),out=[],used=new Set(),add=(i,role,success,context,method)=>{const p=all[i];if(!p?.id||!role||used.has(p.id))return;used.add(p.id);out.push({source:'individual-assignment',method,playerId:p.id,role,success,context});};
  const rushRole=p=>p?.position==='EDGE'?'Speed rusher':p?.position==='DT'?'Interior pass rusher':p?.position==='LB'?'Blitz specialist':null;
  if(e.result==='SACK'&&contactTime!==null&&Math.abs(e.end-contactTime)<.05){const f=frameAt(contactTime),q=qb(contactTime),r=f.ru.map((p,i)=>({i,d:dist(p,q)})).sort((a,b)=>a.d-b.d);if(r[0]?.d<=.95&&(!r[1]||r[1].d-r[0].d>.15)){const i=traits.cv.length+r[0].i;add(i,rushRole(all[i]),true,'def-pass','physics-pocket-contact');}}
  if(e.passContact){const i=e.passContact.defender,p=all[i],role=e.passContact.kind==='pick'&&['CB','S'].includes(p?.position)?'Ball hawk':p?.position==='CB'?(manScheme(s[5])?'Press-man corner':'Zone corner'):p?.position==='S'?'Coverage safety':p?.position==='LB'?(e.passContact.rusher?'Blitz specialist':'Coverage linebacker'):rushRole(p);add(i,role,true,'def-pass','physics-ball-contact');}
  if(input.cpuDefensiveLearning===true&&!scenarioInfo?.tracking&&['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','THROW AWAY'].includes(e.result)){
   // Actual flight opportunities include misses, not just highlights. Each player gets at most one sample.
   for(const v of e.contactOpportunities||[]){if(!['miss','tip','pick'].includes(v.outcome)||v.pickChance+v.tipChance<=0)continue;const p=all[v.defender],role=p?.position==='CB'?(manScheme(s[5])?'Press-man corner':'Zone corner'):p?.position==='S'?'Coverage safety':v.rusher?rushRole(p):p?.position==='LB'?'Coverage linebacker':null;add(v.defender,role,v.outcome!=='miss','def-pass','physics-ball-contact');}
   // Mirror the attributable blocker duel, not the overall play result. No extrapolation past release.
   if(!extended&&sim[0]&&input.offensiveLearning?.line?.length===5){
    const extra=[4,2].filter(i=>isBlocker(i)),a=protectionAssignments(sim[0].ru,sim[0].ol,extra.map(i=>sim[0].rx[i]),protection.slide),duels=passBlockObservations(input.offensiveLearning.line,a,sim,e.i>=0?e.release:e.end,DT);
    for(let i=0;i<a.length;i++){const k=a[i],blocker=input.offensiveLearning.line[k],duel=blocker&&duels.find(v=>v.playerId===blocker.id),index=traits.cv.length+i,role=rushRole(all[index]);if(duel&&role)add(index,role,!duel.success,'def-pass','physics-rush-duel');}
   }
   // A man-locked defender assigned to the actual target supplies a release-window observation.
   // Zone/specialty defenders are deliberately excluded: proximity alone cannot establish their assignment.
   if(!extended&&man()&&e.i>=0&&e.i<5&&e.i<traits.cv.length&&!isBlocker(e.i)&&Number.isFinite(e.release)&&e.release>=1.0){
    const i=e.i,p=all[i],f=frameAt(e.release),prior=frameAt(e.release-.30),role=p?.position==='CB'?'Press-man corner':p?.position==='S'?'Coverage safety':p?.position==='LB'?'Coverage linebacker':null;
    if(role&&f.cv[i]&&prior.cv[i]){const gap=dist(f.cv[i],f.rx[i]),before=dist(prior.cv[i],prior.rx[i]);add(i,role,gap<=2.0&&before<=2.5,'def-pass','physics-man-window');}
   }
  }
  if(e.result==='HANDOFF'&&e.deadReason==='TACKLED'){
   const success=e.gain<(decisionState().down===1?Math.ceil(s[2]*.4):decisionState().down===2?Math.ceil(s[2]*.6):s[2]);
   for(const i of e.tacklers||[]){const p=all[i],role=p?.position==='EDGE'?'Run defender':p?.position==='DT'?'Run stopper':p?.position==='LB'?'Run stuffer':p?.position==='S'?'Box safety':null;add(i,role,success,'def-run','physics-run-tackle');}
  }
  return out;
 }
 // Only secured possession provides counting credit. The original tipper is
 // not the interceptor; never use runInterception's rendering fallback.
 function firstDeflection(e){
  const c=e.passContact;if(c?.kind!=='tip')return null;
  const t=scenarioInfo?.defensiveTraits,slots=(t?.cv||[]).concat(t?.ru||[]);
  return {index:c.defender,id:slots[c.defender]?.id??null,rusher:c.rusher,nearLine:c.nearLine,at:c.at,release:e.release};
 }
 function securedSack(e){
  if(e.result!=='SACK'||scenarioInfo?.tracking||contactTime===null||Math.abs(e.end-contactTime)>1e-8||!Number.isInteger(contactRusher)||difficulty<=1.05)return null;
  // Re-observe the exact existing contact calculation only after a physical sack,
  // without mutating the shared simulation or its contact clocks.
  const clocks=new Float64Array(sim[0].ru.length);
  let unique=false;
  for(let j=Math.ceil(.35/DT);j<=Math.floor(MAX_LIVE/DT);j++){
   const at=j*DT,q=qb(at),f=frameAt(at),rolling=extended&&side!==0&&at>ex,reach=rolling?.95:1.12,hold=rolling?.13:.10,r=pocketContactStep(f,q,reach,hold,clocks);
   if(r<0)continue;
   if(r!==contactRusher||Math.abs(at-contactTime)>1e-8)return null;
   // Earlier actors failed to qualify; later clocks are untouched this step.
   for(let i=r+1;i<f.ru.length;i++){
    const p=f.ru[i],gap=dist(p,q),shield=gap<reach&&f.ol.concat(f.rx.filter((_,j)=>isBlocker(j))).some(b=>dist(b,p)<1.25&&dist(b,q)<gap&&lane(b,q,p)<.65);
    if(gap<.42||(gap<reach&&!shield?clocks[i]+DT:Math.max(0,clocks[i]-DT*2))>=hold)return null;
   }
   unique=true;break;
  }
  if(!unique)return null;
  const t=scenarioInfo?.defensiveTraits,slots=(t?.cv||[]).concat(t?.ru||[]),index=(t?.cv?.length??0)+contactRusher,actor=slots[index];
  if(slots.length!==11||!actor?.id||slots.filter(p=>p?.id===actor.id).length!==1||!['CB','S','LB','EDGE','DT'].includes(actor.position))return null;
  return {index,id:actor.id,method:'actual-pocket-contact',at:contactTime};
 }
 function securedInterception(e){
  if(e.result!=='INTERCEPTION'||!Number.isInteger(e.pickDef))return null;
  const traits=scenarioInfo?.defensiveTraits,slots=(traits?.cv||[]).concat(traits?.ru||[]),defender=slots[e.pickDef];
  if(slots.length!==11||!defender?.id||slots.filter(p=>p?.id===defender.id).length!==1)return null;
  const contact=e.passContact,tip=e.tipRecovery;
  if(contact?.kind==='pick'&&contact.defender===e.pickDef)return {index:e.pickDef,id:defender.id,method:'direct'};
  if(contact?.kind==='tip'&&tip?.secured===true&&tip.offense===false&&tip.defender===e.pickDef&&Number.isInteger(contact.defender)&&contact.defender!==e.pickDef&&contact.defender>=0&&contact.defender<traits.cv.length&&e.pickDef<traits.cv.length)return {index:e.pickDef,id:defender.id,method:'deflected',tipper:contact.defender};
  return null;
 }
 // The run resolver records all terminal wrapping actors on the same
 // terminating frame. Broken tackles and nearest-defender guesses are not counted.
 function terminalCarrierContacts(e){
  if(!['COMPLETE','HANDOFF','SCRAMBLE','QB RUN'].includes(e.result)||!['TACKLED','SAFETY'].includes(e.deadReason)||!Array.isArray(e.tacklers)||!e.tacklers.length)return null;
  const t=scenarioInfo?.defensiveTraits,slots=(t?.cv||[]).concat(t?.ru||[]);
  return e.tacklers.map(index=>({index,id:slots[index]?.id??null}));
 }
 function agentSnap(policy,timing=null,readModel=null,diagnostics=false,learningTrace=false,releaseModel=null,escapeModel=null){
  if(escapeModel!==null&&!['observed-escape-v1','observed-escape-v2','observed-escape-v3'].includes(escapeModel))throw Error('Invalid escape model');
  if(releaseModel!==null&&!['windup-v1','windup-compact-v1','windup-adaptive-v1','windup-traits-v1'].includes(releaseModel))throw Error('Invalid release model');
  if(readModel!==null&&!['arrival-v1','observed-v1','observed-risk-v1'].includes(readModel))throw Error('Invalid read model');
  const styles={balanced:{wait:1.50,depth:.065,risk:.70},quick:{wait:.95,depth:.025,risk:.95},vertical:{wait:2.05,depth:.125,risk:.55},patient:{wait:2.30,depth:.075,risk:1.0},late:{wait:3.15,depth:.085,risk:.95},hold:{wait:4.15,depth:.08,risk:1.15}};
  const style=styles[policy];if(!style)throw Error('Invalid agent policy');
  const shared=input.coordination==='protection-v1';
  buildSim();let chosen=null,e=null,escapeAt=null,escapeSide=null;
  const escapeTrace=escapeModel&&input.pocketDiagnostics===true?{ticks:0,early:0,late:0,hold:0,blind:0,immobile:0,ineligible:0,wideGap:0,narrowGap:0,window:0,notClosing:0,openReceiver:0,trigger:0,minObservedGap:null,maxClosing:null}:null;
  // Optional shadow experiment: slower processing and delayed pressure perception, not forced sacks.
  let planned=style.wait,scan=escapeModel||input.sharedOptionSlot>=0 ? .18 : 0,blind=false;
  if(timing!==null){
   if(typeof timing!=='object'||!Number.isFinite(timing.processing)||!Number.isFinite(timing.recognition))throw Error('Invalid QB timing traits');
   let x=2166136261;for(const c of String(seedPlay)+':qb-processing-v1'){x^=c.charCodeAt(0);x=Math.imul(x,16777619);}x=x>>>0||1;
   const readRng=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};
   const recognition=cl(timing.recognition,55,99),processing=cl(timing.processing,55,99);
   planned+=cl(.25+(75-processing)*.018+(readRng()+readRng()-1)*.55,0,1.1);
   scan=cl(.18+(75-recognition)*.008,.08,.45);
   blind=readRng()<cl(.07+(75-recognition)*.003,.01,.17);
  }
  for(let step=30;step<=Math.floor(MAX_LIVE/DT);step+=6){
   const at=step*DT;
   if(contactTime!==null&&contactTime<=at){e={i:-1,result:'SACK',gain:Math.round(qb(contactTime).z),end:contactTime};break;}
   const f=frameAt(at),from=qb(at),pressure=pocketSpace(at);
   // Anticipate imminent pressure from two past observations, never from actual future contact time.
   const traitRelease=releaseModel==='windup-traits-v1',adaptive=releaseModel==='windup-adaptive-v1'||traitRelease,observedAt=Math.max(0,at-scan),observedGap=(timing||adaptive||escapeModel)?(observedAt===at?pressure:pocketSpace(observedAt)):pressure;
   let urgent=false;if(adaptive&&!blind&&policy!=='hold'&&at>=.8){const pastAt=Math.max(0,observedAt-.15),closingSpeed=Math.max(0,(pocketSpace(pastAt)-observedGap)/Math.max(.05,observedAt-pastAt));const awareness=traitRelease?cl(timing?.recognition??75,55,99):75;urgent=observedGap<(traitRelease?1.65+(awareness-75)*.025:2.5)||(observedGap<4.5&&closingSpeed>1&&(observedGap-.95)/closingSpeed<(traitRelease?.33+(awareness-75)*.006:.55));}
   if(shared&&protection.extra===1&&at>=.85&&observedGap<2.25&&policy!=='hold')urgent=true;
   // Shadow-only: use delayed pressure and receiver evidence, never future contact time to choose escape.
   if(escapeTrace&&!extended){escapeTrace.ticks++;escapeTrace.minObservedGap=escapeTrace.minObservedGap===null?observedGap:Math.min(escapeTrace.minObservedGap,observedGap);const reason=scenarioInfo?.tracking||calledRun?'ineligible':blind?'blind':policy==='hold'?'hold':PROFILES[selectedQB][6]<6.4?'immobile':at<1.2?'early':at>3.2?'late':observedGap<=1.15?'narrowGap':observedGap>=3.25?'wideGap':'window';escapeTrace[reason]++;}
   if(escapeModel&&!extended&&!scenarioInfo?.tracking&&!calledRun&&!blind&&policy!=='hold'&&at>=1.2&&at<=3.2&&observedGap>1.15&&observedGap<3.25&&PROFILES[selectedQB][6]>=6.4){
    const seen=frameAt(observedAt),prior=frameAt(Math.max(0,observedAt-.12)),seenQ=qb(observedAt),closing=(pocketSpace(Math.max(0,observedAt-.15))-observedGap)/Math.max(.05,Math.min(.15,observedAt)),open=Math.max(...seen.rx.filter((_,i)=>availableReceiver(i,at)).map(p=>Math.min(...seen.cv.map(d=>dist(d,p)))));
    const safer=escapeModel==='observed-escape-v3';
    const viable=escapeModel!=='observed-escape-v1'?viablePocketOutlet(seenQ,seen,seen.rx.map((_,i)=>availableReceiver(i,at)),observedGap,closing,timing?.processing??75):open>=2.8;
    const direction=safer&&closing>.9&&!viable?saferPocketEscapeLane(from,seen,prior,scan,PROFILES[selectedQB][6],rolloutDistance):null;
    if(escapeTrace){escapeTrace.maxClosing=escapeTrace.maxClosing===null?closing:Math.max(escapeTrace.maxClosing,closing);const reason=closing<=.9?'notClosing':viable?'openReceiver':safer&&direction===null?'blockedLane':'trigger';escapeTrace[reason]=(escapeTrace[reason]||0)+1;}
    if(closing>.9&&!viable&&(!safer||direction!==null)){escapeAt=at;escapeSide=safer?direction:pocketEscapeDirection(seenQ,seen,false,prior);extended=true;ex=at;side=escapeSide;buildSim();continue;}
   }
   if(timing){const threat=observedGap;if(!urgent&&at<planned&&(policy==='hold'||blind||threat>2.8))continue;}else if(!urgent&&at<style.wait&&(policy==='hold'||pressure>1.65))continue;
   // Observed policy forecasts positions from delayed observed motion, not future simulation frames.
   const riskAware=readModel==='observed-risk-v1',obs=(readModel==='observed-v1'||riskAware)?frameAt(observedAt):null,prev=obs?frameAt(Math.max(0,observedAt-.15)):null,delta=Math.max(.05,Math.min(.15,observedAt));
   const project=(p,last,horizon)=>P(cl(p.x+cl((p.x-last.x)/delta,-11,11)*horizon,-26.6,26.6),cl(p.z+cl((p.z-last.z)/delta,-11,11)*horizon,-s[3],goal()+8));
   const choices=f.rx.map((p,i)=>{
    if(!availableReceiver(i,at))return null;
    let optionBonus=0;
    if(input.sharedOptionSlot===i&&!extended){const past=frameAt(observedAt),prior=frameAt(Math.max(0,observedAt-.15)),r=past.rx[i],q=qb(observedAt),a=plan(i),stem=a[Math.max(1,a.length-2)],sep=Math.min(...past.cv.map(d=>dist(d,r))),clear=Math.min(5,...past.cv.concat(past.ru).filter(d=>dist(d,q)>1.1).map(d=>lane(d,q,r)));optionBonus=sharedOptionReadBonus(input.sharedOptionSlot,i,[stem[0]*mir,stem[1]],r,prior.rx[i],sep,clear);}
    const sep=Math.min(...f.cv.map(d=>dist(d,p))),laneSpace=Math.min(...f.cv.concat(f.ru).filter(d=>dist(d,from)>1.1).map(d=>lane(d,from,p)),5);
    // Shadow policy: value the arrival window, not merely current separation or route depth.
    if(readModel==='observed-v1'||riskAware){
     const rec=obs.rx[i],type=rec.z>18?'lob':rec.z>9?'touch':'bullet',latency=at-observedAt,aim=leadThrow(from,type,at,t=>project(rec,prev.rx[i],cl(t-observedAt,0,1.35)),PROFILES[selectedQB][5],goal()+8,scenarioInfo?.throwWeather),horizon=cl(latency+aim.travel,0,1.35),window=Math.min(5,...obs.cv.map((d,j)=>{const pred=project(d,prev.cv[j],horizon*.70);return Math.min(dist(pred,aim.target),Math.max(.25,dist(d,aim.target)-Math.max(0,horizon-.22)*7));})),seenSep=Math.min(...obs.cv.map(d=>dist(d,rec))),seenLane=Math.min(5,...obs.cv.concat(obs.ru).filter(d=>dist(d,from)>1.1).map(d=>lane(d,from,rec))),depth=aim.target.z,desired=policy==='vertical'?Math.max(15,s[2]+5):policy==='quick'?5:Math.min(13,Math.max(7,s[2]+2)),deepCost=Math.max(0,depth-desired)*.10;
     // Extra risk derives from extrapolation horizon, lane congestion and distance beyond the sticks.
     const uncertainty=riskAware?(.32*Math.max(0,horizon-.35)+.055*Math.max(0,depth-desired)+.08*Math.max(0,depth-12)+.35*Math.max(0,2.1-seenLane)+.18*Math.max(0,2.0-window)):0;
     const score=window*.85+Math.min(4,seenSep)*.18+style.depth*.55*Math.min(16,depth)-deepCost-style.risk*Math.max(0,1.8-seenLane)-.05*Math.max(0,-depth)-.28*Math.max(0,aim.travel-.65)-uncertainty+optionBonus;
     return {i,score,sep:seenSep,depth:rec.z,type};
    }
    if(readModel==='arrival-v1'){
     const type=p.z>18?'lob':p.z>9?'touch':'bullet',aim=leadThrow(from,type,at,time=>route(i,time),PROFILES[selectedQB][5],goal()+8,scenarioInfo?.throwWeather);
     const arrival=frameAt(at+aim.travel),catchSep=Math.min(...arrival.cv.map(d=>dist(d,aim.target))),react=passReactions(at,aim.travel,aim.target),closing=Math.min(5,...react.map(d=>Math.max(.4,(d.eta-aim.travel)*d.speed+1.1))),window=Math.min(catchSep,closing);
     const depth=aim.target.z,desired=policy==='vertical'?Math.max(15,s[2]+5):policy==='quick'?5:Math.min(13,Math.max(7,s[2]+2)),deepCost=Math.max(0,depth-desired)*.10;
     const score=Math.min(4.5,window)*.85+Math.min(4,sep)*.18+style.depth*.55*Math.min(16,depth)-deepCost-style.risk*Math.max(0,1.8-laneSpace)-.05*Math.max(0,-depth)-.28*Math.max(0,aim.travel-.65);
     return {i,score,sep,depth:p.z,aim,type};
    }
    const outlet=shared&&protection.extra===1&&observedGap<2.25&&p.z>=0&&p.z<=9&&sep>=1.3&&laneSpace>=1.5?.40:0;
    const score=Math.min(5,sep)+style.depth*Math.min(28,p.z)-style.risk*Math.max(0,1.8-laneSpace)-.05*Math.max(0,-p.z)+outlet+optionBonus;
    return {i,score,sep,depth:p.z};
   }).filter(Boolean).sort((a,b)=>b.score-a.score||a.i-b.i);
   chosen=choices[0];if(!chosen)continue;

   if(escapeAt!==null&&at<escapeAt+.35)continue;
   if(!urgent&&chosen.sep<1.1&&pressure>2&&at<Math.min(timing?3.8:3.1,(timing?planned:style.wait)+.65))continue;
   // No free in-pocket throwaway when pressured; continue with an eligible target.
   const type=chosen.type??(chosen.depth>18?'lob':chosen.depth>9?'touch':'bullet');
   // Shadow only: decision precedes physical ball release. A defender can reach the QB during the throwing motion.
   const fullPrep=({bullet:.20,touch:.25,lob:.32}[type]??.25),prep=releaseModel==='windup-v1'?fullPrep:releaseModel==='windup-compact-v1'?fullPrep*.5:releaseModel==='windup-adaptive-v1'?fullPrep*(urgent?.55:.80):traitRelease?fullPrep*cl((urgent?.48:.72)+(75-cl(timing?.processing??75,55,99))*.008,.35,.95):0,releaseAt=prep?Math.ceil((at+prep)/DT-1e-9)*DT:at;
   if(prep&&contactTime!==null&&contactTime<=Math.min(releaseAt,MAX_LIVE)){e={i:-1,result:'SACK',gain:Math.round(qb(contactTime).z),end:contactTime,decisionTime:at,releasePrep:releaseAt-at,sackPhase:'windup'};break;}
   if(prep&&releaseAt>MAX_LIVE){e={i:-1,result:'PLAY DEAD',gain:0,end:MAX_LIVE,decisionTime:at,releasePrep:releaseAt-at};break;}
   const releaseFrom=prep?qb(releaseAt):from,releasePressure=prep?pocketSpace(releaseAt):pressure,aim=(!prep&&chosen.aim)||leadThrow(releaseFrom,type,releaseAt,time=>route(chosen.i,time),PROFILES[selectedQB][5],goal()+8,scenarioInfo?.throwWeather);
   e=resolvePassFlight({i:chosen.i,type,release:releaseAt,from:releaseFrom,...aim,pressure:releasePressure,reactions:passReactions(releaseAt,aim.travel,aim.target),gain:0});
   if(prep){e.decisionTime=at;e.releasePrep=releaseAt-at;}
   if(diagnostics){e.intendedAir=aim.target.z;e.targetSeparation=Math.min(...frameAt(releaseAt+aim.travel).cv.map(d=>dist(d,aim.target)));}
   if(e.result==='COMPLETE')runAfterCatch(e);else if(e.result==='INTERCEPTION')runInterception(e);
   break;
  }
  if(!e)e={i:-1,result:contactTime!==null?'SACK':'PLAY DEAD',gain:contactTime!==null?Math.round(qb(contactTime).z):0,end:contactTime??MAX_LIVE};
  const state=decisionState();normalizeSack(e,state.spot);const ep=calculateEPA(e,state,null),gain=Math.round(e.gain||0);
  return {policy,...(input.recordSackCredit===true?{sackCredit:securedSack(e)}:{}),...(input.recordDeflectionCredit===true?{firstDeflection:firstDeflection(e)}:{}),...(input.recordTackleCredit===true?{terminalTackle:terminalCarrierContacts(e)}:{}),...(input.recordInterceptionCredit===true?{interceptionCredit:securedInterception(e)}:{}),...(input.offensiveLearning?{offensiveEvidence:physicalOffenseEvidence(e)}:{}),...(learningTrace?{learningTrace:{i:e.i,result:e.result,release:e.release??null,end:e.end,sim:sim.slice(0,Math.ceil((e.release??e.end)/DT)+1),runFrames:e.runFrames??null,learnedCuts:e.learnedCuts??null}}:{}),...(escapeModel?{escapeAt,escapeSide,...(escapeTrace?{escapeTrace}: {})}:{}),...(diagnostics?{passContact:e.passContact??null,targetSeparation:e.targetSeparation??null,intendedAir:e.intendedAir??null,completedAir:e.result==='COMPLETE'?e.catchGain:null,yac:e.result==='COMPLETE'?e.yac:null,...(releaseModel?{decisionTime:e.decisionTime??null,releasePrep:e.releasePrep??null,sackPhase:e.sackPhase??(e.result==='SACK'?'read':null)}:{})}:{}),pocketLimit:limit,contactTime,result:e.result,gain,epa:ep?.value??0,epaMethod:ep?.method??null,release:e.release??null,target:e.i,passType:e.type??null,pressure:e.pressure??null,separation:e.actualSeparation??null,decisionSeparation:e.i>=0?chosen?.sep??null:null,end:e.end,conversion:e.result==='COMPLETE'&&gain>=state.need,td:e.result==='COMPLETE'&&gain+state.spot>=100,playerRoleEvidence:physicalDefenseEvidence(e),returnTD:!!e.returnTD,returnEndZ:e.returnEnd?.z??null,deadReason:e.deadReason??null};
 }
 if(job?.kind==='throw-probe'){
  if(!Number.isFinite(job.release)||job.release<.5||job.release>MAX_LIVE||calledRun||scenarioInfo?.tracking)throw Error('Invalid modeled pass probe');
  buildSim();const at=job.release;
  if(at>=limit)return {release:at,available:false,contactTime,limit,candidates:[]};
  const candidates=[],from=qb(at),pressure=pocketSpace(at);
  for(let i=0;i<5;i++)if(availableReceiver(i,at))for(const type of ['bullet','touch','lob']){
   const make=()=>{const aim=leadThrow(from,type,at,time=>route(i,time),PROFILES[selectedQB][5],goal()+8,scenarioInfo?.throwWeather);return {i,type,release:at,from,...aim,pressure,reactions:passReactions(at,aim.travel,aim.target),captureCatchAttempt:job.diagnostics===true};};
   const forecast=resolvePassFlight(make(),true),actual=resolvePassFlight(make());
   candidates.push({receiver:i,type,pickRisk:forecast.forecastRisk,catchChance:forecast.forecastCatch,result:actual.result,offTarget:!!actual.offTarget,contact:actual.passContact??null,opportunities:actual.contactOpportunities?.length??0,...(job.evidence===true?{evidence:actual.contactOpportunities??[]}: {}),...(job.diagnostics===true?{diagnostics:{pressure,releaseSeparation:Math.min(...frameAt(at).cv.concat(frameAt(at).ru).map(d=>dist(d,route(i,at)))),targetDepth:forecast.target.z,travel:forecast.travel,executionChance:actual.executionChance,releaseGap:protectedReleaseGap(at,pressure),tipRecovery:actual.tipRecovery??null,forecastReachable:forecast.result==='COMPLETE',forecastCatchSeparation:forecast.actualSeparation??null,deadReason:actual.deadReason,actualAttempt:actual.catchAttempt??null,forecastAttempt:forecast.catchAttempt??null}}:{})});
  }
  return {release:at,available:true,contactTime,limit,candidates};
 }
 if(job?.kind==='agent-snap')return agentSnap(job.policy,job.timing??null,job.readModel??null,job.diagnostics===true,job.learningTrace===true,job.releaseModel??null,job.escapeModel??null);
 function resolveDesignedHandoff(renderTrace=null){
  if(!calledRun||passStyle!=='rpo')throw Error('Run concept and mesh required');
  buildSim();let at=null;for(let j=Math.ceil(.35/DT);j*DT<=Math.min(.85,limit);j++){if(dist(frameAt(j*DT).rx[4],qb(j*DT))<=1.25){at=j*DT;break;}}
  let e=at===null?{i:-1,result:'SACK',gain:Math.round(qb(Math.min(.85,limit)).z),end:Math.min(.85,limit),failedMesh:true}:runAfterCatch({i:-1,result:'HANDOFF',gain:0,score:0,end:at},renderTrace);
  const state=decisionState();normalizeSack(e,state.spot);return e;
 }
 if(job?.kind==='agent-run'){
  const e=resolveDesignedHandoff(),state=decisionState(),ep=calculateEPA(e,state,null);
  return {...(input.recordTackleCredit===true?{terminalTackle:terminalCarrierContacts(e)}:{}),...(input.offensiveLearning?{offensiveEvidence:physicalOffenseEvidence(e)}:{}),...(job.learningTrace===true?{learningTrace:{i:e.i,result:e.result,release:null,end:e.end,runFrames:e.runFrames??null,learnedCuts:e.learnedCuts??null,runBlockSamples:e.runBlockSamples??null}}:{}),policy:calledRun.name,result:e.result,gain:e.gain,epa:ep?.value??0,epaMethod:ep?.method??null,conversion:e.result==='HANDOFF'&&e.gain>=state.need,td:e.result==='HANDOFF'&&e.gain+state.spot>=100,failedMesh:!!e.failedMesh,blocks:e.runBlockSamples?.length||0,playerRoleEvidence:physicalDefenseEvidence(e),end:e.end,deadReason:e.deadReason??null};
 }
 // The isolated lab exports the same designed handoff as agent-run, plus observational events.
 if(job?.kind==='render-run-timeline'){
  if(scenarioInfo?.tracking)throw Error('Tracked run replay not supported');
  const trace={blocks:[],events:[]},e=resolveDesignedHandoff(trace),initial=sim[0],mesh=e.catchAt??null;
  const entities=[{id:'QB',team:'offense',role:'QB'},...ids.map(id=>({id,team:'offense',role:id})),...initial.ol.map((_,i)=>({id:'OL'+i,team:'offense',role:'OL'})),...initial.ru.map((_,i)=>({id:'RU'+i,team:'defense',role:'RUSH'})),...initial.cv.map((_,i)=>({id:'CV'+i,team:'defense',role:'COVER'}))];
  const defense=i=>i<initial.cv.length?11+initial.ru.length+i:11+i-initial.cv.length;
  const terminal=e.end,count=Math.ceil(terminal/DT)+1,positions=new Float32Array(count*44),ball=new Float32Array(count*3);
  for(let j=0;j<count;j++){
   const time=Math.min(terminal,j*DT),after=mesh!==null&&time>=mesh-1e-9;
   const frame=after?e.runFrames[Math.min(e.runFrames.length-1,Math.max(0,Math.round((time-mesh)/DT)))]:frameAt(time);
   const q=after&&frame.qb?frame.qb:qb(after?mesh:time),players=[q,...frame.rx,...frame.ol,...frame.ru,...frame.cv],b=after?frame.runner:q;
   let offset=j*44;for(const p of players){positions[offset++]=p.x;positions[offset++]=p.z;}
   ball.set([b.x,b.z,after?1.2:2.15],j*3);
  }
  const blocks=trace.blocks.map(row=>row.map(([i,j])=>[1+i,defense(j)]));
  const events=trace.events.map(({frame,defender,...event})=>({...event,at:mesh+frame*DT,...(defender===undefined?{}:{defender:defense(defender)})}));
  const firstContact=events.find(e=>e.kind==='tackle'||e.kind==='broken');
  const yardsAfterAttempt=firstContact?Math.max(0,Math.round(e.runFrames.at(-1).runner.z-firstContact.z)):null;
  return {version:3,hz:60,spot:s[3],limit:terminal,entities,positions,ball,play:{mesh,result:e.result,owner:mesh===null?0:5,reason:e.deadReason||(e.failedMesh?'NO HANDOFF':e.result),gain:e.gain,concept:calledRun.name,direction:calledRun.dir,brokenTackles:e.brokenTackles??0,yardsAfterAttempt},blocks,events};
 }
 // Branch only the opt-in lab trajectory, using the same protection, pursuit and scramble drill as live play.
 if(job?.escape!=null&&['render-timeline','render-pass-timeline'].includes(job.kind)){
  const {tick,direction}=job.escape;
  if(!Number.isInteger(tick)||tick<30||tick>=480||![-1,0,1].includes(direction)||extended||calledRun||scenarioInfo?.tracking||scenarioInfo?.practiceCoverTwo||scenarioInfo?.practiceCoverThree||passStyle!=='standard')throw Error('Invalid pocket move');
  if(job.kind==='render-timeline'){
   buildSim();
   if(tick*DT>=limit)throw Error('The pocket closed before that move');
  }else if(job.releaseTick<tick)throw Error('Cannot throw before the pocket move');
  extended=true;ex=tick*DT;side=direction;
  if(direction)scenarioInfo={...scenarioInfo,playerRollout:true};
 }
 // Opt-in completed play export. Resolve the actual throw once, then replay recorded frames.
 if(job?.kind==='render-pass-timeline'){
  const away=job.type==='away',validTarget=away?job.receiver===null:Number.isInteger(job.receiver)&&job.receiver>=0&&job.receiver<5&&['bullet','touch','lob'].includes(job.type);
  if(!validTarget||!Number.isInteger(job.releaseTick)||job.releaseTick<30||job.releaseTick>480||calledRun||scenarioInfo?.tracking)throw Error('Invalid replay pass request');
  buildSim();
  const at=job.releaseTick*DT,initial=sim[0],entities=[{id:'QB',team:'offense',role:'QB'},...ids.map(id=>({id,team:'offense',role:id})),...initial.ol.map((_,i)=>({id:'OL'+i,team:'offense',role:'OL'})),...initial.ru.map((_,i)=>({id:'RU'+i,team:'defense',role:'RUSH'})),...initial.cv.map((_,i)=>({id:'CV'+i,team:'defense',role:'COVER'}))];
  let e=null,release=null,arrival=null,owner=0,terminal=limit,result=contactTime===null?'PLAY DEAD':'SACK',reason=result,gain=contactTime===null?0:Math.round(qb(limit).z);
  if(away){
   const from=qb(at);
   if(!job.escape?.direction||at>=limit||Math.abs(from.x)<=6.5)throw Error('Throw away requires a live QB outside the tackle box');
   const arc=clearDiscardArc(from,goal(),frameAt(at),scenarioInfo?.tracking);
   if(arc)e={release:at,...arc};
   release=at;arrival=terminal=at+(arc?.travel??0);owner=-1;result='THROW AWAY';reason=arc?'OUTSIDE TACKLE BOX · CLEAR LOFT':'OUTSIDE TACKLE BOX · FLIGHT UNMODELED';gain=0;
  }else if(at<limit&&availableReceiver(job.receiver,at)){
   const i=job.receiver,type=job.type,from=qb(at),aim=leadThrow(from,type,at,time=>route(i,time),PROFILES[selectedQB][5],goal()+8,scenarioInfo?.throwWeather);
   e=resolvePassFlight({i,type,release:at,from,...aim,pressure:pocketSpace(at),reactions:passReactions(at,aim.travel,aim.target),gain:0});
   release=at;arrival=e.end;
   if(e.result==='COMPLETE'){owner=1+i;runAfterCatch(e);}
   else if(e.result==='INTERCEPTION'){owner=e.pickDef<initial.cv.length?11+initial.ru.length+e.pickDef:11+e.pickDef-initial.cv.length;runInterception(e);}
   else owner=-1;
   terminal=e.end;result=e.result;reason=e.deadReason;gain=e.gain;
  }else if(at<limit){throw Error('Receiver unavailable at release');}
  const count=Math.ceil(terminal/DT)+1,positions=new Float32Array(count*44),ball=new Float32Array(count*3);
  for(let j=0;j<count;j++){
   const time=Math.min(terminal,j*DT);let frame=frameAt(time),q=qb(time);
   if(e&&time>=release){
    if(e.runFrames&&time>=arrival-1e-9){const k=Math.min(e.runFrames.length-1,Math.max(0,Math.round((time-arrival)/DT)));frame=e.runFrames[k];q=frame.qb||qb(arrival);}
    else{frame=flightSample(e,time);q=qb(Math.min(time,arrival));}
   }
   const players=[q,...frame.rx,...frame.ol,...frame.ru,...frame.cv];let offset=j*44;for(const p of players){positions[offset++]=p.x;positions[offset++]=p.z;}
   let b,h;
   if(!e||release===null||time<release){b=q;h=2.15;}
   else if(owner>=0&&time>=arrival-1e-9){b=players[owner];h=1.2;}
   else{const visual=visibleBall(e,Math.max(0,time-release));b=visual.p;h=visual.height;}
   ball.set([b.x,b.z,h],j*3);
  }
  return {version:2,hz:60,spot:s[3],limit:terminal,contactTime,entities,positions,ball,play:{release,arrival,owner,result,reason,gain,returnYards:e?.returnYards??null,receiver:job.receiver,type:job.type,...(result==='SACK'&&contactRusher!==null?{sackRusher:11+contactRusher}:{})}};
 }
 // Explicit renderer-neutral read-only export. The normal worker protocol is unchanged.
 if(job?.kind==='render-timeline'){
  buildSim();
  const count=Math.min(sim.length,Math.ceil(limit/DT)+1),entities=[{id:'QB',team:'offense',role:'QB'},...['X','H','Y','Z','RB'].map(id=>({id,team:'offense',role:id})),...sim[0].ol.map((_,i)=>({id:'OL'+i,team:'offense',role:'OL'})),...sim[0].ru.map((_,i)=>({id:'RU'+i,team:'defense',role:'RUSH'})),...sim[0].cv.map((_,i)=>({id:'CV'+i,team:'defense',role:'COVER'}))];
  const positions=new Float32Array(count*entities.length*2);
  let k=0;for(let j=0;j<count;j++){const f=sim[j];for(const p of [qb(j*DT),...f.rx,...f.ol,...f.ru,...f.cv]){positions[k++]=p.x;positions[k++]=p.z;}}
  return {version:1,hz:60,spot:s[3],limit,contactTime,entities,positions};
 }
 if(job){
  sim=unpackSimulation(job.timeline);
  if(job.kind==='reference'){if(!Number.isFinite(job.pocket)||job.pocket<=0||job.pocket>MAX_LIVE)throw Error('Invalid reference pocket');limit=job.pocket;return calculateReference();}
  const e={...job.event};
  if(job.kind==='pass'){
   // Restore the non-cloneable analytic height function using the original ballistic constants.
   const travel=e.travel,gravity=10.72,vz=(1.85-2.15+.5*gravity*travel*travel)/travel;
   e.height=u=>Math.max(0,2.15+vz*u-.5*gravity*u*u);
   const result=resolvePassFlight(e);delete result.height;
   return result;
  }
  if(job.kind==='run')return runAfterCatch(e);
  if(job.kind==='return')return runInterception(e);
  throw Error('Unknown simulation operation');
 }
 buildSim();
 return {sim,limit,contactTime,contactRusher};
}
const KICKOFF_PLACEMENT_2026={"schema":1,"model":"nflverse-clean-kickoff-w1-12","season":2026,"trainWeeks":[1,12],"evaluationWeeks":[13,15],"source":"NFLverse play-by-play CC BY 4.0; https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_2026.csv.gz","sourceSHA256":"299b4366c50f2f30e588ee34bbbea66e95376fe4eae440b52ae0eaf25191048c","scope":"Ordinary own35 clean kickoff with reconciled receiving scrimmage spot; excludes penalties, fumbles, scores, onside/safety kicks and shifted kick locations. Placement only, not kick flight or return simulation.","sampleCount":1445,"samples":[[4,0,1],[6,0,1],[9,0,1],[11,0,1],[12,0,1],[15,0,1],[16,0,2],[17,0,2],[18,0,5],[19,0,6],[20,0,21],[20,1,48],[21,0,16],[22,0,26],[23,0,41],[24,0,43],[25,0,68],[26,0,84],[27,0,94],[28,0,76],[29,0,90],[30,0,110],[31,0,89],[32,0,76],[33,0,62],[34,0,51],[35,0,30],[35,1,229],[36,0,29],[37,0,20],[38,0,14],[39,0,12],[40,0,10],[41,0,6],[42,0,13],[43,0,8],[44,0,10],[45,0,5],[46,0,3],[47,0,7],[48,0,2],[49,0,4],[50,0,4],[51,0,1],[52,0,1],[53,0,1],[54,0,1],[55,0,2],[56,0,1],[57,0,1],[58,0,2],[60,0,1],[62,0,1],[64,0,2],[65,0,1],[69,0,1],[70,0,1],[72,0,1],[74,0,1],[77,0,1],[82,0,1],[90,0,1],[95,0,1]]};
function sampleKickoffPlacement(u){
 if(!Number.isFinite(u)||u<0||u>=1)return null;
 let pick=u*KICKOFF_PLACEMENT_2026.sampleCount;
 let chosen=KICKOFF_PLACEMENT_2026.samples.at(-1);
 for(const sample of KICKOFF_PLACEMENT_2026.samples){pick-=sample[2];if(pick<0){chosen=sample;break;}}
 return {schema:1,model:KICKOFF_PLACEMENT_2026.model,receivingSpot:chosen[0],touchback:chosen[1]===1,sampleCount:KICKOFF_PLACEMENT_2026.sampleCount};
}
const PUNT_PLACEMENT_2026={"schema":1,"model":"nflverse-clean-punt-w1-12","season":2026,"trainWeeks":[1,12],"evaluationWeeks":[13,15],"source":"NFLverse play-by-play CC BY 4.0; https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_2026.csv.gz","sourceSHA256":"299b4366c50f2f30e588ee34bbbea66e95376fe4eae440b52ae0eaf25191048c","scope":"Clean observed punts reconciled to receiving scrimmage field position; no blocked kicks, penalties, fumbles, return touchdowns or kick flight model. Sparse bands fallback.","bands":[{"min":1,"max":20,"n":193,"samples":[[0,1,1],[10,0,1],[13,0,1],[17,0,1],[23,0,1],[24,0,1],[27,0,1],[28,0,1],[29,0,3],[31,0,2],[32,0,4],[33,0,2],[34,0,8],[35,0,2],[36,0,8],[37,0,6],[38,0,3],[39,0,9],[40,0,8],[41,0,5],[42,0,13],[43,0,8],[44,0,7],[45,0,12],[46,0,9],[47,0,5],[48,0,8],[49,0,8],[50,0,8],[51,0,12],[52,0,7],[53,0,2],[54,0,3],[55,0,7],[56,0,5],[58,0,3],[59,0,1],[60,0,2],[63,0,2],[67,0,1],[69,0,1],[86,0,1]]},{"min":21,"max":35,"n":390,"samples":[[-12,0,1],[-1,0,1],[0,1,5],[2,0,1],[15,0,1],[19,0,1],[20,0,1],[21,0,1],[22,0,2],[23,0,2],[24,0,2],[25,0,3],[26,0,2],[27,0,2],[28,0,2],[29,0,3],[31,0,3],[32,0,4],[33,0,4],[34,0,7],[35,0,8],[36,0,15],[37,0,9],[38,0,17],[39,0,13],[40,0,14],[41,0,18],[42,0,21],[43,0,13],[44,0,13],[45,0,19],[46,0,24],[47,0,17],[48,0,16],[49,0,13],[50,0,14],[51,0,13],[52,0,9],[53,0,20],[54,0,23],[55,0,6],[56,0,7],[57,0,4],[58,0,2],[59,0,2],[60,0,3],[61,0,2],[62,0,1],[63,0,3],[64,0,1],[65,0,2]]},{"min":36,"max":50,"n":398,"samples":[[0,1,60],[8,0,1],[18,0,1],[19,0,1],[22,0,2],[23,0,2],[24,0,2],[26,0,2],[28,0,4],[29,0,3],[30,0,4],[31,0,6],[32,0,5],[33,0,2],[34,0,5],[35,0,12],[36,0,10],[37,0,12],[38,0,17],[39,0,18],[40,0,21],[41,0,16],[42,0,22],[43,0,16],[44,0,18],[45,0,21],[46,0,26],[47,0,17],[48,0,15],[49,0,6],[50,0,5],[51,0,9],[52,0,8],[53,0,7],[54,0,7],[55,0,2],[56,0,3],[57,0,4],[58,0,1],[59,0,3],[60,0,1],[62,0,1]]},{"min":51,"max":60,"n":130,"samples":[[0,1,25],[7,0,1],[20,0,1],[22,0,1],[24,0,1],[27,0,2],[28,0,1],[29,0,4],[30,0,5],[31,0,5],[32,0,2],[33,0,9],[34,0,12],[35,0,9],[36,0,4],[37,0,16],[38,0,5],[39,0,7],[40,0,7],[41,0,3],[43,0,3],[44,0,2],[45,0,2],[46,0,1],[47,0,2]]}]};
function samplePuntPlacement(spot,u){
 if(!Number.isSafeInteger(spot)||!Number.isFinite(u)||u<0||u>=1)return null;
 const band=PUNT_PLACEMENT_2026.bands.find(b=>spot>=b.min&&spot<=b.max);
 if(!band)return null;
 const samples=band.samples.map(([net,tb,count])=>({spot:tb?20:100-spot-net,touchback:tb===1,count})).filter(a=>a.spot>=1&&a.spot<=99),n=samples.reduce((v,a)=>v+a.count,0);
 if(n<25)return null;
 let pick=u*n,chosen=samples.at(-1);for(const sample of samples){pick-=sample.count;if(pick<0){chosen=sample;break;}}
 return {schema:1,model:PUNT_PLACEMENT_2026.model,spot,receivingSpot:chosen.spot,net:100-spot-chosen.spot,touchback:chosen.touchback,sampleCount:n};
}
// Autonomous opposing offense; all scrimmage snaps use the production worker kernel.
function simulateOpponentDrive(input){
 const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),snapCalibration=input.calibration||null;
 const kickoffModel=input.opponentKickoffModel??null;if(kickoffModel!==null&&kickoffModel!=='nflverse-clean-kickoff-w1-12')throw Error('Invalid opponent kickoff model');
 const puntModel=input.opponentPuntModel??null;if(puntModel!==null&&puntModel!=='nflverse-clean-punt-w1-12')throw Error('Invalid opponent punt model');
 if(input.opponentTimeouts!==undefined&&!validOpponentTimeoutBudget(input.opponentTimeouts))throw Error('Invalid opponent timeout budget');
 const timeoutStart=!input.opponentOvertime&&validOpponentTimeoutBudget(input.opponentTimeouts)?input.opponentTimeouts:null,timeoutEvents=[];let timeoutRemaining=timeoutStart;
 function hash32(str){let x=2166136261;for(let c of String(str)){x^=c.charCodeAt(0);x=Math.imul(x,16777619)}return x>>>0}
function rng(seed){let x=seed>>>0||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}}
function routeFor(name,x,z,dir,need,room,i=0){
 const edge=25.6, end=room+8, depth=cl(need+1,6,16), stem=Math.min(depth,Math.max(2,room+.5)), deep=Math.min(end,Math.max(23,depth+15)),side=x<0?-1:1;
 const p=(a,b)=>[cl(a,-edge,edge),cl(b,-8,end)], shallow=i===2?5:3.1, flatDir=i===4?dir:side;
 let paths={
 go:[[x,Math.min(6,deep)],[x,deep],[x,Math.min(end,deep+24)]],
 seam:[[x+dir*1.0,Math.min(5,deep)],[x+dir,deep],[x+dir,Math.min(end,deep+24)]],
 slant:[[x,Math.min(3,stem)],[x+dir*5.5,Math.min(end,8)],[x+dir*16,Math.min(end,17)]],
 out:[[x,stem],[side*edge,stem]],dig:[[x,stem],[x+dir*11,stem],[x+dir*26,stem]],
 post:[[x,stem],[x+dir*9,Math.min(end,stem+10)],[x+dir*23,Math.min(end,stem+26)]],
 corner:[[x,stem],[x-dir*7,Math.min(end,stem+8)],[side*edge,Math.min(end,stem+16)]],
 hitch:[[x,stem],[x,Math.max(.5,stem-1.1)]],
 cross:[[x,Math.min(shallow,room+1)],[x+dir*8,Math.min(shallow+.5,room+1.5)],[x+dir*30,Math.min(shallow+2,room+3)]],
 flat:[[x+flatDir*3,Math.max(z,-2)],[x+flatDir*9,Math.min(1.5,room)],[flatDir*edge,Math.min(3,room+1)]],
 check:[[x+dir*2,Math.max(z,-2)],[x+dir*3,0],[x+dir*7,Math.min(3,room+.5)]],
 wheel:[[x+flatDir*5,-1],[x+flatDir*10,3],[x+flatDir*12,deep],[x+flatDir*12,Math.min(end,deep+20)]],
 curl:[[x,stem],[x+dir*1.0,Math.max(.5,stem-2)]],option:[[x,Math.min(7,stem)],[x,Math.max(1,Math.min(7,stem)-.8)]],'option-short':[[x,Math.min(3.5,stem)],[x,Math.max(.5,Math.min(3.5,stem)-.8)]],
 snag:[[x,Math.min(3,stem)],[x+dir*5,Math.min(5,room+.5)],[x+dir*4,Math.min(4.5,room+.5)]],
 pivot:[[x,Math.min(3,stem)],[x+dir*3.5,Math.min(5,room+.5)],[side*25.6,Math.min(5,room+.5)]],
 over:[[x,Math.min(12,stem+3)],[x+dir*12,Math.min(end,18)],[x+dir*30,Math.min(end,23)]],
 comeback:[[x,Math.min(end,Math.max(11,stem+4))],[x-dir*3.5,Math.max(1,Math.min(end,Math.max(11,stem+4))-4)]],
 quickout:[[x,Math.min(3,stem)],[side*edge,Math.min(3,stem)]],
 angle:[[x+flatDir*4,-1],[x+flatDir*5,1],[x-flatDir*6,Math.min(8,room+2)]],
 screen:[[x+flatDir*2,Math.max(-5,z)],[x+flatDir*7,-3.5],[x+flatDir*13,-1.5]],
 swing:[[x+flatDir*4,z+.7],[x+flatDir*10,-1],[flatDir*edge,Math.min(2,room+1)]]
 };
 if(name==='wheel'&&i!==4)paths.wheel=[[x+side*3,Math.max(z,-.5)],[x+side*5,3],[x+side*5,deep],[x+side*5,Math.min(end,deep+20)]];let points=[[x,z]];for(let w of paths[name]||paths.hitch){let next=p(...w),last=points.at(-1);if(Math.hypot(next[0]-last[0],next[1]-last[1])>.15)points.push(next)}if(points.length===1)points.push(p(x,z+.5));return points
}
function coverageLayout(name,rush){
 if(name==='Tampa 2')return [[-23,5],[-11,10],[0,19],[11,10],[23,5],[-14,27],[14,27]];
 if(name==='Cover 1 Robber')return [[-22,4],[-10,4],[10,4],[22,4],[0,3],[0,12],[0,28]];
 if(name==='Cover 3 Sim Pressure')return [[-21,6],[-7,10],[7,10],[21,6],[-20,27],[0,30],[20,27]];
 let deep={'Cover 0 blitz':[],'Cover 1':[[0,27]],'Cover 2 Man':[[-14,27],[14,27]],'Cover 2':[[-14,27],[14,27]],'Cover 3':[[-20,27],[0,30],[20,27]],'Cover 4':[[-20,28],[-7,28],[7,28],[20,28]],'Cover 6':[[-15,27],[7,28],[21,28]],'Cover 9':[[-21,28],[-7,28],[15,27]]}[name]||[];
 let under=11-rush-deep.length,low=Array.from({length:Math.max(0,under)},(_,i)=>[under===1?0:-22+44*i/(under-1),i===0||i===under-1?6:10]);return low.concat(deep);
}
function chooseAgentAction(p,context,actions,random,priors={}){
 if(!actions.length)return null;const stats=p?.decisionAgent?.contexts?.[context]||{};
 const raw=p?.processing??p?.attrs?.processing,processing=Number.isFinite(raw)?Math.max(55,Math.min(99,raw)):75,exploration=typeof context==='string'&&context.startsWith('qb-')?Math.max(.12,Math.min(.28,.20-(processing-75)*.003)):.20;
 if(random()<exploration)return actions[Math.min(actions.length-1,Math.floor(random()*actions.length))];
 let best=null;for(const action of actions){const r=stats[action],confidence=Math.min(1,(r?.n||0)/20),learned=(r?.n||0)>=6?(r.mean-.5)*confidence:0,m=p?.matchupContexts?.[context]?.[action],matchup=Number.isSafeInteger(m?.n)&&m.n>=12&&Number.isFinite(m.mean)&&m.mean>=0&&m.mean<=1?Math.max(-.16,Math.min(.16,(m.mean-.5)*.32*m.n/(m.n+12))):0,score=(priors[action]||0)+learned*.8+matchup+random()*.075;if(!best||score>best.score)best={action,score};}return best.action;
}
// The existing special-teams play consumes five seconds. On a trailing final
// fourth down, do not choose a kick that cannot tie or take the lead.
function finalFourthMustContinue(q,sec,lead,spot){
 return q===4&&Number.isFinite(sec)&&sec>0&&sec<=5&&lead<0&&(lead<-3||spot<58);
}
function opponentQBContext(down,need,spot,late,lead){
 return late&&lead<0?'qb-late':spot>=80?'qb-redzone':need<=3?'qb-short':need>=8&&down>=2?'qb-long':'qb-normal';
}
function opponentQBDecision(p,context,random){
 const priors=({ 'qb-short':{quick:.18,intermediate:.04,deep:-.12},'qb-long':{quick:-.08,intermediate:.15,deep:.08},'qb-normal':{quick:.08,intermediate:.10,deep:0},'qb-late':{quick:0,intermediate:.10,deep:.13},'qb-redzone':{quick:.14,intermediate:.07,deep:-.12}})[context]||{};
 return chooseAgentAction(p,context,['quick','intermediate','deep'],random,priors);
}
function receivingSpot(kickSpot,net){return kickSpot+net>=100?20:cl(100-kickSpot-net,1,99);}
// Regulation strategy: spend a real remaining timeout rather than let a
// trailing team's last usable game-clock interval expire between snaps.
function validOpponentTimeoutBudget(n){return Number.isSafeInteger(n)&&n>=0&&n<=3;}
function opponentMustStopClock(q,sec,lead,burn,remaining){
 return q===4&&Number.isSafeInteger(sec)&&sec>0&&Number.isFinite(lead)&&lead<0&&Number.isFinite(burn)&&burn>=sec&&validOpponentTimeoutBudget(remaining)&&remaining>0;
}
function runningClockAfter(e,quarter,seconds){return ['COMPLETE','SCRAMBLE','QB RUN','HANDOFF','SACK'].includes(e.result)&&!(e.deadReason==='OUT OF BOUNDS'&&(quarter===2&&seconds<=120||quarter===4&&seconds<=300));}
function betweenPlayBurn(e,q,sec,lead,timeouts,seed,observedPace=null){
 if(!runningClockAfter(e,q,sec))return {burn:0,timeout:false};
 let policy=e.clockPolicy||'normal',r=rng(seed);
 if(policy==='timeout'&&timeouts>0)return {burn:0,timeout:true};
 let median=snapCalibration?.pacing?.n>=200?snapCalibration.pacing.runoff_median:null,normal=Number.isFinite(median)?cl(median,25,37):Number.isFinite(observedPace)?cl(observedPace-5,25,37):33.5;let burn=policy==='hurry'?Math.round(7+r()*5):q===4&&sec<360&&lead>0?Math.round(36+r()*3):Math.round(cl(normal-3.5+r()*7,18,39));
 if(e.deadReason==='OUT OF BOUNDS')burn=Math.max(0,burn-5);
 if([2,4].includes(q)&&sec>120)burn=Math.min(burn,sec-120);
 return {burn:Math.min(burn,sec),timeout:false};
}
 const runConcepts={
 'INSIDE ZONE':{gap:2.65,width:2.65,read:.68,stretch:0},
 'OUTSIDE ZONE':{gap:6.5,width:3.5,read:.78,stretch:1},
 'POWER':{gap:3.8,width:1.8,read:.85,stretch:0},
 'COUNTER':{gap:4.8,width:2.4,read:.92,stretch:0},
 'DRAW':{gap:1.8,width:2.1,read:.85,stretch:0,delay:.20},
 'DUO':{gap:1.3,width:1.5,read:.70,stretch:0,scheme:'double'},
 'MID ZONE':{gap:4.0,width:2.8,read:.72,stretch:0,scheme:'zone'},
 'SPLIT ZONE':{gap:2.1,width:2.7,read:.75,stretch:0,scheme:'split'},
 'ISO':{gap:2.65,width:1.25,read:.82,stretch:0,scheme:'lead'},
 'TRAP':{gap:1.5,width:1.6,read:.75,stretch:0,scheme:'pull'},
 'WHAM':{gap:1.0,width:1.5,read:.74,stretch:0,scheme:'split'},
 'TOSS':{gap:9.0,width:4.0,read:.85,stretch:1,edge:11,scheme:'reach'},
 'PIN & PULL':{gap:7.0,width:3.0,read:.86,stretch:1,edge:9.5,scheme:'pull'},
 'SWEEP':{gap:8.2,width:3.5,read:.87,stretch:1,edge:10,scheme:'reach'},
 'LEAD OUTSIDE':{gap:5.3,width:2.2,read:.83,stretch:0,scheme:'lead'},
 'QB POWER':{gap:3.8,width:1.9,read:.85,stretch:0,scheme:'pull',qb:true},
 'QB DRAW':{gap:1.8,width:2.1,read:.8,stretch:0,delay:.2,qb:true},
 'QB SNEAK':{gap:.5,width:1,read:.65,stretch:0,scheme:'double',qb:true,sneak:true},
 'QB SWEEP':{gap:7.5,width:3,read:.85,stretch:1,edge:9,scheme:'reach',qb:true},
 'ZONE READ':{gap:2.65,width:2.65,read:.75,stretch:0,option:true},
 'POWER READ':{gap:4.1,width:2,read:.85,stretch:0,scheme:'pull',option:true}
};
 if(!Number.isInteger(input.seed)||!Number.isFinite(input.available)||input.available<0||input.available>3600||!Array.isArray(input.receivers)||input.receivers.length!==5)throw Error('Invalid opponent drive');
 const rushCoordination=input.rushCoordination??null;if(rushCoordination!==null&&rushCoordination!=='contain-v1')throw Error('Invalid rush coordination model');
 const defensiveCoordination=input.defensiveCoordination??null;if(defensiveCoordination!==null&&defensiveCoordination!=='zone-handoff-v1')throw Error('Invalid defensive coordination model');
 const coordination=input.coordination??null;if(coordination!==null&&coordination!=='protection-v1')throw Error('Invalid coordination model');
 if(input.receiverCoordination!=null&&input.receiverCoordination!=='shared-option-v1')throw Error('Invalid receiver coordination model');
 const pocketModel=input.pocketModel??null;if(pocketModel!==null&&!['observed-escape-v1','observed-escape-v2','observed-escape-v3'].includes(pocketModel))throw Error('Invalid opponent pocket model');
 const qbModel=input.qbModel??null;if(qbModel!==null&&!['timing-v1','observed-pressure-v1'].includes(qbModel))throw Error('Invalid opponent QB model');
 const rating=(v)=>Number.isFinite(v)?cl(v,55,99):75;
 const r=rng(input.seed),team=input.team,qb=input.qb,schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],calls=['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER','DUO','TOSS'];
 // Same coaching concept library as the player. The catalog parity test guards drift.
 const cpuCoachPassMenus={"quick":[{"name":"SLANTS","routes":["slant","quickout","slant","slant","flat"]},{"name":"STICK","routes":["go","out","hitch","slant","flat"]},{"name":"SPACING","routes":["hitch","hitch","out","hitch","flat"]},{"name":"CURL FLAT","routes":["curl","flat","hitch","curl","flat"]},{"name":"DOUBLE OUT","routes":["out","hitch","out","out","flat"]},{"name":"QUICK OUT","routes":["quickout","slant","hitch","quickout","flat"]},{"name":"QUICK GAME","routes":["slant","hitch","quickout","slant","swing"]},{"name":"ANGLE","routes":["hitch","out","hitch","curl","angle"]},{"name":"CURLS","routes":["curl","hitch","curl","curl","flat"]},{"name":"SNAG","routes":["corner","snag","flat","go","check"]},{"name":"DRAGON","routes":["slant","flat","hitch","slant","swing"]},{"name":"PIVOT","routes":["slant","pivot","hitch","curl","flat"]}],"balanced":[{"name":"MESH","routes":["hitch","cross","cross","corner","check"]},{"name":"SMASH","routes":["hitch","corner","seam","hitch","check"]},{"name":"DRIVE","routes":["go","cross","dig","curl","check"]},{"name":"LEVELS","routes":["dig","cross","dig","curl","check"]},{"name":"Y CROSS","routes":["go","curl","cross","dig","check"]},{"name":"SHALLOW","routes":["curl","cross","dig","hitch","swing"]},{"name":"HOSS","routes":["hitch","seam","seam","hitch","check"]},{"name":"BENCH","routes":["out","corner","corner","out","check"]},{"name":"SLOT FADE","routes":["hitch","go","hitch","quickout","flat"]},{"name":"COMEBACK","routes":["comeback","seam","curl","comeback","check"]}],"vertical":[{"name":"FLOOD","routes":["go","out","corner","hitch","flat"]},{"name":"DAGGER","routes":["dig","seam","dig","go","check"]},{"name":"VERTICALS","routes":["go","seam","seam","go","wheel"]},{"name":"SAIL","routes":["go","corner","out","curl","flat"]},{"name":"POST DIG","routes":["post","dig","hitch","dig","check"]},{"name":"MILLS","routes":["post","dig","hitch","curl","check"]},{"name":"SCISSORS","routes":["post","corner","hitch","out","check"]},{"name":"POST WHEEL","routes":["post","wheel","hitch","dig","flat"]},{"name":"DOUBLE POST","routes":["post","post","dig","curl","check"]},{"name":"YANKEE","routes":["post","over","hitch","curl","check"]}]};
 let pos=cl(input.spot,1,99),down=1,need=Math.min(10,100-pos),duration=0,points=0,defensivePoints=0,extraPossessions=0,kind='period expired',nextSpot=25,snaps=0,punt=null,overtimeWalkoff=false,overtimeOffensiveWalkoff=false;const qbAgentEvidence=[],playerRoleEvidence=[],offensiveEvidence=[],playLog=[],kickoffRestarts=[],overtimePeriods=[];
 // Postseason plays that run past a period boundary finish their down
 // but cannot burn time in the next period. Continue the actual drive.
 const carryOT=input.opponentOvertime===true&&input.opponentOvertimePostseason===true&&input.quarter===4&&input.available===input.seconds&&Number.isSafeInteger(input.available)&&input.available>0;
 let periodLimit=input.available;
 const period=()=>{if(carryOT)return {q:4,sec:Math.max(0,periodLimit-duration)};let q=input.quarter,sec=input.seconds-duration;while(sec<=0&&q<4){q++;sec+=900;}return {q,sec:Math.max(0,sec)};};
 const spend=v=>{duration+=Math.min(Math.max(0,periodLimit-duration),Math.ceil(v));};
 const continueOTPeriod=()=>{if(!carryOT||duration!==periodLimit||snaps>=65)return false;overtimePeriods.push({afterSnap:snaps,elapsed:duration,spot:pos,down,need});periodLimit+=900;return true;};
 while(duration<periodLimit&&snaps<65){
  const {q,sec}=period(),lead=input.lead-defensivePoints,late=q===4&&sec<300,runRate=late&&lead>0?.73:late&&lead<0?.22:need<=2?cl(input.runRate+.15,.4,.72):need>=8?cl(input.runRate-.15,.16,.48):input.runRate;
  if(down===4){const legacyGo=need<=2&&pos>=45&&pos<75&&r()<.31||late&&lead<0&&r()<.65,go=legacyGo||(!input.opponentOvertime&&finalFourthMustContinue(q,sec,lead,pos));if(!go){spend(5);if(pos>=58){points=r()<cl(.96-Math.max(0,82-pos)*.015,.15,.96)?3:0;kind=points?'score / kickoff':'missed field goal';nextSpot=points?25:cl(100-pos+7,20,99);}else{kind='punt';const u=r();punt=puntModel?samplePuntPlacement(pos,u):null;nextSpot=punt?.receivingSpot??receivingSpot(pos,Math.round(35+u*15));}break;}}
  const rushing=r()<runRate,context=opponentQBContext(down,need,pos,late,lead),action=rushing?null:opponentQBDecision(qb,context,r),policy=action==='quick'?'quick':action==='deep'?'vertical':'balanced',scheme=schemes[Math.floor(r()*schemes.length)],nr=scheme==='Cover 0 blitz'?6:4,dir=r()<.5?-1:1,runName=calls[Math.floor(r()*calls.length)],passConcept=rushing?null:cpuCoachPassMenus[policy][Math.floor(r()*cpuCoachPassMenus[policy].length)],routes=rushing?['slant','quickout','hitch','slant','check']:passConcept.routes.slice(),room=100-pos;
  // Explicit experiment only. One eligible option route, selected without consuming the drive RNG or observing coverage.
  const receiverCoordination=input.receiverCoordination==='shared-option-v1'&&!rushing;
  const optionSlots=!rushing&&(input.cpuOptionRoutes===true||receiverCoordination)&&input.offensiveLearning?input.offensiveLearning.receivers.slice(0,4).map((p,i)=>p&&['WR','TE'].includes(p.pos)?i:-1).filter(i=>i>=0):[],optionSlot=optionSlots.length?optionSlots[hash32(input.seed+':option:'+snaps)%optionSlots.length]:-1;if(optionSlot>=0)routes[optionSlot]=receiverCoordination?'option-short':'option';
  // These are the visible pre-snap front positions used by pressureAlignment for these six schemes.
  const front=Array.from({length:nr},(_,i)=>({x:(i-(nr-1)/2)*3.5,z:2})),signal=!rushing&&coordination?coordinatedProtection(front,!!input.offensiveLearning?.receivers?.[4]?.id):null;
  const v={s:['CPU',['','1st','2nd','3rd','4th'][down],need,pos,scheme==='Cover 0 blitz'?2:3.4,scheme,routes.map((name,i)=>routeFor(name,[-23,-10,8,23,4][i],i===4?-5:i===1||i===2?-1.5:0,i===4?1:i<2?1:-1,need,room,i)),coverageLayout(scheme,nr)],scenarioInfo:{variant:Math.floor(r()*6),rush:nr,defensiveTraits:input.defensiveTraits?.[scheme]||null,hybridRunReads:input.hybridRunReads===true,hybridTrenches:input.hybridTrenches===true,hybridReceiverReads:input.hybridReceiverReads===true,blockRecognition:input.blockRecognition},seedPlay:hash32(input.seed+':physics:'+snaps),hot:optionSlot>=0?{[optionSlot]:'OPTION'}:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'CPU',PROFILES:{CPU:input.qbProfile},RECEIVERS:input.receivers,protection:signal?{slide:signal.slide,extra:signal.extra}:{slide:0,extra:0},coordination:signal?coordination:null,defensiveCoordination,rushCoordination,pocketDiagnostics:input.pocketDiagnostics===true,passStyle:rushing?'rpo':'standard',calledRun:rushing?{name:runName,...runConcepts[runName],dir}:null,aud:0,protectionChanged:!!signal&&(signal.slide!==0||signal.extra!==0),blockRatings:input.blockRatings,offensiveLearning:input.offensiveLearning,cpuDefensiveLearning:input.cpuDefensiveLearning===true,recordInterceptionCredit:input.recordInterceptionCredit===true,recordDeflectionCredit:input.recordDeflectionCredit===true,recordTackleCredit:input.recordTackleCredit===true,recordSackCredit:input.recordSackCredit===true,sharedOptionSlot:receiverCoordination?optionSlot:-1,opponentPressure:1,campaign:true,calibrationLeague:input.calibration?.league||null};
  const delay=rng(hash32(input.seed+':read-time:'+snaps))(),selectedPolicy=!rushing&&input.timingExperiment?(delay<.07?'hold':delay<.23?'late':policy):policy;const treatment=!rushing&&qbModel?{timing:{processing:rating(qb?.processing),recognition:rating(qb?.recognition)},...(qbModel==='observed-pressure-v1'?{readModel:'observed-risk-v1',releaseModel:'windup-traits-v1'}:{}),diagnostics:true}:{};const e=calculateSimulation(v,rushing?{kind:'agent-run'}:{kind:'agent-snap',policy:selectedPolicy,...treatment,...(pocketModel?{escapeModel:pocketModel}:{})});if(!Number.isFinite(e.gain)||!Number.isFinite(e.end))throw Error('Invalid physical snap');
  const result=e.result,gain=result==='INTERCEPTION'?0:Math.round(e.gain),deadReason=e.deadReason||'TACKLED';playLog.push({spot:pos,down,need,scheme,call:rushing?runName:selectedPolicy,...(passConcept?{concept:passConcept.name}:{}),result,gain,end:e.end,deadReason,...(!rushing&&input.recordPassingCredit===true&&['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','THROW AWAY'].includes(result)?{passingCredit:{qbId:input.qb?.id??null,target:['COMPLETE','INCOMPLETE','INTERCEPTION'].includes(result)?e.target??null:null}}:{}),...(input.recordTackleCredit===true?{terminalTackle:e.terminalTackle??null}:{}),...(input.recordInterceptionCredit===true&&result==='INTERCEPTION'?{interceptionCredit:e.interceptionCredit??null}:{}),...(input.recordSackCredit===true&&result==='SACK'?{sackCredit:e.sackCredit??null}:{}),...(!rushing&&input.recordDeflectionCredit===true&&['COMPLETE','INCOMPLETE','INTERCEPTION','THROW AWAY'].includes(result)?{firstDeflection:e.firstDeflection}:{}),...(signal?{coordination:signal}:{}),...(receiverCoordination&&optionSlot>=0?{receiverSignal:{slot:optionSlot,stem:'short-option',targeted:e.target===optionSlot}}:{}),...(!rushing&&pocketModel?{pocket:{escapeAt:e.escapeAt,escapeSide:e.escapeSide,...(input.pocketDiagnostics===true?{trace:e.escapeTrace}: {})}}:{}),...(input.qbDiagnostics===true&&!rushing?{qb:{release:e.release??null,decisionTime:e.decisionTime??null,sackPhase:e.sackPhase??null,target:e.target??null,passType:e.passType??null,contactTime:e.contactTime??null}}:{})});for(const v of e.playerRoleEvidence||[])playerRoleEvidence.push({...v,snapId:input.seed+':'+snaps});for(const v of e.offensiveEvidence||[])offensiveEvidence.push({...v,snapId:input.seed+':'+snaps});snaps++;
  if(action&&qb?.id){const success=gain>=need||(down===1&&gain>=need*.4)||(down===2&&gain>=need*.6),reward=result==='INTERCEPTION'?0:result==='SACK'?.12:result==='COMPLETE'?cl(.30+.30*Number(success)+.025*Math.min(gain,16)+.12*Number(pos+gain>=100),0,1):.25;qbAgentEvidence.push({team,playerId:qb.id,context,action,reward,result,gain,snapId:input.seed+':'+(snaps-1)});}
  spend(Math.max(1,e.end));if(result==='INTERCEPTION'){if(e.returnTD){
    // In overtime the user has already had their possession. A decisive
    // defensive touchdown ends at the return, without a Try or kickoff.
    if(input.opponentOvertime){defensivePoints+=6;overtimeWalkoff=true;kind='turnover';nextSpot=cl(100-pos-Math.round(e.returnEndZ||0),1,99);break;}
    defensivePoints+=7;extraPossessions++;pos=25;down=1;need=10;spend(5);
    // The user's defense scored; the CPU is the receiving offense again.
    // Only record a placement when a real following scrimmage snap can occur.
    if(kickoffModel&&!input.opponentOvertime&&duration<input.available&&snaps<65){
     const receipt=sampleKickoffPlacement(rng(hash32(input.seed+':cpu-pick-six-kickoff:'+snaps))());
     pos=receipt.receivingSpot;need=Math.min(10,100-pos);kickoffRestarts.push({afterSnap:snaps,...receipt});
    }
    continue;}kind='turnover';nextSpot=deadReason==='TOUCHBACK'?20:cl(100-pos-Math.round(e.returnEndZ||0),1,99);break;}
  if(pos+gain>=100){overtimeOffensiveWalkoff=input.opponentOvertime===true&&Number.isFinite(input.lead)&&input.lead+6>0;points=overtimeOffensiveWalkoff?6:7;kind=overtimeOffensiveWalkoff?'walkoff touchdown':'score / kickoff';nextSpot=25;break;}if(pos+gain<=0){kind='safety';nextSpot=35;break;}
  pos=cl(pos+gain,1,99);if(gain>=need){down=1;need=Math.min(10,100-pos);}else{down++;need=Math.min(100-pos,Math.max(1,need-gain));}if(down>4){kind='turnover on downs';nextSpot=100-pos;break;}
  if(continueOTPeriod())continue;
  const after=period();if(after.q===q&&!([2,4].includes(q)&&sec>120&&after.sec<=120)){
   const burn=betweenPlayBurn({result,deadReason,clockPolicy:late&&lead<0?'hurry':'normal'},q,after.sec,lead,0,hash32(input.seed+':opp:'+snaps),input.neutralPace).burn;
   if(opponentMustStopClock(q,after.sec,lead,burn,timeoutRemaining)){timeoutRemaining--;timeoutEvents.push({snap:snaps,quarter:q,seconds:after.sec,lead,savedSeconds:burn});}else spend(burn);
  }
  continueOTPeriod();
 }
 const continuingKickoff=kind==='score / kickoff'&&(input.opponentOvertime?Number.isFinite(input.lead)&&input.lead+points===0&&(duration<input.available||input.opponentOvertimePostseason===true):duration<input.available);
 const kickoff=kickoffModel&&continuingKickoff?sampleKickoffPlacement(rng(hash32(input.seed+':cpu-score-kickoff'))()):null;
 if(kickoff)nextSpot=kickoff.receivingSpot;
 return {duration,points,defensivePoints,extraPossessions,nextSpot,kind,snaps,end:pos,playerRoleEvidence,qbAgentEvidence,playLog,...(overtimeWalkoff?{overtimeWalkoff:true}:{}),...(overtimeOffensiveWalkoff?{overtimeOffensiveWalkoff:true}:{}),...(overtimePeriods.length?{overtimePeriods}:{}),...(kickoff?{kickoff}:{}),...(kickoffRestarts.length?{kickoffRestarts}:{}),...(input.offensiveLearning?{offensiveEvidence}:{}),source:'physics',...(punt?{punt}:{}),...(timeoutStart!==null?{opponentTimeoutReceipt:{schema:1,start:timeoutStart,remaining:timeoutRemaining,events:timeoutEvents}}:{})};
}
function packSimulation(result){
 const keys=['rx','cv','ru','ol'],counts=keys.map(k=>result.sim[0][k].length),stride=counts.reduce((n,x)=>n+x*2,0),frames=new Float64Array(result.sim.length*stride);
 let at=0;for(const f of result.sim)for(const key of keys)for(const p of f[key]){frames[at++]=p.x;frames[at++]=p.z;}
 return {frames,counts,length:result.sim.length,limit:result.limit,contactTime:result.contactTime,contactRusher:result.contactRusher??null};
}
function unpackSimulation(timeline){
 const {frames,counts,length}=timeline||{},keys=['rx','cv','ru','ol'];
 if(!(frames instanceof Float64Array)||!Array.isArray(counts)||counts.length!==4||counts[0]!==5||counts[3]!==5||counts[1]+counts[2]!==11||length!==721||frames.length!==length*42)throw Error('Invalid timeline');
 let at=0,out=[];for(let i=0;i<length;i++){let f={};for(let j=0;j<4;j++){f[keys[j]]=[];for(let k=0;k<counts[j];k++){let x=frames[at++],z=frames[at++];if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Invalid coordinate');f[keys[j]].push({x,z});}}out.push(f);}return out;
}
if(typeof self!=='undefined'&&typeof self.postMessage==='function'&&typeof document==='undefined')self.onmessage=event=>{
 const {id,input,job}=event.data||{};
 try{const started=performance.now(),computed=job?.kind==='opponent-drive'?simulateOpponentDrive(input):calculateSimulation(input,job),result=job?computed:packSimulation(computed);self.postMessage({id,ok:true,result,computeMs:performance.now()-started},job?[]:[result.frames.buffer]);}catch(error){self.postMessage({id,ok:false,error:String(error?.message||error)});}
};
if(typeof module!=='undefined')module.exports={calculateSimulation,packSimulation,simulateOpponentDrive,contactSkillSnapshot,individualContactOdds,coordinatedProtection,coordinatedZoneAssignments,coordinatedRushLanes,coordinatedRushTarget,viablePocketOutlet,saferPocketEscapeLane,sharedOptionReadBonus};
