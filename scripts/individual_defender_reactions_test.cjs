'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),worker=fs.readFileSync(path.join(__dirname,'..','engine/simulation-worker.js'),'utf8');
function get(name){const lines=source.split('\n'),i=lines.findIndex(x=>x.startsWith('function '+name+'('));if(i<0)throw Error(name);const j=lines[i].endsWith('}')?i:lines.findIndex((x,k)=>k>i&&x.startsWith('}'));return lines.slice(i,j+1).join('\n');}
const {baselineKernel,normalizeLiveResolver}=require('./shadow_kernel_parity.cjs');
const baseline=baselineKernel(worker);
assert.ok(baseline.includes(get('passReactions')),'Defender reaction kernel diverged');
assert.ok(baseline.includes(normalizeLiveResolver(get('resolvePassFlight'))),'Pass resolver diverged');
assert.throws(()=>normalizeLiveResolver(get('resolvePassFlight').replace('cover3FlightPreviewActive()?new Set():null','false?new Set():null')),/Cover 3 preview interface changed/);
const reaction=new Function('scenarioInfo','difficulty',`
 const coverageModel=null,s=[null,null,null,null,null,'Cover 3'],cl=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),noise=()=>.5,deepRole=()=>false,man=()=>false,isBlocker=()=>false,defenseIQ=()=>({breakDelay:.16}),frameAt=()=>({cv:[{x:0,z:8}],rx:[]}),qb=()=>({x:0,z:-5});
 ${get('passReactions')}
 return passReactions(1,2,{x:0,z:10})[0];
`);
const trait=(rating,id='db')=>({defensiveTraits:{cv:[{id,rating}]}});
const neutral=reaction({},1.13),average=reaction(trait(75),1.13),strong=reaction(trait(99),1.13),weak=reaction(trait(55),1.13);
assert.deepEqual(neutral,average);assert.ok(strong.delay<average.delay&&weak.delay>average.delay&&strong.speed>average.speed&&weak.speed<average.speed);
assert.deepEqual(reaction({...trait(99),tracking:true},1.13),neutral);assert.deepEqual(reaction(trait(99,null),1.13),neutral);assert.deepEqual(reaction(trait(99),1),reaction({},1));assert.deepEqual(reaction(trait(NaN),1.13),neutral);
const record=new Function('return '+get('recordOpponentBallEvidence'))();
const club={roster:[{id:'db',pos:'CB'},{id:'edge',pos:'EDGE'}]},info={defensiveTraits:{cv:[{id:'db'}],ru:[{id:'edge'}]}};
const chance=(defender,rusher,outcome,pickChance=.2,tipChance=.3)=>({defender,rusher,outcome,pickChance,tipChance});
const e={result:'INCOMPLETE',contactOpportunities:[chance(0,false,'miss'),chance(1,true,'tip')]};
assert.equal(record(club,info,e,'a'),2);assert.equal(record(club,info,e,'a'),0);
const db=club.roster[0].ballContactDevelopment.roles.coverage,edge=club.roster[1].ballContactDevelopment.roles.rush;
assert.equal(db.misses,1);assert.equal(edge.tips,1);assert.equal(db.expectedPicks,.2);assert.equal(edge.expectedTips,.3);
assert.equal(record(club,info,{result:'INTERCEPTION',contactOpportunities:[chance(0,false,'pick')]},'b'),1);assert.equal(db.picks,1);assert.equal(db.opportunities,2);
assert.equal(record(club,info,{result:'COMPLETE',contactOpportunities:[chance(0,true,'miss'),chance(1,true,'miss',.8,.8)]},'c'),0);
assert.equal(record(club,{...info,tracking:true},e,'d'),0);assert.equal(record(club,info,{result:'SACK',contactOpportunities:e.contactOpportunities},'e'),0);assert.equal(record(club,info,{result:'COMPLETE',contactOpportunities:[]},'f'),0);
assert.ok(get('resolvePassFlight').includes('}else{\n     let roll=noise(contactSeed+d.i*173);contactOpportunities.push'));
console.log('Defender rating direction, neutral/historical isolation, real opportunity accounting and duplicate rejection passed.');
