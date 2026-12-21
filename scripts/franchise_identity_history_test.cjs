'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=(p,q)=>s.slice(s.indexOf('function '+p+'('),s.indexOf('function '+q+'('));
const vars=s.match(/const franchiseLogStats=.*?;\n/)[0];
const {model,rows,render}=new Function(vars+part('safeHistory','historyScore')+part('franchiseGamePlayerSummary','franchisePlayerLogHTML')+part('franchiseArchivedPlayerLines','franchiseArchivedPlayersHTML')+
 part('franchisePlayerSeasonHistory','franchiseHistoryHTML')+'return {model:franchisePlayerSeasonHistory,rows:franchisePlayerHistoryRows,render:franchisePlayerHistoryHTML};')();
const l=(id,name,yards)=>({id,name,pos:'QB',stats:{attempts:4,...(yards?{catches:2,yards}:{})}});
const g=(week,lines,startSnap=0)=>({week,points:21,opp:17,playerLog:{trackedSnaps:18,lines,startSnap}});
const a={year:4,roster:[{id:'kept',pos:'QB',name:'Shared QB <safe>'}],results:[],prior:[{year:1,stats:{passYds:500}},
 {year:2,results:[g(1,[l('kept','Earlier name',51),l('absent','Shared QB <safe>',80)])],
  postResults:[g(19,[l('kept','Earlier name',69)],5),g(20,[l('partial','Partial only',91)],4)]},
 {year:3,results:[g(1,[l('kept','Changed name',0)]),g(2,[l('kept','Changed name',999),l('kept','Duplicate',999)])],postResults:[g(21,[l('absent','Shared QB <safe>',111)])]}]};
const before=JSON.stringify(a);
const m=model(a);assert.equal(m.players.length,3);
assert.match(render(a),/Shared QB &lt;safe&gt; · QB · absent/);
assert.match(render(a),/Shared QB &lt;safe&gt; · QB · kept/);
const kept=rows(m,'kept');
assert.match(kept,/0\/4, 0 pass yd/);assert.match(kept,/2\/4, 51 pass yd/);
assert.match(kept,/Only a partial player line was saved/);assert.match(kept,/On current roster/);
assert.doesNotMatch(kept,/69 pass yd|80 pass yd|111 pass yd|999 pass yd/);
const absent=rows(m,'absent');
assert.match(absent,/Not on current roster; status outside this save is unknown/);assert.match(absent,/80 pass yd/);assert.match(absent,/111 pass yd/);
assert.doesNotMatch(absent,/51 pass yd|69 pass yd/);
assert.match(rows(m,'partial'),/Only a partial player line was saved/);
assert.doesNotMatch(rows(m,'partial'),/91 pass yd/);assert.equal(JSON.stringify(a),before);
console.log('Player ID survives name changes; same-name players, true zeros, partial and legacy gaps stay separate.');
