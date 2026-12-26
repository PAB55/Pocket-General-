'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),B=process.argv[2]?require(path.resolve(process.argv[2],'engine/simulation-worker')):null,C=require('../engine/simulation-worker'),{demoInput}=require('../engine/engine2-timeline'),s=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const a=s.indexOf('function sameThrowTiming('),b=s.indexOf('function sameThrowTimingHTML',a),compare=new Function(s.slice(a,b)+';return sameThrowTiming;')();
const make=(release=1,value=1)=>({i:2,type:'bullet',release,prob:.65,risk:.05,decisionValue:value,expectedGain:10,forecastCatchYards:7,forecastYAC:3});
const actual={i:2,type:'bullet',release:1,rankedChoices:[make()]},ref={byType:[make(1.8,1.5)]};
assert.equal(compare(actual,ref,true).dt,.8);assert.equal(compare(actual,ref,true).delta,.5);assert.equal(compare(actual,ref,false),null);
for(const a of [make(1.01,1.5),make(1.8,1.1),{...make(1.8,1.5),type:'lob'}, {...make(1.8,1.5),i:3},{...make(1.8,1.5),risk:NaN}])assert.equal(compare(actual,{byType:[a]},true),null);
let n=0,pairs=0;
for(let seed=1;seed<=24;seed++){
 const input=demoInput(0,seed),x=C.calculateSimulation(input,null);if(B)assert.deepEqual(B.calculateSimulation(input,null),x);
 const job={kind:'reference',pocket:x.limit,timeline:C.packSimulation(x)},next=C.calculateSimulation(input,job),old=B?B.calculateSimulation(input,job):null;
 if(!next){if(B)assert.equal(old,null);continue}
 const {byType,...previous}=next.scan;if(B){assert.deepEqual(previous,old.scan);assert.deepEqual(next.frame,old.frame);}
 assert(byType.length>0&&byType.length<=15);const ids=new Set(byType.map(a=>a.i+':'+a.type));assert(ids.size===byType.length);for(const r of byType){assert(Number.isFinite(r.release)&&Number.isFinite(r.decisionValue));assert(r.release>=.35&&r.release<x.limit);pairs++;}
 n++;
}
console.log({referenceCases:n,typedForecasts:pairs,scope:'old reference and physical simulation exact; alternate comparisons are forecasts'});
