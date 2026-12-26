"""Real mobile Season scramble and sack, dropback counters and badge scope."""
import json,mimetypes,os,re,sys
from pathlib import Path
from urllib.parse import urlsplit
from datetime import datetime,timezone
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
hook="""
let holdEnabled=false,held=false;const originalDraw=draw;
draw=function(){const r=originalDraw();if(holdEnabled&&phase==='live'&&!physicsPending&&!held&&t>=.95){held=true;t=.95;playbackStamp=performance.now()+30000;}return r;};
window.pinEscape=async()=>{await loadHostedSeason(false);await loadCalibration();await requestRosters();const c=ensureRoster(makeCamp('season',1,[],'BUF'));campaigns.season=c;beginCampaign('season');restoreCampaign();deckSerial=1798142400000;scenarioCache.clear();lastScenario=null;usedScripts.clear();prep();};
window.armEscape=x=>{holdEnabled=x;held=false;};
window.escapeAudit=()=>({phase,held,settled:!preShift,record:record&&JSON.parse(JSON.stringify(record)),game:structuredClone(camp.gameStats),campaign:structuredClone(camp.stats),sample:liveQBMatch(camp.gameStats,sessionHistory)?.playStyle??null});
window.testScope=()=>{const old=camp.stats;camp.stats={...old,attempts:0,sacks:100,scrambleAtt:0,away:0,picks:0,readCount:0,depthSum:0,styleDBN:100,styleDBSack:100,styleDBScramble:0,styleDBUnassigned:0,styleDBPick:0,styleDBShortRB:0,styleDBBehind:0,styleDBShort:0,styleDBMiddle:0,styleDBDeep:0};showLiveQBMatch(record);const badge=$('vqbmatch').innerText;camp.stats=old;showLiveQBMatch(record);return badge;};
"""
raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,24,20,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded')
 p.evaluate('pinEscape()');p.wait_for_function("escapeAudit().phase==='pre'&&escapeAudit().settled")
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 p.evaluate('armEscape(true)');btn('SNAP BALL').tap();p.wait_for_function("escapeAudit().held&&escapeAudit().phase==='live'");print(json.dumps({'stage':'live','actions':p.locator('#vactions button').evaluate_all("els=>els.map(b=>({text:b.textContent,aria:b.getAttribute('aria-label'),focus:b.dataset.focusRun,qb:b.dataset.qbRun}))")}),flush=True)
 p.locator('#vactions button[data-focus-run],#vactions button[data-qb-run]').tap(timeout=10000);btn('TEACH TAPE').wait_for(timeout=45000)
 a=p.evaluate('escapeAudit()');assert a['record']['result']=='SCRAMBLE',a['record']['result'];assert a['sample']['n']==1 and a['sample']['counts']==[0,1,0,0,0,0,0,0,0],a
 report=p.locator('#vcoach .qb-report').first;assert report.get_by_text('CLOSEST PLAY-STYLE REFERENCE',exact=True).is_visible()
 print(json.dumps({'mode':'season','action':'scramble','yards':a['record']['gain'],'dropbacks':a['sample']['n'],'counts':a['sample']['counts']}),flush=True)
 btn('NEXT SNAP').tap();p.wait_for_function("escapeAudit().phase==='pre'&&escapeAudit().settled");p.evaluate('armEscape(false)');btn('SNAP BALL').tap();btn('TEACH TAPE').wait_for(timeout=45000)
 z=p.evaluate('escapeAudit()');assert z['record']['result']=='SACK',z['record']['result'];assert z['sample']['n']==2 and z['sample']['counts']==[1,1,0,0,0,0,0,0,0],z
 before=p.evaluate("localStorage.getItem('pg-campaign-v1')");badge=p.evaluate('testScope()');assert '2 dropbacks' in badge and '100 dropbacks' not in badge,badge;assert p.evaluate("localStorage.getItem('pg-campaign-v1')")==before
 assert not err,err
 if os.getenv('QB_STYLE_SCREENSHOT'):p.locator('#vcoach .qb-report').first.screenshot(path=os.environ['QB_STYLE_SCREENSHOT'])
 print(json.dumps({'mode':'season','action':'sack','yards':z['record']['gain'],'dropbacks':z['sample']['n'],'counts':z['sample']['counts'],'currentGameBadge':badge,'readonly':True}),flush=True)
 c.close();b.close()
