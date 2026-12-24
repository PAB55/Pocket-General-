'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..'),src=fs.readFileSync(root+'/engine/simulation-worker.js','utf8'),W=require(root+'/engine/simulation-worker');
const L=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];
const ins=src.replace('   candidates.push({receiver:i,type,pickRisk:',`   let receipt=null;
   if(actual.result==='COMPLETE'){
     const at=actual.end,last=Math.max(actual.release,at-DT),span=Math.max(1e-6,at-last),prev=flightSample(actual,last),now=flightSample(actual,at),ret=runAfterCatch({...actual}),run=ret.runFrames;
     const rows=[];
     if(span>DT*.99&&run.length>1)for(const key of ['rx','ol','cv','ru'])for(let j=0;j<now[key].length;j++){
       if(key==='rx'&&j===i)continue;
       const p=prev[key][j],q=now[key][j],a=run[0][key][j],b=run[1][key][j],u=[(q.x-p.x)/span,(q.z-p.z)/span],v=[(b.x-a.x)/DT,(b.z-a.z)/DT];
       rows.push({key,j,jump:Math.hypot(v[0]-u[0],v[1]-u[1]),speed:Math.hypot(...u),after:Math.hypot(...v),boundary:Math.abs(q.x)>25.5||q.z>goal()+7.8||q.z<-s[3]-9.8});
     }
     let overlaps=0,framesN=0;for(const f of run){const v=f.rx[i];for(const d of [...f.cv,...f.ru]){framesN++;overlaps+=dist(v,d)<.5;}}
     receipt={overlaps,framesN,rows,reason:ret.deadReason,gain:ret.gain,yac:ret.yac,epa:calculateEPA(ret,decisionState(),null)?.value,frames:run.length};
   }
   candidates.push({receipt,receiver:i,type,pickRisk:`);
assert.notEqual(src,ins);
const calc=new Function(ins+'\nreturn calculateSimulation;')();
const seeds=+(process.env.TEAM_N||12),prefix=process.env.TEAM_BLOCK||'base';
let samples=[{rx:[],ol:[],cv:[],ru:[]},{rx:[],ol:[],cv:[],ru:[]}],throws=0,completions=0,continued=0,boundary=[0,0],gainChanged=0,reasonChanged=0,epaChanged=0,expectedDiff=0,meanGain=[0,0],epaSum=[0,0],overlap=[0,0],framesN=[0,0],reasons=[{},{}],examples=[];
for(let j=0;j<seeds;j++){
 const q=L.scenario('yac-team-'+prefix+':'+j,true);q.spot=[10,25,50,75][j%4];q.need=Math.min(q.need,100-q.spot);
 const inp=L.input(q,covers[j%6]);
 const on=inp,off={...inp,scenarioInfo:{...inp.scenarioInfo,yacTeamMomentum:false}};
 for(const release of [.85,1.45,2.1]){
  const job={kind:'throw-probe',release},a=calc(off,job),b=calc(on,job);assert.deepEqual({...a,candidates:[]},{...b,candidates:[]});
  assert.equal(a.candidates.length,b.candidates.length);
  for(let k=0;k<a.candidates.length;k++){
   const {receipt:x,...u}=a.candidates[k],{receipt:y,...v}=b.candidates[k];throws++;
   assert.equal(u.result,v.result);assert.equal(u.receiver,v.receiver);assert.equal(u.type,v.type);
   if(JSON.stringify(u)!==JSON.stringify(v))expectedDiff++;
   if(!x){assert.equal(y,null);continue;}assert(y);completions++;
   if(x.rows.length||y.rows.length)continued++;
   gainChanged+=x.gain!==y.gain;reasonChanged+=x.reason!==y.reason;epaChanged+=x.epa!==y.epa;
   if((x.reason!==y.reason||Math.abs(x.gain-y.gain)>5)&&examples.length<10)examples.push({j,release,i:u.receiver,type:u.type,old:{gain:x.gain,reason:x.reason,epa:x.epa},new:{gain:y.gain,reason:y.reason,epa:y.epa}});
   for(const [h,r] of [x,y].entries()){meanGain[h]+=r.gain;epaSum[h]+=r.epa;overlap[h]+=r.overlaps;framesN[h]+=r.framesN;reasons[h][r.reason]=(reasons[h][r.reason]||0)+1;
    for(const row of r.rows){if(row.boundary){boundary[h]++;continue;}samples[h][row.key].push(row);}}
  }
 }
}
const result=samples.map(group=>Object.fromEntries(Object.entries(group).map(([k,rr])=>{const a=rr.map(r=>r.jump).sort((a,b)=>a-b),v=rr.map(r=>r.speed).sort((a,b)=>a-b),p=(x,f)=>x[Math.ceil(x.length*f)-1];return [k,{n:a.length,p50:p(a,.5),p95:p(a,.95),p99:p(a,.99),max:a.at(-1),speedP99:p(v,.99),speedMax:v.at(-1),above1:a.filter(x=>x>1).length,above2:a.filter(x=>x>2).length}];})));
assert.equal(expectedDiff,0);for(const key of ['rx','ol','cv','ru']){assert(result[0][key].p95>result[1][key].p95);assert(result[1][key].max<=(key==='cv'||key==='ru'?.334:.217));}console.log(JSON.stringify({throws,completions,continued,boundary,result,expectedDiff,gainChanged,reasonChanged,epaChanged,meanGain:meanGain.map(x=>x/completions),epaSum,overlap,framesN,reasons,examples},null,2));
