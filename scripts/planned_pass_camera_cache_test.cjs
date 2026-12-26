'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path'),source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function get(name){const i=source.indexOf('function '+name+'('),j=source.indexOf('{',i);let n=0;for(let k=j;k<source.length;k++){if(source[k]==='{')n++;if(source[k]==='}'&&--n===0)return source.slice(i,k+1);}throw Error(name);}
const consts='const FIELD_YARDS=100,END_ZONE=10,NORTH_YARDS=58,BACKFIELD_YARDS=8,REAR_MARGIN=2,cl=(x,a,b)=>Math.max(a,Math.min(b,x));let calls=0,plannedCameraMemo=null;';
const c=new Function(consts+['rearCameraMargin','tacticalDepth'].map(get).join('\n')+get('plannedPassCameraDepth').replace('{','{calls++;')+'\n'+get('memoPassCameraDepth')+';return {full:plannedPassCameraDepth,memo:memoPassCameraDepth,count:()=>calls};')();
let checks=0;
let initial={rx:[{z:0},{z:-1.5},{z:-1.5},{z:0},{z:-5}],cv:Array(7).fill({z:21}),ru:Array(4).fill({z:1}),ol:Array(5).fill({z:0})};let plans=[[[0,0],[2,4],[10,12]],[[0,-1.5],[3,4]],[[0,-1.5],[4,6]],[[0,0],[6,10]],[[0,-5],[4,2]]];
function state(los,q,initial,plans){const expected=c.full(los,q,initial,plans),before=c.count();assert.equal(c.memo(los,q,initial,plans),expected);assert.equal(c.count(),before+1);for(let n=0;n<600;n++){assert.equal(c.memo(los,q,initial,plans),expected);checks++;}assert.equal(c.count(),before+1);}
state(35,-5,initial,plans);plans[1]=[[0,-1.5],[0,31]];state(35,-5,initial,plans);plans=structuredClone(plans);state(35,-5,initial,plans);initial=structuredClone(initial);initial.cv[0]={z:30};state(35,-5,initial,plans);initial=structuredClone(initial);state(35,-5,initial,plans);state(36,-5,initial,plans);state(36,-4.5,initial,plans);state(6,-5,initial,plans);state(35,-5,initial,null);
assert(source.includes('memoPassCameraDepth(s[3],qb(0).z,sim[0],s[6])'));console.log({cacheHitChecks:checks,settledInputStates:9,fullComputationsExpected:18,actual:c.count()});assert.equal(c.count(),18);
