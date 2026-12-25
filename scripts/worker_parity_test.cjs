'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verifyWorker(source,worker,perf){
 const declarations=(code,allowed)=>{const count=new Map();for(const m of code.matchAll(/^function (\w+)\(/gm))count.set(m[1],(count.get(m[1])||0)+1);for(const [name,n] of count)if(n>(allowed[name]||1))throw Error('Duplicate function declaration: '+name+' x'+n);};
 declarations(source,{refreshPocket:2});declarations(worker,{flightSample:2});
 const {baselineKernel,normalizeLiveResolver}=require('./shadow_kernel_parity.cjs');
 const baseline=baselineKernel(worker);
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(s=>s.startsWith('function '+n+'('));if(i<0)throw Error(n);if(n==='buildSim'){const j=lines.findIndex((x,k)=>k>i&&x.startsWith('function frameAt('));return lines.slice(i,j).join('\n').trim()}if(lines[i].endsWith('}'))return lines[i];const j=lines.findIndex((x,k)=>k>i&&x==='}');if(j<0)throw Error(n);return lines.slice(i,j+1).join('\n')};
 const check=(ok,m)=>{if(!ok)throw Error(m)};
 const names=['manScheme','deepCount','deepRole','modeledRole','initialCoverageDepth','noise','plan','bdbPoint','bdbDuration','bdbFrame','bdbUnchanged','bdbLiveAt','pressReleaseFactor','routeCornerSpeed','defenderTurnFactor','settleReceiverStop','routeStep','snapAcceleration','move','baseQB','rolloutDistance','rolloutBrakingDistance','rolloutArc','qpos','scrambleRoles','rolloutRolesAt','scrambleBreakDelay','scrambleAnchor','positionalActionBias','scrambleTarget','isBlocker','protectionAssignments','defenseVariant','shellAlignment','adjustedZoneTarget','defenseIQ','zoneAssignments','zoneTarget','competitiveZoneAssignments','patternZoneAssignments','competitiveManTarget','competitiveReadPoint','disguiseTarget','competitiveZoneTarget','zoneResponsibility','specialtyTarget','pressureAlignment','rushProfiles','rushBattleTarget','rushPursuitTarget','buildSim','pocketContactStep','refreshPocket','frameAt','samplePosition','lane'];
 for(const name of names)check(baseline.includes(get(name)),'Worker kernel diverged: '+name);
 const variantStart=lines.findIndex(s=>s.startsWith('const defensiveVariants=')),variantEnd=lines.findIndex((s,i)=>i>variantStart&&s==='];');check(baseline.includes(lines.slice(variantStart,variantEnd+1).join('\n')),'Defensive variants drifted');
 const run=new Function(worker+'\nreturn {calculateSimulation,packSimulation};')();
 const begin=worker.indexOf('function calculateSimulation(input,job=null)'),headerEnd=worker.indexOf('function manScheme(');
 const reference=new Function(worker.slice(begin,headerEnd)+names.map(get).join('\n')+'\nbuildSim();return {sim,limit,contactTime,contactRusher};}\nreturn calculateSimulation;')();
 const liveNames=['copyFrame','pocketEscapeDirection','decisionState','leadThrow','ballAt','passReactions','breakToward','passFrame','capturePlayers','passContactOdds','releaseMovement','protectedReleaseGap','releaseAccuracy','receiverCatchChance','routineCatchChance','tipDrill','resolvePassFlight','visibleBall','tackleContact','adaptiveRunGap','runPlayGrade','runAfterCatch','runInterception','flightSample','interpolateFrame'];
 // The render lab gets write-only observations. Ignore only these literal hooks,
 // and keep lexical parity of every other byte plus the behavioral cases below.
 const liveBaseline=baseline.replace(',tacklers=null,observe=null)',',tacklers=null)')
  .replace("if(observe)observe('tackle',i);",'').replace("if(observe)observe('broken',i);",'')
  .replace('function runAfterCatch(e,renderTrace=null){','function runAfterCatch(e){')
  .replace(",renderTrace?(kind,i)=>renderTrace.events.push({kind,frame:k,defender:i,x:p.x,z:p.z}):null",'')
  .replace('  if(renderTrace)renderTrace.blocks[k]=[...assignments].filter(([i,j])=>engaged.has(j)&&dist(support[i],ds[j])<1.7);\n','')
  .replace("if(renderTrace&&runTarget&&Math.abs(runTarget.x-target.x)>=2)renderTrace.events.push({kind:'cut',frame:k,x:p.x,z:p.z,targetX:target.x,targetZ:target.z});",'');
 for(const name of liveNames)check(liveBaseline.includes(name==='resolvePassFlight'?normalizeLiveResolver(get(name)):get(name)),'Worker live kernel diverged: '+name);
 const liveReference=new Function(worker.slice(begin,headerEnd)+'function cover3FlightPreviewActive(){return cover3FlightPreview;}\n'+names.concat(liveNames).map(get).join('\n')+'\nbuildSim();return {sim,limit,contactTime,contactRusher,resolvePassFlight,runAfterCatch,runInterception,route,qb,passReactions};}\nreturn calculateSimulation;')();
 let passCases=0,runCases=0,continuations=0,outcomes={COMPLETE:0,INCOMPLETE:0,INTERCEPTION:0};
 const unpack=new Function('const P=(x,z)=>({x,z}),MAX_LIVE=8;'+get('unpackTrajectory')+';return unpackTrajectory;')();
 const base={s:['TEST','1st',10,25,3.4,'Cover 3',[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:3,rush:4},seedPlay:123,hot:{},eyes:[],extended:false,ex:0,side:1,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'Generic',PROFILES:{Generic:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:[0,0,0,0,0],opponentPressure:1,campaign:false};
 const defensive=new Function('const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u;'+['competitiveManTarget','competitiveReadPoint','disguiseTarget'].map(get).join('\n')+';return {competitiveManTarget,competitiveReadPoint,disguiseTarget};')();
 const initial={x:-13,z:12},assignment={x:0,z:18},same=(a,b)=>a.x===b.x&&a.z===b.z;
 check(same(defensive.disguiseTarget(initial,assignment,.12,.5),initial),'Shell revealed before reaction');
 check(same(defensive.disguiseTarget(initial,assignment,1,.5),assignment),'Shell never rotated');
 let between=defensive.disguiseTarget(initial,assignment,.5,.5);check(between.x>initial.x&&between.x<assignment.x&&between.z>initial.z&&between.z<assignment.z,'Rotation not bounded');
 const past={x:8,z:10},prev={x:8,z:9},variant={name:'BASE'},withHelp=defensive.competitiveManTarget(past,prev,{x:3,z:15},variant,1,70),without=defensive.competitiveManTarget(past,prev,null,variant,1,70);
 check(withHelp.x>past.x&&without.x<past.x,'Safety leverage incorrect');
 const mirror=defensive.competitiveManTarget({x:-8,z:10},{x:-8,z:9},{x:-3,z:15},variant,-1,70);check(mirror.x===-withHelp.x&&mirror.z===withHelp.z,'Man leverage mirror incorrect');
 const cut={x:9,z:10},stem={x:8,z:10},older={x:8,z:9};const readCut=defensive.competitiveManTarget(cut,stem,null,variant,1,70,older),instant=defensive.competitiveManTarget(cut,stem,null,variant,1,70);check(readCut.x<instant.x&&readCut.z>instant.z,'Defender must retain momentum on observed cut');const mirroredCut=defensive.competitiveManTarget({x:-9,z:10},{x:-8,z:10},null,variant,-1,70,{x:-8,z:9});check(mirroredCut.x===-readCut.x&&mirroredCut.z===readCut.z,'Cut response must mirror');
 const read=defensive.competitiveReadPoint({x:4,z:8},{x:0,z:7});check(read.x===5.1&&read.z===8.75,'Read projection not bounded');
 check(defensive.competitiveReadPoint(undefined,undefined)===undefined,'Unassigned zone changed');
 const pattern=new Function(get('patternZoneAssignments')+';return patternZoneAssignments;')();
 const b=[{x:-10,z:8},{x:10,z:8},{x:0,z:20}],flags=[false,false,true],r=x=>[{x,z:12}];
 check(JSON.stringify(pattern(r(-8),b,flags))==='[0,-1,0]','Initial bracket failed');
 check(JSON.stringify(pattern(r(2),b,flags,[0,-1,0]))==='[0,-1,0]','Carry overlap lost');
 check(JSON.stringify(pattern(r(5),b,flags,[0,-1,0]))==='[-1,0,0]','Crosser handoff failed');
 check(JSON.stringify(pattern([{x:0,z:24}],b,flags,[0,-1,0]))==='[-1,-1,0]','Vertical released to deep layer');
 check(pattern([{x:0,z:-100}],b,flags).every(x=>x===-1),'Blocker assigned');
 check(JSON.stringify(pattern(r(-8),b,flags,[],[false,true,true]))==='[-1,-1,0]','Specialty or man defender consumed threat');
 const pr=new Function(['eliteClock','elitePreviewStage','previewRoute'].map(get).join('\n')+';return {elitePreviewStage,previewRoute};')();
 const state={start:1000,deadline:11000,timeouts:1},route=[[0,0],[0,10],[9,10]],saved=JSON.stringify(route);
 check(pr.elitePreviewStage(2499,state)==='full'&&pr.elitePreviewStage(2500,state)==='stem'&&pr.elitePreviewStage(4000,state)==='hidden','Preview transitions');
 check(pr.elitePreviewStage(4001,{...state,deadline:14001})==='hidden','Timeout restored preview');
 check(JSON.stringify(pr.previewRoute(route,'stem'))==='[[0,0],[0,5]]','Stem reveals a turn or exceeds cap');
 check(JSON.stringify(pr.previewRoute(route,'full'))===saved&&pr.previewRoute(route,'hidden').length===0&&JSON.stringify(route)===saved,'Preview mutated actual route');
 const mov=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));'+['pressReleaseFactor','routeCornerSpeed','defenderTurnFactor'].map(get).join('\n')+';return {pressReleaseFactor,routeCornerSpeed,defenderTurnFactor};')();
 const wr={x:10,z:0},cb={x:10.3,z:.7},press=(t,skill=3,d=cb)=>mov.pressReleaseFactor(t,wr,d,skill);
 check(press(0)<press(.25)&&press(.25)<press(.54)&&press(.55)===1,'Press release envelope');
 check(press(0,5)>press(0,1),'Release skill ordering');
 check(press(0,3,{x:10,z:6})===1&&press(0,3,{x:15,z:.5})===1&&press(0,3,null)===1,'Off coverage penalized');
 check(mov.routeCornerSpeed(10,0,3)===10&&mov.routeCornerSpeed(10,Math.PI,3)<mov.routeCornerSpeed(10,Math.PI/2,3),'Corner speed angle');
 check(mov.routeCornerSpeed(10,Math.PI/2,5)>mov.routeCornerSpeed(10,Math.PI/2,1),'Route skill ordering');
 const runner={x:0,z:0,vx:0,vz:8};
 check(mov.defenderTurnFactor(runner,{x:0,z:5})===1&&mov.defenderTurnFactor(runner,{x:5,z:0})>mov.defenderTurnFactor(runner,{x:0,z:-5}),'Hip turn cost');
 check(mov.defenderTurnFactor({...runner,vz:0},{x:0,z:-5})===1&&mov.defenderTurnFactor({...runner,vz:8},{x:0,z:0})===1,'Stationary recovery penalty');
 let pressInput=JSON.parse(JSON.stringify(base));pressInput.s[5]='Cover 1';pressInput.scenarioInfo.variant=1;let normalInput=JSON.parse(JSON.stringify(pressInput));normalInput.scenarioInfo.variant=0;
 let pressSim=reference(pressInput).sim,normalSim=reference(normalInput).sim;
 check(pressSim[18].rx[0].z<normalSim[18].rx[0].z,'Press release not active in trajectory');
 let standardInput=JSON.parse(JSON.stringify(pressInput));standardInput.difficulty=1;let standardNormal=JSON.parse(JSON.stringify(normalInput));standardNormal.difficulty=1;
 check(JSON.stringify(reference(standardInput).sim[18].rx)===JSON.stringify(reference(standardNormal).sim[18].rx),'Standard receiver movement changed by press');
 let cases=0;
 for(const scheme of ['Cover 1','Cover 3','Cover 0 blitz','Tampa 2'])for(const style of ['standard','chip','rpo','fake','screen'])for(const campaign of [false,true]){
  let input=JSON.parse(JSON.stringify(base));input.s[5]=scheme;input.scenarioInfo.variant=cases%6;input.seedPlay+=cases;input.passStyle=style;input.campaign=campaign;if(campaign){for(const r of input.RECEIVERS)r[6]={'run-open':{inside:.25,outside:-.15,hold:0},'scramble-open':{inside:-.1,outside:.3,hold:0},'scramble-congested':{inside:.15,outside:-.2,hold:.1}};}input.blockRatings=[.1,-.1,.4,0,-.4];input.opponentPressure=1.15;input.extended=cases%3===0;if(input.extended&&style==='standard'&&!campaign)input.scenarioInfo.playerRollout=true;input.ex=1.05;input.side=cases%2?1:-1;input.eyes=cases%4===0?[{at:.4,side:1}]:[];input.mir=cases%2?1:-1;
  if(scheme==='Cover 0 blitz'){input.scenarioInfo.rush=6;input.s[7]=input.s[7].slice(0,5);}
  // Actual screen route with the same RB stem used by callSpecialPass.
  if(style==='screen'){input.s[6]=[[[-23,0],[-23,6],[-23,25]],[[-10,-1.5],[-10,8],[-10,6.9]],[[8,-1.5],[8,8],[8,6.9]],[[23,0],[23,6],[23,25]],[[4,-5],[6,-5],[11,-3.5],[17,-1.5]]];input.RECEIVERS[4][0]='RB';}
  if(style==='fake')input.RECEIVERS[4][0]='RB';
  if(style==='rpo')input.calledRun={name:'ZONE READ',dir:1,option:true};
  if(campaign)input.scenarioInfo.defensiveTraits={ru:Array.from({length:input.scenarioInfo.rush},(_,i)=>({rating:60+i*6})),cv:input.s[7].map((_,i)=>({id:'test-cv-'+i,rating:97-i*5}))};
  if(cases%2){input.preState=reference(input).sim[0];input.preState.cv[0].x+=1.2;}
  const main=reference(input),packed=run.packSimulation(run.calculateSimulation(input)),result=unpack(packed);
  check(result&&JSON.stringify(result)===JSON.stringify(main),'Trajectory parity failed '+scheme+' '+style+' '+campaign);
  // Reusing an unmoved formation must equal a worker rebuild from its exact frame zero.
  const fromSameFrame=run.calculateSimulation({...input,preState:main.sim[0]});
  assert.deepEqual(fromSameFrame,{...main},'Identical-alignment reuse changed a trajectory: '+scheme+' '+style+' '+campaign);

  const ref=liveReference(input),timeline=run.packSimulation(main);
  for(const [type,i,release] of (style==='screen'?[['bullet',4,.85],['touch',4,1.25],['lob',0,1.6]]:[['bullet',1,.85],['touch',2,1.25],['lob',0,1.6]])){
   const from=ref.qb(release),target=ref.route(i,release+1.1),travel=1.1,gravity=10.72,vz=(1.85-2.15+.5*gravity*travel*travel)/travel;
   const height=u=>Math.max(0,2.15+vz*u-.5*gravity*u*u),ground=(vz+Math.sqrt(vz*vz+2*gravity*2.15))/gravity;
   const event={i,type,release,from,target,travel,ground,pressure:2.5,reactions:ref.passReactions(release,travel,target),gain:0};
   const expected=ref.resolvePassFlight({...event,height});delete expected.height;
   const actual=run.calculateSimulation(input,{kind:'pass',timeline,event});
   check(JSON.stringify(expected)===JSON.stringify(actual),'Pass parity failed '+scheme+' '+type);passCases++;outcomes[actual.result]++;
   if(['COMPLETE','INTERCEPTION'].includes(actual.result)){
    const kind=actual.result==='COMPLETE'?'run':'return',wanted=(kind==='run'?ref.runAfterCatch:ref.runInterception)({...actual}),got=run.calculateSimulation(input,{kind,timeline,event:{...actual}});
    check(JSON.stringify(wanted)===JSON.stringify(got),'Continuation parity failed '+kind);continuations++;
   }
  }
  for(const result of ['SCRAMBLE','HANDOFF','QB RUN']){
   const event={i:-1,result,gain:0,score:0,end:.65};
   check(JSON.stringify(ref.runAfterCatch({...event}))===JSON.stringify(run.calculateSimulation(input,{kind:'run',timeline,event})),'Run parity failed '+result);runCases++;
  }
  cases++;
 }
 check(unpack({frames:new Float64Array(5),counts:[5,7,4,5],length:721,limit:8,contactTime:null})===null,'Invalid worker response accepted');
 const scope={postMessage(m,transfer){this.message=m;this.transfer=transfer;}};
 new Function('self','performance',worker)(scope,{now:()=>0});scope.onmessage({data:{id:42,input:base}});check(scope.message.ok&&scope.message.id===42&&scope.transfer[0]===scope.message.result.frames.buffer,'Worker protocol failed: '+JSON.stringify(scope.message?.error));
 scope.onmessage({data:{id:43,input:null}});check(!scope.message.ok&&scope.message.id===43,'Worker failure response missing');
 const create=new Function('module',perf+'\nreturn module.exports.createPerformanceMonitor;')({exports:{}}),monitor=create(3);
 monitor.markSnap(100);monitor.frame(110,'live');monitor.rendered(117,'live');monitor.frame(126,'live');monitor.frame(176,'live');monitor.frame(192,'live');monitor.frame(208,'live');monitor.pause();monitor.frame(9999,'live');monitor.record('workerCommit',10);
 let m=monitor.snapshot();check(m.frameInterval.n===3&&m.frameInterval.p95===50&&m.snapToFirstDraw.p50===17&&m.workerUses===1,'Performance metrics incorrect');
 monitor.reset();check(monitor.snapshot().frameInterval===null&&monitor.snapshot().workerUses===0,'Reset failed');
 return {parityCases:cases,identicalSnapReuseCases:cases,framesPerCase:721,kernelFunctions:names.length+liveNames.length,passCases,runCases,continuations,outcomes,workerProtocol:true,telemetry:true};
}
module.exports=verifyWorker;
if(require.main===module){const root=path.join(__dirname,'..');console.log(verifyWorker(...['index.html','engine/simulation-worker.js','engine/performance.js'].map(p=>fs.readFileSync(path.join(root,p),'utf8'))));}
