'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const {snap,record,finish,usage,book,regular,summary}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+s.match(/const franchiseLogStats=.*?;\n/)[0]+part('franchiseOffenseSnapshot','earnRoster')+part('safeHistory','historyScore')+part('franchiseReceivingUsage','franchiseWeeklyRecapsHTML')+'return {snap:franchiseOffenseSnapshot,record:recordFranchiseGameSnap,finish:finishedFranchiseGameLog,usage:franchiseRedZoneReceivingUsage,book:franchiseRedZoneReceivingBookHTML,regular:franchiseReceivingUsageRows,summary:franchiseReceivingUsageSummary};')();
function create(week=1,start=0){return {year:1,week,next:{n:start},roster:[{id:'qb',name:'QB',pos:'QB',stats:{}},{id:'a',name:'A <WR>',pos:'WR',stats:{}},{id:'b',name:'B',pos:'TE',stats:{}}],pending:false,totals:{snaps:start,attempts:0,away:0,readCount:0,completions:0,td:0,passYds:0,redZoneSnaps:0,redZoneTD:0}}}
function play(c,spot,result,i,gain){
 const before=snap(c),t=c.totals,p=c.roster[i+1],scoring=result==='COMPLETE'&&gain>=100-Math.round(spot);
 const targeted=['COMPLETE','INCOMPLETE','INTERCEPTION'].includes(result);
 if(!['PUNT','FIELD GOAL'].includes(result)&&spot>=80){t.redZoneSnaps++;t.redZoneTD+=Number(scoring||result==='HANDOFF'&&gain>=100-Math.round(spot));}
 t.snaps++;
 if(targeted||result==='THROW AWAY'){t.attempts++;if(result==='THROW AWAY')t.away++;else{t.readCount++;p.stats.targets=(p.stats.targets||0)+1;if(result==='COMPLETE'){p.stats.catches=(p.stats.catches||0)+1;p.stats.yards=(p.stats.yards||0)+gain;p.stats.td=(p.stats.td||0)+Number(scoring);t.completions++;t.passYds+=gain;t.td+=Number(scoring);}}}
 const e={result,i,gain};record(c,before,e,spot);const first=JSON.stringify(c.playerGameLog);record(c,before,e,spot);assert.equal(JSON.stringify(c.playerGameLog),first);c.next.n++;
}
const game=c=>({week:c.week,points:24,opp:13,stats:c.totals,playerLog:finish(c)});
const c=create();play(c,79,'COMPLETE',0,21);play(c,80,'COMPLETE',0,20);play(c,95,'INCOMPLETE',1,0);play(c,85,'INTERCEPTION',1,0);play(c,90,'COMPLETE',1,-2);play(c,89,'THROW AWAY',-1,0);play(c,89,'SACK',-1,-5);play(c,93,'HANDOFF',-1,7);play(c,93,'FIELD GOAL',-1,0);
const g=game(c),u=usage(g);assert(u);assert.equal(u.targets,4);assert.deepEqual(u.players.map(p=>[p.id,p.targets,p.catches,p.yards,p.td]),[['a',1,1,20,1],['b',3,1,-2,0]]);
const post=create(19);play(post,80,'COMPLETE',0,4);const pg=game(post);
const zero=create(2);play(zero,50,'COMPLETE',1,3);const zg=game(zero);assert.equal(usage(zg).targets,0);assert.match(book({results:[zg]}),/No red-zone targets/);
const legacy=structuredClone(g);legacy.week=3;delete legacy.playerLog.redZoneReceiving;assert.equal(usage(legacy),null);
const early=create(4,12);play(early,80,'COMPLETE',0,2);const partial=game(early);assert.equal(usage(partial),null);
const mid=structuredClone(g);mid.week=4;mid.playerLog.redZoneReceiving.startSnap=2;assert.equal(usage(mid),null);
const dup=structuredClone(g);dup.playerLog.redZoneReceiving.lines.push(structuredClone(dup.playerLog.redZoneReceiving.lines[0]));assert.equal(usage(dup),null);
const tampered=structuredClone(g);tampered.playerLog.redZoneReceiving.totals.targets++;assert.equal(usage(tampered),null);
const stale=structuredClone(g);stale.playerLog.redZoneReceiving.trackedSnaps--;assert.equal(usage(stale),null);
const gap=structuredClone(g);gap.playerLog.redZoneReceiving.redZoneSnaps--;assert.equal(usage(gap),null);
const all={results:[g,zg,legacy,partial],postResults:[pg]},before=JSON.stringify(all),html=book(all);assert.match(html,/Regular season · 2 of 4 finals reconciled/);assert.match(html,/Playoffs · 1 of 1 finals reconciled/);assert.match(html,/4 red-zone targets/);assert.match(html,/A &lt;WR&gt;/);assert.match(html,/not counted as zero/);assert.equal(JSON.stringify(all),before);
assert.match(book({results:[g,g]}),/0 of 1 finals reconciled/);
const reload=JSON.parse(JSON.stringify(c));const rr=JSON.stringify(reload.playerGameLog);reload.next.n--;record(reload,snap(reload),{result:'COMPLETE',i:0,gain:1},80);assert.equal(JSON.stringify(reload.playerGameLog),rr);
const corrupt=create(5);play(corrupt,30,'COMPLETE',0,2);corrupt.playerGameLog.redZoneReceiving={schema:1};play(corrupt,80,'COMPLETE',0,3);assert.equal(usage(game(corrupt)),null);assert.equal(corrupt.totals.passYds,5);
console.log('Red-zone receiving: opponent 20 vs 21, long TD, INT/miss/negative yards, exclusions, zero vs unavailable, independent totals, duplicates/reload, postseason and safe HTML PASS');
