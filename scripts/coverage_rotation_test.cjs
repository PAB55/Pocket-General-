'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const pick=name=>src.match(new RegExp('^function '+name+'\\([^\\n]*\\)\\{[^]*?^\\}','m'))[0];
const make=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));\n'+['routeFor','coverOnePracticeScenario','coverTwoPracticeScenario','coverThreePracticeScenario','coverFourPracticeScenario','coveragePracticeScenario'].map(pick).join('\n')+'\nreturn coveragePracticeScenario')();
const w=require('../engine/simulation-worker'),{fixture}=require('./open_pocket_audit.cjs');
const plans={cover1practice:['FLOOD','MESH','DAGGER'],cover2practice:['VERTICAL STRETCH','SMASH','SPACING'],cover3practice:['FLOOD','STICK','CURL FLAT'],cover4practice:['SPACING','DAGGER','SCISSORS']};
let clips=0;
for(const [mode,concepts] of Object.entries(plans)){
 const deck=Array.from({length:6},(_,n)=>make(mode,n));
 assert.equal(new Set(deck.map(p=>p.info.id)).size,6);
 assert.equal(new Set(deck.map(p=>p.info.variant)).size,3);
 assert.deepEqual(deck.map(p=>p.play[0]),concepts.flatMap(c=>[c,c]));
 assert.deepEqual(make(mode,6),deck[0]);assert.deepEqual(make(mode,7),deck[1]);
 for(let n=0;n<6;n+=2){
  const [a,b]=deck.slice(n,n+2);
  assert.deepEqual(a.play.slice(0,5),b.play.slice(0,5));
  assert.deepEqual(a.play[6].slice(0,4),b.play[6].slice(0,4));
  assert.equal(a.info.variant,b.info.variant);
  assert.equal(a.info.practicePair,n/2+1);assert.equal(b.info.practicePair,n/2+1);
  assert.equal(a.info.practiceRep,1);assert.equal(b.info.practiceRep,2);
  if(mode==='cover1practice'){
   assert.deepEqual(a.play[6],b.play[6]);
   assert.deepEqual([a.info.coverage,b.info.coverage],['Cover 1','Cover 3']);
  }else{
   const ab=mode==='cover2practice'?'Cover 2':mode==='cover4practice'?'Cover 4':'Cover 3';
   if(mode==='cover4practice')for(const v of [a,b]){assert(!v.info.practiceCoverThree);assert.match(v.info.source,/MODELED/);assert(v.info.practiceReview.length>30);}
   assert.deepEqual([a.info.coverage,b.info.coverage],[ab,ab]);
   assert.notDeepEqual(a.play[6][4],b.play[6][4]);
  }
  const play=slot=>w.calculateSimulation({...fixture(0,914167+n/2*977),s:slot.play,scenarioInfo:slot.info,
   practiceCoverTwo:slot.info.practiceCoverTwo,practiceCoverThree:slot.info.practiceCoverThree});
  const simA=play(a),simB=play(b);
  assert.equal(simA.contactTime,simB.contactTime);
  assert.deepEqual(simA.sim[132].ru,simB.sim[132].ru);
  for(const sim of [simA,simB]){
   assert.equal(sim.sim.length,721);assert.equal(sim.sim[132].rx.length,5);assert.equal(sim.sim[132].cv.length,7);
   for(const p of [...sim.sim[132].rx,...sim.sim[132].cv]) assert(Number.isFinite(p.x)&&Number.isFinite(p.z));
   clips++;
  }
  assert.notDeepEqual(simA.sim[132].cv,simB.sim[132].cv,'The changed read must change the defense');
 }
}
console.log({modes:Object.keys(plans),conceptsPerMode:3,matchedPairs:clips/2,clips});
