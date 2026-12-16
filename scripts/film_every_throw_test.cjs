'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verifyEveryThrow(source){
 const start=source.indexOf('function filmThrowGroups('),end=source.indexOf('function renderEveryThrow(',start);
 assert(start>=0&&end>start);
 const {filmThrowGroups,filmThrowPercent,filmThrowRiskDifference}=new Function(source.slice(start,end)+';return {filmThrowGroups,filmThrowPercent,filmThrowRiskDifference};')();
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
 assert.match(filmThrowRiskDifference({risk:.02},{risk:.17}),/15\.0 percentage points less/);
 assert.match(filmThrowRiskDifference({risk:.17},{risk:.02}),/15\.0 percentage points more/);
 assert.match(filmThrowRiskDifference({risk:.17},{risk:.17}),/same modeled/);
 assert.equal(filmThrowRiskDifference({},{}),'');
 assert.match(source,/if\(phase!=='film'\|\|record!==e\)return;/);
 assert.match(source,/filmAlt=a;t=e\.release;/);
 return {renderedForecasts:6,includesAllPassTypes:true,staleReleaseExcluded:true,unavailableExcluded:true,noMutation:true};
}
module.exports=verifyEveryThrow;
if(require.main===module)console.log(verifyEveryThrow(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
