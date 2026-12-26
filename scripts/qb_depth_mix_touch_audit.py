"""Matched actual Daily Five with recorded intent and optional comparison detail."""
import json, mimetypes, os, sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
BASE='https://pab55.github.io/Pocket-General-/'
HOOK="""
let fired=false,step=0;
const realDraw=draw;
draw=function(){
 const result=realDraw();
 const plan=[[0,.78,'bullet'],[1,1.10,'touch'],[2,1.30,'lob'],[3,.84,'bullet'],[4,1.25,'touch']][step];
 if(plan&&phase==='live'&&!physicsPending&&!fired&&t>=plan[1]){
  fired=true;queueMicrotask(()=>{if(phase!=='live')return;t=plan[1];playbackStamp=performance.now()+1000;
   const receiver=availableReceiver(plan[0],t)?plan[0]:readProgression().find(i=>availableReceiver(i,t));
   choose(receiver);document.querySelector('#vactions [data-pass-style='+plan[2]+']').click();
  });
 }
 return result;
};
window.armStyle=(n)=>{step=n;fired=false;};
window.setStyleProfile=data=>{liveProfiles['2026']=data;};
window.styleAudit=()=>{
 const e=record,m=liveQBMatch(sessionStats,null,true);
 return {phase,ready:!preShift,physics:{scenario:scenarioInfo?.id,result:e?.result,gain:e?.gain,release:e?.release,epa:e?.epa?.value,score:e?.score,stats:structuredClone(sessionStats),rating:gameRating(sessionStats)},
  intents:structuredClone(dailyStyleHistory),match:m?{u:m.u,count:m.count,ranks:m.ranks.slice(0,3).map(x=>({name:x.name,team:x.team,reference:x.reference,distance:x.distance}))}:null};
};
"""
def run(browser,root,width,candidate):
 raw=(root/'index.html').read_text();i=raw.rindex('})();');html=raw[:i]+HOOK+raw[i:]
 context=browser.new_context(viewport={'width':width,'height':844 if width==390 else 658},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
 def serve(q):
  u=q.request.url
  if not u.startswith(BASE):return q.abort()
  f=urlsplit(u[len(BASE):]).path or 'index.html'
  if f.endswith(('.json','.csv','.gz')):return q.abort()
  try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 context.route('**/*',serve);p=context.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.clock.set_fixed_time(datetime(2026,12,17,23,tzinfo=timezone.utc))
 p.goto(BASE,wait_until='domcontentloaded')
 p.evaluate('setStyleProfile',json.loads((root/'data/profiles/2026.json').read_text())['profile'])
 p.locator('#navdaily').tap()
 button=lambda label:p.get_by_role('button',name=label,exact=True)
 records=[]
 for j in range(5):
  p.wait_for_function("styleAudit().phase==='pre'&&styleAudit().ready")
  p.evaluate('armStyle',j)
  button('SNAP BALL').tap()
  button('TEACH TAPE').wait_for(timeout=25000)
  state=p.evaluate('styleAudit()');records.append(state)
  assert len(state['intents'])==j+1,state
  print(width,candidate,j,state['physics']['result'],flush=True)
  if j<4:
   assert not p.locator('#vqbmatch').is_visible()
   assert not p.get_by_text('Compare all three depth references',exact=True).count()
  else:
   assert len(state['match']['ranks'])==3
   report=p.locator('#vcoach .qb-report').first
   assert report.get_by_text('YOUR FIVE-SNAP PERFORMANCE').count()
   if candidate:
    assert report.get_by_text('YOUR SIMULATED TENDENCIES',exact=True).is_visible()
    mix=report.get_by_role('list',name='NFL throwing pattern comparison');assert mix.is_visible() and mix.get_by_role('listitem').count()==4
    assert report.get_by_text('PASSING RESULTS · SEPARATE FROM STYLE',exact=True).is_visible()
    resultcards=report.get_by_role('list',name='Passing results against depth-pattern references');assert resultcards.get_by_role('listitem').count()==4
    for card in (mix,resultcards):assert card.evaluate("el=>Array.from(el.querySelectorAll('dd,h4,dt')).every(n=>n.getBoundingClientRect().right<=el.getBoundingClientRect().right+1 && n.scrollWidth<=n.clientWidth+1)")
    assert 'one throw changes these shares by 20.0' in report.inner_text()
    assert sum(state['physics']['stats'][k] for k in ('styleDepthBehind','styleDepthShort','styleDepthMiddle','styleDepthDeep'))==5
    assert report.get_by_text('NFL TARGET-DEPTH BENCHMARK',exact=True).is_visible()
    assert 'not a player match' in p.locator('#vqbmatch').inner_text()
    assert 'not used to select a player' in report.inner_text()
    detail=report.get_by_text('Compare all three depth references',exact=True);detail.tap()
    cards=report.get_by_role('list',name='Target-depth benchmarks and context')
    assert cards.is_visible()
    rows=cards.get_by_role('listitem')
    u=state['match']['u']
    assert rows.nth(0).locator('dd').all_text_contents()==[f'{u[0]:.2f} s',f'{u[1]:.1f}%',f'{u[2]:.1f} yd','—']
    for k,r in enumerate(state['match']['ranks']):
     row=rows.nth(k+1)
     assert r['name'] in row.locator('h4').inner_text()
     a=r['reference'];assert row.locator('dd').all_text_contents()==[f'{a[0]:.2f} s',f'{a[1]:.1f}%',f'{a[2]:.1f} yd',f"{r['distance']:.2f} yd"]
    assert cards.evaluate("el=>Array.from(el.querySelectorAll('dd,h4,dt')).every(n=>n.getBoundingClientRect().right<=el.getBoundingClientRect().right+1 && n.scrollWidth<=n.clientWidth+1)")
    assert report.get_by_text('Remove-one-throw check:',exact=False).is_visible()
    assert report.get_by_text('not statistical confidence',exact=False).is_visible()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
    assert p.evaluate('styleAudit()')==state
  button('RESULTS' if j==4 else 'NEXT SNAP').tap()
 assert not errors,errors
 context.close()
 return records
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
  for width in (320,390):
   old=run(b,Path(sys.argv[1]),width,False);new=run(b,Path(__file__).resolve().parents[1],width,True)
   # Existing async grade/reference races may vary final scoring; report raw
   # records and compare actual play outcomes and pre-outcome intent exactly.
   assert [r['intents'] for r in old]==[r['intents'] for r in new]
   assert [(r['match']['u'],r['match']['count']) for r in old]==[(r['match']['u'],r['match']['count']) for r in new]
   for a,c in zip(old,new):
    for k in ('scenario','result','gain','release','epa','rating'):assert a['physics'][k]==c['physics'][k],(k,a,c)
    assert a['physics']['stats']=={k:v for k,v in c['physics']['stats'].items() if not k.startswith('styleDepth')}
   Path('/tmp/qb-depth-mix-'+str(width)+'.json').write_text(json.dumps([old,new],indent=2))
   print(json.dumps({'width':width,'matched':5,'sameIntentAndPhysics':True,'responsiveDepthCards':True,'gradeEqual':[r['physics']['score'] for r in old]==[r['physics']['score'] for r in new]}),flush=True)
  b.close()
