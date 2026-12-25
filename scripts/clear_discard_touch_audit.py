"""Actual mobile controls and live/replay flight, standard and weighted full-team 3D.
The QA hook only pins the timeline at an actual reachable tick, not the result or flight.
"""
import json,mimetypes,os,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
candidate_raw=(root/'index.html').read_text()
# The exact conservative plan is used only to select a reproducible test case, including the old baseline.
helper=candidate_raw[candidate_raw.index('function clearDiscardArc('):candidate_raw.index('\nfunction canThrowAway(')].replace('function clearDiscardArc(','function auditClearDiscardArc(',1)
hook=helper+"""
startReferenceRequest=()=>{cancelReferenceRequest();};
let arm=null,rollReady=false,awayReady=false,chosenTime=null,draws=[],backends=new Set(),selectedInput=null;
const originalDraw=draw,originalFlight=drawFlight;
drawFlight=function(e,time){const out=originalFlight(e,time);if(e.discardFlight===true){let u=cl(time-e.release,0,e.travel),b=visibleBall(e,u),screen=screenBall(e,u);draws.push({phase,time,backend:performanceBackend(),point:b.p,height:b.height,screen:[screen.x,screen.y]});}return out;};
draw=function(){
 const r=originalDraw();
 if(['live','flight'].includes(phase)){backends.add(performanceBackend());}
 if(!arm||phase!=='live'||physicsPending)return r;
 if(!extended&&!rollReady&&t>=.60){rollReady=true;t=.60;playbackStamp=performance.now()+30000;originalDraw();}
 if(extended&&!awayReady){
  if(chosenTime===null){
   // Select the first legal observed geometry in the test fixture. The actual game action
   // waits for that tick. This is not a user policy or a path-selection mechanism.
   for(let k=Math.ceil((ex+.40)/DT);k*DT<limit-.075;k++){
    const at=k*DT,q=qb(at),f=frameAt(at),p=auditClearDiscardArc(q,goal(),f,scenarioInfo?.tracking);
    const prior=typeof auditPriorDiscardArc==='function'?auditPriorDiscardArc(q,goal(),f,scenarioInfo?.tracking):p;
    if(canThrowAway(q.x)&&(arm==='expanded'?!!p&&!prior:arm==='unchanged'?!!p&&!!prior:arm==='clean'?!!p:!p)){chosenTime=at;break;}
   }
  }
  if(chosenTime!==null&&t>=chosenTime){awayReady=true;t=chosenTime;playbackStamp=performance.now()+30000;selectedInput=structuredClone(simulationInput());originalDraw();}
 }
 return r;
};
window.armAway=kind=>{arm=kind;rollReady=false;awayReady=false;chosenTime=null;draws=[];backends.clear();selectedInput=null;};
window.auditPin=async serial=>{await loadHostedSeason(false);await loadCalibration();await requestRosters();deckSerial=serial;scenarioCache.clear();lastScenario=null;usedScripts.clear();prep();};
window.discardAudit=()=>{
 const f=frameAt(t),q=qb(t),e=record;
 return {phase,mode,t,limit,rollReady,awayReady,chosenTime,side,settled:!preShift,backend:performanceBackend(),weighted:engine2PreviewGPU?.batch?.skinnedTeam===true,mesh:lastLive3DMesh,backends:[...backends],q,gap:Math.min(...f.ru.map(d=>dist(d,q))),input:selectedInput,
  record:e?{result:e.result,gain:e.gain,score:e.score,release:e.release??null,end:e.end,from:e.from??null,target:e.target??null,discardFlight:e.discardFlight??null,discardEnvelope:e.discardEnvelope??null,decision:e.discardDecision??null,discardGap:e.discardGap??null,epa:e.epa,groups:filmThrowGroups(e).map(g=>({i:g.i,release:g.throws.map(a=>a.release),types:g.throws.map(a=>a.type)})),comparisonFrame:filmComparisonFrame(e),roll:e.rollVisual??null}:null,
  stats:structuredClone(sessionStats),rating:gameRating(sessionStats),draws,gameBoard:gameBoard&&structuredClone(gameBoard)};
};
window.clearDiscardDraws=()=>{draws=[]};
window.pinHalfClock=()=>{if(!driveBoard||!Number.isFinite(chosenTime))return false;driveBoard.quarter=2;driveBoard.seconds=Math.ceil(chosenTime)+1;gameBoard={...driveBoard};renderGameBoard();return true;};
"""
def run(b,src,w,weighted,kind,dir,candidate,serial,half=False,focus=False,daily=False,expected_flight=None,comparison_base=None,expect_decision=False):
 if expected_flight is None:expected_flight=candidate and kind=='clean'
 prior=''
 if comparison_base:
  old=(comparison_base/'index.html').read_text()
  prior=old[old.index('function clearDiscardArc('):old.index('\nfunction canThrowAway(')].replace('function clearDiscardArc(','function auditPriorDiscardArc(',1)
 raw=(src/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+prior+hook+raw[i:]
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if weighted else 'engine2surface=regular')
 if daily:q='?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam&engine2camera=classic' if weighted else ''
 c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
 def route(r):
  if not r.request.url.startswith(base):return r.abort()
  f=urlsplit(r.request.url[len(base):]).path or 'index.html'
  try:r.fulfill(body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:r.abort()
 c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.clock.set_fixed_time(datetime(2026,12,25,16,45,tzinfo=timezone.utc))
 p.goto(base+q,wait_until='domcontentloaded')
 if daily:p.locator('#navdaily').tap()
 p.evaluate('auditPin',serial)
 p.wait_for_function("discardAudit().phase==='pre'&&discardAudit().settled")
 if not focus and p.locator('#vliveui').input_value()!='full':
  if not p.locator('#vliveui').is_visible():p.locator('#vgamesettings > summary').tap()
  p.locator('#vliveui').select_option('full')
 if weighted:p.wait_for_function("discardAudit().backend==='gpu-engine2-preview'&&discardAudit().weighted",timeout=30000)
 btn=lambda n:p.get_by_role('button',name=n,exact=True)
 if not daily:btn('CALL PASS').tap();btn('STICK').tap()
 p.evaluate('armAway',kind);btn('SNAP BALL').tap()
 p.wait_for_function("discardAudit().rollReady&&discardAudit().phase==='live'",timeout=25000)
 if focus:p.locator('[data-focus-extend]').tap()
 else:p.get_by_role('button',name='Roll left' if dir<0 else 'Roll right',exact=True).tap()
 p.wait_for_function("discardAudit().awayReady||discardAudit().phase==='post'",timeout=45000)
 before=p.evaluate('discardAudit()')
 if not before['awayReady']:
  print('NO TEST TICK',w,weighted,kind,dir,serial,before['limit'],before['record'],flush=True);c.close();return None
 assert focus or before['side']==dir, before
 if half:assert p.evaluate('pinHalfClock()')
 # Choose throwaway with actual touchscreen control, no test-only result call.
 p.locator('[data-live-away]').tap()
 btn('TEACH TAPE').wait_for(timeout=45000);r=p.evaluate('discardAudit()')
 assert r['record']['result']=='THROW AWAY' and r['record']['gain']==0 and r['record']['score']==25,r
 assert r['stats']['attempts']==1 and r['stats']['away']==1 and r['stats']['readCount']==0 and r['stats']['picks']==0 and r['rating']=='39.6',r
 assert len(r['record']['groups'])==5 and all(len(g['types'])==3 for g in r['record']['groups'])
 at=before['chosenTime'];assert r['record']['comparisonFrame']==at and all(all(x==at for x in g['release']) for g in r['record']['groups'])
 if half:
  assert r['record']['epa']['expired']==expected_flight
  assert (r['record']['epa']['next'] is None)==expected_flight
 if expected_flight:
  assert r['record']['discardFlight'] is True and r['record']['release']==at and r['record']['end']>at+1.74
  assert len(r['draws'])>=3 and r['draws'][0]['time']>=at
  assert all(x['backend']==('gpu-engine2-preview' if weighted else 'gpu-field') for x in r['draws'] if x['phase']=='flight'),r['backends']
  assert 'Modeled clear loft' in p.locator('#vquickreview' if daily else '#vcoach').inner_text()
  if weighted:assert r['weighted'] and r['mesh']=='GPU-resident skinned team',r['mesh']
 else:
  assert r['record']['end']==at and not r['draws'],r
  if candidate:assert r['record']['discardFlight'] is False and ('not qualified' in p.locator('#vquickreview' if daily else '#vcoach').inner_text())
 if expect_decision:
  dec=r['record']['decision'];assert dec and dec['at']==at and dec['bestValue']>=dec['chosenValue'] and abs(dec['gap']-(dec['bestValue']-dec['chosenValue']))<1e-8,dec
  qtxt=p.locator('#vquickreview').inner_text();assert 'ARCADE PTS' in qtxt,qtxt
  if daily:assert 'BEST MODELED CHOICE AT DECISION' in qtxt and 'SAMPLED EARLIER REFERENCE' not in qtxt,qtxt
  if not daily:assert 'DISCARD DECISION · SAME INSTANT' in p.locator('#vcoach').inner_text()
 btn('TEACH TAPE').tap()
 if expect_decision:
  p.locator('#vtapenext').tap();p.locator('#vtapenext').tap()
  assert 'modeled value' in p.locator('#vtape').inner_text() and 'Discard ' in p.locator('#vtape').inner_text()
 p.locator('#vtapeadvanced').tap();assert p.get_by_role('region',name='Passing options at the throwaway').locator('button[data-pass-type]').count()==15
 if expect_decision:
  note=p.locator('#vfilmnotes').inner_text()
  assert 'DISCARD DECISION · SAME INSTANT' in note and 'Arcade points (not a passing grade)' in note and 'incomplete pass attempt in NFL passer rating' in note,note
 btn('DECISION FRAME').tap();assert p.evaluate('discardAudit().t')==at
 alt=p.get_by_role('region',name='Passing options at the throwaway').locator('button[data-pass-type]').first
 alt.tap();assert p.evaluate('discardAudit().t')==at
 btn('DECISION FRAME').tap()
 if expected_flight:
  p.evaluate('clearDiscardDraws()');frac=(at+.33*(r['record']['end']-at))/r['record']['end'];p.locator('#vscrub').evaluate("(el,n)=>{el.value=n;el.dispatchEvent(new Event('input',{bubbles:true}));}",round(1000*frac))
  f=p.evaluate('discardAudit()');assert f['draws'] and f['draws'][-1]['phase']=='film',f
  assert 'No receiver targeted' in p.locator('#vcompare').inner_text() and 'Est. pick' not in p.locator('#vcompare').inner_text()
  if os.getenv('DISCARD_SCREENSHOTS') and daily:
   p.locator('#vfield').scroll_into_view_if_needed();p.screenshot(path=str(Path(os.environ['DISCARD_SCREENSHOTS'])/f'{w}-daily-midflight-{weighted}.png'))
  btn('END OF PLAY').tap();end=p.evaluate('discardAudit()');assert end['t']==r['record']['end']
  d=end['draws'][-1];assert abs(d['point']['x'])>80/3 and d['point']['z']>0 and abs(d['height']-.1)<1e-7,d
 btn('BACK TO GRADE').tap()
 assert p.evaluate('discardAudit().record')==r['record'] and p.evaluate('discardAudit().stats')==r['stats'] and not errors,errors
 if os.getenv('DISCARD_SCREENSHOTS') and not half and not focus:
  p.locator('#vfield').scroll_into_view_if_needed();p.screenshot(path=str(Path(os.environ['DISCARD_SCREENSHOTS'])/f'{w}-{kind}-{weighted}-{candidate}.png'))
 print(json.dumps({'width':w,'weighted':weighted,'candidate':candidate,'kind':kind,'dir':before['side'],'half':half,'focus':focus,'daily':daily,'serial':serial,'at':at,'gap':before['gap'],'record':r['record'],'stats':r['stats'],'drawCount':len(r['draws']),'mesh':r['mesh'],'backends':r['backends'],'errors':errors}),flush=True)
 c.close();return {'input':before['input'],'record':r['record'],'stats':r['stats'],'rating':r['rating']}
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
  normal=Path(sys.argv[1]);serial=1798142400000
  for w,kind,dir in [(320,'clean',-1),(390,'clean',1),(320,'pressure',-1),(390,'pressure',1)]:
   a=run(b,normal,w,False,kind,dir,False,serial)
   if a is None:raise AssertionError('Pick another deterministic fixture for actual reachable tick')
   c=run(b,root,w,False,kind,dir,True,serial)
   d=run(b,root,w,True,kind,dir,True,serial)
   assert c==d,('renderer changed mechanics',w,kind)
   assert a['input']==c['input'] and a['record']['comparisonFrame']==c['record']['comparisonFrame'],('input differs',w,kind)
   for k in ('result','gain','score','groups','roll'):assert a['record'][k]==c['record'][k],(w,kind,k)
   for k in a['stats']:
    if k not in ('epaSum','epaCount','epaEmpirical'):assert a['stats'][k]==c['stats'][k],(w,kind,k,a['stats'][k],c['stats'][k])
  b.close()
