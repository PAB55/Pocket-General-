'use strict';
// Offline only: compare identical worker inputs; no production gate or engine patch.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
const workerText=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8');
const normal=require('../engine/simulation-worker.js');
const {createLab}=require('./physics_self_play.cjs');
const diverse=process.argv.includes('--diverse');
const lab=diverse?require('./diverse_physics_lab.cjs').createDiverseLab(source,normal,createLab):createLab(source,normal);
const seam='zoneMemory=zone;nextZoneReview=time+(difficulty>1.05?.18:.24);';
assert.equal(workerText.split(seam).length,2);
const shadowCode=`
 if(s[5]==='Cover 2'&&!scenarioInfo?.tracking&&!calledRun&&!extended&&passStyle==='standard'&&difficulty>1.05&&goal()>=35&&time>=1.7&&time<=3.8){
  const earlier=sim[Math.max(0,j-Math.round((iq.recognition+.15)/DT))].rx;
  const oldest=sim[Math.max(0,j-Math.round((iq.recognition+.30)/DT))].rx;
  const moving=(i,f)=>f(recognized[i],earlier[i])&&f(earlier[i],oldest[i]);
  for(let d=0;d<bases.length;d++){
   let k=zone[d],sign=Math.sign(bases[d].x);if(!flags[d]||k<0||!sign||!zoneEligible[d]||isBlocker(k))continue;
   const p=recognized[k],x=sign*p.x;
   const digCue=(now,prior)=>{const across=sign*(prior.x-now.x);return across>=.45&&across>=1.5*Math.abs(now.z-prior.z);};
   if(x<-1||x>12||p.z<8||p.z>18||!moving(k,digCue))continue;
   const candidates=recognized.flatMap((r,i)=>{
    if(i===k||isBlocker(i)||zone.some((a,j)=>j!==d&&flags[j]&&a===i)||sign*r.x<1||r.z<p.z-2||!moving(i,(n,b)=>n.z-b.z>=.50&&Math.abs(n.x-b.x)<=.78))return [];
    return [i];
   });
   if(candidates.length!==1)continue;
   const out=candidates[0],q=recognized[out];
   if(sign*q.x<17||q.z<p.z+2.5)continue;
   observe({time,dig:k,out,sign});zone[d]=out;
  }
 }
`;
let events=[];
const shadow=new Function('observe',workerText.replace(seam,shadowCode+seam)+'\nreturn calculateSimulation;')(x=>events.push(x));
const sets={
 dig:['go','dig','cross','hitch','flat'],
 isolated:['go','hitch','cross','hitch','flat'],
 twoVerticals:['go','seam','cross','hitch','flat'],
 insideCorner:['go','corner','cross','hitch','flat']
};
const groups={},flags=[];
for(const [label,routes] of Object.entries(sets))for(const mirror of [-1,1]){
 const key=label+':'+mirror;const m=groups[key]={fixtureCount:0,triggered:0,beforeRelease:0,openPairs:0,allPasses:0,changed:0,baseComplete:0,nextComplete:0,basePick:0,nextPick:0,newPicks:0,wideLost:0,outsideChanged:0,outsideGapDelta:[]};
 for(const need of [7,10,13])for(const variant of [0,2,4])for(let seed=0;seed<3;seed++){
  const caseId=[label,mirror,need,variant,seed].join(':');
  const q={...lab.scenario((diverse?'cover-two-break-held-20261221:':'cover-two-break:')+need+':'+variant+':'+seed,diverse),spot:35,down:2,need,variant,routes,mirror};
  const v=lab.input(q,'Cover 2'),frozen=JSON.stringify(v);m.fixtureCount++;
  // One prespecified release per seed; neither selection nor trigger knows throw choice.
  const release=[2.05,2.55,3.05][seed],job={kind:'throw-probe',release,diagnostics:true};
  const a=normal.calculateSimulation(v,job);events=[];const b=shadow(v,job);
  assert.equal(JSON.stringify(v),frozen);assert.equal(a.available,b.available);assert.equal(a.limit,b.limit);
  if(events.length){m.triggered++;m.beforeRelease+=Number(events.some(e=>e.time<=release));}
  if(label!=='dig'&&!diverse)assert.equal(events.length,0,'Control must not trigger: '+caseId);
  if(!events.length)assert.deepEqual(a,b,'Ungated physics drift: '+caseId);
  if(!a.available)continue;
  m.openPairs++;assert.equal(a.candidates.length,b.candidates.length);
  for(const [i,p] of a.candidates.entries()){
   const n=b.candidates[i];assert.equal(p.receiver,n.receiver);assert.equal(p.type,n.type);m.allPasses++;
   m.baseComplete+=Number(p.result==='COMPLETE');m.nextComplete+=Number(n.result==='COMPLETE');
   m.basePick+=Number(p.result==='INTERCEPTION');m.nextPick+=Number(n.result==='INTERCEPTION');
   if(p.result!==n.result){
    m.changed++;if(p.receiver===0)m.outsideChanged++;
    const newPick=p.result!=='INTERCEPTION'&&n.result==='INTERCEPTION';
    const wideLost=p.result==='COMPLETE'&&n.result!=='COMPLETE'&&p.receiver!==0&&p.diagnostics.releaseSeparation>=4&&(p.diagnostics.actualAttempt?.separation??0)>=3;
    m.newPicks+=Number(newPick);m.wideLost+=Number(wideLost);
    flags.push({caseId,release,receiver:p.receiver,type:p.type,from:p.result,to:n.result,priorCatchGap:p.diagnostics.actualAttempt?.separation??null,newCatchGap:n.diagnostics.actualAttempt?.separation??null,newPick,wideLost});
   }
   if(p.receiver===0&&p.type==='lob'&&p.diagnostics.targetDepth>=28&&p.diagnostics.actualAttempt&&n.diagnostics.actualAttempt)m.outsideGapDelta.push(n.diagnostics.actualAttempt.separation-p.diagnostics.actualAttempt.separation);
  }
 }
}
console.log(JSON.stringify({scope:'Synthetic paired throw probes, no deployment',diverse,groups,flags},null,2));
