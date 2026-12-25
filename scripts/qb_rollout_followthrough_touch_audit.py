"""Actual Coach calls; fixed-timing input through the real controls.
Compare regular/weighted 3D render and worker/fallback, Film Room receipt.
"""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import engine2_pacing_touch_audit as shared
BASE=shared.BASE
HOOK=shared.HOOK+"""
window.followthroughAudit=()=>{
 const e=record;if(!e)return null;
 const start=e.catchAt,end=e.end,frames=e.runFrames??[];
 const path=Number.isFinite(start)&&Number.isFinite(end)?[start,Math.min(end,start+.15),Math.min(end,start+.4),end].map(at=>({at,shown:visualQB(at),old:qb(at)})):[];
 return {backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,actors:engine2PreviewGPU?.batch?.stats?.skinActors??0,active:e.result==='COMPLETE'&&!!e.rollVisual&&frames.length>0,recorded:frames.length>0&&frames.every(f=>!!f.qb),path,frames:frames.map(f=>f.qb??null)};
};
"""
def start(browser,repo,width,three,fallback):
 raw=(repo/'index.html').read_text();at=raw.rindex('})();');html=raw[:at]+HOOK+raw[at:]
 c=browser.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 if fallback:c.add_init_script('window.Worker=undefined')
 c.add_init_script("localStorage.setItem('pg-throw-timing-v1',JSON.stringify({mode:'continuous'}))")
 def route(q):
  if not q.request.url.startswith(BASE):return q.abort()
  f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();p.clock.set_fixed_time(datetime(2026,12,20,18,tzinfo=timezone.utc));errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(BASE+('?drive3d=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else '?drive3d=1&engine2surface=regular'),wait_until='domcontentloaded')
 return c,p,errors

def run(browser,repo,width,three,fallback):
 c,p,errors=start(browser,repo,width,three,fallback);btn=lambda label:p.get_by_role('button',name=label,exact=True)
 rows=[]
 for j in range(2):
  p.wait_for_function("pacingAudit().phase==='pre'&&pacingAudit().settled")
  p.evaluate('armPacingCase','rollout')
  btn('CALL PASS').tap();btn('FLOOD').tap();btn('SNAP BALL').tap();btn('TEACH TAPE').wait_for(timeout=45000)
  audit=p.evaluate('pacingAudit()');follow=p.evaluate('followthroughAudit()');assert ('gpu-engine2-preview' in audit['active'] and follow['skinned'] and follow['actors']==22) if three else ('gpu-field' in audit['active']), (audit,follow);assert audit['play']['roll'] and audit['play']['release']==1.1,audit
  btn('TEACH TAPE').tap();p.wait_for_function("pacingAudit().phase==='film'");assert p.evaluate('followthroughAudit()')==follow
  p.locator('#vtapeskip').tap();rows.append((audit['play'],follow))
  print(json.dumps({'width':width,'3d':three,'fallback':fallback,'root':repo.name,'snap':j,'result':audit['play']['result'],'gain':audit['play']['gain'],'active':follow['active'],'recorded':follow['recorded'],'path':follow['path'],'backend':audit['active'],'skinned':follow['skinned'],'actors':follow['actors']}),flush=True)
  if j<1:btn('NEXT SNAP').tap()
 assert not errors,errors;c.close();return rows
if __name__=='__main__':
 base=Path(os.environ['PG_BASE']);cand=Path(__file__).resolve().parents[1]
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  for width,three in ([(390,True)] if os.getenv('PG_3D_ONLY') else [(320,False),(390,True)]):
   a=run(b,base,width,three,False);z=run(b,cand,width,three,False);f=run(b,cand,width,three,True)
   assert [x[0] for x in a]==[x[0] for x in z]==[x[0] for x in f]
   assert z==f
   active=0
   for before,after in zip(a,z):
    if after[1]['active']:
     active+=1;assert not before[1]['recorded'] and after[1]['recorded']
    else:assert before[1]==after[1]
   assert active>0
   print(json.dumps({'width':width,'activeCompletions':active,'matched':2,'workerFallbackExact':True}),flush=True)
  b.close()
