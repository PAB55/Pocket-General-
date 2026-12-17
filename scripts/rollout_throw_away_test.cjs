'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),lines=source.split('\n');
const get=name=>{const i=lines.findIndex(s=>s.startsWith('function '+name+'('));assert(i>=0);return lines.slice(i,(lines[i].endsWith('}')?i:lines.findIndex((l,j)=>j>i&&l==='}'))+1).join('\n');};
const {canThrowAway,syncRolloutThrowAway}=new Function(get('canThrowAway')+'\n'+get('syncRolloutThrowAway')+'\nreturn {canThrowAway,syncRolloutThrowAway};')();
for(const x of [0,3,6.5,-6.5,NaN,Infinity])assert.equal(canThrowAway(x),false);
for(const x of [6.51,-6.51,24,-24])assert.equal(canThrowAway(x),true);
let label='',writes=0;
const button={disabled:false,getAttribute:()=>label,setAttribute(key,v){assert.equal(key,'aria-label');label=v;writes++;}};
syncRolloutThrowAway(button,6.5);assert(button.disabled);assert.match(label,/outside the tackle box/);
syncRolloutThrowAway(button,6.52);assert(!button.disabled);assert.equal(label,'Throw away');
syncRolloutThrowAway(button,7);assert.equal(writes,2,'do not rewrite labels every frame');
syncRolloutThrowAway(button,-6.49);assert(button.disabled);
syncRolloutThrowAway(null,7);
assert(source.includes("rolling?['THROW AWAY',away]"));
assert(source.includes("if(!canThrowAway(qb(t).x))"));
assert(source.includes("legal=canThrowAway(q.x)"));
// All three live layouts register the same semantic action through actions().
const actionsLine=lines.find(l=>l.startsWith('function actions('));
assert(actionsLine);
const actionsSource=actionsLine.split('function msg(')[0];
const exercise=new Function(get('canThrowAway')+'\n'+get('syncRolloutThrowAway')+'\n'+get('syncLiveThrowAway')+'\n'+actionsSource+`
let x=0,reads=0,phase='live';
const root={dataset:{}},buttons=[],label={textContent:''};
const deck={dataset:{},replaceChildren(){buttons.length=0},append(b){buttons.push(b)},querySelector(sel){if(sel!=='[data-live-away]')throw Error(sel);return buttons.find(b=>b.dataset.liveAway)||null}};
const $=id=>id==='vactions'?deck:label;
const document={createElement:()=>({dataset:{},disabled:false,attrs:{},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}})};
const qb=()=>{reads++;return {x}},t=0;
const away=()=>{},run=()=>{},next=()=>{},extend=()=>{};
const bindGameButton=()=>{},syncCommandDeck=()=>{},queueControlsVisible=()=>{};
return {actions,syncLiveThrowAway,buttons,away,run,extend,setX:v=>{x=v},reads:()=>reads};
`)();
for(const [name,layout] of [
 ['focus',[['THROW AWAY',exercise.away],['SCRAMBLE',exercise.run]]],
 ['continuous-focus',[['← ROLL',exercise.extend],['STEP UP',exercise.extend],['ROLL →',exercise.extend],['RUN',exercise.run],['AWAY',exercise.away]]],
 ['full',[['SLIDE',exercise.extend],['QB RUN',exercise.run],['THROW AWAY',exercise.away]]],
 ['elite',[['EXTEND PLAY',exercise.extend],['SCRAMBLE',exercise.run],['THROW AWAY',exercise.away]]]
]){
 exercise.setX(0);exercise.actions(layout);
 const a=exercise.buttons.find(b=>b.dataset.liveAway);
 assert(a,name+' registers throwaway');assert(a.disabled,name+' starts ineligible');
 for(const [x,disabled] of [[6.5,true],[6.51,false],[12,false],[6,true],[-6.5,true],[-6.51,false]]){
  exercise.setX(x);exercise.syncLiveThrowAway();assert.equal(a.disabled,disabled,name+' '+x);
 }
 assert(exercise.buttons.filter(b=>b!==a).every(b=>!b.disabled),name+' leaves other actions alone');
}
exercise.actions([['EXTEND PLAY',exercise.extend],['SCRAMBLE',exercise.run]]);
const before=exercise.reads();exercise.syncLiveThrowAway();assert.equal(exercise.reads(),before,'no QB computation without a throwaway button');
assert(source.includes("if(phase==='live')syncLiveThrowAway();"));
console.log('Throwaway controls share the release boundary in all live layouts.');
