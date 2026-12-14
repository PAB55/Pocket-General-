'use strict';
// Synthetic policy drives actual engine and clock functions; no DOM, no empirical claim.
const fs=require('node:fs'), path=require('node:path');
function validateSource(source, adaptive=false, franchise=false) {
 const lines=source.split('\n');
 const cut=(a,b)=>{const i=lines.findIndex(x=>x.startsWith(a)),j=lines.findIndex((x,k)=>k>i&&x.startsWith(b));if(i<0||j<0)throw Error('Missing section '+a+' '+b);return lines.slice(i,j).join('\n')};
 const get=n=>{const i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error('Missing '+n);if(lines[i].endsWith('}'))return lines[i];const j=lines.findIndex((x,k)=>k>i&&x.startsWith('}'));if(j<0)throw Error('Unterminated '+n);return lines.slice(i,j+1).join('\n')};
 for(const m of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new Function(m[1]);
 const parts=[get('manScheme'),get('deepCount'),get('deepRole'),get('modeledRole'),get('initialCoverageDepth'),get('coverageLayout'),get('routeFor'),get('noise'),get('plan'),get('copyFrame'),cut('function routeStep','function frameAt'),get('frameAt'),get('samplePosition'),get('leadThrow'),get('ballAt'),get('passReactions'),get('capturePlayers'),get('passContactOdds'),get('releaseAccuracy'),get('receiverCatchChance'),get('resolvePassFlight'),get('visibleBall'),get('tackleContact'),get('runPlayGrade'),get('runAfterCatch'),get('flightSample'),get('interpolateFrame'),get('decisionState'),get('lane'),get('motionDefenseTarget'),get('hash32'),get('rng'),get('blankStats'),get('makeCamp'),get('balanceLeagueHome'),get('leagueCalendar'),get('ensureLeague'),get('leagueFixture'),get('opponent'),get('opponentIdentity'),get('rosterDefense'),get('gameRegulation'),get('consumeGameTime'),get('receivingSpot'),get('runningClockAfter'),get('betweenPlayBurn'),get('opponentPossession'),get('finishRegulation'),get('regulationRemaining'),get('transitionGame'),get('transitionOT'),get('transitionGameCore'),get('lastCampaignGame'),get('recordStats'),get('gameRating'),get('runInterception'),get('rosterQB'),get('rosterReceiver'),get('rosterBlock'),get('rosterOL'),get('rosterStarters'),get('newFranchisePlayer')];
 const pre="const clubs=['BUF','MIA','NE','NYJ','BAL','CIN','CLE','PIT','HOU','IND','JAX','TEN','DEN','KC','LV','LAC','DAL','NYG','PHI','WAS','CHI','DET','GB','MIN','ATL','CAR','NO','TB','ARI','LAR','SF','SEA'];const leagueDivision=team=>Math.floor(clubs.indexOf(team)/4);let aud=0;const meshTime=at=>{for(let j=Math.ceil(Math.max(.35,at)/DT);j*DT<=Math.min(.85,limit);j++){let v=j*DT;if(dist(frameAt(v).rx[4],qb(v))<=1.25)return v}return null};const footballReadValue=e=>e.decisionValue||0;const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),ids=['X','H','Y','Z','RB'],goal=()=>100-s[3],man=()=>manScheme(s[5]),isCampaign=()=>franchise,bdbLiveAt=()=>false,bdbUnchanged=()=>false,calibrationTeam=()=>null;let s,scenarioInfo,sim=[],DT=1/60,seedPlay=1,hot={},eyes=[],extended=false,ex=0,side=0,mir=1,preState=null,motionLog=[],difficulty=1.13,selectedQB='Generic',PROFILES={Generic:[2.8,15,8,0,90,1,7.2]},RECEIVERS=Array.from({length:5},(_,i)=>[ids[i],3,65,8,0,i===4?9.2:i===2?8.7:9.5]),limit=8,t=0,snapCalibration=null,camp=null;const rosterAttrs={QB:['accuracy','arm','mobility'],WR:['hands','speed','route'],TE:['hands','speed','route'],RB:['hands','speed','route'],LT:['block'],LG:['block'],C:['block'],RG:['block'],RT:['block']},ensureRoster=c=>c,overall=p=>Object.values(p.attrs).reduce((a,b)=>a+b,0)/Object.keys(p.attrs).length;";
 const main=function(adaptive,franchise){
 const games=[],schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
 for(let g=0;g<12;g++){
  let c=makeCamp('season',g+1,[],'BUF'),state={spot:25,down:1,need:10},n=0,r=rng(hash32('fullgame:'+g));
  if(franchise){camp=c;c.roster=['QB','WR','WR','TE','WR','RB','LT','LG','C','RG','RT'].map((pos,i)=>newFranchisePlayer(c,pos,i,false,73+Math.floor(rng(hash32(c.team+':'+i))()*12)));c.depth=c.roster.map(p=>p.id);PROFILES.Generic=rosterQB(c,[2.8,15,8,0,90,1,7.2]);let pool=c.roster.slice(1,6);RECEIVERS=pool.map((p,i)=>rosterReceiver(p,[ids[i],3,65,8,0,i===4?9.2:i===2?8.7:9.5]));}
  let rushing=[],scrambles=[],broken=0;
  while(!c.pending&&n<220){
   let spot=state.spot,room=100-spot,need=state.need,scheme=schemes[Math.floor(r()*schemes.length)],nr=scheme==='Cover 0 blitz'?6:4,concepts=[['go','dig','cross','hitch','flat'],['slant','out','cross','hitch','flat'],['post','seam','dig','curl','check'],['go','corner','cross','out','swing']],types=concepts[Math.floor(r()*concepts.length)];
   s=['TEST',['','1st','2nd','3rd','4th'][state.down],need,spot,3.4,scheme,types.map((name,i)=>routeFor(name,[-23,-10,8,23,4][i],i===4?-5:i===1||i===2?-1.5:0,i===4?1:i<2?1:-1,need,room,i)),coverageLayout(scheme,nr)];scenarioInfo={variant:Math.floor(r()*6),rush:nr};seedPlay=hash32(g+':'+n);extended=false;side=0;
   let e={i:-1,gain:0,score:0,end:5},roll=r(),run=roll<.38&&state.down<4;
   if(state.down===4&&!(need<=2&&spot>=45&&spot<65&&r()<.3)){e.result=spot>=60?'FIELD GOAL':'PUNT';e.good=e.result==='FIELD GOAL'&&r()<cl(.55+(spot-60)*.014,.55,.96);}
   else{
    let recognize=adaptive&&(adaptive!=='imperfect'||rng(hash32(g+':recognition:'+n))()<.78),hesitate=adaptive==='imperfect'&&rng(hash32(g+':hesitation:'+n))()<.22;passStyle=run?'rpo':'standard';protection={slide:0,extra:recognize&&!run&&nr>=6?1:0};buildSim();
    if(run&&meshTime(0)!==null){e.result='HANDOFF';e.end=meshTime(0);runAfterCatch(e);}
    else {let draw=r(),at=recognize?(nr>=6?.78+draw*.66:1.10+draw*1.35):1.25+draw*1.7;if(hesitate)at+=.35+r()*.50;if(at>=limit){e.result='SACK';e.gain=Math.round(qb(limit).z);e.end=limit;}else{
     if(franchise&&rng(hash32(g+':scramble:'+n))()<.10){e=runAfterCatch({i:-1,result:'SCRAMBLE',gain:0,end:at});}else{let f=frameAt(at),i=f.rx.map((p,j)=>({j,v:Math.min(...f.cv.map(d=>dist(p,d)))-Math.max(0,p.z-need-8)*.09+(r()-.5)*2.5})).filter(p=>!isBlocker(p.j)).sort((a,b)=>b.v-a.v)[0].j;
     let type=f.rx[i].z>17?'lob':f.rx[i].z>8?'touch':'bullet',from=qb(at),aim=leadThrow(from,type,at,time=>route(i,time),PROFILES[selectedQB][5],room+8);
     e=resolvePassFlight({i,type,release:at,from,...aim,pressure:pocketSpace(at),reactions:passReactions(at,aim.travel,aim.target)});if(e.result==='COMPLETE')runAfterCatch(e);else if(e.result==='INTERCEPTION')runInterception(e);Object.assign(e,{score:0,sep:e.actualSeparation??2,read:0,timing:0,pass:0,eyeScore:0,chains:0});}}}
   }
   e.gain=Math.round(e.gain);if(e.result==='HANDOFF')rushing.push(e.gain);if(e.result==='SCRAMBLE')scrambles.push(e.gain);broken+=e.brokenTackles||0;e.clockPolicy='normal';recordStats(c.gameStats,e);let end=['FIELD GOAL','PUNT','INTERCEPTION'].includes(e.result)||e.deadReason==='SAFETY'||e.gain>=room||state.down===4&&e.gain<need;
   state=transitionGame(c,e,state,end,hash32(g+':clock:'+n));n++;if(!c.pending&&(!Number.isInteger(state.down)||state.down<1||state.down>4||state.spot<1||state.spot>99||state.need<1||state.need>100-state.spot))throw Error('Bad state '+JSON.stringify(state));if(c.offenseSeconds+c.defenseSeconds>4200)throw Error('Clock overflow');
  }
  if(!c.pending||n>=220)throw Error('Game failed to finish');if(c.offenseSeconds+c.defenseSeconds<3600||(!c.ot&&c.offenseSeconds+c.defenseSeconds!==3600))throw Error('Clock reconciliation');let a=c.gameStats;games.push({score:c.points,opp:c.defPoints,offSnaps:a.scrimmageSnaps,oppSnaps:c.opponentSnaps,attempts:a.attempts,completions:a.completions,passYds:a.passYds,rushYds:a.rushYds,rushAtt:a.rushAtt,td:a.td,picks:a.picks,sacks:a.sacks,clock:c.offenseSeconds+c.defenseSeconds,rushing,scrambles,broken});
 }
 return games;
 };
 return new Function('adaptive','franchise',pre+parts.join('\n')+'\nreturn ('+main.toString()+')(adaptive,franchise)')(adaptive,franchise);
}


console.log(JSON.stringify(validateSource(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),process.argv.includes('--imperfect')?'imperfect':process.argv.includes('--adaptive'),process.argv.includes('--franchise')),null,2));
