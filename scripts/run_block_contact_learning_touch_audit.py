"""Actual Dynasty run + saved contact cohort. Isolated browser saves only."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
let witness=null;const original=pickScenario;
pickScenario=(key,state)=>witness?generateScenario(hash32('role-holdout:'+witness.seed),{...state,coverage:witness.scheme,rush:witness.rush}):original(key,state);
window.contactSetup=async()=>{
 await loadCalibration();await requestRosters();const c=ensureRoster(makeCamp('dynasty',1,[],'DEN'));campaigns.dynasty=c;beginCampaign('dynasty');c.coachRole='both';
 for(const p of rosterOL(c))p.assignmentDevelopment={schema:1,roles:{'Zone blocker':{n:50,wins:50,lastSnap:'legacy'}}};
 witness={scheme:'Cover 6',rush:4,seed:'DEN:6:0'};c.next={spot:34,down:2,need:9,n:18};c.pending=false;restoreCampaign();settlePreShift();preShift=null;
 return {team:c.team,seed:seedPlay,old:rosterOL(c).map(p=>({id:p.id,roles:structuredClone(p.assignmentDevelopment.roles)}))};
};
window.contactReport=()=>({phase,seed:seedPlay,record:record&&{result:record.result,gain:record.gain,reason:record.deadReason,samples:record.runBlockSamples,roles:record.playerRoleEvidence,epa:record.epa},line:rosterOL(camp).map(p=>({id:p.id,history:p.assignmentDevelopment.roles,verified:p.assignmentDevelopment.runContactRoles??null})),backend:performanceBackend(),skinned:engine2PreviewGPU?.batch?.skinnedTeam===true,skinActors:engine2PreviewGPU?.batch?.stats?.skinActors??0});
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,three in [(320,False),(390,True)]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block',device_scale_factor=2)
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  p.goto(base+('?engine2=1&engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else ''),wait_until='domcontentloaded');before=p.evaluate('contactSetup()');assert before['team']=='DEN' and before['seed']==3091588355,before
  btn=lambda name:p.get_by_role('button',name=name,exact=True)
  p.wait_for_function("contactReport().phase==='pre'")
  for label in ['RUN BALL','ZONE','INSIDE ZONE','RIGHT','SNAP BALL']:btn(label).tap()
  btn('TEACH TAPE').wait_for(timeout=45000)
  after=p.evaluate('contactReport()');r=after['record'];assert r['result']=='HANDOFF',r
  roles=[v for v in r['roles'] if v['method']=='modeled-run-contact-v2'];assert roles,after
  old={x['id']:x['roles'] for x in before['old']}
  for line in after['line']:
   assert line['history']==old[line['id']],line
   observed=[v for v in roles if v['playerId']==line['id']]
   if observed:assert line['verified'][observed[0]['role']]['n']==1,line
   else:assert line['verified'] is None,line
  if three:assert after['skinned'] and after['skinActors']==22,after
  saved=p.evaluate("JSON.parse(localStorage.getItem('pg-campaign-v1')).dynasty")
  for line in after['line']:
   oldp=next(q for q in saved['roster'] if q['id']==line['id'])
   assert oldp['assignmentDevelopment']['roles']==line['history']
   assert oldp['assignmentDevelopment'].get('runContactRoles')==line['verified']
  btn('TEACH TAPE').tap();p.locator('#vtapeadvanced').tap();assert p.locator('#vfilm').is_visible() and p.evaluate('contactReport().record')==r
  assert not errors,errors
  print(json.dumps({'width':w,'weighted':three,'actualHandoff':True,'gain':r['gain'],'qualifiedSamples':len(r['samples']),'roleCredits':len(roles),'legacyUnchanged':True,'verifiedSave':True,'filmExact':True,'errors':errors}),flush=True)
  c.close()
 b.close()
