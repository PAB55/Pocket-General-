'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const get=n=>{let i=source.indexOf('function '+n+'(');if(i<0)throw Error(n);return source.slice(i,source.indexOf('\n}',i)+2);};
 const frame=at=>({rx:Array.from({length:5},(_,i)=>({x:i*3,z:at*2})),cv:[{x:0,z:0}],ru:[{x:12,z:0}],ol:[]}),eligible=(i,t)=>i!==3&&(i!==4||t>=.75);
 const api=new Function('frameAt','availableReceiver','const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),limit=3,eyes=[],extended=false,s=["TEST","3rd",8],receiverColors=["#aabbcc","#bbccdd","#ccddee","#ddeeff","#eeaabb"],receiverDisplayName=i=>["X","Slot","TE","Z","RB"][i],safeHistory=String;'+get('separationTimeline')+'\n'+get('separationReviewHTML')+';return {separationTimeline,separationReviewHTML};')(frame,eligible);
 let d=api.separationTimeline(frame,eligible,3,1.23);assert.equal(d.series.length,4);assert(d.series[0].points.some(([t])=>t===1.23));assert.equal(d.series[0].points[0][1],0);assert.equal(d.series[0].points.at(-1)[1],6);assert(d.series.find(x=>x.i===4).points[0][0]>=.75);assert.equal(api.separationTimeline(frame,eligible,0,0),null);
 let html=api.separationReviewHTML({i:2,release:1.23,from:{x:0,z:-6},target:{x:6,z:5},benchmark:{best:{i:1,release:1.8,from:{x:0,z:-6},target:{x:3,z:6}},frame:frame(1.8)}});assert(html.includes('YOUR RELEASE')&&html.includes('SAMPLED BASELINE REFERENCE')&&html.includes('projected no-throw continuation')&&html.includes('gold line'));assert(!html.includes('NaN'));assert.equal(api.separationReviewHTML({i:-1}), '');assert(source.split('separationReviewHTML(e)').length>=4);
 return {series:4,exactRelease:true,eligibility:true,referenceFrames:true,finiteSVG:true,nonPassExcluded:true};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
