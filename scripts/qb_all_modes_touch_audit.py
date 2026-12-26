"""Phone-sized real taps, sample-scope UI checks, matched physical records."""
import json,mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
hook="""
let held=false;const originalDraw=draw;
draw=function(){
 const r=originalDraw();
 if(phase==='live'&&!physicsPending&&!held&&t>=.95){held=true;t=.95;playbackStamp=performance.now()+30000;}
 return r;
};
window.qbAuditPin=async kind=>{
 await loadHostedSeason(false);await loadCalibration();await requestRosters();
 if(['season','career','dynasty'].includes(kind)){
  const c=ensureRoster(makeCamp(kind,1,[],'BUF'));campaigns[kind]=c;beginCampaign(kind);if(kind==='dynasty')c.coachRole='both';restoreCampaign();
 }
 deckSerial=1798142400000;scenarioCache.clear();lastScenario=null;usedScripts.clear();prep();
};
window.qbAudit=()=>({phase,held,settled:!preShift,receiver:readProgression().find(i=>availableReceiver(i,t)),stats:structuredClone(sessionStats),lifetime:structuredClone(lifetime),camp:camp&&structuredClone(camp.stats),game:camp&&structuredClone(camp.gameStats),record:record&&JSON.parse(JSON.stringify(record)),match:liveQBMatch(isCampaign()?camp.stats:sessionStats),gameMatch:liveQBMatch(isCampaign()?camp.gameStats:null,sessionHistory),rating:gameRating(isCampaign()?camp.gameStats:sessionStats)});
window.qbAuditScopes=()=>{
 if(!camp)return null;
 const old=camp.stats,originalName=liveQBMatch(camp.gameStats,sessionHistory).pattern.ranks[0].name;
 camp.stats={...old,readCount:100,releaseSum:200,depthSum:-500,tight:0,styleDepthN:100,styleDepthBehind:100,styleDepthShort:0,styleDepthMiddle:0,styleDepthDeep:0};
 const cumulativeName=liveQBMatch(camp.stats).pattern.ranks[0].name;
 showLiveQBMatch(record);
 const badge=$('vqbmatch').innerText;camp.stats=old;showLiveQBMatch(record);
 return {originalName,cumulativeName,badge};
};
window.qbAuditRolling=()=>{const d=document.createElement('div');d.id='audit-rolling';d.innerHTML=comparison();document.body.append(d)};
"""
def run(b,repo,w,kind,candidate):
 raw=(repo/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
 c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  if f.endswith('qb-playstyle-2026.js'):return q.abort() # exercise the earlier depth-only report
  try:q.fulfill(body=html if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc))
 p.goto(base,wait_until='domcontentloaded')
 if kind=='coach':
  p.locator('#vgamesettings > summary').tap();p.locator('#vmode').select_option('coach');p.locator('#vcoachrole').select_option('both')
 p.evaluate('qbAuditPin',kind)
 p.wait_for_function("qbAudit().phase==='pre'&&qbAudit().settled")
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 btn('SNAP BALL').tap();p.wait_for_function("qbAudit().held&&qbAudit().phase==='live'")
 receiver=p.evaluate('qbAudit().receiver');assert receiver is not None
 p.locator(f'#vtargets button[data-receiver="{receiver}"]').tap()
 p.locator('#vactions [data-pass-style=bullet]').tap()
 btn('TEACH TAPE').wait_for(timeout=45000)
 st=p.evaluate('qbAudit()');assert st['record']['release']==.95 and st['stats']['readCount']==1,st
 save=lambda:p.evaluate("JSON.stringify([localStorage.getItem('pg-campaign-v1'),localStorage.getItem('pg-private-history'),localStorage.getItem('pg-stats-v1')])")
 before=save();report=p.locator('#vcoach .qb-report').first
 if not candidate and kind!='coach':
  scope=p.evaluate('qbAuditScopes()');print(json.dumps({'baselineScope':scope}),flush=True)
 if candidate:
  match=st['gameMatch'];text=report.inner_text();assert 'NFL QB THROWING PATTERN' in text and 'Five snaps are a small sample' not in text,text
  assert 'PASSER RATING · RESULTS, NOT STYLE' in text and st['rating'] in text,text
  assert ('Current session · up to 100 targets' if kind=='coach' else 'Current game') in text
  assert '1 attempt' in text and 'PASSING RESULTS · SEPARATE FROM STYLE' in text
  assert match['pattern'] and sum(match['pattern']['bins'])==1
  for r in match['pattern']['ranks'][:3]:assert r['name'] in text and f"{r['outcome']['rating']:.1f}" in text
  assert report.get_by_role('list',name='NFL throwing pattern comparison').get_by_role('listitem').count()==4
  assert 'CLOSEST INTENDED-DEPTH REFERENCES' not in text
  table=report.get_by_role('list',name='NFL throwing pattern comparison');assert table.is_visible()
  report.get_by_text('Game timing and window context',exact=True).tap()
  if kind!='coach':
   scope=p.evaluate('qbAuditScopes()');assert scope['originalName']!=scope['cumulativeName'] and scope['originalName'] in scope['badge'] and scope['cumulativeName'] not in scope['badge'],scope
  assert 'not a player match' in p.locator('#vqbmatch').inner_text()
  assert 'not a player match' in p.locator('#vqbstatus').inner_text()
  assert table.evaluate("el=>Array.from(el.querySelectorAll('dd,h4,dt')).every(n=>n.getBoundingClientRect().right<=el.getBoundingClientRect().right+1 && n.scrollWidth<=n.clientWidth+1)")
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
  if os.getenv('QB_SCREENSHOTS'):report.screenshot(path=str(Path(os.environ['QB_SCREENSHOTS'])/f'{w}-{kind}-report.png'))
  assert save()==before
 # Actual lifetime tab, independently persisted attempts and same reference.
 p.locator('#navstats').tap();dlg=p.get_by_role('dialog');report=dlg.locator('.qb-report')
 if candidate:
  txt=report.inner_text();assert 'All modes · lifetime · 1 targeted pass' in txt and 'Your all modes · lifetime · 1 attempt' in txt,txt
  assert report.get_by_role('list',name='NFL throwing pattern comparison').is_visible()
 dlg.locator('#dashclose').tap()
 if candidate and kind in ['dynasty','career']:
  p.locator('#navcareer' if kind=='career' else '#navseason').tap()
  dlg=p.get_by_role('dialog')
  if kind=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('tab',name='Team stats',exact=True).tap()
  dlg.get_by_text('CAREER TOTALS · ALL SEASONS',exact=True).tap()
  report=dlg.locator('#fp-team .qb-report')
  assert 'Career total · 1 targeted pass' in report.inner_text()
  assert 'Your career total · 1 attempt' in report.inner_text()
  assert report.get_by_role('list',name='NFL throwing pattern comparison').is_visible()
  dlg.locator('#dashclose').tap()
 if candidate:
  p.evaluate('qbAuditRolling()')
  rolling=p.locator('#audit-rolling .qb-report')
  assert 'Rolling sample · up to 100 targets · 1 targeted pass' in rolling.inner_text()
  assert 'PASSER RATING · RESULTS, NOT STYLE' not in rolling.inner_text()
  assert rolling.get_by_role('list',name='NFL throwing pattern comparison').is_visible()
 assert save()==before and p.evaluate('qbAudit()')==st and not err,err
 print(json.dumps({'width':w,'mode':kind,'candidate':candidate,'result':st['record']['result'],'gain':st['record']['gain'],'EPA':st['record']['epa']['value'],'rating':st['rating'],'readonly':True}),flush=True)
 c.close();return st
def normalize(x):
 if isinstance(x,dict):return {k:normalize(v) for k,v in x.items() if k not in ('match','gameMatch') }
 if isinstance(x,list):return [normalize(v) for v in x]
 return x
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for width,kind in [(320,'coach'),(390,'season'),(320,'career'),(390,'dynasty')]:
  if os.getenv('QB_MODES') and kind not in os.environ['QB_MODES'].split(','):continue
  old=run(b,Path(sys.argv[1]),width,kind,False);new=run(b,root,width,kind,True);assert normalize(old)==normalize(new),kind
 b.close()
