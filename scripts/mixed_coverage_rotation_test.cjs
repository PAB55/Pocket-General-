'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const get=n=>src.match(new RegExp('^function '+n+'\\([^\n]*\\)\\{[^]*?^\\}','m'))[0];
const code=src.slice(src.indexOf('const extraConcepts='),src.indexOf('function safeHistory('));
const {mix,stock,shells,man,deep}=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));const isCampaign=()=>false;\n'+code+['coverOnePracticeScenario','coverTwoPracticeScenario','coverThreePracticeScenario','coverFourPracticeScenario','mixedPracticeScenario','coveragePracticeScenario'].map(get).join('\n')+'\nreturn {mix:mixedPracticeScenario,stock:coveragePracticeScenario,shells:modeledDefenseNames,man:manScheme,deep:deepCount};')();
const originals={'Cover 1':['cover1practice',[0,2]],'Cover 2':['cover2practice',[2,4]],'Cover 3':['cover3practice',[0,2]],'Cover 4':['cover4practice',[0,1]]};
const w=require('../engine/simulation-worker'),{fixture}=require('./open_pocket_audit.cjs');
let count=0,advanced=0,simCount=0,concepts=new Set();
for(let seed=0;seed<32;seed++){
 const deck=Array.from({length:44},(_,i)=>mix(i,seed));
 for(let n=0;n<deck.length;n++){
  const {play,info}=deck[n],cycle=Math.floor(n/11),rep=cycle%2,slot=n%11;
  if(slot<4){
   const [mode,slots]=originals[play[5]],authored=stock(mode,slots[rep]);
   assert.deepEqual(play,authored.play);
  }else{
   advanced++;assert(!Object.hasOwn(originals,play[5]));assert.equal(play[6].length,5);assert.equal(play[7].length+info.rush,11);assert.equal(info.coverage,play[5]);
   assert(!info.tracking);assert(!info.chartedCoverage);assert.equal(info.practiceCycle,cycle+1);
   if(man(info.coverage))assert(play[7].length-deep(info.coverage)>=5);
   if(seed<3){
    const inp={...fixture(0,914167+n*977),s:play,scenarioInfo:info,practiceCoverTwo:false,practiceCoverThree:false},r=w.calculateSimulation(inp);
    assert.equal(r.sim.length,721);assert.equal(r.sim[65].cv.length+r.sim[65].ru.length,11);for(const a of [...r.sim[65].cv,...r.sim[65].ru,...r.sim[65].rx])assert(Number.isFinite(a.x)&&Number.isFinite(a.z));simCount++;
   }
  }
  assert.equal(info.coverage,play[5]);assert.equal(info.practiceCoverTwo,false);assert.equal(info.practiceCoverThree,false);assert.equal(info.source,'MODELED MIXED COVERAGE PRACTICE');assert(!/cover [0-9]|quarters|robber|tampa/i.test(info.practiceCue));assert.equal(info.practiceRep,rep+1);
  if(n)assert.notEqual(play[5],deck[n-1].play[5]);count++;concepts.add(play[0]);
 }
 for(let n=0;n<44;n+=11)assert.deepEqual(deck.slice(n,n+11).map(v=>v.play[5]).sort(),shells.slice().sort());
 const flood=deck.slice(0,4).filter(d=>d.play[0]==='FLOOD');assert.deepEqual(flood.map(d=>d.play[5]).sort(),['Cover 1','Cover 3']);assert.deepEqual(flood[0].play[6],flood[1].play[6]);
 assert.deepEqual(deck.slice(11,15).filter(d=>d.play[0]==='SPACING').map(d=>d.play[5]).sort(),['Cover 2','Cover 4']);
}
assert.notDeepEqual(Array.from({length:11},(_,i)=>mix(i,0).play[5]),Array.from({length:11},(_,i)=>mix(i,4).play[5]));
console.log({fixtures:count,advanced,shells,simCount,concepts:concepts.size,authoredLayoutsUnchanged:true,noAdjacentRepeats:true,practiceAidsDisabled:true});
