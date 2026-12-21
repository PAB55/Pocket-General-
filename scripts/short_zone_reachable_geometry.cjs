'use strict';
// Frozen offline alternative. Change only the post-release underneath target.
// No possession, contact probability, RNG, catch routine or other physics edits.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),Module=require('node:module');
const worker=path.resolve(__dirname,'../engine/simulation-worker.js'),raw=fs.readFileSync(worker,'utf8');
function replace(s,a,b){assert.equal(s.split(a).length,2,a);return s.replace(a,b);}
const start='function resolvePassFlight(e,forecast=false){';
const pursuit='target=ballAt(e,Math.min(e.travel,seen+lead));v=react.speed;';
const helpers=`
 const releaseFrame=frameAt(e.release);
 const releaseWasOpen=!extended&&e.pressure>=2.5&&!man()&&!scenarioInfo?.tracking&&e.type!=='bullet'&&e.target.z>=0&&e.target.z<=18&&
  releaseFrame.cv.concat(releaseFrame.ru).every(d=>dist(d,releaseFrame.rx[e.i])>=3);
 const leverageRoute=releaseWasOpen?releaseFrame.cv.map((p,i)=>{
  if(deepRole(s[5],i,releaseFrame.cv.length)||modeledRole(s[5],i,releaseFrame.cv.length))return -1;
  return releaseFrame.rx.map((r,j)=>({j,gap:dist(r,p)})).filter(r=>availableReceiver(r.j,e.release)).sort((a,b)=>a.gap-b.gap||a.j-b.j)[0]?.j??-1;
 }):null;
`;
const replacement=`
    if(leverageRoute?.[i]>=0&&!deflection){
     // Hold the nominal relative assignment around an observed route, without
     // knowing the throw's receiver. Keep the closest release threat fixed.
     const r=leverageRoute[i],obs=Math.max(0,k-Math.ceil(.09/DT)),prev=Math.max(0,obs-1),lag=(k-obs)*DT;
     const o=frames[obs].rx[r],older=frames[prev].rx[r],nominal=frameAt(e.release+obs*DT);
     const advance=(lag+DT)/Math.max(DT,(obs-prev)*DT);
     target=P(cl(o.x+nominal.cv[i].x-nominal.rx[r].x+(o.x-older.x)*advance,-26.3,26.3),
      cl(o.z+nominal.cv[i].z-nominal.rx[r].z+(o.z-older.z)*advance,-s[3]-9.8,goal()+8));

     // Solve the existing catch-height envelope from the delayed ball samples.
     // Pursue the earliest in-bounds projected point our current momentum and
     // unchanged turn acceleration could actually reach within normal contact.
     const now=obs*DT,before=Math.max(0,now-.08),span=now-before;
     let hit=null;
     if(span>=DT){
      const a=visibleBall(e,now),b=visibleBall(e,before),g=10.72;
      const vx=(a.p.x-b.p.x)/span,vz=(a.p.z-b.p.z)/span,up=(a.height-b.height)/span-g*span/2;
      const descending=h=>{const d=up*up+2*g*(a.height-h);return d>=0?(up+Math.sqrt(d))/g:NaN};
      const enter=descending(3.05),leave=descending(.35);
      const first=Math.max(1,Math.ceil(((Number.isFinite(enter)?enter:0)-lag)/DT-1e-9));
      const last=Math.floor((leave-lag)/DT+1e-9);
      for(let j=first;j<=last;j++){
       const t=j*DT,h=t+lag,px=a.p.x+vx*h,pz=a.p.z+vz*h;
       if(Math.abs(px)>26.67||pz>goal()+10||pz<-s[3]-10)continue;
       const aim=P(px,pz),d=dist(p,aim),initial=cl((p.vx*(px-p.x)+p.vz*(pz-p.z))/Math.max(1e-9,d),-v,v);
       const acceleration=18*defenderTurnFactor(p,aim),ramp=cl((v-initial)/acceleration,0,t);
       const reach=Math.max(0,initial*ramp+.5*acceleration*ramp*ramp+v*(t-ramp));
       if(d<=reach+1.05){hit={aim,t,margin:reach+1.05-d};break;}
      }
     }
     if(hit)target=hit.aim;
     if(e.captureCatchAttempt&&!forecast){
      const g=e.geometryMovement??={holds:0,breaks:0,marginSum:0,leadTimeSum:0};
      if(hit){g.breaks++;g.marginSum+=hit.margin;g.leadTimeSum+=hit.t}else g.holds++;
     }
    }
`;
const candidate=replace(replace(raw,start,start+'\n'+helpers),pursuit,pursuit+replacement);
function trace(s){
 const anchor='contactOpportunities.push({defender:d.i,rusher:d.rusher,pickChance:odds.pick,tipChance:odds.tip,outcome:roll<odds.pick?\'pick\':roll<odds.pick+odds.tip?\'tip\':\'miss\'});';
 s=replace(s,anchor,anchor+`
 if(e.captureCatchAttempt&&!d.rusher){
  const older=frames[k-2]?.cv[d.i],prior=frames[k-1]?.cv[d.i];
  const d0=visibleBall(e,elapsed-2*DT).p,d1=visibleBall(e,elapsed-DT).p;
  const dx=ball.x-d0.x,dz=ball.z-d0.z,len=Math.hypot(dx,dz)||1;
  const lateral=Math.abs(d.p.vx*dz-d.p.vz*dx)/len;
  const setup=older&&prior?cl((2.15-Math.max(dist(older,d0),dist(prior,d1)))/.90,0,1):0;
  const chest=Math.min(cl((z-.70)/.50,0,1),cl((2.80-z)/.80,0,1));
  const balance=cl((7.5-lateral)/4,0,1),clean=cl((.95-d.d)/.55,0,1);
  contactOpportunities.at(-1).body={elapsed,bodyGap:d.d,height:z,lateral,receiverReach:wrReach,
   lateralAlongVelocity:(d.p.vx*dx+d.p.vz*dz)/len,factors:[setup,chest,balance,clean]};
 }
 `);
 return replace(s,'actualAttempt:actual.catchAttempt??null','actualAttempt:actual.catchAttempt??null,geometryMovement:actual.geometryMovement??null');
}
function load(s){const m=new Module(worker,module);m.filename=worker;m.paths=module.paths;m._compile(trace(s),worker);return m.exports.calculateSimulation;}
const baseline=load(raw),test=load(candidate),pristine=require(worker).calculateSimulation;
const strip=u=>{const {geometryMovement,...d}=u.diagnostics;return {...u,evidence:u.evidence.map(({body,...v})=>v),diagnostics:d};};
function add(g,a,b){if(a===b)return;const k=a+' → '+b;g[k]=(g[k]??0)+1;}
for(const file of process.argv.slice(2)){
 const inputs=JSON.parse(fs.readFileSync(file,'utf8'));
 const out={file,fixtures:inputs.length,choices:0,exact:0,eligible:0,actualMovementChoices:0,
  noFeasibleBreak:0,breaks:0,holds:0,marginSum:0,leadTimeSum:0,transitions:{},wide:{},wideN:0,
  contactPairs:0,pairedCatchAttempts:0,sumArrivalGapDelta:0,sumAttemptTimeDelta:0,positivePicks:0,retainedPositivePicks:0,strongPicks:0,retainedStrongPicks:0,
  newPicks:[],lostWide:[],lostStrong:[]};
 for(const x of inputs)for(const release of [.82,1.19,1.55,2.07]){
  const j={kind:'throw-probe',release,diagnostics:true,evidence:true};
  const r=baseline(x,j),s=test(x,j),p=pristine(x,j);
  assert.deepEqual({...r,candidates:r.candidates.map(strip)},p);
  assert.deepEqual({...r,candidates:undefined},{...s,candidates:undefined});
  for(const [i,a] of r.candidates.entries()){
   const b=s.candidates[i],d=a.diagnostics;
   out.choices++;
   const eligible=!x.extended&&!['Cover 0 blitz','Cover 1','Cover 2 Man','Cover 1 Robber'].includes(x.s[5])&&a.type!=='bullet'&&d.targetDepth>=0&&d.targetDepth<=18&&d.pressure>=2.5&&d.releaseSeparation>=3;
   if(!eligible){assert.deepEqual(a,b);out.exact++;continue;}
   out.eligible++;
   assert.deepEqual([a.receiver,a.type,a.offTarget,d.targetDepth,d.pressure,d.releaseSeparation,d.travel,d.executionChance],[b.receiver,b.type,b.offTarget,b.diagnostics.targetDepth,b.diagnostics.pressure,b.diagnostics.releaseSeparation,b.diagnostics.travel,b.diagnostics.executionChance]);
   for(const k of a.evidence){
    const m=b.evidence.find(x=>x.defender===k.defender&&x.body&&JSON.stringify(x.body)===JSON.stringify(k.body));
    if(!m)continue;
    assert.deepEqual([k.pickChance,k.tipChance,k.outcome],[m.pickChance,m.tipChance,m.outcome]);
    out.contactPairs++;
   }
   const g=b.diagnostics.geometryMovement;
   if(g){
    out.actualMovementChoices++;out.noFeasibleBreak+=+(g.breaks===0);
    for(const k of ['breaks','holds','marginSum','leadTimeSum'])out[k]+=g[k];
   }
   const from=d.actualAttempt,to=b.diagnostics.actualAttempt;
   if(from&&to){
    out.pairedCatchAttempts++;
    out.sumArrivalGapDelta+=to.separation-from.separation;
    out.sumAttemptTimeDelta+=to.elapsed-from.elapsed;
   }
   add(out.transitions,a.result,b.result);
   const info={day:x.day,snap:x.snap,concept:x.s[0],cover:x.s[5],receiver:a.receiver,type:a.type,release,
    baseline:a.result,prototype:b.result,depth:d.targetDepth,releaseGap:d.releaseSeparation,
    arrival:[d.actualAttempt?.separation??null,b.diagnostics.actualAttempt?.separation??null],
    forecastGap:d.forecastAttempt?.separation??null,offTarget:a.offTarget,
    contacts:[a.contact,b.contact],body:b.evidence.find(r=>r.defender===b.contact?.defender&&r.outcome==='pick')?.body??null};
   if(d.forecastAttempt?.separation>=4.5){
    out.wideN++;add(out.wide,a.result,b.result);
    if(a.result==='COMPLETE'&&b.result!=='COMPLETE')out.lostWide.push(info);
   }
   if(b.result==='INTERCEPTION'&&a.result!=='INTERCEPTION')out.newPicks.push(info);
   if(a.result==='INTERCEPTION'){
    const z=a.evidence.find(r=>r.defender===a.contact?.defender&&r.outcome==='pick')?.body;
    if(z?.factors.every(v=>v>0)){out.positivePicks++;out.retainedPositivePicks+=+(b.result==='INTERCEPTION');}
    if(z?.factors.every(v=>v>=.5)&&!z.receiverReach){
     out.strongPicks++;out.retainedStrongPicks+=+(b.result==='INTERCEPTION');
     if(b.result!=='INTERCEPTION')out.lostStrong.push({...info,baselineBody:z});
    }
   }
  }
 }
 console.log(JSON.stringify(out,null,2));
}
