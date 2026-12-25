'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../index.html'),'utf8');
function fn(n){
 const s=source.indexOf('function '+n+'(');assert(s>=0,n);const next=source.indexOf('\n',s);
 return source.slice(s,source.slice(s,next).endsWith('}')?next:source.indexOf('\n}',s)+2);
}
const names=['franchiseOffenseSnapshot','recordFranchiseGameSnap','finishedFranchiseGameLog','safeHistory','franchiseTileHTML','franchiseRecapGames','franchiseRecapGameLabel','franchiseResultLabel','franchiseGamePlayerSummary','franchisePlayerLogHTML','franchiseWeeklyRecapsHTML','franchiseDefenseRows','franchiseDefenseRecorded','blankFranchiseDefenseBox','validFranchiseDefenseBox','blankOpponentRushCredit','validOpponentRushCredit','validFranchiseOpponentRushers','franchiseOpponentRushersHTML','franchiseOpponentPassingHTML','validFranchiseOpponentPassing','blankOpponentPassCredit','opponentPassCreditFromBox','validOpponentPassCredit','franchiseOffensiveMix','franchiseOffensiveMixRows','franchiseOffensiveMixNotes','franchiseOffensiveMixRecapHTML','validFranchiseCall','recordFranchiseCall','franchiseCallLedger','franchiseCallSummary','franchiseCallTable','franchiseCallRecapHTML','franchiseReceivingUsage','franchiseReceivingUsageRows','franchiseReceivingUsageNotes','franchiseReceivingUsageRecapHTML','franchiseWeeklyQBForm','franchiseWeeklyQBFormHTML','franchiseWeeklyRunForm','franchiseWeeklyRunFormHTML','gameRating','franchiseQBDecisionHasTiming','franchiseQBDecisionHistory','franchiseReconciledPlayerLines','franchiseUniqueFinal','franchiseQBFollowUps','franchiseQBRecapHTML'];
const vars=['franchiseLogStats','franchiseCallStyles','franchiseCallResults'].map(name=>source.match(new RegExp('const '+name+'=.*?;\\n'))[0]).join(''),{franchiseOffenseSnapshot,recordFranchiseGameSnap,finishedFranchiseGameLog,franchisePlayerLogHTML,franchiseWeeklyRecapsHTML}=new Function('epaFmt','cl',vars+names.map(fn).join('\n')+';return {'+names.join(',')+'};')(x=>Number(x).toFixed(2),(x,a,b)=>Math.max(a,Math.min(b,x)));
const qb={id:'qb-10',name:'Home <QB>',pos:'QB',stats:{attempts:20,catches:11,yards:140,td:1,picks:0,sacks:0}},wr={id:'wr-9',name:'Receiver',pos:'WR',stats:{targets:5,catches:3,yards:35,td:0}},rb={id:'rb-2',name:'Runner',pos:'RB',stats:{rushAttempts:4,rushYards:16}};
const c={year:2,week:8,next:{n:12},roster:[qb,wr,rb],team:'BUF',results:[],postResults:[]};
const before=franchiseOffenseSnapshot(c);qb.stats.attempts++;qb.stats.catches++;qb.stats.yards+=28;wr.stats.targets++;wr.stats.catches++;wr.stats.yards+=28;
recordFranchiseGameSnap(c,before);recordFranchiseGameSnap(c,before);assert.equal(c.playerGameLog.trackedSnaps,1);assert.equal(c.playerGameLog.startSnap,12);
c.next.n++;const second=franchiseOffenseSnapshot(c);rb.stats.rushAttempts++;rb.stats.rushYards-=4;recordFranchiseGameSnap(c,second);
const saved=finishedFranchiseGameLog(c);assert.equal(saved.lines.find(x=>x.id===qb.id).stats.yards,28);assert.equal(saved.lines.find(x=>x.id===rb.id).stats.rushYards,-4);
c.playerGameLog.lines[0].stats.yards+=100;assert.equal(saved.lines[0].stats.yards,28);
c.results.push({week:7,opponent:'NYJ',points:7,opp:10,stats:{}},{week:8,opponent:'MIA',points:17,opp:10,stats:{passYds:168,rushYds:39,epaCount:4,epaSum:2.15},playerLog:saved});
c.postResults.push({week:19,opponent:'BAL',points:20,opp:17,stats:{}});
const snap=JSON.stringify(c),html=franchiseWeeklyRecapsHTML(c,{games:[{week:8,away:'NE',home:'KC',a:14,h:20},{week:8,away:'BUF',home:'MIA',a:17,h:10}]});
for(const s of ['Playoffs · Round 1','Week 8','168','2.15','Home &lt;QB&gt;','Partial log','No player game log','NE @ KC','SIMULATED SCORES'])assert(html.includes(s),s);
assert(!html.includes('BUF @ MIA'));
const log=franchisePlayerLogHTML(c,qb);assert(log.includes('1/1, 28 pass yd')&&log.includes('partial log')&&!log.includes('Week 7'));
assert.equal(JSON.stringify(c),snap);
c.week++;c.next.n=0;assert.equal(finishedFranchiseGameLog(c),null);
recordFranchiseGameSnap(c,franchiseOffenseSnapshot(c));assert.equal(c.playerGameLog.startSnap,0);assert.deepEqual(c.playerGameLog.lines,[]);
console.log('Game logs: exact deltas, negative yards, partial mid-game adoption, idempotence, snapshots, recap and archive rendering.');
