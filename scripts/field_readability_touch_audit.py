"""Field UI comparison on two mobile sizes; actual field taps and replay."""
import json,os,sys,mimetypes
from datetime import datetime,timezone
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
hook="""
let lockReady=false,lockRequested=false,roll=false,rolled=false,aim=null;
window.armField=useRoll=>{lockReady=false;lockRequested=true;roll=useRoll;rolled=false;aim=null;};
window.fieldAudit=()=>{
 const q=project(qb(0)),box=cv.getBoundingClientRect(),h=$('vappscreen').getBoundingClientRect(),brand=root.querySelector('.brandlock').getBoundingClientRect(),score=root.querySelector('.scorehead').getBoundingClientRect();
 const target=hits.filter(x=>x.i===aim).at(-1);
 return {phase,ready:lockReady,aim,pick,settled:!preShift,t,body:playerRadius(q),fieldY:box.top,fieldWidth:box.width,
 app:{width:h.width,height:h.height,top:h.top,right:h.right},brand:{left:brand.left,top:brand.top,right:brand.right},score:{left:score.left,top:score.top,right:score.right},overflow:document.documentElement.scrollWidth>innerWidth,
 colors:[...$('vtargets').querySelectorAll('button[data-receiver]')].map(b=>({i:Number(b.dataset.receiver),field:b.style.getPropertyValue('--receiver-color'),bright:b.style.getPropertyValue('--receiver-bright')})),
 hit:target?{x:box.left+target.x/W*box.width,y:box.top+target.y/H*box.height}:null,backend:performanceBackend(),
 result:record&&{i:record.i,type:record.type,result:record.result,gain:record.gain,release:record.release,end:record.end,score:record.score,epa:record.epa?.value,seed:seedPlay,concept:s[0],cover:s[5],roll:record.rollVisual??null},
 feedback:$('vplayevent').innerText};
};
const originalDraw=draw;
draw=function(){
 const v=originalDraw();
 if(!lockRequested||phase!=='live'||physicsPending)return v;
 if(roll&&!rolled&&t>=.48){rolled=true;queueMicrotask(()=>{if(phase==='live'){t=.48;extend(1);}});return v;}
 if((!roll||extended)&&t>=.95){
  lockRequested=false;
  queueMicrotask(()=>{if(phase!=='live')return;cancelAnimationFrame(raf);t=.95;playbackStamp=performance.now()+100000;aim=[1,0,2,3,4].find(i=>availableReceiver(i,t));draw();lockReady=true;});
 }
 return v;
};
"""
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w,h in [(320,658),(390,844)]:
  data=[]
  for stage,index in [('baseline',Path(sys.argv[1])),('candidate',root/'index.html')]:
   raw=index.read_text();i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
   c=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
   def route(q):
    if not q.request.url.startswith(base):return q.abort()
    f=urlsplit(q.request.url[len(base):]).path or 'index.html'
    try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:q.abort()
   c.route('**/*',route);p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.clock.set_fixed_time(datetime(2026,12,23,20,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded');p.locator('#navdaily').tap()
   p.wait_for_function("fieldAudit().phase==='pre'&&fieldAudit().settled")
   start=p.evaluate('fieldAudit()');p.screenshot(path=f'/tmp/pg-{stage}-{w}-pre.png')
   assert not start['overflow'] and start['app']['width']>=44 and start['app']['height']>=44,start
   if stage=='candidate':assert abs(start['app']['top']-start['brand']['top'])<15 and start['score']['right']<=start['app']['right']-44+1,start
   rows=[]
   for j,roll in enumerate([False,True,False]):
    p.wait_for_function("fieldAudit().phase==='pre'&&fieldAudit().settled")
    p.evaluate('armField',roll);p.get_by_role('button',name='SNAP BALL',exact=True).tap()
    p.wait_for_function('fieldAudit().ready',timeout=25000)
    live=p.evaluate('fieldAudit()');assert live['backend']=='gpu-field' and live['hit'] and not errs,(live,errs)
    if stage=='candidate':
     expected=['#8ce0c8','#9fc8ff','#c1a2f5','#ffad8b','#f6b2d7']
     assert all(x['bright']==expected[x['i']] for x in live['colors']),live
    if j==0:p.screenshot(path=f'/tmp/pg-{stage}-{w}-live.png')
    # Actual tap on canvas label; no direct choose() invocation.
    p.locator('#vfield').scroll_into_view_if_needed();live=p.evaluate('fieldAudit()');hit=live['hit'];p.touchscreen.tap(hit['x'],hit['y'])
    p.wait_for_function("fieldAudit().phase==='choose'||fieldAudit().pick===fieldAudit().aim")
    assert p.evaluate('fieldAudit().pick')==live['aim'],live
    if p.evaluate('fieldAudit().phase')=='choose':p.locator('#vactions [data-pass-style=touch]').tap()
    else:p.locator('#vadjust [data-trajectory=touch]').tap()
    p.wait_for_function("fieldAudit().phase==='post'",timeout=35000)
    post=p.evaluate('fieldAudit()');assert post['result']['release']==.95 and not errs,(post,errs)
    p.get_by_role('button',name='Compare every throw',exact=True).tap();assert p.locator('#vscrub').is_visible()
    p.get_by_role('button',name='BACK TO GRADE',exact=True).tap();assert p.evaluate('fieldAudit().result')==post['result']
    rows.append(post['result'])
    print(json.dumps({'width':w,'stage':stage,'snap':j+1,'body':start['body'],'fieldY':start['fieldY'],'result':post['result'],'feedback':post['feedback'],'hit':True,'backend':live['backend']}),flush=True)
    if j<2:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
   data.append((start,rows));c.close()
  a,b=data
  assert .69<b[0]['body']/a[0]['body']<.70
  assert b[0]['fieldY']<a[0]['fieldY']-30,(a[0],b[0])
  assert a[1]==b[1],(a[1],b[1])
 browser.close()
 print('12 actual snaps; physical outcomes, EPA and grade exact. Actual receiver taps, GPU field, compact header, correct colors verified.',flush=True)
