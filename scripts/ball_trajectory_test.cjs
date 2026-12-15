'use strict';
const fs=require('node:fs'),path=require('node:path');
function validateTrajectories(source){
 const lines=source.split('\n'),i=lines.findIndex(s=>s.startsWith('function leadThrow(')),j=lines.findIndex((s,k)=>k>i&&s.startsWith('function ballAt('));if(i<0||j<0)throw Error('Missing flight model');
 const lead=new Function('const P=(x,z)=>({x,z}),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);'+lines.slice(i,j).join('\n')+';return leadThrow')();
 let cases=0;
 for(const depth of [5,12,25,40,50])for(const arm of [.9,1,1.1]){
  const e=['bullet','touch','lob'].map(type=>lead({x:0,z:-5},type,1,()=>({x:0,z:depth}),arm,100));
  if(!(e[0].travel<e[1].travel&&e[1].travel<e[2].travel))throw Error('Trajectory timing order');
  if(!(e[0].height(e[0].travel/2)<e[1].height(e[1].travel/2)&&e[1].height(e[1].travel/2)<e[2].height(e[2].travel/2)))throw Error('Trajectory arc order');
  if(e[2].height(e[2].travel*.5)<3.5)throw Error('Lob cannot clear ordinary reach');for(const v of e){if(Math.abs(v.height(v.travel)-1.85)>1e-8||Math.abs(v.height(v.ground))>1e-8||v.ground<=v.travel)throw Error('Invalid ballistic endpoints');cases++;}
 }
 return {cases,passed:true};
}
module.exports=validateTrajectories;
if(require.main===module)console.log(validateTrajectories(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
