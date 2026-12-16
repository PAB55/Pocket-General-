'use strict';
// Cognitive attributes are modeled, not measured NFL ratings.
function audit(source,worker,lab){
 const get=n=>{const a=source.split('\n'),i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const names=['hash32','rng','intelligenceKey','ensureIntelligenceRating','intelligenceRoster','cognitiveRating','newFranchisePlayer','overall','upgradeCost','upgradePlayer'];
 const rosterDecl=source.split('\n').find(l=>l.startsWith('const rosterAttrs='));
 const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+rosterDecl+names.map(get).join('\n')+';return {'+names.join(',')+'}')();
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 let roster=0,migration=0,upgrade=0,neutral=0,rbChanged=0,lbChanged=0;
 for(const pos of ['QB','WR','TE','RB','LT','LG','C','RG','RT','EDGE','DT','LB','CB','S'])for(let i=0;i<8;i++){
  const p=api.newFranchisePlayer({team:'BUF',year:1},pos,i),key=api.intelligenceKey(pos),copy=JSON.parse(JSON.stringify(p));
  check(JSON.stringify(p)===JSON.stringify(api.newFranchisePlayer({team:'BUF',year:1},pos,i)),'Roster deterministic');roster++;
  if(!key)continue;
  const ovr=api.overall(p);delete copy.attrs[key];copy.realId='existing-player';const club={roster:[copy]};api.intelligenceRoster(club);check(copy.attrs[key]===75&&copy.realId==='existing-player','Neutral migration');check(api.overall(copy)===ovr,'OVR changed');migration++;
  copy.xp=999;check(api.upgradePlayer(club,copy.id,key)&&copy.attrs[key]===76,'Upgrade');api.intelligenceRoster(club);check(copy.attrs[key]===76,'Migration overwrote upgrade');check(api.overall(copy)===ovr,'Upgrade changed core OVR');copy.attrs[key]=copy.potential;check(!api.upgradePlayer(club,copy.id,key),'Potential exceeded');copy.fatigue=100;check(api.cognitiveRating(copy,key)<copy.attrs[key],'Fatigue not applied');upgrade++;
 }
 const low={pos:'RB',attrs:{speed:65},potential:70};api.ensureIntelligenceRating(low);check(low.attrs.vision===70,'Migration exceeded potential');
 for(let i=0;i<24;i++){
  const q=lab.scenario('cognition:428:'+i,true),v=lab.input(q,['Cover 1','Cover 2','Cover 3','Cover 4'][i%4]);v.mir=1;v.passStyle='rpo';v.calledRun={name:i%2?'OUTSIDE ZONE':'INSIDE ZONE',gap:i%2?6.8:2.65,width:2.65,read:.75,stretch:i%2,scheme:'zone',dir:i%4<2?1:-1};v.s[6][4][0]=[4,-5];v.scenarioInfo.hybridRunReads=true;v.scenarioInfo.defensiveTraits.cv.forEach((x,j)=>{x.position=j<2?'LB':'S';x.rating=75;});v.RECEIVERS[4][7]=75;
  const job={kind:'agent-run',learningTrace:true},run=(rb,lb)=>{const u=JSON.parse(JSON.stringify(v));u.RECEIVERS[4][7]=rb;u.scenarioInfo.defensiveTraits.cv.forEach(x=>{if(x.position==='LB')x.runRecognition=lb});return worker.calculateSimulation(u,job)};
  check(JSON.stringify(worker.calculateSimulation(v,job))===JSON.stringify(run(75,75)),'Neutral LB fallback');neutral++;
  rbChanged+=Number(JSON.stringify(run(55,75).learningTrace)!==JSON.stringify(run(95,75).learningTrace));lbChanged+=Number(JSON.stringify(run(75,55).learningTrace)!==JSON.stringify(run(75,95).learningTrace));
 }
 check(rbChanged>0&&lbChanged>0,'No cognitive sensitivity');
 let drives=0,driveRepeat=0,driveChanged=0,adaptiveHandoffs=0,baselineYards=0,adaptiveYards=0;
 for(let i=0;i<8;i++){
  const q=lab.scenario('cpu-run-cognition:478:'+i,true),v=lab.input(q,'Cover 3'),d={};
  for(const scheme of ['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man']){const x=lab.input(q,scheme);x.scenarioInfo.defensiveTraits.cv.forEach((t,j)=>{t.position=j<2?'LB':'S';t.id='cv'+j;t.runRecognition=75;});x.scenarioInfo.defensiveTraits.ru.forEach((t,j)=>{t.position='DT';t.id='ru'+j});d[scheme]=x.scenarioInfo.defensiveTraits;}
  const input={team:'CPU',qb:{id:'QB1'},qbProfile:v.PROFILES.Generic,receivers:v.RECEIVERS,blockRatings:v.blockRatings,defensiveTraits:d,spot:25,seed:i+570,available:100,quarter:2,seconds:500,lead:0,runRate:.65,neutralPace:28};input.receivers[4][7]=82;
  const a=worker.simulateOpponentDrive(input),b=worker.simulateOpponentDrive({...input,hybridRunReads:true}),c=worker.simulateOpponentDrive({...input,hybridRunReads:true});
  check(JSON.stringify(b)===JSON.stringify(c),'CPU drive determinism');driveRepeat++;
  for(const x of [a,b])check(x.playLog.length===x.snaps&&x.duration<=input.available&&x.nextSpot>=1&&x.nextSpot<=99,'CPU drive invariant');
  const aa=a.playLog.filter(t=>t.result==='HANDOFF'),bb=b.playLog.filter(t=>t.result==='HANDOFF');adaptiveHandoffs+=bb.length;baselineYards+=aa.reduce((s,t)=>s+t.gain,0);adaptiveYards+=bb.reduce((s,t)=>s+t.gain,0);driveChanged+=Number(JSON.stringify(a.playLog)!==JSON.stringify(b.playLog));drives++;
 }
 return {roster,migration,upgrade,neutral,rbChanged,lbChanged,drives,driveRepeat,driveChanged,adaptiveHandoffs,baselineYards,adaptiveYards,scope:'Modeled cognitive sensitivity, not a demonstration that high ratings improve real NFL outcomes'};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),worker=require('../engine/simulation-worker.js'),{createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs');const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');console.log(JSON.stringify(audit(source,worker,createDiverseLab(source,worker,createLab)),null,2));}
