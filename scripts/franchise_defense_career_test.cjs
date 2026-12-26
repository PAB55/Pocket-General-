'use strict';
const fs=require('fs'),assert=require('assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const {model,render,player,leaders}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+part('safeHistory','historyScore')+part('franchiseDefenseRecorded','franchiseWeeklyRecapsHTML')+part('blankFranchiseDefenseBox','campaignAfterSnap')+part('franchiseDefenseCareerModel','franchiseArchivedDraftHTML')+'return {model:franchiseDefenseCareerModel,render:franchiseDefenseCareerHTML,player:franchiseDefenseCareerPlayerHTML,leaders:franchiseDefenseCareerLeadersHTML};')();
const A={id:'a',name:'A <CB>',pos:'CB'},B={id:'b',name:'A <CB>',pos:'S'},X={id:'x',name:'Retired <EDGE>',pos:'EDGE'};
const i=(p,direct,deflected)=>({...p,direct,deflected}),t=(p,run,receive)=>({...p,run,receive});
const game=(week,intTotal,ints,tackles,opts={})=>{
 const box={snaps:8,passAttempts:6,completions:2,passYards:20,passTD:0,interceptions:intTotal,rushAttempts:2,rushYards:6,rushTD:0,sacks:0,sackYards:0,thirdAttempts:2,thirdConversions:1};
 const g={week,points:24,opp:17,opponent:'MIA',opponentSnaps:12,opponentDefense:{schema:1,opponentSnaps:12,box}};
 if(ints)g.opponentDefense.interceptions={schema:1,unattributed:intTotal-ints.reduce((n,p)=>n+p.direct+p.deflected,0),players:ints};
 if(tackles)g.opponentDefense.tackleContacts={schema:1,checked:5,events:3,unattributed:1,involvements:tackles.reduce((n,p)=>n+p.run+p.receive,0),players:tackles};
 return {...g,...opts};
};
const good=game(1,2,[i(A,1,0),i(B,0,1)],[t(A,1,1),t(B,0,1)]);
const older=game(2,2,[i(A,2,0)],[t(A,1,0),t(X,1,1)]);
const playoff=game(19,1,[i(A,0,1)],[t(A,0,1),t(B,1,0)]);
const unknown=game(3,1,null,null),bad=game(4,2,[i(A,1,0),i(A,1,0)],[t(B,0,2)]); // invalid INT identity only
const clash=game(5,1,[i(X,1,0)],[t({...X,name:'wrong identity'},1,1)]);
const broken=game(6,1,[i(B,1,0)],[t(B,1,1)]);broken.opponentDefense.tackleContacts.checked=99;
const unverified=game(7,1,[i(B,1,0)],[t(B,1,1)]);unverified.opponentDefense.box.snaps++;
const c={year:3,roster:[],results:[good,unknown,bad,clash,broken,unverified,game(8,1,[i(A,1,0)],[t(A,1,1)]),game(8,1,[i(A,1,0)],[t(A,1,1)]),game(9,1,[i(A,1,0)],[t(A,1,1)],{points:999}),game(19,1,[i(A,1,0)],[t(A,1,1)])],
 postResults:[playoff,game(2,1,[i(A,1,0)],[t(A,1,1)])],prior:[{year:2,results:[older],postResults:[game(20,1,[i(B,0,1)],[t(B,1,1)])]},{year:1,results:[older]},{year:1,results:[older]}]};
const before=JSON.stringify(c),m=model(c),r=m.totals.regular,p=m.totals.playoffs;
assert.deepEqual(m.rows.map(y=>y.year),[3,2]);assert.equal(m.excludedYears,2);
assert.deepEqual([r.saved,r.finals,r.physicalGames,r.physicalSnaps],[11,7,6,48]);
assert.deepEqual([r.interceptions,r.intNamed,r.intUnknown],[9,5,4]);
assert.deepEqual([r.tackleChecked,r.tackleEvents,r.tackleUnknownEvents,r.tackleInvolvements,r.tackleNamed,r.tackleAmbiguous],[20,12,4,10,8,2]);
const a=r.players.find(x=>x.id==='a'),b=r.players.find(x=>x.id==='b'),x=r.players.find(x=>x.id==='x');
assert.deepEqual([a.games,a.intGames,a.contactGames,a.direct,a.deflected,a.run,a.receive],[2,2,2,3,0,2,1]);
assert.deepEqual([b.games,b.intGames,b.contactGames,b.direct,b.deflected,b.run,b.receive],[3,2,2,1,1,0,3]);
assert.deepEqual([x.games,x.intGames,x.contactGames,x.direct,x.deflected,x.run,x.receive],[1,0,1,0,0,1,1]);
assert.deepEqual([p.saved,p.finals,p.physicalGames,p.interceptions,p.intNamed,p.tackleChecked],[3,2,2,2,2,10]);
assert.match(render(c,m),/A &lt;CB&gt; · CB · a/);assert.match(render(c,m),/A &lt;CB&gt; · S · b/);
assert.match(render(c,m),/2 duplicate archived season rows excluded/);assert.match(render(c,m),/5 \/ 9 interceptions attributed/);assert.match(render(c,m),/2 ambiguous identity credits withheld/);
assert.match(player(m,'x'),/<tfoot><tr><th scope="row">Recorded total<\/th><td>6\/7<\/td><td>1<\/td><td>—<\/td><td>—<\/td><td>—<\/td><td>—<\/td><td>2<\/td><td>1<\/td><td>1<\/td>/);
assert.match(player(m,'a'),/Year 3 · Current/);assert.match(player(m,'a'),/Year 2 · Archived/);assert.doesNotMatch(player(m,'a'),/Year 1/);
assert.match(player(m,'missing'),/No recorded defensive player/);
const order=x=>[...x.matchAll(/data-defense-career-player="([^"]+)"/g)].map(v=>v[1]);
assert.deepEqual(order(leaders(m,'regular','int')),['a','b','x']);
assert.deepEqual(order(leaders(m,'regular','contacts')),['a','b','x']);
assert.deepEqual(order(leaders(m,'playoffs','contacts')),['b','a']);

assert.match(render({year:1,results:[]}),/No named defensive credits saved/);
assert.equal(JSON.stringify(c),before);
console.log('Career defense: pooled actual named credits, missing/ambiguous attribution, current/archived split, duplicate years/weeks, stat-only exclusion, partial physical coverage and identity escaping passed.');
