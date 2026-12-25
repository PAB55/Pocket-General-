"""Actual browser data refresh: existing historical deck, new public rate pack, explicit local import priority."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
import daily_calibration_boot_audit as audit
shared=audit.shared
ROOT=Path(__file__).resolve().parents[1]
shared.HOOK+="""
window.week15CacheAudit=async(imported)=>{
 const p=structuredClone(window.PG_PRELOADED_2026.calibration);
 p.meta.last_week=14;p.meta.plays=25305;p.generated_at='2026-12-14T23:45:36Z';p.league.completion=.48;
 if(imported)p.localImport=true;
 await saveDeviceSeason('calibration:2026',p);calibrationPacks.delete(2026);calibrationRetry.delete(2026);
 await loadCalibration();prep();
 return {mode,pick:startingSnapCalibration().meta.plays,stored:availableCalibration().meta.plays,imported:availableCalibration().localImport===true,profileWeek:seasonData.last_week};
};
"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 for w in (320,390):
  os.environ['PG_CALIBRATION_PLAYS']='25305';old=audit.run(b,w,Path(os.environ['PG_BASELINE']),False)
  os.environ['PG_CALIBRATION_PLAYS']='27399';new=audit.run(b,w,ROOT,False)
  assert [(x['slot'],x['scenario'],x['seed']) for x in old]==[(x['slot'],x['scenario'],x['seed']) for x in new]
  def flatten(rows):return {(x['slot'],r['i'],r['type'],r['at']):r for x in rows for r in x['options']}
  a,z=flatten(old),flatten(new);common=a.keys()&z.keys();changes=sum(a[k]['result']!=z[k]['result'] for k in common)
  c,p,e=shared.create(b,w,'?drive3d=1&engine2surface=regular&drivepacing=fixed&engine2camera=classic',ROOT)
  assert p.evaluate('calibrationBoot()')['snap']['n']==27399
  # Ensure no active fetch is racing the cache fixture.
  p.wait_for_timeout(700)
  oldCache=p.evaluate('week15CacheAudit(false)');assert oldCache=={'mode':'coach','pick':27399,'stored':27399,'imported':False,'profileWeek':15},oldCache
  userCache=p.evaluate('week15CacheAudit(true)');assert userCache=={'mode':'coach','pick':25305,'stored':25305,'imported':True,'profileWeek':15},userCache
  assert not e,e
  print(json.dumps({'width':w,'sameDeck':True,'oldOptions':len(a),'newOptions':len(z),'common':len(common),'outcomeChanges':changes,'olderPublicCache':oldCache,'explicitImport':userCache}),flush=True)
  c.close()
 b.close()
