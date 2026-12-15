'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source){
 const lines=source.split('\n');
 const get=n=>{let i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);if(lines[i].endsWith('}'))return lines[i];let j=lines.findIndex((x,k)=>k>i&&x==='}');if(j<0)throw Error(n);return lines.slice(i,j+1).join('\n');};
 const make=new Function(get('passingReferenceApplicable')+'\n'+get('takePassingReference')+`\nlet lockedBenchmark=null,benchmarkSnapshot=null,calls=0;
 function deferredBenchmark(){calls++;benchmarkSnapshot=null;return {best:{score:170}};}
 return {seed:()=>{lockedBenchmark=null;benchmarkSnapshot={};},take:takePassingReference,applicable:passingReferenceApplicable,state:()=>({lockedBenchmark,benchmarkSnapshot,calls})};`)();
 const cases=[['QB RUN',{},false],['HANDOFF',{name:'DUO'},false],['HANDOFF',{option:true},false],['HANDOFF',null,true],['PUNT',null,false],['FIELD GOAL',null,false],['SACK',null,true],['SCRAMBLE',null,true],['THROW AWAY',null,true],['COMPLETE',null,true],['INTERCEPTION',null,true],['INCOMPLETE',null,true]];
 for(const [result,run,yes] of cases){make.seed();let e={i:['COMPLETE','INTERCEPTION','INCOMPLETE'].includes(result)?0:-1,result};let before=make.state().calls;assert.equal(make.applicable(e,run),yes);let ref=make.take(e,run);assert.equal(!!ref,yes);assert.equal(!!e.benchmarkNotApplicable,!yes);assert.equal(make.state().benchmarkSnapshot,null);assert.equal(make.state().calls,before+Number(yes));assert.equal(make.take(e,run),ref);assert.equal(make.state().calls,before+Number(yes));}
 assert(source.includes('let ref=takePassingReference(e,calledRun)'));assert(source.includes('e.benchmark=takePassingReference(e,calledRun)'));
 return {cases:cases.length,duplicateScanGuard:true};
}
module.exports=verify;
if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8')));
