"""Actual touchscreen Franchise roster dimensions; test-only initialized local club and read-only observations."""
import json,mimetypes,os
from pathlib import Path
from datetime import datetime,timezone
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.listedSetup=async(team,year=1)=>{
 await loadCalibration();await requestRosters();
 const club=ensureRoster(makeCamp('dynasty',year,[],team));campaigns.dynasty=club;beginCampaign('dynasty');club.coachRole='both';saveCamp();
 return {team:club.team,year:club.year,source:club.sourceSeason,real:club.realRosterSeason,
 roster:club.roster.map(p=>({id:p.id,realId:p.realId,name:p.name,pos:p.pos}))};
};
window.listedState=()=>({phase,t,team:camp.team,year:camp.year,roster:JSON.stringify(camp.roster),saved:localStorage.getItem('pg-campaign-v1'),
 record:record?{result:record.result,i:record.i,type:record.type,epa:record.epa?.value??null}:null});
"""+raw[i:]
pack=json.loads((root/'data/rosters/2026-listed-dimensions.json').read_text())['players']
results=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,team in [(320,'ARI'),(390,'CHI')]:
  for year in [1,2]:
   c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block',device_scale_factor=2)
   requests=[];errors=[]
   def route(q):
    if not q.request.url.startswith(base):return q.abort()
    f=urlsplit(q.request.url[len(base):]).path or 'index.html'
    if f=='data/rosters/2026-listed-dimensions.json':requests.append(f)
    try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
    except OSError:q.abort()
   c.route('**/*',route);p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
   p.clock.set_fixed_time(datetime(2026,12,25,18,tzinfo=timezone.utc));p.goto(base,wait_until='domcontentloaded')
   assert len(requests)==0
   setup=p.evaluate('([team,year])=>listedSetup(team,year)',[team,year]);assert setup['team']==team and setup['year']==year,setup
   assert len(requests)==0
   p.locator('#navseason').tap();dlg=p.get_by_role('dialog');dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
   dlg.get_by_role('tab',name='Roster',exact=True).tap()
   details=dlg.locator('.rosterplayer')
   assert details.count()>0 and len(requests)==0
   before=p.evaluate('listedState()')
   r={'width':w,'team':team,'year':year,'startupRequests':0,'dashboardRequests':0,'rosterCount':details.count()}
   if year==1:
    rows=[x for x in setup['roster'] if x.get('realId') and team+':'+x['realId'] in pack]
    eligible=[x for x in rows if not pack[team+':'+x['realId']].get('flags')]
    flagged=[x for x in rows if pack[team+':'+x['realId']].get('flags')]
    assert eligible and flagged,(team,setup)
    def locate(x):
     result=details.filter(has=dlg.get_by_text(x['pos']+' · '+x['name'],exact=False))
     # summary text identifies exact detail via its data key where present.
     return dlg.locator('.rosterplayer:has([data-listed-roster-dimension="'+team+':'+x['realId']+'"])')
    labels=[]
    for i,x in enumerate(eligible[:2]):
     item=locate(x);assert item.count()==1,(x,item.count())
     group=item.locator('xpath=..')
     if not group.evaluate('(e)=>e.open'):group.locator(':scope > summary').tap()
     item.locator(':scope > summary').tap()
     field=item.locator('[data-listed-roster-dimension]');field.wait_for(state='visible',timeout=8000)
     measure=pack[team+':'+x['realId']];text=field.inner_text()
     assert f"{measure['listedHeightIn']//12} ft {measure['listedHeightIn']%12} in · {measure['listedWeightLb']} lb" in text and 'NFLverse 2026 season roster' in text and 'not game-day measurements' in text,text
     assert len(requests)==1
     assert field.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1'),text
     labels.append(text);item.locator(':scope > summary').tap()
    bad=locate(flagged[0]);assert bad.count()==1
    group=bad.locator('xpath=..')
    if not group.evaluate('(e)=>e.open'):group.locator(':scope > summary').tap()
    bad.locator(':scope > summary').tap();p.wait_for_timeout(200)
    assert bad.locator('[data-listed-roster-dimension]').is_hidden() and len(requests)==1
    r.update(labels=labels,flaggedOmitted=flagged[0]['realId'],cachedRequests=len(requests),overflow=False)
   else:
    # Fresh isolated later-year fixture, not altered real saved game.
    assert dlg.locator('[data-listed-roster-dimension]').count()==0
    details.first.locator(':scope > summary').tap();p.wait_for_timeout(200)
    assert len(requests)==0
    r.update(historicalOmitted=True,cachedRequests=0)
   after=p.evaluate('listedState()')
   assert before['roster']==after['roster'] and before['saved']==after['saved']
   r['saveRosterReadOnly']=True
   p.locator('#dashclose').tap()
   if year==1:
    def btn(name):return p.locator('#vactions').get_by_role('button',name=name,exact=True)
    btn('SNAP BALL').tap();p.wait_for_function("listedState().phase==='live'&&listedState().t>=.6",timeout=17000)
    p.locator('#vtargets button[data-receiver="1"]').tap();p.locator('#vactions [data-pass-style=touch]').tap()
    btn('TEACH TAPE').wait_for(timeout=30000)
    record=p.evaluate('listedState().record');assert record['i']==1 and record['type']=='touch' and record['epa'] is not None
    assert len(requests)==1
    r.update(actualTouchSnap=record,liveAdditionalRequests=0)
   assert not errors,errors;r['errors']=errors
   results.append(r);print(json.dumps(r),flush=True)
   c.close()
 b.close()
Path(os.environ['AUDIT_OUTPUT']).write_text(json.dumps(results,indent=2))
