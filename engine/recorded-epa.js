/* Pocket General EP v3: fitted to published nflfastR EP, 2018–2023.
 * See docs/recorded-epa.md for source hashes, validation and simulator limitations. */
(function(root){
'use strict';
const WEIGHTS=Object.freeze([-0.15386528670349275,4.738883851567482,-0.9672034181957189,-0.4564016534488396,-0.9719346655403328,-0.4207417950019705,-0.8009164761511423,-2.367639344925801,0.034476618396147955,-0.6970237218702944,-0.10291727989012348,1.4079148989442294,-1.43072643355008,2.339605258515843,-0.9672041652866034,0.5279180017219292,-0.05238783458898736,2.0574880330906615,-1.022305141412001,-0.9977780918681217,0.0220045247092544,-0.12536987887822387,0.2893532451290506,-0.17473432445836296,-0.49936603480176217,0.7197167519582716,-0.4082070155189438,0.8041744148340252,1.491690711534576,-0.6603059535473758,0.6229831459246461,1.0927949298391622,1.2123094952621989,-0.030634087502896805]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function ep(down,need,spot,half){
 if(!Number.isInteger(down)||down<1||down>4||![need,spot,half].every(Number.isFinite)||spot<1||spot>99||need<1||need>100-spot||half<0||half>1800)return null;
 const p=spot/100,d=Math.log1p(need)/Math.log(101),t=Math.log1p(half)/Math.log(1801),late=1-Math.min(1,half/180);
 const ds=[2,3,4].map(k=>Number(k===down));
 const f=[1,p,d,t,late,...ds,
  ...[.1,.2,.4,.6,.8,.9].map(k=>Math.max(0,p-k)),
  ...[.1,.25,.45].map(k=>Math.max(0,d-k)),
  ...[.2,.5,.8].map(k=>Math.max(0,t-k)),
  ...ds.flatMap(x=>[x*p,x*d,x*late]),
  p*d,p*late,d*late,p*t,Number(need===100-spot)];
 return clamp(f.reduce((v,x,i)=>v+x*WEIGHTS[i],0),-8,8);
}
function halfRemaining(clock){
 const {quarter:q,seconds}=clock||{};
 return Number.isInteger(q)&&q>=1&&q<=4&&Number.isFinite(seconds)&&seconds>0&&seconds<=900
  ?seconds+(q%2?900:0):null;
}
function record(state,transition,elapsed,between=0){
 const half=halfRemaining(state.clock);
 if(!transition||half===null||!Number.isFinite(elapsed)||elapsed<0||!Number.isFinite(between)||between<0)return null;
 const before=ep(state.down,state.need,state.spot,half);
 const snap=Math.min(state.clock.seconds,Math.max(1,Math.ceil(elapsed)));
 const legalBetween=transition.points===0&&transition.next?.sign===1&&snap<state.clock.seconds;
 const remaining=Math.max(0,half-snap-(legalBetween?Math.min(between,state.clock.seconds-snap):0));
 const next=remaining===0?null:transition.next;
 const nextValue=next?ep(next.d,next.n,next.p,remaining):0;
 if(before===null||nextValue===null)return null;
 const after=transition.points+(next?.sign??0)*nextValue;
 return {value:after-before,before,after,points:transition.points,next,transition:transition.kind,
  expired:remaining===0,method:'trained-reference',halfBefore:half,halfAfter:remaining};
}
const api=Object.freeze({ep,record,halfRemaining});
if(typeof module==='object'&&module.exports)module.exports=api;else root.PGRecordedEPA=api;
})(globalThis);
