'use strict';
(function(scope){
 const names=Object.freeze(['X','H','Y','Z','RB']);
 const minTick=30,maxTick=480,hz=60;
 function select(time,limit,receiver){
  if(!Number.isFinite(time)||!Number.isFinite(limit)||time>=limit||
   !Number.isInteger(receiver)||receiver<0||receiver>=names.length)return null;
  const releaseTick=Math.floor(time*hz+1e-9);
  if(releaseTick<minTick||releaseTick>=maxTick)return null;
  return Object.freeze({receiver,releaseTick});
 }
 function pass(choice,type){
  if(!choice||!['bullet','touch','lob'].includes(type))return null;
  return {kind:'render-pass-timeline',receiver:choice.receiver,type,releaseTick:choice.releaseTick};
 }
 function expire(limit){
  if(!(Number.isFinite(limit)&&limit>0&&limit<=maxTick/hz))throw Error('Invalid playable pocket');
  return {kind:'render-pass-timeline',receiver:0,type:'bullet',releaseTick:Math.max(minTick,Math.min(maxTick,Math.ceil(limit*hz)))};
 }
 function advance(time,last,now,limit){
  const stamp=last===null?now:Math.max(last,now);
  return {stamp,time:last===null?time:Math.min(limit,time+Math.min(50,stamp-last)/1000)};
 }
 const api={names,select,pass,expire,advance,hz};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2QB=api;
})(typeof window!=='undefined'?window:globalThis);
