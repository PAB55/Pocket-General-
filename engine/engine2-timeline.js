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
  const away=p?.result==='THROW AWAY',validTarget=away?p.type==='away'&&p.receiver===null&&p.gain===0:Number.isInteger(p?.receiver)&&p.receiver>=0&&p.receiver<=4&&['bullet','touch','lob'].includes(p.type);
  if(receipt?.version!==2||receipt.hz!==hz||!Number.isFinite(receipt.spot)||receipt.spot<0||receipt.spot>100||!Number.isFinite(limit)||limit<=0||limit>30||!p||!['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','PLAY DEAD','THROW AWAY'].includes(p.result)||typeof p.reason!=='string'||!Number.isFinite(p.gain)||!validTarget)throw Error('Invalid resolved play metadata');
  if(!Array.isArray(entities)||entities.length!==22||entities[0]?.id!=='QB'||new Set(entities.map(e=>e?.id)).size!==22||entities.filter(e=>e?.team==='offense').length!==11||entities.filter(e=>e?.team==='defense').length!==11)throw Error('Invalid resolved roster');
  if(p.sackRusher!==undefined&&(p.result!=='SACK'||!Number.isInteger(p.sackRusher)||entities[p.sackRusher]?.role!=='RUSH'||entities[p.sackRusher]?.team!=='defense'))throw Error('Invalid sack contact');
  const count=Math.ceil(limit/(1/hz))+1;
  if(!(positions instanceof Float32Array)||positions.length!==count*44||!positions.every(Number.isFinite)||!(ball instanceof Float32Array)||ball.length!==count*3||!ball.every(Number.isFinite))throw Error('Invalid resolved coordinates');
  const thrown=away||['COMPLETE','INCOMPLETE','INTERCEPTION'].includes(p.result);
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
 function createRunTimeline(receipt){
  const p=receipt?.play,limit=receipt?.limit,blocks=receipt?.blocks,events=receipt?.events;
  if(receipt?.version!==3||!p||!['HANDOFF','SACK'].includes(p.result)||!['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'].includes(p.concept)||![-1,1].includes(p.direction)||typeof p.reason!=='string'||!Number.isInteger(p.brokenTackles)||p.brokenTackles<0||!(p.yardsAfterAttempt===null||Number.isInteger(p.yardsAfterAttempt)&&p.yardsAfterAttempt>=0)||!Array.isArray(blocks)||!Array.isArray(events)||
   (p.result==='HANDOFF'?(!Number.isFinite(p.mesh)||p.mesh<0||p.mesh>limit||p.owner!==5):(p.mesh!==null||p.owner!==0||blocks.length||events.length)))throw Error('Invalid run replay');
  // Reuse the established pose/ball sampling and roster validation. Run possession is independent of pass events.
  const motion=createPlayTimeline({...receipt,version:2,play:{result:'PLAY DEAD',reason:p.reason,gain:p.gain,receiver:4,type:'bullet',release:null,arrival:null,owner:0}});
  const pairs=blocks.map(row=>{
   if(!Array.isArray(row)||row.some(pair=>!Array.isArray(pair)||pair.length!==2||!Number.isInteger(pair[0])||pair[0]<1||pair[0]>10||pair[0]===5||!Number.isInteger(pair[1])||pair[1]<11||pair[1]>21))throw Error('Invalid block endpoints');
   return Object.freeze(row.map(x=>Object.freeze(x.slice())));
  });
  let last=-1;const notes=events.map(e=>{
   if(!e||!Number.isFinite(e.at)||e.at<last||e.at<p.mesh-1e-8||e.at>limit+1e-8||!Number.isFinite(e.x)||!Number.isFinite(e.z)||
    (e.kind==='cut'? !Number.isFinite(e.targetX)||!Number.isFinite(e.targetZ):!['tackle','broken'].includes(e.kind)||!Number.isInteger(e.defender)||e.defender<11||e.defender>21))throw Error('Invalid run marker');
   last=e.at;return Object.freeze({...e});
  });
  const empty=Object.freeze([]);
  return Object.freeze({...motion,play:Object.freeze({...p}),events:Object.freeze(notes),possessionAt(time){
   if(!Number.isFinite(time))throw Error('Invalid possession time');
   return time>=limit-1e-9?'dead':p.mesh===null||time<p.mesh-1e-9?'qb':'offense';
  },blocksAt(time){
   if(!Number.isFinite(time))throw Error('Invalid block sample time');
   return p.mesh===null||time<p.mesh-1e-9||time>=limit-1e-9?empty:pairs[Math.floor((time-p.mesh)*60+1e-8)]||empty;
  }});
 }
 function demoRunInput(concept,dir,seed=443011){
  const schemes={'INSIDE ZONE':{gap:2.65,width:2.65,read:.68,stretch:0},'OUTSIDE ZONE':{gap:6.5,width:3.5,read:.78,stretch:1},POWER:{gap:3.8,width:1.8,read:.85,stretch:0},COUNTER:{gap:4.8,width:2.4,read:.92,stretch:0}};
  if(!Object.hasOwn(schemes,concept)||![-1,1].includes(dir))throw Error('Invalid run demo');
  const input=demoInput(0,seed);
  return {...input,passStyle:'rpo',calledRun:{name:concept,...schemes[concept],dir}};
 }
 function demoInput(direction=0,seed=443011){
  if(![-1,0,1].includes(direction)||!Number.isSafeInteger(seed)||seed<0)throw Error('Invalid demo configuration');
  return {s:['ROLL','2nd',8,40,3.4,'Cover 3',[[[-23,0],[-23,20]],[[-10,-1.5],[-10,8],[1,8]],[[8,-1.5],[8,10]],[[23,0],[23,12]],[[4,-5],[4,0],[10,2]]],[[-18,5],[-8,5],[0,5],[8,5],[-18,15],[0,15],[18,15]]],scenarioInfo:{variant:0,rush:4,...(direction?{playerRollout:true}:{})},seedPlay:seed,hot:{},eyes:[],extended:!!direction,ex:direction?1.5:0,side:direction,mir:1,preState:null,motionLog:[],difficulty:1.13,selectedQB:'QB',PROFILES:{QB:[2.8,15,8,0,90,1,7.2]},RECEIVERS:Array.from({length:5},()=>['WR',3,65,8,0,9.2]),protection:{slide:0,extra:0},passStyle:'standard',calledRun:null,aud:0,protectionChanged:false,blockRatings:Array(5).fill(.15),opponentPressure:1,campaign:false};
 }
 function project(x,z,width,height){
  const scale=Math.min((width-12)/(160/3),(height-12)/52);
  return {x:width/2+x*scale,y:height/2+(15-z)*scale,scale};
 }
 const api={createTimeline,createPlayTimeline,createRunTimeline,demoInput,demoRunInput,project};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2=api;
})(typeof window!=='undefined'?window:globalThis);
