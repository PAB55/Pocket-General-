'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8'),part=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const {drive,record,finish,read,book}=new Function(s.slice(s.indexOf('function franchiseUniqueFinal('),s.indexOf('function franchiseScoreFinals('))+'\n'+part('blankFranchiseDefenseBox','campaignAfterSnap')+part('franchiseDefenseRecorded','franchiseWeeklyRecapsHTML')+part('safeHistory','historyScore')+"const franchiseTileHTML=a=>a.map(x=>x.join(':')).join('|');return {drive:franchiseDefenseDriveBox,record:recordFranchiseOpponentDefense,finish:franchiseDefenseFinal,read:franchiseDefenseRecorded,book:franchiseDefenseBookHTML};")();
const play=(result,gain,spot=25,down=1,need=10)=>({result,gain,spot,down,need});
const plays=[play('COMPLETE',15,25,3,10),play('INCOMPLETE',0,40,3,5),play('THROW AWAY',0),play('SACK',-7),play('HANDOFF',-2),play('SCRAMBLE',8),play('QB RUN',4,96,3,4),play('COMPLETE',1,99,1,1),play('INTERCEPTION',0)];
assert.deepEqual(drive(plays,plays.length),{snaps:9,passAttempts:5,completions:2,passYards:16,passTD:1,interceptions:1,rushAttempts:3,rushYards:10,rushTD:1,sacks:1,sackYards:-7,thirdAttempts:3,thirdConversions:2});
assert.equal(drive(plays,8),null);assert.equal(drive([play('INTERCEPTION',5)],1),null);assert.equal(drive([play('PUNT',10)],1),null);assert.equal(drive([play('COMPLETE',4,99,3,4)],1),null);
const c={year:1,week:1,opponentSnaps:9};record(c,{opponentSource:'physics',opponentSnaps:9,opponentPlayLog:plays},0);const saved=JSON.stringify(c);
record(c,{opponentSource:'physics',opponentSnaps:9,opponentPlayLog:plays},0);assert.equal(JSON.stringify(c),saved);
c.opponentSnaps=14;record(c,{opponentSource:'statistical',opponentSnaps:5,opponentPlayLog:[]},1);
const recovered=JSON.parse(JSON.stringify(c));recovered.opponentSnaps=16;record(recovered,{opponentSource:'physics',opponentSnaps:2,opponentPlayLog:[play('COMPLETE',3),play('SACK',-4)]},2);
const g={week:1,points:17,opp:14,opponent:'HOU <x>',opponentSnaps:16,opponentDefense:finish(recovered)};
assert.equal(read(g).snaps,11);assert.equal(read(g).passYards,19);assert.equal(read(g).sackYards,-11);
const old={week:2,points:10,opp:9,opponent:'NYJ',opponentSnaps:45},unknown={week:3,points:9,opp:3,opponent:'MIA'};
const mixed={results:[g,old,unknown],postResults:[{...g,week:19}]},before=JSON.stringify(mixed),html=book(mixed);assert.match(html,/11 recorded physical snaps \/ 61 total opponent snaps in 2 finals/);assert.match(html,/HOU &lt;x&gt;/);assert.match(html,/11 \/ 16/);assert.match(html,/— \/ 45/);assert.match(html,/Playoffs · 1 of 1/);assert.equal(JSON.stringify(mixed),before);
assert.match(book({results:[g,g]}),/0 recorded physical snaps \/ 0 total/);
const tampered=structuredClone(g);tampered.opponentDefense.box.snaps++;assert.equal(read(tampered),null);
const partial={year:1,week:1,opponentSnaps:25};record(partial,{opponentSource:'physics',opponentSnaps:1,opponentPlayLog:[play('COMPLETE',12)]},8);assert.equal(finish(partial).box.snaps,1);
partial.week=2;partial.opponentSnaps=2;record(partial,{opponentSource:'statistical',opponentSnaps:2},0);assert.equal(finish(partial).box.snaps,0);
partial.opponentSnaps=3;record(partial,{opponentSource:'physics',opponentSnaps:1,opponentPlayLog:[]},1);assert.equal(finish(partial),null);
console.log('Defensive receipt ledger: classification, partial + legacy, statistical exclusion, duplicate guard, postseason, save roundtrip, corrupt evidence PASS');

// Validate real current worker receipts from the six production roster inputs at eight seeds each.
const W=require('../engine/simulation-worker'),fixtures=require('../data/diagnostics/opponent-native-v1.json');
let drives=0,snaps=0;for(const c of fixtures.cases)for(let i=0;i<8;i++){const input={...c.input,seed:(c.input.seed+i)>>>0},r=W.simulateOpponentDrive(input),b=drive(r.playLog,r.snaps);assert(b);assert.equal(b.snaps,r.snaps);assert.equal(b.passYards,r.playLog.filter(p=>p.result==='COMPLETE').reduce((a,p)=>a+p.gain,0));assert.equal(b.rushYards,r.playLog.filter(p=>['HANDOFF','SCRAMBLE','QB RUN'].includes(p.result)).reduce((a,p)=>a+p.gain,0));drives++;snaps+=b.snaps;}
console.log({drives,snaps});
