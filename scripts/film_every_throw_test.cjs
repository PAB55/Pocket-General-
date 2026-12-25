'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verifyEveryThrow(source){
 const start=source.indexOf('function filmComparisonFrame('),end=source.indexOf('function renderEveryThrow(',start);
 assert(start>=0&&end>start);
 const {filmComparisonFrame,filmThrowGroups,filmThrowPercent,modeledPickLabel,filmThrowYardage,filmThrowRiskDifference,filmArrivalWindows}=new Function(source.slice(start,end)+';return {filmComparisonFrame,filmThrowGroups,filmThrowPercent,modeledPickLabel,filmThrowYardage,filmThrowRiskDifference,filmArrivalWindows};')();
 const pass=(i,type,release=2.2)=>({i,type,release,prob:.55,risk:.16});
 const rows=[pass(4,'touch'),pass(1,'lob'),pass(4,'bullet'),pass(1,'touch'),pass(4,'lob'),pass(1,'bullet')];
 const e={i:1,type:'touch',release:2.2,rankedChoices:[...rows,pass(4,'lob'),pass(3,'bullet',2.1),pass(2,'spike'),pass(-1,'touch'),null]};
 const freeze=JSON.stringify(e);
 assert.deepEqual(filmThrowGroups(e).map(g=>[g.i,g.throws.map(x=>x.type)]),[[1,['bullet','touch','lob']],[4,['bullet','touch','lob']]]);
 assert.strictEqual(filmThrowGroups(e)[1].throws[1],rows[0]);
 assert.equal(JSON.stringify(e),freeze);
 assert.deepEqual(filmThrowGroups({...e,i:-1}),[]);
 assert.deepEqual(filmThrowGroups({...e,release:null}),[]);
 assert.deepEqual(filmThrowGroups({...e,rankedChoices:undefined}),[]);
 assert.deepEqual(filmThrowGroups({...e,rankedChoices:rows.slice(0,1)}).map(g=>g.throws.length),[1]);
 for(const [v,expected] of [[0,'0%'],[.003,'<1%'],[.153,'15%'],[.998,'>99%'],[1,'100%'],[NaN,'—'],[-.02,'—'],[1.02,'—']])assert.equal(filmThrowPercent(v),expected);
 for(const [v,expected] of [[0,'No pick modeled'],[.003,'Est. pick <1%'],[.153,'Est. pick 15%'],[undefined,'Pick estimate unavailable']])assert.equal(modeledPickLabel(v),expected);
 assert.deepEqual(filmThrowYardage({refined:true,prob:.65,conversionProbability:.65,expectedGain:20}),{first:'65%',explosive:'65%',yards:20});
 assert.deepEqual(filmThrowYardage({refined:true,prob:.98,conversionProbability:0,expectedGain:2}),{first:'0%',explosive:'0%',yards:2});
 assert.deepEqual(filmThrowYardage({prob:.4,expectedGain:25}),{first:'—',explosive:'—',yards:null});
 assert.deepEqual(filmThrowYardage({refined:true,prob:0,conversionProbability:0,expectedGain:0}),{first:'0%',explosive:'0%',yards:null});
 assert.match(filmThrowRiskDifference({risk:.02},{risk:.17}),/15\.0 percentage points less/);
 assert.match(filmThrowRiskDifference({risk:.17},{risk:.02}),/15\.0 percentage points more/);
 assert.match(filmThrowRiskDifference({risk:.17},{risk:.17}),/same modeled/);
 assert.equal(filmThrowRiskDifference({},{}),'');
 assert.match(source,/if\(phase!=='film'\|\|record!==e\)return;/);
 const modeled={throws:[{type:'bullet',filmArrival:{atRelease:0,direct:{seconds:.42,gap:0}}},
  {type:'touch',filmArrival:{atRelease:0,direct:null}},
  {type:'lob',filmArrival:{atRelease:0,direct:{seconds:NaN,gap:5}}},{type:'legacy'}]};
 assert.deepEqual(filmArrivalWindows(modeled),{initial:0,rows:[{type:'bullet',direct:{seconds:.42,gap:0}},
  {type:'touch',direct:null},{type:'lob',direct:null}]});
 assert.deepEqual(filmArrivalWindows(),{initial:null,rows:[]});
 const discard={i:-1,result:'THROW AWAY',end:2.2,throwawayChoices:[...rows,pass(3,'bullet',2.1)],score:25,gain:0};
 const after=JSON.stringify(discard);
 assert.equal(filmComparisonFrame(discard),2.2);
 assert.deepEqual(filmThrowGroups(discard).map(g=>g.throws.length),[3,3]);
 assert.equal(JSON.stringify(discard),after);
 assert.equal(discard?.release,undefined);
 const loft={...discard,discardFlight:true,release:2.2,end:3.95,throwawayChoices:[...rows,pass(3,'bullet',3.95)]};
 assert.equal(filmComparisonFrame(loft),2.2);assert.deepEqual(filmThrowGroups(loft).map(g=>g.throws.length),[3,3]);
 for(const result of ['SACK','SCRAMBLE','HANDOFF'])assert.deepEqual(filmThrowGroups({...discard,result}),[]);
 assert.match(source,/filmAlt=a;t=at;/);
 return {renderedForecasts:6,includesAllPassTypes:true,staleReleaseExcluded:true,unavailableExcluded:true,noMutation:true};
}
module.exports=verifyEveryThrow;
if(require.main===module)console.log(verifyEveryThrow(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
