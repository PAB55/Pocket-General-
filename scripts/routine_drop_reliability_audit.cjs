'use strict';
// Offline conditional simulator reliability. Geometry gate was fixed
// before inspecting these cohorts; never use result to create the denominator.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {calculateSimulation}=require('../engine/simulation-worker');
const releases=[.82,1.19,1.55,2.07],rollAt=.55;
const rows=[];
function strict(a,c){
 if(!a || !Number.isFinite(c.difficulty) || c.difficulty<=1.05 || c.tracking || c.passStyle!=='standard' || c.offTarget || c.contact || !c.context ||
    !(c.pressure>=2.5&&c.releaseGap>=3&&c.depth>=0&&c.depth<=18&&a.separation>4.5&&a.reach<.85&&a.height>1.15&&a.height<2.30))return false;
 assert(a.reach>=0&&Number.isFinite(a.chance)&&a.chance>=0&&a.chance<=1,c);
 return true;
}
function eligible(date,platform,type,result,reason,a,c,info){
 if(!strict(a,c))return;
 assert(result==='COMPLETE'||result==='INCOMPLETE'&&reason==='DROPPED PASS',{result,reason,a,c});
 rows.push({date,platform,type,drop:+(result==='INCOMPLETE'),expected:1-a.chance,
  core:a.separation>=5.25&&a.reach<=.70&&a.height>=1.40&&a.height<=2.05,example:{...info,reach:a.reach,arrival:a.separation,height:a.height,probability:a.chance}});
}
function frac(n,d){return d?n/d:null;}
function tally(rs){return rs.reduce((g,r)=>{g.n++;g.drops+=r.drop;g.expected+=r.expected;return g;},{n:0,drops:0,expected:0});}
function stats(groups,allDates) {
 const g=tally(groups),pct=x=>x===null?null:100*x;
 const days=Object.fromEntries(allDates.map(d=>[d,tally(groups.filter(r=>r.date===d))]));
 const nonempty=Object.values(days).filter(d=>d.n>0),nDays=nonempty.length;
 const bias=x=>x.n?(x.drops-x.expected)/x.n:null;
 const loo=nonempty.map(d=>bias({n:g.n-d.n,drops:g.drops-d.drops,expected:g.expected-d.expected})).filter(x=>x!==null);
 let state=0x26fa968d;
 const rng=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};
 const boot=[];
 if(allDates.length>=2)for(let k=0;k<4000;k++){
  let n=0,drops=0,expected=0;
  for(let i=0;i<allDates.length;i++){const d=days[allDates[Math.floor(rng()*allDates.length)]];n+=d.n;drops+=d.drops;expected+=d.expected;}
  if(n)boot.push((drops-expected)/n);
 }
 boot.sort((a,b)=>a-b);
 const blockRange=boot.length?[pct(boot[Math.floor(.025*boot.length)]),pct(boot[Math.floor(.975*boot.length)])]:null;
 return {...g,withOpportunities:nDays,withDrops:nonempty.filter(d=>d.drops).length,
  observedPct:pct(frac(g.drops,g.n)),expectedPct:pct(frac(g.expected,g.n)),excessPp:pct(bias(g)),
  dateBlockSensitivityPp:blockRange,leaveOneDateOutPp:loo.length?[pct(Math.min(...loo)),pct(Math.max(...loo))]:null,
  maxDateShare:g.n?Math.max(...nonempty.map(d=>d.n/g.n)):null,
  preregSampleFloor:nDays>=20&&g.expected>=20,
  dateCounts:days,
  dropsByExample:groups.filter(r=>r.drop).slice(0,4).map(r=>({date:r.date,platform:r.platform,type:r.type,...r.example}))};
}
function groups(allDates){
 const out={};
 for(const platform of ['pocket','left','right','rollout']){
  for(const style of ['all','bullet','touch','lob','loft']){
   const eligible=rows.filter(r=>(platform==='rollout'?r.platform!=='pocket':r.platform===platform)&&
      (style==='all'||(style==='loft'?r.type!=='bullet':r.type===style)));
   if(!eligible.length)continue;
   out[platform+'/'+style]=stats(eligible,allDates);
   if(style==='all')out[platform+'/core']=stats(eligible.filter(r=>r.core),allDates);
  }
 }
 return out;
}
if(process.argv[2]==='--self-test'){
 const a={separation:5.2,reach:.73,height:2.18,chance:.9476};
 const c={difficulty:1.13,tracking:false,passStyle:'standard',offTarget:false,contact:null,context:true,pressure:7,releaseGap:5.2,depth:12};
 assert(strict(a,c));
 for(const border of [{separation:4.5},{reach:.85},{height:1.15},{height:2.30}])assert(!strict({...a,...border},c));
 for(const control of [{offTarget:true},{contact:{kind:'tip'}},{pressure:2.49},{releaseGap:2.99},{depth:18.01},{context:false},{difficulty:undefined},{tracking:true}])assert(!strict(a,{...c,...control}));
 assert(!strict(null,c));
 console.log('Strict two-hand opportunity gate: boundaries and excluded controls passed.');
 process.exit(0);
}
const mode=process.argv[2],inputPath=process.argv[3]; assert(['daily','controller'].includes(mode));assert(inputPath);
const text=fs.readFileSync(inputPath,'utf8'),inputs=mode==='daily'?JSON.parse(text):text.trim().split('\n').map(JSON.parse);
const allDates=[...new Set(inputs.map(x=>String(x.day)))].sort();
let attempts=0,unavailable=0,skipped=0;
if(mode==='daily'){
 for(const x of inputs){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended){skipped++;continue;}
  for(const side of [0,-1,1])for(const release of releases){
   const v=side?{...x,extended:true,ex:rollAt,side,scenarioInfo:{...x.scenarioInfo,playerRollout:true}}:x;
   const r=calculateSimulation(v,{kind:'throw-probe',release,diagnostics:true});
   if(!r.available){unavailable++;continue;}
   for(const t of r.candidates){
    attempts++;
    const d=t.diagnostics;
    eligible(String(x.day),side===-1?'left':side===1?'right':'pocket',t.type,t.result,d.deadReason,d.actualAttempt,
     {difficulty:v.difficulty,tracking:!!v.scenarioInfo?.tracking,passStyle:v.passStyle,offTarget:t.offTarget,contact:t.contact,
      context:!v.extended||v.side!==0&&v.scenarioInfo?.playerRollout===true&&release>=v.ex,pressure:d.pressure,releaseGap:d.releaseSeparation,depth:d.targetDepth},
     {snap:x.snap,concept:x.s[0],cover:x.s[5],release,receiver:t.receiver});
   }
  }
 }
}else{
 for(const x of inputs){
  const d=x.record,b=d.routineInputs;
  assert(b,'capture explicit pre-contact and geometry fields for each controller receipt');
  if(d.i<0){skipped++;continue;}
  attempts++;
  eligible(String(x.day),b.rolloutActive?(b.side<0?'left':'right'):'pocket',d.type,d.result,d.reason,d.attempt,
   {difficulty:b.difficulty,tracking:b.tracking,passStyle:b.passStyle,offTarget:d.offTarget,contact:d.tip,
    context:!b.rolloutActive||b.side!==0&&b.rolloutModeled&&d.release>=b.startedAt,pressure:b.pressure,releaseGap:d.releaseGap,depth:b.depth},
   {snap:x.snap+1,concept:d.concept,cover:d.coverage,release:d.release,receiver:d.i,width:x.width});
 }
}
console.log(JSON.stringify({mode,fixtures:inputs.length,attempts,unavailable,skipped,eligible:rows.length,dates:allDates,groups:groups(allDates)},null,2));
