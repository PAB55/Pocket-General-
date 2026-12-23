'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function extract(name){const lines=source.split('\n'),i=lines.findIndex(x=>x.startsWith('function '+name+'(')),j=lines[i]?.endsWith('}')?i:lines.findIndex((x,k)=>k>i&&x.startsWith('}'));if(i<0||j<0)throw Error('Missing '+name);return lines.slice(i,j+1).join('\n');}
const archive=Object.freeze({id:'historical-1',season:2026,down:3,need:10,spot:50,defense:'BUF',coverage:'Cover 1',coverageRaw:'COVER 1',rush:5,route:'GO',targetName:'Original',targetRole:'WR'});
const state={down:3,need:10,spot:50};
const exercise=new Function('archive','state','campaign','hasTeamChart','sourceAvailable','learnedCall',`
 const mode=campaign?'season':'practice';
 let scenarioCache=new Map(),pendingHistoricalKey=null,lastScenario=null,camp={roster:[],defenseLearning:{rows:[]}},adaptiveCalls=0,chartCalls=0;
 const hash32=()=>1,rng=()=>()=>.5,$=()=>({value:2026}),activeScripts=()=>sourceAvailable?[archive]:[],usedScripts=new Set(),isCampaign=()=>campaign,choice=(r,a)=>a[0],opponent=()=> 'BUF',availableChartRows=()=>[],teamTendencies=()=>hasTeamChart?{weights:[['Cover 2',1]],tendency:{team:'BUF'}}:null,hybridCampaignWeights=w=>w,trainedCoverageWeights=w=>w,learnedCoverageWeights=w=>w,trainedCoverageEnabled=()=>false,selectTeamDefense=()=>{chartCalls++;return {coverage:learnedCall,rush:4,tendency:{team:'BUF',n:40}}},adaptiveCoverageWeights=()=>{adaptiveCalls++;return [[learnedCall,1]]},weighted=(r,a)=>a[0][0],generateScenario=(seed,input)=>({input,info:{id:input.id,season:input.season,chartedCoverage:!!input.coverage&&!input.modeledCoverage}});
 ${extract('pinnedDaily2026')}
 ${extract('pickScenario')}
 const item=pickScenario('test',state),cached=pickScenario('test',state);
 return {item,cached,adaptiveCalls,chartCalls};
`);
const run=(...args)=>exercise(archive,state,...args);
const chart=run(true,true,true,'Cover 4'),fallback=run(true,false,true,'Cover 3'),unmatched=run(true,false,false,'Cover 0 blitz'),historical=run(false,false,true,'Cover 4'),sameCall=run(true,true,true,'Cover 1');
assert.equal(chart.item.input.coverage,'Cover 4');assert.equal(chart.item.input.rush,4);assert.equal(chart.adaptiveCalls,0);assert.equal(chart.chartCalls,1);assert.equal(chart.item.info.tendency.n,40);
assert.equal(fallback.item.input.coverage,'Cover 3');assert.equal(fallback.item.input.rush,null);assert.equal(fallback.adaptiveCalls,1);
for(const c of [chart,fallback,sameCall]){assert.equal(c.item.input.originalCoverage,'Cover 1');assert.equal(c.item.input.originalRush,5);assert.equal(c.item.input.route,null);assert.equal(c.item.info.chartedCoverage,false);assert.equal(c.item.info.source,'HISTORICAL MATCH · ADAPTIVE COVERAGE');assert.deepEqual(c.item,c.cached);}
assert.equal(unmatched.item.input.coverage,'Cover 0 blitz');assert.equal(unmatched.adaptiveCalls,1);
assert.equal(historical.item.input.coverage,'Cover 1');assert.equal(historical.item.input.rush,5);assert.equal(historical.item.info.chartedCoverage,true);assert.equal(historical.adaptiveCalls,0);
assert.equal(archive.coverage,'Cover 1');assert.equal(archive.rush,5);assert.equal(archive.route,'GO');
// Execute the actual scenario generator under controlled dependencies, checking separation of source and live calls.
const generate=new Function('state',`
 const rng=()=>()=>.5,weighted=(r,a)=>a[0][0],conceptNames=['GO'],reconstructConcept=()=>({concept:'GO'}),choice=(r,a)=>a[0],extraConcepts={},conceptRoutes=()=>[],modeledDefenseNames=['Cover 1','Cover 4'],modeledWeights=()=>[['Cover 1',1]],resolveRush=(def,rush)=>rush??4,coverageLayout=()=>[],cl=(x,a,b)=>Math.max(a,Math.min(b,x)),redZoneDepth=x=>x;
 ${extract('generateScenario')}
 return generateScenario(1,state);
`);
const g=generate(chart.item.input);assert.equal(g.play[5],'Cover 4');assert.equal(g.info.rush,4);assert.equal(g.info.observedRush,5);assert.equal(g.info.observedCoverage,'COVER 1');assert.equal(g.info.chartedCoverage,false);
assert.equal(generate(historical.item.input).info.chartedCoverage,true);
console.log('Adaptive franchise routing, source provenance, cache and historical isolation passed.');
