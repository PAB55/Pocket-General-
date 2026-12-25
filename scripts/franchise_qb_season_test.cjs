'use strict';
const {completePlayerGame,validatorSource}=require('./franchise_reconciled_fixture.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=(from,to)=>s.slice(s.indexOf('function '+from+'('),s.indexOf('function '+to+'('));
const {season,render}=new Function('cl',validatorSource(s)+part('safeHistory','historyScore')+part('franchiseRecordedQBSeason','franchiseHistoryHTML')+
 s.split('\n').find(l=>l.startsWith('function gameRating('))+
 'return {season:franchiseRecordedQBSeason,render:franchiseQBSeasonComparisonHTML};')((x,a,b)=>Math.max(a,Math.min(b,x)));
const q=(id,name,attempts,other)=>({id,name,pos:'QB',stats:{attempts,...other}});
const g=(week,lines,startSnap=0)=>completePlayerGame({week,points:21,opp:14,playerLog:{startSnap,trackedSnaps:32,lines}});
const primary=q('a','Current <QB>',10,{catches:6,yards:61,td:1}), backup=q('b','Short sample',22,{catches:12,yards:110});
const unresolved={week:10,points:28,opp:24};
const current={year:4,active:true,results:[
 g(4,[q('a','Current <QB>',7,{picks:1})]),g(1,[primary,backup]),g(2,[q('b','Short sample',23,{catches:13,yards:100})],1),
 g(3,[q('b','Short sample',23,{catches:13,yards:100})]),g(3,[q('b','Short sample',23,{catches:13,yards:100})]),
 g(7,[q('c','Corrupt',30,{catches:null}),q('a','Would inflate',22),q('a','Duplicate QB',22)]),unresolved],
 postResults:[g(19,[q('b','Playoff sample',21,{catches:9,yards:100})])]};
const older={year:3,results:[g(1,[q('a','Old name',6)]),g(2,[q('a','Old name',8)])]};
const tooSmall={year:2,results:[g(1,[q('x','Low volume',5)]),g(2,[q('x','Low volume',4)])]};
const legacy={year:1,stats:{attempts:200}};
const x=[current,older,tooSmall,legacy],before=JSON.stringify(x);
assert.deepEqual(season(current),{finals:5,logged:2,qb:{id:'a',name:'Current <QB>',games:2,attempts:17,completions:6,passYds:61,td:1,picks:1}});
const html=render(x);
assert(html.includes('Current &lt;QB&gt;'));assert(!html.includes('Current <QB>'));
assert.match(html,/<td>2\/5<\/td><td>6\/17<\/td><td>61<\/td><td>1<\/td><td>1<\/td><td>[0-9.]+<\/td>/);
assert.match(html,/<td>2\/2<\/td><td>0\/14<\/td><td>0<\/td><td>0<\/td><td>0<\/td><td>39.6<\/td>/);
assert.match(html,/<td>No QB meets minimum<\/td><td>2\/2<\/td>(<td>—<\/td>){5}/);
assert.match(html,/<td>No usable finals<\/td>(<td>—<\/td>){6}/);
assert.equal(render([current]),'');
assert.equal(JSON.stringify(x),before);
const mismatched=structuredClone(older);mismatched.results[0].stats.snaps++;assert.equal(season(mismatched).logged,1);assert.equal(season(mismatched).qb,undefined);
console.log('Qualified QB selection, complete logs, sparse zeros, duplicate/partial/playoff exclusions and legacy gaps verified.');
