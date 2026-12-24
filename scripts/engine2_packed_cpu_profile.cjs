'use strict';
const {performance}=require('node:perf_hooks'),fs=require('node:fs');
const {createIndexedWriter,createPackedIndexedWriter}=require('../engine/helmet-gpu');
const frames=JSON.parse(fs.readFileSync(process.argv[2]||'/tmp/pg-packed-faces.json'));
const arms=[['indexed',createIndexedWriter()],['packed',createPackedIndexedWriter()]];
const rows={indexed:[],packed:[]};
for(let rep=-20;rep<60;rep++){
 for(const f of frames){
  for(const [key,writer] of (rep%2?[...arms].reverse():arms)){
   const at=performance.now(); writer.reset();if(!writer.append(f,1,160))throw Error('mesh');writer.data();writer.indices();const took=performance.now()-at;
   if(rep>=0)rows[key].push(took);
  }
 }
}
console.log(JSON.stringify(Object.fromEntries(Object.entries(rows).map(([k,v])=>{v.sort((a,b)=>a-b);return [k,{n:v.length,p50:v[Math.ceil(v.length*.5)-1],p95:v[Math.ceil(v.length*.95)-1]}]})),null,2));
