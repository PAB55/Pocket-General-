'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const model=s.slice(s.indexOf('function franchiseFinalRecords('),s.indexOf('function franchiseTeamGridHTML('));
const rating=s.match(/^function gameRating\(a\).*$/m)[0];
const unique=s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('// Strict career ledger.'));
const load=new Function('cl',unique+rating+'\n'+model+'\nreturn franchiseTeamBookModel;');
const f=load((x,a,b)=>Math.min(b,Math.max(a,x)));
const c={results:[{week:1,opponent:'MIA',points:17,opp:20,stats:{passYds:100,rushYds:30,attempts:8,completions:5,td:1,picks:1,snaps:10,epaSchema:'v4',epaCount:6,epaSum:0}},{week:2,opponent:'NE',points:27,opp:20,stats:{rushYds:40}},{week:0,points:0,opp:0,stats:{}},{week:3,points:0,opp:null,stats:{}}],postResults:[{week:19,points:23,opp:20,stats:{attempts:5,completions:3,passYds:59,td:1,picks:0,snaps:8,epaSchema:'v4',epaCount:6,epaSum:1.6}}]};
const before=JSON.stringify(c);
for(const asc of [true,false]){
 const a=f(c,'regular','passYds',asc);
 assert.equal(a.rows.length,2);assert.equal(a.rows[0].week,1);
 assert.equal(a.rushing,35);assert.equal(a.passing,null);assert.equal(a.rating,null);
 assert.equal(a.epa,0);assert.equal(a.epaCount,1);assert.equal(a.record,'1–1–0');
}
const b=f(c,'post','week',false);
assert.equal(b.rows.length,1);assert.equal(b.passing,59);assert.equal(b.points,23);assert.equal(b.rushing,null);
assert.equal(b.epa,1.6);assert.notEqual(b.rating,null);
assert.equal(JSON.stringify(c),before);
console.log('Team Stats: missing data, split totals, zero EPA, sort order and read-only saved fixtures passed.');
