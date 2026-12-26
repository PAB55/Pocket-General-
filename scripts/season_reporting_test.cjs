'use strict';
const fs=require('node:fs'),path=require('node:path');
function verifyReporting(source,profiles,archive){
 const lines=source.split('\n'),get=n=>{let i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error('Missing '+n);if(lines[i].endsWith('}'))return lines[i];let j=lines.findIndex((x,k)=>k>i&&x==='}');if(j<0)throw Error('Unterminated '+n);return lines.slice(i,j+1).join('\n');};
 const check=(ok,m)=>{if(!ok)throw Error(m)};
 const parts=['rankQBStyles','qbStyleSample','qbPortraitURL','portraitHTML','liveQBMatch','dailyStyleReferences','dailyStyleRangeNotes','dailyStyleSensitivity','dailyStyleDetailHTML','comparison','blankStats','recordStats','gameRating','aggregateGameStats','seasonEfficiencyRows','archiveCoverage'].map(get).join('\n');
 const pre="const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),safeHistory=String,$=()=>({value:'2026'}),window={},liveProfiles={2026:profiles},archetype=()=>['Balanced passer'],footballReadValue=e=>e.decisionValue||0;let s=['TEST','3rd',8,70],goal=()=>100-s[3],extended=false,eyes=[],motionLog=[],aud=0,hot={},protectionChanged=false,history=[],dailyStyleHistory=[];";
 const result=new Function('profiles','archive','check',pre+parts+`
 const st=blankStats();
 const pass={i:0,result:'COMPLETE',gain:23,catchGain:10,yac:13,score:150,release:2.6,target:{z:10},type:'touch',sep:2,read:0,timing:0,pass:0,eyeScore:0,chains:0};
 recordStats(st,pass);s=['TEST','3rd',7,80];recordStats(st,{i:-1,result:'SACK',gain:-6,score:0});
 s=['TEST','4th',2,82];recordStats(st,{i:-1,result:'QB RUN',gain:3,score:60});s=['TEST','4th',8,85];recordStats(st,{i:-1,result:'FIELD GOAL',gain:0,score:0});s=['TEST','1st',10,90];recordStats(st,{i:0,result:'COMPLETE',gain:10,catchGain:6,yac:4,score:160,release:2.9,target:{z:6},type:'bullet',sep:.5,read:0,timing:0,pass:0,eyeScore:0,chains:0});
 check(st.snaps===5&&st.attempts===2&&st.readCount===2&&st.thirdAttempts===2&&st.thirdConversions===1&&st.fourthAttempts===1&&st.fourthConversions===1,'Situational denominators');
 check(st.yacCount===2&&st.yacSum===17&&st.catchYards===16&&st.sackYards===6&&st.redZoneSnaps===3&&st.redZoneTD===1&&st.explosivePasses===1,'Advanced totals');
 dailyStyleHistory=[{time:2.6,depth:10,tight:false},{time:2.9,depth:6,tight:true}];
 let html=comparison(null,st,true);check(html.includes('DAILY FIVE · QB STYLE REPORT')&&html.includes('2 targeted passes')&&html.includes(Object.keys(profiles.qbs).length+' QB references')&&html.includes('CLOSEST INTENDED-DEPTH REFERENCES')&&html.includes('small sample'),'Final comparison');
 let m=liveQBMatch(st);check(m.ranks.length===Object.keys(profiles.qbs).length&&m.ranks[0].distance<=m.ranks[1].distance,'NGS rank order');
 check(rankQBStyles([1,2,3],{broken:[1,NaN,3]}).length===0,'Malformed NGS accepted');
 dailyStyleHistory=[];check(comparison(null,blankStats(),true).includes('No targeted passes'),'No pass sample invented');
 let legacy={snaps:30,attempts:10,completions:5,passYds:80,td:1,picks:0,sacks:2};let total=aggregateGameStats([{stats:legacy},{stats:st}]);check(total.snaps===35&&total.advancedSnaps===5&&total.attempts===12,'Legacy migration');
 let eff=seasonEfficiencyRows(total);check(eff.includes('5/35 snaps')&&!eff.includes('Adjusted net yards / attempt'),'Incomplete tracking misrepresented');
 let cover=archiveCoverage(archive.plays.concat(archive.plays));check(cover.shieldGames===45&&cover.situations===3107&&cover.weeks.length===3,'Archive dedup and game counts');
 return {finalMatch:m.name,profiles:m.profileCount,targeted:st.readCount,thirdDown:st.thirdConversions+'/'+st.thirdAttempts,yac:st.yacSum,archive:cover};
 `)(profiles.profile,archive,check);
 check(source.includes("if(mode==='daily'&&sessionStats.snaps===5){let coach=")&&source.includes("if(e.i<0&&!final)return"),'Automatic fifth-snap report missing');
 check(source.includes('+leagueNewsHTML(c,st)+leagueScheduleHTML(c)')&&source.includes('team:franchiseTeamBookHTML(c,st)')&&source.includes('+seasonAnalyticsHTML(c,st)+'),'Season dashboard not wired');
 return result;
}
module.exports=verifyReporting;
if(require.main===module){const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');console.log(verifyReporting(read('index.html'),JSON.parse(read('data/profiles/2026.json')),JSON.parse(read('data/scenarios/2026.json'))));}
