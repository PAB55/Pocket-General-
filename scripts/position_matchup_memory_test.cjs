'use strict';
function verify(source){
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error('Missing '+n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
 const names=['intelligenceKey','playerArchetypeCatalog','developPositionIntelligence','positionMatchupFit','cognitiveRating','positionalPolicySnapshot','rosterReceiver','opponentDefensiveTraits','opponentPhysicsInput','observePositionAssignment','observePositionalPolicy','earnRoster','earnDefense'];
 const pre="const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),s=['test',0,10,25],goal=()=>75,rosterStarters=(c,pos)=>c.roster.filter(p=>p.pos===pos),rosterReceivers=c=>c.rx,rosterOL=c=>c.ol,developQuarterback=()=>{},observeSkillPosition=()=>{},applyOpponentAgentEvidence=()=>{},observeDecisionAgent=()=>{},opponent=c=>c.opp,opponentIdentity=()=>({runRate:.43,neutralPace:33}),snapCalibration=null,deepCount=()=>2,manScheme=()=>false;";
 const api=new Function(pre+names.map(get).join('\n')+';return {'+names.join(',')+'}')();
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 const player=(pos,id=pos)=>({id,pos,attrs:{[api.intelligenceKey(pos)]:75,route:75,hands:75,speed:75,block:75,rush:75,defense:75},potential:90,xp:0,stats:{snaps:0,targets:0,catches:0,yards:0,td:0,attempts:0,picks:0,sacks:0}});
 const ctx=(n,team='KC',year=1)=>({year,snapId:year+':1:'+n,opponent:team}),movement=(context,reward=1,action='outside')=>({kind:'movement',context,action,reward}),assignment=(p,role,method,context,success=true)=>({kind:'assignment',source:'individual-assignment',playerId:p.id,role,method,context,success});
 const rb=player('RB'),wr=player('WR'),te=player('TE'),lt=player('LT'),edge=player('EDGE'),dt=player('DT'),lb=player('LB'),cb=player('CB'),safety=player('S');
 const cases=[[rb,movement('gap-open'),'gap-open','outside'],[wr,movement('option-tight'),'option-tight','outside'],[te,movement('scramble-open'),'scramble-open','outside'],[lt,assignment(lt,'Pass protector','modeled-pocket-trajectory'),'block','recognition'],[edge,assignment(edge,'Speed rusher','physics-pocket-contact','def-pass'),'def-pass','recognition'],[dt,assignment(dt,'Interior pass rusher','physics-pocket-contact','def-pass'),'def-pass','recognition'],[lb,assignment(lb,'Run stuffer','physics-run-tackle','def-run'),'def-run','recognition'],[cb,assignment(cb,'Zone corner','physics-ball-contact','def-pass'),'def-pass','recognition'],[safety,assignment(safety,'Coverage safety','physics-ball-contact','def-pass'),'def-pass','recognition']];
 for(const [p,e,c,a] of cases){
  for(let n=0;n<15;n++)api.developPositionIntelligence(p,e,ctx(n));
  check(api.positionMatchupFit(p,'KC',c,a,2)===0,p.pos+' sparse observations neutral');
  for(let n=15;n<32;n++)api.developPositionIntelligence(p,e,ctx(n));
  const fit=api.positionMatchupFit(p,'KC',c,a,2);check(fit>0&&fit<2,p.pos+' learned bounded adjustment');
  check(api.positionMatchupFit(p,'BUF',c,a,2)===0,p.pos+' opponent isolation');
  check(api.positionMatchupFit(p,'KC',c,'invalid',2)===0,p.pos+' action isolation');
  const saved=JSON.parse(JSON.stringify(p)),before=JSON.stringify(saved);check(!api.developPositionIntelligence(saved,e,ctx(30))&&JSON.stringify(saved)===before,p.pos+' replay after save');
  api.developPositionIntelligence(saved,e,ctx(0,'KC',2));check(saved.positionMatchups.teams.KC[c][a].n===33,p.pos+' cross-season memory');
  check(api.positionMatchupFit(saved,'KC',c,a,2)>0,p.pos+' persisted adjustment');
 }
 for(const p of [rb,wr,te]){
  const [_,e,c,a]=cases.find(x=>x[0]===p);p.positionalPolicy={contexts:{[c]:{[a]:{n:30,mean:.7}}}};
  const neutral=api.rosterReceiver(p,['CPU',3,65,8,0,9.2],'BUF'),warm=api.rosterReceiver(p,['CPU',3,65,8,0,9.2],'KC');
  check(warm[6][c][a]>neutral[6][c][a]&&warm[6][c][a]<=.45,p.pos+' movement preferences reach physics profile');
  check(JSON.stringify(warm.slice(0,6))===JSON.stringify(neutral.slice(0,6)),p.pos+' no physical skill boost');
 }
 const poor=player('LT','poor');for(let n=0;n<32;n++)api.developPositionIntelligence(poor,assignment(poor,'Pass protector','modeled-pocket-trajectory',undefined,false),ctx(n));
 check(api.cognitiveRating(poor,'blockRecognition','KC','block')<75&&api.cognitiveRating(poor,'blockRecognition','BUF','block')===75,'poor blocking matchup dampens recognition only vs opponent');
 check(api.cognitiveRating(lt,'blockRecognition','KC','block')>75&&lt.attrs.blockRecognition===75,'blocking matchup affects effective cognition not base');
 const qb=player('QB'),roster=[qb,rb,wr,te,lt,edge,dt,lb,cb,safety],camp={year:1,week:1,next:{n:0},team:'BUF',opp:'KC',roster,depth:roster.map(p=>p.id),rx:[wr,null,te,null,rb],ol:[lt],cpuLeague:{clubs:{KC:{roster:[qb],depth:[qb.id]}}},quarter:1,seconds:900};
 const warm=api.opponentPhysicsInput(camp,25,7,120),cold=api.opponentPhysicsInput({...camp,opp:'MIA',cpuLeague:{clubs:{MIA:{roster:[qb],depth:[qb.id]}}}},25,7,120);
 const defTrait=(input,p)=>Object.values(input.defensiveTraits).flatMap(t=>t.ru.concat(t.cv)).find(v=>v.id===p.id);
 for(const [p,key] of [[edge,'rushRecognition'],[dt,'rushRecognition'],[lb,'runRecognition'],[cb,'coverageRecognition'],[safety,'coverageRecognition']])check(defTrait(warm,p)[key]>defTrait(cold,p)[key],p.pos+' physical drive effective traits');
 const live=player('RB','live'),off={...camp,roster:[qb,live],depth:[qb.id,live.id],rx:[null,null,null,null,live],ol:[]};
 for(let n=0;n<16;n++){off.next.n=n;api.earnRoster(off,{result:'HANDOFF',i:-1,gain:4,positionalExperience:[{i:4,...movement('gap-open')}]});}
 check(live.positionMatchups.teams.KC['gap-open'].outside.n===16,'offensive transaction learns matchup');
 const liveDef=player('LB','def'),defCamp={...camp,roster:[liveDef],depth:[liveDef.id]};
 const receipt=n=>({...assignment(liveDef,'Run stuffer','physics-run-tackle','def-run'),snapId:'drive:'+n});
 api.earnDefense(defCamp,{clockDetail:{opponentSnaps:1,opponentSource:'statistical',playerRoleEvidence:[receipt(-1)]}});
 check(!liveDef.positionMatchups,'statistical fallback cannot teach defender matchup');
 for(let n=0;n<16;n++)api.earnDefense(defCamp,{clockDetail:{opponentSnaps:1,opponentSource:'physics',playerRoleEvidence:[receipt(n)]}});
 check(liveDef.positionMatchups.teams.KC['def-run'].recognition.n===16,'physical defensive transaction learns matchup');
 const invalid=player('WR','invalid');api.developPositionIntelligence(invalid,movement('option-tight'),ctx(0,'__proto__'));
 check(!invalid.positionMatchups,'invalid team rejected');
 check(api.positionMatchupFit(rb,'KC','gap-open','outside',NaN)===0,'nonfinite cap rejected');
 check(source.includes("cognitiveRating(p,'blockRecognition',team,'block')")&&source.includes('rosterReceiver(p,genericReceivers()[i],opponent(camp))'),'live profile wiring');
 return {checks,positionGroups:cases.length,scope:'Extracted production logic, synthetic evidence, and actual opponent input construction; not a longitudinal effectiveness study'};
}
module.exports=verify;
if(require.main===module)console.log(verify(require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8')));
