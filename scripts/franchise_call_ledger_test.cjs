'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync(require.resolve('../index.html'),'utf8'),slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const {captureFranchiseCall:capture,recordFranchiseCall:record,franchiseCallLedger:ledger,franchiseCallBookHTML:book,franchiseCallSummary:summary,franchiseArchivedCallBookHTML:archive,blankStats}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+s.match(/function blankStats\(\)\{[^\n]*/)[0]+'\n'+slice('let franchiseSnapCall=null;','function finishedFranchiseGameLog(')+slice('function safeHistory(','function historyScore(')+slice('function franchiseOffensiveMix(','// Team readCount')+'return {captureFranchiseCall,recordFranchiseCall,franchiseCallLedger,franchiseCallBookHTML,franchiseCallSummary,franchiseArchivedCallBookHTML,blankStats};')();
assert.deepEqual(capture('RPO SLANT','rpo',{name:'INSIDE ZONE'}),{name:'INSIDE ZONE',style:'run'});
assert.deepEqual(capture('RPO SLANT','rpo',null),{name:'RPO SLANT',style:'rpo'});
assert.deepEqual(capture('STICK','standard',null,'PUNT'),{name:'PUNT',style:'kick'});
assert.equal(capture('','standard',null),null);
const a=blankStats(),g={week:1,points:7,opp:3,stats:a,playerLog:{startSnap:0,trackedSnaps:6}};
const samples=[
 [capture('STICK','standard',null),'COMPLETE',10,.7],
 [capture('YANKEE','standard',null),'SACK',-5,-.5],
 [capture('RPO SLANT','rpo',null),'HANDOFF',4,.2],
 [capture('RPO SLANT','rpo',{name:'QB SNEAK'}),'QB RUN',2,.4],
 [capture('STICK','standard',null),'INTERCEPTION',0,-1],
 [capture('STICK','standard',null,'PUNT'),'PUNT',0,null]
];
samples.forEach(([call,result,gain,epa],i)=>record(g.playerLog,call,{result,gain,epa:epa===null?null:{value:epa}},i));
Object.assign(a,{snaps:6,advancedSnaps:6,classifiedSnaps:6,scrimmageSnaps:5,kicks:1,attempts:2,completions:1,passYds:10,picks:1,sacks:1,sackYards:5,rushAtt:2,rushYds:6,handoffAtt:1,handoffYds:4,designedQBAtt:1,designedQBYds:2,epaCount:5,epaSum:-.2});
assert.equal(ledger(g).length,6);
const rows=summary(ledger(g));assert.equal(rows.length,4);assert.equal(rows[0].name,'STICK');assert.equal(rows[0].n,2);assert.equal(rows[0].picks,1);assert.equal(rows[0].yards,10);
assert.equal(rows.find(r=>r.name==='YANKEE').yards,-5);assert.equal(rows.find(r=>r.name==='QB SNEAK').style,'run');
const legacy={week:2,points:7,opp:0,stats:a},c={results:[g,legacy],postResults:[{...g,week:19}]},before=JSON.stringify(c);
assert.match(book(c),/Regular season · 1 of 2 finals with complete calls/);assert.match(book(c),/Playoffs · 1 of 1 finals with complete calls/);assert.equal(JSON.stringify(c),before);
assert.equal(ledger(legacy),null);
for(const mutate of [x=>x.playerLog.calls.entries.pop(),x=>x.playerLog.calls.entries[1].snap=0,x=>x.playerLog.calls.entries[0].epa=NaN,x=>x.playerLog.calls.entries[1].gain=-6,x=>x.playerLog.calls.entries[5].style='standard',x=>x.playerLog.calls.schema=2,x=>x.playerLog.calls.invalid=true,x=>x.playerLog.startSnap=1,x=>x.stats.epaCount=6,x=>x.stats.epaSum=0,x=>x.stats.passYds=11]){const copy=structuredClone(g);mutate(copy);assert.equal(ledger(copy),null);}
assert.match(book({results:[g,structuredClone(g)]}),/0 of 1 finals/);
const season={year:2,results:[g,legacy,{...g,week:19}],postResults:[{...g,week:19},{...g,week:1}]},beforeArchive=JSON.stringify(season);
const archiveHTML=archive(season,false);
assert.match(archiveHTML,/Regular season · 1 of 2 final game slots/);assert.match(archiveHTML,/Playoffs · 1 of 1 final game slots/);
assert.match(archiveHTML,/Year 2 Regular season · 5 scrimmage calls/);assert.match(archiveHTML,/Year 2 Playoffs · 5 scrimmage calls/);
assert.match(archive({...season,results:[g,g]},false),/0 of 1 final game slots/);
assert.doesNotMatch(archive(season,true),/scrimmage calls/);assert.equal(JSON.stringify(season),beforeArchive);
// Saved finals must belong to the claimed round, and legacy EPA cannot enter current averages.
const wrongReg=structuredClone(g);wrongReg.week=19;wrongReg.playerLog.calls.entries[0].name='WRONG REG';
const wrongPost=structuredClone(g);wrongPost.week=2;wrongPost.playerLog.calls.entries[0].name='WRONG POST';
const impossible=structuredClone(g);impossible.week=3;impossible.points=999;impossible.playerLog.calls.entries[0].name='IMPOSSIBLE';
const legacyEPA=structuredClone(g);legacyEPA.week=4;legacyEPA.stats.epaSchema='v3';legacyEPA.playerLog.calls.entries[0].name='LEGACY EPA';
const scoped={results:[g,wrongReg,impossible,legacyEPA],postResults:[{...g,week:19},wrongPost]},saved=JSON.stringify(scoped);
assert.equal(ledger(impossible),null);
assert(ledger(legacyEPA).every(e=>e.epa===null),'keep counting calls without old EPA');
assert.equal(summary(ledger(legacyEPA)).every(r=>r.epaCount===0),true);
const visible=book(scoped);
assert.match(visible,/Regular season · 2 of 3 finals with complete calls/);
assert.match(visible,/Playoffs · 1 of 1 finals with complete calls/);
assert.doesNotMatch(visible,/WRONG REG|WRONG POST|IMPOSSIBLE/);
assert.match(visible,/LEGACY EPA/);
assert.equal(JSON.stringify(scoped),saved);
console.log('Actual-call fixture: named call versus outcome, RPO/run separation, kicks, EPA, season/playoffs, strict reconciliation, exclusions, read-only passed.');
