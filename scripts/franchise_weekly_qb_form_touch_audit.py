"""Read the QB form card through the Franchise Recaps tab at two phone widths."""
import json, mimetypes, os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
base = "https://pab55.github.io/Pocket-General-/"
source = (root / "index.html").read_text()
i = source.rindex("})();")
fixture = (root / "scripts/franchise_reconciled_fixture.cjs").read_text().split("exports.validatorSource=")[0].replace("exports.completePlayerGame=", "const completePlayerGame=")
source = source[:i] + fixture + """
window.seedFormAudit=()=>{
 const game=(week,opponent,line,partial=false)=>({week,opponent,points:21,opp:14,playerLog:{
   startSnap:partial?2:0,trackedSnaps:28,lines:[{id:'other-qb',name:'Reserve <QB>',pos:'QB',stats:line}]
 }});
 const d=makeCamp('dynasty',3,[],'BUF');d.week=6;
 const low={attempts:14,catches:8,yards:78,picks:2},high={attempts:14,catches:11,yards:120,td:1};
 d.results=[game(1,'NE',high),game(2,'NYJ',low,true),game(3,'MIA',low),game(4,'NYJ',high)];
 const rushing=(g,count,yards,stats)=>{
  g.stats={rushAtt:count,rushYds:yards};
  g.playerLog.lines.push({id:'test-runner',name:'Runner <RB>',pos:'RB',stats});
 };
 rushing(d.results[0],8,48,{rushAttempts:8,rushYards:48});
 rushing(d.results[1],8,25,{rushAttempts:8,rushYards:25});
 rushing(d.results[2],8,0,{rushAttempts:8});
 rushing(d.results[3],10,40,{rushAttempts:10,rushYards:40});
 d.results=d.results.map(g=>completePlayerGame(g));
 campaigns.dynasty=d;campaigns.career=makeCamp('career',5,[],'CHI');persist(CAMPKEY,campaigns);
};
""" + source[i:]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ["CHROMIUM_PATH"], args=["--disable-gpu"])
    for w,h in [(320,658),(390,844)]:
        c = b.new_context(viewport={"width":w,"height":h},is_mobile=True,has_touch=True,service_workers="block")
        def route(r):
            if not r.request.url.startswith(base): return r.abort()
            f=urlsplit(r.request.url[len(base):]).path or "index.html"
            try:r.fulfill(status=200,body=source if f=="index.html" else (root/f).read_bytes(),
                          content_type=mimetypes.guess_type(f)[0] or "application/octet-stream")
            except OSError:r.abort()
        c.route("**/*",route)
        p=c.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
        p.goto(base,wait_until="domcontentloaded");p.evaluate("seedFormAudit()")
        save=lambda:p.evaluate("localStorage.getItem('pg-campaign-v1')")
        before=save()
        d=p.get_by_role("dialog")
        p.locator("#navseason").tap();d.get_by_role("button",name="OPEN DYNASTY HUB").tap()
        d.get_by_role("tab",name="Recaps").tap()
        panel=d.locator("#fp-recaps")
        story=panel.get_by_role("region",name="QB week-to-week form")
        assert story.count()==1 and story.is_visible()
        assert story.get_by_role("heading",name="Reserve <QB>’s passer rating rose 92.9 points").is_visible()
        assert story.get_by_text("Week 3 vs MIA: 8/14, 78 yd, 0 TD, 2 INT, 33.3 rating.",exact=False).is_visible()
        assert story.get_by_text("Week 4 vs NYJ: 11/14, 120 yd, 1 TD, 0 INT, 126.2 rating.",exact=False).is_visible()
        assert not story.get_by_text("starter",exact=False).count()
        rushing=panel.get_by_role("region",name="Run game week-to-week form")
        assert rushing.count()==1 and rushing.is_visible()
        assert rushing.get_by_role("heading",name="Yards per carry rose 4.0").is_visible()
        assert rushing.get_by_text("Week 3 vs MIA: 8 carries, 0 yd, 0.0 yd/carry. Most carries: Runner <RB> (8 carries, 0 yd).",exact=False).is_visible()
        assert rushing.get_by_text("Week 4 vs NYJ: 10 carries, 40 yd, 4.0 yd/carry. Most carries: Runner <RB> (10 carries, 40 yd).",exact=False).is_visible()
        panel.locator(":scope > details > summary").filter(has_text="Week 2").tap()
        assert panel.get_by_text("Partial log.",exact=False).is_visible()
        assert panel.evaluate("(e)=>e.scrollWidth<=e.clientWidth+2")
        assert before==save() and not errors,errors
        print(json.dumps({"width":w,"recordedForm":True,"recordedRushingForm":True,"partialDoesNotBridge":True,"saveUnchanged":True,"noOverflow":True}),flush=True)
        c.close()
    b.close()
