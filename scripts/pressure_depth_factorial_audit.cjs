'use strict';
// Shadow only. Separate read depth from post-catch gains and pressure-contact exposure.
function summarize(rows){
 const count=(a,f)=>a.filter(f).length, mean=a=>{const x=a.filter(Number.isFinite);return x.length?x.reduce((s,v)=>s+v,0)/x.length:null;};
 const wilson=(k,n)=>{if(!n)return {k,n,rate:null,ci95:null};const p=k/n,z=1.95996398454,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return {k,n,rate:p,ci95:[Math.max(0,c-h),Math.min(1,c+h)]};};
 const attempts=rows.filter(x=>Number.isFinite(x.intendedAir)),complete=attempts.filter(x=>x.result==='COMPLETE'),contact=rows.filter(x=>Number.isFinite(x.contactTime));
 const sack=count(rows,x=>x.result==='SACK'),pick=count(attempts,x=>x.result==='INTERCEPTION');
 return {dropbacks:rows.length,sack:wilson(sack,rows.length),interception:wilson(pick,attempts.length),completion:wilson(complete.length,attempts.length),contactBy2_5:wilson(count(contact,x=>x.contactTime<=2.5),rows.length),contactBy3:wilson(count(contact,x=>x.contactTime<=3),rows.length),contactToSack:wilson(sack,contact.length),release:mean(attempts.map(x=>x.release)),contactTime:mean(contact.map(x=>x.contactTime)),releaseMargin:mean(attempts.map(x=>Number.isFinite(x.contactTime)&&Number.isFinite(x.release)?x.contactTime-x.release:null)),intendedAir:mean(attempts.map(x=>x.intendedAir)),completedAir:mean(complete.map(x=>x.completedAir)),yac:mean(complete.map(x=>x.yac)),completeGain:mean(complete.map(x=>x.gain)),deflections:count(attempts,x=>x.passContact?.kind==='tip')};
}

function audit(lab,worker,seed=99703,repeats=20){
 const schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],policies=['quick','balanced','vertical','patient','late','hold'],arms=['baseline','timing','arrival','timing-arrival'],rows=Object.fromEntries(arms.map(a=>[a,[]]));
 if(!Number.isSafeInteger(repeats)||repeats<1||repeats>1000||!Number.isSafeInteger(seed))throw Error('Invalid seed/repeats');
 for(let i=0;i<repeats;i++)for(const scheme of schemes)for(const policy of policies){
  const q=lab.scenario('pressure-depth:'+seed+':'+i+':'+scheme,true),v=lab.input(q,scheme),job={kind:'agent-snap',policy,diagnostics:true},timing={processing:q.qbRating[1],recognition:q.qbRating[0]};
  let base;
  for(const arm of arms){
   const e=worker.calculateSimulation(v,{...job,...(arm.includes('timing')?{timing}:{}),...(arm.includes('arrival')?{readModel:'arrival-v1'}:{})});
   if(arm==='baseline')base=e;
   if(e.contactTime!==base.contactTime||!Number.isFinite(e.epa)||!Number.isFinite(e.gain))throw Error('Physics invariant: '+scheme+'/'+policy+'/'+arm);
   if(e.result==='SACK'&&(!Number.isFinite(e.contactTime)||Math.abs(e.end-e.contactTime)>.001))throw Error('Unphysical sack');
   if(e.result==='INTERCEPTION'&&(e.passContact?.kind!=='pick'||!Number.isFinite(e.intendedAir)))throw Error('Unphysical interception');
   if(e.result==='COMPLETE'&&(!Number.isFinite(e.completedAir)||!Number.isFinite(e.yac)))throw Error('Missing gain decomposition');
   rows[arm].push({...e,scheme,policy});
  }
 }
 const reports=Object.fromEntries(arms.map(a=>[a,{overall:summarize(rows[a]),byScheme:Object.fromEntries(schemes.map(s=>[s,summarize(rows[a].filter(x=>x.scheme===s))])),byPolicy:Object.fromEntries(policies.map(p=>[p,summarize(rows[a].filter(x=>x.policy===p))])),bySchemePolicy:Object.fromEntries(schemes.map(s=>[s,Object.fromEntries(policies.map(p=>[p,summarize(rows[a].filter(x=>x.scheme===s&&x.policy===p))]))]))}]));
 return {scope:'Synthetic crossed coverage and QB policy stress test; hold policy deliberately oversampled; not NFL population rates',seed,repeats,scenariosPerArm:repeats*schemes.length*policies.length,checks:repeats*schemes.length*policies.length*arms.length,reports,deploy:false};
}

function selfTest(){
 const rows=[{result:'SACK',contactTime:2.2,gain:-8},{result:'COMPLETE',contactTime:3,release:2,intendedAir:8,completedAir:8,yac:4,gain:12},{result:'INTERCEPTION',contactTime:null,release:2,intendedAir:11,gain:0,passContact:{kind:'pick'}},{result:'INCOMPLETE',contactTime:4,release:2,intendedAir:6,gain:0}];
 const a=summarize(rows),empty=summarize([]);
 if(a.sack.rate!==.25||a.interception.rate!==1/3||a.completion.rate!==1/3||a.contactToSack.rate!==1/3||a.completeGain!==12||a.completedAir!==8||a.yac!==4||a.releaseMargin!==1.5||empty.sack.rate!==null||a.sack.ci95[0]>=.25||a.sack.ci95[1]<=.25)throw Error('Summary regression');
 const mock={scenario:()=>({qbRating:[75,75]}),input:()=>({})},worker={calculateSimulation:()=>({result:'SACK',contactTime:2,end:2,epa:-1,gain:-8})};
 const b=audit(mock,worker,99703,1);
 if(b.checks!==144||b.scenariosPerArm!==36||b.reports.baseline.byScheme['Cover 1'].dropbacks!==6||b.reports.baseline.byPolicy.hold.dropbacks!==6||b.reports.baseline.overall.sack.rate!==1||b.deploy!==false)throw Error('Crossed design regression');
 return {summary:'pass',crossedDesign:'pass'};
}
module.exports={summarize,audit,selfTest};
if(require.main===module){if(process.argv.includes('--self-test')){console.log(JSON.stringify(selfTest()));}else{const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,worker,require('./physics_self_play.cjs').createLab);console.log(JSON.stringify(audit(lab,worker,Number(process.argv[2]||99703),Number(process.argv[3]||20)),null,2));}}
