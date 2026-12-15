'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const a=s.split('\n'),get=n=>{const i=a.findIndex(l=>l.startsWith('function '+n+'('));if(i<0)throw Error(n);return a[i].endsWith('}')?a[i]:a.slice(i,a.findIndex((l,j)=>j>i&&l==='}')+1).join('\n')};
 const move=new Function('const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),DT=1/60,s=[0,0,0,25],goal=()=>75;'+get('move')+';return move')();
 let p={x:0,z:0,vx:9,vz:0};move(p,{x:30,z:0},3.8,15);assert(Math.abs(p.vx-8.75)<1e-9);
 let prev=p.vx;for(let i=0;i<40;i++){move(p,{x:30,z:0},3.8,15);assert(Math.abs(p.vx-prev)<=.25000001);prev=p.vx;}assert(Math.abs(p.vx-3.8)<1e-9);
 p={x:0,z:0,vx:8,vz:0};move(p,{x:0,z:20},4,12);assert(Math.hypot(p.vx-8,p.vz)<=.20000001);
 const build=new Function('initial','receiver','const log=[];let phase=initial;const recoverGameplay=e=>{throw e};'+get('bindGameButton')+`;const listeners={},b={disabled:false,isConnected:true,dataset:receiver?{receiver:'2'}:{},addEventListener(n,f){listeners[n]=f}};bindGameButton(b,()=>log.push('action'));const event=(x=0)=>({pointerId:1,isPrimary:true,button:0,clientX:x,clientY:0,detail:1,preventDefault(){}});return {log,b,listeners,event,setPhase:v=>phase=v};`);
 let k=build('pre',false);k.listeners.pointerdown(k.event());k.listeners.pointerup(k.event());k.b.onclick(k.event());assert.equal(k.log.length,1);k.listeners.keydown({key:'Enter'});k.b.onclick({...k.event(),detail:0});assert.equal(k.log.length,2);
 k=build('choose',false);k.listeners.pointerdown(k.event());k.listeners.pointerup(k.event(30));k.b.onclick(k.event());assert.equal(k.log.length,0);
 k=build('live',true);k.listeners.pointerdown(k.event());k.listeners.pointerup(k.event());k.b.onclick(k.event());assert.equal(k.log.length,1);
 k=build('post',false);k.listeners.pointerdown(k.event());k.listeners.pointercancel();k.b.onclick(k.event());assert.equal(k.log.length,0);
 k=build('pre',false);k.listeners.pointerdown(k.event());k.setPhase('post');k.listeners.pointerup(k.event());assert.equal(k.log.length,0);
 assert.equal((s.match(/simulation-worker\.js\?v=677/g)||[]).length,2);
 return {passed:true,physicalDeceleration:true,turnAccelerationBound:true,pointerCases:6,workerCacheVersion:677};
}
module.exports=verify;if(require.main===module)console.log(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')));
