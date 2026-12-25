"""Matched actual weighted 3D mobile-size touch play across the ready-stance change."""
import json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
import engine2_skinned_team_touch_audit as shared
root=Path(__file__).resolve().parents[1]
baseline=Path(sys.argv[1]);out=Path(os.environ['AUDIT_DIR'])
os.environ['SNAPS']='1'
original_create=shared.create
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
 for w in (320,390):
  arms={}
  for label,src in [('baseline',baseline),('candidate',root)]:
   shared.create=lambda b,w,q,**kw:original_create(b,w,q,root=src,**kw)
   d=out/label;d.mkdir(exist_ok=True);os.environ['AUDIT_DIR']=str(d)
   boot,rows,stats=shared.play(b,w,'team')
   assert stats['team'] and stats['stats']['skinActors']==22,stats
   arms[label]={'field':boot['field'],'rows':rows,'stats':stats['stats']}
  a,z=arms['baseline'],arms['candidate']
  assert a['field']==z['field'] and a['rows']==z['rows'],(a,z)
  assert a['stats']['triangles']==z['stats']['triangles'],(a,z)
  preA=Image.open(out/'baseline'/f'team-{w}-pre-exact.png').convert('RGB')
  preB=Image.open(out/'candidate'/f'team-{w}-pre-exact.png').convert('RGB')
  assert preA.size==preB.size and ImageChops.difference(preA,preB).getbbox(), 'Rendered pre-snap pose did not change'
  liveA=Image.open(out/'baseline'/f'team-{w}-live-exact.png').convert('RGB')
  liveB=Image.open(out/'candidate'/f'team-{w}-live-exact.png').convert('RGB')
  # At the held 1.05s anchor the ready-stance window has ended.
  assert liveA.size==liveB.size and not ImageChops.difference(liveA,liveB).getbbox(), 'Late pose changed'
  print(json.dumps({'width':w,'weightedActors':z['stats']['skinActors'],'exactGameplay':True,'record':z['rows'][0]['record'],'unchangedTriangleCount':True}),flush=True)
  (out/f'matched-{w}.json').write_text(json.dumps(arms,indent=2))
 b.close()
