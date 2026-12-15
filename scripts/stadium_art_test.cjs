'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const i=source.indexOf('function spriteBody('),j=source.indexOf('\n}',i)+2;
 const noop=()=>{},gradient={addColorStop:noop},colors=[],ctx=new Proxy({createLinearGradient:()=>gradient,fill(){colors.push(this.fillStyle)},fillText:noop},{get:(o,k)=>k in o?o[k]:noop});
 let created=0;const doc={createElement(){created++;return {width:0,height:0,getContext:()=>ctx};}};
 const make=new Function('document','const spriteCache=new Map();'+source.slice(i,j)+';return spriteBody;')(doc);
 const a=make(false,'#8d68cb','WR'),b=make(true,null,'CB'),c=make(false,'#8d68cb','WR');
 assert(a===c&&a!==b);assert.equal(created,2);assert(a.width<=124&&a.height<=124);assert(colors.includes('#8d68cb')&&colors.includes('#e3c374'));
 assert(source.includes("(n?n+' ':'')+name"));assert(source.includes("stadium-v635"));return {spriteCache:true,atlasBounds:true,uniformAccents:true,receiverNames:true};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
