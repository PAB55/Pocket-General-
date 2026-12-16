'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const lines=source.split('\n'),fn=n=>lines.find(x=>x.startsWith('function '+n+'('));
 const depth=new Function('const FIELD_YARDS=100, END_ZONE=10, NORTH_YARDS=58, BACKFIELD_YARDS=8, REAR_MARGIN=2;\n'+fn('rearCameraMargin')+'\n'+fn('tacticalDepth')+'\n'+fn('readCameraDepth')+';return readCameraDepth;')();
 for(const los of [1,25,50,75,99]){assert(depth(los,-5,true)<=58);assert.equal(depth(los,-5,false),depth(los,-5,true));assert(depth(los,-5,true)>=22);}
 assert.equal(depth(25,-5,true),58);assert.equal(depth(25,-5,false),58);assert.equal(depth(99,-5,true),32);
 assert(source.includes("mode==='daily'&&(focusPlay()||eliteMode())"));
 assert(source.includes('lineTo(kx,ky)')&&source.includes('lineTo(elbowX,elbowY)'));
 return {cameraCases:5,compactDepth:58,standardDepth:58,goalLineDepth:32,articulatedLimbs:true};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
