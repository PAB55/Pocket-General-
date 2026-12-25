"""Play all eleven mixed-shell looks by real touch; exact Daily Five controls."""
import json
import math
import mimetypes
import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

src = Path(__file__).resolve().parents[1]
base = 'https://pab55.github.io/Pocket-General-/'
raw = (src / 'index.html').read_text()
hook = """
let auditPlan=null;
const auditDraw=draw;
draw=function(){try{return auditDraw();}finally{
 if(auditPlan&&phase==='live'&&t>=auditPlan.at&&!physicsPending){
  const plan=auditPlan;auditPlan=null;
  queueMicrotask(()=>{if(phase==='live'){t=plan.at;playbackStamp=performance.now()+1000;choose(plan.slot);}});
 }
}};
window.auditPlan=(at,slot)=>{auditPlan={at,slot};};
window.auditStatus=()=>({phase,ready:!preShift,mode,n,limit,active:cover3FlightPreviewActive(),
 request:simulationInput().cover3FlightPreview, workerMode:simulationInput().practiceCoverThree,
 seed:seedPlay, coverage:s?.[5],concept:s?.[0],variant:scenarioInfo?.variant,source:scenarioInfo?.source,
 set:scenarioInfo?.practicePair,rep:scenarioInfo?.practiceRep,id:scenarioInfo?.id,stats:sessionStats.snaps,
 saves:[STATKEY,USED_KEY,'pg-private-history',CAMPKEY,'pg-mode-v1'].map(k=>localStorage.getItem(k)),
 record:record&&{i:record.i,type:record.type,release:record.release,result:record.result,gain:record.gain,end:record.end,
  epa:record.epa?.value??null}, bodyWidth:document.documentElement.scrollWidth,viewport:innerWidth});
"""
mark = raw.rindex('})();')
shells = sorted(['Cover 0 blitz','Cover 1','Cover 2','Cover 3','Cover 4','Cover 2 Man','Cover 6','Cover 9','Tampa 2','Cover 1 Robber','Cover 3 Sim Pressure'])


def btn(p, label):
    return p.locator('#vactions').get_by_role('button', name=label, exact=True)


def run(b, width, stock_html=None, drills=False):
    h = 844 if width == 390 else 658
    c = b.new_context(viewport={'width': width, 'height': h}, device_scale_factor=2, is_mobile=True,
                      has_touch=True, service_workers='block')
    doc = stock_html or raw
    end = doc.rindex('})();')
    html = doc[:end] + hook + doc[end:]
    errors, worker = [], []

    def serve(r):
        if not r.request.url.startswith(base):
            return r.abort()
        f = urlsplit(r.request.url[len(base):]).path or 'index.html'
        if f == 'engine/simulation-worker.js':
            worker.append(r.request.url)
        try:
            r.fulfill(status=200, body=html if f == 'index.html' else (src / f).read_bytes(),
                      content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
        except OSError:
            r.abort()

    c.route('**/*', serve)
    p = c.new_page()
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.clock.set_fixed_time(datetime(2026, 12, 20, 18, tzinfo=timezone.utc))
    p.goto(base+'?cover3flight=1', wait_until='networkidle')
    p.wait_for_function("auditStatus().phase==='pre'&&auditStatus().ready", timeout=15000)
    status = lambda: p.evaluate('auditStatus()')
    # In both arms, select Daily Five after the hosted assets have loaded.
    # The boot placeholder and a later explicit Daily Five start need not
    # choose the same scenario before the historical library settles.
    p.locator('#navdaily').tap()
    p.wait_for_function("auditStatus().mode==='daily'&&auditStatus().ready")
    expected_daily = [status()[key] for key in ('seed','coverage','concept')]
    if drills:
        before = status()
        p.locator('#vgamesettings summary').first.tap()
        opts = p.locator('#vmode')
        assert opts.locator('option[value=mixedpractice]').inner_text() == 'Mixed Coverage · 11 Looks'
        opts.select_option('mixedpractice')
        p.locator('#vgamesettings summary').first.tap()
        p.wait_for_function("auditStatus().mode==='mixedpractice'&&auditStatus().ready")
        played = []
        for i in range(11):
            x = status()
            assert x['coverage'] in shells and x['rep'] == i//11+1, x
            assert p.locator('#vscouting').is_hidden()
            assert not x['active'] and not x['request'] and not x['workerMode'], x
            assert x['saves'] == before['saves']
            assert p.locator('#vscenario').inner_text() == f'MIXED COVERAGE · SNAP {i+1} · READ THE SHELL'
            assert x['coverage'].lower() not in p.locator('#vmsg').inner_text().lower()
            assert x['source'] == 'MODELED MIXED COVERAGE PRACTICE'
            btn(p, 'SNAP BALL').tap()
            p.wait_for_function("auditStatus().phase==='live'&&Number(document.querySelector('#vclock').textContent)>=.55",timeout=17000)
            p.locator('#vtargets button[data-receiver="1"]').tap()
            touch=p.locator('#vactions [data-pass-style=touch]')
            touch.wait_for(timeout=17000)
            assert p.locator('#vscenario').inner_text() == f'MIXED COVERAGE · SNAP {i+1} · READ THE SHELL'
            touch.tap()
            btn(p, 'TEACH TAPE').wait_for(timeout=20000)
            post = status()
            audit = post['record']
            assert p.locator('#vscenario').inner_text() == f'MIXED COVERAGE · SNAP {i+1} · {x["coverage"].upper()}'
            assert audit['i'] == 1 and audit['type'] == 'touch' and audit['release']>=.5 and math.isfinite(audit['epa']), post
            assert post['stats'] == i+1, post
            assert post['saves'] == before['saves'], (before, post)
            btn(p, 'TEACH TAPE').tap()
            for _ in range(3):
                p.locator('#vtapenext').tap()
            p.locator('#vtapeadvanced').tap()
            film = p.locator('#vfilmnotes')
            assert ('MIXED READ REVEAL · '+x['coverage'].upper()) in film.inner_text()
            assert 'Modeled call, not a real replay.' in film.inner_text()
            assert 'Generated scenario' in film.inner_text()
            cards = p.get_by_role('region', name='Every throw at your release').locator('button[data-pass-type]')
            assert cards.count() == 15
            cards.first.tap()
            assert status()['record'] == audit
            assert status()['bodyWidth'] <= width + 1
            btn(p, 'BACK TO GRADE').tap()
            btn(p, 'NEXT SNAP').tap()
            p.wait_for_function("auditStatus().phase==='pre'&&auditStatus().ready")
            played.append([x['coverage'], x['concept'], x['rep'], audit['result']])
        assert sorted(s[0] for s in played)==shells,played
        assert all(played[i][0] != played[i-1][0] for i in range(1,11)),played
        assert sorted(s[0] for s in played[:4] if s[1]=='FLOOD') == ['Cover 1','Cover 3'],played
        assert len(set(s[1] for s in played[4:]))>=3,played
        p.locator('#navdaily').tap()
        p.wait_for_function("auditStatus().mode==='daily'&&auditStatus().ready")
        print(json.dumps({'width': width, 'drillSnaps': played, 'elevenShellsRotate': True, 'unchangedPersistentStats': True}), flush=True)
    daily = status()
    assert [daily[key] for key in ('seed','coverage','concept')] == expected_daily, (daily, expected_daily)
    assert daily['mode'] == 'daily' and not daily['active'] and not daily['request'] and not daily['workerMode']
    p.evaluate('auditPlan(.95,1)')
    btn(p, 'SNAP BALL').tap()
    p.locator('#vactions [data-pass-style=touch]').tap(timeout=17000)
    btn(p, 'TEACH TAPE').wait_for(timeout=20000)
    outcome = [daily['seed'], daily['coverage'], daily['concept'], status()['record']]
    assert worker and not errors, (worker, errors)
    c.close()
    return outcome


with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'],
                          args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    stock = Path(os.environ['PG_BASELINE_HTML']).read_text()
    for width in [390, 320]:
        a = run(b, width, stock_html=stock)
        z = run(b, width, drills=True)
        assert a == z, (a, z)
        print(json.dumps({'width':width,'dailyControlExact':True}),flush=True)
    b.close()
