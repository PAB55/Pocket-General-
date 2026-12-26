'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),source=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
function get(name){const i=source.indexOf('function '+name+'('),j=source.indexOf('{',i);let n=0;for(let k=j;k<source.length;k++){if(source[k]==='{')n++;if(source[k]==='}'&&--n===0)return source.slice(i,k+1);}throw Error(name);}
const extras=source.slice(source.indexOf('const extraConcepts='),source.indexOf(';',source.indexOf('const extraConcepts='))+1),routes=source.slice(source.indexOf('const routeSets='),source.indexOf('function conceptRoutes('));
const c=new Function('const FIELD_YARDS=100,END_ZONE=10,NORTH_YARDS=58,BACKFIELD_YARDS=8,REAR_MARGIN=2,cl=(x,a,b)=>Math.max(a,Math.min(b,x));'+extras+'\n'+routes+'\n'+['routeFor','conceptRoutes','rearCameraMargin','tacticalDepth','plannedPassCameraDepth','all22Project'].map(get).join('\n')+';return {routeSets,conceptRoutes,tacticalDepth,plannedPassCameraDepth,all22Project};')();
let cases=0,closer=0,near=0,points=0,minimum=58,worst=378,changes=[];
for(const los of [1,6,17,18,20,25,35,45,50,60,65,66,75,80,90,99])for(const need of [1,5,10,15,20])for(const name of Object.keys(c.routeSets))for(const formation of ['DOUBLES','TIGHT','TRIPS','BUNCH'])for(const flip of [.1,.9])for(const coverDepth of [12,22,32]){
 const plans=c.conceptRoutes(name,Math.min(need,100-los),los,()=>flip,formation),initial={cv:Array(7).fill({z:Math.min(coverDepth,106-los)}),ru:Array(4).fill({z:1}),rx:plans.map(r=>({z:r[0][1]})),ol:Array(5).fill({z:-.2})},q=-5;
 const old=c.tacticalDepth(los,q),depth=c.plannedPassCameraDepth(los,q,initial,plans);assert(depth<=old);cases++;if(los<18||los>65){assert.equal(depth,old);near++;}if(depth===old)continue;closer++;minimum=Math.min(minimum,depth);changes.push(1-depth/old);
 const home=q-8,actors=[q,...Object.values(initial).flat().map(p=>p.z),...plans.flat().map(p=>p[1]),Math.max(29,...plans.flat().map(p=>p[1]+8))];
 for(const z of actors){const p=c.all22Project({x:0,z},420,378,home+depth,depth);assert(p.y>=0&&p.y<=378,JSON.stringify({los,need,name,formation,flip,depth,z,p}));worst=Math.min(worst,p.y);points++;}
}
changes.sort((a,b)=>a-b);console.log({concepts:Object.keys(c.routeSets).length,cases,closer,near,points,minimumDepth:minimum,medianDepthReduction:changes[Math.floor(changes.length/2)],maxDepthReduction:changes.at(-1),minVisibleY:worst});
