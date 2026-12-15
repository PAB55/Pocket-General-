'use strict';
// Small supervised model. Predicts chart-description deep/short label conditional on an attempt.
const fs=require('node:fs'),path=require('node:path');
const teams='ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' ');
const features=['bias','down2','down3','down4','need','needLong','fieldPosition','redZone','shotgun','noHuddle','trailing','leading','lateHalf','lateTrailing',...teams.map(x=>'off_'+x)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sigmoid=z=>1/(1+Math.exp(-clamp(z,-35,35)));
function encode(r){
 const d=r.down,n=r.need,s=r.spot,q=r.quarter,t=r.seconds,margin=r.scoreDiff,late=(q===2||q===4)&&t<=120;
 return [1,+ (d===2),+(d===3),+(d===4),clamp(n,1,25)/10,+(n>=15),s/100,+(s>=80),+(r.shotgun===1),+(r.noHuddle===1),clamp(-margin,0,28)/14,clamp(margin,0,28)/14,+late,+(q===4&&late&&margin<0),...teams.map(x=>+(r.offense===x))];
}
function extract(packs){
 const seen=new Set(),rows=[];
 for(const p of packs)for(const r of p.plays){
  if(seen.has(r.id)||!r.id||![r.week,r.down,r.need,r.spot,r.quarter,r.seconds,r.scoreDiff].every(Number.isFinite)||r.down<1||r.down>4||r.need<1||r.spot<1||r.spot>99||r.need>100-r.spot)continue;
  const m=(r.original?.text||'').match(/\bpass (?:incomplete )?(short|deep)\b/i);if(!m)continue;seen.add(r.id);rows.push({week:r.week,x:encode(r),y:+(m[1].toLowerCase()==='deep')});
 }return rows;
}
function predict(weights,x){return sigmoid(weights.reduce((n,w,i)=>n+w*x[i],0))}
function fit(rows){
 const w=Array(features.length).fill(0),rate=.65,l2=.006;
 for(let k=0;k<450;k++){const grad=w.map(()=>0);for(const r of rows){const e=predict(w,r.x)-r.y;for(let i=0;i<w.length;i++)grad[i]+=e*r.x[i];}for(let i=0;i<w.length;i++)w[i]-=rate*(grad[i]/rows.length+(i?l2*w[i]:0));}return w;
}
function metrics(rows,pred){
 const predictions=rows.map(r=>({y:r.y,p:clamp(pred(r),1e-8,1-1e-8)})),n=rows.length,mean=a=>a.reduce((s,x)=>s+x,0)/n;
 const sorted=predictions.slice().sort((a,b)=>a.p-b.p),pos=sorted.filter(x=>x.y).length,neg=n-pos;let ranks=0;
 for(let i=0;i<n;){let j=i+1;while(j<n&&sorted[j].p===sorted[i].p)j++;for(let k=i;k<j;k++)if(sorted[k].y)ranks+=(i+1+j)/2;i=j;}
 return {n,deep:pos,actualRate:pos/n,predictedRate:mean(predictions.map(x=>x.p)),logLoss:mean(predictions.map(x=>-x.y*Math.log(x.p)-(1-x.y)*Math.log(1-x.p))),brier:mean(predictions.map(x=>(x.p-x.y)**2)),auc:(ranks-pos*(pos+1)/2)/(pos*neg),calibrationBins:[0,.1,.2,.3,.4,.5].map((lo,i)=>{let a=predictions.filter(x=>x.p>=lo&&(i===5||x.p<lo+.1));return {lo,n:a.length,p:a.length?a.reduce((s,x)=>s+x.p,0)/a.length:null,actual:a.length?a.reduce((s,x)=>s+x.y,0)/a.length:null};})};
}
function train(packs){
 const rows=extract(packs),training=rows.filter(r=>r.week>=3&&r.week<=12),test=rows.filter(r=>r.week>=13&&r.week<=14);
 if(training.length<1000||test.length<300)throw Error('Insufficient time split');
 const weights=fit(training),base=training.reduce((n,x)=>n+x.y,0)/training.length;
 const model={schema:1,kind:'logistic-regression',label:'description-classified deep pass conditional on short/deep attempt',features,weights,trainingWeeks:[3,12],validationWeeks:[13,14],trainingN:training.length,trainingRate:base,training:metrics(training,r=>predict(weights,r.x)),validation:metrics(test,r=>predict(weights,r.x)),baseline:metrics(test,()=>base),validationByWeek:[13,14].map(week=>({week,model:metrics(test.filter(x=>x.week===week),r=>predict(weights,r.x)),baseline:metrics(test.filter(x=>x.week===week),()=>base)})),limitations:['No player tracking or coverage labels; not a movement or defensive recognition model.','Description short/deep labels are not measured air yards. Sacks, unclassified throws, scrambles and runs excluded.','Team features are regularized; no player-level causal inference.','Model is shadow-only; no live gameplay changes.']};
 if(!weights.every(Number.isFinite)||model.validation.logLoss<0||!Number.isFinite(model.validation.auc))throw Error('Invalid fit');
 return model;
}
module.exports={train,encode,predict,extract};
if(require.main===module){const root=path.join(__dirname,'..','data','scenarios'),names=[...Array.from({length:11},(_,i)=>'2026-week'+(i+3)+'.json'),'2026-week14-a.json','2026-week14-b.json'];console.log(JSON.stringify(train(names.map(n=>JSON.parse(fs.readFileSync(path.join(root,n),'utf8')))),null,2));}
