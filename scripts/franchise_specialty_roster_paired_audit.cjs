'use strict';
const fs=require('fs'),assert=require('assert/strict'),path=require('path'),root=path.resolve(__dirname,'..'),D=process.argv[2],W=require(root+'/engine/simulation-worker');
const a=JSON.parse(fs.readFileSync(D+'/baseline-inputs.json')),b=JSON.parse(fs.readFileSync(D+'/candidate-inputs.json'));assert.equal(a.length,312);assert.equal(b.length,312);
let exactInputs=0,changedInputs=0,exactControls=0,changedControls=0,shared=0,changedResults=0,lost=0,added=0,geometry=0;const schemes={},agent={old:{},new:{}};const out={old:{},new:{}};
const clean=v=>{const {defensiveTraits,...other}=v.scenarioInfo;return {...v,scenarioInfo:other};};
const incr=(o,k)=>o[k]=(o[k]||0)+1;
for(let k=0;k<a.length;k++){
 const x=a[k],y=b[k],u=x.input,v=y.input;
 assert.equal(x.team,y.team);assert.equal(x.opponent,y.opponent);assert.equal(x.scheme,y.scheme);assert.equal(x.rush,y.rush);assert.deepEqual(clean(u),clean(v));
 const t=u.scenarioInfo.defensiveTraits,z=v.scenarioInfo.defensiveTraits,changed=JSON.stringify(t)!==JSON.stringify(z);
 const scope=['Cover 6','Cover 9','Tampa 2','Cover 1 Robber','Cover 3 Sim Pressure'].includes(y.scheme)&&y.rush===4;
 const row=schemes[y.scheme+':'+y.rush]??={inputs:0,changed:0,shared:0,changedResults:0,old:{},new:{},lost:0,added:0};
 row.inputs++;assert.equal(new Set(z.cv.concat(z.ru).map(p=>p.id)).size,11);
 if(changed){assert(scope);changedInputs++;row.changed++;const xsim=W.calculateSimulation(u),ysim=W.calculateSimulation(v);assert.deepEqual(xsim.sim[0],ysim.sim[0]);geometry++;
 }else exactInputs++;
 if(scope){
  assert(y.note&&y.note.includes('simulated active roster'));
  if(y.scheme==='Cover 6'){assert.deepEqual(z.cv.slice(4).map(p=>p.position),['S','S','CB']);}
  if(y.scheme==='Cover 9'){assert.equal(z.cv[3].position,'CB');assert.deepEqual(z.cv.slice(4).map(p=>p.position),['CB','S','S']);}
  if(y.scheme==='Cover 3 Sim Pressure'){assert.deepEqual(z.ru.map(p=>p.position),['DT','DT','EDGE','LB']);assert.equal(z.cv[0].position,'EDGE');}
  if(y.scheme==='Tampa 2')assert.equal(z.cv[2].position,'LB');
  if(y.scheme==='Cover 1 Robber')assert.equal(z.cv[5].position,'S');
 }else assert.equal(y.note,'');
 for(const release of [.85,1.45,2.1]){
  const job={kind:'throw-probe',release},p=W.calculateSimulation(u,job),q=W.calculateSimulation(v,job);
  if(!changed){assert.deepEqual(p,q);exactControls+=p.candidates.length;continue;}
  if(p.available&&!q.available){lost+=p.candidates.length;row.lost+=p.candidates.length;continue;}
  if(!p.available&&q.available){added+=q.candidates.length;row.added+=q.candidates.length;continue;}
  if(!p.available&&!q.available)continue;assert.equal(p.candidates.length,q.candidates.length);changedControls+=p.candidates.length;
  for(let i=0;i<p.candidates.length;i++){
   const m=p.candidates[i],n=q.candidates[i];assert.equal(m.receiver,n.receiver);assert.equal(m.type,n.type);for(const r of [m,n])assert([r.pickRisk,r.catchChance].every(x=>Number.isFinite(x)&&x>=0&&x<=1));
   shared++;row.shared++;incr(out.old,m.result);incr(out.new,n.result);incr(row.old,m.result);incr(row.new,n.result);
   if(m.result!==n.result){changedResults++;row.changedResults++;}
  }
 }
 if(changed)for(const policy of ['balanced','vertical']){
  const p=W.calculateSimulation(u,{kind:'agent-snap',policy}),q=W.calculateSimulation(v,{kind:'agent-snap',policy});
  for(const z of [p,q])assert(Number.isFinite(z.gain)&&Number.isFinite(z.epa)&&Number.isFinite(z.end));incr(agent.old,p.result);incr(agent.new,q.result);
 }
}
console.log(JSON.stringify({inputs:a.length,exactInputs,changedInputs,exactControls,changedControls,shared,changedResults,lost,added,geometry,out,agent,schemes},null,2));
