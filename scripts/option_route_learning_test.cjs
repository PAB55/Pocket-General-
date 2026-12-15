'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s,worker,createLab){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const api=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+['observedOptionSample','observePositionalPolicy','positionalPolicySnapshot','positionalActionBias','routeFor'].map(get).join('\n')+';return {observedOptionSample,observePositionalPolicy,positionalPolicySnapshot,positionalActionBias,routeFor}')();
 const lab=createLab(s,worker),schemes=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'];let observed=0,changed=0,stable=0,mirrorCases=0;
 for(let i=0;i<48;i++){
  const q=lab.scenario('option-route:'+i,true),v=lab.input(q,schemes[i%6]),slot=1,[x,z]=v.s[6][slot][0];v.s[6][slot]=api.routeFor('option',x,z,1,q.need,100-q.spot,slot);v.hot[slot]='OPTION';
  const a=worker.calculateSimulation(v),again=worker.calculateSimulation(v);assert.equal(JSON.stringify(a),JSON.stringify(again));
  const stem=v.s[6][slot].at(-2),sample=api.observedOptionSample(a.sim,slot,stem,v.mir,2.8,1/60);if(sample){observed++;assert(['option-tight','option-space'].includes(sample.context));assert(sample.reward>=0&&sample.reward<=1);}
  const t=JSON.parse(JSON.stringify(v));t.RECEIVERS[slot][6]={'option-tight':{inside:-.45,outside:.45,hold:-.45},'option-space':{inside:-.45,outside:.45,hold:-.45}};const b=worker.calculateSimulation(t);if(JSON.stringify(a.sim.map(f=>f.rx[slot]))!==JSON.stringify(b.sim.map(f=>f.rx[slot])))changed++;
  const no={...t,hot:{}},neutral={...v,hot:{}};assert.equal(JSON.stringify(worker.calculateSimulation(no)),JSON.stringify(worker.calculateSimulation(neutral)));stable++;
  if(v.mir===-1)mirrorCases++;
  assert(a.sim.every(f=>Math.abs(f.rx[slot].x)<=25.800001));
 }
 assert(observed>0);assert(changed>0);assert(mirrorCases>0);
 const wr={pos:'WR'},sample={context:'option-tight',action:'inside',reward:1};for(let i=0;i<30;i++)assert(api.observePositionalPolicy(wr,sample,String(i)));assert(!api.observePositionalPolicy(wr,sample,'2'));assert(api.positionalActionBias(api.positionalPolicySnapshot(wr),'option-tight',5,2)>0);assert.equal(api.positionalActionBias(api.positionalPolicySnapshot(wr),'option-space',5,2),0);assert.equal(api.observedOptionSample([],1,[0,6],1,2,1/60),null);
 return {passed:true,physicalSituations:48,observed,changed,ordinaryRoutesUnchanged:stable,mirroredSituations:mirrorCases,contextIsolation:true,replayGuard:true};
}
module.exports=verify;if(require.main===module){const root=path.join(__dirname,'..');console.log(verify(fs.readFileSync(path.join(root,'index.html'),'utf8'),require('../engine/simulation-worker.js'),require('./physics_self_play.cjs').createLab));}
