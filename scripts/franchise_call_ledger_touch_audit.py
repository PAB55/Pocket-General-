"""Real mobile-sized UI on isolated test games. Clock and fourth down forced
for a short final; outcomes, called plays and stats are produced by game."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.callAudit=()=>({phase,mode,spot:s[3],down:s[1],concept:s[0],pending:camp?.pending,log:camp?.playerGameLog,stats:camp?.gameStats,results:camp?.results,summary:camp?.results?.length?franchiseCallLedger(camp.results.at(-1)):null,next:camp?.next,globalN:n,record:record&&{result:record.result,gain:record.gain,epa:record.epa?.value}});
window.callSeason=()=>{beginCampaign('season');callFixture();camp.seconds=1;camp.next.seconds=1;restoreCampaign();saveCamp();};
window.callFixture=()=>{camp.quarter=4;camp.seconds=300;camp.next.seconds=300;camp.points=35;camp.defPoints=0;camp.regulation=true;camp.coachRole='both';restoreCampaign();saveCamp();};
window.callFinalKick=()=>{camp.quarter=4;camp.seconds=1;camp.next.seconds=1;camp.next.down=4;camp.next.need=7;camp.next.spot=25;restoreCampaign();saveCamp();};
window.callRelease=()=>{if(phase!=='live')return false;t=.85;playbackStamp=performance.now()+1000;choose(1);return phase==='choose';};
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,h in [(320,658),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   f=urlsplit(r.request.url[len(base):]).path or 'index.html'
   try:r.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base,wait_until='domcontentloaded');p.locator('#navseason').tap()
  d=p.get_by_role('dialog');d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  d.get_by_role('tab',name='Overview').tap();d.get_by_label('Choose franchise team').select_option('BUF')
  d.get_by_role('button',name='START DYNASTY',exact=True).tap()
  p.wait_for_function("callAudit().mode==='dynasty'&&callAudit().phase==='pre'")
  p.evaluate('callFixture()');button=lambda n:p.get_by_role('button',name=n,exact=True)
  # Choose one audible preview, replace it with actual called concept.
  button('CALL PASS').tap();button('STICK').tap()
  button('CALL PASS').tap();button('QUICK CONCEPTS · 12').tap();button('QUICK GAME').tap()
  assert p.evaluate('callAudit().log') is None
  button('SNAP BALL').tap();p.wait_for_function("callAudit().phase==='live'")
  assert p.evaluate('callRelease()')
  p.locator('#vactions [data-pass-style=touch]').tap();button('TEACH TAPE').wait_for(timeout=45000)
  state=p.evaluate('callAudit()');assert state['log']['calls']['entries'][0]['name']=='QUICK GAME',state
  button('NEXT SNAP').tap();p.wait_for_function("callAudit().phase==='pre'")
  # Actual Coach play menu starts designed run. No RPO route mislabel.
  button('RUN BALL').tap();button('ZONE').tap();button('INSIDE ZONE').tap();button('RIGHT').tap()
  button('SNAP BALL').tap()
  button('TEACH TAPE').wait_for(timeout=45000)
  state=p.evaluate('callAudit()');assert state['log']['calls']['entries'][1]['name']=='INSIDE ZONE' and state['log']['calls']['entries'][1]['style']=='run',state
  p.evaluate('callFinalKick()');button('PUNT').tap();p.wait_for_function("callAudit().pending===true",timeout=45000)
  state=p.evaluate('callAudit()');g=state['results'][-1];assert state['summary'] is not None,state
  assert [e['name'] for e in state['summary']]==['QUICK GAME','INSIDE ZONE','PUNT'],state
  assert g['stats']['snaps']==3 and g['stats']['kicks']==1 and g['stats']['epaCount']==3
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')");before=save()
  d.get_by_role('tab',name='Recaps').tap();d.get_by_text('RECORDED PLAY CALLS · 2',exact=True).tap()
  assert d.get_by_role('region',name='Game called plays').is_visible()
  d.get_by_role('tab',name='Team stats').tap()
  book=d.get_by_role('region',name='Called play efficiency')
  assert book.get_by_text('Regular season · 1 of 1 finals with complete calls',exact=True).is_visible()
  assert book.get_by_role('rowheader',name='QUICK GAME Pass').count()==1
  assert book.get_by_role('rowheader',name='INSIDE ZONE Designed run').count()==1
  assert not book.get_by_text('PUNT',exact=True).count()
  assert book.get_by_role('region',name='Regular season called plays').evaluate('(el)=>el.clientWidth<=el.parentElement.clientWidth+1')
  assert before==save() and not errors,errors
  p.reload(wait_until='domcontentloaded');p.wait_for_function("callAudit().pending===true")
  assert p.evaluate('callAudit().summary')==state['summary']
  print(json.dumps({'width':w,'entries':state['summary'],'reconciled':True,'readOnly':True,'reload':True,'errors':errors}),flush=True)
  c.close()
 # RPO selected via ordinary campaign pre-snap protection menu; its name
 # stays separate from a designed run even though both share mesh routes.
 for w,h in [(320,658),(390,844)]:
  c=b.new_context(viewport={'width':w,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('callSeason()')
  p.wait_for_function("callAudit().mode==='season'&&callAudit().phase==='pre'")
  button=lambda n:p.get_by_role('button',name=n,exact=True)
  if p.locator('#vplaymenu').get_attribute('aria-expanded')=='false':p.locator('#vplaymenu').tap()
  button('PROTECTION').tap();button('RPO SLANT').tap();button('SNAP BALL').tap()
  p.wait_for_function("callAudit().phase==='live'")
  assert p.evaluate('callRelease()')
  p.locator('#vactions [data-pass-style=touch]').tap()
  p.wait_for_function("callAudit().pending===true",timeout=45000)
  state=p.evaluate('callAudit()')
  assert state['summary'] and state['summary'][0]['style']=='rpo' and state['summary'][0]['name']=='RPO SLANT',state
  assert not errors,errors
  print(json.dumps({'width':w,'rpo':state['summary'],'errors':errors}),flush=True);c.close()
 b.close()
