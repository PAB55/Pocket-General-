'use strict';
const assert=require('node:assert/strict');
const base=process.argv[2],cand=process.argv[3]||require('node:path').resolve(__dirname,'..'),A=require(base+'/engine/simulation-worker'),B=require(cand+'/engine/simulation-worker'),T=require(base+'/engine/engine2-timeline'),rows=[]
const q=(r,t,i)=>[r.positions[t*44+2*i],r.positions[t*44+2*i+1]],dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const audit=r=>{if(r.play.mesh===null)return {failed:true,gain:r.play.gain};const m=Math.round(r.play.mesh*r.hz),n=r.positions.length/44;if(m<1||m+1>=n)return{failed:false,gain:r.play.gain,mesh:r.play.mesh,short:true}
 const v=(j,i)=>[(q(r,j,i)[0]-q(r,j-1,i)[0])*r.hz,(q(r,j,i)[1]-q(r,j-1,i)[1])*r.hz]
 const a=v(m,5),b=v(m+1,5),qa=v(m,0),qb=v(m+1,0);let nearest=Infinity;for(let j=m+1;j<n;j++)nearest=Math.min(nearest,dist(q(r,j,0),q(r,j,5)));
 return{failed:false,gain:r.play.gain,mesh:r.play.mesh,rbIncoming:a,rbNext:b,rbDelta:dist(a,b),qbIncoming:qa,qbNext:qb,qbDelta:dist(qa,qb),meshDistance:dist(q(r,m,0),q(r,m,5)),minPostSeparation:nearest}}
for(let i=0;i<24;i++)for(const name of ['INSIDE ZONE','OUTSIDE ZONE','POWER','COUNTER'])for(const dir of [-1,1])for(const mirror of [-1,1]){
 const v=T.demoRunInput(name,dir,832711+i);v.mir=mirror
 const a=A.calculateSimulation(v,{kind:'render-run-timeline'}),b=B.calculateSimulation(v,{kind:'render-run-timeline'})
 if(dir*mirror===1||name!=='COUNTER')assert.deepEqual(a,b,'Unaffected run changed');
 const result=audit(b);assert(!result.failed);
 if(dir*mirror===-1&&name==='COUNTER'){assert((q(b,7,5)[0]-q(b,0,5)[0])*dir<0);assert((q(a,7,5)[0]-q(a,0,5)[0])*dir>0);}
 if(dir*mirror===-1){assert(result.meshDistance<=1.25001);assert(result.minPostSeparation>=.72);assert(result.rbDelta<=13/60+1e-4);assert(result.qbDelta<=9/60+1e-4);}
 rows.push({i,name,dir,mirror,a:audit(a),b:result})
}
const sum=(key)=>{const r=rows.map(x=>x[key]),v=r.filter(x=>x.rbDelta!==undefined);return {n:r.length,failed:r.filter(x=>x.failed).length,meanGain:r.reduce((s,x)=>s+x.gain,0)/r.length,rbDeltaMax:Math.max(...v.map(x=>x.rbDelta)),qbDeltaMax:Math.max(...v.map(x=>x.qbDelta)),meanRbForward:v.reduce((s,x)=>s+x.rbIncoming[1],0)/v.length,overlap:v.filter(x=>x.minPostSeparation<.72).length,meshDistanceMax:Math.max(...v.map(x=>x.meshDistance))}}
console.log(JSON.stringify({base:sum('a'),candidate:sum('b'),unaffectedExact:336,crossFaceCounterFalseStep:48,crossFacePhysicalBounds:192},null,2))
