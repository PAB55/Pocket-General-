'use strict';
// Same-release throw counterfactuals; not human frequencies or empirical calibration.
const fs=require('node:fs'),path=require('node:path');
const {validateSource}=require('./full_game_smoke_test.cjs');
function summarize(games){
 const snaps=games.flatMap(g=>g.throwAudit||[]),rows=[],groups={selected:[],minRisk:[],maxRisk:[],all:[],separatedMin:[],separatedMax:[]},byCoverage={},byType={},bins=[{label:'0–<5%',min:0,max:.05,rows:[]},{label:'5–<15%',min:.05,max:.15,rows:[]},{label:'15–<30%',min:.15,max:.30,rows:[]},{label:'30–100%',min:.30,max:1.000001,rows:[]}];
 const stats=a=>({attempts:a.length,interceptions:a.filter(x=>x.result==='INTERCEPTION').length,interceptionRate:a.length?a.filter(x=>x.result==='INTERCEPTION').length/a.length:null,meanForecastRisk:a.length?a.reduce((s,x)=>s+x.pickRisk,0)/a.length:null,completionRate:a.length?a.filter(x=>x.result==='COMPLETE').length/a.length:null,rusherPicks:a.filter(x=>x.result==='INTERCEPTION'&&x.contact?.rusher).length,nearLinePicks:a.filter(x=>x.result==='INTERCEPTION'&&x.contact?.nearLine).length});
 if(!snaps.length)throw Error('No sampled pass releases');
 for(const s of snaps){
  const a=s.candidates;if(a.length<3||a.length%3||new Set(a.map(x=>x.receiver+':'+x.type)).size!==a.length)throw Error('Invalid candidate set');
  for(const x of a){if(!['COMPLETE','INCOMPLETE','INTERCEPTION'].includes(x.result)||!Number.isFinite(x.pickRisk)||x.pickRisk<0||x.pickRisk>1||!Number.isFinite(x.catchChance)||x.catchChance<0||x.catchChance>1)throw Error('Invalid flight result');}
  const selected=a.find(x=>x.receiver===s.selected.receiver&&x.type===s.selected.type);if(!selected)throw Error('Missing selected throw');
  const rank=a.slice().sort((x,y)=>x.pickRisk-y.pickRisk||y.catchChance-x.catchChance||x.receiver-y.receiver||x.type.localeCompare(y.type)),lo=rank[0],hi=rank.at(-1);
  groups.selected.push(selected);groups.minRisk.push(lo);groups.maxRisk.push(hi);groups.all.push(...a);
  if(hi.pickRisk-lo.pickRisk>=.05){groups.separatedMin.push(lo);groups.separatedMax.push(hi);}
  (byCoverage[s.coverage]??=[]).push(...a);
  for(const x of a){(byType[x.type]??=[]).push(x);bins.find(b=>x.pickRisk>=b.min&&x.pickRisk<b.max).rows.push(x);}
  rows.push({seed:s.seed,snap:s.snap,coverage:s.coverage,riskSpread:hi.pickRisk-lo.pickRisk});
 }
 const map=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,stats(v)]));
 return {schema:1,games:games.length,sampledPassReleases:snaps.length,comparisons:map(groups),riskBins:Object.fromEntries(bins.map(b=>[b.label,stats(b.rows)])),byCoverage:map(byCoverage),byTrajectory:map(byType),separatedReleases:groups.separatedMax.length,limitations:['Risk ranking is not EPA or optimal-read ranking.','Candidates share a snap and are not independent observations; rates are descriptive.','Forecast and realized execution differ: actual passes can miss the intended target.','Samples include only releases chosen by the synthetic policy, not sacks or alternative release times.','Capped runs sample early eligible releases; no real NFL or human calibration implied.']};
}
module.exports={summarize};
if(require.main===module){
 const root=path.join(__dirname,'..'),read=(key,fallback)=>{const v=process.argv.find(x=>x.startsWith('--'+key+'='));const n=v?Number(v.split('=')[1]):fallback;if(!Number.isSafeInteger(n)||n<1||n>200)throw Error('Invalid '+key);return n;};
 const source=fs.readFileSync(path.join(root,'index.html'),'utf8'),gamesPerCohort=read('games',2),maxSnapsPerGame=read('snaps',12),seeds=[0,24,48],games=seeds.flatMap(seed=>validateSource(source,'imperfect',true,gamesPerCohort,seed,{maxSnapsPerGame}));
 console.log(JSON.stringify({seeds,gamesPerCohort,maxSnapsPerGame,...summarize(games)},null,2));
}
