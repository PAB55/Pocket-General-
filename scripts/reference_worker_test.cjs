'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(source,worker){
 const names=["benchmarkPasses","availableReceiver","pocketSpace","leadThrow","breakToward","passFrame","epKey","arcadeEP","lookupEP","calculateEPA","expectedPassEPA","gradeParts","lateClockValue","forecastValue","refineRead","footballReadValue","footballReadOrder","decisionDeduction","rankReads","readOptions","evaluate"];
 const get=function get(source,n){let l=source.split("\n"),i=l.findIndex(x=>x.startsWith('function '+n+'('));if(i<0)throw Error(n);if(l[i].endsWith('}'))return l[i];let j=l.findIndex((x,k)=>k>i&&x==='}');if(j<i)throw Error(n);return l.slice(i,j+1).join('\n')};
 // The browser's optional Film Room projection does not enter the shared
 // benchmark. Normalize only the exact presentational extension (default
 // projectEPA=false), not any physics, catch, EPA, rank or grade expression.
 const filmOnly=" const sample=f.forecastReturnSample;\n const projectedPick=projectEPA===true&&risk>0&&sample?.frame?runInterception({result:'INTERCEPTION',gain:0,pickDef:sample.defender,pickPoint:sample.point,end:sample.end},sample.frame):null;\n const filmEPA=projectEPA===true?projectedPlayEPA(prob,risk,[caught,miss,projectedPick],state):undefined;\n let filmArrival;\n if(projectEPA===true){\n  const start=f.airFrames?.[0],receiver=start?.rx[e.i];\n  const atRelease=receiver?Math.min(...start.cv.concat(start.ru).map(d=>dist(d,receiver))):null;\n  const direct=f.deadReason==='CATCH'&&Number.isFinite(f.end)&&f.end>=e.release&&Number.isFinite(f.actualSeparation);\n  filmArrival={atRelease:Number.isFinite(atRelease)?atRelease:null,direct:direct?{seconds:f.end-e.release,gap:f.actualSeparation}:null};\n }\n";
 function common(n){
  let text=get(source,n);
  if(n==='refineRead'){
   assert(text.includes(filmOnly),'Explicit Film Room projection changed; review parity adapter');
   return text.replace('function refineRead(e,projectEPA=false)','function refineRead(e)').replace('projectEPA===true?{...e,captureForecastReturn:true}:{...e}','{...e}').replace(filmOnly,'').replace('filmEPA,filmArrival,filmReturn:projectedPick?{yards:projectedPick.returnYards,reason:projectedPick.deadReason}:null,','');
  }
  if(n==='readOptions')return text.replace('readOptions(at,projectEPA=false)','readOptions(at)').replace('refineRead(evaluate(i,type,at),projectEPA)','refineRead(evaluate(i,type,at))');
  return text;
 }
 for(const n of names)assert.equal(get(worker,n),common(n),'Review kernel drift: '+n);
 const api=new Function(worker+'\nreturn {calculateSimulation,packSimulation};')();
 const directSource=worker.replace(' buildSim();\n return {sim,limit,contactTime,contactRusher};',' buildSim();\n return calculateReference();');assert.notEqual(directSource,worker,'Direct reference entry point must be replaced');
 const direct=new Function(directSource+'\nreturn calculateSimulation;')();
 const base={"s":["TEST","1st",10,25,3.4,"Cover 3",[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],"scenarioInfo":{"variant":3,"rush":4},"seedPlay":123,"hot":{},"eyes":[],"extended":false,"ex":0,"side":1,"mir":1,"preState":null,"motionLog":[],"difficulty":1.13,"selectedQB":"Generic","PROFILES":{"Generic":[2.8,15,8,0,90,1,7.2]},"RECEIVERS":[["WR",3,65,8,0,9.2],["WR",3,65,8,0,9.2],["WR",3,65,8,0,9.2],["WR",3,65,8,0,9.2],["WR",3,65,8,0,9.2]],"protection":{"slide":0,"extra":0},"passStyle":"standard","calledRun":null,"aud":0,"protectionChanged":false,"blockRatings":[0,0,0,0,0],"opponentPressure":1,"campaign":false};
 let cases=0;
 for(let i=0;i<6;i++){let input=JSON.parse(JSON.stringify(base));input.seedPlay+=i;input.s[5]=['Cover 3','Cover 1','Cover 2','Tampa 2','Cover 4','Cover 0 blitz'][i];if(i===5){input.scenarioInfo.rush=6;input.s[7]=input.s[7].slice(0,5)}input.reviewClock={quarter:i%2?2:1,seconds:8+i,timeouts:1};input.reviewClockPolicy=i===3?'timeout':'normal';if(i===4)input.reviewEP=Array.from({length:160},(_,n)=>{let d=Math.floor(n/40)+1,r=n%40;return [d+':'+Math.floor(r/10)+':'+r%10,{n:50,sum:10+r}]});let trajectory=api.calculateSimulation(input),result=api.calculateSimulation(input,{kind:'reference',timeline:api.packSimulation(trajectory),pocket:trajectory.limit});assert.deepEqual(result,direct(input));cases++;}
 return {cases,mirroredReviewFunctions:names.length};
}
module.exports=verify;
if(require.main===module){let root=path.join(__dirname,'..');console.log(verify(...['index.html','engine/simulation-worker.js'].map(p=>fs.readFileSync(path.join(root,p),'utf8'))));}
