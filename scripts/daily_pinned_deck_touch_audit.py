"""Check the default-year Daily Five deck in isolated touch Chromium."""
import json
import mimetypes
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[1]
BASE = 'https://pab55.github.io/Pocket-General-/'
HOOK = """
window.qaDeckRow=()=>({key:scenarioKey(),id:scenarioInfo.id,seed:seedPlay,setup:s,board:gameBoard,
 source:scenarioInfo.source,archive:activeScripts().length,orig:scenarioInfo.original?.text??null});
window.qaWarm=async()=>{await loadHostedSeason(false);await loadCalibration();return activeScripts().length;};
window.qaSet=(modeValue,elite=false)=>{
 $('vmode').value=modeValue;$('velite').value=elite?'elite':'standard';reset();
};
window.qaAdvance=(snap)=>{n=snap;prep();return qaDeckRow();};
"""
INDEX = (REPO / 'index.html').read_text()
SPLIT = INDEX.rindex('})();')
HTML = INDEX[:SPLIT] + HOOK + INDEX[SPLIT:]
WIDTH = int(sys.argv[1])
DAY = datetime(2026, 12, 19, 19, tzinfo=timezone.utc)

def comparable(rows):
    return [{k: v for k, v in row.items() if k != 'archive'} for row in rows]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'), args=['--disable-gpu'])
    blocks = []
    for kind in ('cold', 'warm', 'late'):
        state = {'allow': kind == 'warm'}
        context = browser.new_context(viewport={'width': WIDTH, 'height': 844 if WIDTH == 390 else 658},
                                      is_mobile=True, has_touch=True, device_scale_factor=2, service_workers='block')
        if kind == 'warm':
            # Use previously played historical IDs from the cold set.
            context.add_init_script("localStorage.setItem('pg-used-scripts-v1',"+json.dumps(
                json.dumps([row['id'] for row in blocks[0][0]]))+");")
        def route(req):
            if not req.request.url.startswith(BASE):
                return req.abort()
            path = urlsplit(req.request.url[len(BASE):]).path or 'index.html'
            if path.startswith('data/scenarios/') and not state['allow']:
                return req.abort()
            try:
                req.fulfill(status=200, body=HTML if path=='index.html' else (REPO/path).read_bytes(),
                            content_type=mimetypes.guess_type(path)[0] or 'application/octet-stream')
            except OSError:
                req.abort()
        context.route('**/*', route)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.clock.set_fixed_time(DAY)
        page.goto(BASE, wait_until='domcontentloaded')
        if kind == 'warm':
            assert page.evaluate('qaWarm()') > 10_000
        page.locator('#navdaily').tap()
        first = page.evaluate('qaDeckRow()')
        if kind == 'late':
            state['allow'] = True
            assert page.evaluate('qaWarm()') > 10_000
        standard = [first] + [page.evaluate('qaAdvance', i) for i in range(1,5)]
        page.reload(wait_until='domcontentloaded')
        page.locator('#navdaily').tap()
        assert comparable([page.evaluate('qaDeckRow()')]) == comparable(standard[:1])
        page.evaluate("qaSet('daily',true)")
        elite = [page.evaluate('qaDeckRow()')] + [page.evaluate('qaAdvance', i) for i in range(1,5)]
        assert len({x['id'] for x in standard})==5 and all(x['orig'] for x in standard)
        assert len({x['id'] for x in elite})==5 and elite[-1]['source']=='ELITE · MODELED FOURTH DOWN'
        assert elite[-1]['setup'][1:4]==['4th',7,75]
        assert set(x['id'] for x in elite) != set(x['id'] for x in standard)
        if kind=='warm':
            page.clock.set_fixed_time(datetime(2026,12,20,0,10,tzinfo=timezone.utc))
            assert comparable([page.evaluate('qaAdvance',1)])==comparable(elite[1:2])
            page.evaluate("qaSet('daily',true)")
            assert page.evaluate('qaDeckRow()')['key']!=elite[0]['key']
        assert not errors, errors
        print(kind, WIDTH, [row['id'] for row in standard],[row['id'] for row in elite],flush=True)
        blocks.append([standard,elite])
        context.close()
    assert all([comparable(a),comparable(b)] == [comparable(blocks[0][0]),comparable(blocks[0][1])] for a,b in blocks)
    browser.close()
