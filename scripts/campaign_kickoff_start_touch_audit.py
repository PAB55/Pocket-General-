"""Actual 320/390 touch new game/half/reload; fixture clock boundary, real resolvers."""
import json,mimetypes,os,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];old=Path(sys.argv[1]) if len(sys.argv)>1 else None;base='https://pab55.github.io/Pocket-General-/'
hook="""
window.startAudit=()=>camp&&({phase,mode,sourceSeason:camp.sourceSeason,team:camp.team,week:camp.week,year:camp.year,quarter:camp.quarter,seconds:camp.seconds,next:structuredClone(camp.next),spot:s[3],need:s[2],pending:camp.pending,stats:structuredClone(camp.gameStats),record:record&&{result:record.result,gain:record.gain,reason:record.deadReason,end:record.end,epa:record.epa,clock:record.clockDetail},expected:typeof campaignKickoffStart==='function'?campaignKickoffStart(camp,camp.quarter===3?'halftime':'opening',camp.quarter===3?null:0):null});
window.startBoundary=(q,sec,down,spot,physical)=>{
 camp.quarter=q;camp.seconds=sec;camp.points=21;camp.defPoints=17;camp.timeouts=0;camp.opponentTimeouts=0;camp.next={spot,down,need:Math.min(8,100-spot),n:camp.next.n};camp.pending=false;camp.ot=null;
 persist('pg-physics-opponent-v1',{enabled:physical});restoreCampaign();settlePreShift();preShift=null;
};
"""
def create(b,w,src):
 c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
 ref={'src':src}
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html';p=ref['src']/f
  try:
   if f=='index.html':
    raw=p.read_text();i=raw.rindex('})();');body=raw[:i]+hook+raw[i:]
   else:body=p.read_bytes()
   q.fulfill(status=200,body=body,content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded')
 return c,p,errors,ref
def menu(p,kind,resume=False):
 p.locator('#navseason').tap();d=p.get_by_role('dialog')
 if kind=='dynasty':d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
 if not resume:d.get_by_label('Choose franchise team').select_option('BUF')
 d.get_by_role('button',name=('RESUME ' if resume else 'START ')+kind.upper(),exact=True).tap()
 p.wait_for_function("startAudit()?.phase==='pre'||startAudit()?.phase==='done'",timeout=30000)
def check_start(p,stage):
 a=p.evaluate('startAudit()');receipt=a['next']['kickoffStart'];expected=a['expected']
 assert a['mode'] in ('season','dynasty') and a['sourceSeason']=='2026' and a['spot']==a['next']['spot']==receipt['receivingSpot']==expected['spot'] and a['need']==min(10,100-a['spot'])
 assert receipt==expected['kickoffStart'] and receipt['stage']==stage
 assert ('Modeled '+stage+' kickoff') in p.locator('#vmsg').inner_text()
 return a
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,kind in [(320,'season'),(390,'dynasty')]:
  c,p,err,ref=create(b,w,root);menu(p,kind);a=check_start(p,'opening');assert a['seconds']==900 and a['stats']['snaps']==0 and a['next']['n']==0
  p.reload(wait_until='domcontentloaded');menu(p,kind,True);r=check_start(p,'opening');assert r['next']==a['next']
  for case,q,sec,down,spot,physical in [('snap',2,3,4,90,False),('between',2,18,1,25,False),('opponent',2,5,4,35,w==390)]:
   # Season and Dynasty share the same regulation clock. Actual user touch executes each; never patch outcomes.
   p.evaluate('args=>startBoundary(...args)',[q,sec,down,spot,physical])
   btn=lambda n:p.get_by_role('button',name=n,exact=True)
   if case=='snap':btn('FIELD GOAL').tap()
   elif case=='opponent':btn('PUNT').tap()
   else:
    btn('RUN BALL').tap();btn('ZONE').tap();btn('INSIDE ZONE').tap();btn('RIGHT').tap()
    if kind=='dynasty':btn('SNAP BALL').tap()
   p.wait_for_function("startAudit()?.phase==='post'&&!!startAudit()?.record?.clock",timeout=45000);z=p.evaluate('startAudit()');d=z['record']['clock'];assert z['quarter']==3 and z['seconds']==900 and d['periodBreak']=='HALFTIME',(case,z)
   assert d['halftimeKickoff']==z['next']['kickoffStart']==z['expected']['kickoffStart'] and d['nextSpot']==z['next']['spot']
   assert z['record']['epa']['next'] is None if case!='opponent' else z['record']['epa']['next'] is not None
   assert (d['opponent']>0)==(case=='opponent')
   assert (d['between']>0)==(case=='between')
   if case=='opponent' and physical:assert d['opponentSource']=='physics'
   assert 'Your second-half ball' in p.locator('#vquickreview').inner_text()
   btn('NEXT DRIVE').tap();p.wait_for_function("startAudit().phase==='pre'");z2=check_start(p,'halftime');assert z2['next']==z['next']
   p.reload(wait_until='domcontentloaded');menu(p,kind,True);saved=check_start(p,'halftime');assert saved['next']==z['next']
   print(json.dumps({'width':w,'kind':kind,'case':case,'next':z['next'],'clock':{k:d.get(k) for k in ('snap','between','opponent','opponentSource')},'epa':z['record']['epa'],'actualTouch':True,'reloadExact':True}),flush=True)
  # Actual last punt closes regulation and next-week navigation starts new field position.
  p.evaluate('args=>startBoundary(...args)',[4,1,4,35,False]);btn('PUNT').tap();p.wait_for_function("startAudit().phase==='post'&&startAudit().pending",timeout=30000)
  btn('GAME RESULTS').tap();btn('PLAY NEXT WEEK').tap();p.wait_for_function("startAudit()?.phase==='pre'&&startAudit().quarter===1",timeout=30000)
  week=check_start(p,'opening');assert week['week']==2 and week['stats']['snaps']==0 and week['seconds']==900
  assert not err,err;print(json.dumps({'width':w,'mode':kind,'opening':a['next'],'newWeek':week['next'],'actualTouch':True,'errors':err}),flush=True);c.close()
 if old:
  c,p,err,ref=create(b,390,old);menu(p,'season');before=p.evaluate('startAudit()');assert before['next']['spot']==25 and 'kickoffStart' not in before['next']
  ref['src']=root;p.reload(wait_until='domcontentloaded');menu(p,'season',True);after=p.evaluate('startAudit()')
  assert before['next']==after['next'] and after['spot']==25 and 'Modeled opening kickoff' not in p.locator('#vmsg').inner_text()
  assert not err,err;print('Existing V130 in-progress save unchanged on update',flush=True);c.close()
 b.close()
