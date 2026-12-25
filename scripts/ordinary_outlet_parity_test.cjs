'use strict';
// Matched fixed-flight tests: not a calibrated league catch rate.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..');
const B=require(process.argv[2]),W=require(root+'/engine/simulation-worker.js'),source=fs.readFileSync(root+'/index.html','utf8'),lab=require('./diverse_physics_lab.cjs').createDiverseLab(source,W,require('./physics_self_play.cjs').createLab);
const a=source.split('\n'),s=a.findIndex(x=>x.startsWith('function routeFor(')),e=a.findIndex((x,j)=>j>s&&x==='}'),routeFor=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v));'+a.slice(s,e+1).join('\n')+';return routeFor')();
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],styles=['standard','fake','screen','chip','rpo'];let cases=0,options=0,outletOptions=0,changed=[],outside=0,forecastChanged=0,otherControls=0,outletBefore=0,outletAfter=0,n=+(process.argv[3]||48),offset=+(process.argv[4]||0);
function audit(x,kind,release){
 const job={kind:'throw-probe',release,diagnostics:true},base=B.calculateSimulation(x,job),off=W.calculateSimulation({...x,scenarioInfo:{...x.scenarioInfo,outletHandsShadow:false}},job),trial=W.calculateSimulation(x,job);
 assert.deepEqual(off,base,'flag-off drift');assert.deepEqual({...base,candidates:[]},{...trial,candidates:[]},'availability drift');cases++;
 for(let k=0;k<base.candidates.length;k++){
  const prior=base.candidates[k],after=trial.candidates[k],d=prior.diagnostics;options++;
  const scope=x.passStyle==='standard'&&!x.extended&&!x.calledRun&&prior.receiver===4&&d.targetDepth<0&&d.pressure>=2.5&&d.releaseSeparation>=3;
  if(!scope){assert.deepEqual(prior,after,'Outside scope drift '+kind);outside++;continue;}
  outletOptions++;outletBefore+=prior.result==='COMPLETE';outletAfter+=after.result==='COMPLETE';
  if(prior.pickRisk!==after.pickRisk||prior.catchChance!==after.catchChance)forecastChanged++;
  if(JSON.stringify(prior)!==JSON.stringify(after)){
   const b=prior.diagnostics.actualAttempt,c=after.diagnostics.actualAttempt;
   if(prior.offTarget){assert.equal(prior.result,after.result);assert.deepEqual(b,c);assert.deepEqual(prior.contact,after.contact);}if(prior.result!==after.result){assert(b,'Missing original catch geometry');if(c){assert(c.elapsed>=b.elapsed&&c.reach<b.reach,'Not a later, closer hands window');}else assert(after.contact||after.result==='INCOMPLETE','Missing new contact evidence');}
   changed.push({kind,coverage:x.s[5],seed:x.seedPlay,spot:x.s[3],release,receiver:prior.receiver,type:prior.type,pressure:d.pressure,depth:d.targetDepth,releaseSeparation:d.releaseSeparation,before:prior.result,after:after.result,reason:[d.deadReason,after.diagnostics.deadReason],actual:[b,c],forecast:[prior.catchChance,after.catchChance],risk:[prior.pickRisk,after.pickRisk]});
  }
 }
}
for(let j=0;j<n;j++){
 const q=lab.scenario('ordinary-outlet-hands-holdout-20261225:'+(j+offset),true);
 if(j%12===0){q.spot=3;q.need=Math.min(q.need,97);}else if(j%12===1){q.spot=90;q.need=Math.min(q.need,10);}
 const family=j%4,sets=[['slant','hitch','quickout','slant','swing'],['hitch','out','hitch','curl','angle'],['curl','cross','dig','hitch','swing']];
 if(family<3)q.routes=sets[family].slice();
 const x=lab.input(q,covers[j%6]);x.passStyle='standard';x.RECEIVERS[4][0]='RB';
 if(family<3){x.s[0]=['QUICK GAME','ANGLE','SHALLOW'][family];x.s[6]=x.s[6].map((route,i)=>{const [xx,zz]=route[0];return routeFor(sets[family][i],xx,zz,i===4?(xx<0?-1:1):(xx<0?1:-1),q.need,100-q.spot,i);});}
 for(const release of [.5,.65,.85,1.05,1.25,1.55,1.85,2.2])audit(x,'ordinary-held',release);
 if(j<12){
  for(const sty of styles.filter(a=>a!=='standard')){const ctrl=structuredClone(x);ctrl.passStyle=sty;for(const at of [.85,1.25]){audit(ctrl,sty,at);otherControls++;}}
  for(const dir of [-1,1]){const ctrl=structuredClone(x);ctrl.extended=true;ctrl.side=dir;ctrl.ex=.55;ctrl.scenarioInfo.playerRollout=true;ctrl.scenarioInfo.smoothRollout=true;for(const at of [1.05,1.55,2.2]){audit(ctrl,'rollout',at);otherControls++;}}
 }
}
if(process.argv[5]){
 const arr=JSON.parse(fs.readFileSync(process.argv[5],'utf8'));
 for(const v of arr)for(const release of [.5,.6,.75,.85,1.05,1.25,1.55,1.85,2.2])audit(v.input,'actual-'+v.mode+'-'+(v.team||v.day)+'-'+v.input.s[0],release);
}
const stats={cases,options,outletOptions,outside,otherControls,outletBefore,outletAfter,forecastChanged,outcomeChanges:changed.filter(x=>x.before!==x.after).length,changed};
console.log(JSON.stringify(stats,null,2));
