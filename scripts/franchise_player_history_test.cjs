'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync(__dirname+'/../index.html','utf8');
const extract=(start,end)=>s.slice(s.indexOf(start),s.indexOf(end,s.indexOf(start)));
const f=new Function(s.match(/const franchiseLogStats=.*?;\n/)[0]+
 extract('function safeHistory(','function historyScore(')+
 extract('function franchiseGamePlayerSummary(','function franchisePlayerLogHTML(')+
 extract('function franchiseArchivedPlayerLines(','function franchiseHistoryHTML(')+
 'return [franchiseArchivedPlayerLines,franchiseArchivedPlayersHTML];');
const [aggregate,html]=f();
const qb=(id,name,o)=>({id,name,pos:'QB',stats:o});
const games=[
 {playerLog:{trackedSnaps:24,startSnap:0,lines:[qb('q1','Old alias',{attempts:6,catches:4,yards:99}),qb('q1','Bad duplicate',{yards:999})]}},
 {playerLog:{trackedSnaps:3,startSnap:11,lines:[qb('q1','Same <Name>',{attempts:2,catches:1,yards:-6}),qb('q2','Same <Name>',{attempts:2,catches:1,yards:16})]}},
 {},
 {playerLog:{trackedSnaps:1,startSnap:0,lines:[]}}
];
const before=JSON.stringify(games),v=aggregate(games);
assert.equal(JSON.stringify(games),before);
assert.equal(v.logged,3);assert.equal(v.partial,1);assert.equal(v.lines.length,2);
assert.deepEqual(v.lines[0].stats,{attempts:8,catches:5,yards:93});
assert.equal(v.lines[0].games,2);assert.equal(v.lines[1].stats.yards,16);
assert(html(games).includes('Same &lt;Name&gt;')&&!html(games).includes('Bad duplicate'));
assert(html(games).includes('3 of 4 finals')&&html(games).includes('1 of 3 logs are partial'));
assert(html([{}]).includes('No player logs'));
console.log('Player history coverage, duplicate control, negatives, safe name display and read-only snapshots passed.');
