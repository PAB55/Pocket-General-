"""Hold the release fixed and flip only the catch result in scratch browser assets."""
import json, mimetypes, os, re
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

repo=Path(__file__).resolve().parents[1]; base='https://pab55.github.io/Pocket-General-/'
index=(repo/'index.html').read_text(); worker=(repo/'engine/simulation-worker.js').read_text()
pattern=r'catchRoll=noise\(7120.+?(?=,contacted=)'
hook="""
let sent=false,control=null,rollThis=false,rolled=false,waitReady=null;
const nativeDraw=draw;
draw=function(){
 const v=nativeDraw();
 if(phase==='live'&&rollThis&&!rolled&&t>=.45&&!physicsPending){
  rolled=true;queueMicrotask(()=>{if(phase==='live'){t=.45;extend(1);}});return v;
 }
 if(phase==='live'&&!sent&&(!rollThis||extended)&&!physicsPending&&t>=.95){
   sent=true;queueMicrotask(()=>{
    if(phase!=='live')return;
    t=.95;playbackStamp=performance.now()+1000;
    for(const i of [1,4,2,0,3])for(const type of ['touch','bullet','lob']){
     if(control||!availableReceiver(i,t))continue;
     const e={...evaluate(i,type,t),captureCatchAttempt:true};
     window.qaCatch=0;const a=resolvePassFlight({...e});
     window.qaCatch=1;const b=resolvePassFlight({...e});
     if(a.result==='COMPLETE'&&b.result==='INCOMPLETE'&&a.catchAttempt&&b.catchAttempt&&!a.passContact&&!b.passContact&&!a.offTarget&&!b.offTarget&&
        JSON.stringify(a.catchAttempt)===JSON.stringify(b.catchAttempt)){
      control={i,type,release:t,seed:seedPlay,concept:s[0],coverage:s[5],benchmarkReady:referenceRequest?.ready===true};
     }
    }
    window.qaCatch=window.qaActual;
    const c=control||{i:1,type:'touch'};
    choose(c.i);document.querySelector('#vactions [data-pass-style="'+c.type+'"]')?.click();
   });
 }
 return v;
};
window.setData=(d)=>{liveProfiles['2026']=d;};
const resetRoll=()=>{rolled=false;};
window.qaArm=(rolled)=>{sent=false;control=null;rollThis=rolled;resetRoll();window.qaCatch=window.qaActual;};
window.qaResult=()=>{
 const e=record,m=liveQBMatch(sessionStats,null,true);
 const pick=(...keys)=>Object.fromEntries(keys.map(k=>[k,e?.[k]??null]));
 const mark=x=>[x.i,x.type,x.release,x.score,x.decisionValue,x.prob,x.risk];
 return {phase,settled:!preShift,control,roll:e?.rollVisual?.dir??null,
  grade:pick('score','read','timing','pass','eyeScore','chains','gradeParts','decisionValue','decisionEPA','valueGap'),
  release:pick('i','type','release','releaseSeparation','pressure','intendedTarget','prob','risk','executionChance','offTarget','catchAttempt'),
  preOutcome:{dailyStyle:e?.dailyStyle,rank:e?.rankedChoices?.map(mark),bench:e?.benchmark?.best?mark(e.benchmark.best):null},
  outcome:{...pick('result','deadReason','gain','end','catchAt','yac'),epa:e?.epa?.value,feedback:e?actualPassExplanation(e)?.message:null},
  style:{sample:m?.u,tendencies:dailyStyleHistory,matches:m?.ranks.map(x=>[x.name,x.distance]),close:dailyStyleReferences(m?.ranks).map(x=>x.name)},
  actual:{...currentPassStats(),rating:gameRating(sessionStats),epa:sessionStats.epaSum,
   performance:m?.performance.map(x=>[x.name,x.rating,x.performanceDistance])}};
};
"""
idx=index.rindex('})();')
profiles=json.loads((repo/'data/profiles/2026.json').read_text())['profile']
def substitute(s,val):
 s,n=re.subn(pattern, 'catchRoll='+val,s)
 assert n==1,n
 return s
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 reports=[]
 for actual in (0,1):
  # Temporary overrides target only the local copies served to this isolated test page.
  html=substitute(index[:idx]+f'\nwindow.qaActual={actual};window.qaCatch=window.qaActual;\n'+hook+index[idx:],'window.qaCatch')
  testworker=substitute(worker,str(actual))
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   file=urlsplit(q.request.url[len(base):]).path or 'index.html'
   if file.endswith(('.json','.csv','.gz')):return q.abort()
   try:q.fulfill(body=html if file=='index.html' else testworker if file=='engine/simulation-worker.js' else (repo/file).read_bytes(),content_type=mimetypes.guess_type(file)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2,service_workers='block')
  c.route('**/*',route); p=c.new_page(); errors=[];p.on('pageerror',lambda x:errors.append(str(x)))
  p.clock.set_fixed_time(datetime(2026,12,17,23,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded');p.evaluate('setData',profiles)
  p.locator('#navdaily').tap(); rows=[]
  for j in range(5):
   p.wait_for_function("qaResult().phase==='pre'&&qaResult().settled")
   p.evaluate('qaArm',j in [1,3])
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=30000)
   row=p.evaluate('qaResult()');rows.append(row)
   print('SNAP',actual,j,row['control'],row['roll'],row['outcome']['result'],row['outcome']['gain'],row['grade']['score'],row['actual']['rating'],flush=True)
   if j<4:p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
  print('STYLE',actual,rows[-1]['style']['sample'],rows[-1]['style']['close'],len(rows[-1]['style']['matches']),rows[-1]['actual']['rating'],flush=True)
  assert not errors,errors
  reports.append(rows);c.close()
 if output:=os.environ.get('PAIRED_REPORT'):
  Path(output).write_text(json.dumps(reports,indent=2))
for j,(a,b) in enumerate(zip(*reports)):
 assert a['control'] and b['control'],j
 assert {k:v for k,v in a['control'].items() if k!='benchmarkReady'}=={k:v for k,v in b['control'].items() if k!='benchmarkReady'},j
 for key in ('grade','release','preOutcome','style'):
  assert a[key]==b[key],(j,key,a[key],b[key])
 assert a['outcome']['result']=='COMPLETE' and b['outcome']['result']=='INCOMPLETE',j
 assert a['outcome']['feedback']!=b['outcome']['feedback'] and a['outcome']['epa']!=b['outcome']['epa'],j
 assert a['actual']['attempts']==b['actual']['attempts']==j+1 and a['actual']['completions']==j+1 and b['actual']['completions']==0,j
assert reports[0][-1]['actual']['performance']!=reports[1][-1]['actual']['performance']
print('All five matched catch-roll flips preserve decision/intent, update feedback, EPA, box score, and performance match.')
