'use strict';
const {completePlayerGame,validatorSource}=require('./franchise_reconciled_fixture.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
const s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const {franchiseStorylines:stories,franchiseStorylinesHTML:render,franchiseWireTimeline:timeline,franchiseMatchupStakes:stakes,franchiseMatchupStakesHTML:stakeHTML,franchiseGameStandouts:standouts}=new Function(
 validatorSource(s)+slice('function safeHistory(','function historyScore(')+slice('function franchiseQBDecisionHistory(','function franchiseQBDecisionHistoryHTML(')+slice('function franchiseRecapGames(','function franchiseGamePlayerSummary(')+slice('function franchiseGameStandouts(','function franchiseHubHTML(')+'return {franchiseStorylines,franchiseStorylinesHTML,franchiseWireTimeline,franchiseMatchupStakes,franchiseMatchupStakesHTML,franchiseGameStandouts};'
)();
const line=(id,name,attempts,catches,yards)=>({id,name,pos:'QB',stats:{attempts,catches,yards}});
const boxes=[line('a','A <QB>',10,6,112),line('b','B QB',8,5,67)];
const game=(week,points,opp,log)=>completePlayerGame({week,points,opp,opponent:'MIA',playerLog:log?structuredClone(log):null});
const full={startSnap:0,trackedSnaps:33,lines:boxes};
const partial={...full,startSnap:3};
const c={team:'BUF',roster:[{pos:'QB',id:'a'},{pos:'QB',id:'b'}],results:[game(4,21,14),game(1,14,17,full),game(3,24,17,full),game(2,19,19,partial)]};
const division={name:'AFC East',teams:[{team:'MIA',w:3,l:1,t:0},{team:'BUF',w:2,l:1,t:1}]};
const before=JSON.stringify(c);
const rows=stories(c,division);
assert.deepEqual(rows.map(x=>x.kicker),['TEAM FORM','DIVISION WATCH','QUARTERBACK WATCH']);
assert.equal(rows[0].title,'2 straight wins');
assert.match(rows[1].evidence,/Simulated standings.*BUF 2–1–1/);
assert.match(rows[2].evidence,/A <QB> 12\/20 for 224 yd in 2 logged games/);
assert.match(render(c,division),/A &lt;QB&gt;/);
assert.doesNotMatch(render(c,division),/Compare your quarterbacks/);
const compare=render({...c,depth:['a']},division);
assert.match(compare,/Compare your quarterbacks/);
assert.match(compare,/QB1/);
assert.match(compare,/12\/20/);
assert.match(compare,/62.5%/);
assert.match(compare,/Review roster and depth chart/);
assert.equal(JSON.stringify(c),before);
const bad=structuredClone(c);bad.results.find(g=>g.week===3).stats.passYds++;assert(!stories(bad,division).some(x=>x.kicker==='QUARTERBACK WATCH'));
const duplicate=structuredClone(c);duplicate.results.push(structuredClone(duplicate.results.find(g=>g.week===3)));assert(!stories(duplicate,division).some(x=>x.kicker==='QUARTERBACK WATCH'));
assert.equal(stories({...c,roster:[{pos:'QB',id:'a'}]},division).length,2);
assert.equal(stories({...c,results:[game(1,14,17,partial)]},division).length,1);
assert.match(render({results:[]},division),/Finish a game/);
assert(stories({...c,regularComplete:true,postseason:{finished:true,champion:'BUF'}},division).some(x=>x.title==='Championship secured'));
assert(!stories({...c,regularComplete:true,postseason:{finished:true,champion:'MIA'}},division).some(x=>x.title==='Championship secured'));
console.log('Storylines: streaks, saved playoff outcomes, modeled standings, partial/absent logs and escaping passed.');

const race={team:'BUF',results:[game(1,17,24),game(2,35,7),game(3,24,21),game(4,14,17)],postResults:[game(19,31,17)]};
const slate=race.results.map(g=>({week:g.week,home:'BUF',away:'MIA',h:g.points,a:g.opp}));
const raceBefore=JSON.stringify([race,slate]);
const trace=timeline(race,division,slate);
assert.deepEqual(trace.map(x=>x.phase),['Playoffs · Round 1','Week 4','Week 3','Week 2','Week 1']);
assert.equal(trace[1].title,'Win streak ends at 2');
assert(trace[3].notes.some(x=>x.includes('#2 → #1')));
assert(!trace[0].notes.some(x=>x.includes('division')));
assert(timeline(race).every(x=>x.notes.every(n=>!n.includes('division'))));
assert.equal(JSON.stringify([race,slate]),raceBefore);
console.log('Timeline: regular/postseason ordering, streak changes, rank deltas, no reconstructed archived ranks, no save mutation.');

const season={team:'BUF',year:2,week:3,results:[game(1,21,14),game(2,31,14)]};
const ahead={divisions:[{name:'AFC East',teams:[{team:'BUF',w:2,l:0,t:0},{team:'MIA',w:1,l:1,t:0}]}]};
assert.equal(stakes(season,ahead,['BUF','MIA']).gap,1);
assert.match(stakeHTML(season,ahead,['BUF','MIA']),/win → 2 games ahead; loss → even by games back/);
assert.match(stakeHTML(season,ahead,['BUF','MIA']),/2-game winning streak/);
assert.match(stakeHTML(season,ahead,['BUF','MIA']),/Year 2 · Week 2 · W 31–14/);
assert.equal(stakes({...season,pending:true},ahead,['BUF','MIA']),null);
assert.equal(stakes(season,ahead,null),null);
assert.match(stakeHTML({...season,week:19,postseason:{match:{round:0,opponent:'KC'}}},ahead,null),/Winner advances to the Divisional/);
assert.match(stakeHTML({...season,week:22,postseason:{match:{round:3,opponent:'KC'}}},ahead,null),/Winner takes the championship/);
assert.match(stakeHTML({...season,results:[],prior:[{year:1,results:[game(18,14,24)]}]},ahead,['MIA','BUF']),/Year 1 · Week 18 · L 14–24/);
console.log('Next game: division math, win streak, current and archived head-to-head, bye/final suppression, playoff stakes.');

// Reconciled individual milestones, with no claim of league-wide leaders.
const players=[
 {id:'q',name:'QB <One>',pos:'QB',stats:{attempts:32,catches:20,yards:302,td:3,picks:1,rushAttempts:8,rushYards:101,rushTD:1}},
 {id:'wr1',name:'Receiver A',pos:'WR',stats:{targets:12,catches:8,yards:120,td:1}},
 {id:'wr2',name:'Receiver B',pos:'WR',stats:{targets:10,catches:6,yards:111,td:2}},
 {id:'rb',name:'Multi-role RB',pos:'RB',stats:{targets:6,catches:4,yards:65,td:0,rushAttempts:15,rushYards:72,rushTD:2}},
 {id:'te',name:'Quiet TE',pos:'TE',stats:{targets:4,catches:2,yards:6,td:0}}
];
const milestone={week:5,opponent:'MIA',points:42,opp:17,stats:{snaps:67,attempts:32,completions:20,passYds:302,td:3,picks:1,sacks:0,away:0,readCount:32,rushAtt:23,rushYds:173,rushTD:3},playerLog:{startSnap:0,trackedSnaps:67,lines:players}};
const newCamp={team:'BUF',results:[milestone],postResults:[],gameStats:milestone.stats,roster:[]};
const copy=JSON.stringify(newCamp),ms=standouts(milestone);
assert.deepEqual(ms.map(p=>p.id),['q','wr1','wr2','rb']);
assert.deepEqual(ms[0].facts,['20/32 for 302 pass yd, 3 pass TD, 1 INT','8 carries for 101 rush yd, 1 rush TD']);
assert.equal(ms[2].facts[0],'6/10 for 111 rec yd, 2 rec TD');
assert.equal(ms[3].facts[0],'15 carries for 72 rush yd, 2 rush TD');
assert(stories(newCamp).some(s=>s.kicker==='PLAYER SPOTLIGHT'&&s.evidence.includes('Week 5')));
assert.match(render(newCamp),/QB &lt;One&gt;/);
assert(timeline(newCamp)[0].notes.some(n=>n.includes('Player spotlight:')&&n.includes('Receiver A')&&n.includes('Receiver B')));
assert(!render(newCamp).includes('Quiet TE'));
assert.equal(JSON.stringify(newCamp),copy);
const postGame={...milestone,week:19};
const postCamp={...newCamp,postResults:[postGame]};
assert(stories(postCamp).find(s=>s.kicker==='PLAYER SPOTLIGHT').evidence.startsWith('Playoffs · Round 1'));
assert(timeline(postCamp).every(x=>x.notes.some(n=>n.startsWith('Player spotlight:'))));
for(const invalid of [
 {...milestone,playerLog:{...milestone.playerLog,startSnap:1}},
 {...milestone,stats:{...milestone.stats,passYds:301}},
 {...milestone,playerLog:{...milestone.playerLog,lines:[...players,players[0]]}},
 {...milestone,playerLog:undefined}
]){
 assert.deepEqual(standouts(invalid),[]);
 assert(!stories({...newCamp,results:[invalid]}).some(s=>s.kicker==='PLAYER SPOTLIGHT'));
}
assert(!stories({...newCamp,results:[milestone,structuredClone(milestone)]}).some(s=>s.kicker==='PLAYER SPOTLIGHT'));
assert(!stories({...newCamp,results:[]}).some(s=>s.kicker==='PLAYER SPOTLIGHT'));
console.log('Player spotlight: full box scores, multiple qualifying positions, multiple roles, postseason, duplicate/partial/legacy/current exclusions, escaping, readonly.');
