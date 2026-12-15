'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const lines=source.split('\n'),get=n=>{let i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);if(lines[i].endsWith('}'))return lines[i];return lines.slice(i,lines.findIndex((x,k)=>k>i&&x==='}')+1).join('\n');};
 const api=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),GRADE_TOLERANCE=.03,TRAJECTORY_TOLERANCE=.08,EYES_TOLERANCE=.10;'+['footballReadValue','footballReadOrder','decisionDeduction','rankReads','gradeParts','eventPose'].map(get).join('\n')+';return {rankReads,gradeParts,eventPose};')();
 const a={i:0,type:'bullet',prob:.8,risk:.02,decisionValue:1,release:2},b={i:1,type:'bullet',prob:.6,risk:.06,decisionValue:.5,release:2},c={i:0,type:'lob',prob:.1,risk:.4,decisionValue:-.5,release:2},d={i:1,type:'lob',prob:0,risk:.2,decisionValue:-1,release:2};
 let rows=api.rankReads([a,b,c,d],{timingValue:1});assert.equal(rows[0],a);assert.equal(a.score,200);assert.equal(a.read,80);assert.equal(a.timing,40);assert.equal(a.pass,20);assert.equal(a.eyeScore,20);assert.equal(a.chains,40);assert(b.read<a.read);assert(c.pass<a.pass);assert.equal(d.pass,0);assert.equal(d.chains,0);
 for(let r of rows){assert(r.score>=0&&r.score<=200);assert.equal(r.score,r.read+r.timing+r.pass+r.eyeScore+r.chains);}
 let p=api.gradeParts({prob:.8,risk:.02,sep:3,space:3,catchReach:0,pressure:3,releaseSep:2,eyeBenefit:.6,trajectoryQuality:1,decisionEPA:1,expectedGain:15,need:10,down:3});assert(p.read<=80&&p.timing<=40&&p.pass<=20&&p.eyeScore<=20&&p.chains<=40);
 let e={i:2,result:'COMPLETE',catchAt:2,end:4,runFrames:[{}],deadReason:'TACKLED'};assert.equal(api.eventPose(e,2,'rx',2,7).catchBlend,1);assert.equal(api.eventPose(e,2,'rx',1,7).catchBlend,0);assert(api.eventPose(e,3,'rx',2,7).carry);assert.equal(api.eventPose(e,4,'rx',2,7).tackle,1);assert.equal(api.eventPose({...e,deadReason:'TOUCHDOWN'},4,'rx',2,7).tackle,0);assert.equal(api.eventPose({result:'SACK',i:-1,end:3},3,'qb',-1,7).tackle,1);assert.equal(api.eventPose({result:'INTERCEPTION',pickDef:8,i:2,catchAt:2,end:3,runFrames:[{}]},2,'ru',1,7).catchBlend,1);
 return {gradingCases:4,poseCases:7,perfectGrade:200,gradeVersion:4};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
