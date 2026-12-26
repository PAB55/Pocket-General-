'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),s=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function get(name){const i=s.indexOf('function '+name+'('),j=s.indexOf('{',i);let n=0;for(let k=j;k<s.length;k++){if(s[k]==='{')n++;if(s[k]==='}'&&--n===0)return s.slice(i,k+1);}throw Error(name);}
const c=new Function('const FIELD_YARDS=100,END_ZONE=10,NORTH_YARDS=58,BACKFIELD_YARDS=8,REAR_MARGIN=2,cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+['rearCameraMargin','tacticalDepth','designedRunCameraDepth','designedRunCameraOffset','all22Project'].map(get).join('\n')+';return {rearCameraMargin,tacticalDepth,designedRunCameraDepth,designedRunCameraOffset,all22Project};')();
let samples=0,close=0;
for(const los of [1,6,20,25,50,70,80,90,99])for(const max of [8,14,18,23,30,42]){
 const f={rx:[{x:-23,z:0},{x:0,z:-5},{x:23,z:0}],ol:[{x:0,z:0}],ru:[{x:1,z:1}],cv:[{x:0,z:Math.min(max,110-los)}]},q=-5,normal=c.tacticalDepth(los,q),depth=c.designedRunCameraDepth(los,q,f),min=-10-los,maxlow=Math.max(min,110+c.rearCameraMargin(los)-depth-los),home=Math.max(min,Math.min(maxlow,q-(los>=80?5:8)));
 assert(depth<=normal);if(depth<normal)close++;
 for(let focus=-5;focus<=110-los;focus+=.25){
  const ordinary=Math.max(home,Math.min(maxlow,focus-depth*.64)),newLow=c.designedRunCameraOffset(home,ordinary,focus,-4.5,los,depth);
  assert(newLow>=min-1e-9&&newLow<=maxlow+1e-9&&newLow>=ordinary-1e-9);
  assert(newLow===c.designedRunCameraOffset(home,ordinary,focus,-4.5,los,depth));samples++;
 }
}
console.log({samples,closerRuns:close,scope:'field bounds and causal recorded focus; no physics'});
