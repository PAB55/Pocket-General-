'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const get=n=>{let i=source.indexOf('function '+n+'(');if(i<0)throw Error(n);let j=source.indexOf('\n}',i);return source.slice(i,j+2);};
 const api=new Function(get('presentationRate')+'\n'+get('conciseCoaching')+'\nconst reviewOutcome=r=>r.result;return {presentationRate,conciseCoaching};')();
 const rate=api.presentationRate;
 assert.equal(rate('live',true,'daily'),1.12);assert.equal(rate('flight',true,'daily'),1.20);assert.equal(rate('yac',true,'daily'),1.35);assert.equal(rate('choose',true,'daily'),1);assert.equal(rate('flight',true,'season'),1);assert.equal(rate('yac',false,'daily'),1);assert.equal(rate('live',false,'daily',.9),.9);
 const r={actual:{i:2,name:'TE',route:'corner',type:'lob',release:2.8,sep:1},best:{i:0,name:'X',route:'dig'},reference:{name:'X',route:'dig',release:2.2},need:12};
 const note=api.conciseCoaching({result:'INCOMPLETE',gradeParts:{trajectoryComparable:true,bestTrajectory:'bullet',trajectoryGap:.4,targetGap:.5,timingCompared:true,timingGap:.3}},r);
 assert(note.includes('bullet')&&note.includes('X on the dig')&&note.includes('incomplete'));assert(!note.includes('earlier'));assert(api.conciseCoaching({result:'SACK'}, {...r,actual:null}).includes('rush got home'));assert(api.conciseCoaching({result:'SCRAMBLE',gain:13},{actual:null,need:12}).includes('moved the chains'));
 assert(source.includes("class=\"snap-detail\""));assert(source.includes("['TEACH TAPE',film]"));
 return {paceCases:7,coachingCases:3,uiWiring:true};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
