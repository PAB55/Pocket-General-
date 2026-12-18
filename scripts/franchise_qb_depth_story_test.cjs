'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),s=fs.readFileSync(require.resolve('../index.html'),'utf8');
const extract=(a,b)=>s.slice(s.indexOf('function '+a+'('),s.indexOf('function '+b+'('));
const api=new Function('promotePlayer',extract('promoteFranchiseDepth','franchiseStorylines')+extract('franchiseQBDepthStory','franchiseWireTimeline')+
 'return {promoteFranchiseDepth,franchiseQBDepthStory};')((c,id)=>{
 const i=c.depth.findIndex(x=>c.roster.find(p=>p.id===x)?.pos===c.roster.find(p=>p.id===id)?.pos);
 if(i<0||c.depth.includes(id))return false;c.depth[i]=id;return true;
});
const player=(id,name,pos='QB')=>({id,name,pos});
const make=()=>({kind:'dynasty',year:2,week:4,roster:[player('a','A'),player('b','B'),player('c','C','RB'),player('d','D','RB')],depth:['a','c'],results:[],postResults:[]});
const {promoteFranchiseDepth:promote,franchiseQBDepthStory:story}=api;
const game=(week,startSnap,attempts=16,catches=9)=>({week,points:21,opp:13,opponent:'MIA',playerLog:{startSnap,trackedSnaps:28,lines:[{id:'b',pos:'QB',stats:{attempts,catches,yards:147}}]}});
const c=make();assert.equal(story(c),null);assert.equal(promote(c,'a'),false);assert.equal(promote(c,'d'),true);assert.equal(story(c),null);
assert.equal(promote(c,'b'),true);assert.match(story(c).title,/B moves to QB1/);assert.match(story(c).evidence,/replaced A/);
c.results=[game(1,0),game(4,3),game(5,0,0,0),game(6,0)];
assert.match(story(c).evidence,/9\/16 for 147 yd vs MIA \(Week 6\)/);assert(!story({...c,year:3}));
const data=JSON.stringify(c);assert.deepEqual(story(c),story(c));assert.equal(JSON.stringify(c),data);
const p=make();p.pending=true;assert(promote(p,'b'));p.results=[game(4,0),game(5,0)];assert.match(story(p).evidence,/Week 5\)/);
const m=make();m.gameStats={snaps:7};assert(promote(m,'b'));m.results=[game(4,0)];assert.match(story(m).evidence,/No fully tracked/);
const i=make();assert(promote(i,'b'));i.depth[0]='a';assert.equal(story(i),null);
console.log('Explicit QB change, full first post-decision log, pending/midgame exclusion, injury, year and save isolation passed.');
