"""Paired actual dynasty roster statistical drives. Scope terminal placement only."""
import json,mimetypes,os,sys
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
candidate=Path(__file__).resolve().parents[1];prior=Path(sys.argv[1]);base='https://pab55.github.io/Pocket-General-/'
def run(b,root):
 raw=(root/'index.html').read_text();i=raw.rindex('})();')
 html=raw[:i]+"""
window.cpuPuntPairs=async()=>{
 await loadCalibration();await requestRosters();const before=localStorage.getItem('pg-campaign-v1'),rows=[];
 const situations=[[1,900,0,25,180],[1,330,7,45,150],[2,205,-3,10,100],[2,28,-4,65,25],[3,650,0,82,170],[4,280,7,35,180],[4,156,-7,40,130],[4,88,-3,55,80],[4,15,3,95,12],[4,240,0,2,200]];
 for(const team of clubs){
  const c=ensureRoster(makeCamp('dynasty',1,[],team));ensureCPUFranchises(c);
  for(const [j,[q,sec,lead,spot,avail]] of situations.entries()){c.quarter=q;c.seconds=sec;c.points=20;c.defPoints=20+lead;const seed=hash32('cpu-punt-statistical:'+team+':'+j);
   const p=opponentPossession(c,spot,seed,avail),again=opponentPossession(c,spot,seed,avail);if(JSON.stringify(p)!==JSON.stringify(again))throw Error('Nondeterministic');
   rows.push({team,j,seed,p});}
 }
 return {rows,saveUnchanged:before===localStorage.getItem('pg-campaign-v1')};
};
"""+raw[i:]
 c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
 def route(q):
  if not q.request.url.startswith(base):return q.abort()
  f=urlsplit(q.request.url[len(base):]).path or 'index.html'
  try:q.fulfill(status=200,body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
  except OSError:q.abort()
 c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded')
 rows=p.evaluate('cpuPuntPairs()');assert rows['saveUnchanged'] and len(rows['rows'])==320 and not err,(len(rows['rows']),err)
 c.close();return rows['rows']
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 old=run(b,prior);new=run(b,candidate);b.close()
 pcount=changed=nonpunt=touchback=snaps=0
 for a,z in zip(old,new):
  assert {k:v for k,v in a.items() if k!='p'}=={k:v for k,v in z.items() if k!='p'}
  x,y=a['p'],z['p'];snaps+=y['snaps']
  if x['kind']!='punt':assert x==y;nonpunt+=1;continue
  punt=y['punt'];assert y['kind']=='punt' and punt['spot']==y['end'] and punt['receivingSpot']==y['nextSpot'] and punt['net']==100-y['end']-y['nextSpot']
  assert {k:v for k,v in x.items() if k!='nextSpot'}=={k:v for k,v in y.items() if k not in ('nextSpot','punt')}
  pcount+=1;changed+=x['nextSpot']!=y['nextSpot'];touchback+=punt['touchback']
 assert pcount>20 and changed>20 and nonpunt>20
 print(json.dumps({'drives':len(old),'snaps':snaps,'punts':pcount,'changed':changed,'touchbacks':touchback,'nonPuntExact':nonpunt,'sameOtherFields':True,'deterministic':True,'saveUnchanged':True}))
