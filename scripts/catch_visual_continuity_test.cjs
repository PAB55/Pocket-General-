'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start=source.indexOf('function drawCarriedFootball(');
assert(start>0);
const code=source.slice(start,source.indexOf('function drawFlight(',start));
const harness=new Function('helmet','follow',`
 let call=null,reads=0;
 const cl=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,u)=>a+(b-a)*u;
 const project=p=>({...p,k:1,visible:p.entered!==false}),
 screenBall=(e,t)=>{reads++;return {x:10+20*t,y:10-11*t,k:1,visible:e.seen!==false}},
 flightVisualStyle=()=>({radius:3.3}),followFlightBall=()=>follow,
 drawFootball=(...args)=>{call=args};
 ${code}
 return (e,t,p)=>{call=null;reads=0;drawCarriedFootball(e,t,p);return {call,reads}};
`);
let cases=0;
for(const helmet of [false,true])for(const follow of [false,true]){
 const probe=harness(helmet,follow),p={x:35,y:22};
 for(const result of ['COMPLETE','INTERCEPTION']){
  const e={i:1,result,catchAt:2,release:1,end:4,height:()=>1};
  const first=probe(e,2,p),half=probe(e,2.06,p),last=probe(e,2.12,p);
  assert.deepEqual(first.call.slice(0,2),[30,-1]);
  assert.equal(first.call[2],helmet?4.4:follow?4.7:3.3);
  assert(Math.abs(half.call[0]-34.5)<1e-9 && Math.abs(half.call[1]-8.5)<1e-9);
  assert.deepEqual(last,{call:[39,18,helmet?4.4:2.7,-.5,0,false],reads:0});
  assert.deepEqual(probe(e,2.06,p),half);
  assert.equal(probe({...e,end:2.04},2.04,p).reads,0);
  assert.equal(probe({...e,end:2},2,p).reads,0);
  if(helmet){
   assert.equal(probe(e,2,{...p,entered:false}).call,null);
   assert.deepEqual(probe({...e,seen:false},2,p).call,last.call);
  }
  cases++;
 }
 for(const result of ['HANDOFF','SCRAMBLE','QB RUN']){
  assert.deepEqual(probe({i:-1,catchAt:1,release:0,end:4,result},1,p),
   {call:[39,18,helmet?4.4:2.7,-.5,0,false],reads:0});
  cases++;
 }
}
console.log({cases});
