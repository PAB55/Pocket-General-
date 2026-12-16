'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const tagSource=src.slice(src.indexOf('function tacticalTagSpec('),src.indexOf('function helmetReceiverVisible('));
const tag=new Function(tagSource+';return tacticalTagSpec')();
for(const name of ['X','Slot','TE','Z','RB'])for(let rank=1;rank<=5;rank++){
 const pre=tag(name,rank,true,false,true),live=tag(name,rank,false,false,true);
 assert(pre.compact&&pre.h===13&&!pre.label.includes(String(rank)));
 assert(live.label.startsWith(rank+'·')&&live.h===13);
 assert(tag(name,rank,true,false).w>pre.w);
 assert.equal(tag(name,rank,true,true).h,21);
}
const start=src.indexOf('function syncFieldTools('),end=src.indexOf('function setResolution(',start);
const arena={appendChild(e){e.parentElement=this}},switchTo=arena.parentElement={insertBefore(e,ref){assert.equal(ref,arena.nextSibling);e.parentElement=this}};
const toolbar={parentElement:arena};
new Function('fieldArena','fieldTools','helmet',src.slice(start,end)+'syncFieldTools()')(arena,toolbar,false);
assert.equal(toolbar.parentElement,switchTo);
new Function('fieldArena','fieldTools','helmet',src.slice(start,end)+'syncFieldTools()')(arena,toolbar,true);
assert.equal(toolbar.parentElement,arena);
assert.equal([...src.matchAll(/id="vfieldtools"/g)].length,1);
console.log('Compact receiver badges and camera-specific toolbar placement passed.');
