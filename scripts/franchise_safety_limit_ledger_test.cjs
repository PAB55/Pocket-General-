'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync(require.resolve('../index.html'),'utf8'),slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const extracts=[s.match(/function blankStats\(\)\{[^\n]*/)[0],s.match(/function recordStats\(st,e\)\{[^\n]*/)[0],slice('let franchiseSnapCall=null;','function finishedFranchiseGameLog('),slice('function safeHistory(','function historyScore('),s.match(/function franchiseTileHTML\(items\)\{[^\n]*\}/)[0],s.match(/function franchiseRecapGameLabel\(g,post\)\{[^\n]*\}/)[0],slice('function franchiseOffensiveMix(','// Team readCount')];
const {captureFranchiseCall:capture,recordFranchiseCall:record,franchiseCallLedger:ledger,franchiseCallBookHTML:book,franchiseCallSummary:summary,franchiseArchivedCallBookHTML:archive,franchiseOffensiveMix:mix,franchiseOffensiveMixBookHTML:mixBook,franchiseOffensiveMixRecapHTML:recap,blankStats,recordStats}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+'let s=["STICK","1st",10,40],goal=()=>60,extended=false,eyes=[],motionLog=[],protectionChanged=false,aud=0,hot={};const footballReadValue=e=>e.score;'+extracts.join('\n')+';return {captureFranchiseCall,recordFranchiseCall,franchiseCallLedger,franchiseCallBookHTML,franchiseCallSummary,franchiseArchivedCallBookHTML,franchiseOffensiveMix,franchiseOffensiveMixBookHTML,franchiseOffensiveMixRecapHTML,blankStats,recordStats};')();
const g={week:1,opponent:'NYJ',points:20,opp:10,stats:blankStats(),playerLog:{startSnap:0,trackedSnaps:4}};
const calls=[['STICK','standard',{i:0,result:'COMPLETE',gain:12,end:1.7,score:150,type:'touch',release:.8,target:{z:8},sep:4,read:50,timing:30,pass:15,eyeScore:15,chains:40,epa:{value:.5}}],
 ['FLOOD','standard',{i:-1,result:'PLAY DEAD',gain:0,end:8,score:0,epa:null}],
 ['STICK','standard',{i:-1,result:'SACK',gain:-4,end:2.2,score:0,epa:{value:-.5}}],
 ['INSIDE ZONE','run',{i:-1,result:'HANDOFF',gain:4,end:2.5,score:75,epa:{value:.25}}]];
for(let i=0;i<calls.length;i++){const [name,style,e]=calls[i];recordStats(g.stats,e);record(g.playerLog,capture(name,style,style==='run'?{name}:null),e,i);}
assert.equal(g.stats.attempts,1);assert.equal(g.stats.completions,1);assert.equal(g.stats.sacks,1);assert.equal(g.stats.rushAtt,1);assert.equal(g.stats.epaCount,3);assert.equal(g.stats.epaSum,.25);
assert.equal(g.stats.scrimmageSnaps,4);assert.equal(g.stats.readCount,1);
const frozen=JSON.stringify(g);
assert.equal(ledger(g).length,4);
assert.deepEqual(ledger(g)[1],{snap:1,name:'FLOOD',style:'standard',result:'PLAY DEAD',gain:0,epa:null,safetyLimit:8});
assert.equal(mix(g).cap,1);assert.equal(mix(g).share,25);
const cap=summary(ledger(g)).find(r=>r.name==='FLOOD');assert.equal(cap.cap,1);assert.equal(cap.attempts,0);assert.equal(cap.sacks,0);assert.equal(cap.rushes,0);assert.equal(cap.epaCount,0);
for(const html of [book({results:[g]}),mixBook({results:[g]}),archive({year:1,results:[g]},false)])assert.match(html,/>Limit<\/th>/);
assert.match(recap(g),/Safety-limit snaps ended without a pass, rush or sack/);
for(const mutate of [x=>delete x.playerLog.calls.entries[1].safetyLimit,x=>x.playerLog.calls.entries[1].safetyLimit=7,x=>x.playerLog.calls.entries[1].epa=0,x=>x.playerLog.calls.entries[1].gain=1,x=>x.playerLog.calls.entries[1].style='run',x=>x.playerLog.calls.entries[0].safetyLimit=8,x=>x.playerLog.calls.invalid=true,x=>delete x.playerLog.calls,x=>x.stats.scrimmageSnaps++,x=>x.stats.attempts++]){const copy=structuredClone(g);mutate(copy);assert.equal(ledger(copy),null);assert.equal(mix(copy),null);}
for(const e of [{result:'PLAY DEAD',gain:0,end:7,epa:null},{result:'PLAY DEAD',gain:1,end:8,epa:null},{result:'PLAY DEAD',gain:0,end:8,epa:{value:0}}]){const l={};record(l,capture('STICK','standard',null),e,0);assert(l.calls.invalid);}
assert.equal(JSON.stringify(g),frozen);
console.log('Safety-limit receipt: actual recordStats keeps one no-attempt snap, full call and mix reconciliation, EPA coverage, no backfill, strict invalid receipt rejection.');
