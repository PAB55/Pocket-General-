'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path');
const lines=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8').split('\n');
function get(n){let i=lines.findIndex(x=>x.startsWith('function '+n+'('));assert(i>=0,n);return lines[i].endsWith('}')?lines[i]:lines.slice(i,lines.findIndex((x,j)=>j>i&&x==='}')+1).join('\n');}
const body=['hash32','rng','copyFrame','safeDefensiveShift','defensiveShiftTarget','preShiftFrame'].map(get).join('\n');
const helpers="const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,u)=>a+(b-a)*u,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),s=[0,0,0,0,0,'Cover 0 blitz'],deepRole=(name,i,n)=>false;";
const run=new Function('assert',helpers+body+`
 const frame=(cv,ru)=>({rx:[P(-22,0),P(-8,-1.5),P(8,-1.5),P(22,0),P(-3,-5)],ol:[P(-5.3,0),P(-2.65,0),P(0,0),P(2.65,0),P(5.3,0)],cv,ru});
 const cross=frame([P(8.8,3.1)],[P(8.75,2)]),target=copyFrame(cross);target.cv[0]=P(10.05,.85);target.ru[0]=P(9.8,1.3);
 assert.equal(safeDefensiveShift(cross,target,66),false);
 const clean=frame([P(-10,4),P(10,5)],[P(-4,2),P(4,2)]),plan=copyFrame(clean);plan.cv[0]=P(-11,5);plan.ru[1]=P(5,2);
 assert.equal(safeDefensiveShift(clean,plan,66),true);
 assert.equal(safeDefensiveShift(clean,clean,66),true);
 const bad=copyFrame(clean);bad.cv[0]=P(-26,1);assert.equal(safeDefensiveShift(clean,bad,66),false);
 const untouched=JSON.stringify(clean);for(let j=0;j<100;j++){const t=defensiveShiftTarget(clean,j,66,{shell:0});assert(safeDefensiveShift(clean,t,66));assert.equal(JSON.stringify(clean),untouched);}
 return {crossingRejected:true,clearPreserved:true,fieldRejected:true,guardedPlans:100};`);
console.log(run(assert));
