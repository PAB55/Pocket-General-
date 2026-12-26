'use strict';
// Controlled ledger fixtures, not default CPU sack-rate evidence.
const fs=require('fs'),assert=require('assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const {verify,validate,record,finish,model,render,leaders,player,book}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+part('verifyOpponentSacks','verifyOpponentTackles')+part('safeHistory','historyScore')+part('franchiseDefenseRecorded','franchiseWeeklyRecapsHTML')+part('blankFranchiseDefenseBox','campaignAfterSnap')+part('franchiseDefenseCareerModel','franchiseArchivedDraftHTML')+"const franchiseTileHTML=a=>a.map(x=>x.join(':')).join('|');return {verify:verifyOpponentSacks,validate:validFranchiseSacks,record:recordFranchiseOpponentDefense,finish:franchiseDefenseFinal,model:franchiseDefenseCareerModel,render:franchiseDefenseCareerHTML,leaders:franchiseDefenseCareerLeadersHTML,player:franchiseDefenseCareerPlayerHTML,book:franchiseDefenseBookHTML};")();
const A={id:'a',name:'Edge <A>',pos:'EDGE'},B={id:'b',name:'DT B',pos:'DT'},X={id:'x',name:'Inactive',pos:'LB'};
const scheme='Cover 3',traits={cv:Array.from({length:7},(_,i)=>({id:'cv'+i,position:'CB'})),ru:[A,B,X,{id:'ru3',pos:'EDGE'}].map(p=>({id:p.id,position:p.pos}))};
const input={recordSackCredit:true,defensiveTraits:{[scheme]:traits}};
const p=(actor=A)=>({result:'SACK',gain:-6,spot:25,down:1,need:10,scheme,end:2.5,sackCredit:{index:7+[A,B,X].indexOf(actor),id:actor.id,method:'actual-pocket-contact',at:2.5}});
const valid=verify({playLog:[p()]},input).playLog[0];assert.deepEqual(valid.verifiedSack,{id:A.id,pos:A.pos});
for(const bad of [{...p(),sackCredit:null},{...p(),sackCredit:{...p().sackCredit,index:0}},{...p(),sackCredit:{...p().sackCredit,id:'b'}},{...p(),sackCredit:{...p().sackCredit,at:2.4}},{...p(),sackCredit:{...p().sackCredit,method:'nearest'}}])assert.equal(verify({playLog:[bad]},input).playLog[0].verifiedSack,null);
assert.equal(verify({playLog:[p()]},{...input,defensiveTraits:{[scheme]:{cv:{},ru:[]}}}).playLog[0].verifiedSack,null);
assert.equal(verify({playLog:[p()]},{...input,defensiveTraits:{[scheme]:{...traits,ru:[traits.ru[0],traits.ru[0],...traits.ru.slice(2)]}}}).playLog[0].verifiedSack,null);
const c={year:3,week:1,roster:[A,B,X],depth:['a','b'],opponentSnaps:4};
let plays=verify({playLog:[p(),p(),p(B),p(X)]},input).playLog;
record(c,{opponentSource:'physics',opponentSnaps:4,opponentPlayLog:plays},0);
const r=finish(c);assert.equal(r.box.sacks,4);assert.deepEqual(r.sackCredits,{schema:1,unattributed:1,players:[{...A,sacks:2},{...B,sacks:1}]});
const saved=JSON.stringify(c);record(c,{opponentSource:'physics',opponentSnaps:4,opponentPlayLog:plays},0);assert.equal(JSON.stringify(c),saved);
c.opponentSnaps=6;record(c,{opponentSource:'statistical',opponentSnaps:2},1);assert.deepEqual(finish(c).sackCredits,r.sackCredits);
const legacy=structuredClone(c);delete legacy.opponentDefenseBox.sackCredits;legacy.opponentSnaps=7;record(legacy,{opponentSource:'physics',opponentSnaps:1,opponentPlayLog:[valid]},2);assert.equal(finish(legacy).sackCredits.unattributed,4);assert.equal(finish(legacy).sackCredits.players[0].sacks,1);
const game=(week,d)=>({week,points:24,opp:17,opponent:'BUF',opponentSnaps:d.opponentSnaps,opponentDefense:d});
const unknown=structuredClone(r);delete unknown.sackCredits;
const bad=structuredClone(r);bad.sackCredits.players.push(bad.sackCredits.players[0]);assert(!validate(bad.sackCredits,4));
const data={year:3,results:[game(1,r),game(2,unknown),game(3,bad),game(4,r),game(4,r)],postResults:[game(19,r)],prior:[{year:2,results:[game(1,r)]},{year:1,results:[game(1,r)]},{year:1,results:[game(1,r)]}]};
const before=JSON.stringify(data),m=model(data),regular=m.totals.regular,playoffs=m.totals.playoffs;
assert.deepEqual([regular.sacks,regular.sackNamed,regular.sackUnknown],[16,6,10]);assert.deepEqual([playoffs.sacks,playoffs.sackNamed,playoffs.sackUnknown],[4,3,1]);
assert.equal(regular.players.find(p=>p.id==='a').sacks,4);assert.equal(regular.players.find(p=>p.id==='b').sacks,2);
assert.match(render(data,m),/6 \/ 16 sacks attributed, 10 unattributed/);assert.match(book(data),/3 \/ 12 physical sacks attributed/);
assert.match(player(m,'a'),/Year 2 · Archived/);assert.match(leaders(m,'regular','sacks'),/data-defense-career-player="a"[\s\S]*data-defense-career-player="b"/);
assert.equal(JSON.stringify(data),before);
console.log('Sack credit: unique terminal rusher, malformed receipts, inactive players, no duplicate/statistical/legacy backfill, career split + archived totals, sortable UI, read-only PASS');
// Actual initialized roster inputs with an intentionally poor diagnostic hold.
const W=require('../engine/simulation-worker'),fixture=require('../data/diagnostics/sack-contact-v1.json');
for(const f of fixture.cases){
 const job={kind:'agent-snap',policy:'hold',diagnostics:true},old=W.calculateSimulation(f.input,job),observed=W.calculateSimulation({...f.input,recordSackCredit:true},job);
 assert.equal(observed.result,'SACK');assert.equal(observed.end,f.witness.at);
 assert.deepEqual(observed.sackCredit,f.witness.expected);delete observed.sackCredit;assert.deepEqual(observed,old);
 for(const policy of ['quick','balanced','vertical']){const job={kind:'agent-snap',policy},a=W.calculateSimulation(f.input,job),b=W.calculateSimulation({...f.input,recordSackCredit:true},job);if(b.result!=='SACK')assert.equal(b.sackCredit,null);delete b.sackCredit;assert.deepEqual(a,b);}
}
console.log('Two actual roster diagnostic holds: unique credit + ambiguous withheld; normal policy receipts preserve outcomes.');
