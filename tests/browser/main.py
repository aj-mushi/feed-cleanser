"""The main address opens the new design, /new/ still works for people who added it, and the earlier app has its own address.
Run: python3 tests/browser/main.py"""
from kit import *
with sync_playwright() as p:
    B = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(); errs = []; URL = serve(WEB); C = Cloud(workspace([row('ai_one', t=['AI'], c=3, **pub), row('gos', t=['Gossip'], c=3, **pub)])); C.db['me'][0]['taste'].update(w={'AI': 1, 'Gossip': -1}, hi=1)
    c = B.new_context(viewport={'width': 402, 'height': 874}, has_touch=True, is_mobile=True, service_workers='allow'); g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); lost = []; g.on('response', lambda r: r.status == 404 and lost.append(r.url)); c.route('https://demo.supabase.co/**', C)
    tx = lambda s: ' '.join(g.inner_text(s).split())
    g.goto(URL); g.wait_for_timeout(700); g.fill('#gEmail', 'sample@example.com'); g.click('#gSend'); g.wait_for_timeout(300); g.fill('#gDigits', '123456'); g.click('#gCheck'); g.wait_for_timeout(2000); check('Main', 'Opens the new design with the saved list', ['50%', 1], [tx('#hTop h1'), g.locator('#tabs .dock').count()]); check('Main', 'Icons, font and picks load', [], lost)
    q = B.new_page(viewport={'width': 390, 'height': 700}, device_scale_factor=3); q.set_content("<body style='margin:0;font:15px Arial;background:#fff'><h3 style='text-align:center'>Following</h3>" + ''.join(f"<div style='padding:12px 16px'><b>{n}</b><div style='color:#777'>Some Name</div></div>" for n in ('maple.garden', 'river_stories', 'quietcoder'))); s = q.screenshot(); g.evaluate("ui.imp='th';tab('import')"); g.wait_for_timeout(600); g.set_input_files('#fShots', {'name': 's.png', 'mimeType': 'image/png', 'buffer': s}); g.wait_for_selector('#names', timeout=60000); check('Main', 'Screenshots are read', ['maple.garden', 'river_stories', 'quietcoder'], g.input_value('#names').split()); g.evaluate('shut()'); g.wait_for_timeout(400)
    g.evaluate('profile()'); g.wait_for_timeout(500); g.click('a[href="classic.html"]'); g.wait_for_timeout(2500); check('Earlier', 'Still opens, signed in, with the same list', True, 'Hello, Sample' in tx('body') or 'Good ' in tx('body') and g.locator('#mini').count() == 1)
    g.goto(URL + 'new/'); g.wait_for_timeout(2200); check('New', 'The old address of the new design still works, signed in', '50%', tx('#hTop h1')); g.goto(URL + 'privacy.html'); g.click('nav a'); g.wait_for_timeout(2000); check('Privacy', 'Leads back to the app', '50%', tx('#hTop h1'))
    # Playwright's WebKit cannot open a page with the connection switched off, so this part is NOT covered for iPhone. Try it by hand.
    if os.environ.get('ENGINE') == 'webkit': print('SKIPPED Offline: not possible in this engine'); check('All', 'No errors on the page', [], errs[:4]); finish()
    g.evaluate("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready)"); g.wait_for_timeout(2500); C.down = True; c.set_offline(True)
    for at in ('', 'new/'): g.goto(URL + at); g.wait_for_timeout(2000); check('Offline', f'/{at} opens with the list', '50%', tx('#hTop h1'))
    check('All', 'No errors on the page', [], errs[:4]); finish()
