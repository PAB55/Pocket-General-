'use strict';
(function(scope){
 const downs=['','1st','2nd','3rd','4th'];
 const runs=Object.freeze(['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER']);
 const distance=spot=>Math.min(10,100-spot);
 const deck=[
  ['MESH','Cover 3',0,['hitch','cross','cross','corner','check']],
  ['SMASH','Cover 2',2,['hitch','corner','seam','hitch','check']],
  ['STICK','Cover 1',0,['go','stick','out','slant','flat']],
  ['VERTICALS','Cover 4',0,['go','seam','seam','go','check']],
  ['FLOOD','Cover 3',2,['hitch','corner','cross','go','flat']],
  ['DAGGER','Cover 2',0,['dig','seam','dig','go','check']]
 ];
 const layouts={
  'Cover 3':[[-20,6],[-7,9],[7,9],[20,6],[-20,25],[0,28],[20,25]],
  'Cover 2':[[-21,6],[-10,9],[0,10],[10,9],[21,6],[-14,26],[14,26]],
  'Cover 1':[[-22,4],[-9,5],[9,5],[22,4],[4,4],[0,11],[0,28]],
  'Cover 4':[[-16,7],[0,10],[16,7],[-20,27],[-7,27],[7,27],[20,27]]
 };
 const start=()=>Object.freeze({spot:35,down:1,need:10,plays:0,ending:null,last:null});
 const valid=d=>d&&Number.isInteger(d.spot)&&d.spot>0&&d.spot<100&&Number.isInteger(d.down)&&d.down>=1&&d.down<=4&&Number.isInteger(d.need)&&d.need>=1&&d.need<=100-d.spot&&Number.isInteger(d.plays)&&d.plays>=0;
 const concept=d=>deck[d.plays%deck.length][0];
 function after(d,play){
  if(!valid(d)||d.ending)throw Error('Invalid drive state');
  if(!play||!['COMPLETE','INCOMPLETE','INTERCEPTION','SACK','HANDOFF','PLAY DEAD','THROW AWAY'].includes(play.result)||!Number.isFinite(play.gain))throw Error('Invalid drive play');
  const result=play.result,advanced=['COMPLETE','SACK','HANDOFF'].includes(result),gain=advanced?Math.round(play.gain):0,next=d.spot+gain;
  let ending=null,spot=d.spot,down=d.down,need=d.need;
  if(result==='INTERCEPTION')ending='INTERCEPTION';
  else if(next>=100&&(result==='COMPLETE'||result==='HANDOFF'))ending='TOUCHDOWN';
  else if(next<=0&&advanced)ending='SAFETY';
  else if(gain>=d.need){spot=next;down=1;need=distance(spot);}
  else if(d.down===4){spot=Math.max(1,next);ending='TURNOVER ON DOWNS';}
  else {spot=Math.max(1,next);down=d.down+1;need=Math.min(100-spot,d.need-gain);}
  return Object.freeze({spot,down,need,plays:d.plays+1,ending,last:Object.freeze({result,gain})});
 }
 function route(name,x,i,room){
  const z=i===4?-5:i===1||i===2?-1.5:0,side=x<0?-1:1,inward=-side;
  const options={
   go:[[x,7],[x,23],[x,43]],seam:[[x+inward,6],[x+inward,21],[x+inward,39]],
   hitch:[[x,6],[x,4.8]],stick:[[x,5],[x-inward*1.5,4.7]],cross:[[x,i===2?5:3.5],[x+inward*14,i===2?6:4.5],[x+inward*29,i===2?8:6]],
   corner:[[x,8],[x+side*6,16],[side*25,22]],dig:[[x,13],[x+inward*12,13],[x+inward*26,13]],
   out:[[x,5],[side*25,5]],slant:[[x,3],[x+inward*9,8]],check:[[x,-2],[x+side*3,1],[x+side*5,2]],flat:[[x+side*5,-2],[x+side*12,1],[side*25,2]]
  };
  const result=[[x,z]];
  for(const [a,b] of options[name]){const p=[Math.max(-25.5,Math.min(25.5,a)),Math.min(room+6,b)],last=result.at(-1);if(Math.hypot(p[0]-last[0],p[1]-last[1])>.05)result.push(p);}
  return result;
 }
 function input(d,demo){
  if(!valid(d)||d.ending)throw Error('Cannot build next drive snap');
  const row=deck[d.plays%deck.length],[name,coverage,variant,names]=row;
  const base=demo(0,443011+d.plays*997),room=100-d.spot;
  return {...base,s:[name,downs[d.down],d.need,d.spot,3.4,coverage,
   names.map((r,i)=>route(r,[-22,-9,9,22,4][i],i,room)),layouts[coverage].map(p=>p.slice()),''],
   scenarioInfo:{...base.scenarioInfo,rush:4,variant}};
 }
 function runInput(d,name,direction,demo,demoRun){
  if(!runs.includes(name)||![-1,1].includes(direction))throw Error('Invalid designed run');
  const base=input(d,demo),run=demoRun(name,direction,base.seedPlay);
  return {...base,s:[name,...base.s.slice(1)],passStyle:run.passStyle,calledRun:{...run.calledRun}};
 }
 const describe=d=>downs[d.down]+' & '+d.need+' · '+(d.spot<50?'OWN '+d.spot:d.spot===50?'50':'OPP '+(100-d.spot));
 const api={after,input,runInput,runs,start,concept,describe};
 if(typeof module!=='undefined')module.exports=api;else scope.PGEngine2QBDrive=api;
})(typeof window!=='undefined'?window:globalThis);
