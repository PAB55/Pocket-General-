"""Actual user run in final regulation seconds, paired with CPU defensive timeout budget 3 or 0.
Verifies clock, recorded EPA, score, stats and persistence; no forced football outcome."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.timeoutDefenseSetup=async budget=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:false});
 const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
 camp.quarter=4;camp.seconds=18;camp.points=21;camp.defPoints=17;camp.opponentTimeouts=budget;camp.timeouts=3;camp.next={spot:25,down:1,need:10,n:0};camp.pending=false;camp.regulation=true;restoreCampaign();settlePreShift();preShift=null;clockPolicy='normal';saveCamp();
};
window.timeoutHalftimeFixture=()=>{camp.quarter=2;camp.seconds=1;camp.timeouts=0;camp.opponentTimeouts=0;camp.next={spot:25,down:4,need:8,n:0};restoreCampaign();settlePreShift();preShift=null;};
window.timeoutDefenseState=()=>camp?({phase,stats:structuredClone(camp.gameStats),score:camp.points,oppScore:camp.defPoints,quarter:camp.quarter,seconds:camp.seconds,timeouts:camp.timeouts,opponentTimeouts:camp.opponentTimeouts,pending:camp.pending,next:camp.next,record:record&&{result:record.result,gain:record.gain,end:record.end,deadReason:record.deadReason,epa:record.epa,clock:record.clockDetail},saved:localStorage.getItem('pg-campaign-v1')}):null;
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 cases=[]
 for w in [320,390]:
  for budget in [0,3]:
   c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
   def route(q):
    if not q.request.url.startswith(base):return q.abort()
    f=urlsplit(q.request.url[len(base):]).path or 'index.html'
    try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:q.abort()
   c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
   p.goto(base,wait_until='domcontentloaded');p.evaluate('timeoutDefenseSetup',budget)
   button=lambda n:p.get_by_role('button',name=n,exact=True)
   button('RUN BALL').tap();button('ZONE').tap();button('INSIDE ZONE').tap();button('RIGHT').tap();button('SNAP BALL').tap()
   p.wait_for_function("timeoutDefenseState()?.phase==='post'&&!!timeoutDefenseState().record?.clock",timeout=30000)
   x=p.evaluate('timeoutDefenseState()');r=x['record'];d=r['clock'];assert r['result']=='HANDOFF' and r['deadReason']=='TACKLED' and d['snap']<18,(x,r)
   assert x['score']==21 and x['oppScore']==17 and x['stats']['rushAtt']==1 and x['stats']['attempts']==0 and x['timeouts']==3
   assert abs(x['stats']['epaSum']-r['epa']['value'])<1e-10 and r['epa']['halfBefore']-r['epa']['halfAfter']==d['snap']+d['between']
   if budget:
    assert d['opponentTimeoutsUsed']==1 and d['opponentTimeoutRole']=='defense' and x['opponentTimeouts']==2 and d['between']==0 and not x['pending']
    assert r['epa']['next'] is not None and r['epa']['halfAfter']==x['seconds']==18-d['snap'] and not r['epa']['expired']
    assert 'opponent timeout (defense · 2 left)' in p.locator('#vquickreview').inner_text()
   else:
    assert not d.get('opponentTimeoutsUsed') and x['opponentTimeouts']==0 and x['pending'] and r['epa']['expired'] and r['epa']['next'] is None and d['between']==18-d['snap']
   assert not err,err
   p.reload(wait_until='domcontentloaded');p.locator('#navseason').tap();dlg=p.get_by_role('dialog');dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap();dlg.get_by_role('button',name='RESUME DYNASTY',exact=True).tap();p.wait_for_function("timeoutDefenseState()!=null",timeout=15000)
   saved=p.evaluate('timeoutDefenseState()');assert saved['opponentTimeouts']==x['opponentTimeouts'] and saved['timeouts']==3 and saved['seconds']==x['seconds'],saved
   result={'width':w,'budget':budget,'result':r['result'],'gain':r['gain'],'end':r['end'],'reason':r['deadReason'],'nextClock':x['seconds'],'pending':x['pending'],'remaining':x['opponentTimeouts'],'epa':r['epa']['value'],'halfAfter':r['epa']['halfAfter'],'actualTouch':True,'reload':True,'errors':err}
   if budget==0:
    p.get_by_role('button',name='PLAY NEXT WEEK',exact=True).tap();p.wait_for_function("timeoutDefenseState()?.phase==='pre'&&timeoutDefenseState().quarter===1",timeout=30000)
    fresh=p.evaluate('timeoutDefenseState()');assert fresh['opponentTimeouts']==3 and fresh['timeouts']==3 and fresh['seconds']==900 and fresh['stats']['snaps']==0
    result['newGameReset']=True
   print(json.dumps(result),flush=True);cases.append(result);c.close()
  a,z=cases[-2:];assert all(a[k]==z[k] for k in ['result','gain','end','reason'])
 # Real halftime boundary: exhausted budgets reset when Q2 ends on the user's punt.
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
 c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
 p.goto(base,wait_until='domcontentloaded');p.evaluate('timeoutDefenseSetup',0);p.evaluate('timeoutHalftimeFixture()')
 p.get_by_role('button',name='PUNT',exact=True).tap();p.wait_for_function("timeoutDefenseState()?.phase==='post'&&!!timeoutDefenseState().record?.clock",timeout=30000)
 h=p.evaluate('timeoutDefenseState()');assert h['quarter']==3 and h['seconds']==900 and h['opponentTimeouts']==3 and h['timeouts']==3 and h['record']['clock']['periodBreak']=='HALFTIME' and not h['record']['clock'].get('opponentTimeoutsUsed') and not err,h
 print(json.dumps({'width':390,'actualTouch':True,'halftimeReset':True,'userTimeouts':h['timeouts'],'opponentTimeouts':h['opponentTimeouts'],'errors':err}),flush=True)
 c.close();b.close()
