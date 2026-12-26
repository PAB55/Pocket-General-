'use strict';
// Paired synthetic coverage scenarios, not observed NFL frequency.
const fs=require('node:fs'),path=require('node:path');
function validateSource(source, adaptive=false, franchise=false) {
 const lines=source.split('\n');
 const cut=(a,b)=>{const i=lines.findIndex(x=>x.startsWith(a)),j=lines.findIndex((x,k)=>k>i&&x.startsWith(b));if(i<0||j<0)throw Error('Missing section '+a+' '+b);return lines.slice(i,j).join('\n')};
 const get=n=>{const i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error('Missing '+n);if(lines[i].endsWith('}'))return lines[i];const j=lines.findIndex((x,k)=>k>i&&x.startsWith('}'));if(j<0)throw Error('Unterminated '+n);return lines.slice(i,j+1).join('\n')};
 for(const m of source.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g))if(m[1].trim())new Function(m[1]);
 const parts=[get('snapShiftKey'),get('sampledShiftActor'),get('readSnapShiftMomentum'),get('manScheme'),get('deepCount'),get('deepRole'),get('modeledRole'),get('initialCoverageDepth'),get('coverageLayout'),get('routeFor'),get('noise'),get('plan'),get('copyFrame'),get('settleReceiverStop'),cut('function routeStep','function frameAt'),get('frameAt'),get('samplePosition'),get('leadThrow'),get('ballAt'),get('passReactions'),get('capturePlayers'),get('passContactOdds'),get('releaseAccuracy'),get('receiverCatchChance'),get('resolvePassFlight'),get('visibleBall'),get('tackleContact'),get('runPlayGrade'),get('runAfterCatch'),get('flightSample'),get('interpolateFrame'),get('decisionState'),get('lane'),get('motionDefenseTarget'),get('hash32'),get('rng'),get('blankStats'),get('makeCamp'),get('balanceLeagueHome'),get('leagueCalendar'),get('ensureLeague'),get('leagueFixture'),get('opponent'),get('opponentIdentity'),get('rosterDefense'),get('gameRegulation'),get('consumeGameTime'),get('receivingSpot'),get('runningClockAfter'),get('betweenPlayBurn'),get('opponentPossession'),get('finishRegulation'),get('regulationRemaining'),get('transitionGame'),get('transitionOT'),get('transitionGameCore'),get('lastCampaignGame'),get('recordStats'),get('gameRating'),get('runInterception'),get('rosterQB'),get('rosterReceiver'),get('rosterBlock'),get('rosterOL'),get('rosterStarters'),get('newFranchisePlayer')];
 const pre="let snapShiftReceipt=null;const clubs=['BUF','MIA','NE','NYJ','BAL','CIN','CLE','PIT','HOU','IND','JAX','TEN','DEN','KC','LV','LAC','DAL','NYG','PHI','WAS','CHI','DET','GB','MIN','ATL','CAR','NO','TB','ARI','LAR','SF','SEA'];const leagueDivision=team=>Math.floor(clubs.indexOf(team)/4);let aud=0;const meshTime=at=>{for(let j=Math.ceil(Math.max(.35,at)/DT);j*DT<=Math.min(.85,limit);j++){let v=j*DT;if(dist(frameAt(v).rx[4],qb(v))<=1.25)return v}return null};const footballReadValue=e=>e.decisionValue||0;const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),ids=['X','H','Y','Z','RB'],goal=()=>100-s[3],man=()=>manScheme(s[5]),isCampaign=()=>franchise,bdbLiveAt=()=>false,bdbUnchanged=()=>false,calibrationTeam=()=>null;let s,scenarioInfo,sim=[],DT=1/60,seedPlay=1,hot={},eyes=[],extended=false,ex=0,side=0,mir=1,preState=null,motionLog=[],difficulty=1.13,selectedQB='Generic',PROFILES={Generic:[2.8,15,8,0,90,1,7.2]},RECEIVERS=Array.from({length:5},(_,i)=>[ids[i],3,65,8,0,i===4?9.2:i===2?8.7:9.5]),limit=8,t=0,snapCalibration=null,camp=null;const rosterAttrs={QB:['accuracy','arm','mobility'],WR:['hands','speed','route'],TE:['hands','speed','route'],RB:['hands','speed','route'],LT:['block'],LG:['block'],C:['block'],RG:['block'],RT:['block'],EDGE:['rush'],DT:['rush'],LB:['defense'],CB:['defense'],S:['defense']},ensureRoster=c=>c,overall=p=>Object.values(p.attrs).reduce((a,b)=>a+b,0)/Object.keys(p.attrs).length;";
 const main=function(adaptive,franchise){
 let results=[];for(let g=0;g<180;g++){
 let scheme=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 2 Man','Cover 0 blitz'][g%6],nr=scheme==='Cover 0 blitz'?6:4,spot=20+(g%3)*10,types=[['go','dig','cross','hitch','flat'],['slant','out','cross','hitch','flat'],['post','seam','dig','curl','check']][Math.floor(g/6)%3];s=['TEST','1st',10,spot,3.4,scheme,types.map((name,i)=>routeFor(name,[-23,-10,8,23,4][i],i===4?-5:i===1||i===2?-1.5:0,i===4?1:i<2?1:-1,10,100-spot,i)),coverageLayout(scheme,nr)];scenarioInfo={variant:g%6,rush:nr};seedPlay=hash32('competitive-scramble:'+g);passStyle='standard';protection={slide:0,extra:nr===6?1:0};
 for(let mobile of [7.2,8.5]){PROFILES.Generic[6]=mobile;preState=null;extended=false;side=0;buildSim();let at=1.35+(g%5)*.23;if(at>=limit)continue;let f=frameAt(at),q=qb(at),dir=pocketEscapeDirection(q,f,true,frameAt(Math.max(0,at-.12)));if(g%2===1){extended=true;ex=at;side=dir;buildSim();at+=.65;if(at>=limit)continue;}let e=runAfterCatch({i:-1,result:'SCRAMBLE',gain:0,end:at});results.push({g,mobile,gain:e.gain,td:e.deadReason==='TOUCHDOWN',broken:e.brokenTackles,scheme,rollout:g%2===1});}
 }return results;
 };
 return new Function('adaptive','franchise',pre+parts.join('\n')+'\nreturn ('+main.toString()+')(adaptive,franchise)')(adaptive,franchise);
}




function verifyScrambles(rows){
 const assert=require('node:assert/strict');
 assert.equal(rows.length,360,'Expected all 180 scenarios at both mobility levels');
 assert.equal(new Set(rows.map(x=>x.g+':'+x.mobile)).size,360);
 for(const x of rows){
  assert(Number.isInteger(x.gain)&&x.gain>=-99&&x.gain<=100,'Invalid yardage');
  assert(Number.isInteger(x.broken)&&x.broken>=0,'Invalid broken-tackle count');
  assert.equal(typeof x.td,'boolean');
 }
 const groups=[];
 for(const mobile of [7.2,8.5])for(const rollout of [false,true]){
  const subset=rows.filter(x=>x.mobile===mobile&&x.rollout===rollout);
  assert.equal(subset.length,90);
  groups.push({mobile,rollout,n:subset.length,ypc:subset.reduce((a,x)=>a+x.gain,0)/subset.length,negative:subset.filter(x=>x.gain<0).length,explosive:subset.filter(x=>x.gain>=20).length});
 }
 // Preserve the mobility distinction; this is a synthetic regression, not an NFL target.
 assert(groups[2].ypc>groups[0].ypc&&groups[3].ypc>groups[1].ypc,'Mobile QB must retain an escape advantage');
 return groups;
}
const rows=validateSource(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),false,false);
const groups=verifyScrambles(rows);
console.log(JSON.stringify(process.argv.includes('--summary')?{cases:rows.length,groups}:rows,null,2));
