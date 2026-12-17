'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const fn=html.slice(html.indexOf('function continuousFocusPocketControls('),html.indexOf('function liveControls('));
assert.ok(fn.startsWith('function'));
const controls=new Function('extended','side','passStyle',`
 const invokes=[], button=([text,fn])=>({text,fn,dataset:{},attrs:{},disabled:false,classList:{value:[],add(s){this.value.push(s);}},setAttribute(k,v){this.attrs[k]=v;}});
 const nodes={},$=k=>nodes[k]??={dataset:{},children:[]};
 const trajectoryButtons=()=>['Bullet','Touch','Lob'],adjustButtons=bs=>{$('trajectory').children=bs;};
 const actions=as=>{$('vactions').children=as.map(button);};
 const extend=d=>invokes.push(d),run=()=>invokes.push('run'),away=()=>invokes.push('away'),handoff=()=>invokes.push('handoff'),initTrajectoryButtons=()=>{};
 `+fn+`
 continuousFocusPocketControls();
 const {children,dataset}=$('vactions');
 for(const b of children)if(!b.disabled)b.fn();
 return {children,dataset,invokes,throws:$('trajectory').children,cue:$('vphaselabel').textContent};
 `);
let p=controls(false,1,'standard');
assert.equal(p.dataset.pocketDirections,'true');
assert.deepEqual(p.invokes,[-1,0,1,'run','away']);
assert.deepEqual(p.children.slice(0,3).map(b=>b.attrs['aria-label']),['Roll left','Step up in the pocket','Roll right']);
assert.deepEqual(p.throws,['Bullet','Touch','Lob']);
for(const side of [-1,0,1]){
 p=controls(true,side,'standard');
 assert.deepEqual(p.invokes,['run','away']);
 assert.equal(p.children[side+1].attrs['aria-pressed'],'true');
 assert.equal(p.children[side+1].classList.value[0],'chosen-move');
}
assert.deepEqual(controls(false,1,'rpo').invokes,[-1,0,1,'run','away','handoff']);
assert.match(html,/if\(focusPlay\(\)\)\{\n if\(continuousQBMode\(\)\)\{continuousFocusPocketControls\(\);return;\}/);
assert.match(html,/if\(fn===away\)\{b.dataset.liveAway='true';syncRolloutThrowAway\(b,qb\(t\).x\);\}/);
console.log('Compact pocket controls: three movement choices, stable post-move actions, accessible labels, release isolation, handoff and throwaway guards passed');
