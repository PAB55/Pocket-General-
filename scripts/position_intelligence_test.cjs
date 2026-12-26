'use strict';
function verify(source){
 const lines=source.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error('Missing '+n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n');};
 const names=['intelligenceKey','playerArchetypeCatalog','developPositionIntelligence','cognitiveDevelopmentHTML','observePositionAssignment','observePositionalPolicy','earnRoster','earnDefense'];
 const pre="const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),s=['test',0,10,25],goal=()=>75,rosterStarters=(c,pos)=>c.roster.filter(p=>p.pos===pos),rosterReceivers=c=>c.rx,rosterOL=c=>c.ol,developQuarterback=()=>{},observeSkillPosition=()=>{},applyOpponentAgentEvidence=()=>{},observeDecisionAgent=()=>{};";
 const api=new Function(pre+names.map(get).join('\n')+';return {'+names.join(',')+'}')();
 let checks=0;const check=(v,m)=>{if(!v)throw Error(m);checks++;};
 const player=(pos,key,id=pos)=>({id,pos,attrs:{[key]:75,physical:80},potential:90,xp:0,stats:{snaps:0,targets:0,catches:0,yards:0,td:0,attempts:0,picks:0,sacks:0}});
 const ctx=(n,year=1)=>({year,snapId:year+':1:'+n}),movement=(context,reward=1)=>({kind:'movement',context,action:'hold',reward}),assignment=(p,role,method,context,success=true)=>({kind:'assignment',source:'individual-assignment',playerId:p.id,role,method,context,success});
 const cases=[['RB','vision',p=>movement('gap-open')],['WR','routeRecognition',p=>movement('option-tight')],['TE','routeRecognition',p=>movement('scramble-open')],...['LT','LG','C','RG','RT'].map(pos=>[pos,'blockRecognition',p=>assignment(p,pos==='C'?'Anchor':'Pass protector','modeled-pocket-trajectory')]),['EDGE','rushRecognition',p=>assignment(p,'Speed rusher','physics-pocket-contact','def-pass')],['DT','rushRecognition',p=>assignment(p,'Interior pass rusher','physics-pocket-contact','def-pass')],['LB','runRecognition',p=>assignment(p,'Run stuffer','physics-run-tackle','def-run')],['CB','coverageRecognition',p=>assignment(p,'Zone corner','physics-ball-contact','def-pass')],['S','coverageRecognition',p=>assignment(p,'Coverage safety','physics-ball-contact','def-pass')]];
 for(const [pos,key,evidence] of cases){
  const p=player(pos,key),e=evidence(p);
  for(let n=0;n<100;n++)api.developPositionIntelligence(p,e,ctx(n));
  check(p.attrs[key]===77&&p.attrs.physical===80,pos+' rating and cap');
  check(p.cognitiveDevelopment.earned===2&&p.cognitiveDevelopment.observations===100,pos+' accounting');
  const saved=JSON.parse(JSON.stringify(p)),before=JSON.stringify(saved);
  check(!api.developPositionIntelligence(saved,e,ctx(5))&&JSON.stringify(saved)===before,pos+' persisted duplicate');
  for(let n=0;n<40;n++)api.developPositionIntelligence(saved,e,ctx(n,2));
  check(saved.attrs[key]===78&&saved.cognitiveDevelopment.earned===1,pos+' season rollover');
  check(!api.developPositionIntelligence(saved,e,ctx(999)),pos+' reject past season');
  const limited=player(pos,key);limited.potential=76;for(let n=0;n<100;n++)api.developPositionIntelligence(limited,evidence(limited),ctx(n));
  check(limited.attrs[key]===76,pos+' potential cap');
  check(api.cognitiveDevelopmentHTML(p,1).includes('2/2 automatic upgrades'),pos+' UI');
 }
 const rb=player('RB','vision'),wr=player('WR','routeRecognition'),lb=player('LB','runRecognition'),cb=player('CB','coverageRecognition'),te=player('TE','routeRecognition'),edge=player('EDGE','rushRecognition'),qb=player('QB','processing'),lt=player('LT','blockRecognition');
 for(const [p,e] of [[rb,movement('option-tight')],[wr,movement('gap-open')],[wr,movement('yac-open')],[rb,movement('gap-open',NaN)],[rb,movement('gap-open',1.1)],[cb,assignment(cb,'Ball hawk','modeled-possession-duel','def-pass')],[lb,assignment(lb,'Coverage linebacker','physics-ball-contact','def-pass')],[te,assignment(te,'Inline blocker','modeled-run-trajectory')],[edge,assignment(edge,'Run defender','physics-run-tackle','def-run')],[qb,movement('option-tight')],[lt,{...assignment(lt,'Pass protector','modeled-pocket-trajectory'),playerId:'other'}]]){
  check(!api.developPositionIntelligence(p,e,ctx(0))&&!p.cognitiveDevelopment,p.pos+' incompatible evidence rejected');
 }
 for(let n=0;n<400;n++)api.developPositionIntelligence(rb,movement('gap-open',.5),ctx(n));
 check(rb.attrs.vision===75&&rb.cognitiveDevelopment.credit===0,'low reward has no credit');
 check(rb.cognitiveDevelopment.recent.length===256&&!api.developPositionIntelligence(rb,movement('gap-open'),ctx(399)),'bounded replay window');
 for(let n=0;n<80;n++)api.developPositionIntelligence(lt,assignment(lt,'Pass protector','modeled-pocket-trajectory',undefined,false),ctx(n));
 check(lt.attrs.blockRecognition===75,'failed assignment has no credit');
 const offenseQB=player('QB','processing'),offRB=player('RB','vision'),offLT=player('LT','blockRecognition'),camp={year:1,week:1,next:{n:0},roster:[offenseQB,offRB,offLT],depth:[offenseQB.id,offRB.id,offLT.id],rx:[null,null,null,null,offRB],ol:[offLT]};
 for(let n=0;n<40;n++){camp.next.n=n;api.earnRoster(camp,{result:'HANDOFF',i:-1,gain:4,positionalExperience:[{i:4,...movement('gap-open')}],playerRoleEvidence:[assignment(offLT,'Run blocker','modeled-run-contact-v2')]});}
 check(offRB.attrs.vision===76&&offLT.attrs.blockRecognition===76,'live offense transaction');
 const def=player('LB','runRecognition'),defCamp={year:1,week:1,roster:[def],depth:[def.id]};
 for(let n=0;n<40;n++)api.earnDefense(defCamp,{clockDetail:{opponentSnaps:1,playerRoleEvidence:[{...assignment(def,'Run stuffer','physics-run-tackle','def-run'),snapId:'drive:'+n}]}});
 check(def.attrs.runRecognition===76,'live physical defense transaction');
 api.earnDefense(defCamp,{clockDetail:{opponentSnaps:1,playerRoleEvidence:[{...assignment(def,'Run stuffer','physics-run-tackle','def-run'),snapId:'drive:39'}]}});
 check(def.cognitiveDevelopment.observations===40,'live defensive duplicate credit blocked');
 check(source.includes('playerArchetypeHTML(p)+cognitiveDevelopmentHTML(p,c.year)'),'roster UI wired');
 return {checks,positions:cases.length,scope:'Extracted production functions, synthetic evidence and stubbed franchise transactions; no full-game/browser or empirical calibration'};
}
module.exports=verify;
if(require.main===module)console.log(verify(require('node:fs').readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8')));
