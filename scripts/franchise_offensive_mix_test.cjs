'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const s=fs.readFileSync(require.resolve('../index.html'),'utf8'),slice=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const tile=s.match(/function franchiseTileHTML\(items\)\{[^\n]*\}/)[0],label=s.match(/function franchiseRecapGameLabel\(g,post\)\{[^\n]*\}/)[0];
const {franchiseOffensiveMix:mix,franchiseOffensiveMixNotes:notes,franchiseOffensiveMixBookHTML:book,franchiseOffensiveMixRecapHTML:recap}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+
 slice('function safeHistory(','function historyScore(')+tile+label+slice('function franchiseOffensiveMix(','function franchiseWeeklyRecapsHTML(')+'return {franchiseOffensiveMix,franchiseOffensiveMixNotes,franchiseOffensiveMixBookHTML,franchiseOffensiveMixRecapHTML};'
)();
const game=(week,attempts,sacks,handoffs,qbRuns,scrambles,kicks=0)=>{
 const n=attempts+sacks+handoffs+qbRuns+scrambles;
 return {week,opponent:'NYJ <script>',points:14,opp:7,stats:{snaps:n+kicks,advancedSnaps:n+kicks,classifiedSnaps:n+kicks,scrimmageSnaps:n,kicks,attempts,sacks,rushAtt:handoffs+qbRuns+scrambles,handoffAtt:handoffs,designedQBAtt:qbRuns,scrambleAtt:scrambles}};
};
const a=game(1,14,2,3,1,0,2),b=game(2,8,0,10,1,1),post=game(19,14,0,0,0,1),legacy={week:3,points:7,opp:0,stats:{attempts:12}};
const c={results:[b,a,legacy],postResults:[post]},before=JSON.stringify(c);
assert.deepEqual(mix(a),{n:20,attempts:14,sacks:2,scrambles:0,handoffs:3,qbRuns:1,designed:4,share:20});
assert.equal(mix(b).share,55);assert.equal(mix(post).share,0);
assert.equal(notes(c).get(b).delta,35);
assert.match(recap(b,notes(c).get(b)),/rose 35.0 percentage points/);
assert.match(book(c),/Regular season · 2 of 3 finals reconciled/);
assert.match(book(c),/Playoffs · 1 of 1 finals reconciled/);
assert.match(book(c),/NYJ &lt;script&gt;/);assert.match(book(c),/Not recorded or incomplete/);
assert.doesNotMatch(book(c),/<script>/);assert.equal(recap(legacy),'');
for(const k of ['handoffAtt','advancedSnaps','classifiedSnaps','kicks','rushAtt']){const g=structuredClone(a);delete g.stats[k];assert.equal(mix(g),null,k);}
for(const k of ['scrimmageSnaps','attempts','rushAtt','scrambleAtt','snaps']){const g=structuredClone(a);g.stats[k]++;assert.equal(mix(g),null,k);}
assert.equal(notes({results:[a,{...legacy,week:2},{...b,week:3}]}).size,0);
assert.equal(notes({results:[a,b,structuredClone(b)]}).size,0);
assert.equal(notes({results:[game(1,3,0,1,0,0),b]}).size,0);
assert.equal(mix(game(1,0,0,0,0,0,2)),null);
assert.equal(JSON.stringify(c),before);
const wrongReg={...game(19,1,0,10,1,0),opponent:'WRONG REG'},wrongPost={...game(2,1,0,10,1,0),opponent:'WRONG POST'},bad={...game(5,1,0,1,0,0),points:999,opponent:'IMPOSSIBLE SCORE'};
assert.equal(mix(bad),null);
const mixed=book({results:[a,bad,wrongReg],postResults:[post,wrongPost]});
assert.doesNotMatch(mixed,/WRONG REG|WRONG POST/);
assert.match(mixed,/Regular season · 1 of 2 finals reconciled/);
assert.match(mixed,/Playoffs · 1 of 1 finals reconciled/);
console.log('Offensive mix: exact counts, excluded kicks, separate scrambles, zero, missing/invalid/duplicate data, phase splits and read-only saved fixtures passed.');
