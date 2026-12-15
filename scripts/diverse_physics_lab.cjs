'use strict';
// Domain randomization for physical training, isolated from live and legacy benchmark behavior.
const fs=require('node:fs'),path=require('node:path');
function createDiverseLab(source,worker,createLab){
 const base=createLab(source,worker),cl=(x,a,b)=>Math.max(a,Math.min(b,x)),hash32=str=>{let x=2166136261;for(const c of String(str)){x^=c.charCodeAt(0);x=Math.imul(x,16777619);}return x>>>0;},rng=seed=>{let x=seed>>>0||1;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;}};
 const training=[['go','dig','cross','hitch','flat'],['slant','out','cross','hitch','flat'],['post','seam','dig','curl','check'],['go','corner','cross','out','swing'],['comeback','pivot','seam','slant','angle'],['out','over','snag','post','wheel'],['curl','slant','corner','go','check'],['hitch','quickout','over','dig','swing']];
 const holdout=[['hitch','cross','seam','post','flat'],['slant','seam','out','go','swing'],['corner','dig','pivot','comeback','angle'],['go','snag','over','curl','wheel']];
 function scenario(key,held=false){
  const q=base.scenario(key,held),r=rng(hash32('diverse:'+key)),pool=held?holdout:training,roster=()=>Math.round(66+r()*26);
  return {...q,routes:pool[Math.floor(r()*pool.length)].slice(),formation:['wide','tight','trips','balanced'][Math.floor(r()*4)],qbRating:[roster(),roster(),roster()],receiverRatings:Array.from({length:5},()=>[roster(),roster(),roster()]),lineRatings:Array.from({length:5},roster),defenseRatings:Array.from({length:11},roster),weather:['clear','clear','clear','rain','headwind'][Math.floor(r()*5)],alignmentSeed:hash32('align:'+key),diverse:true};
 }
 function input(q,scheme){
  const v=base.input(q,scheme),r=rng(q.alignmentSeed),clampRating=a=>cl(a,55,99),a=q.qbRating.map(clampRating),nr=v.scenarioInfo.rush;
  v.campaign=true;v.PROFILES.Generic=[2.8,15,8,cl((a[0]-75)*.32,-7.4,7.7),90,cl(1+(a[1]-75)*.0055,.88,1.14),cl(7.2+(a[2]-75)*.105,5.4,9.5)];
  v.RECEIVERS=q.receiverRatings.map(([route,hands,speed],i)=>['LAB',cl(2.8+(route-75)*.075,1.2,4.8),cl(72+(hands-75)*.95,48,96),8,0,cl((i===4?9.2:i===2?8.7:9.5)+(speed-75)*.065,7,11)]);
  v.blockRatings=q.lineRatings.map(x=>cl((x-75)*.055,-.9,1.25));v.scenarioInfo.throwWeather=q.weather;
  v.scenarioInfo.defensiveTraits={ru:q.defenseRatings.slice(0,nr).map(rating=>({rating})),cv:q.defenseRatings.slice(nr).map(rating=>({rating}))};
  const widths={wide:[-24,-12,11,24,4],tight:[-15,-6,6,15,4],trips:[-23,6,12,23,-4],balanced:[-23,-10,8,23,4]}[q.formation];
  v.s[6]=v.s[6].map((route,i)=>route.map(([x,z])=>[cl(x+widths[i]-route[0][0],-25.6,25.6),z]));
  v.s[7]=v.s[7].map(([x,z])=>[cl(x+(r()-.5)*3,-25,25),cl(z+(r()-.5)*3,.8,Math.min(32,100-q.spot+6))]);
  return v;
 }
 function play(q,o,d){const e=worker.calculateSimulation(input(q,d),{kind:'agent-snap',policy:o});if(!Number.isFinite(e.epa)||!Number.isFinite(e.gain))throw Error('Invalid diverse physical result');return e;}
 return {...base,scenario,input,play};
}
module.exports={createDiverseLab};
