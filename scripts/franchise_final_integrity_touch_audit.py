"""Actual dashboard tabs under isolated malformed saved-final fixtures; no real save modified."""
import json,mimetypes,os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1];mode=os.getenv('PG_FINAL_EXPECT','candidate');base='https://pab55.github.io/Pocket-General-/'
raw=(root/'index.html').read_text();i=raw.rindex('})();')
html=raw[:i]+"""
window.seedFinalIntegrity=async kind=>{
 await loadHostedSeason(false);await loadCalibration();await requestRosters();
 const c=ensureRoster(makeCamp(kind,2,[],'BUF'));ensureFranchiseEconomy(c);ensureCPUFranchises(c);
 const q=rosterStarters(c,'QB')[0],r=rosterStarters(c,'WR')[0],entered=c.schedule.flatMap((week,i)=>week.some(g=>g.includes(c.team))?[{week:i+1,opp:week.find(g=>g.includes(c.team)).find(t=>t!==c.team)}]:[]).slice(0,7);
 const make=(n,points,opp,passingYards,count,td,rival=null)=>{
  const info=entered[n],stats={...blankStats(),snaps:count,advancedSnaps:count,classifiedSnaps:count,scrimmageSnaps:count,attempts:count,completions:count,passYds:passingYards,td,readCount:count,releaseSum:2*count,depthSum:10*count,epaCount:count,epaSum:count*.2,epaEmpirical:count},playerLog={startSnap:0,trackedSnaps:count,lines:[{id:q.id,name:q.name,pos:'QB',stats:{attempts:count,catches:count,yards:passingYards,td}},{id:r.id,name:r.name,pos:'WR',stats:{targets:count,catches:count,yards:passingYards,td}}]};
  return {week:info.week,opponent:rival||info.opp,points,opp,stats,playerLog}
 };
 const valid=make(0,24,17,120,10,1),wrong=make(1,42,7,901,10,4,'NOT SCHEDULED'),future=make(5,41,0,902,10,4),duplicate=make(2,31,17,903,10,3);
 c.results=[valid,wrong,duplicate,{...duplicate,points:32},future];c.postResults=[{...make(3,40,0,904,10,4),week:19,opponent:'FUTURE POST'}];c.week=entered[4].week;c.pending=false;
 const legacy={...make(0,20,17,55,5,0),week:1,opponent:'LEGACY CLUB'};
 c.prior=[{year:1,record:'1-0-0',results:[legacy],postResults:[],stats:legacy.stats,champion:null}];
 campaigns[kind]=c;persist(CAMPKEY,campaigns);
 const validScore=franchiseScoreFinals(c,'regular'),legacyScore=franchiseScoreFinals(c.prior[0],'regular'),team=franchiseTeamBookModel(c,'regular','week',true),style=franchiseQBStyleSplit(c,'regular'),postStyle=franchiseQBStyleSplit(c,'post'),career=franchiseCareerLedger(c,q.id),history=franchisePlayerSeasonHistory(c),recaps=franchiseRecapFinals(c),season=franchiseSeasonScoring(c),eff=franchiseSeasonEfficiency(c),qbSeason=franchiseRecordedQBSeason(c);
 const before=JSON.stringify(c),arch=archiveFranchiseYear(c),archiveScore=franchiseScoreFinals(arch,'regular'),archivePost=franchiseScoreFinals(arch,'post'),archCopy=Array.isArray(arch.schedule)&&arch.schedule!==c.schedule&&JSON.stringify(arch.schedule)===JSON.stringify(c.schedule);
 const legalPost=franchiseScoreFinals({...c,week:19,pending:true},'post');
 if(JSON.stringify(c)!==before)throw Error('Archive audit mutated source');
 const mix=franchiseOffensiveMixRows(c.results,false,c),receiving=franchiseReceivingUsageRows(c.results,false,c),defense=franchiseDefenseRows(c.results,false,c);
 return {archiveFinals:archiveScore.map(g=>g.week),archivePost:archivePost.length,archiveMetadata:archCopy,legalPost:legalPost.length,mixCount:mix.filter(x=>x.mix).length,receivingCount:receiving.filter(x=>x.usage).length,defenseCount:defense.filter(x=>!x.ambiguous).length,valid:validScore.map(g=>g.week),legacy:legacyScore.map(g=>g.week),team:team.rows.map(g=>[g.week,g.opponent,g.passYds]),style:{saved:style.saved,qualified:style.qualified,yards:style.stats.passYds},postStyle:postStyle.qualified,career:career.totals.regular,careerPost:career.totals.playoffs,history:history.rows.map(x=>({year:x.year,regular:x.regular.finals,post:x.playoffs.finals})),recaps:recaps.map(({g})=>[g.week,g.opponent]),season,eff,qbSeason};
};
"""+raw[i:]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu','--no-sandbox'])
 for w,kind in [(320,'season'),(390,'dynasty'),(390,'career')]:
  c=b.new_context(viewport={'width':w,'height':844 if w==390 else 658},is_mobile=True,has_touch=True,service_workers='block')
  def route(q):
   if not q.request.url.startswith(base):return q.abort()
   f=urlsplit(q.request.url[len(base):]).path or 'index.html'
   try:q.fulfill(body=html if f=='index.html' else (root/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
   except OSError:q.abort()
  c.route('**/*',route);p=c.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));p.goto(base,wait_until='domcontentloaded')
  f=p.evaluate('seedFinalIntegrity',kind);save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')");before=save()
  p.locator('#navcareer' if kind=='career' else '#navseason').tap();dlg=p.get_by_role('dialog')
  if kind=='dynasty':dlg.get_by_role('button',name='OPEN DYNASTY HUB').tap()
  dlg.get_by_role('tab',name='Overview',exact=True).tap();overview=dlg.locator('#fp-overview')
  dlg.get_by_role('tab',name='Team stats',exact=True).tap();team=dlg.locator('[data-team-book]');team.get_by_text('QB comparison · Regular-season finals',exact=True).tap();teamText=team.inner_text();allTeam=dlg.locator('#fp-team').inner_text()
  dlg.get_by_role('tab',name='Recaps',exact=True).tap();recaps=dlg.locator('#fp-recaps').inner_text()
  dlg.get_by_role('tab',name='Players',exact=True).tap();players=dlg.locator('#fp-players').inner_text()
  dlg.get_by_role('tab',name='History',exact=True).tap();history=dlg.locator('#fp-history').inner_text()
  assert f['valid']==f['legacy']==[1] and f['legalPost']==1,f
  if mode=='candidate':
   assert f['team']==[[1,'MIA',120]] or (len(f['team'])==1 and f['team'][0][0]==1 and f['team'][0][2]==120),f
   assert f['style']=={'saved':5,'qualified':1,'yards':120} and f['postStyle']==0
   assert f['career']['sums']['passing']['yards']==175 and f['careerPost']['finals']==0
   assert f['history']==[{'year':2,'regular':1,'post':0},{'year':1,'regular':1,'post':0}]
   assert len(f['recaps'])==1 and f['season']=={'games':1,'pointsFor':24,'pointsAgainst':17}
   assert f['eff']['passing']==120 and f['qbSeason']['finals']==1
   assert f['archiveFinals']==[1] and f['archivePost']==0 and f['archiveMetadata']
   assert f['mixCount']==f['receivingCount']==f['defenseCount']==1,f
   assert '1 of 5 saved game records are verified finals' in teamText and '1 of 6 saved game records' in recaps
   for k in ('901','902','903','904','NOT SCHEDULED','FUTURE POST'):
    assert k not in allTeam and k not in recaps and k not in history,(k,kind)
  else:
   assert f['style']['qualified']==3 and f['postStyle']==1 and f['career']['sums']['passing']['yards']==1978
   assert len(f['recaps'])==4 and f['season']['games']==3 and f['archiveFinals']==[1,2,6] and not f['archiveMetadata']
   assert 'NOT SCHEDULED' in teamText and 'FUTURE POST' in recaps
  print(json.dumps({'width':w,'kind':kind,'model':f,'team':teamText,'recaps':recaps[:1200],'playersContains':{k:k in players for k in ['901','902','903','904','NOT SCHEDULED','FUTURE POST']},'historyContains':{k:k in history for k in ['901','902','903','904','NOT SCHEDULED','FUTURE POST']},'errors':err}),flush=True)
  assert before==save() and not err,err;c.close()
 b.close()
