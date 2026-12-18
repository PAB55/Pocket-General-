'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const file=path.join(__dirname,'../engine/simulation-worker.js'), source=fs.readFileSync(file,'utf8'), stock=require(file);
const needle='const eye=eyes.filter(e=>e.at<=time-.2).at(-1);';
assert.equal(source.split(needle).length,2);
const audit=new Function('hook',source.replace(needle,'hook.audit(j,zone,flags,zoneBounds,sim[j]);'+needle)+'\nreturn {calculateSimulation};');
const hook={audit:null}, instrumented=audit(hook), {createLab}=require('./physics_self_play.cjs'),{createDiverseLab}=require('./diverse_physics_lab.cjs'), lab=createDiverseLab(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),stock,createLab);
const quant=(values,p)=>values.length?+values.slice().sort((a,b)=>a-b)[Math.floor((values.length-1)*p)].toFixed(2):null;
const groups={}; let checked=0;
const releases=[2.25,2.55,2.85,3.15], splits=['break-audit-2ba9','break-audit-d67c'];
for(const split of splits)for(let i=0;i<72;i++)for(const kind of ['post','corner']){
 const input=lab.input(lab.scenario(split+':'+i,true),'Cover 3'), direction=i%2?1:-1, x=direction*(15+(i%7)*.75), tip=Math.min(25.4,Math.abs(x)+6);
 input.difficulty=1.13;input.campaign=false;input.practiceCoverThree=true;input.cover3FlightPreview=true;input.mir=1;input.eyes=[];
 input.s[3]=20+i%25;
 input.s[6][0]=[[x,0],[x,10+(i%5)*1.25],[kind==='post'?-direction*10:direction*tip,39],[kind==='post'?-direction*18:direction*tip,54]];
 // Alternate a clearing inside vertical with a shallow route, without moving the outside receiver.
 input.s[6][1]=i%4>=2?[[direction*6,-1],[direction*6,20],[direction*6,47]]:[[direction*6,-1],[direction*5,5],[direction*17,5]];
 const frames=[];hook.audit=(j,z,f,b,frame)=>{frames[j]={z:[...z],f,b,frame}};
 const job={kind:'throw-probe',release:releases[Math.floor(i/4)%releases.length],diagnostics:true};
 const out=instrumented.calculateSimulation(input,job); assert.deepEqual(stock.calculateSimulation(input,job),out);checked++;
 if(!out.available)continue;
 const n=Math.floor(out.release*60+1e-4), indices=frames[n].f.flatMap((v,k)=>v?[k]:[]);
 const v=(a,b)=>[b.x-a.x,b.z-a.z], norm=a=>Math.hypot(...a);
 let cut=null;
 for(let j=27;j<=n;j++){
  const a=v(frames[j-12].frame.rx[0],frames[j-6].frame.rx[0]),b=v(frames[j-6].frame.rx[0],frames[j].frame.rx[0]);
  if(norm(a)>.35&&norm(b)>.35&&Math.abs(b[0])/norm(b)>.12&&Math.abs(a[0])/norm(a)>.12&&Math.sign(b[0])===Math.sign(a[0])&&Math.sign(b[0])===(kind==='post'?-direction:direction)){cut=j;break;}
 }
 const carrier=j=>indices.find(k=>frames[j].z[k]===0)??-1;
 const measure=j=>{const f=frames[j].frame,r=f.rx[0],ahead=indices.filter(k=>f.cv[k].z>=r.z+1).map(k=>Math.hypot(r.x-f.cv[k].x,r.z-f.cv[k].z));return ahead.length?Math.min(...ahead):null;};
 for(const c of out.candidates.filter(c=>c.receiver===0)){
  const depth=c.diagnostics.targetDepth;if(depth<30)continue;
  const key=[split,kind,cut===null?'preBreak':'postBreak',c.result==='COMPLETE'?'complete':'notComplete'].join('/');
  (groups[key]??=[]).push({depth,kind,spacing:i%4>=2?'clearout':'shallow',cut:cut!==null,
   lead:measure(n), releaseSep:c.diagnostics.releaseSeparation,
   unassigned:carrier(n)<0, carryGap:cut!==null?frames.slice(cut,n+1).filter(f=>!indices.some(k=>f.z[k]===0)).length/60:null,
   switch:cut!==null&&carrier(cut)>=0&&carrier(n)>=0&&carrier(cut)!==carrier(n)});
 }
}
const report={parity:checked,groups:Object.fromEntries(Object.entries(groups).map(([key,a])=>[key,{n:a.length,breakObserved:a.filter(x=>x.cut).length,noDeepOwnerAtRelease:a.filter(x=>x.unassigned).length,changedDeepOwnerAfterBreak:a.filter(x=>x.switch).length,medianDeepAssignmentGap:quant(a.flatMap(x=>x.carryGap===null?[]:[x.carryGap]),.5),medianAheadDefenderDistance:quant(a.flatMap(x=>x.lead===null?[]:[x.lead]),.5),noDeepDefenderAhead:a.filter(x=>x.lead===null).length,wideOpenAtRelease:a.filter(x=>x.releaseSep>=4.5).length,medianReleaseSeparation:quant(a.map(x=>x.releaseSep),.5)}]))};
console.log(JSON.stringify(report,null,2));
