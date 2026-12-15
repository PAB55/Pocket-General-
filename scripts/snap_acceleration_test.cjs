'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function verify(s){
 const get=n=>s.split('\n').find(l=>l.startsWith('function '+n+'('));
 const {snapAcceleration,move}=new Function('const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),DT=1/60;let s=[0,0,0,25];const goal=()=>75;'+get('snapAcceleration')+'\n'+get('move')+';return {snapAcceleration,move}')();
 let cases=[];
 for(const [role,max,acc,initial,duration] of [['WR',9.5,17,.42,.38],['RB',9.2,17,.55,.30],['DB',10.1,20,.55,.32],['EDGE',8.7,19,.72,.24]]){
  const p={x:0,z:0,vx:0,vz:0},baseline={...p},target={x:0,z:60};let speed=[],old=[],last=0;
  for(let k=0;k<90;k++){const t=k/60,f=snapAcceleration(t,initial,duration);assert(f>=last-1e-12&&f<=1);last=f;move(p,target,max,acc*f,0);move(baseline,target,max,acc,0);speed.push(Math.hypot(p.vx,p.vz));old.push(Math.hypot(baseline.vx,baseline.vz));}
  assert(speed[0]<old[0]&&speed[11]<old[11]);assert(Math.abs(speed[89]-max)<1e-8);assert(speed.every((v,i)=>!i||v>=speed[i-1]-1e-9));cases.push({role,oldFirstStep:old[0],firstStep:speed[0],oldAt200ms:old[11],at200ms:speed[11],topSpeed:speed[89]});
 }
 assert(s.includes("if(!scenarioInfo?.tracking)acc*=snapAcceleration"));
 return {cases};
}
module.exports=verify;if(require.main===module)console.log(JSON.stringify(verify(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')),null,2));
