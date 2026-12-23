'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const worker=require('../engine/simulation-worker.js'),prior=process.argv[2]?require(path.resolve(process.argv[2])):null;
const root=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').split('\n');
const get=name=>{const i=root.findIndex(x=>x.startsWith('function '+name+'('));assert(i>=0);const end=root[i].endsWith('}')?i:root.findIndex((x,j)=>j>i&&x==='}');return root.slice(i,end+1).join('\n');};
const model=new Function('const cl=(x,a,b)=>Math.min(b,Math.max(a,x)),P=(x,z)=>({x,z});'+['rolloutDistance','rolloutBrakingDistance','rolloutArc','qpos','scrambleRoles'].map(get).join('\n')+';let scenarioInfo,extended,ex,side,selectedQB="QB",PROFILES={QB:[3,15,8,0,90,1,7.2]};const baseQB=()=>P(0,-7);return {scrambleRoles,pose:(state,t)=>{({scenarioInfo,extended,ex,side}=state);return qpos(t)}};')();
const base={s:['ROLL','2nd',8,40,3.4,'Cover 3',[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:0,rush:4},seedPlay:443011,hot:{},eyes:[],extended:false,ex:0,side:0,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'QB',PROFILES:{QB:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:[0,0,0,0,0],opponentPressure:1,campaign:false};
const sample=[{x:-8,z:3},{x:8,z:3},{x:2,z:14},{x:15,z:22},{x:-13,z:-3}];
assert.equal(model.scrambleRoles(sample,[0,1,2,3,4],1,true)[1],'outlet');
assert.equal(model.scrambleRoles(sample,[0,1,2,3,4],-1,true)[0],'outlet');
assert.equal(model.scrambleRoles(sample,[0,2,3,4],1,true)[1],undefined);
assert.equal(model.scrambleRoles(sample,[0,1,2,3,4],1,false)[4],'outlet');
const roll={extended:true,ex:1.2,side:1,scenarioInfo:{playerRollout:true}};
assert.deepEqual(model.pose(roll,roll.ex),{x:0,z:-7});
assert(model.pose(roll,roll.ex+.40).x>model.pose({...roll,scenarioInfo:{}},roll.ex+.40).x);
assert.equal(model.pose({...roll,side:-1},roll.ex+.60).x,-model.pose(roll,roll.ex+.60).x);
assert(model.pose(roll,roll.ex+4).z<0&&model.pose(roll,roll.ex+4).x<=24);
const tally=()=>({secondRead:0,closedByRead:0,modeledOptions:0,passingWindows:0});
const totals={legacy:tally(),new:tally()},paired=[];let snaps=0,unchanged=0;
for(const scheme of ['Cover 1','Cover 2','Cover 3','Cover 0 blitz'])for(const line of [-.45,.15])for(const marker of [1.1,1.7,2.3,'late'])for(const side of [-1,1]){
 const input=structuredClone(base);input.seedPlay+=snaps;input.s[5]=scheme;input.scenarioInfo.variant=snaps%6;input.blockRatings.fill(line);
 if(scheme==='Cover 0 blitz'){input.scenarioInfo.rush=6;input.s[7]=input.s[7].slice(0,5);}
 const open=worker.calculateSimulation(input);snaps++;
 if(prior){assert.deepEqual(open,prior.calculateSimulation(input));unchanged++;}
 // Stress audit only: measure the existing pocket's physical end, then command a late roll in both arms.
 // This timing belongs to the test design; it is never exposed to the QB policy.
 if(marker==='late'&&open.contactTime===null)continue;
 const ex=marker==='late'?Math.max(.5,open.contactTime-.20):marker;
 for(const c of ['legacy','new']){
  const rollout={...input,extended:true,ex,side,scenarioInfo:{...input.scenarioInfo,...(c==='new'?{playerRollout:true}:{})}};
  if(prior&&c==='legacy')assert.deepEqual(worker.calculateSimulation(rollout),prior.calculateSimulation(rollout));
  if(open.limit<=ex)continue;
  const result=worker.calculateSimulation(rollout),frameCount=Math.floor(ex*60+1e-8)+1;
  assert.deepEqual(result.sim.slice(0,frameCount),open.sim.slice(0,frameCount),'cannot change the observed play before the rollout');
  const read=ex+.60,w=totals[c];w.secondRead+=Number(result.limit>read);w.closedByRead+=Number(result.limit<=read);
  // Test both outcomes on the same release; do not assign throw risk to already-dead plays.
  let options=0;
  if(result.limit>read){
   const r=worker.calculateSimulation(rollout,{kind:'throw-probe',release:read});
   assert(r.available&&r.candidates.length===15);
   options=r.candidates.filter(x=>x.catchChance>=.65&&x.pickRisk<=.12).length;
   w.modeledOptions+=options;w.passingWindows+=Number(options>0);
  }
  paired.push({seed:input.seedPlay,scheme,line,timing:marker,ex,side,model:c,limit:result.limit,options});
 }
}
console.log(JSON.stringify({scope:'Paired synthetic modeled plays. Rollouts attempted only if the same original pocket is still open. Second read at +0.60 s; window screen is indicative, not NFL-calibrated. Raw catch and pick formulas unchanged.',snaps,unchanged,totals,paired},null,2));
