'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const {archive,render}=new Function(part('safeHistory','historyScore')+part('franchiseArchivedDraftHTML','franchiseHistoryHTML')+
 part('franchiseDraftArchive','archiveFranchiseYear')+'return {archive:franchiseDraftArchive,render:franchiseArchivedDraftHTML};')();
const old={team:'BUF',roster:[{id:'a',name:'Roster name',pos:'QB'},{id:'legacy',name:'Saved player',pos:'RB'}],draft:{
 complete:true,picks:['a','a','legacy','missing',''],leaguePicks:[{id:'a',team:'BUF',round:2,slot:12,name:'Draft <Rookie>',pos:'QB'},
 {id:'other',team:'MIA',round:1,slot:1,name:'Other team',pos:'WR'},{id:'legacy',team:'MIA',round:2,slot:11,name:'Wrong team',pos:'WR'}]}};
const before=JSON.stringify(old),p=archive(old);
assert.deepEqual(p.picks,[{id:'a',name:'Draft <Rookie>',pos:'QB',round:2,slot:12},{id:'legacy',name:'Saved player',pos:'RB'},{id:'missing',name:null,pos:null}]);
assert.match(render({draftClass:p}),/Draft &lt;Rookie&gt; · QB/);assert.match(render({draftClass:p}),/Round 2 · Pick 12/);
assert.match(render({draftClass:p}),/Saved player/);assert.match(render({draftClass:p}),/Name unavailable/);assert.doesNotMatch(render({draftClass:p}),/Other team|Wrong team/);
assert.equal(render({}), '');assert.equal(archive({...old,draft:{...old.draft,complete:false}}),null);
assert.match(render({draftClass:archive({...old,draft:{complete:true,picks:[]}})}),/No selections were recorded/);
assert.equal(JSON.stringify(old),before);
old.roster[1].name='Changed';assert.equal(p.picks[1].name,'Saved player');
console.log('Draft class snapshots selected IDs and valid saved receipts only; existing records are unchanged.');
