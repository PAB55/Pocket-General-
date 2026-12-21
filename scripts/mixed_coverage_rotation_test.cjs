'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const get=n=>src.match(new RegExp('^function '+n+'\\([^\n]*\\)\\{[^]*?^\\}','m'))[0];
const names=['routeFor','coverOnePracticeScenario','coverTwoPracticeScenario','coverThreePracticeScenario','coverFourPracticeScenario','mixedPracticeScenario','coveragePracticeScenario'];
const {mix,stock}=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x));let deckSerial=0;\n'+names.map(get).join('\n')+'\nreturn {mix:mixedPracticeScenario,stock:coveragePracticeScenario};')();
const shells=['Cover 1','Cover 2','Cover 3','Cover 4'];
const originals={'Cover 1':['cover1practice',[0,2]],'Cover 2':['cover2practice',[2,4]],'Cover 3':['cover3practice',[0,2]],'Cover 4':['cover4practice',[0,1]]};
let count=0;
for(let seed=0;seed<32;seed++){
 const deck=Array.from({length:16},(_,i)=>mix(i,seed));
 for(let n=0;n<deck.length;n++){
  const {play,info}=deck[n],rep=Math.floor(n/4)%2;
  const [mode,slots]=originals[play[5]],fixture=stock(mode,slots[rep]);
  assert.deepEqual(play,fixture.play);assert.equal(info.coverage,play[5]);
  assert.equal(info.practiceCoverTwo,false);assert.equal(info.practiceCoverThree,false);
  assert.equal(info.source,'MODELED MIXED COVERAGE PRACTICE');assert(!/cover [1-4]|quarters/i.test(info.practiceCue));
  if(n)assert.notEqual(play[5],deck[n-1].play[5]);count++;
 }
 for(let n=0;n<16;n+=4)assert.deepEqual(deck.slice(n,n+4).map(v=>v.play[5]).sort(),shells);
 const flood=deck.slice(0,4).filter(d=>d.play[0]==='FLOOD');
 assert.deepEqual(flood.map(d=>d.play[5]).sort(),['Cover 1','Cover 3']);assert.deepEqual(flood[0].play[6],flood[1].play[6]);
 assert.deepEqual(deck.slice(4,8).filter(d=>d.play[0]==='SPACING').map(d=>d.play[5]).sort(),['Cover 2','Cover 4']);
}
assert.notDeepEqual(Array.from({length:4},(_,i)=>mix(i,0).play[5]),Array.from({length:4},(_,i)=>mix(i,4).play[5]));
console.log({fixtures:count,shells,authoredLayoutsUnchanged:true,noAdjacentRepeats:true,practiceAidsDisabled:true});
