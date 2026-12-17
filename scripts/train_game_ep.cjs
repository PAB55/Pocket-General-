'use strict';
// Distill published nflfastR EP using only fields the game knows at every snap.
// Fit through 2023; check 2024 and 2025 separately without selecting on them.
const fs=require('node:fs'), crypto=require('node:crypto'), readline=require('node:readline');
const {normalize,features,arcade,stats,solve}=require('./train_expected_points.cjs');
// Use the same feature indices in the training function and the runtime.
const idx=Array.from({length:42},(_,i)=>i).filter(i=>![5,6,7,8,9,37,38,41].includes(i));
const transform=r=>idx.map(i=>features(r)[i]);
const predict=(r,w)=>Math.max(-8,Math.min(8,transform(r).reduce((a,x,i)=>a+x*w[i],0)));
function fit(train){
 const n=idx.length,A=Array.from({length:n},()=>new Float64Array(n)),b=new Float64Array(n);
 for(const r of train){let x=transform(r);for(let i=0;i<n;i++){b[i]+=x[i]*r.ep;for(let j=0;j<=i;j++)A[i][j]+=x[i]*x[j];}}
 for(let i=0;i<n;i++)for(let j=0;j<i;j++)A[j][i]=A[i][j];
 return solve({A,b},.1);
}
function evaluate(rows,w,table){
 let out={};for(const [k,fn] of Object.entries({all:()=>true,late:r=>r.half<=120,redZone:r=>r.spot>=80,fourth:r=>r.down===4,backedUp:r=>r.spot<=10})){
  let n=0,m=0,b=0,h=0,bias=0;
  for(const r of rows)if(fn(r)){let ep=predict(r,w),a=arcade(r),cell=table.get(r.down+':'+(r.need<=2?0:r.need<=5?1:r.need<=10?2:3)+':'+Math.min(9,Math.floor(r.spot/10)));n++;m+=(ep-r.ep)**2;b+=(a-r.ep)**2;h+=((cell?.n>=25?cell.sum/cell.n:a)-r.ep)**2;bias+=ep-r.ep;}
  out[k]={n,rmse:Math.sqrt(m/n),arcade:Math.sqrt(b/n),bucket:Math.sqrt(h/n),bias:bias/n};
 }return out;
}
async function main(){
 const [input,output]=process.argv.slice(2);
 if(!input||!output)throw Error('Usage: train_game_ep.cjs source.jsonl output.json');
 const reader=fs.createReadStream(input),hash=crypto.createHash('sha256'),groups={train:[],validation:[],test:[]},seen=new Set();reader.on('data',c=>hash.update(c));
 for await(const line of readline.createInterface({input:reader,crlfDelay:Infinity})){
  const r=normalize(JSON.parse(line));if(!r||r.season<2018||r.season>2025)continue;
  if(seen.has(r.id)||!r.id.startsWith(r.season+'_'))throw Error('Invalid split/deduplication: '+r.id);seen.add(r.id);
  groups[r.season<=2023?'train':r.season===2024?'validation':'test'].push(r);
 }
 if(Object.values(groups).some(a=>a.length<10000))throw Error('Insufficient data');
 const w=fit(groups.train),table=stats(groups.train).table, validation=evaluate(groups.validation,w,table),test=evaluate(groups.test,w,table);
 fs.writeFileSync(output,JSON.stringify({schema:'pg-ep-game-context-v1',sourceSHA256:hash.digest('hex'),trainRows:groups.train.length,idx,weights:w,validation,test},null,2)+'\n',{flag:'wx'});
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={idx,predict};
