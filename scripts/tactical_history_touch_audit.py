"""Actual game transition history, matched real pass/catch/replay; fresh pose oracle on observed checkpoints."""
import sys,os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_modern_art_touch_audit as s
BASE=Path(sys.argv[1]);CAND=Path(__file__).resolve().parents[1];OUT=Path(os.environ['AUDIT_DIR'])
s.HOOK+='''
window.auditMidfield=()=>{driveSpot=35;prep();};
let historyWatching=false,historyRows=[],historyConstructors=[];
const oldTrackFactory=window.PGTacticalLocomotion.createTrack,oldFootFactory=window.PGEngine2GroundContacts.create;
window.PGTacticalLocomotion.createTrack=function(roles,read,contact,withGait,prefix){if(historyWatching)historyConstructors.push({kind:'yaw',phase,t,seed:prefix?.length||0});return oldTrackFactory(roles,read,contact,withGait,prefix);};
window.PGEngine2GroundContacts.create=function(roles,read,motion,prefix){if(historyWatching)historyConstructors.push({kind:'foot',phase,t,seed:prefix?.length||0});return oldFootFactory(roles,read,motion,prefix);};
function historyTrack(){return calledRun?tacticalRunTrack:engine2FrameActive?tactical3DTrack:tacticalTrack;}
const actualHistoryDraw=draw;draw=function(){const v=actualHistoryDraw();if(historyWatching&&['pre','live','choose','flight','yac','post'].includes(phase)){const h=historyTrack()?.history;historyRows.push({phase,t,base:h?.baseTrack?.frameCount?.()??null,feet:h?.footTrack?.frameCount?.()??null,reused:h?.reused??0,backend:performanceBackend()});}return v;};
window.watchHistory=()=>{historyWatching=true;historyRows=[];historyConstructors=[];};
window.historyReceipt=()=>{historyWatching=false;return {rows:historyRows,constructors:historyConstructors,record:freezeTest().record,stats:freezeTest().stats,rating:freezeTest().rating};};
// Independent clean rebuild of exact selected event at actual observed time.
// Never use it while measuring active pacing; restore live cache immediately.
window.motionOracle=()=>{
 const use3=engine2FrameActive,ev=record,at=t,actual=tacticalTrackAt(at,ev,use3);
 const save=[tacticalTrack,tacticalTrackSim,tacticalTrackEvent,tacticalRunTrack,tacticalRunTrackSim,tacticalRunTrackEvent,tactical3DTrack,tactical3DTrackSim,tactical3DTrackEvent];
 tacticalTrack=tacticalRunTrack=tactical3DTrack=null;
 try{const fresh=tacticalTrackAt(at,ev,use3);return {at,actual,fresh,world:[visualQB(at),visualFrame(at)],hits:freezeTest().targets,record:freezeTest().record};}
 finally{[tacticalTrack,tacticalTrackSim,tacticalTrackEvent,tacticalRunTrack,tacticalRunTrackSim,tacticalRunTrackEvent,tactical3DTrack,tactical3DTrackSim,tactical3DTrackEvent]=save;}
};
'''
def run(b,repo,w,three,label):
 q='?drive3d=1&drivepacing=fixed&engine2camera=classic&'+('engine2surface=shared&engine2mesh=resident&engine2asset=skinnedteam' if three else 'engine2surface=regular');c,p,err=s.create(b,w,q,repo);btn=lambda name:p.get_by_role('button',name=name,exact=True)
 if three:p.wait_for_function("residentStats().team&&residentStats().stats.skinActors===22")
 p.evaluate('auditMidfield()');p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
 for key in ['CALL PASS','SLANTS']:btn(key).tap()
 p.evaluate('watchHistory()');p.evaluate('armFreezeTest',1.05);btn('SNAP BALL').tap();p.wait_for_function("freezeTest().ready&&freezeTest().phase==='live'",timeout=25000);p.locator('#vfield').scroll_into_view_if_needed();planned=p.evaluate('auditCompletedChoice()');assert planned;state=p.evaluate('freezeTest()');target=next(x for x in state['targets'] if x['i']==planned['i']);p.touchscreen.tap(target['x'],target['y']);p.wait_for_function("freezeTest().phase==='choose'");p.wait_for_timeout(300);assert p.evaluate('freezeTest().release')==1.05
 p.locator('#vactions [data-pass-style='+planned['type']+']').tap();p.evaluate('releaseHeldClock()');p.wait_for_function("freezeTest().phase==='post'",timeout=40000);r=p.evaluate('historyReceipt()');assert r['record']['result']=='COMPLETE';btn('Compare every throw').tap();assert p.get_by_role('region',name='Every throw at your release').locator('button[data-pass-type]').count()==15
 p.locator('#vplay').tap();p.wait_for_function("freezeTest().phase==='film'&&freezeTest().t>=.1");p.wait_for_function("document.getElementById('vplay').textContent==='PLAY REPLAY'",timeout=40000)
 samples={};times=[.3,.95,1.05,1.08,r['record']['at']-.035,r['record']['at'],r['record']['at']+.035,r['record']['end'],.95,.3]
 for k,at in enumerate(times):
  p.locator('#vscrub').evaluate("(el,v)=>{el.value=String(v);el.dispatchEvent(new Event('input'))}",round(max(0,min(r['record']['end'],at))/r['record']['end']*1000));row=p.evaluate('motionOracle()');assert row['record']==r['record'];key=str(at)
  if label=='candidate':assert row['actual']==row['fresh'],{k:v for k,v in row.items() if k not in ('actual','fresh')}
  if key in samples:assert samples[key]==row
  else:samples[key]=row
 r['samples']=samples;print(label,w,'constructors',r['constructors'],'max seed',max((x['seed'] for x in r['constructors']),default=0),'actual active draws',len(r['rows']),flush=True);assert not err,err;c.close();return r
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w,three in [(320,False),(390,True)]:
  a=run(b,BASE,w,three,'base');(OUT/f'base-{w}.json').write_text(json.dumps(a,indent=2));z=run(b,CAND,w,three,'candidate');(OUT/f'matched-{w}.json').write_text(json.dumps([a,z],indent=2));
  assert a['record']==z['record'] and a['stats']==z['stats'] and a['rating']==z['rating'];assert any(x['seed']>0 and x['phase']=='flight' for x in z['constructors']);assert all(x['seed']==0 for x in a['constructors'])
  for at,x in a['samples'].items():
   y=z['samples'][at];assert x['world']==y['world'] and x['hits']==y['hits'] and x['fresh']==y['fresh']
  print('MATCHED',w,'actual freeze/complete/Film world, hit anchors, fresh pose oracle and replay; history reuse at flight',flush=True)
 b.close()
