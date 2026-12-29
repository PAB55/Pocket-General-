'use strict';
// Display and control changes from docs/quarterback-feel-v216.md. None of them may touch a result or a grade.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const between=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,a);return src.slice(i,j);};

// The clock drains to zero exactly when the pocket closes, and stays hidden where the read is the test.
const clockSource=between('function pocketClock(){','function syncPocketClock(');
const clock=(o={})=>{const v={phase:'live',helmet:false,elite:false,hands:false,run:null,info:null,limit:4,t:1,...o};
 return new Function('phase','helmet','eliteMode','continuousQBMode','calledRun','scenarioInfo','limit','t','cl',clockSource+'return pocketClock();')(v.phase,v.helmet,()=>v.elite,()=>v.hands,v.run,v.info,v.limit,v.t,(x,a,b)=>Math.max(a,Math.min(b,x)));};
assert.equal(clock({t:0}),1);assert.equal(clock(),.75);assert.equal(clock({t:4}),0);assert.equal(clock({t:9}),0);
for(const hidden of [{elite:true},{hands:true},{helmet:true},{run:{}},{info:{tracking:{}}},{phase:'pre'},{phase:'post'},{limit:0}])assert.equal(clock(hidden),null);

// One word per grade band, in order, with no gaps.
const word=new Function(between('function verdictWord(','function showVerdict(')+'return verdictWord;')();
assert.deepEqual([200,185,184,150,149,110,109,70,69,0].map(word),['PERFECT','PERFECT','GREAT READ','GREAT READ','SOLID','SOLID','SHAKY','SHAKY','MISSED IT','MISSED IT']);
assert(!/e\.score\s*[-+*]?=[^=]/.test(between('function showVerdict(','function quickReview(')),'the verdict only reads the grade');

// Keys only ever return a button that is on screen and enabled.
const keySource=between('function playKeyTarget(','document.addEventListener(\'keydown\',e=>{\n if(e.repeat');
const button=(o={})=>({disabled:false,hidden:false,textContent:'',closest(){return this.hidden?this:null;},...o});
const press=(key,o={})=>{
 const deck={children:o.deck||[],querySelector:q=>o.found?.[q]||null},parts={vactions:deck,vtargets:{querySelector:q=>o.found?.[q]||null},vadjust:{querySelector:q=>o.found?.[q]||null}};
 return new Function('$','phase','helmet','eliteMode','ids','readNumber',keySource+'return playKeyTarget;')(id=>parts[id],o.phase,o.helmet||false,()=>o.elite||false,[0,1,2,3,4],i=>[2,1,3,4,5][i])(key);
};
const snap=button(),slot=button(),bullet=button();
assert.equal(press(' ',{phase:'pre',found:{'button.primary':snap}}),snap);
assert.equal(press(' ',{phase:'choose',found:{'button.primary':snap}}),null,'Space never picks a throw');
assert.equal(press('1',{phase:'live',found:{'button[data-receiver="1"]':slot}}),slot,'number keys follow the number on the tag');
assert.equal(press('1',{phase:'live',elite:true,found:{'button[data-receiver="0"]':slot}}),slot,'Elite does not reveal the read order');
assert.equal(press('1',{phase:'post',found:{'button[data-receiver="1"]':slot}}),null);
assert.equal(press('1',{phase:'live',found:{'button[data-receiver="1"]':button({disabled:true})}}),null);
assert.equal(press('b',{phase:'choose',found:{'button[data-pass-style="bullet"]':bullet}}),bullet);
assert.equal(press('b',{phase:'choose',found:{'button[data-pass-style="bullet"]':button({hidden:true})}}),null);
assert.equal(press('b',{phase:'pre',found:{'button[data-pass-style="bullet"]':bullet}}),null);

// Helmet camera: a foot is up while it travels forward and flat while the body passes over it.
const legs=between(' const stride=sign*step,swing=','knee=[');
const foot=(cycle,run=1)=>new Function('sign','step','cycle','run','plant','engaged','hip',legs.replace(/,\s*$/,';')+'return foot;')(1,Math.sin(cycle)*run,cycle,run,0,false,.165);
assert(foot(0)[1]>.25,'swinging foot clears the ground');
for(const cycle of [Math.PI/2,Math.PI*3/4,Math.PI,Math.PI*5/4])assert(foot(cycle)[1]<.06,'planted foot stays down');
assert.equal(foot(0,0)[1],.055,'standing players do not lift a foot');

// 3D: drawing lifts the foot higher but never moves where or when it lands.
const engine=fs.readFileSync(path.join(__dirname,'../engine/engine2-players3d.js'),'utf8');
assert(/const STRIDE_LIFT=1\.7;/.test(engine)&&engine.split('*STRIDE_LIFT').length===3);
console.log('Pocket clock, verdict, keyboard and running legs passed.');
