'use strict';
function physicalResolver(source,worker){
 const lines=source.split("\n"),get=name=>{const i=lines.findIndex(l=>l.startsWith("function "+name+"("));if(i<0)throw Error("Missing "+name);const j=lines[i].endsWith("}")?i:lines.findIndex((l,k)=>k>i&&l==="}");return lines.slice(i,j+1).join("\n");};
 const trait=new Function("const cl=(x,a,b)=>Math.max(a,Math.min(b,x));"+["deepCount","manScheme","intelligenceKey","cognitiveRating","opponentDefensiveTraits"].map(get).join("\n")+";return opponentDefensiveTraits;")();
 const valid=new Function(get("validOpponentPhysics")+";return validOpponentPhysics;")();
 return (c,spot,seed,available)=>{
  const schemes=["Cover 1","Cover 2","Cover 3","Cover 4","Cover 0 blitz","Cover 2 Man"],defensiveTraits=Object.fromEntries(schemes.map(s=>{const n=s==="Cover 0 blitz"?6:4;return [s,trait(c,s,n,11-n)]}));
  const input={seed,team:"SYNTHETIC-CPU",qb:{id:"cpu-qb",processing:75},qbProfile:[2.8,15,8,0,90,1,7.2],receivers:Array.from({length:5},(_,i)=>["CPU",3,65,8,0,i===4?9.2:i===2?8.7:9.5]),blockRatings:[0,0,0,0,0],blockRecognition:[75,75,75,75,75],defensiveTraits,hybridRunReads:true,hybridTrenches:true,hybridReceiverReads:true,spot,available,quarter:c.quarter,seconds:c.seconds,lead:c.defPoints-c.points,runRate:.43,neutralPace:33};
  const frozen=JSON.stringify(input),p=worker.simulateOpponentDrive(input);if(!valid(p,input)||JSON.stringify(input)!==frozen)throw Error("Invalid physical opponent receipt");return p;
 };
}
module.exports={physicalResolver};
if(require.main===module){const fs=require('node:fs'),path=require('node:path'),source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),worker=require('../engine/simulation-worker.js'),smoke=require('./full_game_smoke_test.cjs'),seed=Number(process.argv[2]||300),resolve=physicalResolver(source,worker),games=smoke.validateSource(source,'imperfect',true,1,seed,null,null,resolve);for(const g of games){if(!g.opponentDrives.length||g.opponentDrives.some(d=>d.source!=='physics'||d.snaps!==d.plays.length)||g.opponentDrives.reduce((n,d)=>n+d.snaps,0)!==g.oppSnaps)throw Error('Opponent reconciliation');}console.log(JSON.stringify(games,null,2));}
