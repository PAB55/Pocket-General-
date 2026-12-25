"""Actual own rush totals and statistical opponent coverage on mobile-sized touch."""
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
window.callFinalKick=()=>{camp.quarter=4;camp.seconds=180;camp.next.seconds=180;camp.next.down=4;camp.next.need=7;camp.next.spot=25;restoreCampaign();saveCamp();};
window.forceRushingFinal=()=>{camp.quarter=4;camp.seconds=1;camp.next.seconds=1;camp.next.down=4;camp.next.need=7;camp.next.spot=25;restoreCampaign();saveCamp();};
window.archiveRushingAudit=()=>{const old=camp,arch=archiveFranchiseYear(old),fresh=ensureRoster(makeCamp('dynasty',old.year+1,[arch],old.team));campaigns.dynasty=fresh;beginCampaign('dynasty');return arch;};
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
  p.evaluate('callFinalKick()');button('PUNT').tap();p.wait_for_function("callAudit().phase==='post'",timeout=45000)
  if not p.evaluate('callAudit().pending'):
   p.evaluate('forceRushingFinal()');button('PUNT').tap();p.wait_for_function("callAudit().pending===true",timeout=45000)
  state=p.evaluate('callAudit()');g=state['results'][-1];assert state['summary'] is not None,state
  assert [e['name'] for e in state['summary']][:3]==['QUICK GAME','INSIDE ZONE','PUNT'],state
  assert g['stats']['rushAtt']==1 and g['opponentSnaps']>0 and g.get('opponentDefense',{}).get('box',{}).get('snaps',0)==0,g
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
  d.get_by_role('tab',name='Leaders').tap()
  rushing=d.get_by_role('region',name='Recorded league rushing')
  own=rushing.get_by_role('row').filter(has=p.get_by_role('rowheader',name='BUF',exact=False))
  a=g['stats'];expected=['1 / 1',str(a['rushAtt']),str(a['rushYds']),str(a['rushTD']),f"{a['rushYds']/a['rushAtt']:.2f}",f"{a['rushYds']:.1f}"]
  assert own.locator('td').all_text_contents()==expected,(own.inner_text(),expected)
  assert own.get_by_text('Complete coverage · 1 player/team').is_visible()
  opp=rushing.get_by_role('row').filter(has=p.get_by_role('rowheader',name=g['opponent'],exact=False))
  assert opp.locator('td').all_text_contents()==['0 / 1','—','—','—','—','—']
  assert opp.get_by_text('No known boxes · 1 missing').is_visible()
  assert before==save() and not errors,errors
  p.reload(wait_until='domcontentloaded');p.wait_for_function("callAudit().pending===true")
  assert p.evaluate('callAudit().summary')==state['summary']
  arch=p.evaluate('archiveRushingAudit()');assert arch['results'][-1]['playerLog']['calls']==g['playerLog']['calls']
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap();d.get_by_role('tab',name='History').tap()
  saved_archive=save()
  d.get_by_text('Year 1 · Archived',exact=False).first.tap()
  d.get_by_text('Archived play-call usage',exact=True).tap()
  archived=d.get_by_role('region',name='Year 1 Regular season called plays')
  assert archived.is_visible() and archived.get_by_role('rowheader',name='INSIDE ZONE Designed run').count()==1
  assert archived.get_by_role('rowheader',name='QUICK GAME Pass').count()==1
  assert saved_archive==save() and not errors,errors
  print(json.dumps({'width':w,'entries':state['summary'],'rushingOwn':expected,'statisticalOpponent':g['opponent'],'reconciled':True,'readOnly':True,'reload':True,'archivedActualCalls':True,'errors':errors}),flush=True)
  c.close()
 b.close()
