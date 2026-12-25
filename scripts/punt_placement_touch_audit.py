"""Touch real Franchise punts; receipt drives both actual next possession and recorded EPA."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
let puntAuditOpp=null;const oldPuntPossession=opponentPossession;
opponentPossession=function(c,spot,...args){puntAuditOpp=spot;return oldPuntPossession(c,spot,...args);};
window.puntAuditSetup=async physical=>{
 await loadCalibration();await requestRosters();persist('pg-physics-opponent-v1',{enabled:physical});
 const club=ensureRoster(makeCamp('dynasty',1,[],'BUF'));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
};
window.puntAuditSelect=(spot,n,half)=>{
 camp.quarter=half?2:1;camp.seconds=half?3:240;camp.points=14;camp.defPoints=17;camp.next={spot,down:4,need:Math.min(8,100-spot),n};camp.pending=false;
 restoreCampaign();settlePreShift();preShift=null;puntAuditOpp=null;
 return {stats:structuredClone(sessionStats),spot:s[3],sample:samplePuntPlacement(s[3],noise(7722))};
};
window.puntAuditState=()=>({phase,stats:structuredClone(sessionStats),spot:s[3],opponentStart:puntAuditOpp,record:record&&{result:record.result,punt:record.punt??null,epa:record.epa,clock:record.clockDetail,score:record.score},gameBoard});
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,physical in [(320,False),(390,False),(390,True)]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('puntAuditSetup',physical);rows=[]
  for n,(spot,half) in enumerate([(35,False),(52,False),(65,False),(35,True)] if not physical else [(52,False)]):
   before=p.evaluate('([spot,n,half])=>puntAuditSelect(spot,n,half)',[spot,n,half])
   p.get_by_role('button',name='PUNT',exact=True).tap()
   p.wait_for_function("puntAuditState().phase==='post'&&!!puntAuditState().record?.clock",timeout=30000)
   x=p.evaluate('puntAuditState()');r=x['record'];assert r['result']=='PUNT' and r['punt']==before['sample']
   expected=r['punt']['receivingSpot'] if r['punt'] else (20 if spot+40>=100 else 100-spot-40)
   if half:assert r['epa']['next'] is None and x['opponentStart'] is None
   else:
    assert r['epa']['next']['p']==expected and r['epa']['next']['sign']==-1
    if physical:
     assert r['clock']['opponentSource']=='physics' and r['clock']['opponentPlayLog'][0]['spot']==expected
    else:assert x['opponentStart']==expected
   assert x['stats']['attempts']==before['stats']['attempts'] and x['stats']['kicks']==before['stats']['kicks']+1
   quick=p.locator('#vquickreview').inner_text()
   assert 'opponent starts at own '+str(expected) in quick,quick
   assert ('sampled from clean NFLverse punts' in quick)==bool(r['punt']),quick
   assert r['epa']['value'] is not None and not err
   rows.append({'spot':spot,'half':half,'receipt':r['punt'],'opponent':expected,'epa':r['epa']['value'],'source':r['clock'].get('opponentSource')})
  print(json.dumps({'width':w,'physical':physical,'rows':rows,'actualTouch':True,'epaAndPossessionAgree':True,'errors':err}),flush=True)
  c.close()
 b.close()
