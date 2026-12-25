"""Real mobile touch through Coach and Dynasty, no native FPS claim."""
import json,mimetypes,os
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.coachAdjustAudit=()=>({phase,mode,role:activeCoachRole(),backend:performanceBackend(),skinActors:engine2PreviewGPU?.batch?.stats?.skinActors??0,skinnedTeam:engine2PreviewGPU?.batch?.skinnedTeam===true,concept:s[0],coverage:s[5],spot:s[3],down:s[1],need:s[2],seed:seedPlay,aud,passStyle,protection:{...protection},protectionChanged,settled:!preShift,paths:structuredClone(s[6]),frame:copyFrame(frameAt(0)),motionLog:structuredClone(motionLog),legal:settledLegal(s[6].map(a=>a[0])),canProtect:[canProtect(4),canProtect(2)],blocking:ids.map((_,i)=>isBlocker(i)),record:record&&{result:record.result,gain:record.gain,epa:record.epa?.value,i:record.i,type:record.type}});
window.prepareCoachAdjust=async()=>{await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';restoreCampaign();return club.team;};
window.armAdjustTouch=()=>{const old=draw;let ready=false;draw=function(){const v=old();if(!ready&&phase==='live'&&!physicsPending&&t>=.65){ready=true;t=.65;playbackStamp=performance.now()+10000;old();}return v;};window.adjustReady=()=>ready;};
window.staleCoachAdjustment=coachAdjustment(()=>setProtection(-1,1));
"""+raw[i:]
with sync_playwright() as pw:
 three=os.getenv('COACH_ADJUST_3D')=='1'
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'] if three else ['--disable-gpu','--no-sandbox'])
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 for width,kind in ([] if os.getenv('COACH_ADJUST_AUTO_ONLY')=='1' else [(390,'coach')] if three else [(320,'coach'),(390,'dynasty'),(390,'coach'),(320,'dynasty')]):
  c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
  p.goto(base+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''),wait_until='domcontentloaded')
  if kind=='dynasty':assert p.evaluate('prepareCoachAdjust()')=='BUF'
  else:
   p.locator('#vgamesettings > summary').tap();p.locator('#vmode').select_option('coach')
  p.wait_for_function(f"coachAdjustAudit().phase==='pre'&&coachAdjustAudit().mode==='{kind}'&&coachAdjustAudit().settled")
  role=p.locator('#vcoachrole');role.select_option('both');button=lambda n:p.get_by_role('button',name=n,exact=True)
  audit=lambda:p.evaluate('coachAdjustAudit()');save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  before=audit();saved=save()
  print(json.dumps({'width':width,'kind':kind,'initial':{k:before[k] for k in ['concept','canProtect','legal','protection']}}),flush=True)
  def menu(name):
   if p.locator('#vplaymenu').get_attribute('aria-expanded')!='true':p.locator('#vplaymenu').tap()
   button(name).tap()
  def adjust(name):menu('PROTECTION');button(name).tap()
  adjust('SLIDE RIGHT');assert audit()['protection']=={'slide':1,'extra':0}
  if before['canProtect'][0]:
   adjust('6-MAN · RB');assert audit()['blocking'][4] and audit()['protection']['extra']==1
   if before['canProtect'][1]:
    adjust('7-MAN · RB+TE');assert audit()['blocking'][2] and audit()['protection']['extra']==2
  adjust('5-MAN');assert not any(audit()['blocking'])
  if before['canProtect'][0]:
   adjust('CHECK / RELEASE');assert audit()['passStyle']=='chip'
   adjust('PLAY ACTION');assert audit()['passStyle']=='fake'
   adjust('STANDARD DROP');assert audit()['passStyle']=='standard'
  adjust('BALANCED');assert audit()['protection']=={'slide':0,'extra':0}
  # Actual motion from the collapsed coach command deck.
  menu('MOTION');button('QUICK SHIFT').tap()
  p.wait_for_function("coachAdjustAudit().phase==='pre'&&coachAdjustAudit().motionLog.length>0",timeout=45000)
  moved=audit();assert moved['paths']!=before['paths'] and moved['legal'] and moved['frame']['rx']!=before['frame']['rx']
  assert all(moved[k]==before[k] for k in ['coverage','spot','down','need','seed'])
  assert save()==saved
  # Restore QB coordinator call, including defensive alignment and protection.
  role.select_option('qb');reset=audit()
  assert not p.locator('#vplaymenu').is_visible() and not button('CALL PASS').is_visible()
  assert reset['paths']==before['paths'] and reset['frame']==before['frame'],(reset['frame'],before['frame'])
  assert reset['protection']=={'slide':0,'extra':0} and not reset['protectionChanged'] and reset['motionLog']==[] and reset['passStyle']=='standard'
  p.evaluate('staleCoachAdjustment()');assert audit()==reset
  role.select_option('both');saved=save()
  # Custom receiver selection from the coach motion menu, actual choices.
  menu('MOTION');button('CUSTOM MOTION').tap()
  p.locator('#vtargets button[data-receiver="1"]').tap()
  choices=p.locator('#vadjust button').all_text_contents()
  assert len(choices)>1 and 'CANCEL' in choices,choices
  # select a real available destination and wait for completion.
  p.locator('#vadjust button').first.tap()
  p.wait_for_function("coachAdjustAudit().phase==='pre'&&coachAdjustAudit().motionLog.length>0",timeout=45000)
  assert audit()['legal'] and save()==saved
  role.select_option('qb');assert audit()['frame']==before['frame']
  role.select_option('both')
  # Both roles: select protection then snap. Blockers must be excluded from reads.
  adjust('SLIDE LEFT')
  if before['canProtect'][0]:adjust('6-MAN · RB')
  p.evaluate('armAdjustTouch()');button('SNAP BALL').tap();p.wait_for_function("adjustReady()&&coachAdjustAudit().phase==='live'",timeout=20000)
  if before['canProtect'][0]:assert p.locator('#vtargets button[data-receiver="4"]').is_disabled()
  if three:assert audit()['backend']=='gpu-engine2-preview' and audit()['skinActors']==22 and audit()['skinnedTeam']
  p.locator('#vtargets button[data-receiver="0"]').tap();p.wait_for_function("coachAdjustAudit().phase==='choose'")
  p.locator('#vactions [data-pass-style=touch]').tap();button('TEACH TAPE').wait_for(timeout=45000)
  post=audit();assert post['record']['type']=='touch' and post['record']['i']==0 and isinstance(post['record']['epa'],(int,float)),post
  button('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==(12 if before['canProtect'][0] else 15)
  assert not err,err
  print(json.dumps({'width':width,'mode':kind,'quickAndCustomMotion':True,'weighted3D':three,'roleResetExact':True,'staleDenied':True,'saveReadOnly':True,'protection':post['protection'],'actualSnap':post['record']}),flush=True)
  c.close()
 # Coach-only AI must honor the chosen protection, not allow manual QB actions.
 for width,kind in ([(320,'coach'),(390,'dynasty')] if not three else []):
  c=b.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  if kind=='dynasty':assert p.evaluate('prepareCoachAdjust()')=='BUF'
  else:p.locator('#vgamesettings > summary').tap();p.locator('#vmode').select_option('coach')
  p.wait_for_function(f"coachAdjustAudit().phase==='pre'&&coachAdjustAudit().mode==='{kind}'&&coachAdjustAudit().settled")
  p.locator('#vcoachrole').select_option('coach');button=lambda n:p.get_by_role('button',name=n,exact=True);audit=lambda:p.evaluate('coachAdjustAudit()')
  def adjust(name):
   p.locator('#vplaymenu').tap();button('PROTECTION').tap();button(name).tap()
  assert audit()['canProtect'][0];adjust('SLIDE RIGHT');adjust('6-MAN · RB')
  p.locator('#vplaymenu').tap();button('MOTION').tap();button('QUICK SHIFT').tap()
  p.wait_for_function("coachAdjustAudit().phase==='pre'&&coachAdjustAudit().motionLog.length>0",timeout=45000)
  assert audit()['protection']=={'slide':1,'extra':1} and audit()['canProtect'][0]
  button('SNAP BALL').tap();p.wait_for_function("coachAdjustAudit().phase==='live'||coachAdjustAudit().phase==='post'",timeout=20000)
  if audit()['phase']=='live':assert not p.locator('#vtargets').is_visible()
  button('TEACH TAPE').wait_for(timeout=45000)
  post=audit();assert post['role']=='coach' and post['record'] is not None and post['record']['i']!=4 and isinstance(post['record']['epa'],(int,float)),post
  assert not err,err
  print(json.dumps({'width':width,'mode':kind,'coachOnlyAuto':True,'protection':post['protection'],'motion':post['motionLog'],'result':post['record']}),flush=True);c.close()
 b.close()
