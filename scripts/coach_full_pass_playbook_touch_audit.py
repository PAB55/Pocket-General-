"""Actual 320/390 touch: all 32 human calls by family, coach/QB ownership, freeze and auto.
Local independent test contexts; real mobile-sized controls, not a hardware test.
"""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.coachCatalogAudit=()=>({phase,mode,role:activeCoachRole(),concept:s[0],coverage:s[5],spot:s[3],down:s[1],need:s[2],seed:seedPlay,aud,passStyle,settled:!preShift,paths:structuredClone(s[6]),expected:routeSets[s[0]]?s[6].map((a,i)=>{const [x,z]=a[0];return routeFor(routeSets[s[0]][i],x,z,i===4?(x<0?-1:1):(x<0?1:-1),s[2],goal(),i)}):null,
families:Object.fromEntries(coachPassFamilies.map(f=>[f,coachPassFamilyCalls(f)])),record:record&&{result:record.result,gain:record.gain,epa:record.epa?.value,i:record.i,type:record.type}});
window.prepareCoachCatalog=async()=>{await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=club;campaigns.career=ensureRoster(makeCamp('career',1,[],'CHI'));beginCampaign('dynasty');club.coachRole='both';restoreCampaign();return club.team;};
window.armCatalogTouch=()=>{const old=draw;let ready=false;draw=function(){const v=old();if(!ready&&phase==='live'&&!physicsPending&&t>=.65){ready=true;t=.65;playbackStamp=performance.now()+10000;old();}return v;};window.catalogReady=()=>ready;};
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 for width,kind in ([] if os.getenv('COACH_AUDIT_AUTO_ONLY')=='1' else [(320,'coach'),(390,'dynasty'),(390,'coach'),(320,'dynasty')]):
  c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  if kind=='dynasty':assert p.evaluate('prepareCoachCatalog()')=='BUF'
  else:
   p.locator('#vgamesettings > summary').tap();p.locator('#vmode').select_option('coach')
  p.wait_for_function(f"coachCatalogAudit().phase==='pre'&&coachCatalogAudit().mode==='{kind}'&&coachCatalogAudit().settled")
  role=p.locator('#vcoachrole');role.select_option('qb');button=lambda n:p.get_by_role('button',name=n,exact=True)
  assert not button('CALL PASS').is_visible()
  role.select_option('both');assert button('CALL PASS').is_visible()
  before=p.evaluate('coachCatalogAudit()');save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')");saved=save()
  covered=set()
  for family,names in before['families'].items():
   label=family.upper()+' CONCEPTS · '+str(len(names))
   for name in names:
    button('CALL PASS').tap();button(label).tap()
    assert p.locator('#vplaymenu').get_attribute('aria-expanded')=='true'
    assert button('BACK TO PASS PLAYBOOK').is_visible()
    button(name).tap()
    s=p.evaluate('coachCatalogAudit()');assert s['concept']==name and s['paths']==s['expected'],(name,s)
    assert all(s[k]==before[k] for k in ['coverage','spot','down','need','seed']) and s['passStyle']=='standard'
    assert s['aud']==before['aud']+len(covered)+1
    assert p.locator('#vplaymenu').get_attribute('aria-expanded')=='false'
    assert p.locator('#pg5').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
    covered.add(name)
   button('CALL PASS').tap();button(label).tap();button('BACK TO PASS PLAYBOOK').tap()
   assert button('STICK').is_visible();button('BACK').tap()
  assert len(covered)==32 and save()==saved and not err
  button('CALL PASS').tap();button('RB SCREEN').tap()
  screen=p.evaluate('coachCatalogAudit()');assert screen['concept']=='RB SCREEN' and screen['passStyle']=='screen'
  assert all(screen[k]==before[k] for k in ['coverage','spot','down','need','seed']) and save()==saved
  # Select genuinely new concept, real manual Freeze for both owners.
  button('CALL PASS').tap();button('QUICK CONCEPTS · 12').tap();button('QUICK GAME').tap()
  assert p.evaluate('coachCatalogAudit().concept')=='QUICK GAME'
  p.evaluate('armCatalogTouch()');button('SNAP BALL').tap();p.wait_for_function("catalogReady()&&coachCatalogAudit().phase==='live'",timeout=20000)
  p.locator('#vtargets button[data-receiver="4"]').tap();p.wait_for_function("coachCatalogAudit().phase==='choose'")
  p.locator('#vactions [data-pass-style=touch]').tap();button('TEACH TAPE').wait_for(timeout=45000)
  post=p.evaluate('coachCatalogAudit()');assert post['record']['type']=='touch' and post['record']['i']==4 and isinstance(post['record']['epa'],(int,float)),post
  button('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  assert not err,err
  print(json.dumps({'width':width,'mode':kind,'all32':True,'qbOwnerGuard':True,'saveReadOnlyCalls':True,'actualSnap':post['record'],'film15':True}),flush=True)
  c.close()
 # Separate real coach-only auto-QB play in each mode; no manual target access.
 for width,kind,call in [(320,'coach','YANKEE'),(390,'dynasty','YANKEE'),(320,'coach','RB SCREEN'),(390,'dynasty','RB SCREEN')]:
  c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  if kind=='dynasty':assert p.evaluate('prepareCoachCatalog()')=='BUF'
  else:p.locator('#vgamesettings > summary').tap();p.locator('#vmode').select_option('coach')
  p.wait_for_function(f"coachCatalogAudit().phase==='pre'&&coachCatalogAudit().mode==='{kind}'&&coachCatalogAudit().settled")
  p.locator('#vcoachrole').select_option('coach');button=lambda n:p.get_by_role('button',name=n,exact=True)
  button('CALL PASS').tap()
  if call=='YANKEE':button('DEEP CONCEPTS · 10').tap()
  button(call).tap()
  assert p.evaluate('coachCatalogAudit().concept')==call and p.evaluate('coachCatalogAudit().passStyle')==('screen' if call=='RB SCREEN' else 'standard')
  button('SNAP BALL').tap();p.wait_for_function("coachCatalogAudit().phase==='live'||coachCatalogAudit().phase==='post'",timeout=20000)
  if p.evaluate('coachCatalogAudit().phase')=='live':assert not p.locator('#vtargets').is_visible()
  button('TEACH TAPE').wait_for(timeout=45000)
  post=p.evaluate('coachCatalogAudit()');assert post['role']=='coach' and post['record'] is not None and isinstance(post['record']['epa'],(int,float)),post
  assert not err,err
  print(json.dumps({'width':width,'mode':kind,'coachOnlyAuto':True,'concept':post['concept'],'result':post['record']}),flush=True);c.close()
 b.close()
