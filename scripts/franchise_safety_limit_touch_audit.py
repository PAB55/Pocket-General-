"""Mobile game UI fault injection: force the no-contact safety cutoff, not an invented NFL outcome.
Normal first and final snaps run the actual game. Compare baseline/candidate team stats, outcomes, clock, save.
"""
import json,mimetypes,os,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
hook="""
// Both arms use the original synchronous reference fallback for deterministic grading.
startReferenceRequest=()=>{};
window.capAudit=()=>({phase,mode,pending:camp?.pending,log:camp?.playerGameLog,stats:camp?.gameStats,results:camp?.results,summary:camp?.results?.length?franchiseCallLedger(camp.results.at(-1)):null,mix:camp?.results?.length?franchiseOffensiveMix(camp.results.at(-1)):null,next:camp?.next,globalN:n,record:record&&{result:record.result,gain:record.gain,epa:record.epa?.value??null,end:record.end,clock:record.clockDetail,score:record.score}});
window.capFixture=async()=>{await loadHostedSeason(false);await loadCalibration();await requestRosters();camp.quarter=4;camp.seconds=300;camp.next.seconds=300;camp.points=35;camp.defPoints=0;camp.regulation=true;camp.coachRole='both';restoreCampaign();deckSerial=1798142400000;scenarioCache.clear();lastScenario=null;usedScripts.clear();prep();saveCamp();};
window.capFinalKick=()=>{camp.quarter=4;camp.seconds=1;camp.next.seconds=1;camp.next.down=4;camp.next.need=7;camp.next.spot=25;restoreCampaign();saveCamp();};
window.capRelease=()=>{if(phase!=='live')return false;t=.85;playbackStamp=performance.now()+1000;choose(1);return phase==='choose';};
// Test-only injection activates the real closePocket() branch. We do not change finish(), result, stats or ledger.
window.capNoContactFixture=()=>{if(phase!=='live'||physicsPending||calledRun)return false;limit=MAX_LIVE;contactTime=null;contactRusher=null;t=MAX_LIVE-.01;playbackStamp=performance.now()-30;return true;};
"""
def run(b,src,w,candidate):
 raw=(src/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
 c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
 def route(r):
  if not r.request.url.startswith(base):return r.abort()
  f=urlsplit(r.request.url[len(base):]).path or 'index.html'
  try:r.fulfill(body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:r.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.clock.set_fixed_time(datetime(2026,12,25,16,40,tzinfo=timezone.utc))
 p.goto(base,wait_until='domcontentloaded')
 p.locator('#navseason').tap();d=p.get_by_role('dialog');d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
 d.get_by_role('tab',name='Overview').tap();d.get_by_label('Choose franchise team').select_option('BUF')
 d.get_by_role('button',name='START DYNASTY',exact=True).tap()
 p.wait_for_function("capAudit().mode==='dynasty'&&capAudit().phase==='pre'")
 p.evaluate('capFixture()');button=lambda n:p.get_by_role('button',name=n,exact=True)
 button('CALL PASS').tap();button('QUICK CONCEPTS · 12').tap();button('QUICK GAME').tap();button('SNAP BALL').tap()
 p.wait_for_function("capAudit().phase==='live'");assert p.evaluate('capRelease()')
 p.locator('#vactions [data-pass-style=touch]').tap();button('TEACH TAPE').wait_for(timeout=45000)
 first=p.evaluate('capAudit()');assert first['stats']['attempts']==1,first
 p.get_by_role('button',name='NEXT SNAP' if button('NEXT SNAP').count() else 'NEXT DRIVE',exact=True).tap();p.wait_for_function("capAudit().phase==='pre'")
 button('CALL PASS').tap();button('FLOOD').tap();button('SNAP BALL').tap()
 p.wait_for_function("capAudit().phase==='live'");assert p.evaluate('capNoContactFixture()')
 button('TEACH TAPE').wait_for(timeout=45000)
 capped=p.evaluate('capAudit()');assert capped['record']['result']=='PLAY DEAD' and capped['record']['end']==8 and capped['record']['epa'] is None,capped
 assert capped['stats']['attempts']==first['stats']['attempts'] and capped['stats']['sacks']==first['stats']['sacks'] and capped['stats']['rushAtt']==first['stats']['rushAtt'] and capped['stats']['epaCount']==first['stats']['epaCount'] and capped['stats']['snaps']==first['stats']['snaps']+1
 assert p.get_by_text('The simulation reached its eight-second safety limit without a sack. No pass was attempted.',exact=False).count()>0
 if candidate:assert capped['log']['calls']['entries'][-1]=={'snap':1,'name':'FLOOD','style':'standard','result':'PLAY DEAD','gain':0,'epa':None,'safetyLimit':8}
 else:assert capped['log']['calls']['invalid'] is True
 p.evaluate('capFinalKick()');button('PUNT').tap();p.wait_for_function("capAudit().pending===true",timeout=45000)
 state=p.evaluate('capAudit()');g=state['results'][-1]
 assert g['stats']['snaps']==3 and g['stats']['attempts']==1 and g['stats']['kicks']==1 and g['stats']['epaCount']==2
 assert (state['summary'] is not None)==candidate and (state['mix'] is not None)==candidate
 if candidate:
  assert [e['result'] for e in state['summary']]==[first['record']['result'],'PLAY DEAD','PUNT']
  assert state['mix']['cap']==1
  p.locator('#navseason').tap();d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')");before=save()
  d.get_by_role('tab',name='Team stats').tap()
  calls=d.get_by_role('region',name='Called play efficiency');mix=d.get_by_role('region',name='Offensive tendencies by game')
  assert calls.get_by_text('Regular season · 1 of 1 finals with complete calls',exact=True).is_visible()
  assert mix.get_by_text('Regular season · 1 of 1 finals reconciled',exact=True).is_visible()
  assert calls.get_by_role('columnheader',name='Limit',exact=True).count()==1 and mix.get_by_role('columnheader',name='Limit',exact=True).count()==1
  flood=calls.get_by_role('row').filter(has_text='FLOOD').first.locator('td').all_text_contents()
  assert flood==['1','50.0%','0/0','0','0','0','1','0','—','0'],flood
  assert d.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
  if os.getenv('CAP_SCREENSHOTS'):
   calls.scroll_into_view_if_needed();p.screenshot(path=str(Path(os.environ['CAP_SCREENSHOTS'])/f'{w}-calls.png'))
  d.get_by_role('tab',name='Recaps').tap();d.get_by_text('RECORDED PLAY CALLS · 2',exact=True).tap()
  assert d.get_by_role('region',name='Game called plays').is_visible()
  assert d.get_by_text('Safety-limit snaps',exact=True).count()>0
  assert before==save()
  d.locator('#dashclose').tap();p.reload(wait_until='domcontentloaded');p.wait_for_function("capAudit().pending===true");assert p.evaluate('capAudit().summary')==state['summary']
 assert not errors,errors
 print(json.dumps({'width':w,'candidate':candidate,'first':first['record'],'cap':capped['record'],'finalStats':g['stats'],'callLedgerValid':state['summary'] is not None,'mixValid':state['mix'] is not None,'errors':errors}),flush=True)
 c.close()
 return {'first':first['record'],'cap':capped['record'],'punt':state['record'],'stats':g['stats'],'points':g['points'],'opp':g['opp']}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w in (320,390):
  before=run(b,Path(sys.argv[1]),w,False);after=run(b,root,w,True);assert before==after,(before,after)
 b.close()
