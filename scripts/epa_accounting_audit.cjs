'use strict';
function audit(source,workerSource){
 const get=s=>{const a=s.indexOf('function epKey('),b=s.indexOf('\nfunction ',s.indexOf('return {value:end-before',a));return new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+s.slice(a,b)+';return {calculateEPA,epaTransition,epKey,arcadeEP,normalizeSack}')();};
 const h=get(source),w=get(workerSource);let n=0;
 const s=(down,need,spot,clock)=>({down,need,spot,clock}),e=(result,gain=0,other={})=>({result,gain,...other});
 const close=(a,b)=>Math.abs(a-b)<1e-9;
 const check=(name,event,state,points,next,expectedKind)=>{
  const a=h.calculateEPA(event,state,null),b=w.calculateEPA(event,state,null);
  if(JSON.stringify(a)!==JSON.stringify(b)||a.points!==points||a.transition!==expectedKind||JSON.stringify(a.next)!==JSON.stringify(next))throw Error(name+' '+JSON.stringify(a));
  const after=points+(next?next.sign*h.arcadeEP(next.d,next.n,next.p):0);if(!close(a.after,after)||!close(a.value,after-h.arcadeEP(state.down,state.need,state.spot)))throw Error(name+' arithmetic');n++;
 };
 const p=(d,n,p,sign=1)=>({d,n,p,sign});
 check('first down',e('COMPLETE',12),s(1,10,25),0,p(1,10,37),'first-down');
 check('incomplete',e('INCOMPLETE',99),s(1,10,25),0,p(2,10,25),'continue');
 check('throwaway',e('THROW AWAY'),s(2,8,35),0,p(3,8,35),'continue');
 check('sack',e('SACK',-8),s(2,10,35),0,p(3,18,27),'continue');
 check('fourth fail',e('HANDOFF',2),s(4,3,60),0,p(1,10,38,-1),'downs');
 check('fourth convert',e('QB RUN',3),s(4,3,60),0,p(1,10,63),'first-down');
 check('goal to go',e('COMPLETE',12),s(1,10,85),0,p(1,3,97),'first-down');
 for(const r of ['COMPLETE','HANDOFF','QB RUN','SCRAMBLE'])check(r+' TD',e(r,5),s(3,5,95),7,p(1,10,25,-1),'touchdown');
 check('safety',e('SACK',-5),s(1,10,5),-2,p(1,10,35,-1),'safety');
 check('run safety',e('HANDOFF',-3,{deadReason:'SAFETY'}),s(4,2,3),-2,p(1,10,35,-1),'safety');
 check('interception return',e('INTERCEPTION',0,{target:{z:20},returnEnd:{z:-8}}),s(2,10,40),0,p(1,10,68,-1),'interception');
 check('interception touchback',e('INTERCEPTION',0,{deadReason:'TOUCHBACK',returnEnd:{z:21}}),s(3,10,80),0,p(1,10,20,-1),'interception');
 check('pick six',e('INTERCEPTION',0,{returnTD:true}),s(1,10,35),-7,p(1,10,25),'pick-six');
 check('made FG',e('FIELD GOAL',0,{good:true}),s(4,7,75),3,p(1,10,25,-1),'field-goal');
 check('missed FG',e('FIELD GOAL',0,{good:false}),s(4,7,75),0,p(1,10,32,-1),'missed-field-goal');
 check('short punt',e('PUNT'),s(4,7,25),0,p(1,10,35,-1),'punt');
 check('punt touchback',e('PUNT'),s(4,7,65),0,p(1,10,20,-1),'punt');
 check('half expired',e('COMPLETE',8,{end:4}),s(1,10,40,{quarter:2,seconds:3}),0,null,'continue');
 check('walkoff TD',e('HANDOFF',5,{end:5}),s(1,5,95,{quarter:4,seconds:2}),7,null,'touchdown');
 check('quarter boundary not half',e('COMPLETE',8,{end:4}),s(1,10,40,{quarter:1,seconds:3}),0,p(2,2,48),'continue');
 const t=new Map([[h.epKey(1,10,25),{n:25,sum:50}],[h.epKey(1,10,37),{n:25,sum:75}]]);
 let a=h.calculateEPA(e('COMPLETE',12),s(1,10,25),t);if(a.method!=='historical'||a.value!==1)throw Error('historical');n++;
 a=h.calculateEPA(e('INCOMPLETE'),s(1,10,25),t);if(a.method!=='arcade'||!close(a.before,h.arcadeEP(1,10,25)))throw Error('mixed EP');n++;
 for(const event of [e('PLAY DEAD'),e('INTERCEPTION'),e('FIELD GOAL'),e('COMPLETE',NaN)]){if(h.calculateEPA(event,s(1,10,25),null)!==null)throw Error('invalid event');n++;}
 let states=0;for(let spot=1;spot<=99;spot++)for(let down=1;down<=4;down++)for(const need of [1,Math.min(10,100-spot)])for(const gain of [-5,0,1,5,10,100-spot]){
  const event=e('COMPLETE',gain),state=s(down,need,spot),a=h.calculateEPA(event,state,null),b=w.calculateEPA(event,state,null);if(!Number.isFinite(a?.value)||JSON.stringify(a)!==JSON.stringify(b)||a.next&&(a.next.d<1||a.next.d>4||a.next.p<1||a.next.p>99||a.next.n<1||a.next.n>100-a.next.p))throw Error('state grid');states++;
 }
 const old={epaCount:8,epaSum:2.75,epaEmpirical:3,snaps:10,passYds:120};
 const start=source.indexOf('function migrateEPAStats('),end=source.indexOf('let lifetime=',start),migrate=new Function(source.slice(start,end)+';return {migrateEPAStats,migrateCampaignEPA}')();
 const c={stats:old,gameStats:{...old},results:[{stats:{...old}}],prior:[{stats:{...old}}]};migrate.migrateCampaignEPA(c);
 for(const b of [c.stats,c.gameStats,c.results[0].stats,c.prior[0].stats])if(b.epaCount!==0||b.epaSum!==0||b.legacyEPA.sum!==2.75||b.passYds!==120||b.snaps!==10)throw Error('Legacy migration');
 c.stats.epaCount=1;c.stats.epaSum=1.2;migrate.migrateCampaignEPA(c);if(c.stats.epaSum!==1.2||c.stats.legacyEPA.sum!==2.75)throw Error('Migration idempotence');
 for(const api of [h,w]){const e=api.normalizeSack({result:'SACK',gain:-7},5);if(e.gain!==-5||e.deadReason!=='SAFETY')throw Error('Sack safety');const safe=api.normalizeSack({result:'SACK',gain:-3},5);if(safe.gain!==-3||safe.deadReason)throw Error('Ordinary sack');}
 return {namedCases:n,stateGrid:states,migration:'passed',sackNormalization:'passed'};
}
module.exports={audit};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..');console.log(JSON.stringify(audit(fs.readFileSync(path.join(root,'index.html'),'utf8'),fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8')),null,2));}
