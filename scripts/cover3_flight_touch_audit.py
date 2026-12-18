import json, math, mimetypes, os, sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

src=Path(__file__).resolve().parents[1]
deep=os.environ.get('PG_DEEP_FIXTURE')=='1'
fixture=json.loads((src/'scripts/fixtures/cover3-deep-practice.json').read_text()) if deep else None
base='https://pab55.github.io/Pocket-General-/'
raw=(src/'index.html').read_text()
hook="""
let auditPlan=null;
const auditDraw=draw;
draw=function(){try{return auditDraw();}finally{
 if(auditPlan&&phase==='live'&&t>=auditPlan.at&&!physicsPending){
  const plan=auditPlan;auditPlan=null;
  queueMicrotask(()=>{if(phase==='live'){t=plan.at;playbackStamp=performance.now()+1000;choose(plan.slot);}});
 }
}};
window.auditFixture=(v)=>{
 settlePreShift();s=v.s;scenarioInfo={...scenarioInfo,...v.scenarioInfo};seedPlay=v.seedPlay;mir=v.mir;hot=v.hot;eyes=v.eyes;
 RECEIVERS=v.RECEIVERS;Object.assign(PROFILES,{[selectedQB]:v.PROFILES[v.selectedQB]});
 difficulty=v.difficulty;preState=v.preState;protection=v.protection;passStyle=v.passStyle;calledRun=v.calledRun;
 aud=v.aud;motionLog=v.motionLog;resetMotionHome();buildSim();header();preControls();draw();
};
window.auditPlan=(at,slot)=>{Object.assign(gameBoard,{quarter:3,seconds:480,offScore:7,defScore:7});auditPlan={at,slot};};
window.auditStatus=()=>({phase,mode,t,n,limit,active:cover3FlightPreviewActive(),
 request:simulationInput().cover3FlightPreview,seed:seedPlay,coverage:s?.[5],
 saves:[STATKEY,USED_KEY,'pg-private-history',CAMPKEY].map(k=>localStorage.getItem(k)),
 epaModel:record?.epa?.method??null,value:record?.epa?.value??null,
 record:record&&{i:record.i,type:record.type,release:record.release,result:record.result,gain:record.gain,end:record.end,
  epa:record.epa?.value??null,decision:record.decisionEPA,risk:record.risk},
 perf:window.PGPerf.snapshot()});
"""
mark=raw.rindex('})();')
html=raw[:mark]+hook+raw[mark:]

def btn(p,name): return p.locator('#vactions').get_by_role('button',name=name,exact=True)
def run(engine, width, flags, fallback, mode='cover3practice'):
  h=844 if width==390 else 658
  c=b.new_context(viewport={'width':width,'height':h},device_scale_factor=2,is_mobile=True,has_touch=True,service_workers='block')
  if fallback:c.add_init_script('window.Worker=undefined')
  worker_asset=[]
  def serve(r):
    if not r.request.url.startswith(base): return r.abort()
    f=urlsplit(r.request.url[len(base):]).path or 'index.html'
    if f=='engine/simulation-worker.js':worker_asset.append(r.request.url)
    try:r.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:r.abort()
  c.route('**/*',serve)
  p=c.new_page()
  errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  worker_instances=[];p.on('worker',lambda w:worker_instances.append(w.url))
  p.goto(base+flags,wait_until='domcontentloaded')
  p.wait_for_function("auditStatus().phase==='pre'",timeout=15000)
  assert not p.evaluate('auditStatus().active'), 'Daily Five must never opt in'
  p.locator('#vgamesettings summary').first.tap()
  p.locator('#vmode').select_option(mode)
  p.locator('#vgamesettings summary').first.tap()
  p.wait_for_function("m=>auditStatus().mode===m",arg=mode)
  active=mode=='cover3practice' and bool(flags)
  first=p.evaluate('auditStatus()')
  assert first['active']==active and first['request']==active, first
  trails=[]
  trials=[(fixture['target'],fixture['type'],fixture['release'])] if deep else [(0,'lob',1.35),(1,'touch',1.35),(3,'lob',1.35)]
  for i,(slot,style,release) in enumerate(trials):
    if deep:p.evaluate('v=>auditFixture(v)',fixture['v'])
    p.evaluate('([t,i])=>auditPlan(t,i)',[release,slot])
    btn(p,'SNAP BALL').tap()
    p.locator('#vactions [data-pass-style='+style+']').tap(timeout=20000)
    btn(p,'TEACH TAPE').wait_for(timeout=25000)
    z=p.evaluate('auditStatus()');r=z['record']
    assert r['i']==slot and r['type']==style and abs(r['release']-release)<1e-8 and math.isfinite(r['epa']), z
    assert (z['saves']==first['saves'] if active else z['saves'][1:]==first['saves'][1:]), (first['saves'],z['saves'])
    btn(p,'TEACH TAPE').tap()
    for j in range(3):p.locator('#vtapenext').tap()
    p.locator('#vtapeadvanced').tap()
    film=p.get_by_role('region',name='Every throw at your release')
    cards=film.locator('button[data-pass-type]')
    assert cards.count()==15
    assert len(film.inner_text().strip())>20
    cards.first.tap()
    assert p.evaluate('auditStatus().record')==r
    btn(p,'BACK TO GRADE').tap()
    btn(p,'NEXT SNAP').tap()
    trails.append(r)
  assert not errs,errs
  assert bool(worker_instances)!=fallback, (worker_instances, fallback)
  print(json.dumps({'engine':engine,'width':width,'flags':flags,'fallback':fallback,'mode':mode,'active':active,'records':trails,'worker':bool(worker_instances)}),flush=True)
  c.close()
  return trails
engine=sys.argv[1]; width=int(sys.argv[2])
with sync_playwright() as pw:
  kind=getattr(pw,engine)
  b=kind.launch(**({'executable_path':os.environ['CHROMIUM_PATH'],'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']} if engine=='chromium' else {}))
  reg=run(engine,width,'',False)
  opted=run(engine,width,'?cover3flight=1',False)
  fall=run(engine,width,'?cover3flight=1',True)
  for a,f in zip(opted,fall):
    assert all(a[k]==f[k] for k in ('i','type','release','result','gain','end','epa')), (a,f)
  if deep:
    assert reg[0]['result']==fixture['old'] and opted[0]['result']==fixture['new'], (reg,opted)
    assert reg[0]['epa']>opted[0]['epa'], (reg,opted)
  else:run(engine,width,'?cover3flight=1',False,'cover2practice')
  b.close()
