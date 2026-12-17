'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const get=n=>html.match(new RegExp('^function '+n+'\\([\\s\\S]*?^}', 'm'))[0];
const {modelSnapExchange,sampleSnapExchange}=new Function(get('modelSnapExchange')+'\n'+get('sampleSnapExchange')+'\nreturn {modelSnapExchange,sampleSnapExchange};')();
const p=(x,z)=>({x,z}),qb=t=>p(0,-5-2.1*(1-Math.exp(-t*3))),center=p(0,0);
const exchange=modelSnapExchange(center,qb),d=exchange.at;
assert(d>.28&&d<.33,'nominal modeled shotgun receipt');assert.deepEqual(exchange.to,qb(d));
assert(21*d>=Math.hypot(exchange.to.z,.65),'ball reaches moving QB');
assert(21*(d-.001)<Math.hypot(qb(d-.001).z,.65),'ball cannot arrive early');
assert.deepEqual(sampleSnapExchange(exchange,0).point,center);
assert.equal(sampleSnapExchange(exchange,d),null);
assert.equal(sampleSnapExchange(exchange,-.1),null);
assert.equal(sampleSnapExchange(null,.1),null);
const mid=sampleSnapExchange(exchange,d/2);
assert(mid.point.z<0&&mid.point.z>exchange.to.z&&mid.height>.58&&mid.height<1.23);
assert.equal(modelSnapExchange(center,()=>p(0,-.5)).at,.075);
assert.equal(modelSnapExchange(center,()=>p(0,-100)),null);
assert(modelSnapExchange(p(0,1),qb).at>d,'a longer transfer takes longer');
const simulate=new Function('exchange','kind','value',
 'let t=.04,phase="live",snapExchange=exchange,pendingSnapAction=null,physicsPending=null,log=[];'+
 'const msg=x=>log.push(x),choose=i=>{log.push(["target",i,t]);phase="choose";},releaseSelected=type=>{log.push(["pass",type,t]);phase="flight";},extend=v=>{log.push(["extend",v,t]);physicsPending=true;},run=()=>{log.push(["run",t]);physicsPending=true;};'+
 get('queueSnapAction')+'\n'+get('dispatchSnapAction')+
 ';const queued=queueSnapAction(kind,value),early=dispatchSnapAction();t=exchange.at;const done=dispatchSnapAction(),repeat=dispatchSnapAction();return {log,queued,done,early,repeat,pendingSnapAction};');
for(const [kind,value,log] of [['target',0,['target',0,d]],['pass','bullet',['pass','bullet',d]],['extend',-1,['extend',-1,d]],['run',undefined,['run',d]]]){
 const out=simulate(exchange,kind,value);
 assert.deepEqual(out,{log:['Receiving the snap…',log],queued:true,done:true,early:false,repeat:false,pendingSnapAction:null});
}
assert(html.includes("scenarioInfo?.tracking||calledRun?null:modelSnapExchange(sim[0].ol[2],baseQB)"));
assert(html.includes("pocketClosed())return closePocket();if(phase==='live'&&dispatchSnapAction())return;"));
assert(html.includes("snapExchange&&release<snapExchange.at)return;"));
assert(html.includes("e.snapExchange=snapExchange;pendingSnapAction=null"));
console.log({snapReceiptSeconds:+d.toFixed(4),queuedInputs:4,oneDispatch:true,tracksAndDesignedMeshExcluded:true});
