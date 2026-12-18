'use strict';
// Pre-release-only benchmark. Output aggregates, never game/player identifiers.
const assert=require('node:assert/strict');
const {importFolder}=require('./train_tracking_experts.cjs');
const goodPoint=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=27&&z>=-11&&z<=110;
function samples(rows, weeks=[7,8,9]){
 const events=[],seen=new Set(),skip={notEligible:0,chart:0,noOutsideStem:0,duplicate:0};
 for(const row of rows){
  if(row.coverage!=='Cover 3'||!weeks.includes(row.week))continue;
  const id=/^BDB2025:(\d+):(\d+)$/.exec(row.id),tr=row.tracking,rush=row.rush,n=tr?.frames?.length??0;
  if(!id||tr?.hz!==10||!Number.isInteger(rush)||rush<2||rush>7||n<18||n>81||tr.coverageAssignments?.length!==11-rush||
    !tr.frames.every(f=>Array.isArray(f)&&f.length===44&&f.every(Number.isFinite))){skip.notEligible++;continue;}
  if(seen.has(row.id)){skip.duplicate++;continue;}seen.add(row.id);
  const point=(f,k)=>[tr.frames[f][2*k],tr.frames[f][2*k+1]];
  const where=tr.coverageAssignments.map((tag,i)=>({tag:String(tag).toUpperCase().trim(),k:11+rush+i}));
  const outs=where.filter(p=>p.tag==='3L'||p.tag==='3R').sort((a,b)=>point(0,a.k)[0]-point(0,b.k)[0]);
  const mid=where.filter(p=>p.tag==='3M');
  if(outs.length!==2||new Set(outs.map(x=>x.tag)).size!==2||mid.length!==1||point(0,outs[0].k)[0]>=-2||point(0,outs[1].k)[0]<=2){skip.chart++;continue;}
  const time=(n-1)/10;let count=0;
  for(const [side,db] of [[-1,outs[0].k],[1,outs[1].k]]){
   const x=[1,2,4].sort((a,b)=>side*(point(0,b)[0]-point(0,a)[0]))[0];
   if(side*point(0,x)[0]<12)continue;
   const latest=n-1,prev=latest-3,a=point(latest,x),b=point(prev,x),d=point(latest,db),e=point(prev,db),m=point(latest,mid[0].k);
   if(![a,b,d,e,m].every(p=>goodPoint(...p))||a[1]<12||(a[1]-b[1])/.3<4.5)continue;
   const [vx,vz]=[(d[0]-e[0])/.3,(d[1]-e[1])/.3],dx=d[0]-a[0],dz=d[1]-a[1];
   const family=time<2.3?'under2.3s':time<3?'2.3to3s':'3sAndOver';
   events.push({game:id[1],family,dx:side*dx,dz,distance:Math.hypot(dx,dz),vz,fastHeading:Math.hypot(vx,vz)>=2?Math.atan2(side*vx,vz)*180/Math.PI:null,middleDistance:Math.hypot(a[0]-m[0],a[1]-m[1])});
   count++;
  }
  if(!count)skip.noOutsideStem++;
 }
 return {events,skip};
}
function aggregate({events,skip}){
 const quant=(a,q)=>a.length?+a.slice().sort((a,b)=>a-b)[Math.floor((a.length-1)*q)].toFixed(2):null;
 const groups={};
 for(const family of ['all','under2.3s','2.3to3s','3sAndOver']){
  const rows=family==='all'?events:events.filter(a=>a.family===family),distinctGames=new Set(rows.map(x=>x.game)).size;
  const m={n:rows.length,distinctGames,reportable:rows.length>=30&&distinctGames>=6};
  if(m.reportable){
   m.aheadByOneYard=rows.filter(x=>x.dz>=1).length;
   for(const key of ['dx','dz','distance','vz','fastHeading','middleDistance']){
    const serie=rows.flatMap(x=>x[key]===null?[]:[x[key]]);
    m[key]={n:serie.length,p25:quant(serie,.25),p50:quant(serie,.5),p75:quant(serie,.75)};
   }
  }
  groups[family]=m;
 }
 return {groups,skip};
}
function selfTest(){
 const ids=['3L','FL','3M','HCL','3R','CFR','HCR'];
 const mk=(play,week=8,mir=1)=>({id:'BDB2025:'+Math.floor(play/5+2022010100)+':'+play,week,rush:4,coverage:'Cover 3',tracking:{hz:10,coverageAssignments:ids,frames:Array.from({length:25},(_,i)=>{
  const ps=Array.from({length:22},()=>[0,0]);
  ps[1]=[-18, i*.72];ps[4]=[18,i*.72];ps[15]=[-17, i*.72+3];ps[19]=[17,i*.72+3];ps[17]=[0,i*.50];
  return ps.flatMap(([x,z])=>[x*mir,z]);
 })}});
 const batch=Array.from({length:35},(_,i)=>mk(i));
 const sample=samples([...batch,mk(99,2),batch[0],{...mk(95),tracking:{...mk(95).tracking,coverageAssignments:ids.map(x=>x==='3R'?'3L':x)}}]);
 assert.equal(sample.events.length,70);assert.equal(sample.skip.duplicate,1);assert.equal(sample.skip.chart,1);
 const summary=aggregate(sample);
 assert.equal(summary.groups.all.aheadByOneYard,70);assert.equal(summary.groups.all.dz.p50,3);assert.equal(summary.groups.all.vz.p50,7.2);
 assert.deepEqual(aggregate(samples(batch)),aggregate(samples(batch.map((_,i)=>mk(i,8,-1)))));
 assert.equal(aggregate(samples([mk(1)])).groups.all.reportable,false);
 console.log(JSON.stringify({syntheticFixtures:38,checks:'pass'}));
}
module.exports={samples,aggregate};
if(require.main===module)(async()=>{
 const arg=process.argv[2];if(arg==='--self-test')return selfTest();
 if(!arg)throw Error('Usage: node scripts/cover3_tracking_benchmark.cjs <private BDB 2025 CSV folder>');
 const {rows,stats}=await importFolder(arg);
 const out=aggregate(samples(rows));
 if(!out.groups.all.reportable)throw Error('Insufficient charted Cover 3 tracking on fixed weeks 7–9 (need 30 qualifying stems, six games)');
 console.log(JSON.stringify({kind:'pre-release-observed-only',weeks:[7,8,9],importStats:stats,...out},null,2));
})().catch(e=>{console.error(e.message);process.exitCode=1});
