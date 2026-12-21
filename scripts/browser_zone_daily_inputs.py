"""Collect actual browser-selected Daily Five presnap sets from verified released assets."""
import json
import mimetypes
import os
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

root = Path(os.environ.get('AUDIT_ASSET_ROOT', Path(__file__).resolve().parents[1]))
url = 'https://pab55.github.io/Pocket-General-/'
source = (root / 'index.html').read_text()
at = source.rindex('})();')
html = source[:at] + '''
window.rolloutAudit = () => ({mode, phase, ready: !preShift && !!sim.length, input: simulationInput()});
window.rolloutAuditNext = () => next();
''' + source[at:]

def route(q):
    if not q.request.url.startswith(url):
        return q.abort()
    name = urlsplit(q.request.url[len(url):]).path or 'index.html'
    local = root / name
    if not local.is_file():
        return q.abort()
    q.fulfill(body=html if name == 'index.html' else local.read_bytes(),
              content_type=mimetypes.guess_type(local)[0] or 'application/octet-stream')

def fixture_time(value):
    if '-' not in value:
        return int(value), datetime(2026, 12, int(value), 18, tzinfo=timezone.utc)
    dt = datetime.fromisoformat(value).replace(hour=18, tzinfo=timezone.utc)
    return value, dt

days = [fixture_time(day) for day in os.environ.get("AUDIT_DAYS", "14,15,16,17,18,19,20").split(",")]
samples = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ['CHROMIUM_PATH'], args=['--disable-gpu'])
    for day, instant in days:
        c = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True, service_workers='block')
        c.route('**/*', route)
        p = c.new_page()
        errors = []
        p.on('pageerror', lambda error: errors.append(str(error)))
        p.clock.set_fixed_time(instant)
        p.goto(url, wait_until='domcontentloaded')
        if os.environ.get("AUDIT_SETTLE_ASSETS") == "1":
            p.wait_for_load_state("networkidle")
        p.locator('#navdaily').tap()
        p.wait_for_timeout(600)
        for snap in range(1, 6):
            p.wait_for_function("rolloutAudit().mode==='daily' && rolloutAudit().phase==='pre' && rolloutAudit().ready")
            samples.append({'day': day, 'snap': snap, **p.evaluate('rolloutAudit().input')})
            if snap < 5:
                p.evaluate('rolloutAuditNext()')
        assert not errors, errors
        c.close()
    b.close()
print(json.dumps(samples))
