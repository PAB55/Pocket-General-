'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{performance}=require('node:perf_hooks');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.html'),'utf8');
const baseline=process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):execFileSync('git',['show','479d371:index.html'],{cwd:root,encoding:'utf8'});
function mesh(src){const a=src.indexOf('function helmetMesh('),b=src.indexOf('function paintHelmetFaces(',a);assert.ok(a>=0&&b>a);return new Function(src.slice(a,b)+';return helmetMesh')();}
const old=mesh(baseline),next=mesh(source),fixtures=[];
const uniform={jersey:'#edeeff',helmet:'#00531a',edge:'#132041',trim:'#e7c896',highlight:'rgba(12,48,95,.6)',pants:'#f0c9d4'};
for(const width of [320,390])for(let cameraIdx=0;cameraIdx<30;cameraIdx++){
 const pan=(cameraIdx%5-2)*.20,camera={x:(cameraIdx%3-1)*1.4,z:-7,eye:2.15,near:.52,width,height:width===320?204:244,f:width===320?189:230,horizon:(width===320?71:85)+cameraIdx%9,sin:Math.sin(pan),cos:Math.cos(pan)};
 for(let i=0;i<22;i++){
  const p={x:(i%7-3)*1.72,z:i<4?-6.95+i*.24:Math.floor(i/4)*3.7+cameraIdx*.052};
  const pose={pace:i%6,run:i%6/5,plant:i%4/4,cycle:cameraIdx+i*.2,heading:{x:.2-i*.03,z:i%3?1:-1},engaged:i%4===1,carry:i%8===3,catchBlend:i%6===4?.6:0,tackle:i%8===7?.72:0,contact:i%4===1?{x:p.x+1.24,z:p.z+.91}:null};
  fixtures.push([p,pose,i%5===0?null:uniform,i%2===0,i%3===1,camera]);
 }
}
let faces=0,nonempty=0;
for(const x of fixtures){
 const a=old(...x),b=next(...x);
 assert.deepEqual(b,a,'Helmet face position, clipping, color or order changed');
 faces+=b.length;nonempty+=Number(b.length>0);
}
assert.ok(nonempty>350&&faces>12000);
for(let i=0;i<3;i++)for(const x of fixtures){old(...x);next(...x);}
const results={before:[],after:[]};
for(let i=0;i<18;i++)for(const [k,fn] of i%2?[['after',next],['before',old]]:[['before',old],['after',next]]){
 const start=performance.now();for(const x of fixtures)fn(...x);results[k].push(performance.now()-start);
}
const summary=a=>{a.sort((x,y)=>x-y);return {p50:+a[8].toFixed(2),p95:+a[17].toFixed(2)};};
console.log(JSON.stringify({poses:fixtures.length,nonempty,faces,identical:true,cpuBatchMs:{before:summary(results.before),after:summary(results.after)}},null,2));
