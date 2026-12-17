'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{ep}=require('../engine/recorded-epa.js'),{arcade}=require('./train_expected_points.cjs');
const p=(down,need,spot,half)=>arcade({down,need,spot,half});
const rows=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),groups={};
for(const [kind,before,after,clock,points,sign,official] of rows){
 const scores=points!==0, refAfter=scores?[1,10,35,clock]:after;
 const modeledAfter=scores?[1,10,kind==='safety'?35:25,clock]:after;
 const actual=points+sign*ep(...refAfter)-ep(...before);
 const modeled=points+sign*ep(...modeledAfter)-ep(...before);
 const arcadeBaseline=points+sign*p(...modeledAfter)-p(...before);
 const m=groups[kind]??={n:0,refSq:0,gameSq:0,arcadeSq:0,bias:0};
 m.n++;m.refSq+=(actual-official)**2;m.gameSq+=(modeled-official)**2;m.arcadeSq+=(arcadeBaseline-official)**2;m.bias+=modeled-official;
}
const result=Object.fromEntries(Object.entries(groups).map(([k,{n,refSq,gameSq,arcadeSq,bias}])=>[k,{n,leagueSpotRMSE:Math.sqrt(refSq/n),gameSpotRMSE:Math.sqrt(gameSq/n),priorArcadeRMSE:Math.sqrt(arcadeSq/n),gameSpotBias:bias/n}]));
for(const [kind,min] of Object.entries({'touchdown':1000,'field-goal':500,'punt':1000,'missed-field-goal':50,'pick-six':20,'safety':3})){
 const r=result[kind];assert.ok(r?.n>=min,kind);
 assert.ok(r.gameSpotRMSE<r.priorArcadeRMSE,kind+' exceeds arcade diagnostic');
}
console.log(JSON.stringify(result,null,2));
