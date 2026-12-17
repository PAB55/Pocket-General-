'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const fn=name=>{
 const match=html.match(new RegExp('^function '+name+'\\([^\\n]*?\\)\\{(?:[^\\n]*?\\}$|[^]*?^\\})','m'));
 assert(match,name);return match[0];
};
const policy=new Function('mode','timing','elite','layout',`
 const $=id=>({value:id==='vthrowtiming'?timing:layout}),eliteMode=()=>mode==='daily'&&elite;
 `+['continuousQBMode','directThrowMode','focusPlay'].map(fn).join('\n')+
 ';return [directThrowMode(),continuousQBMode(),focusPlay()];');
assert.deepEqual(policy('cover2practice','freeze',false,'focus'),[false,false,true]);
assert.deepEqual(policy('cover2practice','continuous',false,'focus'),[true,true,true]);
assert.deepEqual(policy('season','continuous',false,'full'),[true,true,false]);
assert.deepEqual(policy('daily','continuous',false,'focus'),[false,false,true]);
assert.deepEqual(policy('daily','freeze',true,'focus'),[true,false,false]);
const action=new Function('flow',`
 let phase='live',pendingRunMesh=null,pick=-1,t=.04,release=0,limit=2.8,physicsPending=false,helmet=false,ids=['X','H','Y','Z','RB'],raf=0;
 let snapExchange={at:.30},pendingSnapAction=null,log=[];
 const manualQBLocked=()=>flow==='coach',isBlocker=()=>false,pocketClosed=()=>t>=limit,closePocket=()=>{phase='post';log.push('closed')},availableReceiver=()=>true,
 directThrowMode=()=>true,sync=()=>{},refreshReceiverSelection=()=>{},msg=()=>{},safeHistory=String,receiverDisplayName=i=>ids[i],draw=()=>{},
 cancelAnimationFrame=()=>{},throwBall=type=>{log.push({type,release,pick});phase='flight'};
 `+['queueSnapAction','dispatchSnapAction','choose','releaseSelected'].map(fn).join('\n')+`
 choose(0);releaseSelected('bullet');
 if(flow==='change'){choose(1);t=.30;dispatchSnapAction();t=.52;releaseSelected('touch');}
 else if(flow==='expire'){t=2.9;releaseSelected('touch');}
 else{t=.30;dispatchSnapAction();dispatchSnapAction();}
 return {log,phase,pick};`);
assert.deepEqual(action('early'),{log:[{type:'bullet',release:.30,pick:0}],phase:'flight',pick:0});
assert.deepEqual(action('change'),{log:[{type:'touch',release:.52,pick:1}],phase:'flight',pick:1});
assert.deepEqual(action('expire'),{log:['closed'],phase:'post',pick:0});
assert.deepEqual(action('coach'),{log:[],phase:'live',pick:-1});
console.log({layoutAndDailyCases:5,earlyReleaseQueued:true,retargetCancelsOldInput:true,lateReleaseCannotBypassSack:true,cpuQBUnaffected:true});
