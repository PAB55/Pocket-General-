"""Actual Daily Five browser preparations: exact cold/warm/import invariance."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
import engine2_full_game_freeze_touch_audit as shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK+="""
window.calibrationBoot=()=>({slot:n,scenario:scenarioInfo?.id,seed:seedPlay,snap:snapCalibration?{at:snapCalibration.generated_at,n:snapCalibration.meta.plays}:null,available:availableCalibration()?{at:availableCalibration().generated_at,n:availableCalibration().meta.plays}:null,status:calibrationStatus()});
window.calibrationBootSlot=slot=>{n=slot;prep();};
window.calibrationImportTest=()=>{let p=structuredClone(window.PG_PRELOADED_2026.calibration);p.league.completion=.48;p.localImport=true;p.meta.plays+=100;p.generated_at='2026-12-23T00:01:00Z';calibrationPacks.set(2026,p);};
window.calibrationBootProbe=()=>{
 const rows=[];
 for(const at of [.85,1.05,1.45,2.1])if(at<limit-.1&&pocketSpace(at)>.85)for(let i=0;i<5;i++)if(availableReceiver(i,at))for(const type of ['bullet','touch','lob']){
  const v=evaluate(i,type,at),e=resolvePassFlight({...v,captureCatchAttempt:true});
  rows.push({i,type,at,result:e.result,risk:v.risk,prob:v.prob,catchAt:e.end,reason:e.deadReason});
 }
 return rows;
};
"""
def run(b,w,root,candidate):
 c,p,errors=shared.create(b,w,'',root)
 p.wait_for_function('!!calibrationBoot().available',timeout=30000)
 rows=[]
 for slot in range(5):
  p.evaluate('calibrationBootSlot',slot);p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
  s=p.evaluate('calibrationBoot()');r=p.evaluate('calibrationBootProbe()');assert s['snap']['n']==int(os.environ.get('PG_CALIBRATION_PLAYS','27399'))
  if candidate:
   p.evaluate('calibrationImportTest()');p.evaluate('calibrationBootSlot',slot);p.wait_for_function("freezeTest().phase==='pre'&&freezeTest().settled")
   t=p.evaluate('calibrationBoot()');assert t['snap']==s['snap'] and t['available']['n']==s['snap']['n']+100
   assert p.evaluate('calibrationBootProbe()')==r
  rows.append({'slot':slot,'scenario':s['scenario'],'seed':s['seed'],'options':r})
 assert not errors,errors
 c.close();return rows
if __name__=='__main__':
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w in (320,390):
   a=run(b,w,ROOT,False);z=run(b,w,ROOT,True)
   assert a==z,(w,a,z)
   print(json.dumps({'width':w,'scenarios':[x['scenario'] for x in a],'matched_options':sum(len(x['options']) for x in a),'identical':True}),flush=True)
  b.close()
