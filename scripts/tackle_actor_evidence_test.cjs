'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..'),source=fs.readFileSync(root+'/engine/simulation-worker.js','utf8'),html=fs.readFileSync(root+'/index.html','utf8'),W=require(root+'/engine/simulation-worker'),L=require('./diverse_physics_lab.cjs').createDiverseLab(html,W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
const old=source.replace(' if(frames)delete e.returnTackler;\n','').replace('if(frames)e.returnTackler=off.indexOf(nearest);','');assert.notEqual(old,source);
const lines=html.split('\n'),start=lines.findIndex(x=>x.startsWith('function visualTackleContact(')),end=lines.findIndex((x,i)=>i>start&&x==='}'),visual=lines.slice(start,end+1).join('\n');
function instrument(src){
 const ins=src.replace('   candidates.push({receiver:i,type,pickRisk:',`   let receipt=null;
   if(actual.result==='COMPLETE'||actual.result==='INTERCEPTION'){
     ${visual}
     const returning=actual.result==='INTERCEPTION',o=returning?runInterception({...actual}):runAfterCatch({...actual}),frames=o.runFrames;
     const rows=[];
     if(o.deadReason==='TACKLED'){
      const final=frames.at(-1),carrier=f=>returning?(o.pickDef<f.cv.length?f.cv[o.pickDef]:f.ru[o.pickDef-f.cv.length]):f.rx[o.i],opponents=f=>returning?[...f.rx,...f.ol,f.qb]:[...f.cv,...f.ru],closest=f=>opponents(f).map((p,i)=>({i,d:dist(p,carrier(f))})).sort((a,b)=>a.d-b.d)[0];
      const causal=returning?[closest(final).i]:o.tacklers;
      for(let k=Math.max(0,frames.length-13);k<frames.length;k++){
       const f=frames[k],at=o.end-(frames.length-1-k)*DT,a=closest(f),op=opponents(f),valid=causal.map(i=>({i,d:dist(op[i],carrier(f))})).sort((a,b)=>a.d-b.d)[0];
       const p=visualTackleContact(o,at,f,f.qb||qb(at)),index=p?(returning?(p.key==='rx'?p.i:p.key==='ol'?5+p.i:10):(p.key==='cv'?p.i:f.cv.length+p.i)):null;
       rows.push({old:a.d<2.25?a.i:null,actual:valid.d<2.25?valid.i:null,index,gap:a.d,causalGap:valid.d,causal});
      }
     }
     receipt={returning,rows,tackler:o.returnTackler??null,reason:o.deadReason,gain:o.gain,yac:o.yac,returnYards:o.returnYards,epa:calculateEPA(o,decisionState(),null)?.value,frames,end:o.end,pickDef:o.pickDef,tacklers:o.tacklers};
   }
   candidates.push({receipt,receiver:i,type,pickRisk:`);assert.notEqual(ins,src);return new Function(ins+'\nreturn calculateSimulation;')();
}
const A=instrument(old),B=instrument(source);const block=process.env.TACKLE_BLOCK||'regression',seeds=+(process.env.TACKLE_N||12);let n=0,totals={COMPLETE:{plays:0,frames:0,correctedWrong:0,correctedWhistle:0,filtered:0},INTERCEPTION:{plays:0,frames:0,correctedWrong:0,correctedWhistle:0,filtered:0}},frameChecks=0;
for(let j=0;j<seeds;j++){
 const q=L.scenario('tackle-actor-'+block+':'+j,true);q.spot=[3,10,25,50,75,90][Math.floor(j/6)%6];q.need=Math.min(q.need,100-q.spot);const v=L.input(q,covers[j%6]);
 for(const release of [.85,1.45,2.1]){
  const job={kind:'throw-probe',release},a=A(v,job),b=B(v,job);assert.deepEqual({...a,candidates:[]},{...b,candidates:[]});assert.equal(a.candidates.length,b.candidates.length);
  for(let i=0;i<a.candidates.length;i++){
   n++;const {receipt:x,...ar}=a.candidates[i],{receipt:y,...br}=b.candidates[i];assert.deepEqual(ar,br);
   if(!x){assert.equal(y,null);continue;}const {rows:oldRows,tackler:oldId,...before}=x,{rows,tackler,...after}=y;assert.deepEqual(before,after);frameChecks+=after.frames.length;
   if(y.reason!=='TACKLED'){assert.equal(tackler,null);continue;}const z=totals[ar.result];z.plays++;
   if(ar.result==='INTERCEPTION')assert.equal(tackler,rows.at(-1).causal[0]);else assert.equal(tackler,null);
   for(const [k,f] of rows.entries()){
    z.frames++;assert.equal(f.index,f.actual,'visual actor must be causally recorded and within 2.25 yards');
    if(f.old!==null&&!f.causal.includes(f.old)){z.correctedWrong++;z.filtered+=f.actual===null;z.correctedWhistle+=+(k===rows.length-1);}
   }
  }
 }
}
assert(totals.COMPLETE.correctedWrong>0);assert(totals.INTERCEPTION.plays>0);console.log(JSON.stringify({block,n,frameChecks,totals,exactFootball:true},null,2));
