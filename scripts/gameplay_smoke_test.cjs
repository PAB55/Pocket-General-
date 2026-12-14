'use strict';
// Deterministic execution of actual inline engine functions, no browser or Actions required.
const fs=require('node:fs'), path=require('node:path');
function validateSource(source) {
 const lines=source.split('\n');
 const cut=(a,b)=>{const i=lines.findIndex(x=>x.startsWith(a)),j=lines.findIndex((x,k)=>k>i&&x.startsWith(b));if(i<0||j<0)throw Error('Missing section '+a+' '+b);return lines.slice(i,j).join('\n')};
 const get=n=>{const i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error('Missing '+n);if(lines[i].endsWith('}'))return lines[i];const j=lines.findIndex((x,k)=>k>i&&x.startsWith('}'));if(j<0)throw Error('Unterminated '+n);return lines.slice(i,j+1).join('\n')};
 for(const m of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new Function(m[1]);
 const parts=[get('manScheme'),get('deepCount'),get('deepRole'),get('modeledRole'),get('initialCoverageDepth'),get('coverageLayout'),get('routeFor'),get('noise'),get('plan'),get('copyFrame'),cut('function routeStep','function frameAt'),get('frameAt'),get('samplePosition'),get('leadThrow'),get('ballAt'),get('passReactions'),get('capturePlayers'),get('passContactOdds'),get('releaseAccuracy'),get('receiverCatchChance'),get('resolvePassFlight'),get('visibleBall'),get('tackleContact'),get('runPlayGrade'),get('runAfterCatch'),get('flightSample'),get('interpolateFrame'),get('decisionState')];
 const pre="const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),ids=['X','H','Y','Z','RB'],goal=()=>100-s[3],man=()=>manScheme(s[5]),isCampaign=()=>false,bdbLiveAt=()=>false,bdbUnchanged=()=>false,calibrationTeam=()=>null;let s,scenarioInfo,sim=[],DT=1/60,seedPlay=1,hot={},eyes=[],extended=false,ex=0,side=0,mir=1,preState=null,motionLog=[],difficulty=1.13,selectedQB='Generic',PROFILES={Generic:[2.8,15,8,0,90,1,7.2]},RECEIVERS=Array.from({length:5},(_,i)=>[ids[i],3,65,8,0,i===4?9.2:i===2?8.7:9.5]),limit=8,t=0,snapCalibration=null,camp=null;";
 const main=function(){
 const outcomes=[],pockets=[],schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
 for(let k=0;k<72;k++){
  let scheme=schemes[k%schemes.length],nr=scheme==='Cover 0 blitz'?6:4,spot=[25,50,75][Math.floor(k/6)%3],room=100-spot,need=Math.min(room,[5,10,15][Math.floor(k/18)%3]),routes=['go','dig','cross','hitch','flat'].map((n,i)=>routeFor(n,[-23,-10,8,23,4][i],i===4?-5:i===1||i===2?-1.5:0,i===4?1:i<2?1:-1,need,room,i));
  s=['TEST','1st',need,spot,3.4,scheme,routes,coverageLayout(scheme,nr)];scenarioInfo={variant:Math.floor(k/6)%6,rush:nr};seedPlay=k+105;extended=false;side=0;buildSim();
  if(sim.some(f=>Object.values(f).some(a=>a.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.z)))))throw Error('Non-finite frames '+k);
  if(sim[0].rx.length+sim[0].ol.length!==10||sim[0].cv.length+sim[0].ru.length!==11)throw Error('Invalid player count '+k);
  if(!(limit>0&&limit<=8))throw Error('Invalid pocket '+k);
  pockets.push(limit);
  let at=Math.min([1.15,1.8,2.2,2.7][Math.floor(k/3)%4],limit-.12);if(at<.4)continue;
  let i=k%5,type=['bullet','touch','lob'][Math.floor(k/6)%3],from=qb(at),aim=leadThrow(from,type,at,time=>route(i,time),1,room+8),e={i,type,release:at,from,...aim,pressure:pocketSpace(at),reactions:passReactions(at,aim.travel,aim.target)};
  const outcome=resolvePassFlight(e);
  if(outcome.result==='COMPLETE')runAfterCatch(outcome);
  if(!Number.isFinite(outcome.gain)||outcome.gain>room||outcome.gain<-spot||outcome.end<at)throw Error('Invalid outcome '+k);
  outcomes.push({result:outcome.result,gain:outcome.gain,yac:outcome.yac||0,travel:aim.travel,td:outcome.result==='COMPLETE'&&outcome.gain===room});
 }
 const complete=outcomes.filter(x=>x.result==='COMPLETE'),n=outcomes.length;
 if(n<60||!complete.length||new Set(outcomes.map(x=>x.result+':'+x.gain)).size<5)throw Error('Insufficient outcome diversity');
 const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 return {scenarios:pockets.length,passes:n,completion_pct:100*complete.length/n,interceptions:outcomes.filter(x=>x.result==='INTERCEPTION').length,touchdowns:complete.filter(x=>x.td).length,yards_per_attempt:mean(outcomes.map(x=>x.gain)),mean_yac:mean(complete.map(x=>x.yac)),max_gain:Math.max(...outcomes.map(x=>x.gain)),mean_pocket_seconds:mean(pockets),distinct_outcomes:new Set(outcomes.map(x=>x.result+':'+x.gain)).size,qualification:'Synthetic smoke test, not representative NFL calibration or browser validation'};
 };
 return new Function(pre+parts.join('\n')+'\nreturn ('+main.toString()+')()')();
}

const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
console.log(JSON.stringify(validateSource(source),null,2));
