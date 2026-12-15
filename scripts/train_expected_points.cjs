'use strict';
// Offline reference-EP distillation; does not activate a game reward model.
const FEATURES_VERSION='pg-ep-reference-ridge-v1';
const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
const number=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()!==''?Number(v):NaN;
function normalize(r){
 const [season,down,need,spot,half,offTO,defTO,ep,qtr]=['season','down','ydstogo','yardline_100','half_seconds_remaining','posteam_timeouts_remaining','defteam_timeouts_remaining','ep','qtr'].map(k=>number(r[k]));
 if(!['pass','run','punt','field_goal','qb_kneel','qb_spike'].includes(r.play_type)||!r.game_id||r.play_id==null||!['REG','POST'].includes(r.season_type)||!r.posteam||!r.home_team||!['open','closed','outdoors','dome','retractable'].includes(r.roof))return null;
 if(![season,down,need,spot,half,offTO,defTO,ep,qtr].every(Number.isFinite)||!Number.isInteger(season)||!Number.isInteger(down)||down<1||down>4||!Number.isInteger(qtr)||qtr<1||qtr>4||spot<1||spot>99||need<1||need>spot||half<0||half>1800||![offTO,defTO].every(v=>Number.isInteger(v)&&v>=0&&v<=3)||Math.abs(ep)>8)return null;
 return {id:r.game_id+':'+r.play_id,season,down,need,spot:100-spot,half,offTO,defTO,home:Number(r.posteam===r.home_team),indoor:Number(['closed','dome'].includes(r.roof)),retractable:Number(r.roof==='retractable'),ep};
}
function features(r){
 const p=r.spot/100,d=Math.log1p(r.need)/Math.log(101),t=Math.log1p(r.half)/Math.log(1801),late=1-Math.min(1,r.half/180),o=r.offTO/3,v=r.defTO/3;
 const down=[2,3,4].map(k=>Number(r.down===k));
 return [1,p,d,t,late,o,v,r.home,r.indoor,r.retractable,...down,
 ...[.1,.2,.4,.6,.8,.9].map(k=>Math.max(0,p-k)),
 ...[.1,.25,.45].map(k=>Math.max(0,d-k)),
 ...[.2,.5,.8].map(k=>Math.max(0,t-k)),
 ...down.flatMap(x=>[x*p,x*d,x*late]),
 p*d,p*late,d*late,o*late,v*late,p*t,Number(r.need>=100-r.spot),r.indoor*p];
}
function arcade(r){return clip(-1.4+6.25*Math.pow(r.spot/100,.95)-[0,0,.40,.94,1.65][r.down]-.085*(Math.min(r.need,25)-10),-3.8,5.8);}
function key(r){return r.down+':'+(r.need<=2?0:r.need<=5?1:r.need<=10?2:3)+':'+Math.min(9,Math.floor(r.spot/10));}
function stats(rows){
 if(!rows.length)throw Error('Empty training split');
 const n=features(rows[0]).length,A=Array.from({length:n},()=>new Float64Array(n)),b=new Float64Array(n),table=new Map();
 for(const r of rows){
  const x=features(r);for(let i=0;i<n;i++){b[i]+=x[i]*r.ep;for(let j=0;j<=i;j++)A[i][j]+=x[i]*x[j];}
  const k=key(r),a=table.get(k)||{n:0,sum:0};a.n++;a.sum+=r.ep;table.set(k,a);
 }
 for(let i=0;i<n;i++)for(let j=0;j<i;j++)A[j][i]=A[i][j];
 return {A,b,table};
}
function solve(s,lambda){
 const n=s.b.length,a=s.A.map((row,i)=>[...row.map((v,j)=>v+(i===j&&i!==0?lambda:0)),s.b[i]]);
 for(let i=0;i<n;i++){
  let k=i;for(let j=i+1;j<n;j++)if(Math.abs(a[j][i])>Math.abs(a[k][i]))k=j;
  [a[i],a[k]]=[a[k],a[i]];const pivot=a[i][i];if(Math.abs(pivot)<1e-10)throw Error('Singular model');
  for(let j=i;j<=n;j++)a[i][j]/=pivot;
  for(let k=0;k<n;k++)if(k!==i){const f=a[k][i];for(let j=i;j<=n;j++)a[k][j]-=f*a[i][j];}
 }
 return a.map(r=>r[n]);
}
function predict(r,weights){const x=features(r);if(!Array.isArray(weights)||weights.length!==x.length||!weights.every(Number.isFinite))throw Error('Invalid model weights');return clip(x.reduce((a,v,i)=>a+v*weights[i],0),-8,8);}
function evaluate(rows,w,table){
 const groups={all:()=>true,late_half:r=>r.half<=120,red_zone:r=>r.spot>=80,fourth_down:r=>r.down===4,backed_up:r=>r.spot<=10};
 const accum=Object.fromEntries(Object.keys(groups).map(k=>[k,{n:0,model:0,arcade:0,lookup:0,bias:0}]));
 for(const r of rows){const p=predict(r,w),a=arcade(r),cell=table.get(key(r)),l=cell&&cell.n>=25?cell.sum/cell.n:a;for(const [k,fn] of Object.entries(groups))if(fn(r)){const z=accum[k];z.n++;z.model+=(p-r.ep)**2;z.arcade+=(a-r.ep)**2;z.lookup+=(l-r.ep)**2;z.bias+=p-r.ep;}}
 return Object.fromEntries(Object.entries(accum).map(([k,z])=>[k,{n:z.n,rmse:z.n?Math.sqrt(z.model/z.n):null,arcadeRMSE:z.n?Math.sqrt(z.arcade/z.n):null,lookupRMSE:z.n?Math.sqrt(z.lookup/z.n):null,bias:z.n?z.bias/z.n:null}]));
}
function train(raw,{trainEnd=2023,validationYear=2024,testYear=2025,minRows=10000,minGroup=200}={}){
 if(![trainEnd,validationYear,testYear].every(Number.isInteger)||!(trainEnd<validationYear&&validationYear<testYear))throw Error('Non-chronological split');
 const sets={train:[],validation:[],test:[]},seen=new Set();let rejected=0,duplicates=0;
 for(const row of raw){const r=normalize(row);if(!r){rejected++;continue;}if(seen.has(r.id))throw Error('Duplicate game/play: '+r.id);seen.add(r.id);if(r.season<=trainEnd)sets.train.push(r);else if(r.season===validationYear)sets.validation.push(r);else if(r.season===testYear)sets.test.push(r);}
 for(const [k,v] of Object.entries(sets))if(v.length<minRows)throw Error(k+' split too small: '+v.length);
 const games=rows=>new Set(rows.map(r=>r.id.split(':')[0])),g=games(sets.train);for(const x of games(sets.validation)){if(g.has(x))throw Error('Game leakage');g.add(x);}for(const x of games(sets.test))if(g.has(x))throw Error('Game leakage');
 const s=stats(sets.train),candidates=[.1,1,10,100].map(lambda=>{const weights=solve(s,lambda),validation=evaluate(sets.validation,weights,s.table);return {lambda,weights,validation};}).sort((a,b)=>a.validation.all.rmse-b.validation.all.rmse);
 const best=candidates[0],test=evaluate(sets.test,best.weights,s.table);
 const failures=[];
 if(!(test.all.rmse<=.95*Math.min(test.all.arcadeRMSE,test.all.lookupRMSE)))failures.push('Test RMSE must improve >=5% over both baselines');
 for(const [k,v] of Object.entries(test)){if(v.n<minGroup)failures.push(k+' coverage');else if(Math.abs(v.bias)>.35||v.rmse>v.arcadeRMSE*1.05||v.rmse>v.lookupRMSE*1.05)failures.push(k+' error/bias');}
 return {schema:FEATURES_VERSION,target:'nflfastR pre-play ep reference (not realized scoring)',releaseEligible:false,referenceGatePassed:failures.length===0,failures,split:{trainEnd,validationYear,testYear,counts:Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,v.length])),rejected},lambda:best.lambda,weights:best.weights,validation:best.validation,test,validationCandidates:candidates.map(c=>({lambda:c.lambda,rmse:c.validation.all.rmse}))};
}
module.exports={normalize,features,arcade,stats,solve,predict,evaluate,train};
if(require.main===module){
 const fs=require('node:fs'),crypto=require('node:crypto'),readline=require('node:readline'),zlib=require('node:zlib');
 (async()=>{const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Usage: node scripts/train_expected_points.cjs compact-pbp.jsonl[.gz] report.json');
 const file=fs.createReadStream(input),hash=crypto.createHash('sha256');file.on('data',chunk=>hash.update(chunk));const stream=input.endsWith('.gz')?file.pipe(zlib.createGunzip()):file;const rows=[];for await(const line of readline.createInterface({input:stream,crlfDelay:Infinity}))if(line.trim())rows.push(JSON.parse(line));
 const report=train(rows);report.inputSHA256=hash.digest('hex');fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({referenceGatePassed:report.referenceGatePassed,releaseEligible:report.releaseEligible,failures:report.failures,test:report.test},null,2));if(!report.referenceGatePassed)process.exitCode=2;
 })().catch(e=>{console.error(e);process.exitCode=1;});
}
