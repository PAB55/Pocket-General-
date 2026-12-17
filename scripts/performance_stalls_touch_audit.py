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
        p.locator('#vperfreset').tap();report.tap()
        assert 'No qualifying gaps' in p.locator('#vperfoutput').inner_text() and not errors,errors
        print(json.dumps({'viewport':[w,h],'reportsGapAndDraw':True,'resetClearsGap':True}))
        ctx.close()
    browser.close()
