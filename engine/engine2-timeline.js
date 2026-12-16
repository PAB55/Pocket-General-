'use strict';
(function(scope){
 // World coordinates in yards, positive z is downfield; timeline time is seconds.
 // The output pose buffer belongs to the caller; sampleInto performs no per-player allocations.
 function createTimeline(receipt){
  if(!receipt||receipt.version!==1||receipt.hz!==60||!Number.isFinite(receipt.spot)||receipt.spot<0||receipt.spot>100||!Number.isFinite(receipt.limit)||receipt.limit<=0||receipt.limit>8)throw Error('Invalid timeline metadata');
  const entities=receipt.entities,positions=receipt.positions;
  if(!Array.isArray(entities)||entities.length!==22||!(positions instanceof Float32Array))throw Error('Invalid timeline payload');
  if(new Set(entities.map(e=>e.id)).size!==22||entities.filter(e=>e.team==='offense').length!==11||entities.filter(e=>e.team==='defense').length!==11||entities[0].id!=='QB')throw Error('Invalid entity roster');
  const stride=entities.length*2,count=positions.length/stride;
  if(!Number.isInteger(count)||count!==Math.ceil(receipt.limit/(1/60))+1||!positions.every(Number.isFinite))throw Error('Invalid timeline positions');
  // Accept a single extra final frame caused by floating-point ceil in the worker only if it exists.
  const roster=Object.freeze(entities.map(e=>Object.freeze({...e})));
  function sampleInto(time,out){
   if(!Number.isFinite(time)||!(out instanceof Float32Array)||out.length!==stride)throw Error('Invalid sample request');
   const n=Math.max(0,Math.min(receipt.limit,time))*receipt.hz,j=Math.min(count-1,Math.floor(n)),k=Math.min(count-1,j+1),u=n-j;
   for(let i=0;i<stride;i++)out[i]=positions[j*stride+i]+(positions[k*stride+i]-positions[j*stride+i])*u;
   return out;
  }
  return Object.freeze({entities:roster,limit:receipt.limit,spot:receipt.spot,hz:receipt.hz,contactTime:receipt.contactTime??null,createPose:()=>new Float32Array(stride),sampleInto});
 }
 // V2 is an explicit resolved-play contract; V1 remains unchanged.
 function createPlayTimeline(receipt){
  const p=receipt?.play,entities=receipt?.entities,positions=receipt?.positions,ball=receipt?.ball,limit=receipt?.limit,hz=60;
  if(receipt?.version!==2||receipt.hz!==hz||!Number.isFinite(receipt.spot)||receipt.spot<0||receipt.spot>100||!Number.isFinite(limit)||limit<=0||limit>30||!p||!['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','PLAY DEAD'].includes(p.result)||typeof p.reason!=='string'||!Number.isFinite(p.gain)||!Number.isInteger(p.receiver)||p.receiver<0||p.receiver>4||!['bullet','touch','lob'].includes(p.type))throw Error('Invalid resolved play metadata');
  if(!Array.isArray(entities)||entities.length!==22||entities[0]?.id!=='QB'||new Set(entities.map(e=>e?.id)).size!==22||entities.filter(e=>e?.team==='offense').length!==11||entities.filter(e=>e?.team==='defense').length!==11)throw Error('Invalid resolved roster');
  const count=Math.ceil(limit/(1/hz))+1;
  if(!(positions instanceof Float32Array)||positions.length!==count*44||!positions.every(Number.isFinite)||!(ball instanceof Float32Array)||ball.length!==count*3||!ball.every(Number.isFinite))throw Error('Invalid resolved coordinates');
  const thrown=['COMPLETE','INCOMPLETE','INTERCEPTION'].includes(p.result);
  if(thrown?(!Number.isFinite(p.release)||!Number.isFinite(p.arrival)||p.release<0||p.arrival<p.release||p.arrival>limit+1e-8):p.release!==null||p.arrival!==null)throw Error('Invalid event times');
  if(p.result==='COMPLETE'?p.owner!==p.receiver+1:p.result==='INTERCEPTION'?(!Number.isInteger(p.owner)||entities[p.owner]?.team!=='defense'):p.owner!==(thrown?-1:0))throw Error('Invalid possession owner');
  const roster=Object.freeze(entities.map(e=>Object.freeze({...e}))),play=Object.freeze({...p});
  function sample(time,out,data,stride){
   if(!Number.isFinite(time)||!(out instanceof Float32Array)||out.length!==stride)throw Error('Invalid resolved sample');
   const t=Math.max(0,Math.min(limit,time)),j=Math.min(count-1,Math.floor(t*hz+1e-9)),k=Math.min(count-1,j+1),a=j/hz,b=Math.min(limit,k/hz),u=b>a?Math.max(0,Math.min(1,(t-a)/(b-a))):0;
   for(let i=0;i<stride;i++)out[i]=data[j*stride+i]+(data[k*stride+i]-data[j*stride+i])*u;
   return out;
  }
  function possessionAt(time){if(!Number.isFinite(time))throw Error('Invalid possession time');if(time>=limit-1e-9)return 'dead';if(!thrown||time<p.release)return 'qb';if(time<p.arrival)return 'flight';return p.result==='COMPLETE'?'offense':p.result==='INTERCEPTION'?'defense':'dead';}
  return Object.freeze({entities:roster,play,limit,spot:receipt.spot,hz,createPose:()=>new Float32Array(44),createBall:()=>new Float32Array(3),sampleInto:(t,out)=>sample(t,out,positions,44),sampleBallInto:(t,out)=>sample(t,out,ball,3),possessionAt});
 }
 function demoInput(direction=0,seed=443011){
  if(![-1,0,1].includes(direction)||!Number.isSafeInteger(seed)||seed<0)throw Error('Invalid demo configuration');
  return {s:['ROLL','2nd',8,40,3.4,'Cover 3',[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:0,rush:4,...(direction?{playerRollout:true}:{})},seedPlay:seed,hot:{},eyes:[],extended:!!direction,ex:direction?1.5:0,side:direction,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'QB',PROFILES:{QB:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:Array(5).fill(.15),opponentPressure:1,campaign:false};
 }
 function project(x,z,width,height){
  const scale=Math.min((width-12)/(160/3),(height-12)/52);
  return {x:width/2+x*scale,y:height/2+(15-z)*scale,scale};
 }
 const api={createTimeline,createPlayTimeline,demoInput,project};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2=api;
})(typeof window!=='undefined'?window:globalThis);
