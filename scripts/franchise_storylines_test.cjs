'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const {franchiseStorylines:stories,franchiseStorylinesHTML:render}=new Function(
 slice('function safeHistory(','function historyScore(')+slice('function franchiseStorylines(','function franchiseHubHTML(')+'return {franchiseStorylines,franchiseStorylinesHTML};'
)();
const line=(id,name,attempts,catches,yards)=>({id,name,pos:'QB',stats:{attempts,catches,yards}});
const boxes=[line('a','A <QB>',10,6,112),line('b','B QB',8,5,67)];
const game=(week,points,opp,log)=>({week,points,opp,opponent:'MIA',playerLog:log});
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
assert.equal(JSON.stringify(c),before);
assert.equal(stories({...c,roster:[{pos:'QB',id:'a'}]},division).length,2);
assert.equal(stories({...c,results:[game(1,14,17,partial)]},division).length,1);
assert.match(render({results:[]},division),/Finish a game/);
assert(stories({...c,regularComplete:true,postseason:{finished:true,champion:'BUF'}},division).some(x=>x.title==='Championship secured'));
assert(!stories({...c,regularComplete:true,postseason:{finished:true,champion:'MIA'}},division).some(x=>x.title==='Championship secured'));
console.log('Storylines: streaks, saved playoff outcomes, modeled standings, partial/absent logs and escaping passed.');
