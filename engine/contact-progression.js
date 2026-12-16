'use strict';
// Experimental offline-only contact history and regularized odds model.
function createContactHistory(){return {schema:1,rows:[]};}
function recordContact(history,event){
 if(history?.schema!==1||!Array.isArray(history.rows)||!event||typeof event.id!=="string"||!event.id||event.id.length>160||!["pick","tip","miss"].includes(event.outcome)||![event.pick,event.tip].every(x=>Number.isFinite(x)&&x>=0)||event.pick+event.tip>1||event.pick+event.tip===0)return false;
 if((event.outcome==="pick"&&event.pick===0)||(event.outcome==="tip"&&event.tip===0)||(event.outcome==="miss"&&event.pick+event.tip===1))return false;
 if(history.rows.some(x=>x.id===event.id))return false;
 history.rows.push({id:event.id,pick:event.pick,tip:event.tip,outcome:event.outcome});
 if(history.rows.length>1024)history.rows.shift();
 return true;
}
function confidenceSkill(history){
 const rows=history?.schema===1&&Array.isArray(history.rows)?history.rows:[],neutral={pick:1,tip:1};
 if(rows.length<25||rows.length>1024)return neutral;
 const seen=new Set();let ep=0,et=0;
 for(const r of rows){if(!r||typeof r.id!=="string"||!r.id||r.id.length>160||seen.has(r.id)||!["pick","tip","miss"].includes(r.outcome)||![r.pick,r.tip].every(x=>Number.isFinite(x)&&x>=0)||r.pick+r.tip>1||r.pick+r.tip===0||(r.outcome==="pick"&&r.pick===0)||(r.outcome==="tip"&&r.tip===0)||(r.outcome==="miss"&&r.pick+r.tip===1))return neutral;seen.add(r.id);ep+=r.pick;et+=r.tip;}
 // Regularized multinomial odds model. Both coefficients are fitted jointly because pick and tip compete.
 const lo=Math.log(.8),hi=Math.log(1.2),prior=1/.15**2,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),active=[ep>=3,et>=5];
 let u=0,v=0;
 function stats(x,y){let g=-prior*x,h=-prior*y,A=prior,B=0,C=prior,loss=.5*prior*(x*x+y*y);
  for(const r of rows){const p=r.pick*Math.exp(x),t=r.tip*Math.exp(y),z=p+t+1-r.pick-r.tip,q=p/z,s=t/z;
   g+=Number(r.outcome==="pick")-q;h+=Number(r.outcome==="tip")-s;A+=q*(1-q);B-=q*s;C+=s*(1-s);
   loss+=Math.log(z)-Number(r.outcome==="pick")*x-Number(r.outcome==="tip")*y;
  }return {g,h,A,B,C,loss};
 }
 for(let k=0;k<24;k++){const {g,h,A,B,C,loss}=stats(u,v),det=A*C-B*B,du=active[0]?(active[1]?(C*g-B*h)/det:g/A):0,dv=active[1]?(active[0]?(A*h-B*g)/det:h/C):0;
  let moved=false;for(let step=1;step>=1/1024;step/=2){const x=cl(u+du*step,lo,hi),y=cl(v+dv*step,lo,hi);if(Math.abs(x-u)+Math.abs(y-v)<1e-9)break;if(stats(x,y).loss<=loss+1e-12){u=x;v=y;moved=true;break;}}if(!moved)break;
 }
 // Projecting both Newton steps can stall with one coordinate still free.
 const passesBoundCheck=(x,d)=>x<=lo+1e-9?d<=1e-7:x>=hi-1e-9?d>=-1e-7:Math.abs(d)<=1e-7;
 const maximizeOne=(derivative)=>{
  if(derivative(lo)<=0)return lo;
  if(derivative(hi)>=0)return hi;
  let a=lo,b=hi;
  for(let i=0;i<36;i++){const mid=(a+b)/2;if(derivative(mid)>0)a=mid;else b=mid;}
  return (a+b)/2;
 };
 const {g,h}=stats(u,v);
 if((active[0]&&!passesBoundCheck(u,g))||(active[1]&&!passesBoundCheck(v,h))){
  // Maximizing over the bounded tip coordinate preserves concavity in pick.
  const bestTip=x=>active[1]?maximizeOne(y=>stats(x,y).h):0;
  u=active[0]?maximizeOne(x=>stats(x,bestTip(x)).g):0;
  v=bestTip(u);
 }
 return {pick:Math.exp(u),tip:Math.exp(v)};
}
module.exports={createContactHistory,recordContact,confidenceSkill};
