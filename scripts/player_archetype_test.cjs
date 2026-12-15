'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const {observeSkillPosition,playerDevelopmentStyle,qbDevelopmentStyle,playerArchetypeCatalog,playerDevelopmentProfile,observePositionAssignment}=new Function(['observeSkillPosition','playerDevelopmentStyle','qbDevelopmentStyle','legacyPlayerDevelopmentStyle','playerArchetypeCatalog','playerDevelopmentProfile','observePositionAssignment'].map(get).join('\n')+';return {observeSkillPosition,playerDevelopmentStyle,qbDevelopmentStyle,playerArchetypeCatalog,playerDevelopmentProfile,observePositionAssignment}')();
 const roles=['QB','WR','TE','RB','LT','LG','C','RG','RT','EDGE','DT','LB','CB','S'];
 for(const pos of roles)assert.equal(playerDevelopmentStyle({pos,attrs:{speed:99,accuracy:99}}),'Balanced');
 const qb={snaps:29,style:{passes:29,deep:29,quick:0,scrambles:0,designed:0},skills:{}};
 assert.equal(qbDevelopmentStyle(qb),'Balanced');qb.snaps=30;assert.equal(qbDevelopmentStyle(qb),'Vertical passer');
 const wr={pos:'WR'},te={pos:'TE'},rb={pos:'RB'},other={pos:'WR'};
 const snap=i=>({snapId:'1:1:'+i}),pass=(i,z)=>({i,result:'COMPLETE',intendedTarget:{z},yac:4});
 for(let i=0;i<19;i++)observeSkillPosition(wr,pass(0,25),0,snap(i));
 assert.equal(playerDevelopmentStyle(wr),'Balanced');observeSkillPosition(wr,pass(0,25),0,snap(19));assert.equal(playerDevelopmentStyle(wr),'Vertical threat');
 assert(!observeSkillPosition(wr,pass(0,25),0,snap(19)));assert.equal(wr.positionDevelopment.targets,20);
 for(let i=0;i<20;i++){observeSkillPosition(te,pass(2,5),2,snap(i));observeSkillPosition(rb,{result:'HANDOFF',i:-1,runConcept:'INSIDE ZONE RIGHT'},4,snap(i));observeSkillPosition(other,pass(0,25),1,snap(i));}
 assert.equal(playerDevelopmentStyle(te),'Short-area outlet');assert.equal(playerDevelopmentStyle(rb),'Interior runner');assert.equal(playerDevelopmentStyle(other),'Balanced');assert(!other.positionDevelopment);
 assert.equal(playerDevelopmentStyle(JSON.parse(JSON.stringify(rb))),'Interior runner');
 const perimeter={pos:'RB'};for(let i=0;i<20;i++)observeSkillPosition(perimeter,{result:'HANDOFF',i:-1,runConcept:'OUTSIDE ZONE LEFT'},4,snap(i));assert.equal(playerDevelopmentStyle(perimeter),'Perimeter runner');
 const receiving={pos:'RB'};for(let i=0;i<30;i++)observeSkillPosition(receiving,i<15?pass(4,3):{i:-1,result:'HANDOFF',runConcept:'INSIDE ZONE RIGHT'},4,snap(i));assert.equal(playerDevelopmentStyle(receiving),'Receiving back');
 assert(s.includes('observeSkillPosition(p,e,i,{snapId:c.year'));assert(s.includes('playerArchetypeHTML(p)'));assert(s.includes("if(isCampaign()&&camp){recordStats(camp.stats,e);recordStats(camp.gameStats,e);earnRoster(camp,e)}"));
 for(const pos of roles)assert(playerArchetypeCatalog(pos).length>=4);
 const slot={pos:'WR'};for(let i=0;i<30;i++)observeSkillPosition(slot,{...pass(0,12),developmentAlignment:'inside',developmentRoute:'dig',yac:10},0,snap(i));
 assert.equal(playerDevelopmentStyle(slot),'Intermediate receiver');assert.equal(playerDevelopmentProfile(slot).secondary,'Slot specialist');
 const lineman={id:'lt1',pos:'LT'},defender={id:'cb1',pos:'CB'};
 for(let i=0;i<25;i++){assert(observePositionAssignment(lineman,{playerId:'lt1',source:'individual-assignment',role:'Pass protector',success:true},snap(i)));assert(observePositionAssignment(defender,{playerId:'cb1',source:'individual-assignment',role:'Press-man corner',success:true},snap(i)));}
 assert.equal(playerDevelopmentStyle(lineman),'Pass protector');assert.equal(playerDevelopmentStyle(defender),'Press-man corner');
 assert(!observePositionAssignment(lineman,{playerId:'lt1',source:'team-summary',role:'Pass protector',success:true},snap(25)));
 assert(!observePositionAssignment(defender,{playerId:'wrong',source:'individual-assignment',role:'Ball hawk',success:true},snap(25)));
 assert(!observePositionAssignment(defender,{playerId:'cb1',source:'individual-assignment',role:'Power back',success:true},snap(25)));
 assert(!observePositionAssignment(defender,{playerId:'cb1',source:'individual-assignment',role:'Press-man corner',success:true},snap(24)));
 assert.equal(playerDevelopmentStyle(JSON.parse(JSON.stringify(defender))),'Press-man corner');
 return {positions:roles.length,balancedStart:true,minimumEvidence:true,duplicateGuard:true,saveRoundtrip:true,examples:[playerDevelopmentStyle(wr),playerDevelopmentStyle(te),playerDevelopmentStyle(rb),playerDevelopmentStyle(perimeter),playerDevelopmentStyle(receiving)]};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
