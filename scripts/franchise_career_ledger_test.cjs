'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=(p,q)=>s.slice(s.indexOf('function '+p+'('),s.indexOf('function '+q+'('));
const vars=s.match(/const franchiseLogStats=.*?;\n/)[0];
const source=vars+part('safeHistory','historyScore')+part('franchiseReconciledPlayerLines','franchisePlayerHistoryRows')+s.match(/function gameRating\(a\)\{[^\n]+\}/)[0];
const {ledger,render}=new Function('cl',source+';return {ledger:franchiseCareerLedger,render:franchiseCareerLedgerHTML};')((v,a,b)=>Math.min(b,Math.max(a,v)));
const line=(id,pos,stats)=>({id,name:id==='a'?'Shared <QB>':'Shared <QB>',pos,stats});
const g=(week,lines,start=0,snaps=24,tracked=24)=>{
 lines=structuredClone(lines);let q=lines.filter(x=>x.pos==='QB'),r=lines.filter(x=>x.pos!=='QB');
 const sum=(a,k)=>a.reduce((s,x)=>s+(x.stats[k]||0),0);
 // Realistic synthetic complete-game fixtures include both sides of each pass.
 if(!q.length&&r.length){const x=line('fixture-qb','QB',{attempts:sum(r,'targets'),catches:sum(r,'catches'),yards:sum(r,'yards'),td:sum(r,'td')});lines.push(x);q=[x];}
 if(!r.length&&q.length&&sum(q,'attempts')){const x=line('fixture-rx','WR',{targets:sum(q,'attempts'),catches:sum(q,'catches'),yards:sum(q,'yards'),td:sum(q,'td')});lines.push(x);r=[x];}
 const stats={snaps,attempts:sum(q,'attempts'),completions:sum(q,'catches'),passYds:sum(q,'yards'),td:sum(q,'td'),picks:sum(q,'picks'),sacks:sum(q,'sacks'),rushAtt:sum(lines,'rushAttempts'),rushYds:sum(lines,'rushYards'),rushTD:sum(lines,'rushTD'),readCount:sum(r,'targets'),away:sum(q,'attempts')-sum(r,'targets')};
 return {week,points:21,opp:17,stats,playerLog:{startSnap:start,trackedSnaps:tracked,lines}};
};
const c={year:3,results:[g(1,[line('a','QB',{attempts:4,catches:2,yards:20,td:1,rushAttempts:2,rushYards:-4})]),g(2,[line('a','WR',{targets:4,catches:2,yards:10})]),g(3,[line('b','QB',{attempts:12,catches:6,yards:99})])],postResults:[g(19,[line('a','QB',{attempts:3,catches:1,yards:6,rushAttempts:1,rushYards:3})])],prior:[{year:1,stats:{passYds:999}},
 {year:2,results:[g(1,[line('a','QB',{attempts:10,catches:8,yards:80,td:2,picks:1,sacks:1,rushAttempts:3,rushYards:12})]),g(2,[line('a','WR',{targets:6,catches:1,yards:-2})]),g(3,[line('a','WR',{targets:4,catches:4,yards:100})],1),g(4,[line('a','WR',{targets:1,catches:1,yards:100})],0,24,23),g(5,[line('a','WR',{targets:5,catches:1,yards:30}),line('a','WR',{targets:1,catches:1,yards:100})]),g(6,[line('b','QB',{attempts:4,catches:2,yards:222})]),g(7,[line('a','QB',{sacks:2})])],postResults:[g(19,[line('a','WR',{targets:3,catches:2,yards:7})])]}]};
const before=JSON.stringify(c),m=ledger(c,'a');assert.deepEqual(m.categories,['passing','rushing','receiving']);
assert.deepEqual(m.totals.regular.sums.passing,{games:3,attempts:14,catches:10,yards:100,td:3,picks:1,sacks:3});
assert.deepEqual(m.totals.regular.sums.rushing,{games:2,attempts:5,catches:0,yards:8,td:0,picks:0,sacks:0});
assert.deepEqual(m.totals.regular.sums.receiving,{games:2,attempts:10,catches:3,yards:8,td:0,picks:0,sacks:0});
assert.deepEqual(m.totals.playoffs.sums.receiving,{games:1,attempts:3,catches:2,yards:7,td:0,picks:0,sacks:0});
assert.equal(m.totals.regular.finals,10);assert.equal(m.totals.regular.complete,7);assert.equal(m.totals.playoffs.complete,2);
const html=render(c,'a');assert.match(html,/Regular season · passing career ledger/);assert.match(html,/Playoffs · receiving career ledger/);assert.match(html,/Recorded total<\/th><td>7\/10<\/td><td>3<\/td><td>10\/14<\/td><td>100<\/td><td>3<\/td><td>1<\/td><td>3<\/td><td>7\.1/);assert.match(html,/Recorded total<\/th><td>7\/10<\/td><td>2<\/td><td>5<\/td><td>8<\/td><td>0<\/td><td>1\.6/);assert.match(html,/Recorded total<\/th><td>7\/10<\/td><td>2<\/td><td>3\/10<\/td><td>8<\/td><td>0<\/td><td>30\.0%<\/td><td>0\.8/);assert.match(html,/Year 1<\/th><td>—<\/td><td>—/);assert.doesNotMatch(html,/999|1000|222|Infinity|NaN/);
assert.equal(JSON.stringify(c),before);assert.equal(ledger(c,'b').totals.regular.sums.passing.yards,321);assert.match(render(c,'missing'),/No counting lines/);
const dup=ledger({...c,prior:[...c.prior,c.prior[1]]},'a');assert.equal(dup.excludedYears,2);assert.equal(dup.totals.regular.sums.passing.yards,20);
const zero=ledger({year:3,results:[g(1,[line('a','WR',{targets:3})]),g(2,[line('a','QB',{sacks:2})])]},'a');assert.deepEqual(zero.categories,['passing','receiving']);const zeroHtml=render({year:3,results:[g(1,[line('a','WR',{targets:3})]),g(2,[line('a','QB',{sacks:2})])]},'a');assert.match(zeroHtml,/0\/3<\/td><td>0<\/td><td>0<\/td><td>0\.0%/);assert.match(zeroHtml,/0\/0<\/td><td>0<\/td><td>0<\/td><td>0<\/td><td>2<\/td><td>—<\/td><td>—/);
const invalid=mut=>{const a=g(1,[line('a','WR',{targets:4,catches:2,yards:10})]);mut(a);assert.equal(ledger({year:2,results:[a]},'a').totals.regular.complete,0)};
invalid(x=>delete x.stats.snaps);invalid(x=>x.playerLog.lines[0].stats.catches=99);invalid(x=>x.playerLog.lines[0].stats.targets=-1);invalid(x=>x.playerLog.lines[0].stats.attempts=4);invalid(x=>x.playerLog.lines[0].stats.catches=0);invalid(x=>x.playerLog.lines[0].stats.rushYards=4);invalid(x=>x.playerLog.lines[0].stats.targets=99);
invalid(x=>x.playerLog.lines.splice(0,1));invalid(x=>x.playerLog.lines.find(p=>p.pos==='QB').stats.yards++);invalid(x=>x.stats.rushYds++);invalid(x=>delete x.stats.readCount);invalid(x=>x.stats.attempts++);invalid(x=>x.playerLog.lines=[]);
const away=g(1,[line('a','QB',{attempts:3,catches:1,yards:8}),line('b','WR',{targets:2,catches:1,yards:8})]);assert.equal(away.stats.away,1);assert.equal(ledger({year:2,results:[away]},'a').totals.regular.sums.passing.attempts,3);
const cleanZero=g(1,[]);assert.equal(ledger({year:2,results:[cleanZero]},'a').totals.regular.complete,1);
const mixedRush=g(2,[line('a','QB',{rushAttempts:1,rushYards:-2}),line('b','RB',{rushAttempts:3,rushYards:12,rushTD:1})]);assert.equal(ledger({year:2,results:[mixedRush]},'a').totals.regular.sums.rushing.yards,-2);assert.equal(ledger({year:2,results:[mixedRush]},'b').totals.regular.sums.rushing.td,1);
const d=g(1,[line('a','WR',{targets:2,catches:1,yards:2})]);assert.equal(ledger({year:2,results:[d,d]},'a').totals.regular.excluded,1);
console.log('Career ledger: identity, phase separation, role-specific pooled rates, team passing/receiving/rushing reconciliation, strict full/invalid/duplicate exclusions, real zeros and negatives, legacy gaps, no mutation passed.');
