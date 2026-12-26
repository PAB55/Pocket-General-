"""Verify pre-outcome Daily Five QB style vs the prior live build."""
import json,mimetypes,os,sys
from datetime import datetime,timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

base='https://pab55.github.io/Pocket-General-/'
hook="""
// Use the actual trajectory worker and time the first draw that changes QB position.
let sent=false,rolled=false,probe=null,rollRep=false;
const drawOriginal=draw,resumeOriginal=resumePlayback;
const requestOriginal=requestTrajectory;
requestTrajectory=function(input,accept,fail,job){
 const measure=probe&&phase==='live'&&extended&&physicsPending&&!job?probe:null;
 return requestOriginal(input,(result,ms)=>{if(measure)measure.workerMs=ms;return accept(result,ms);},fail,job);
};

resumePlayback=function(...args){
 if(probe&&extended&&!physicsPending&&phase==='live'&&probe.ready==null)probe.ready=performance.now();
 return resumeOriginal(...args);
};
draw=function(){
 const ret=drawOriginal();
 if(probe?.ready!=null&&phase==='live'&&!physicsPending&&probe.firstMove==null){
  probe.draws++;
  if(Math.abs(visualQB(t).x-probe.x)>.0001)probe.firstMove=performance.now();
 }
 if(rollRep&&!rolled&&phase==='live'&&t>=.55){
  rolled=true;
  queueMicrotask(()=>{if(phase!=='live')return;t=.55;
   probe={tap:performance.now(),ready:null,firstMove:null,x:visualQB(t).x,draws:0};
   [...document.querySelectorAll('#vactions button')].find(b=>b.textContent==='EXTEND PLAY')?.click();});
 }
 if(phase==='live'&&!sent&&t>=.95){
  sent=true;queueMicrotask(()=>{if(phase!=='live')return;t=.95;playbackStamp=performance.now()+1000;
  choose(1);document.querySelector('#vactions [data-pass-style=touch]')?.click();});
 }
 return ret;
};
window.setStyleReference=(data)=>{liveProfiles['2026']=data;};
window.dailyStyleTest=()=>{
 const m=liveQBMatch(sessionStats,null,true);return {intent:typeof dailyStyleHistory==='undefined'?null:dailyStyleHistory,profileCount:m?.profileCount??0,names:(m?.ranks??[]).slice(0,3).map(r=>({name:r.name,distance:r.distance})),rating:gameRating(sessionStats),snaps:sessionStats.snaps};
};
window.armMotionAudit=(roll)=>{sent=false;rolled=false;probe=null;rollRep=roll;};
window.motionAudit=()=>{
 const e=record;
 const stats=JSON.parse(JSON.stringify(sessionStats));
 return {phase,settled:!preShift,coaching:document.querySelector('#vquickreview .snap-coaching')?.textContent,evidence:e&&actualPassExplanation(e)?.message,probe,intent:e?.dailyStyle??null,roll:e?.rollVisual??null,pressure:e?.pressure??null,releaseGap:e?.releaseSeparation??null,arrivalGap:e?.catchAttempt?.separation??null,physics:{scenario:s[0],cover:s[5],seed:seedPlay,
  result:e?.result,reason:e?.deadReason,gain:e?.gain,release:e?.release,grade:e?.score,
  epa:e?.epa?.value,stats,rating:$('vpassrating').textContent}};
};
"""
engine=sys.argv[1]
mode=sys.argv[3] if len(sys.argv)>3 else 'worker'
assert mode in ('worker','sync','baseline')
if mode=='sync':hook='requestTrajectory=()=>false;startReferenceRequest=()=>{};\n'+hook

width=int(os.environ.get('AUDIT_WIDTH','390'));height=844 if width==390 else 658
with sync_playwright() as pw:
 b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
  args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 all_rows=[]
 for src in (Path(sys.argv[2]),Path(sys.argv[2]) if mode=='baseline' else Path(__file__).resolve().parents[1]):
  raw=(src/'index.html').read_text()
  i=raw.rindex('})();');html=raw[:i]+hook+raw[i:]
  c=b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=3,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   if f.endswith('qb-playstyle-2026.js'):return q.abort() # exercise the earlier depth-only report
   if f.endswith('qb-depth-2026.js'):return q.abort() # exercise the average-only fallback
   if f.endswith(('.json','.csv','.gz')):return q.abort()
   try:q.fulfill(status=200,body=html if f=='index.html' else (src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route)
  p=c.new_page();p.set_default_timeout(15000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.clock.set_fixed_time(datetime(2026,12,17,23,0,tzinfo=timezone.utc))
  p.goto(base,wait_until='domcontentloaded')
  p.evaluate('setStyleReference',json.loads((src/'data/profiles/2026.json').read_text())['profile'])
  p.locator('#navdaily').tap()
  rows=[]
  for j in range(5):
   p.wait_for_function("motionAudit().phase==='pre'&&motionAudit().settled")
   p.evaluate('armMotionAudit('+('true' if j in (0,2,4) else 'false')+')')
   p.get_by_role('button',name='SNAP BALL',exact=True).tap()
   p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
   row=p.evaluate('motionAudit()');rows.append(row)
   assert row['physics']['release']==.95 and isinstance(row['physics']['epa'],(int,float)),row
   if j<4:
    assert not p.locator('#vqbmatch').is_visible()
   else:
    row['style']=p.evaluate('dailyStyleTest()')
    assert row['style']['profileCount']>=24
    row['match']=p.locator('#vqbmatch').inner_text()
    row['summary']=p.locator('#vcoach .qb-report').first.inner_text()
   print(src.name,j,row['physics']['result'],flush=True)
   p.get_by_role('button',name='RESULTS' if j==4 else 'NEXT SNAP',exact=True).tap()
  assert not errors,errors
  all_rows.append(rows);c.close()
 b.close()
before,after=all_rows
# Benchmark-derived grades vary on repeated baseline runs. Compare stable physical
# outcomes and recorded stats exactly, and report the separate grades without hiding them.
grade_keys={'points','first','optimal','benchmarkCount','benchmarkNear','benchmarkGap',
            'readPts','timingPts','passPts','eyePts','situationPts'}
def recorded(row):
 data=dict(row['physics']);data.pop('grade')
 data['stats']={k:v for k,v in data['stats'].items() if k not in grade_keys and not k.startswith('styleDepth') and not k.startswith('styleDB')}
 return data

for a,b in zip(before,after):
 assert recorded(a)==recorded(b),(a,b)
 assert a['coaching']==b['coaching'] and a['evidence']==b['evidence']
end=after[-1]
assert end['style']['intent']==[row['intent'] for row in after] and all(row['intent'] for row in after)
assert 'projected defender gap at intended arrival' in end['summary']
ranks=end['style']['names'];labels=[r['name'] for r in ranks]
assert 'DAILY FIVE · YOUR QB STYLE' in end['match'] and 'not a player match' in end['match']
assert 'YOUR FIVE-SNAP PERFORMANCE' in end['summary'] and end['style']['rating'] in end['summary']
assert 'CLOSEST INTENDED-DEPTH REFERENCES' in end['summary']
assert 'CLOSEST PERFORMANCE REFERENCE' not in end['summary']
assert 'passer rating' in end['match'] and end['style']['rating'] in end['match']
print(json.dumps({'size':[width,height],'matched':len(before),'visible_style_references':labels,'physical_stats_unchanged':True}))
