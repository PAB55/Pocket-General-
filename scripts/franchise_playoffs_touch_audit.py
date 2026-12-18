"""Exercise the Franchise Playoffs tab at two touch widths without altering live saves."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

repo=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
s=(repo/'index.html').read_text();end=s.rindex('})();')
s=s[:end]+"""
window.seedPlayoffAudit=step=>{
 const c=campaigns.dynasty;
 if(step==='setup'){
  const AFC=['KC','BUF','BAL','HOU','CIN','DEN','LAC'],NFC=['PHI','DET','GB','TB','MIN','LAR','WAS'];
  const conferences=[AFC,NFC].map(teams=>teams.map((team,i)=>({team,seed:i+1})));
  c.regularComplete=true;
  c.postseason={round:0,conferences,seeds:conferences.flat(),history:[],match:null,champion:null,finished:false,qualified:true};
  preparePlayoffs(c);
 }
 if(step==='win'){settlePlayoffs(c,{points:31,opp:20});preparePlayoffs(c)}
 if(step==='loss'){settlePlayoffs(c,{points:10,opp:27});preparePlayoffs(c)}
 saveCamp();
 return {champion:c.postseason.champion,opponent:c.postseason.match?.opponent,round:c.postseason.round};
};
"""+s[end:]

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
 for w,h in [(320,658),(390,844)]:
  ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
  def route(r):
   if not r.request.url.startswith(base):return r.abort()
   path=urlsplit(r.request.url[len(base):]).path or 'index.html'
   try:r.fulfill(status=200,body=s if path=='index.html' else (repo/path).read_bytes(),content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
   except OSError:r.abort()
  ctx.route('**/*',route);p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base,wait_until='domcontentloaded');d=p.get_by_role('dialog')
  tab=d.get_by_role('tab',name='Playoffs',exact=True)
  panel=d.locator('#fp-playoffs')
  def hub():
   p.locator('#navseason').tap()
   d.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  hub();tab.tap()
  assert panel.get_by_text('Projected seeds',exact=False).is_visible()
  assert panel.locator('.playoff-game').count()==0
  d.get_by_role('tab',name='Overview').tap()
  d.get_by_label('Choose franchise team').select_option('BUF')
  d.get_by_role('button',name='START DYNASTY',exact=True).tap()
  p.get_by_role('button',name='SNAP BALL',exact=True).wait_for()
  save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
  for step in ('setup','win','loss'):
   state=p.evaluate('seedPlayoffAudit',step);before=save()
   hub();tab.tap()
   assert panel.evaluate('(el)=>el.scrollWidth<=el.clientWidth+2')
   assert p.locator('#dashbody').evaluate('(el)=>el.scrollWidth<=el.clientWidth+2')
   assert save()==before
   if step=='setup':
    assert state['opponent']=='LAC'
    assert panel.get_by_role('heading',name='Next: Wild Card vs LAC').is_visible()
    assert panel.locator('.playoff-game').count()==6
    assert panel.get_by_text('FINAL · SIMULATED',exact=True).count()==0
    assert panel.get_by_role('region',name='Divisional',exact=True).count()==0
   if step=='win':
    assert state['round']==1
    assert panel.get_by_role('heading',name='Next: Divisional vs '+state['opponent']).is_visible()
    own=panel.get_by_role('region',name='Wild Card',exact=True).locator('[data-own=true]')
    assert own.get_by_text('FINAL · YOUR GAME').is_visible()
    assert own.locator('[data-winner=true]').get_by_text('31',exact=True).is_visible()
    assert panel.get_by_text('FINAL · SIMULATED',exact=True).count()==5
   if step=='loss':
    assert panel.get_by_role('heading',name='Champion: '+state['champion']).is_visible()
    assert panel.get_by_text('FINAL · YOUR GAME',exact=True).count()==2
    assert panel.get_by_text('FINAL · SIMULATED',exact=True).count()==11
    assert panel.get_by_text('SCHEDULED',exact=True).count()==0
    assert json.loads(before)['dynasty']['postseason']['qualified']
    assert 'career' not in json.loads(before)
   d.locator('#dashclose').tap()
  assert not errors,errors
  print(json.dumps({'width':w,'height':h,'projection':True,'reseed':True,'champion':True,'saveUnchanged':True}),flush=True)
  ctx.close()
 b.close()
