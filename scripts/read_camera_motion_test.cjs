'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const lines=source.split('\n'),fn=n=>lines.find(x=>x.startsWith('function '+n+'('));
 const depth=new Function(fn('tacticalDepth')+'\n'+fn('readCameraDepth')+';return readCameraDepth;')();
 for(const los of [1,25,50,75,99]){assert(depth(los,-5,true)<=54);assert(depth(los,-5,false)>=depth(los,-5,true));assert(depth(los,-5,true)>=42);}
 assert.equal(depth(25,-5,true),54);assert.equal(depth(25,-5,false),68);
 assert(source.includes("mode==='daily'&&(focusPlay()||eliteMode())"));
 assert(source.includes('lineTo(kx,ky)')&&source.includes('lineTo(elbowX,elbowY)'));
 return {cameraCases:5,compactDepth:54,standardDepth:68,articulatedLimbs:true};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
