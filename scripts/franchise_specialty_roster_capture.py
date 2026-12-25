"""Real initialized Dynasty scenario inputs; forced existing model shell in isolated test only."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(os.getenv('PG_REPO',Path(__file__).resolve().parents[1]));base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
let roleForce=null;const originalRolePick=pickScenario;
pickScenario=(key,state)=>roleForce?generateScenario(hash32('role-holdout:'+roleForce.seed),{...state,coverage:roleForce.scheme,rush:roleForce.rush}):originalRolePick(key,state);
window.roleSetup=async team=>{
 await loadCalibration();await requestRosters();const club=ensureRoster(makeCamp('dynasty',1,[],team));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';
 return {team:club.team,opponent:opponent(club)};
};
window.roleCapture=(j)=>{
 const saved=localStorage.getItem('pg-campaign-v1'),out=[],names=['Cover 0 blitz','Cover 1','Cover 2','Cover 3','Cover 4','Cover 2 Man','Cover 6','Cover 9','Tampa 2','Cover 1 Robber','Cover 3 Sim Pressure'],pairs=names.map(name=>[name,name==='Cover 0 blitz'?6:4]).concat([['Cover 6',5],['Cover 9',5]]);
 for(const [i,[scheme,rush]] of pairs.entries())for(const k of [0,1]){
  const spot=k?72:34,down=k?3:2,need=k?7:9,seed=camp.team+':'+i+':'+k;
  roleForce={scheme,rush,seed};camp.next={spot,down,need,n:i*3+k};camp.pending=false;restoreCampaign();settlePreShift();preShift=null;
  const v=structuredClone(simulationInput());if(v.s[5]!==scheme)throw Error('scheme not forceable');
  out.push({team:camp.team,opponent:opponent(camp),scheme,rush:v.scenarioInfo.rush,slot:i,k,input:v,note:typeof specialtyPersonnelNote==='function'?specialtyPersonnelNote(v.scenarioInfo,scheme):null});
 }
 roleForce=null;if(saved!==localStorage.getItem('pg-campaign-v1'))throw Error('save mutated');return out;
};
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 rows=[]
 for j,team in enumerate(['BUF','BAL','KC','MIA','PHI','SF','DET','HOU','GB','SEA','DEN','LAR']):
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');assert p.evaluate('roleSetup',team)['team']==team
  r=p.evaluate('roleCapture',j);assert len(r)==26 and not err,err
  rows+=r;Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(rows));print(team,len(r),flush=True);c.close()
 b.close()
