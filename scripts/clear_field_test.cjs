'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const tagSource=src.slice(src.indexOf('function tacticalTagSpec('),src.indexOf('function helmetReceiverVisible('));
const tag=new Function(tagSource+';return tacticalTagSpec')();
for(const name of ['X','Slot','TE','Z','RB'])for(let rank=1;rank<=5;rank++){
 const pre=tag(name,rank,true,false,true),live=tag(name,rank,false,false,true);
 assert(pre.compact&&pre.h===13&&pre.label.startsWith(rank+'·'));
 assert.equal(pre.label,live.label);
 assert(live.label.startsWith(rank+'·')&&live.h===13);
 assert(tag(name,rank,true,false).w>pre.w);
 assert(!tag(name,0,true,false,true).label.includes('·'));
 assert.equal(tag(name,rank,true,true).h,21);
}
const start=src.indexOf('function syncFieldTools('),end=src.indexOf('function setResolution(',start);
const arena={appendChild(e){e.parentElement=this}},switchTo=arena.parentElement={insertBefore(e,ref){assert.equal(ref,arena.nextSibling);e.parentElement=this}};
const deck={firstChild:{},insertBefore(e,ref){assert.equal(ref,deck.firstChild);e.parentElement=this}};
const toolbar={parentElement:arena},root={querySelector(q){assert.equal(q,'.control-column');return deck}};
const query={matches:false,addEventListener(event,fn){assert.equal(event,'change');this.change=fn}};
const run=new Function('fieldArena','fieldTools','helmet','compactLandscapeQuery','root','matchMedia',src.slice(start,end)+'syncFieldTools()');
const screen=()=>({addEventListener(){}});
run(arena,toolbar,false,query,root,screen);assert.equal(toolbar.parentElement,switchTo);
run(arena,toolbar,true,query,root,screen);assert.equal(toolbar.parentElement,arena);
query.matches=true;query.change();assert.equal(toolbar.parentElement,deck);
query.matches=false;query.change();assert.equal(toolbar.parentElement,arena);
query.matches=true;run(arena,toolbar,false,query,root,screen);assert.equal(toolbar.parentElement,switchTo);
assert.equal([...src.matchAll(/id="vfieldtools"/g)].length,1);
const sync=src.slice(src.indexOf('function syncFieldReadLabel('),src.indexOf('function drawFrame('));
for(const [phase,helmet,run,elite,expected] of [
 ['pre',false,false,false,'Football field. Playbook read order: 1 Y, 2 X'],
 ['pre',true,false,false,'Football field'],
 ['pre',false,{name:'INSIDE ZONE',dir:1},false,'Football field. INSIDE ZONE right. Schematic run aiming lane. Actual movement may differ.'],
 ['pre',false,false,true,'Football field'],
 ['live',false,false,false,'Football field'],
]){
 let label;
 const cv={getAttribute(){return label},setAttribute(k,v){assert.equal(k,'aria-label');label=v}};
 new Function('phase','helmet','calledRun','eliteMode','frameReadRanks','receiverDisplayName','cv',sync+'syncFieldReadLabel()')(phase,helmet,run,()=>elite,[1,0],i=>['X','Y'][i],cv);
 assert.equal(label,expected);
}
console.log('Compact receiver badges and camera-specific toolbar placement passed.');
