'use strict';
// Read-only diverse synthetic sample of actual physics closing the pocket, not a user-policy/league rate.
const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..'),W=require(root+'/engine/simulation-worker');
const lab=require('./diverse_physics_lab.cjs').createDiverseLab(fs.readFileSync(root+'/index.html','utf8'),W,require('./physics_self_play.cjs').createLab);
const covers=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],n=192;
const tally={pocket:{n:0,cap:0},roll:{n:0,cap:0}},examples=[];
for(let j=0;j<n;j++){
 const q=lab.scenario('safety-limit-held-20261225:'+j,true),input=lab.input(q,covers[j%6]);
 input.difficulty=[.87,1,1.13][Math.floor(j/6)%3];input.protection.extra=Math.floor(j/18)%3;const flat=W.calculateSimulation(input);
 tally.pocket.n++;if(flat.contactTime===null){if(flat.limit!==8)throw Error('unexpected limit');tally.pocket.cap++;if(examples.length<12)examples.push({j,mode:'pocket',spot:q.spot,cover:input.s[5],limit:flat.limit});}
 for(let dir of [-1,1]){
  const ex=.55+.2*(j%4);if(flat.limit<=ex)continue;
  const v={...input,extended:true,side:dir,ex,scenarioInfo:{...input.scenarioInfo,smoothRollout:true,playerRollout:true}};
  const r=W.calculateSimulation(v);
  tally.roll.n++;if(r.contactTime===null){if(r.limit!==8)throw Error('unexpected limit');tally.roll.cap++;if(examples.length<12)examples.push({j,mode:'roll',dir,spot:q.spot,cover:input.s[5],limit:r.limit});}
 }
}
console.log(JSON.stringify({scope:'192 diverse modeled plays, multiple difficulty and protection settings, untouched pocket and both eligible rollouts, no-throw safety cutoff, not observed NFL/user rate.',tally,examples},null,2))
