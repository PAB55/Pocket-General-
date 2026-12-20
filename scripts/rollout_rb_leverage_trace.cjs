'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),Module=require('node:module'),path=require('node:path');
const name=require.resolve('../engine/simulation-worker.js'),stock=require(name),raw=fs.readFileSync(name,'utf8');
const needle='diagnostics:{pressure,releaseSeparation:';
assert.equal(raw.split(needle).length,2);
const audit=new Module(name,module);
audit.filename=name;audit.paths=Module._nodeModulePaths(path.dirname(name));
audit._compile(raw.replace(needle,`diagnostics:{auditLane:(()=>{
 const compact=(frame,j)=>{
  const r=frame.rx[i],d=frame.cv.concat(frame.ru)[j];
  return {receiver:[r.x,r.z],defender:[d.x,d.z],gap:dist(r,d),rollSideLeverage:(d.x-r.x)*side};
 };
 const a=forecast.catchAttempt,start=forecast.airFrames[0],arrival=a?forecast.airFrames[Math.round(a.elapsed/DT)]:null;
 const nearest=frame=>frame.cv.concat(frame.ru).map((d,j)=>[j,dist(d,frame.rx[i])]).sort((a,b)=>a[1]-b[1])[0][0];
 const j=arrival?nearest(arrival):nearest(start);
 const origin=extended?sim[Math.min(sim.length-1,Math.floor(ex/DT))]:null;
 const role=origin?rolloutRolesAt(origin,scenarioInfo?.playerRollout===true,null)[i]??null:null;
 return {role,breakDelay:origin?scrambleBreakDelay(i,null):null,receiver:i,from,qbSide:side,arrivalSeconds:a?.elapsed??null,arrivalDefender:j,
  release:compact(start,j),arrive:arrival?compact(arrival,j):null,defenderAtRelease:nearest(start)};
 })(),pressure,releaseSeparation:`),name);
const worker=audit.exports;
function scan(cases){
 const examples=[],groups={};let parity=false;
 for(const x of cases){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended)continue;
  const shell=x.s[5],scheme=/^Cover [01](?:\b| )|2 Man/.test(shell)?'man-like':'other looks';
  for(const ex of [1.10,1.55])for(const delay of [.25,.55]){
   const release=+(ex+delay).toFixed(2),job={kind:'throw-probe',release,diagnostics:true};
   const pocket=worker.calculateSimulation(x,job);
   if(!parity&&pocket.available){
    const strip=({diagnostics:{auditLane,...diagnostics},...rest})=>({...rest,diagnostics});
    assert.deepEqual({...pocket,candidates:pocket.candidates.map(strip)},stock.calculateSimulation(x,job));
    parity=true;
   }
   if(!pocket.available)continue;
   const fixed=(Math.floor(x.snap/4)+(Number.isInteger(x.day)?x.day:0))%2===0?1:-1;
   for(const launchSide of [fixed,-fixed]){
    const variant=launchSide===fixed?'original side':'opposite side';
    const result=worker.calculateSimulation({...x,extended:true,ex,side:launchSide,scenarioInfo:{...x.scenarioInfo,playerRollout:true}},job);
    if(!result.available)continue;
    const choices=new Map(result.candidates.map(a=>[a.receiver+':'+a.type,a]));
    for(const p of pocket.candidates){
     const r=choices.get(p.receiver+':'+p.type);
     if(!r)continue;
     const d=p.diagnostics,e=r.diagnostics;
     if(!(Math.abs(e.releaseGap-d.releaseGap)<=.50&&Math.abs(e.releaseSeparation-d.releaseSeparation)<=.75&&Math.abs(e.targetDepth-d.targetDepth)<=1.5&&[d,e].every(y=>y.releaseGap>=2.2&&y.releaseSeparation>=3&&y.targetDepth>=0&&y.targetDepth<=18)))continue;
     const a=d.auditLane,b=e.auditLane,transition=a.arrive?.gap>=3&&b.arrive?.gap<3;
     const added=p.result!=='INTERCEPTION'&&r.result==='INTERCEPTION';
     const target=p.receiver===4?'RB':'other receivers';
     const role=b.role??'unassigned';
     const key=[variant,scheme,target,delay].join(' / ');
     const g=groups[key]??={n:0,pairedNominalArrivals:0,windowClosed:0,added:0,lost:0,addedOffTarget:0,rolloutOutlet:0,netArrivalGap:0};
     g.n++;g.added+=+added;g.addedOffTarget+=+(added&&r.offTarget);g.lost+=+(p.result==='INTERCEPTION'&&r.result!=='INTERCEPTION');
     g.rolloutOutlet+=+(role==='outlet');
     if(a.arrive&&b.arrive){g.pairedNominalArrivals++;g.windowClosed+=+transition;g.netArrivalGap+=b.arrive.gap-a.arrive.gap;}
     if(added&&examples.length<60)examples.push({day:x.day,snap:x.snap,concept:x.s[0],shell,target,receiver:p.receiver,type:p.type,delay,ex,variant,launchSide,pocketOutcome:p.result,offTarget:r.offTarget,modeledPick:r.pickRisk,a,b});
    }
   }
  }
 }
 for(const g of Object.values(groups))g.netArrivalGap=g.pairedNominalArrivals?g.netArrivalGap/g.pairedNominalArrivals:null;
 return {inputs:cases.length,groups,parity,examples};
}
for(const file of process.argv.slice(2))console.log(JSON.stringify({file,...scan(JSON.parse(fs.readFileSync(file,'utf8')))}));
