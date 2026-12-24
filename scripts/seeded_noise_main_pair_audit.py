"""Within one browser page, alternate uncached and cached pure noise in actual builds."""
import os,json,statistics
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
shared.HOOK+="""
window.noisePairSlot=i=>{n=i;prep();};
window.noisePair=async()=>{
 const original=noise,baseline=k=>{let x=Math.sin((seedPlay+13)*93.783+k*78.233)*43758.5453;return x-Math.floor(x)};
 const out={baseline:[],candidate:[],frames:[]};
 const bytes=()=>JSON.stringify({sim,limit,contactTime,contactRusher});
 let expected=null;
 // Alternate order each repetition to reduce JIT/time/load bias; warm each arm.
 try{
  for(let j=-2;j<12;j++){
   for(const arm of (j%2===0?['baseline','candidate']:['candidate','baseline'])){
    noise=arm==='baseline'?baseline:original;if(noise.cache)noise.cache.clear();
    const t0=performance.now();buildSim();const dt=performance.now()-t0;
    if(j<0){const raw=bytes();if(expected===null)expected=raw;else if(raw!==expected)throw Error('frame mismatch');}
    if(j>=0)out[arm].push(dt);
   }
  }
 }finally{noise=original;}
 return out;
};
"""
def summarize(rows,key):
 a=sorted(n for row in rows for n in row[key]);return {'n':len(a),'p50':a[len(a)//2],'p95':a[int(len(a)*.95)],'total':sum(a)}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w in (320,390):
  c,p,errors=shared.create(b,w,'')
  rows=[]
  for slot in range(5):
   p.evaluate('noisePairSlot',slot);p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
   rows.append(p.evaluate('noisePair()'))
  assert not errors,errors
  print(json.dumps({'width':w,'baseline':summarize(rows,'baseline'),'candidate':summarize(rows,'candidate'),'allFramesExact':True,'rows':rows}),flush=True)
  c.close()
 b.close()
