'use strict';
// Offline, private-data-only motion expert. Predict velocity at t+0.2s using observations at or before t.
// This is not a validated live policy. No raw coordinates or player identifiers in model output.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const features=['bias','vx','vz','ax','az','elapsed','x','z','opponentDx','opponentDz','opponentVx','opponentVz','qbDx','qbDz','man','deep'];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function role(p){return /^(CB|DB)$/.test(p)?'CB':/^(S|FS|SS)$/.test(p)?'S':/^(LB|ILB|OLB|MLB)$/.test(p)?'LB':/^(DE|DT|NT|DL|EDGE)$/.test(p)?'DL':/^(C|G|T|OG|OT|OL)$/.test(p)?'OL':/^(WR|TE|RB|FB|QB)$/.test(p)?p:null}
function examples(rows){
 const out=[],seen=new Set();
 for(const row of rows){
  const t=row.tracking,match=String(row.id||'').match(/^BDB2025:(\d+):(\d+)$/),rush=row.rush;
  if(!match||seen.has(row.id)||t?.hz!==10||!Array.isArray(t.positions)||t.positions.length!==22||!Array.isArray(t.frames)||!t.frames.every(f=>Array.isArray(f)&&f.length===44&&f.every(Number.isFinite))||!Number.isInteger(rush)||rush<2||rush>7)continue;
  seen.add(row.id);
  const f=t.frames,point=(j,k)=>[f[j][k*2],f[j][k*2+1]],vel=(j,k)=>{const a=point(j,k),b=point(j-1,k);return [(a[0]-b[0])*10,(a[1]-b[1])*10]},man=/^(Cover 0 blitz|Cover 1|Cover 2 Man)$/.test(row.coverage),deepCount=({'Cover 1':1,'Cover 2':2,'Cover 2 Man':2,'Cover 3':3,'Cover 4':4,'Cover 6':3,'Cover 9':3})[row.coverage]||0;
  for(let j=2;j+2<f.length;j+=2)for(let k=0;k<22;k++){
   const pos=role(t.positions[k]);if(!pos)continue;
   const p=point(j,k),v=vel(j,k),previous=vel(j-1,k),target=point(j+2,k),y=[(target[0]-p[0])*5,(target[1]-p[1])*5];
   if(Math.hypot(...v)>13||Math.hypot(...y)>13)continue;
   const opponents=k<11?Array.from({length:11},(_,i)=>i+11):Array.from({length:11},(_,i)=>i);
   let near=opponents.reduce((best,i)=>Math.hypot(...point(j,i).map((x,l)=>x-p[l]))<Math.hypot(...point(j,best).map((x,l)=>x-p[l]))?i:best,opponents[0]);
   const q=point(j,near),ov=vel(j,near),qb=point(j,0),x=[1,v[0]/10,v[1]/10,clamp((v[0]-previous[0])/4,-3,3),clamp((v[1]-previous[1])/4,-3,3),j/40,p[0]/26,p[1]/40,(q[0]-p[0])/26,(q[1]-p[1])/30,ov[0]/10,ov[1]/10,(qb[0]-p[0])/26,(qb[1]-p[1])/40,+man,+(k>=22-deepCount)];
   out.push({game:match[1],role:pos,x,y,baseline:v});
  }
 }
 return out;
}
function fit(rows){
 const n=features.length,A=Array.from({length:n},()=>Array(n+2).fill(0));
 for(const r of rows)for(let i=0;i<n;i++){for(let j=0;j<n;j++)A[i][j]+=r.x[i]*r.x[j];A[i][n]+=r.x[i]*r.y[0];A[i][n+1]+=r.x[i]*r.y[1];}
 for(let i=0;i<n;i++)A[i][i]+=i?Math.max(.01,rows.length*.002):.001;
 for(let i=0;i<n;i++){
  let p=i;for(let j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;
  [A[i],A[p]]=[A[p],A[i]];const d=A[i][i];if(Math.abs(d)<1e-12)throw Error('Singular fit');for(let j=i;j<n+2;j++)A[i][j]/=d;
  for(let k=0;k<n;k++)if(k!==i){const d=A[k][i];for(let j=i;j<n+2;j++)A[k][j]-=d*A[i][j];}
 }
 return [A.map(a=>a[n]),A.map(a=>a[n+1])];
}
function predict(w,x){return w.map(a=>a.reduce((s,v,i)=>s+v*x[i],0))}
function train(rows,options={}){
 const data=examples(rows),games=[...new Set(data.map(r=>r.game))].sort(),minGames=options.minGames??5,minTrain=options.minTrain??500,minTest=options.minTest??100;
 if(games.length<minGames)throw Error('Need at least '+minGames+' distinct games; no training claim');
 const split=Math.max(1,Math.floor(games.length*.8)),trainGames=new Set(games.slice(0,split)),testGames=new Set(games.slice(split)),models={};
 for(const pos of [...new Set(data.map(r=>r.role))]){
  const a=data.filter(r=>r.role===pos&&trainGames.has(r.game)),b=data.filter(r=>r.role===pos&&testGames.has(r.game));
  if(a.length<minTrain||b.length<minTest){models[pos]={status:'insufficient',trainN:a.length,testN:b.length};continue;}
  const weights=fit(a),rmse=fn=>Math.sqrt(b.reduce((s,r)=>{const p=fn(r);return s+(p[0]-r.y[0])**2+(p[1]-r.y[1])**2},0)/b.length);
  const model=rmse(r=>predict(weights,r.x)),baseline=rmse(r=>r.baseline);models[pos]={status:model<baseline?'passed-baseline':'failed-baseline',trainN:a.length,testN:b.length,modelRMSE:model,constantVelocityRMSE:baseline,weights};
 }
 return {schema:1,kind:'ridge-motion-expert',horizonSeconds:.2,features,trainGames:[...trainGames],testGames:[...testGames],models,shadowOnly:true,limitations:['Game-separated chronological split by game ID.','Nearest opponent is a geometric proxy, not a charted matchup.','Predicts short-horizon motion, not tactical intent or causal position skill.','No post-release or run data in this passing-only importer.','Synthetic tests do not constitute NFL validation.']};
}
async function readCSV(file,callback){
 let stream=fs.createReadStream(file);if(file.endsWith('.gz'))stream=stream.pipe(zlib.createGunzip());stream.setEncoding('utf8');
 let field='',row=[],header=null,quoted=false,pending=false,skipLF=false;
 const end=()=>{row.push(field);field='';if(!header){header=row;header[0]=header[0].replace(/^\uFEFF/,'')}else if(row.length===header.length)callback(row,header);else if(row.some(Boolean))throw Error('CSV column mismatch in '+file);row=[]};
 for await(const chunk of stream)for(const ch of chunk){
  if(skipLF){skipLF=false;if(ch==='\n')continue}
  if(quoted){if(pending){if(ch==='"'){field+='"';pending=false;continue}quoted=false;pending=false}else{if(ch==='"')pending=true;else field+=ch;continue}}
  if(ch==='"'&&!field){quoted=true;continue}if(ch===','){row.push(field);field='';continue}if(ch==='\r'||ch==='\n'){end();skipLF=ch==='\r';continue}field+=ch;
 }
 if(quoted&&!pending)throw Error('Unclosed CSV quote');if(field||row.length)end();
}
async function importFolder(dir){
 require('../bdb-tracking.js');const builder=globalThis.PGBDB.builder(),find=n=>[n,n+'.gz'].map(x=>path.join(dir,x)).find(x=>fs.existsSync(x));
 for(const [file,fn] of [['games.csv',builder.game],['players.csv',builder.player],['plays.csv',builder.play],['player_play.csv',builder.playerPlay]]){const p=find(file);if(!p)throw Error('Missing '+file);await readCSV(p,fn)}
 const tracking=fs.readdirSync(dir).filter(x=>/^tracking_week_[1-9]\.csv(\.gz)?$/.test(x)).sort();if(!tracking.length)throw Error('No tracking files');
 for(const file of tracking)await readCSV(path.join(dir,file),builder.track);
 return builder.result();
}
module.exports={examples,fit,predict,train,readCSV,importFolder};
if(require.main===module)(async()=>{const dir=process.argv[2];if(!dir)throw Error('Usage: node scripts/train_tracking_experts.cjs <private BDB 2025 CSV folder>');const {rows,stats}=await importFolder(dir);const model=train(rows);console.log(JSON.stringify({...model,importStats:stats},null,2))})().catch(e=>{console.error(e.message);process.exitCode=1});
