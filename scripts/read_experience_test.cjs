'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const get=n=>{const start=source.indexOf('function '+n+'(');if(start<0)throw Error(n);const stop=source.indexOf('\n}',start);return source.slice(start,stop+2);};
 const api=new Function(get('rankQBStyles')+'\n'+get('routeBreakLandmark')+'\nreturn {rankQBStyles,routeBreakLandmark};')();
 const refs={quick:[2.3,12,6],deep:[3.1,23,12],middle:[2.7,16,8],bad:[0,160,4]};
 let r=api.rankQBStyles([2.3,12,6],refs,{},5);assert.equal(r.length,3);assert.equal(r[0].name,'quick');assert.equal(r[0].distance,0);assert.equal(api.rankQBStyles([3.1,23,12],refs,{},5)[0].name,'deep');assert(api.rankQBStyles([2.3,32,6],refs,{},5)[0].distance<api.rankQBStyles([2.3,32,6],refs,{},20)[0].distance);
 assert.equal(api.routeBreakLandmark([[0,0],[0,8],[8,8]])[1],8);assert.equal(api.routeBreakLandmark([[0,0],[0,8],[0,20]]),null);assert.equal(api.routeBreakLandmark([[0,0],[0,8]]),null);
 return {styleCases:5,landmarkCases:3};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
