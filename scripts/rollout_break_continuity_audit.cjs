'use strict';
// Inspect exact position samples; no change to the production worker.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),assert=require('node:assert/strict');
const filename=require.resolve('../engine/simulation-worker.js'),raw=fs.readFileSync(filename,'utf8'),stock=require(filename);
const marker='diagnostics:{pressure,releaseSeparation:';
assert.equal(raw.split(marker).length,2);
const instrumented=new Module(filename,module);instrumented.filename=filename;instrumented.paths=Module._nodeModulePaths(path.dirname(filename));
instrumented._compile(raw.replace(marker,`diagnostics:{trace:(()=>{
 const start=Math.max(0,Math.round(at/DT)-9), f=forecast.catchAttempt;
 const n=f?Math.round(f.elapsed/DT):null;
 const pre=sim.slice(start,Math.round(at/DT)),flight=forecast.airFrames.slice(0,Math.min(forecast.airFrames.length,n===null?25:n+1));
 const frames=[...pre,...flight], key=frame=>frame.cv.concat(frame.ru);
 const last=n===null?null:flight.at(-1);
 const closest=(last?key(last):key(flight[0])).map((d,j)=>[dist(d,(last??flight[0]).rx[i]),j]).sort((a,b)=>a[0]-b[0])[0][1];
 const origin=extended?sim[Math.floor(ex/DT)]:null;
 const role=origin?rolloutRolesAt(origin,true,null)[i]??null:null;
 return {role,breakDelay:origin?scrambleBreakDelay(i,null):null,releaseFrame:pre.length,
  receiver:frames.map(f=>[f.rx[i].x,f.rx[i].z]),defender:frames.map(f=>{const d=key(f)[closest];return [d.x,d.z];})};
 })(),pressure,releaseSeparation:`),filename);
const worker=instrumented.exports;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],scale=(v,s)=>[v[0]*s,v[1]*s],norm=v=>Math.hypot(...v);
function measure(positions,releaseFrame){
 const v=positions.slice(1).map((p,i)=>scale(sub(p,positions[i]),60)),acc=[],angles=[];
 for(let i=1;i<v.length;i++){
  const a=v[i-1],b=v[i],value=norm(sub(a,b))*60,frame=i+1;
  acc.push({value,frame});
  if(Math.min(norm(a),norm(b))>=2){
   const cos=Math.min(1,Math.max(-1,(a[0]*b[0]+a[1]*b[1])/(norm(a)*norm(b))));
   angles.push(Math.acos(cos)*180/Math.PI);
  }
 }
 const max=x=>Math.max(0,...x);
 return {speed:max(v.map(norm)),acc:max(acc.map(x=>x.value)),angle:max(angles),
  atRelease:max(acc.filter(x=>Math.abs(x.frame-releaseFrame)<=1).map(x=>x.value)),
  later:max(acc.filter(x=>x.frame>releaseFrame+1).map(x=>x.value))};
}
function summary(rows){
 const quant=(v,p)=>v.length?v.sort((a,b)=>a-b)[Math.min(v.length-1,Math.ceil(v.length*p)-1)]:null;
 const report=(key)=>Object.fromEntries(['speed','acc','angle','atRelease','later'].map(k=>[k,{p95:quant(rows.map(x=>x[key][k]),.95),max:quant(rows.map(x=>x[key][k]),1)}]));
 return {n:rows.length,receiver:report('receiver'),defender:report('defender')};
}
for(const file of process.argv.slice(2)){
 const cases=JSON.parse(fs.readFileSync(file,'utf8')),groups={},picks=[];let parity=0;
 const add=(name,r)=>(groups[name]??=[]).push(r);
 for(const x of cases){
  if(x.calledRun||x.passStyle!=='standard'||x.scenarioInfo?.tracking||x.extended)continue;
  const scheme=/^Cover [01](?:\b| )|2 Man/.test(x.s[5])?'man-like':'other looks';
  const side=(Math.floor(x.snap/4)+(Number.isInteger(x.day)?x.day:0))%2===0?1:-1;
  for(const ex of [1.10,1.55])for(const delay of [.25,.55]){
   const release=+(ex+delay).toFixed(2),job={kind:'throw-probe',release,diagnostics:true};
   const p=worker.calculateSimulation(x,job);
   if(!p.available)continue;
   const r=worker.calculateSimulation({...x,extended:true,ex,side,scenarioInfo:{...x.scenarioInfo,playerRollout:true}},job);
   if(!r.available)continue;
   const strip=({diagnostics:{trace,...diagnostics},...rest})=>({...rest,diagnostics});
   if(parity<4){assert.deepEqual({...p,candidates:p.candidates.map(strip)},stock.calculateSimulation(x,job));parity++;}
   const options=new Map(r.candidates.map(a=>[a.receiver+':'+a.type,a]));
   for(const a of p.candidates){
    const b=options.get(a.receiver+':'+a.type);if(!b)continue;
    const d=a.diagnostics,e=b.diagnostics;
    if(!(Math.abs(e.releaseGap-d.releaseGap)<=.50&&Math.abs(e.releaseSeparation-d.releaseSeparation)<=.75&&Math.abs(e.targetDepth-d.targetDepth)<=1.5&&[d,e].every(y=>y.releaseGap>=2.2&&y.releaseSeparation>=3&&y.targetDepth>=0&&y.targetDepth<=18)))continue;
    const ms=q=>{const u=q.diagnostics.trace;return {receiver:measure(u.receiver,u.releaseFrame),defender:measure(u.defender,u.releaseFrame)};};
    const target=a.receiver===4?'RB':'other receivers',pocket=ms(a),roll=ms(b);
    add([scheme,target,delay,'pocket'].join(' / '),pocket);add([scheme,target,delay,'roll'].join(' / '),roll);
    if(a.result!=='INTERCEPTION'&&b.result==='INTERCEPTION'){
     picks.push({day:x.day,snap:x.snap,play:x.s[0],shell:x.s[5],ex,delay,target,type:a.type,role:e.trace.role,pocket,roll});
    }
   }
  }
 }
 console.log(JSON.stringify({file,inputs:cases.length,parity,groups:Object.fromEntries(Object.entries(groups).map(([k,rows])=>[k,summary(rows)])),picks}));
}
