'use strict';
const {completePlayerGame,validatorSource}=require('./franchise_reconciled_fixture.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const part=(from,to)=>s.slice(s.indexOf('function '+from+'('),s.indexOf('function '+to+'('));
const {form,render}=new Function('cl',validatorSource(s)+part('safeHistory','historyScore')+part('franchiseRecapGameLabel','franchiseResultLabel')+part('franchiseWeeklyQBForm','franchiseWeeklyRecapsHTML')+
 s.split('\n').find(l=>l.startsWith('function gameRating('))+
 'return {form:franchiseWeeklyQBForm,render:franchiseWeeklyQBFormHTML};')((x,a,b)=>Math.max(a,Math.min(b,x)));
const low={id:'a',name:'Player <QB>',pos:'QB',stats:{attempts:14,catches:8,yards:78,picks:2}};
const high={...low,stats:{attempts:14,catches:11,yards:120,td:1}};
const g=(week,lines,startSnap=0)=>completePlayerGame({week,opponent:week===4?'NYJ':'MIA',points:21,opp:17,playerLog:{lines,startSnap,trackedSnaps:28}});
const first=g(2,[low]),second=g(4,[high]),third=g(5,[low]),c={results:[third,first,second],postResults:[g(19,[high])]},before=JSON.stringify(c);
const stories=form(c);
assert.equal(stories.size,2);assert.equal(stories.get(second).priorGame,first);assert(stories.get(second).delta>20);assert(stories.get(third).delta<-20);
assert.match(render(stories.get(second)),/Player &lt;QB&gt;’s passer rating rose/);
assert.match(render(stories.get(second)),/8\/14, 78 yd, 0 TD, 2 INT/);
assert.match(render(stories.get(second)),/11\/14, 120 yd, 1 TD, 0 INT/);
assert.match(render(stories.get(third)),/passer rating fell/);
assert.equal(JSON.stringify(c),before);
const noPair=(...results)=>assert.equal(form({results}).size,0);
noPair(first,g(3,[{...high,id:'other'}]));noPair(first,g(3,[high],1),second);
noPair(first,g(3,[high,{...high}]),second);noPair(first,g(3,[high]),g(3,[high]),second);
noPair(first,g(3,[{...high,stats:{...high.stats,attempts:9,catches:8}}]));
noPair(first,g(3,[{...high,stats:{...high.stats,picks:null}}]));
noPair(first,g(3,[low]));
const tampered=g(3,[high]);tampered.stats.passYds++;noPair(first,tampered,second);
const incomplete=g(3,[high]);incomplete.stats.snaps++;noPair(first,incomplete,second);
const legacy=g(3,[high]);delete legacy.stats;noPair(first,legacy,second);
console.log('QB weekly form: same player, substantial change, valid complete logs only, no gap bridging or save writes.');
