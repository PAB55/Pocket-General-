'use strict';
const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),parse=p=>JSON.parse(read(p));
const lines=read('index.html').split('\n'),start=lines.indexOf('let supplemental2026Pending=null;'),end=lines.findIndex(x=>x.startsWith('async function loadHostedSeasonBase'));
if(start<0||end<start)throw Error('Weekly loader missing');
const pick=n=>{let i=lines.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);return lines[i];};
const run=new Function('base','manifest','packs','failWeek','official','return (async()=>{const defenseNames=[],nflCoverageMap={},deviceSeasons=new Map(),deviceCounts={},hostedSeasons=new Map(),scenarioCache=new Map(),$=()=>({value:"2026"});let hostedStatus="",saved=null,requested=[],archive2026Manifest=null;const updateScenarioDisplay=()=>{},saveDeviceSeason=async(y,r)=>{saved=r},fetchPublishedData=async p=>{requested.push(p);if(p==="data/scenarios/2026-manifest.json")return manifest;let pack=packs[p];if(pack?.coverage.weeks[0]===failWeek)throw Error("offline");return pack};'+['historyText','historyScore','originalRecord','chartCoverage','validateScripts'].map(pick).join('\n')+'\n'+lines.slice(start,end).join('\n')+'\n hostedSeasons.set(2026,validateScripts(base));if(official)deviceSeasons.set(2026,[{id:"official",apiSource:"NFLVERSE",week:14}]);await loadSupplemental2026();let rows=hostedSeasons.get(2026);return {n:rows.length,weeks:new Set(rows.map(x=>x.week)).size,unique:new Set(rows.map(x=>x.id)).size,saved:saved?.length||0,requested:requested.length,status:hostedStatus,official:deviceSeasons.get(2026)?.[0]?.id};})()');

const baseLoader=lines.find(x=>x.startsWith('async function loadHostedSeasonBase('));
if(!baseLoader)throw Error('Base season loader missing');
const refresh=new Function('cached','force','resident','incoming','return (async()=>{let loadToken=0,loadingYear=null,hostedStatus="",deviceSeasons=new Map(),hostedSeasons=new Map([[2026,[{id:"shield1",week:14,apiSource:"SHIELD"},{id:"shield2",week:14,apiSource:"SHIELD"}]]]),deviceCounts={},scenarioCache=new Map(),saved=0,updates=0;const $=()=>({value:"2026"}),readDeviceSeason=async()=>cached,fetchPublishedData=async()=>incoming,validateScripts=x=>x.plays,saveDeviceSeason=async()=>{saved++},updateScenarioDisplay=()=>{updates++},maybeFetchScenarios=()=>{};if(resident)deviceSeasons.set(2026,resident);'+baseLoader+';await loadHostedSeasonBase(force);return {rows:deviceSeasons.get(2026)||hostedSeasons.get(2026),saved,updates};})()');
async function checkSourcePriority(check){
 const official=[{id:'official',week:12,season:2026,apiSource:'NFLVERSE'}],shield={sourceType:'shield-sample',coverage:{weeks:[14],games:1},plays:Array.from({length:3},(_,i)=>({id:'new'+i,week:14,season:2026,apiSource:'SHIELD'}))};
 for(const [cached,force,resident] of [[official,false,null],[official,true,null],[[],true,official]]){
  const result=await refresh(cached,force,resident,shield);
  check(result.rows[0].id==='official'&&result.saved===0&&result.updates>0,'Preserve smaller official archive on startup and refresh');
 }
 const normal=await refresh([],true,null,shield);check(normal.rows.length===3&&normal.rows[0].id==='new0','Accept expanded supplemental archive without official data');
 const newOfficial={sourceType:'nflverse',plays:[{id:'newOfficial',week:14,season:2026,apiSource:'NFLVERSE'}]};
 const upgraded=await refresh([],true,null,newOfficial);check(upgraded.rows[0].id==='newOfficial','Accept published official source');
}

async function main(){const base=parse('data/scenarios/2026.json'),manifest=parse('data/scenarios/2026-manifest.json'),packs=Object.fromEntries(manifest.weeks.map(x=>[x.path,parse(x.path)])),check=(ok,msg)=>{if(!ok)throw Error(msg)};
 await checkSourcePriority(check);
 const all=await run(base,manifest,packs,0,false);check(all.n===manifest.coverage.plays&&all.weeks===14&&all.unique===all.n&&all.saved===all.n,'Full archive hydration');
 const partial=await run(base,manifest,packs,8,false);check(partial.n===all.n-manifest.weeks.find(x=>x.week===8).plays&&partial.saved===0&&partial.weeks===13,'Partial archive fallback');
 const official=await run(base,manifest,packs,0,true);check(official.n===base.plays.length&&official.requested===0&&official.official==='official','Preserve official local source');console.log({all,partial,official});return {all,partial,official};
}
module.exports=main;if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
