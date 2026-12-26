'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const api=new Function(['runBlockObservations','rosterBlock','playerDevelopmentProfile','observePositionAssignment','legacyPlayerDevelopmentStyle','playerArchetypeCatalog','qbDevelopmentStyle'].map(get).join('\n')+";let calledRun={name:'INSIDE ZONE',scheme:'zone',dir:1},passStyle='rpo';const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),rosterOL=c=>c.roster;return {runBlockObservations,rosterBlock,observePositionAssignment,playerDevelopmentProfile,setRun:r=>calledRun=r};")();
 const lt={id:'lt',pos:'LT',attrs:{block:75}},lg={id:'lg',pos:'LG'},te={id:'te',pos:'TE'},players=[null,null,te,null,null,lt,lg];
 const sample=(blocker,contact,control,pullDistance=0)=>({blocker,contact,control,pullDistance});
 const zone=api.runBlockObservations(players,[sample(5,.5,.4),sample(6,.5,.1),sample(2,.4,.3),sample(5,.3,0)],{name:'INSIDE ZONE',scheme:'zone',dir:1});
 assert.equal(zone.length,3);assert(zone.every(x=>x.method==='modeled-run-contact-v2'));assert.equal(zone[0].role,'Zone blocker');assert.equal(zone[0].success,true);assert.equal(zone[1].success,false);assert.equal(zone[2].role,'Inline blocker');
 const pull=api.runBlockObservations(players,[sample(6,.6,.5,3)],{name:'POWER',scheme:'pull',dir:1});assert.equal(pull[0].role,'Pulling guard');
 assert.equal(api.runBlockObservations(players,[sample(5,.1,.1)],null).length,0);assert.equal(api.runBlockObservations(players,[sample(5,.5,.7)],null).length,0);
 const c={roster:[lt]};assert.equal(api.rosterBlock(c,0),0);lt.assignmentDevelopment={schema:1,roles:{'Zone blocker':{n:25,wins:25}}};assert.equal(api.rosterBlock(c,0),0);lt.assignmentDevelopment.runContactRoles={'Zone blocker':{n:25,wins:25}};assert.equal(api.rosterBlock(c,0),.18);
 api.setRun({name:'POWER',scheme:'pull',dir:1});assert.equal(api.rosterBlock(c,0),0);
 const legacy={id:'legacy',pos:'LT',attrs:{block:75},assignmentDevelopment:{schema:1,roles:{'Zone blocker':{n:50,wins:50}}}};
 const history=JSON.stringify(legacy.assignmentDevelopment.roles),ev={playerId:'legacy',source:'individual-assignment',role:'Zone blocker',method:'modeled-run-contact-v2',success:true};
 assert(!api.observePositionAssignment(legacy,{...ev,method:'modeled-run-trajectory'},{snapId:'old'}));
 assert.equal(api.playerDevelopmentProfile(legacy).candidates.includes('Zone blocker'),false);
 for(let n=0;n<25;n++)assert(api.observePositionAssignment(legacy,ev,{snapId:'contact:'+n}));
 assert(!api.observePositionAssignment(legacy,ev,{snapId:'contact:24'}));
 assert.equal(JSON.stringify(legacy.assignmentDevelopment.roles),history);
 assert.equal(api.playerDevelopmentProfile(legacy).candidates.includes('Zone blocker'),true);
 assert.equal(legacy.assignmentDevelopment.runContactRoles['Zone blocker'].n,25);
 assert(s.includes('captureRunBlockEvidence(camp,e)'));assert(s.includes('e.runBlockSamples=[...runBlockSamples.values()]'));
 return {passed:true,zone,pull,schemeSpecific:true};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
