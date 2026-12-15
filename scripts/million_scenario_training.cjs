'use strict';
// Million-scenario curriculum. Fast surrogate training is never represented as full physics.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const RUNS=['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER','DUO','TOSS'],PASSES=['balanced','quick','vertical','patient','late'],DEF=['Cover 1','Cover 2','Cover 3','Cover 4','Cover 0 blitz','Cover 2 Man'],CTX=['normal','short','long','redzone'];
const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),rng=seed=>{let x=seed>>>0||1;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/4294967296}};
const key=(c,o,d)=>c+'|'+o+'|'+d;
function situation(r){const spot=15+Math.floor(r()*77),down=1+Math.floor(r()*3),need=Math.min(100-spot,2+Math.floor(r()*14));return {spot,down,need,context:spot>=80?'redzone':need<=4?'short':down>=2&&need>=9?'long':'normal'};}
function buildPilot(api,seed=73,perCell=4){
 if(!Number.isInteger(perCell)||perCell<2||perCell>100)throw Error('Invalid pilot budget');
 const cells={},situations=Object.fromEntries(CTX.map(c=>[c,[]]));let i=0;
 while(CTX.some(c=>situations[c].length<perCell)){const q=api.scenario('million-pilot:'+seed+':'+i++);if(situations[q.context].length<perCell)situations[q.context].push(q);}
 for(const c of CTX)for(const o of RUNS.concat(PASSES))for(const d of DEF)cells[key(c,o,d)]=situations[c].map(q=>{const e=api.play(q,o,d);return {spot:q.spot,down:q.down,need:q.need,result:e.result,gain:e.gain,returnEndZ:e.returnEndZ??null,returnTD:!!e.returnTD,deadReason:e.deadReason??null};});
 return {schema:1,seed,perCell,uniqueSituations:CTX.length*perCell,physicalEvaluations:CTX.length*(RUNS.length+PASSES.length)*DEF.length*perCell,cells};
}
function createTrainer(workerSource,reference,pilot){
 const lines=workerSource.split('\n'),get=n=>{const i=lines.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const epa=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+['arcadeEP','lookupEP','calculateEPA'].map(get).join('\n')+';return calculateEPA')();
 if(!reference||!['run_rate','completion','interception','sack','rush_gain','complete_gain'].every(k=>Number.isFinite(reference[k]))||reference.sack<0||reference.sack>1||reference.completion+reference.interception>1)throw Error('Invalid reference');
 for(const c of CTX)for(const o of RUNS.concat(PASSES))for(const d of DEF){const a=pilot?.cells?.[key(c,o,d)];if(!Array.isArray(a)||!a.length||a.some(e=>!Number.isFinite(e.gain)))throw Error('Invalid pilot cell');}
 function sample(q,o,d,r){
  const run=RUNS.includes(o),cell=pilot.cells[key(q.context,o,d)],u=r(),v=r(),x=r(),y=r();let e;
  // Partial pooling: 8 NFL-aggregate pseudo-observations per cell, physical outcomes retain matchup information.
  if(u<cell.length/(cell.length+8)){let candidates=cell;if(cell.every(a=>Number.isFinite(a.spot)&&Number.isFinite(a.down)&&Number.isFinite(a.need))){candidates=cell.map(a=>({a,d:Math.abs(a.spot-q.spot)/12+Math.abs(a.need-q.need)/4+Math.abs(a.down-q.down)*.8})).sort((a,b)=>a.d-b.d).slice(0,Math.min(4,cell.length)).map(x=>x.a);}const a=candidates[Math.min(candidates.length-1,Math.floor(v*candidates.length))];e={...a,returnEnd:a.returnEndZ===null?undefined:{z:a.returnEndZ}};if(Number.isFinite(a.spot)){e.returnTD=e.result==='INTERCEPTION'&&Number.isFinite(a.returnEndZ)&&q.spot+a.returnEndZ<=0;if(e.deadReason==='SAFETY'&&q.spot+e.gain>0)e.deadReason='TACKLED';}}
  else if(run){const raw=v<.14?-1-Math.floor(x*3):v>.85?12+x*12:1+x*4;const gain=Math.round(raw*reference.rush_gain/4.347);e={result:'HANDOFF',gain};}
  else if(v<reference.sack)e={result:'SACK',gain:-Math.round(3+x*6)};
  else {const a=(v-reference.sack)/(1-reference.sack);if(a<reference.interception)e={result:'INTERCEPTION',gain:0,target:{z:Math.round(4+x*24)}};else if(a<reference.interception+reference.completion){const gain=Math.round((x<.15?18+y*18:3+y*11)*reference.complete_gain/11.267);e={result:'COMPLETE',gain};}else e={result:'INCOMPLETE',gain:0};}
  if(e.result==='PLAY DEAD')e={result:'INCOMPLETE',gain:0};if(e.result==='COMPLETE'||e.result==='HANDOFF')e.gain=cl(e.gain,-q.spot,100-q.spot);
  const value=epa(e,q,null)?.value;if(!Number.isFinite(value))throw Error('Nonfinite reward');
  return {epa:value,result:e.result,gain:e.gain};
 }
 const fresh=seed=>({schema:1,seed,completed:0,evaluations:0,counts:{run:0,pass:0},outcomes:{},policies:{offense:{},defense:{}}});
 function choose(row,actions,r,prior){if(r()<.18)return actions[Math.floor(r()*actions.length)];let best=actions[0],score=-Infinity;for(const a of actions){const z=row[a],v=(z?.mean||0)*Math.min(1,(z?.n||0)/24)+(a===prior?.07:0)+r()*.025;if(v>score){score=v;best=a;}}return best;}
 function observe(p,c,a,v){const z=(p[c]??={})[a]??={n:0,mean:0};z.n++;z.mean+=(cl(v,-3,3)-z.mean)/z.n;}
 function familyRate(q,p){const row=p[q.context]||{},best=a=>Math.max(0,...a.map(k=>(row[k]?.mean||0)*Math.min(1,(row[k]?.n||0)/24))),prior=q.context==='short'?.60:q.context==='long'?.22:q.context==='redzone'?.48:reference.run_rate;return cl(prior+cl((best(RUNS)-best(PASSES))*.12,-.12,.12),.12,.72);}
 function advance(state,count){
  if(state?.schema!==1||!Number.isSafeInteger(state.seed)||!Number.isSafeInteger(state.completed)||state.completed<0||!Number.isSafeInteger(count)||count<0||state.completed+count>100000000)throw Error('Invalid training state or budget');
  const end=state.completed+count,op=state.policies.offense,dp=state.policies.defense;
  for(let i=state.completed;i<end;i++){
   const r=rng((state.seed^Math.imul(i+1,2654435761))>>>0),q=situation(r),c=q.context,run=r()<familyRate(q,op),o=choose(op[c]||{},run?RUNS:PASSES,r,run?'INSIDE ZONE':'balanced'),d=choose(dp[c]||{},DEF,r,'Cover 3'),alt=DEF[(DEF.indexOf(d)+1+Math.floor(r()*5))%6],shared=(r()*4294967296)>>>0;
   const e=sample(q,o,d,rng(shared)),ref=d==='Cover 3'?e:sample(q,o,'Cover 3',rng(shared)),a=alt==='Cover 3'?ref:sample(q,o,alt,rng(shared));
   state.evaluations+=1+Number(d!=='Cover 3')+Number(alt!=='Cover 3');state.counts[run?'run':'pass']++;state.outcomes[e.result]=(state.outcomes[e.result]||0)+1;observe(op,c,o,e.epa);observe(dp,c,d,ref.epa-e.epa);observe(dp,c,alt,ref.epa-a.epa);
  }
  state.completed=end;return state;
 }
 return {fresh,advance,sample};
}
function cli(){
 const root=path.join(__dirname,'..'),target=Number(process.argv[2]||1000000),file=path.resolve(process.argv[3]||path.join(root,'training','million-checkpoint.json')),seed=Number(process.argv[4]||20261215);
 if(!Number.isSafeInteger(target)||target<1||target>100000000||!Number.isSafeInteger(seed))throw Error('Invalid CLI budget/seed');
 const source=fs.readFileSync(path.join(root,'index.html'),'utf8'),workerSource=fs.readFileSync(path.join(root,'engine/simulation-worker.js'),'utf8'),labSource=fs.readFileSync(path.join(root,'scripts/physics_self_play.cjs'),'utf8'),mixedSource=fs.readFileSync(path.join(root,'scripts/mixed_physics_self_play.cjs'),'utf8'),referenceSource=fs.readFileSync(path.join(root,'data/calibration/2026.json'),'utf8'),reference=JSON.parse(referenceSource).league,worker=require('../engine/simulation-worker.js'),api=require('./mixed_physics_self_play.cjs').createMixedLab(source,worker,require('./physics_self_play.cjs').createLab);
 const fingerprint=crypto.createHash('sha256').update(JSON.stringify([source,workerSource,labSource,mixedSource,referenceSource,fs.readFileSync(__filename,'utf8')])).digest('hex');
 fs.mkdirSync(path.dirname(file),{recursive:true});const save=x=>{fs.writeFileSync(file+'.tmp',JSON.stringify(x,null,2)+'\n');fs.renameSync(file+'.tmp',file);};
 let bundle=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):null;
 if(bundle&&(bundle.fingerprint!==fingerprint||bundle.state.seed!==seed||bundle.state.completed>target))throw Error('Checkpoint incompatible with source, seed or budget');
 if(!bundle){bundle={fingerprint,pilot:buildPilot(api,seed^73,4),state:null};bundle.state=createTrainer(workerSource,reference,bundle.pilot).fresh(seed);save(bundle);}
 const trainer=createTrainer(workerSource,reference,bundle.pilot);
 while(bundle.state.completed<target){trainer.advance(bundle.state,Math.min(50000,target-bundle.state.completed));save(bundle);console.log('Completed '+bundle.state.completed+'/'+target+' fast scenarios');}
 const before=JSON.stringify(bundle.state),validation=[api.evaluateFrozen(bundle.state.policies,99173,300),api.evaluateFrozen(bundle.state.policies,99191,300)];if(JSON.stringify(bundle.state)!==before)throw Error('Validation mutated checkpoint');
 bundle.validation=validation;bundle.release={offense:validation.every(x=>x.promotion.offense.eligible),defense:validation.every(x=>x.promotion.defense.eligible),deploy:false};save(bundle);console.log(JSON.stringify({completed:bundle.state.completed,evaluations:bundle.state.evaluations,physicalPilot:bundle.pilot.physicalEvaluations,release:bundle.release}));
}
module.exports={buildPilot,createTrainer};if(require.main===module)cli();
