"""Verify recorded and legacy season archives without writing saves."""
import json, mimetypes, os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
base = "https://pab55.github.io/Pocket-General-/"
source = (root / "index.html").read_text()
idx = source.rindex("})();")
fixture = (root / "scripts/franchise_reconciled_fixture.cjs").read_text().split("exports.validatorSource=")[0].replace("exports.completePlayerGame=", "const completePlayerGame=")
source = source[:idx] + fixture + """
window.seedArchiveAudit=()=>{
 const game=(week,opponent,points,opp,stats)=>({week,opponent,points,opp,stats});
 const line={...blankStats(),snaps:6,passYds:71,rushYds:22,attempts:4,completions:3,td:1,picks:0,epaCount:6,epaSum:1.25,advancedSnaps:6,thirdAttempts:2,thirdConversions:1};
 const qbGame=(g,name,attempts,stats={})=>completePlayerGame({...g,playerLog:{startSnap:0,trackedSnaps:20,lines:[{id:'year-qb',pos:'QB',name,stats:{attempts,...stats}}]}});
 const d=makeCamp('dynasty',4,[],'BUF');
 const first=d.schedule.findIndex(w=>w.some(f=>f.includes(d.team))),opp=d.schedule[first].find(f=>f.includes(d.team)).find(t=>t!==d.team);d.week=first+2;d.results=[game(first+1,opp,30,23,line)];
 d.prior=[
  {year:1,record:'9-8-0',stats:{...line,passYds:111}},
  {year:2,record:'11-6-0',results:[qbGame(game(1,'NE',22,32,line),'Archived <QB>',6,{catches:5,yards:75,td:1}),qbGame(game(2,'MIA',28,24,{}),'Archived <QB>',8)],postResults:[qbGame(game(19,'KC',14,10,{...line,passYds:81}),'Archived <QB>',18,{catches:18,yards:300,td:4})],champion:'KC'},
  {year:3,record:'12-5-0',results:[game(1,'NE',30,9,line)],postResults:[],champion:'BUF'}
 ];
 const c=makeCamp('career',2,[],'CHI');c.prior=[{year:1,record:'1-16-0',results:[game(5,'DET',10,20,line)]}];
 campaigns.dynasty=d;campaigns.career=c;
 persist(CAMPKEY,campaigns);
};
""" + source[idx:]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH", "/usr/bin/chromium"), args=["--disable-gpu", "--no-sandbox"])
    for w,h in [(320,658),(390,844)]:
        context=browser.new_context(viewport={"width":w,"height":h},is_mobile=True,has_touch=True,service_workers="block")
        def route(req):
            path=urlsplit(req.request.url[len(base):]).path or "index.html"
            if not req.request.url.startswith(base): return req.abort()
            try: req.fulfill(status=200,body=source if path=="index.html" else (root / path).read_bytes(),content_type=mimetypes.guess_type(path)[0] or "application/octet-stream")
            except OSError: req.abort()
        context.route("**/*",route)
        p=context.new_page()
        errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
        p.goto(base,wait_until="domcontentloaded")
        p.evaluate("seedArchiveAudit()")
        save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
        before=save()
        d=p.get_by_role("dialog")
        p.locator("#navseason").tap()
        history=d.get_by_role("tab",name="History",exact=True)
        history.tap()
        panel=d.locator("#fp-history")
        assert panel.get_by_text("Finished seasons will appear",exact=False).is_visible()
        assert not panel.get_by_text("Year 3 · Archived",exact=False).count()
        d.get_by_role("button",name="OPEN DYNASTY HUB").tap()
        history.tap()
        compare=panel.get_by_text("Compare seasons · scoring",exact=True)
        compare.tap()
        scoring=panel.get_by_role("table",name="Recorded regular-season scoring by year")
        assert scoring.is_visible()
        rows=scoring.locator("tbody tr")
        assert [r.split()[:2] for r in rows.all_inner_texts()]==[["Year",str(y)] for y in (4,3,2,1)]
        assert rows.nth(0).locator("td").all_text_contents()==["1","30.0","23.0","+7.0"]
        assert rows.nth(1).locator("td").all_text_contents()==["1","30.0","9.0","+21.0"]
        assert rows.nth(2).locator("td").all_text_contents()==["2","25.0","28.0","-3.0"]
        assert rows.nth(3).locator("td").all_text_contents()==["—","—","—","—"]
        assert scoring.evaluate("el=>el.parentElement.clientWidth<=el.closest('#fp-history').clientWidth")
        panel.get_by_text("Compare seasons · offense",exact=True).tap()
        offense=panel.get_by_role("table",name="Recorded regular-season offense by year")
        assert offense.is_visible()
        orows=offense.locator("tbody tr")
        assert orows.nth(0).locator("td").all_text_contents()==["1","71.0","22.0","50.0%","1/1","+0.21","6","1/1"]
        assert orows.nth(1).locator("td").all_text_contents()==["1","71.0","22.0","50.0%","1/1","+0.21","6","1/1"]
        assert orows.nth(2).locator("td").all_text_contents()==["2","37.5","0.0","50.0%","1/2","+0.21","6","1/2"]
        assert orows.nth(3).locator("td").all_text_contents()==["—"]*8
        assert offense.evaluate("el=>el.parentElement.clientWidth<=el.closest('#fp-history').clientWidth && (el.scrollWidth<=el.parentElement.clientWidth || getComputedStyle(el.parentElement).overflowX==='auto')")
        assert save()==before
        panel.get_by_text("Compare seasons · QB performance",exact=True).tap()
        passing=panel.get_by_role("table",name="Recorded regular-season QB performance by year")
        assert passing.is_visible()
        qrows=passing.locator("tbody tr")
        assert qrows.nth(0).locator("td").all_text_contents()==["No complete logs","0/1","—","—","—","—","—"]
        played=qrows.nth(2).locator("td").all_text_contents()
        assert played[:6]==["Archived <QB>2 passing games","2/2","5/14","75","1","0"]
        assert played[6]=="78.0",played
        assert qrows.nth(3).locator("td").all_text_contents()==["No usable finals","—","—","—","—","—","—"]
        assert passing.evaluate("el=>el.parentElement.clientWidth<=el.closest('#fp-history').clientWidth && (el.scrollWidth<=el.parentElement.clientWidth || getComputedStyle(el.parentElement).overflowX==='auto')")
        assert save()==before
        year=panel.locator(":scope > details")
        assert year.count()==4,(year.count(),panel.inner_text(),d.locator("#dashname").inner_text(),errors)
        assert ["Year "+str(k) for k in (4,3,2,1)]==[s[:6] for s in year.locator(":scope > summary").all_text_contents()]
        assert year.first.get_by_text("W 30–23",exact=True).is_visible()
        year.nth(1).locator(":scope > summary").tap()
        assert year.nth(1).get_by_text("League champion:",exact=False).is_visible()
        y2=year.nth(2);y2.locator(":scope > summary").tap()
        assert y2.get_by_text("EPA coverage: 1 of 2 finals.",exact=False).is_visible()
        assert y2.get_by_text("EPA coverage: 1 of 1 finals.",exact=False).is_visible()
        assert y2.get_by_text("300",exact=True).count()>=1
        assert not y2.get_by_text("71",exact=True).is_visible()
        assert y2.get_by_text("W 14–10",exact=True).is_visible()
        y1=year.nth(3);y1.locator(":scope > summary").tap()
        assert y1.get_by_text("Only combined season totals",exact=False).is_visible()
        assert y1.get_by_text("111",exact=True).is_visible()
        assert panel.evaluate("(el)=>el.scrollWidth<=el.clientWidth+2")
        assert p.locator("#dashbody").evaluate("(el)=>el.scrollWidth<=el.clientWidth+2")
        d.locator("#dashclose").tap()
        p.locator("#navcareer").tap()
        history.tap()
        assert panel.get_by_text("L 10–20",exact=True).count()==1
        assert not panel.get_by_text("Year 4",exact=False).count()
        panel.get_by_text("Compare seasons · scoring",exact=True).tap()
        assert panel.get_by_role("row").filter(has_text="Year 1").locator("td").all_text_contents()==["1","10.0","20.0","-10.0"]
        assert save()==before
        assert not errors,errors
        print(json.dumps({"width":w,"height":h,"legacy":True,"epaMissing":True,"recordedFinals":True,"separateSaves":True,"saveUnchanged":True,"noOverflow":True,"qualifiedRecordedQBComparison":True,"recordedOffenseComparison":True}),flush=True)
        context.close()
    browser.close()
