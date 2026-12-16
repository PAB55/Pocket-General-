'use strict';
const assert=require('node:assert/strict');
const {createContactHistory,recordContact,confidenceSkill}=require('../engine/contact-progression.js');
function check(p,t,c){
 const h=createContactHistory(),n=c.reduce((a,b)=>a+b,0);
 for(let i=0;i<n;i++)assert(recordContact(h,{id:String(i),pick:p,tip:t,outcome:i<c[0]?'pick':i<c[0]+c[1]?'tip':'miss'}));
 const s=confidenceSkill(h),d=p*s.pick+t*s.tip+1-p-t;
 const gp=c[0]-n*p*s.pick/d-Math.log(s.pick)/.15**2,gt=c[1]-n*t*s.tip/d-Math.log(s.tip)/.15**2;
 function kkt(value,gradient,active){
  assert(value>=.8-1e-12&&value<=1.2+1e-12);
  if(!active){assert.equal(value,1);return;}
  assert(value<.8+1e-9?gradient<=1e-7:value>1.2-1e-9?gradient>=-1e-7:Math.abs(gradient)<=1e-7,
   'Nonstationary free coordinate: '+JSON.stringify({p,t,c,value,gradient}));
 }
 kkt(s.pick,gp,p*n>=3);kkt(s.tip,gt,t*n>=5);
 return s;
}
const historical=check(.2682597660738975,.3564090918633156,[195,94,66]);
assert(Math.abs(historical.pick-1.2)<1e-12&&Math.abs(historical.tip-.8060096194154542)<1e-7);
let u=1234;const rng=()=>{u^=u<<13;u^=u>>>17;u^=u<<5;return (u>>>0)/4294967296;};
for(let i=0;i<128;i++){const p=.9*rng(),t=(.98-p)*rng(),n=25+Math.floor(370*rng());
 const picks=Math.floor(n*rng()),tips=Math.floor((n-picks)*rng());check(p,t,[picks,tips,n-picks-tips]);}
console.log('129 bounded contact-progression histories satisfy the optimality conditions.');
