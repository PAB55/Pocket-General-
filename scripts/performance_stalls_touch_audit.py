"""Check the real Diagnostics controls at two touch viewport sizes."""
import json,mimetypes,os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

src=Path(__file__).resolve().parents[1]
url='https://pab55.github.io/Pocket-General-/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],args=['--disable-gpu'])
    for w,h in [(320,658),(390,844)]:
        ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=True,has_touch=True,service_workers='block')
        def route(req):
            if not req.request.url.startswith(url): return req.abort()
            f=urlsplit(req.request.url[len(url):]).path or 'index.html'
            try:
                req.fulfill(status=200,body=(src/f).read_bytes(),content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
            except OSError: req.abort()
        ctx.route('**/*',route)
        p=ctx.new_page(); errors=[];p.on('pageerror',lambda err:errors.append(str(err)))
        p.goto(url,wait_until='domcontentloaded')
        p.locator('#vgamesettings summary').first.tap()
        report=p.locator('#vperfreport')
        p.locator('details').filter(has=report).last.locator('summary').first.tap()
        report.tap()
        assert 'No qualifying gaps' in p.locator('#vperfoutput').inner_text()
        p.evaluate("""()=>{PGPerf.reset();PGPerf.frame(10,'live','gpu-engine2-preview',.42);
          PGPerf.draw(4,'live','gpu-engine2-preview');PGPerf.frame(83,'live','gpu-engine2-preview',.47);}""")
        report.tap()
        text=p.locator('#vperfoutput').inner_text()
        assert '73.0 ms · live at 0.42 s · gpu-engine2-preview · 4.0 ms JS draw (1)' in text
        p.evaluate("""()=>{PGPerf.reset();
          PGPerf.frame(10,'live','gpu-field',.42,780,702);PGPerf.frame(70,'live','gpu-field',.47,780,702);
          PGPerf.frame(100,'live','gpu-field',.5,683,614);PGPerf.frame(133,'live','gpu-field',.54,683,614);}""")
        report.tap()
        text=p.locator('#vperfoutput').inner_text()
        assert 'FRAME INTERVALS BY RENDER SIZE' in text
        assert 'gpu-field 780×702: n=1 · p50 60.0ms · p95 60.0ms · max 60.0ms · >50 ms 1/1' in text
        assert 'gpu-field 683×614: n=1 · p50 33.0ms · p95 33.0ms · max 33.0ms · >50 ms 0/1' in text
        p.locator('#vperfreset').tap();report.tap()
        assert 'No qualifying gaps' in p.locator('#vperfoutput').inner_text() and 'FRAME INTERVALS BY RENDER SIZE' not in p.locator('#vperfoutput').inner_text() and not errors,errors
        print(json.dumps({'viewport':[w,h],'reportsGapAndDraw':True,'resetClearsGap':True,'reportsBeforeAndAfterSeparately':True}))
        ctx.close()
    browser.close()
