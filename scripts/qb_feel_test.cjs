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
const keySource=between('function playKeyTarget(','// Controls keep their own Space key');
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

// Space belongs to the game after a mouse click, to the focused control otherwise, and never scrolls a play.
const handler=between('const clickedControls=new WeakSet();',"document.addEventListener('keydown',handlePlayKey);");
function keyboard({phase='pre',tap=false,target='body',dialog=false}={}){
 const log=[],node={blur:()=>log.push('blur'),matches:q=>q===target,closest:q=>q.split(',').includes(target)?node:null};
 const main={dataset:tap?{receiver:'2'}:{},click:()=>log.push('click')};
 const api=new Function('document','phase','tapHoldMode','tapHoldBegin','tapHoldEnd','playKeyTarget',handler+'return {down:handlePlayKey,up:releasePlayKey,pointer:notePointer,focus:noteFocus,change:noteMenuChoice};')(
  {querySelector:()=>dialog?{}:null},phase,()=>tap,(i,id)=>{log.push('begin '+i+' '+id);return true;},id=>log.push('end '+id),key=>key===' '&&!['pre','post'].includes(phase)?null:main);
 const event=(key,o={})=>({key,target:node,preventDefault(){log.push('hold still');},...o});
 return {log,send:(key,o)=>{api.down(event(key,o));return log;},up:(key,o)=>api.up(event(key,o)),pointer:()=>api.pointer({target:node}),focus:()=>api.focus({target:node}),change:()=>api.change({target:node})};
}
const game=['hold still','blur','hold still','click'];
const clicked=keyboard({target:'button'});clicked.pointer();clicked.focus();assert.deepEqual(clicked.send(' '),game,'a clicked menu button must not swallow Space');
assert.deepEqual(keyboard({target:'button'}).send(' '),[],'a button focused without a click keeps Space, however focus got there');
const returned=keyboard({target:'button'});returned.pointer();returned.send('Tab');returned.focus();returned.log.length=0;assert.deepEqual(returned.send(' '),[],'tabbing back to a clicked button gives Space back to it');
const picked=keyboard({target:'select'});picked.pointer();picked.change();assert.deepEqual(picked.send('2'),[],'menus keep their own letters and numbers');
const chosen=keyboard({target:'select'});chosen.pointer();chosen.change();assert.deepEqual(chosen.send(' '),game,'Space snaps after picking a mode with the mouse');
const arrows=keyboard({target:'select'});arrows.pointer();arrows.send('ArrowDown');arrows.change();arrows.send('ArrowDown');assert.deepEqual(arrows.send(' '),[],'a menu worked with arrow keys keeps focus and Space');
assert.deepEqual(keyboard({phase:'live'}).send(' ',{repeat:true}),['hold still'],'holding Space never scrolls or acts twice');
assert.deepEqual(keyboard({phase:'film'}).send(' ',{repeat:true}),[],'Film Room keeps normal scrolling');
for(const quiet of [{target:'input'},{dialog:true}])assert.deepEqual(keyboard(quiet).send(' '),[]);
assert.deepEqual(keyboard().send(' ',{ctrlKey:true}),[]);
const held=keyboard({phase:'live',tap:true});held.send('3',{code:'Digit3'});held.up('4',{code:'Digit4'});held.up('"',{code:'Digit3'});held.up('3',{code:'Digit3'});
assert.deepEqual(held.log,['hold still','begin 2 key-Digit3','end key-Digit3'],'release matches the physical key, even if Shift was let go first');

// The read-color ring must use a shape the GPU sprite batch really draws.
assert(/if\(color&&!def\)oval\(0,-16\.8,6\.5,6\.9,color\);paint\.drawImage\(tacticalBody\(/.test(src),'ring sits behind the body');
assert(/engine2-players3d\.js\?v=22/.test(src),'returning players must not keep the old 3D file');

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
