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
window.seedPlayoffStakes=()=>{
 const d=campaigns.dynasty;
 d.complete=false;d.pending=false;d.week=19;d.regularComplete=true;
 d.postseason={...newPlayoffs(d),match:{round:0,opponent:'KC'},round:0,qualified:true};
 persist(CAMPKEY,campaigns);
};
window.seedEndSeason=()=>{
 const d=makeCamp('dynasty',2,[{year:1,record:'8-9-0',stats:{...blankStats(),passYds:555}}],'BUF');
 ensureRoster(d);ensureFranchiseEconomy(d);ensureCPUFranchises(d);
 d.week=22;d.regularComplete=d.complete=d.pending=true;
 d.coachRole='both';d.postseason={...newPlayoffs(d),champion:'BUF',finished:true};
 d.draft={complete:true,picks:[],round:7,rounds:7,leaguePicks:[]};
 const line=(passYds,epaSum)=>({...blankStats(),passYds,epaCount:6,epaSum,attempts:5,completions:3,td:1});
 d.results=[{week:1,opponent:'MIA',points:27,opp:19,stats:line(71,1.5)}];
 d.postResults=[{week:22,opponent:'DET',points:31,opp:24,stats:line(156,2.5)}];
 d.stats=line(227,4);
 const p=d.roster.find(p=>p.pos==='QB'&&d.depth.includes(p.id));if(!p)throw Error('No starter');
 d.results[0].playerLog={trackedSnaps:6,startSnap:0,lines:[{id:p.id,name:'A <QB>',pos:'QB',stats:{attempts:5,catches:3,yards:71,td:1}}]};
 d.postResults[0].playerLog={trackedSnaps:3,startSnap:2,lines:[{id:p.id,name:'A <QB>',pos:'QB',stats:{attempts:4,catches:3,yards:156,td:1}}]};
 p.contract={annual:10,remaining:4,startYear:1};p.careerStats={yards:111};Object.assign(p.stats,{yards:227,attempts:15,catches:9,td:2,picks:1});
 const backup=d.roster.find(x=>x.pos==='QB'&&x.id!==p.id);
 Object.assign(backup.stats,{yards:79,attempts:7,catches:4,td:0,picks:0});

 campaigns.dynasty=d;
 campaigns.career=makeCamp('career',5,[],'CHI');
 persist(CAMPKEY,campaigns);persist('pg-mode-v1',{mode:'dynasty'});
 return {pid:p.id,regular:d.results,post:d.postResults,career:campaigns.career};
};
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
      save=lambda:p.evaluate("JSON.parse(localStorage.getItem('pg-campaign-v1'))")
      before=save()
      p.locator('#navseason').tap()
      dialog=p.get_by_role('dialog')
      dialog.get_by_role('button',name='OPEN DYNASTY HUB').tap()
      dialog.get_by_role('tab',name='Overview',exact=True).tap()
      wire=dialog.get_by_role('region',name='Franchise storylines')
      assert '16 past scheduled games have no verified final' in wire.inner_text()
      assert '2 straight wins' not in wire.inner_text()
      assert wire.get_by_text('Championship secured',exact=True).is_visible()
      assert wire.get_by_text('Saved franchise champion: BUF.',exact=True).is_visible()
      wire.get_by_text('Weekly timeline · 2 finals',exact=True).tap()
      assert wire.get_by_text('DET · W 31–24',exact=False).is_visible()
      assert wire.get_by_text('Recorded record: 1–0–0.',exact=False).is_visible()

      dialog.get_by_role('tab',name='Players',exact=True).tap()
      book=dialog.locator('[data-stat-book]')
      grid=book.locator('[data-stat-grid]')
      assert grid.get_by_role('row').count()==3,(grid.count(),dialog.locator('#fp-players').inner_text(timeout=2000),errors)
      assert grid.locator('tbody tr').first.get_by_text('227',exact=True).count()==1
      grid.get_by_role('button',name='Sort by Passing yards',exact=True).tap()
      assert grid.locator('tbody tr').first.get_by_text('79',exact=True).count()==1
      assert grid.locator('[aria-sort=ascending]').count()==1
      book.get_by_label('Game split').select_option('regular')
      assert grid.get_by_text('71',exact=True).count()==1
      grid.locator('[data-stat-player]').first.tap()
      assert book.get_by_text('3/5, 71 pass yd',exact=False).is_visible()
      book.get_by_label('Game split').select_option('post')
      assert grid.get_by_text('156',exact=True).count()==1
      assert grid.get_by_text('1 partial',exact=False).is_visible()
      book.get_by_label('Stat category').select_option('rushing')
      assert grid.get_by_text('No recorded stats in this view.').is_visible()
      assert dialog.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
      assert save()==before
      dialog.get_by_role('tab',name='Team stats',exact=True).tap()
      tb=dialog.locator('[data-team-book]')
      tg=tb.locator('[data-team-grid]')
      assert tg.locator('tbody tr').count()==1
      assert tg.locator('tbody').get_by_text('MIA',exact=False).count()==1
      assert tg.get_by_text('EPA recorded in 0 of 1 finals.',exact=False).is_visible()
      tg.get_by_role('button',name='Sort by Passing yards',exact=True).tap()
      assert tg.locator('[aria-sort=descending]').inner_text().startswith('PASS')
      tb.get_by_label('Team game split').select_option('post')
      assert tg.locator('tbody').get_by_text('DET',exact=False).count()==1
      assert tg.locator('tbody').get_by_text('156',exact=True).count()==1
      assert dialog.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
      assert save()==before
      dialog.get_by_role('tab',name='Leaders',exact=True).tap()
      league=dialog.locator('[data-league-leader-book]')
      # The legacy fixture has only a partial/inconsistent team ledger and does
      # not qualify for the reconciled league passing leaderboard.
      assert league.get_by_text('TEAM TOTAL · Recorded',exact=True).count()==0
      assert league.get_by_text('Only unique matching scoreboard finals count.',exact=False).is_visible()
      assert league.get_by_text('· Modeled',exact=False).count()>0
      league.get_by_role('button',name='Sort by Passing yards',exact=True).tap()
      assert league.locator('[aria-sort=ascending]').count()==1
      assert dialog.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
      assert save()==before
      dialog.locator('#dashclose').tap()
      p.reload(wait_until='domcontentloaded')
      a=p.get_by_role('region',name='Postgame storyline')
      assert a.get_by_text('Championship secured',exact=True).is_visible()
      assert a.get_by_text('Saved franchise champion: BUF.',exact=True).is_visible()
      assert a.get_by_text('DET · W 31–24',exact=False).is_visible()
      before_recaps=save()
      p.get_by_role('button',name='WEEKLY RECAP',exact=True).tap(timeout=15000)
      recap=p.get_by_role('dialog')
      assert recap.get_by_role('tab',name='Recaps',exact=True).get_attribute('aria-selected')=='true',(recap.locator('[aria-selected=true]').all_text_contents(),errors)
      assert recap.locator('#fp-recaps').get_by_text('Playoffs · Round 4 · DET · W 31–24',exact=True).is_visible()
      assert save()==before_recaps
      recap.locator('#dashclose').tap()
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
      v.get_by_text('Weekly timeline · 2 finals',exact=True).tap()
      assert v.locator('.pg-wire-timeline').get_by_text('MIA · W 27–19',exact=False).is_visible()
      assert not v.locator('.pg-wire-timeline').get_by_text('Modeled division rank:',exact=False).count()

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
      dialog.locator('#dashclose').tap()
      p.evaluate('seedPlayoffStakes()')
      seeded=save()
      p.locator('#navseason').tap()
      if dialog.get_by_role('button',name='OPEN DYNASTY HUB').is_visible():
        dialog.get_by_role('button',name='OPEN DYNASTY HUB').tap()
      dialog.get_by_role('tab',name='Overview',exact=True).tap()
      stakes=dialog.get_by_role('region',name='What’s at stake')
      assert stakes.get_by_text('Win or go home',exact=True).is_visible()
      assert stakes.get_by_text('Winner advances to the Divisional.',exact=True).is_visible()
      assert dialog.locator('#dashbody').evaluate('(e)=>e.scrollWidth<=e.clientWidth+2')
      assert save()==seeded
      assert not errors,errors

      print(json.dumps({'engine':engine,'width':w,'year':d['year'],'archive':a['year'],'regular':a['results'][0]['points'],'playoff':a['postResults'][0]['points'],'careerYards':338,'otherSaveUnchanged':True,'reloadArchiveUnchanged':True}),flush=True)
      ctx.close()
    b.close()
