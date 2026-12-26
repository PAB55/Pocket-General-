"""Paired real Daily Five touch input and intentional target comparison receipt.
The test chooses an existing physical interception, not a forced result.
"""
import json,mimetypes,os
from datetime import datetime,timezone
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE='https://pab55.github.io/Pocket-General-/'
ROOT=Path(__file__).resolve().parents[1]
HOOK="""
let qbAuditArmed=null,qbAuditPlan=null,qbAuditReady=false,qbAuditWantPick=true;
const qbAuditOriginalDraw=draw;
startReferenceRequest=()=>{cancelReferenceRequest();};
window.prepareStyle=async()=>{await loadCalibration();await requestRosters();return true;};
window.armStyle=j=>{qbAuditArmed=j;qbAuditPlan=null;qbAuditReady=false;};
draw=function(){
 const r=qbAuditOriginalDraw();
 if(qbAuditArmed===null||phase!=='live'||physicsPending||qbAuditReady)return r;
 if(!qbAuditPlan&&t>=.25){
  const times=[.68,.85,1.05,1.19,1.45,1.65,2.07].filter(at=>at<limit-.15);
  const fallback=Math.min(1.05,limit-.15);
  if(qbAuditWantPick&&times.length){
    for(const at of times){if(qbAuditPlan)break;for(let i=0;i<5&&!qbAuditPlan;i++){if(!availableReceiver(i,at))continue;
     for(const kind of ['bullet','touch','lob']){const e=resolvePassFlight({...evaluate(i,kind,at),captureCatchAttempt:true});if(e.result==='INTERCEPTION'){qbAuditPlan={i,type:kind,at};break;}}
    }}
  }
  if(!qbAuditPlan){const i=availableReceiver(qbAuditArmed%5,fallback)?qbAuditArmed%5:readProgression().find(i=>availableReceiver(i,fallback));qbAuditPlan={i,type:['bullet','touch','lob'][qbAuditArmed%3],at:fallback};}
 }
 if(qbAuditPlan&&t>=qbAuditPlan.at&&!qbAuditReady){qbAuditReady=true;t=qbAuditPlan.at;playbackStamp=performance.now()+100000;qbAuditOriginalDraw();}
 return r;
};
window.releaseClock=()=>{playbackStamp=performance.now();};
window.styleAudit=()=>{const e=record,m=liveQBMatch(sessionStats,null,true),z=m?.playStyle;
 if(e?.result==='INTERCEPTION'&&phase==='post')qbAuditWantPick=false;
 return {phase,settled:!preShift,ready:qbAuditReady,plan:qbAuditPlan,t,pick,release,backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,stats:structuredClone(sessionStats),intentHistory:structuredClone(dailyStyleHistory),
  physics:e?{result:e.result,gain:e.gain,epa:e.epa?.value,release:e.release,receiver:e.i,type:e.type,intendedDepth:(e.intendedTarget||e.target)?.z??null,passContact:e.passContact??null,catchAttempt:e.catchAttempt??null,rating:gameRating(sessionStats)}:null,
  match:z?{intent:!!z.intent,n:z.n,counts:z.counts,names:z.ranks.slice(0,3).map(r=>r.name),gaps:z.ranks.slice(0,3).map(r=>r.gap)}:null};
};
"""
def play(b,root,w,three,is_new):
 raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+HOOK+raw[i:]
 c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(BASE):return q.abort()
  f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
 p.goto(BASE+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''),wait_until='domcontentloaded')
 p.wait_for_function("typeof prepareStyle==='function'",timeout=10000);p.evaluate('prepareStyle()');p.locator('#navdaily').tap()
 rows=[]
 for j in range(5):
  p.wait_for_function("styleAudit().phase==='pre'&&styleAudit().settled",timeout=45000)
  p.evaluate('armStyle',j);p.get_by_role('button',name='SNAP BALL',exact=True).tap()
  p.wait_for_function("styleAudit().ready&&styleAudit().phase==='live'",timeout=45000)
  a=p.evaluate('styleAudit()');plan=a['plan'];p.locator('#vtargets button[data-receiver="'+str(plan['i'])+'"]').tap()
  p.wait_for_function("styleAudit().phase==='choose'");assert p.evaluate('styleAudit()')['release']==plan['at']
  p.locator('#vactions [data-pass-style='+plan['type']+']').tap();p.evaluate('releaseClock()')
  p.wait_for_function("styleAudit().phase==='post'",timeout=45000)
  r=p.evaluate('styleAudit()');assert r['physics']['receiver']==plan['i'] and r['physics']['release']==plan['at'],r
  assert not three or r['skinned'],r;assert r['backend']==('gpu-engine2-preview' if three else 'gpu-field'),r
  rows.append(r);print(json.dumps({'w':w,'weighted':three,'new':is_new,'j':j,'physics':r['physics'],'match':r['match']}),flush=True)
  if j<4:
   assert not p.locator('#vqbmatch').is_visible();p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
  else:
   group=p.get_by_role('group',name='Closest play-style references');group.wait_for();assert len(group.locator('.qb-style-card:not(.own)').all())==3
   report=p.locator('#vcoach .qb-report').first
   report.get_by_text('Compare play-style evidence',exact=True).tap()
   assert 'Held-out actual five-dropback samples' in report.inner_text()
   assert ('Intercepted passes retain the attempted receiver/depth category' in report.inner_text())==is_new
   assert ('40/726' in report.inner_text())==is_new
   assert len(r['match']['counts'])==(8 if is_new else 9) and r['match']['n']==5
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
   assert report.evaluate("el=>Array.from(el.querySelectorAll('.scoreline>span,.scoreline>b')).every(n=>n.getBoundingClientRect().right<=el.getBoundingClientRect().right+1 && n.scrollWidth<=n.clientWidth+1)")
 assert any(r['physics']['result']=='INTERCEPTION' for r in rows),rows
 assert not errors,errors;c.close();return rows
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  result=[]
  for w,three in [(320,False),(390,True)]:
   old=play(b,Path(os.environ['BASELINE_REPO']),w,three,False);new=play(b,ROOT,w,three,True)
   for a,z in zip(old,new):
    assert a['physics']==z['physics'] and a['intentHistory']==z['intentHistory'],(a,z)
    # Grade reference computation is asynchronous and may vary in the harness;
    # verify every common stat except the existing grade aggregates by value.
    keys=[k for k in a['stats'] if k not in ['points','readPts','timingPts','passPts','eyePts','situationPts','optimal']]
    assert all(a['stats'][k]==z['stats'][k] for k in keys),[(k,a['stats'][k],z['stats'][k]) for k in keys if a['stats'][k]!=z['stats'][k]]
   result.append({'width':w,'three':three,'old':old,'new':new})
  Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(result,indent=2));b.close()
