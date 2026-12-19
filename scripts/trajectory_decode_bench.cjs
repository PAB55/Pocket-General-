const assert=require('node:assert/strict');
const fs=require('node:fs'),{performance}=require('node:perf_hooks');
const {calculateSimulation,packSimulation}=require('../engine/simulation-worker.js');
function decoder(file){
 const raw=fs.readFileSync(file,'utf8'),a=raw.indexOf('function unpackTrajectory('),b=raw.indexOf('function settlePreShift',a);
 assert(a>=0&&b>a);
 return Function('MAX_LIVE','P',raw.slice(a,b)+'\nreturn unpackTrajectory;')(8,(x,z)=>({x,z}));
}
const old=decoder(process.argv[2]),next=decoder(require('node:path').resolve(__dirname,'../index.html'));
const calls=require('node:fs').readFileSync(require.resolve('./seeded_motion_bench.cjs'),'utf8');
const fixtures=Function(calls.slice(calls.indexOf('const base='),calls.indexOf('let equal='))+'\nreturn fixtures;')();
const packed=fixtures.map(f=>packSimulation(calculateSimulation(f)));
for(const p of packed)assert.deepEqual(next(p),old(p));
const bad=[undefined,null,...[
 {frames:[1,2]}, {frames:new Float32Array(packed[0].frames)}, {counts:[]},
 {counts:[5,7,4,0]}, {counts:[5,7,4,12]}, {counts:[5,7,4,4.5]},
 {length:720}, {limit:8.01}, {limit:0}, {limit:NaN}, {contactTime:.1},
 {contactRusher:-1}, {contactRusher:4.4}, {contactRusher:4},
 {contactTime:null,contactRusher:0}
].map(part=>({...packed[0],...part}))];
for(const idx of [0,53,packed[0].frames.length-1])for(const n of [Infinity,-Infinity,NaN]){
 const frames=packed[0].frames.slice();frames[idx]=n;bad.push({...packed[0],frames});
}
for(const p of bad){assert.equal(old(p),null);assert.equal(next(p),null);}
const arms=[old,next],times=[];
for(let i=0;i<128;i++)for(const arm of arms)arm(packed[i%packed.length]);
for(let i=0;i<512;i++){
 const row=[];
 for(const a of (i+Math.floor(i/packed.length))%2?[1,0]:[0,1]){
  const t=performance.now();
  const s=arms[a](packed[i%packed.length]);
  row[a]=performance.now()-t;
  assert.equal(s.sim.length,721);
 }
 times.push(row);
}
const q=(v,p)=>v.sort((x,y)=>x-y)[Math.floor(p*(v.length-1))];
console.log(JSON.stringify({fixtures:packed.length,frames:packed.length*721,rejected:bad.length,pairs:times.length,
 p50:[0,1].map(a=>q(times.map(r=>r[a]),.50)),
 p95:[0,1].map(a=>q(times.map(r=>r[a]),.95)),
 pairedMedianSavedMs:q(times.map(r=>r[0]-r[1]),.50)}));
