'use strict';
const fs=require('node:fs'),path=require('node:path'),source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),worker=require('../engine/simulation-worker.js');
const extract=(s,n)=>{const ls=s.split("\n"),i=ls.findIndex(l=>l.startsWith("function "+n+"("));if(i<0)throw Error(n);return ls[i].endsWith("}")?ls[i]:ls.slice(i,ls.findIndex((l,j)=>j>i&&l==="}")+1).join("\n")};
const names=["intelligenceKey","playerArchetypeCatalog","developPositionIntelligence","observePositionAssignment","observePositionalPolicy","validCPUOffenseEvidence","applyCPUOffenseEvidence","recordOpponentBallEvidence"];
function verify(){const oldWorker=null;

const api=new Function("const opponent=c=>c.opp;"+names.map(n=>extract(source,n)).join("\n")+";return {"+names.join(",")+"}")();
const make=(pos,id)=>({pos,id,potential:90,attrs:{[api.intelligenceKey(pos)]:75}});
const rb=make("RB","rb"),lt=make("LT","lt"),cb=make("CB","cb"),c={year:1,week:1,team:"BUF",opp:"KC",cpuLeague:{clubs:{KC:{roster:[rb,lt,cb],depth:["rb","lt","cb"]}}}};
const evidence=[{kind:"movement",playerId:"rb",context:"gap-open",action:"inside",reward:1,snapId:"7:0"},{kind:"assignment",playerId:"lt",source:"individual-assignment",method:"modeled-pocket-trajectory",role:"Pass protector",success:true,snapId:"7:1"}];
const input={seed:7,offensiveLearning:{receivers:[null,null,null,null,{id:"rb",pos:"RB"}],line:[{id:"lt",pos:"LT"},null,null,null,null]}},receipt={snaps:2,playLog:[{result:"HANDOFF"},{result:"COMPLETE"}],offensiveEvidence:evidence};
let checks=0;const check=(ok,msg)=>{if(!ok)throw Error(msg);checks++};
check(api.validCPUOffenseEvidence(receipt,input),"valid receipt");for(const bad of [{...evidence[0],playerId:"cb"},{...evidence[0],snapId:"7:2"},{...evidence[0],reward:2},{...evidence[0],snapId:"7:1"},{...evidence[0],snapId:"7:00"},evidence[1]])check(!api.validCPUOffenseEvidence({...receipt,offensiveEvidence:[bad,evidence[1]]},input),"reject malformed/duplicate");
check(api.applyCPUOffenseEvidence(c,{clockDetail:{opponentSource:"statistical",offensiveEvidence:evidence}})===0,"fallback excluded");
check(api.applyCPUOffenseEvidence(c,{clockDetail:{opponentSource:"physics",offensiveEvidence:evidence}})===2,"physical ingestion");
check(api.applyCPUOffenseEvidence(c,{clockDetail:{opponentSource:"physics",offensiveEvidence:evidence}})===0,"replay excluded");
const run={kind:'assignment',playerId:'lt',source:'individual-assignment',method:'modeled-run-contact-v2',role:'Zone blocker',success:true,snapId:'7:0'};
const blockReceipt={...receipt,offensiveEvidence:[evidence[0],run]};
check(api.validCPUOffenseEvidence(blockReceipt,input),'verified run contact accepted');
check(!api.validCPUOffenseEvidence({...blockReceipt,offensiveEvidence:[evidence[0],{...run,method:'modeled-run-trajectory'}]},input),'legacy proximity method rejected');
check(!api.validCPUOffenseEvidence({...blockReceipt,offensiveEvidence:[evidence[0],{...run,role:'Pass protector'}]},input),'forged pass role on run contact rejected');
check(api.applyCPUOffenseEvidence(c,{clockDetail:{opponentSource:'physics',offensiveEvidence:[run]}})===1,'actual run contact credit');
check(lt.assignmentDevelopment.runContactRoles['Zone blocker'].n===1&&!lt.assignmentDevelopment.roles['Zone blocker'],'verification cohort isolated');
check(rb.positionMatchups.teams.BUF["gap-open"].inside.n===1&&lt.positionMatchups.teams.BUF.block.recognition.n===2,"individual matchup");
const info={defensiveTraits:{cv:[{id:"cb"}],ru:[]}},event={result:"INCOMPLETE",contactOpportunities:[{defender:0,rusher:false,outcome:"miss",pickChance:.1,tipChance:.2}]};
check(api.recordOpponentBallEvidence(c.cpuLeague.clubs.KC,info,event,"1:1:3",{year:1,opponent:"BUF"})===1,"CPU defender contact");
check(cb.positionMatchups.teams.BUF["def-pass"].recognition.n===1,"CPU defender memory");
check(api.recordOpponentBallEvidence(c.cpuLeague.clubs.KC,info,event,"1:1:3",{year:1,opponent:"BUF"})===0,"CPU defender replay");
const qbProfile=[2.8,15,8,0,90,1,7.2],receivers=Array.from({length:5},(_,i)=>["CPU",3,65,8,0,9.2,{},75,75]);
const drive={seed:99821,available:90,team:"KC",qb:{id:"qb",processing:75},qbProfile,receivers,blockRatings:[0,0,0,0,0],blockRecognition:[75,75,75,75,75],hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot:25,quarter:1,seconds:900,lead:0,runRate:.43,neutralPace:33,defensiveTraits:{}};
const active={...drive,offensiveLearning:{receivers:[null,null,null,null,{id:"rb",pos:"RB"}],line:["LT","LG","C","RG","RT"].map(pos=>({id:pos,pos}))}},b=worker.simulateOpponentDrive(drive),out=worker.simulateOpponentDrive(active),{offensiveEvidence,...rest}=out;
check(JSON.stringify(rest)===JSON.stringify(b),"instrumentation preserves physical outcome");
check(api.validCPUOffenseEvidence(out,active),"real worker evidence validation");check(offensiveEvidence.length>0,"nonempty real offensive evidence");
if(oldWorker)check(JSON.stringify(oldWorker.simulateOpponentDrive(drive))===JSON.stringify(b),"legacy cold receipt");
return {checks,physicalSnaps:out.snaps,observations:offensiveEvidence.length};

}
console.log(verify());
