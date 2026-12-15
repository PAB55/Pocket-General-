'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const names=['observeSkillPosition','playerArchetypeCatalog','playerDevelopmentProfile','legacyPlayerDevelopmentStyle','qbDevelopmentStyle','observePositionAssignment','observePositionalPolicy','positionalPolicySnapshot'];
 const api=new Function(names.map(get).join('\n')+';return {'+names.join(',')+'}')();
 const snap=i=>({snapId:'test:'+i}),cb={id:'cb',pos:'CB'},ev={playerId:'cb',source:'individual-assignment',role:'Zone corner',success:true},rb={pos:'RB'},other={pos:'RB'},move={context:'run-open',action:'inside',reward:1},carry={i:-1,result:'HANDOFF',runConcept:'INSIDE ZONE RIGHT',brokenTackles:1,tacklers:[0]};
 for(let i=0;i<25;i++){assert(api.observePositionAssignment(cb,ev,snap(i)));assert(api.observeSkillPosition(rb,carry,4,snap(i)));assert(api.observePositionalPolicy(rb,move,snap(i).snapId));}
 assert(!api.observePositionAssignment(cb,ev,snap(0)));assert(!api.observeSkillPosition(rb,carry,4,snap(0)));assert(!api.observePositionalPolicy(rb,move,snap(0).snapId));
 assert.equal(cb.assignmentDevelopment.roles['Zone corner'].n,25);assert.equal(rb.positionDevelopment.carries,25);assert.equal(rb.positionalPolicy.contexts['run-open'].inside.n,25);
 assert(api.playerDevelopmentProfile(rb).candidates.includes('Elusive back'));assert.equal(api.playerDevelopmentProfile(other).primary,'Balanced');assert(!api.observeSkillPosition(other,carry,4,{}));
 const restored=JSON.parse(JSON.stringify(cb));assert(!api.observePositionAssignment(restored,ev,snap(1)));
 const legacy={id:'cb',pos:'CB',assignmentDevelopment:{schema:1,roles:{'Zone corner':{n:24,wins:24,lastSnap:'test:23'}}}};assert(!api.observePositionAssignment(legacy,ev,snap(23)));assert(api.observePositionAssignment(legacy,ev,snap(24)));assert.equal(legacy.assignmentDevelopment.roles['Zone corner'].n,25);
 const usageOnly={pos:'RB'};for(let i=0;i<30;i++)api.observeSkillPosition(usageOnly,{i:-1,result:'HANDOFF',runConcept:'INSIDE ZONE RIGHT'},4,snap(i));assert(!api.playerDevelopmentProfile(usageOnly).candidates.includes('Elusive back'));
 const unsuccessful={pos:'RB'};for(let i=0;i<30;i++)api.observeSkillPosition(unsuccessful,{...carry,brokenTackles:0},4,snap(i));assert(!api.playerDevelopmentProfile(unsuccessful).candidates.includes('Elusive back'));
 const ranked={id:'cb',pos:'CB'};for(let i=0;i<25;i++){api.observePositionAssignment(ranked,{...ev,success:i<19},snap(i));api.observePositionAssignment(ranked,{...ev,role:'Ball hawk'},snap(i));}assert.equal(api.playerDevelopmentProfile(ranked).primary,'Ball hawk');
 return {passed:true,nonconsecutiveReplayRejected:true,saveRoundtrip:true,legacyMigration:true,physicalArchetype:true,usageOnlyRejected:true,failureEvidenceRespected:true,rankedAssignmentEvidence:true};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
