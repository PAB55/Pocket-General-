"""Compare opt-in 3D Coach drives before/after scalar mesh packing only."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from engine2_pacing_touch_audit import audit

if __name__ == '__main__':
    baseline=Path(sys.argv[1])
    candidate=Path(__file__).resolve().parents[1]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
            args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        old=audit(browser, baseline, 'indexed', True)
        new=audit(browser, candidate, 'indexed', True)
        assert old==new,[(x,y) for x,y in zip(old,new) if x!=y]
        print(json.dumps({'matched':len(old),'samePhysicsEPAStats':True,'actual':'gpu-engine2-preview','results':[a['result'] for a in old]}))
        browser.close()
