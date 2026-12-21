"""Exercise recorded player History through a real Start New Season tap and reload."""
import json,mimetypes,os,sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
base='https://pab55.github.io/Pocket-General-/'
raw=(repo/'index.html').read_bytes()
s=raw.decode();end=s.rindex('})();')
s=s[:end]+"""
window.seedEndSeason=()=>{
 const d=makeCamp('dynasty',2,[{year:1,record:'8-9-0',stats:{...blankStats(),passYds:555}}],'BUF');
 ensureRoster(d);ensureFranchiseEconomy(d);ensureCPUFranchises(d);
 d.week=22;d.regularComplete=d.complete=d.pending=true;
 d.coachRole='both';d.postseason={champion:'BUF',finished:true};
 d.draft={complete:true,picks:[],round:7,rounds:7,leaguePicks:[]};
 const line=(passYds,epaSum)=>({...blankStats(),passYds,epaCount:6,epaSum,attempts:5,completions:3,td:1});
 d.results=[{week:1,opponent:'MIA',points:27,opp:19,stats:line(71,1.5)}];
 d.postResults=[{week:22,opponent:'DET',points:31,opp:24,stats:line(156,2.5)}];
 d.stats=line(227,4);
 const p=d.roster.find(p=>p.pos==='QB'&&d.depth.includes(p.id));if(!p)throw Error('No starter');
 d.results[0].playerLog={trackedSnaps:6,startSnap:0,lines:[{id:p.id,name:'A <QB>',pos:'QB',stats:{attempts:5,catches:3,yards:71,td:1}}]};
 d.postResults[0].playerLog={trackedSnaps:3,startSnap:2,lines:[{id:p.id,name:'A <QB>',pos:'QB',stats:{attempts:4,catches:3,yards:156,td:1}}]};
 p.contract={annual:10,remaining:4,startYear:1};p.careerStats={yards:111};p.stats.yards=227;
 campaigns.dynasty=d;
 campaigns.career=makeCamp('career',5,[],'CHI');
 persist(CAMPKEY,campaigns);persist('pg-mode-v1',{mode:'dynasty'});
 return {pid:p.id,regular:d.results,post:d.postResults,career:campaigns.career};
};
window.seedSecondRollover=(pid)=>{
 const d=campaigns.dynasty,p=d.roster.find(p=>p.id===pid);
 if(d.year!==3||!p)throw Error('Player identity lost across rollover');
 d.week=19;d.regularComplete=d.complete=d.pending=true;
 d.postseason={champion:'KC',finished:true};
 d.draft={complete:true,picks:[],round:7,rounds:7,leaguePicks:[]};
 const line=(passYds)=>({...blankStats(),passYds,attempts:10,completions:6});
 const box=(week,opponent,points,opp,yards)=>({week,opponent,points,opp,stats:line(yards),playerLog:{
   trackedSnaps:20,startSnap:0,lines:[{id:pid,name:'A <QB>',pos:'QB',stats:{attempts:10,catches:6,yards}}]
 }});
 d.results=[box(1,'NYJ',25,10,90)];
 d.postResults=[box(19,'KC',7,24,108)];
 d.stats=line(198);p.stats.yards=198;
 d.postResults[0].playerLog.lines.push({id:'posted-only-id',name:'A <QB>',pos:'QB',stats:{attempts:3}});
 persist(CAMPKEY,campaigns);persist('pg-mode-v1',{mode:'dynasty'});
 return {regular:d.results,post:d.postResults};
};
let releaseAuditSent=false;
const releaseAuditDraw=draw;
draw=function(){
 const r=releaseAuditDraw();
 if(!releaseAuditSent&&phase==='live'&&t>=.95&&(mode==='daily'||mode==='coach')){
  releaseAuditSent=true;
  queueMicrotask(()=>{if(phase!=='live')return;t=.95;playbackStamp=performance.now()+1000;
   const receiver=[0,1,2,3,4].find(i=>availableReceiver(i,.95));if(receiver===undefined)return;
   choose(receiver);
   document.querySelector('#vactions [data-pass-style=touch],#vadjust [data-trajectory=touch]')?.click();
  });
 }
 return r;
};
window.armReleaseAudit=()=>{releaseAuditSent=false;};
window.releaseAuditState=()=>({mode,phase,physical:record?.result??null,attempts:sessionStats.attempts,rolloverYear:campaigns.dynasty?.year,coachRole:activeCoachRole()});

""" +s[end:]
engine=sys.argv[1]
with sync_playwright() as pw:
    b=pw.webkit.launch() if engine=='webkit' else pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
    for w,h in ((320,658),(390,844)):
      ctx=b.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
      def route(r):
        if not r.request.url.startswith(base):return r.abort()
        f=urlsplit(r.request.url[len(base):]).path or 'index.html'
        try:r.fulfill(status=200,body=s if f=='index.html' else (repo/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
        except OSError:r.abort()
      ctx.route('**/*',route)
      p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
      p.goto(base,wait_until='domcontentloaded')
      fixture=p.evaluate('seedEndSeason()')
      p.reload(wait_until='domcontentloaded')
      p.get_by_role('button',name='START NEW SEASON',exact=True).tap(timeout=15000)
      p.get_by_role('button',name='SNAP BALL',exact=True).wait_for(timeout=15000)
      save=lambda:p.evaluate("JSON.parse(localStorage.getItem('pg-campaign-v1'))")
      stored=save();d=stored['dynasty'];a=d['prior'][-1]
      assert d['year']==3 and d['week']==1 and d['results']==[] and d['coachRole']=='both',d['year']
      assert len(d['prior'])==2 and (a['year'],a['champion'])==(2,'BUF')
      assert a['results']==fixture['regular'] and a['postResults']==fixture['post'] and stored['career']==fixture['career']
      player=next(x for x in d['roster'] if x['id']==fixture['pid'])
      assert player['stats']['yards']==0 and player['careerStats']['yards']==338
      p.reload(wait_until='domcontentloaded')
      p.locator('#navseason').tap()
      dialog=p.get_by_role('dialog')
      if dialog.get_by_role('button',name='OPEN DYNASTY HUB').is_visible():
        dialog.get_by_role('button',name='OPEN DYNASTY HUB').tap()
      dialog.get_by_role('tab',name='History',exact=True).tap()
      panel=dialog.locator('#fp-history')
      years=panel.locator(':scope > details')
      assert years.count()==3, panel.inner_text()
      assert [x[:6] for x in years.locator(':scope > summary').all_text_contents()]==['Year 3','Year 2','Year 1']
      v=years.nth(1);v.locator(':scope > summary').tap()
      for x in ('W 27–19','W 31–24','71','156'):assert v.get_by_text(x,exact=True).is_visible(),x
      assert v.get_by_text('League champion:',exact=False).is_visible()
      boxes=v.locator('details').filter(has=p.get_by_text('Player logs ·',exact=False))
      assert boxes.count()==2
      boxes.nth(0).locator('summary').tap()
      assert boxes.nth(0).get_by_text('3/5, 71 pass yd',exact=False).is_visible()
      boxes.nth(1).locator('summary').tap()
      assert boxes.nth(1).get_by_text('3/4, 156 pass yd',exact=False).is_visible()
      assert boxes.nth(1).get_by_text('1 of 1 logs are partial.',exact=False).is_visible()
      assert boxes.nth(1).get_by_text('QB · A <QB>',exact=False).is_visible()

      assert panel.evaluate('(el)=>el.scrollWidth<=el.clientWidth+2')
      assert not errors,errors
      assert save()==stored
      print(json.dumps({'engine':engine,'width':w,'year':d['year'],'archive':a['year'],'regular':a['results'][0]['points'],'playoff':a['postResults'][0]['points'],'careerYards':338,'otherSaveUnchanged':True,'reloadArchiveUnchanged':True}),flush=True)

      dialog.locator('#dashclose').tap()
      next_fixture=p.evaluate('seedSecondRollover',fixture['pid'])
      p.reload(wait_until='domcontentloaded')
      p.get_by_role('button',name='START NEW SEASON',exact=True).tap(timeout=15000)
      p.get_by_role('button',name='SNAP BALL',exact=True).wait_for(timeout=15000)
      twice=save(); old=twice['dynasty']['prior']
      assert twice['dynasty']['year']==4 and [x['year'] for x in old]==[1,2,3]
      assert old[1]==a and old[2]['results']==next_fixture['regular'] and old[2]['postResults']==next_fixture['post']
      assert twice['career']==stored['career']
      assert next(x for x in twice['dynasty']['roster'] if x['id']==fixture['pid'])['careerStats']['yards']==536
      p.reload(wait_until='domcontentloaded');p.locator('#navseason').tap()
      if dialog.get_by_role('button',name='OPEN DYNASTY HUB').is_visible():
        dialog.get_by_role('button',name='OPEN DYNASTY HUB').tap()
      dialog.get_by_role('tab',name='History',exact=True).tap()
      for year,split in [(2,[71,156]),(3,[90,108])]:
        season=panel.locator(':scope > details').filter(has_text='Year '+str(year)+' · Archived')
        season.locator(':scope > summary').tap()
        sections=season.locator('details').filter(has=p.get_by_text('Player logs ·',exact=False))
        assert sections.count()==2
        for k,y in enumerate(split):
          box=sections.nth(k);box.locator('summary').tap()
          assert box.locator('.scoreline').filter(has_text=str(y)+' pass yd').get_by_text('QB · A <QB>',exact=False).is_visible()
          assert box.get_by_text(str(y)+' pass yd',exact=False).is_visible()
          assert not box.get_by_text(str(split[1-k])+' pass yd',exact=False).count()
      picker=panel.get_by_role('combobox',name='Player across seasons')
      panel.get_by_text('Compare one player across years',exact=True).tap()
      picker.select_option(fixture['pid'])
      result=panel.locator('[data-player-season-results]')
      assert result.get_by_text('On current roster.',exact=True).is_visible()
      for yards in [71,90,108]:assert result.get_by_text(str(yards)+' pass yd',exact=False).is_visible()
      assert not result.get_by_text('156 pass yd',exact=False).count()
      assert result.get_by_text('Only a partial player line was saved.',exact=False).is_visible()
      picker.select_option('posted-only-id')
      assert result.get_by_text('Not on current roster; status outside this save is unknown.',exact=True).is_visible()
      assert result.get_by_text('0/3, 0 pass yd',exact=False).is_visible()
      assert not result.get_by_text('108 pass yd',exact=False).count()
      assert panel.evaluate('(el)=>el.scrollWidth<=el.clientWidth+2') and save()==twice and not errors,errors
      print(json.dumps(dict(width=w,twoActualRollovers=True, archivedSamePlayerSplits={'2':[71,156],'3':[90,108]}, careerYards=536,saveUnchanged=True,playerIdCompare=True)),flush=True)
      dialog.locator('#dashclose').tap()
      p.locator('#navdaily').tap()
      p.wait_for_function("releaseAuditState().mode==='daily'&&releaseAuditState().phase==='pre'")
      p.evaluate('armReleaseAudit()')
      p.get_by_role('button',name='SNAP BALL',exact=True).tap()
      p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
      daily=p.evaluate('releaseAuditState()')
      assert daily['attempts']==1 and daily['physical'] in ['COMPLETE','INCOMPLETE','INTERCEPTION'],daily
      p.get_by_role('button',name='NEXT SNAP',exact=True).tap()
      p.locator('#vgamesettings > summary').tap()
      p.locator('#vmode').select_option('coach')
      p.wait_for_function("releaseAuditState().mode==='coach'&&releaseAuditState().phase==='pre'")
      p.locator('#vcoachrole').select_option('both')
      assert p.evaluate('releaseAuditState().coachRole')=='both'
      p.get_by_role('button',name='CALL PASS',exact=True).tap()
      p.get_by_role('button',name='STICK',exact=True).tap()
      p.evaluate('armReleaseAudit()')
      p.get_by_role('button',name='SNAP BALL',exact=True).tap()
      p.get_by_role('button',name='TEACH TAPE',exact=True).wait_for(timeout=25000)
      coach=p.evaluate('releaseAuditState()')
      assert coach['attempts']==1 and coach['physical'] in ['COMPLETE','INCOMPLETE','INTERCEPTION'],coach
      p.locator('#navseason').tap()
      if dialog.get_by_role('button',name='OPEN DYNASTY HUB').is_visible():
        dialog.get_by_role('button',name='OPEN DYNASTY HUB').tap()
      dialog.get_by_role('tab',name='History',exact=True).tap()
      assert panel.get_by_text('Year 4 · Current',exact=False).is_visible()
      assert save()==twice and not errors,errors
      print(json.dumps(dict(width=w,dailyNormal=daily['physical'],coachNormal=coach['physical'],returnToDynasty=True,dynastyAndCareerSavesUnchanged=True)),flush=True)
      ctx.close()
    b.close()
