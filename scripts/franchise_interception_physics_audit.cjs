'use strict';
// Add the production secured-contact proof to a test-only throw probe,
// without changing flight or selection; exercise direct and rare rebound picks.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {fixture}=require('./open_pocket_audit.cjs'),src=fs.readFileSync(require.resolve('../engine/simulation-worker.js'),'utf8'),mod={exports:{}};
assert(src.includes('candidates.push({receiver:i,type,pickRisk:'));
new Function('module',src.replace('candidates.push({receiver:i,type,pickRisk:', 'candidates.push({proof:securedInterception(actual),receiver:i,type,pickRisk:'))(mod);
let direct=0,tip=0,options=0,example=null;
outer:for(const seed of [271939,391847,589007,683217,793781])for(let i=0;i<128;i++){
 const input=fixture(i,seed),nr=input.scenarioInfo.rush,nc=11-nr;
 input.scenarioInfo.defensiveTraits={cv:Array.from({length:nc},(_,j)=>({id:'cv-'+j,position:'CB',rating:75})),ru:Array.from({length:nr},(_,j)=>({id:'ru-'+j,position:'EDGE',rating:75}))};
 if(i%5===0)input.mir=-1;if(i%9===2){input.extended=true;input.ex=.82;input.side=i%2?1:-1;input.scenarioInfo.playerRollout=true;}
 for(const release of [.72,1.06,1.43,1.94,2.33]){
  const result=mod.exports.calculateSimulation(input,{kind:'throw-probe',release:Math.round(release*60)/60,diagnostics:true,evidence:true});
  for(const c of result.candidates){options++;if(c.result!=='INTERCEPTION'){assert.equal(c.proof,null);continue;}
   const slots=input.scenarioInfo.defensiveTraits.cv.concat(input.scenarioInfo.defensiveTraits.ru);
   if(c.contact?.kind==='pick'){assert.equal(c.proof.index,c.contact.defender);assert.equal(c.proof.id,slots[c.contact.defender].id);assert.equal(c.proof.method,'direct');direct++;}
   else if(c.contact?.kind==='tip'&&c.diagnostics.tipRecovery?.secured&&c.diagnostics.tipRecovery.offense===false){assert.equal(c.proof.index,c.diagnostics.tipRecovery.defender);assert.equal(c.proof.id,slots[c.diagnostics.tipRecovery.defender].id);assert.equal(c.proof.tipper,c.contact.defender);assert.notEqual(c.proof.index,c.proof.tipper);assert.equal(c.proof.method,'deflected');tip++;example={seed,i,release,c};break outer;}
  }
 }
}
assert(direct>0&&tip>0,'Need actual direct and deflected interception physics cases');console.log(JSON.stringify({options,direct,tip,example}));
