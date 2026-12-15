'use strict';
// Checks source schedule integration, save compatibility, fatigue effects and progression.
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8'),schedule=fs.readFileSync(path.join(root,'data/schedules/2026.js'),'utf8');
const l=source.split('\n'),get=n=>{let i=l.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error('Missing '+n);if(l[i].endsWith('}'))return l[i];let j=l.findIndex((x,k)=>k>i&&x.startsWith('}'));if(j<0)throw Error('Unterminated '+n);return l.slice(i,j+1).join('\n');};
const names=['makeCamp','ensureLeague','blankStats','hash32','rng','newFranchisePlayer','overall','modeledSalary','ensureFranchiseEconomy','franchisePayroll','logFranchiseMove','franchiseFreeAgents','signFranchiseFreeAgent','releaseFranchisePlayer','extendFranchisePlayer','settleFranchiseContracts','createDraft','draftPlayer','recoverFranchise','ageFranchisePlayer','rosterQB','rosterReceiver','rosterBlock','rosterDefense'];
const pre="const window={},clubs='BUF MIA NE NYJ BAL CIN CLE PIT HOU IND JAX TEN DEN KC LV LAC DAL NYG PHI WAS CHI DET GB MIN ATL CAR NO TB ARI LAR SF SEA'.split(' '),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),$=()=>({value:'2026'}),leagueCalendar=()=>[['SIMULATED']],rosterAttrs={QB:['accuracy','arm','mobility'],WR:['hands','speed','route'],TE:['hands','speed','route'],RB:['hands','speed','route'],LT:['block'],LG:['block'],C:['block'],RG:['block'],RT:['block'],EDGE:['rush'],DT:['rush'],LB:['defense'],CB:['defense'],S:['defense']},rosterStarters=(c,pos)=>c.roster.filter(p=>p.pos===pos),rosterOL=c=>c.roster.filter(p=>p.pos==='LT');";
const verify=function(){
 const p=window.PG_SCHEDULE_2026,check=(ok,msg)=>{if(!ok)throw Error(msg)};
 check(p.season===2026&&p.weeks.length===18&&p.weeks.flat().length===272,'Fixture count');
 check(p.weeks.every(w=>new Set(w.flat()).size===w.length*2),'Duplicate weekly fixture');
 check(clubs.every(t=>p.weeks.flat().filter(g=>g.includes(t)).length===17&&p.observed_qbs[t]?.id),'Team coverage');
 let c=makeCamp('season',1,[],'BUF');
 check(c.scheduleSource==='NFLverse 2026'&&c.schedule.flat().length===272,'Real schedule not used');
 c.schedule[0][0][0]='MUTATED';check(p.weeks[0][0][0]!=='MUTATED','Shared schedule mutation');
 let old={year:1,week:1,sourceSeason:'2026',team:'BUF',results:[],next:{n:1},schedule:[['LEGACY']]};ensureLeague(old);check(old.schedule[0][0]==='LEGACY','Played save changed');
 let untouched={...old,next:{n:0}};ensureLeague(untouched);check(untouched.schedule.flat().length===272,'Untouched schedule not migrated');
 check(makeCamp('season',2,[],'BUF').schedule[0][0]==='SIMULATED','Future season schedule leaked');
 c.roster=[newFranchisePlayer(c,'QB',0,false,80),newFranchisePlayer(c,'RB',1,false,80),newFranchisePlayer(c,'LT',2,false,80)];c.depth=c.roster.map(p=>p.id);
 const base=[2.8,15,8,0,90,1,7.2],qbFresh=rosterQB(c,base),rbFresh=rosterReceiver(c.roster[1],['RB',3,65,8,0,9.2]),olFresh=rosterBlock(c,0);
 for(const p of c.roster)p.fatigue=100;
 check(rosterQB(c,base)[6]<qbFresh[6]&&rosterReceiver(c.roster[1],['RB',3,65,8,0,9.2])[5]<rbFresh[5]&&rosterBlock(c,0)<olFresh,'Fatigue has no gameplay effect');
 recoverFranchise(c,.62);check(c.roster.every(p=>p.fatigue===62),'Halftime recovery');
 recoverFranchise(c);check(c.roster.every(p=>p.fatigue===0),'Weekly recovery');
 const veteran=c.roster[1];veteran.age=35;const o=overall(veteran);ageFranchisePlayer(veteran,2);check(veteran.age===36&&overall(veteran)<=o,'Age regression');
 const d=createDraft(c);for(let i=0;i<7;i++){check(d.board.length>0,'Draft board exhausted');check(draftPlayer(c,d.board[0].id),'Draft pick failed');}check(d.complete&&d.picks.length===7,'Seven-round draft incomplete');
 c.complete=true;c.pending=true;let f=ensureFranchiseEconomy(c),pool=franchiseFreeAgents(c),candidate=pool[0],pay=franchisePayroll(c);f.cap=pay;check(!signFranchiseFreeAgent(c,candidate.id),'Over-cap signing allowed');f.cap=300;check(signFranchiseFreeAgent(c,candidate.id)&&franchisePayroll(c)>pay,'Free agent signing');check(!releaseFranchisePlayer(c,c.depth[0]),'Starter release allowed');check(releaseFranchisePlayer(c,candidate.id)&&Math.abs(franchisePayroll(c)-pay)<.01,'Reserve release');let starter=c.roster[0];starter.contract.remaining=1;check(extendFranchisePlayer(c,starter.id)&&starter.contract.remaining===3,'Contract extension');let reserve=c.roster.find(p=>!c.depth.includes(p.id));reserve.contract={annual:.85,remaining:1,startYear:c.year};let beforeCap=f.cap;settleFranchiseContracts(c);check(!c.roster.some(p=>p.id===reserve.id)&&f.cap>beforeCap&&starter.contract.remaining===3,'Contract rollover');check(c.roster.filter(p=>c.depth.includes(p.id)).length===c.depth.length,'Starter removed');return {finance:true,fixtures:272,teams:32,observedQBs:Object.keys(p.observed_qbs).length,observedWeek:p.observed_qb_last_week,fatigue:true,aging:true,draftPicks:d.picks.length};
};
console.log(new Function(pre+schedule+'\n'+names.map(get).join('\n')+'\nreturn ('+verify.toString()+')();')());
