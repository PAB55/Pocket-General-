'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {completePlayerGame}=require('./franchise_reconciled_fixture.cjs');
const ui=fs.readFileSync(require.resolve('../index.html'),'utf8');
function fn(n){const s=ui.indexOf('function '+n+'('),nl=ui.indexOf('\n',s),e=ui.slice(s,nl).endsWith('}')?nl:ui.indexOf('\n}',s)+2;assert(s>=0&&e>s,n);return ui.slice(s,e);}
const src=['leagueRushingModel','leagueRushingBookHTML','leagueScoringModel','franchiseReconciledPlayerLines','franchiseDefenseRecorded','blankFranchiseDefenseBox','validFranchiseDefenseBox','franchiseTileHTML','safeHistory'].map(fn).join('\n');
const clubs=ui.match(/const clubs=\[[^;]*\];/)[0],log=ui.match(/const franchiseLogStats=[^;]*;/)[0];
const {leagueRushingModel,leagueRushingBookHTML,blankFranchiseDefenseBox}=new Function(clubs+log+src+';return {leagueRushingModel,leagueRushingBookHTML,blankFranchiseDefenseBox}')();
const filled=(week,opponent)=>completePlayerGame({week,opponent,points:21,opp:14,playerLog:{startSnap:0,trackedSnaps:20,lines:[{id:'qb',pos:'QB',name:'QB',stats:{attempts:8,catches:5,yards:48,td:1,picks:2,sacks:1,rushAttempts:1,rushYards:-2}},{id:'rb',pos:'RB',name:'RB',stats:{rushAttempts:4,rushYards:22,rushTD:1}}]}});
const box={...blankFranchiseDefenseBox(),snaps:12,passAttempts:8,completions:5,passYards:98,passTD:1,interceptions:2,rushAttempts:3,rushYards:21,rushTD:1,sacks:1,sackYards:-4,thirdAttempts:4,thirdConversions:1};
const full={...filled(1,'MIA'),opponentSnaps:12,opponentDefense:{schema:1,opponentSnaps:12,box}};
const partial={...filled(2,'NE'),opponentSnaps:15,opponentDefense:{schema:1,opponentSnaps:15,box}};
const missing=filled(3,'NYJ');missing.stats.rushYds++;
const zero={...filled(4,'KC'),opponentSnaps:0};
const c={team:'BUF',results:[full,partial,missing,zero]};
const st={through:4,games:[...c.results.map(g=>({week:g.week,away:'BUF',home:g.opponent,a:g.points,h:g.opp})),{week:2,away:'MIA',home:'KC',a:17,h:24},{week:4,away:'SF',home:'SEA',a:31,h:14}]};
const before=JSON.stringify([c,st]),result=leagueRushingModel(c,st),line=t=>result.find(a=>a.team===t);
assert.equal(result.length,32);
assert.deepEqual(line('BUF'),{team:'BUF',accepted:4,recorded:3,physical:0,zero:0,missing:1,attempts:15,yards:60,td:3});
assert.deepEqual(line('MIA'),{team:'MIA',accepted:2,recorded:0,physical:1,zero:0,missing:1,attempts:3,yards:21,td:1});
assert.deepEqual(line('NE'),{team:'NE',accepted:1,recorded:0,physical:0,zero:0,missing:1,attempts:0,yards:0,td:0});
assert.deepEqual(line('KC'),{team:'KC',accepted:2,recorded:0,physical:0,zero:1,missing:1,attempts:0,yards:0,td:0});
assert.equal(line('SF').missing,1);assert.equal(line('NYJ').missing,1);
const html=leagueRushingBookHTML(result,'BUF');
assert.match(html,/3 of 32 clubs/);assert.match(html,/Partial coverage · 1 physical · 1 missing/);
assert.match(html,/<td>1 \/ 2<\/td><td>3<\/td><td>21<\/td><td>1<\/td><td>7.00<\/td><td>21.0<\/td>/);
assert.match(html,/<td>1 \/ 2<\/td><td>0<\/td><td>0<\/td><td>0<\/td><td>—<\/td><td>0.0<\/td>/);
assert.match(html,/<td>0 \/ 1<\/td><td>—<\/td><td>—<\/td><td>—<\/td>/);
assert.equal(JSON.stringify([c,st]),before);
for(const bad of [
 {...c,results:[...c.results,full]},
 {...c,results:c.results.map(g=>g===full?{...g,opponent:'CHI'}:g)},
 {...c,results:c.results.map(g=>g===full?{...g,opponentDefense:{...g.opponentDefense,box:{...box,rushAttempts:4}}}:g)}
])assert.equal(leagueRushingModel(bad,st).find(r=>r.team==='MIA').physical,0);
const malformedZero={...c,results:c.results.map(g=>g===zero?{...g,opponentDefense:{schema:1,opponentSnaps:0,box}}:g)};
assert.equal(leagueRushingModel(malformedZero,st).find(r=>r.team==='KC').zero,0);
const negative={...c,results:c.results.map(g=>g===full?{...g,opponentDefense:{...g.opponentDefense,box:{...box,rushYards:-3,rushTD:0}}}:g)};
assert.equal(leagueRushingModel(negative,st).find(r=>r.team==='MIA').yards,-3);
console.log('Rushing sources: reconciled own totals, full physical receipt, missing/partial, true zero, duplicate/mismatch/malformed finals, negative yards, coverage-aware display, read-only passed.');
