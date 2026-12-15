'use strict';
// Descriptive, policy-conditioned audit. Historical outcomes are never given to the simulator.
const fs=require('node:fs'),path=require('node:path');
function audit(source,workerSource,calibration,packs,profiles,ngs,offset=0,count=180){
 const lines=source.split('\n'),get=n=>{let i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);if(lines[i].endsWith('}'))return lines[i];return lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const {routeFor,coverageLayout,redZoneDepth,hash32,rng}=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+['routeFor','coverageLayout','redZoneDepth','hash32','rng'].map(get).join('\n')+';return {routeFor,coverageLayout,redZoneDepth,hash32,rng}')();
 // Inject an offline-only entry point into the exact production kernel. No change to live jobs.
 const hook=`if(job.kind==='audit'){
  let planned=job.release;
  if(job.adaptive){for(let check=.65;check<=planned;check+=.10){if(check>=job.pocket)break;const seen=frameAt(Math.max(0,check-.12)),q0=qb(Math.max(0,check-.12)),gap=Math.min(...seen.ru.map(d=>dist(d,q0)));const outlet=seen.rx.some(p=>p.z<12&&dist(p,q0)<20&&Math.min(...seen.cv.map(d=>dist(p,d)))>1.25);if(gap<3.25&&outlet||check>=1.15&&scenarioInfo.rush>=6&&outlet){planned=check;break;}}}
  if(job.pocket<=planned&&job.contactTime!=null)return {result:'SACK',release:null,gain:0,end:job.contactTime};
  const at=Math.min(planned,job.pocket-.025),f=frameAt(at),q=qb(at);
  const candidates=f.rx.map((p,i)=>{let sep=Math.min(...f.cv.map(d=>dist(p,d))),depth=p.z,range=dist(q,p),laneClear=Math.min(...f.cv.concat(f.ru).filter(d=>d.z>q.z+1&&d.z<p.z-2).map(d=>{let u=((d.x-q.x)*(p.x-q.x)+(d.z-q.z)*(p.z-q.z))/(range*range||1);return u>0&&u<1?dist(d,P(mix(q.x,p.x,u),mix(q.z,p.z,u))):99;}),99);return {i,sep,depth,laneClear,score:job.adaptive?Math.min(5,sep)*1.25+Math.min(laneClear,3)*.65-Math.abs(depth+Math.min(6,range*.14)-job.depth)*.18-(range>35?2:0):Math.min(5,sep)*1.5+Math.min(18,depth)*.16+Math.min(laneClear,3)*.4-(range>35?1.5:0)};}).sort((a,b)=>b.score-a.score||a.i-b.i);
  const target=candidates[0],type=target.depth>=22&&target.sep>=2?'lob':target.laneClear<1.1&&target.depth>6?'touch':'bullet';
  let e=resolvePassFlight(evaluate(target.i,type,at)),intended=(e.intendedTarget||e.target).z,catchAir=e.result==='COMPLETE'?e.catchPosition.z:null;if(e.result==='COMPLETE')e=runAfterCatch(e);
  return {result:e.result,release:at,gain:e.gain,yac:e.yac??null,sep:e.actualSeparation??null,intended,catchAir,type,offTarget:!!e.offTarget};
 }`;
 const marker="if(job.kind==='reference')";
 if(!workerSource.includes(marker))throw Error('Worker entry point missing');
 const worker=new Function(workerSource.replace(marker,hook+'\n  '+marker)+';return {calculateSimulation,packSimulation}')();
 const eligible=packs.flatMap(p=>p.plays).filter(p=>/\bpass (?:short|deep|incomplete|complete)|\bsacked\b/i.test(p.original?.text||'')&&p.down>=1&&p.down<=4&&p.spot>=1&&p.spot<=99&&p.need>=1&&p.need<=100-p.spot);
 const rows=[...new Map(eligible.map(p=>[p.id,p])).values()].sort((a,b)=>hash32('audit-v1:'+a.id)-hash32('audit-v1:'+b.id)).slice(offset,offset+count);
 if(rows.length!==count)throw Error('Insufficient source situations');
 const schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 2 Man','Cover 0 blitz'],concepts=[['go','dig','cross','hitch','flat'],['slant','out','cross','hitch','flat'],['post','seam','dig','curl','check'],['hitch','corner','seam','go','check'],['go','out','hitch','slant','flat']];
 const round=x=>Number.isFinite(x)?+x.toFixed(5):null,mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 const results=[];
 for(const difficulty of [1,1.13])for(const adaptive of [false,true]){
  const outcomes=[];
  for(let k=0;k<rows.length;k++){
   const row=rows[k],seed=hash32(row.id),r=rng(seed),scheme=schemes[k%schemes.length],rush=scheme==='Cover 0 blitz'?6:4,room=100-row.spot,types=concepts[Math.floor(k/6)%concepts.length];
   const qbName=Object.keys(profiles.qbs).find(name=>profiles.qbTeams[name]===row.offense),qbProfile=profiles.qbs[qbName]||[2.8,15,8,0,90,1,7.2];
   const routes=types.map((name,i)=>routeFor(name,[-23,-10,8,23,4][i],i===4?-5:i===1||i===2?-1.5:0,i===4?1:i<2?1:-1,row.need,room,i));
   const cv=coverageLayout(scheme,rush).map(([x,z])=>[x,Math.max(.8,Math.min(room+6,redZoneDepth(z,room,z>20)))]);
   const input={s:['AUDIT',['','1st','2nd','3rd','4th'][row.down],row.need,row.spot,(rush===6?1.6:2.5)+r()*(rush===6?.7:1.9),scheme,routes,cv],scenarioInfo:{variant:Math.floor(r()*6),rush,defense:row.defense},seedPlay:seed,hot:{},eyes:[],extended:false,ex:0,side:1,mir:k%2?1:-1,preState:null,motionLog:[],difficulty,selectedQB:'Generic',PROFILES:{Generic:qbProfile},RECEIVERS:Array.from({length:5},(_,i)=>['WR',3,75,8,0,i===2?8.7:9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:[],opponentPressure:1,campaign:false,calibrationLeague:calibration.league,calibrationDefense:calibration.teams[row.defense]?.defense||null};
   const sim=worker.calculateSimulation(input),timeline=worker.packSimulation(sim),result=worker.calculateSimulation(input,{kind:'audit',timeline,pocket:sim.limit,contactTime:sim.contactTime,adaptive,depth:qbProfile[2],release:adaptive?Math.max(1.3,Math.min(3.4,qbProfile[0]+[-.4,0,.4][Math.floor(k/6)%3])):[1.75,2.35,2.95][Math.floor(k/6)%3]});
   if(!['SACK','COMPLETE','INCOMPLETE','INTERCEPTION'].includes(result.result))throw Error('Unexpected outcome');
   outcomes.push({...result,id:row.id,scheme,rush});
  }
  const count=x=>outcomes.filter(y=>y.result===x).length,completed=outcomes.filter(y=>y.result==='COMPLETE'),attempts=outcomes.length-count('SACK');
  const metrics={completion:round(count('COMPLETE')/attempts),interception:round(count('INTERCEPTION')/attempts),sack:round(count('SACK')/outcomes.length),complete_gain:round(mean(completed.map(x=>x.gain))),yac:round(mean(completed.map(x=>x.yac).filter(Number.isFinite))),release_seconds:round(mean(outcomes.map(x=>x.release).filter(Number.isFinite))),intended_air_yards:round(mean(outcomes.map(x=>x.intended).filter(Number.isFinite))),completed_air_yards:round(mean(completed.map(x=>x.catchAir).filter(Number.isFinite))),catch_separation:round(mean(completed.map(x=>x.sep).filter(Number.isFinite)))};
  const reference=calibration.league,gaps=Object.fromEntries(['completion','interception','sack','complete_gain'].map(k=>[k,metrics[k]==null?null:round(metrics[k]-reference[k])]));
  const rushBreakdown=[4,6].map(rush=>{const plays=outcomes.filter(x=>x.rush===rush),sacks=plays.filter(x=>x.result==='SACK').length;return {rush,n:plays.length,sacks,sackRate:round(sacks/plays.length)}});
  results.push({difficulty,policy:adaptive?'pressure-aware':'fixed',n:outcomes.length,attempts,rushBreakdown,counts:{complete:count('COMPLETE'),incomplete:count('INCOMPLETE'),interception:count('INTERCEPTION'),sack:count('SACK')},metrics,gaps});
 }
 return {schema:1,sourceWeeks:[13,14],sample:rows.length,offset,reference:{source:calibration.sources[0],plays:calibration.meta.plays,throughWeek:calibration.meta.last_week,league:calibration.league},ngsReference:ngs,policy:'Paired QB policies: fixed release versus pressure-aware early outlet selection and QB profile release/depth preferences. Both use same actual team QB summary (first matching profile, not necessarily historical starter), generic receivers, modeled coverages, and no historical outcome in resolution.',limitations:['Descriptive baseline, not held-out validation; reference pack overlaps source weeks.','Historical situation sample is pass-family only; source description used solely for inclusion.','No play-level tracking, observed target or observed release time. NGS aggregate references are qualified-player summaries; catch-only separation is not like-for-like.','Sack and pass results depend on the scripted QB policy; not human-player rates.','Six-man blitzes are deliberately overrepresented; aggregate sack rates are not directly league-weighted.'],results};
}
module.exports=audit;
if(require.main===module){const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');console.log(JSON.stringify(audit(read('index.html'),read('engine/simulation-worker.js'),JSON.parse(read('data/calibration/2026.json')),['2026-week13.json','2026-week14-a.json','2026-week14-b.json'].map(p=>JSON.parse(read('data/scenarios/'+p))),JSON.parse(read('data/profiles/2026.json')).profile,JSON.parse(read('data/benchmarks/ngs-reference-2026.json')),Number(process.argv[2]||0),Number(process.argv[3]||180)),null,2));}
