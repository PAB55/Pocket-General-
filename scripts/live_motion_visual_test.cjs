'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const lines=s.split('\n'),get=n=>{let i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);if(lines[i].endsWith('}'))return lines[i];return lines.slice(i,lines.findIndex((x,k)=>k>i&&x==='}')+1).join('\n')};
 const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);'+get('visualTackleContact')+'\n'+get('playerMotion')+';return {visualTackleContact,playerMotion}')();
 const p=(x,z)=>({x,z}),f={rx:[p(0,8),p(8,9),p(9,10),p(9,11),p(1,8)],ol:[p(10,0)],cv:[p(1,8),p(9,8)],ru:[p(1,-5)]},q=p(0,-5);
 const e={i:0,result:'COMPLETE',end:3,deadReason:'TACKLED'};
 assert.equal(api.visualTackleContact(e,2.7,f,q),null);assert.equal(api.visualTackleContact({...e,deadReason:'TOUCHDOWN'},3,f,q),null);
 assert.equal(api.visualTackleContact(e,3,f,q).key,'cv');assert.equal(api.visualTackleContact(e,3,f,q).i,0);assert.equal(api.visualTackleContact(e,3,f,q).blend,1);
 assert.equal(api.visualTackleContact({i:-1,result:'SACK',end:3},3,f,q).key,'ru');
 assert.equal(api.visualTackleContact({i:0,result:'INTERCEPTION',pickDef:0,end:3,deadReason:'TACKLED'},3,f,q).key,'rx');
 assert.equal(api.visualTackleContact({...e,i:1},3,{...f,cv:[p(0,0)],ru:[]},q),null);
 const m=api.playerMotion(p(1,1),p(0,1),p(-1,1),.1,.1,1,2,p(2,1));assert(m.engaged&&m.run>0&&m.heading.x===1);assert(api.playerMotion(p(0,0),p(0,0),null,.1,.1,1,0).run===0);
 const constants=lines.find(x=>x.startsWith('const FIELD_YARDS='));
 const cam=new Function(constants+';const qb=()=>({z:-5}),cl=(x,a,b)=>Math.max(a,Math.min(b,x));let VIEW_YARDS=58;'+get('cameraWindow')+';return cameraWindow')();
 assert.equal(cam(30,-5),-13);assert.equal(cam(30,20),-13);assert(cam(30,45)>-13);assert(cam(30,60)<=24);
 return {checks:14};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
