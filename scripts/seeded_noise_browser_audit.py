"""Seeded noise optimization: compare actual Daily Five source timelines and worker bytes."""
import os,json,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK+="""
window.noiseAuditSlot=i=>{n=i;prep();};
window.noiseAudit=async repeat=>{
 const digest=async buf=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buf))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const input=simulationInput(),worker=new Worker('./engine/simulation-worker.js?v='+SIMULATION_WORKER_VERSION);
 const main=[],cpu=[],mainDigests=[],workerDigests=[];let id=0;
 try{
 for(let j=0;j<repeat;j++){
  if(noise.cache)noise.cache.clear();
  const at=performance.now();buildSim();main.push(performance.now()-at);
  mainDigests.push(await digest(new TextEncoder().encode(JSON.stringify({sim,limit,contactTime,contactRusher}))));
  const reply=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('worker timeout')),25000);worker.onmessage=ev=>{clearTimeout(timer);resolve(ev.data)};worker.onerror=err=>{clearTimeout(timer);reject(err)};worker.postMessage({id:++id,input});});
  if(!reply.ok)throw Error(reply.error);
  cpu.push(reply.computeMs);const r=reply.result;workerDigests.push({data:await digest(r.frames.buffer),counts:r.counts,length:r.length,limit:r.limit,contactTime:r.contactTime,contactRusher:r.contactRusher});
 }
 }finally{worker.terminate()}
 return {seed:seedPlay,scenario:scenarioInfo.id,main,cpu,mainDigests,workerDigests,cache:noise.cache?.size??0};
};
"""
def run(b,w,root):
 c,p,errors=shared.create(b,w,'',root)
 rows=[]
 for i in range(5):
  p.evaluate('noiseAuditSlot',i);p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  rows.append(p.evaluate('noiseAudit',5))
 assert not errors,errors
 c.close();return rows
def q(a,p):return sorted(a)[min(len(a)-1,int(len(a)*p))]
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w in (320,390):
   roots=[Path(os.environ['PG_BASELINE']),ROOT]
   if w==390:roots.reverse()
   results=[run(b,w,r) for r in roots]
   if w==390:results.reverse()
   a,z=results
   for x,y in zip(a,z):
    for k in ('scenario','seed','mainDigests','workerDigests'):assert x[k]==y[k],(w,k,x[k],y[k])
   out={k:{m:{'p50':q([n for t in rows for n in t[k]],.5),'p95':q([n for t in rows for n in t[k]],.95),'total':sum(n for t in rows for n in t[k])} for m,rows in [('baseline',a),('candidate',z)]} for k in ('main','cpu')}
   print(json.dumps({'width':w,'matchedMainAndWorkerTimelines':25,'timings':out,'maxCache':max(t['cache'] for t in z),'raw':[a,z]}),flush=True)
  b.close()
