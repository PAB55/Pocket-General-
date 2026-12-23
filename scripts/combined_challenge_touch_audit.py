"""Verify preset and direct release controls in both Daily Five modes on two widths."""
import os,json,mimetypes,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
{let plan=null,fired=false,chosenPhase=null,selected=null,releaseError=null;
const originalDraw=draw;
draw=function(){
 const v=originalDraw();
 if(plan&&phase==='live'&&!physicsPending&&!fired&&t>=plan.at){
  fired=true;queueMicrotask(()=>{try{
   if(phase!=='live')return;t=plan.at;playbackStamp=performance.now()+1000;
   const i=availableReceiver(plan.i,t)?plan.i:readProgression().find(j=>availableReceiver(j,t));
   choose(i);chosenPhase=phase;selected=pick;
   const b=document.querySelector(eliteMode()?'#vadjust [data-trajectory='+plan.type+']':'#vactions [data-pass-style='+plan.type+']');
   if(!b||b.disabled)throw Error('Throw unavailable');b.click();
  }catch(e){releaseError=String(e);}});
 }
 return v;
};
window.armChallenge=p=>{plan=p;fired=false;chosenPhase=null;selected=null;releaseError=null;};
window.challengeAudit=()=>({phase,ready:!preShift,n,id:scenarioInfo.id,seed:seedPlay,setup:s.slice(0,6),board:structuredClone(gameBoard),elite:eliteMode(),
 timeouts:eliteState.timeouts,penalty:eliteState.penalty,preview:elitePreviewStage(performance.now(),eliteState),aud,positions:s[6].map(p=>p[0].slice()),motionCount:motionLog.length,
 selected,chosenPhase,releaseError,receipt:record?{result:record.result,reason:record.deadReason,gain:record.gain,release:record.release,i:record.i,type:record.type,epa:record.epa?.value,
 score:record.score,catchAttempt:record.catchAttempt??null,passContact:record.passContact??null}:null,stats:structuredClone(sessionStats),rating:gameRating(sessionStats)});}
"""
def play(browser,path,width,elite):
 raw=(path/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+HOOK+raw[i:]
 ctx=browser.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def route(q):
  if not q.request.url.startswith(BASE):return q.abort()
  f=urlsplit(q.request.url[len(BASE):]).path or 'index.html'
  if f.startswith('data/scenarios/'):return q.abort()
  try:q.fulfill(status=200,body=html if f=='index.html' else (path/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 ctx.route('**/*',route);p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.clock.set_fixed_time(datetime(2026,12,19,19,tzinfo=timezone.utc))
 p.goto(BASE,wait_until='domcontentloaded');print('BOOT',path.name,errors,flush=True)
 p.locator('#navdaily').tap()
 if elite:
  p.locator('#vgamesettings summary').first.tap()
  p.locator('#velite').select_option('elite')
 button=lambda n:p.get_by_role('button',name=n,exact=True)
 rows=[]
 for j in range(5):
  p.wait_for_function("challengeAudit().phase==='pre'&&challengeAudit().ready")
  pre=p.evaluate('challengeAudit()')
  assert pre['elite']==elite
  if elite:
   assert pre['timeouts']==(1 if j==0 else 0)
   assert not button('MOTION').is_visible() and not button('AUDIBLE').is_visible()
   button('START ELITE SNAP').tap()
   if j==0:
    button('TIMEOUT · 1').tap()
    assert p.evaluate('challengeAudit().timeouts')==0
   if j==4:
    assert pre['setup'][1:4]==['4th',7,75] and pre['board']['seconds']==8 and pre['board']['diff']==-4
  else:
   # Adjustment buttons are under the pre-snap details disclosure.
   if not button('MOTION').is_visible():
    p.locator('#vplaymenu').tap()
   assert button('AUDIBLE').is_visible() and button('MOTION').is_visible()
   if j==0:
    button('MOTION').tap()
    p.wait_for_function("challengeAudit().phase==='pre'&&challengeAudit().ready")
    motion=p.evaluate('challengeAudit()')
    assert motion['motionCount']>pre['motionCount'],(pre,motion)
    if not button('AUDIBLE').is_visible():p.locator('#vplaymenu').tap()
    button('AUDIBLE').tap()
    assert p.evaluate('challengeAudit().aud')==1
  pre=p.evaluate('challengeAudit()')
  p.evaluate('armChallenge',{'at':[.95,1.10,1.25,.90,1.15][j],'i':j,'type':['bullet','touch','lob','bullet','touch'][j]})
  button('SNAP BALL').tap()
  p.wait_for_function("challengeAudit().phase==='post'||challengeAudit().releaseError",timeout=25000)
  post=p.evaluate('challengeAudit()');assert not post['releaseError'],post
  button('TEACH TAPE').wait_for(timeout=15000)
  assert post['chosenPhase']==('live' if elite else 'choose')
  assert post['receipt']['release']==[.95,1.10,1.25,.90,1.15][j]
  assert post['stats']['snaps']==j+1 and isinstance(post['receipt']['epa'],(int,float))
  if j<4:assert not p.locator('#vqbmatch').is_visible()
  else:
   assert p.locator('#vqbmatch').is_visible()
   if elite:
    assert p.get_by_text('ELITE · MONEY SNAP',exact=True).count()
  button('Compare every throw').tap()
  assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
  assert p.evaluate('challengeAudit().receipt')==post['receipt']
  button('BACK TO GRADE').tap()
  rows.append({k:post[k] for k in ('id','seed','setup','receipt','rating','stats','timeouts','penalty','chosenPhase','selected','aud','motionCount')})
  print(path.name,width,elite,j,post['receipt']['result'],post['receipt']['release'],flush=True)
  button('RESULTS' if j==4 else 'NEXT SNAP').tap()
 assert not errors,errors
 ctx.close()
 return rows
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
  for width in (320,390):
   for elite in (False,True):
    a=play(b,Path(sys.argv[1]),width,elite);c=play(b,Path(__file__).resolve().parents[1],width,elite)
    assert a==c,[(x,y) for x,y in zip(a,c) if x!=y]
    Path('/tmp/combined-challenge-'+str(width)+'-'+str(elite)+'.json').write_text(json.dumps([a,c],indent=2))
    print('EXACT MATCH',width,elite,len(a),flush=True)
  b.close()
