"""Priority 1 acceptance journeys in Chromium, with a stand-in for Supabase and invented accounts only.
Run: pip install playwright && playwright install chromium && python3 tests/browser/priority1.py [folder with an older web/ for the rollback check]"""
import base64, functools, http.server, io, json, os, sys, threading, time, zipfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WEB, OLD, SHOTS = ROOT + '/web', (sys.argv[1] if len(sys.argv) > 1 else ''), os.environ.get('SHOTS', '')
def serve(folder):
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *a, **k): super().__init__(*a, directory=folder, **k)
        def log_message(s, *a): pass
        def end_headers(s): s.send_header('Cache-Control', 'no-store'); super().end_headers()
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=s.serve_forever, daemon=True).start(); return 'http://127.0.0.1:%d/' % s.server_port
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
USER = {'id': '00000000-0000-0000-0000-00000000000a', 'aud': 'authenticated', 'role': 'authenticated', 'email': 'sample@example.com', 'user_metadata': {'full_name': 'Sample Person'}, 'app_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}
SESSION = {'access_token': b64({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b64({'sub': USER['id'], 'exp': int(time.time()) + 36000, 'role': 'authenticated'}) + '.sig', 'token_type': 'bearer', 'expires_in': 36000, 'expires_at': int(time.time()) + 36000, 'refresh_token': 'r', 'user': USER}
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
class Cloud:
    def __init__(s, docs=None): s.db = {k: (v, '2026-12-20T00:00:00+00:00') for k, v in (docs or {}).items()}; s.n = 0; s.ai = []; s.answer = lambda rows: []
    def rows(s): return {a['p'] + ':' + a['h']: a for k, v in s.db.items() if k[0] == 'a' for a in v[0]['rows']}
    def __call__(s, r):
        q = r.request; u, m = q.url, q.method; out = lambda x, c=200: r.fulfill(status=c, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(x))
        if m == 'OPTIONS': return r.fulfill(status=204, headers=CORS)
        if '/auth/v1/settings' in u: return out({'external': {'google': False}})
        if '/auth/v1/otp' in u: return out({})
        if '/auth/v1/verify' in u: return out(SESSION)
        if '/rest/v1/documents' in u:
            key = u.split('path=eq.')[1].split('&')[0].replace('%2F', '/') if 'path=eq.' in u else None
            if m == 'GET': return out([{'body': s.db[key][0]}] if key in s.db else []) if key else out([{'path': k, 'body': v[0], 'updated_at': v[1]} for k, v in s.db.items() if not k.startswith('vault/')])
            if m == 'POST':
                b = json.loads(q.post_data)
                for x in b if isinstance(b, list) else [b]: s.n += 1; s.db[x['path']] = (x['body'], '2026-12-22T00:00:00.%06d+00:00' % s.n)
                return out(None, 201)
            if m == 'DELETE': s.db.pop(key, None); return out(None, 204)
        if '/functions/v1/ai' in u: a = json.loads(q.post_data)['args']; s.ai.append(a); return out({'data': s.answer(a.get('rows', []))})
        out({}, 404)
def bucket(i):
    n = 7
    for c in i: n = (n * 31 + ord(c)) & 0xffffffff
    return n % 32
def workspace(rows, **me):
    d = {'a%d' % i: {'rows': []} for i in range(32)}
    for a in rows: d['a%d' % bucket(a['p'] + ':' + a['h'].lower())]['rows'].append(a)
    d['me'] = {'taste': {'w': {'AI': 1, 'Technology': 1, 'Gossip': -1}, 'custom': []}, 'counts': {}, 'sugs': [], 'demo': False, 'look': {'name': '', 'theme': 'light'}, 'points': [{'id': 'p0', 'at': int(time.time() * 1000), 'why': 'x', 'n': 0, 'parts': 0}], 'skip': [], **me}; return d
R = []
def check(task, what, want, got): R.append((task, what, want, got, want == got)); print(('PASS ' if want == got else 'FAIL ') + task, what, '' if want == got else f'\n   expected {want!r}\n   actual   {got!r}')
igrow = lambda h: {'title': '', 'string_list_data': [{'href': 'https://www.instagram.com/' + h, 'value': h, 'timestamp': 1}]}
def export(parts):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, t in parts.items(): z.writestr('connections/followers_and_following/' + n, json.dumps(t))
    return {'name': 'instagram-export.zip', 'mimeType': 'application/zip', 'buffer': b.getvalue()}
with sync_playwright() as p:
    B = p.chromium.launch(); errs = []
    def page(cloud=None, url=None, w=390, h=844, state=None, dark=False):
        c = B.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, service_workers='block', storage_state=state, has_touch=True, is_mobile=w < 700, color_scheme='dark' if dark else 'light', timezone_id='Africa/Dar_es_Salaam')
        g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'websocket' not in m.text.lower() else None)
        g.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body="window.FEED_CLEANSER={url:'%s',key:'%s'}" % (('https://demo.supabase.co', 'k') if cloud else ('', ''))))
        if cloud: g.route('https://demo.supabase.co/**', cloud)
        g.goto(url or URL); g.wait_for_timeout(700)
        if not cloud: g.click('#gLook')
        elif not state: g.fill('#gEmail', 'sample@example.com'); g.click('#gSend'); g.wait_for_timeout(250); g.fill('#gDigits', '123456'); g.click('#gCheck')
        g.wait_for_timeout(1000); return g
    def nav(g, v): g.click(f'#nav a[href="#{v}"]'); g.wait_for_timeout(300)
    def act(g, a, k=None, root=''): g.click(f'{root} [data-act={a}]' + (f'[data-k="{k}"]' if k else '')); g.wait_for_timeout(250)
    def tx(g, s): return ' '.join(g.inner_text(s).split())
    def shot(g, n, full=False):
        if SHOTS: g.evaluate("document.getElementById('toast').hidden=true"); g.screenshot(path=f'{SHOTS}/{n}.png', full_page=full)
    def saved(g): g.wait_for_timeout(1300)
    URL = serve(WEB)
    # ---- Sample mode
    g = page(); nav(g, 'clean'); check('FC-01', 'Sample, all platforms: heading', '11 off-topic accounts', tx(g, '#cleanHead')); check('FC-01', 'Sample, all platforms: Sort tab', 'Sort (60)', tx(g, '#cleanPick [data-k=decide]'))
    nav(g, 'mix'); act(g, 'plat', 'ig', '#platPick'); shot(g, 'home-instagram'); check('FC-01', 'Home, Instagram: review button', 'Review 5 off-topic', tx(g, '#goClean')); home = tx(g, '#v-mix .night') + tx(g, '#summary') + tx(g, '#steps') + tx(g, '#headline'); check('FC-01', 'Home, Instagram: no 60 or 11 shown', False, any(x in home.replace('%', ' ').split() for x in ('60', '11')))
    g.click('#goClean'); g.wait_for_timeout(300); shot(g, 'clean-instagram'); check('Layout', 'Queue and Keep sit clear of the dock at 390×844', True, g.evaluate("document.querySelector('#card .acts').getBoundingClientRect().bottom<=document.querySelector('#nav .add svg').getBoundingClientRect().top"))
    check('FC-01', 'Clean, Instagram: heading, Sort, Off-topic', ['5 off-topic accounts on Instagram', 'Sort (26)', 'Off-topic (5)'], [tx(g, '#cleanHead'), tx(g, '#cleanPick [data-k=decide]'), tx(g, '#cleanTools [data-k=off]')]); t = tx(g, '#v-clean'); check('FC-01', 'Clean, Instagram: no (60) or (11)', False, '(60)' in t or '(11)' in t)
    cats = [int(x.split('(')[1][:-1]) for x in g.locator('#cleanTools [data-act=filter]').all_inner_texts()]; check('FC-01', 'Category counts add up to All', cats[-1], sum(cats[:-1]))
    ids = [g.get_attribute('#card', 'data-id')] + g.eval_on_selector_all('#rows [data-id].item', 'l=>l.map(x=>x.dataset.id)'); act(g, 'alloff')
    check('FC-01', 'Bulk queue: tab and platform', ['Queue (5)', True], [tx(g, '#cleanPick [data-k=queue]'), all(i.startswith('ig:') for i in ids) and len(ids) == 5]); act(g, 'plat', 'all', '#cleanPlat'); check('FC-01', 'Six others stay unqueued across platforms', ['Off-topic (6)', 'Queue (5)'], [tx(g, '#cleanTools [data-k=off]'), tx(g, '#cleanPick [data-k=queue]')])
    act(g, 'step', 'queue'); q = g.eval_on_selector_all('#cleanList .item', 'l=>l.map(x=>x.dataset.id)'); check('FC-01', 'The five queued IDs', sorted(ids), sorted(q)); act(g, 'plat', 'tt', '#cleanPlat'); check('FC-01', 'TikTok queue is empty', 'Queue (0)', tx(g, '#cleanPick [data-k=queue]'))
    act(g, 'plat', 'ig', '#cleanPlat'); act(g, 'undo'); act(g, 'step', 'decide'); check('FC-01', 'Undo restores the set', ['Sort (26)', 'Off-topic (5)', 'Queue (0)'], [tx(g, '#cleanPick [data-k=decide]'), tx(g, '#cleanTools [data-k=off]'), tx(g, '#cleanPick [data-k=queue]')])
    g.fill('#q', 'gossip'); g.wait_for_timeout(300); n = 1 + g.locator('#rows .item').count(); g.wait_for_timeout(500); check('Layout', 'Selected tabs stay highlighted while searching', True, g.evaluate("[...document.querySelectorAll('#v-clean .track')].every(t=>!!t.querySelector('.bead'))")); check('FC-01', 'Search on Instagram: heading matches rows', f'{n} accounts to review on Instagram', tx(g, '#cleanHead'))
    g = page(); g.click('#why summary'); g.wait_for_timeout(200); w = tx(g, '#whyBody'); check('FC-02', 'Breakdown', True, all(x in w for x in ('Fits 25', 'Kept by you 0', 'Off-topic 11', 'Needs review 5', 'Neutral 15', 'Eligible 56', 'Personal accounts 4', 'All accounts 60', '25 fit + 0 kept = 25 of 56', '45%', 'not what the platform chooses to show you')))
    check('FC-02', 'Projection', 'Could reach 56% Only if all 11 off-topic accounts leave. This is a projection. You’re at 45% now.', tx(g, '#goal')); check('FC-02', 'Headline', '45% of the accounts you follow fit you', tx(g, '#headline'))
    if SHOTS: g.evaluate("document.querySelector('#summary').scrollIntoView({block:'start'})"); g.evaluate('scrollBy(0,-80)'); shot(g, 'score')
    # ---- FC-05 on the sample
    nav(g, 'clean'); nav(g, 'mix'); before = g.inner_text('#plats'); nav(g, 'clean'); pages = len(g.context.pages); first = g.get_attribute('#card', 'data-id'); act(g, 'skip'); check('FC-05', 'Skip moves on without deciding', [True, 'Sort (60)'], [g.get_attribute('#card', 'data-id') != first, tx(g, '#cleanPick [data-k=decide]')])
    hint = tx(g, '#cleanTop > div > p'); check('FC-05', 'Swipe hint matches the buttons', True, 'left to queue unfollow' in hint and 'right to keep' in hint and tx(g, '#card .acts') == 'Queue unfollow Keep')
    g.evaluate('scrollTo(0,0)'); card = g.locator('#card').bounding_box(); second = g.get_attribute('#card', 'data-id'); g.mouse.move(card['x'] + 200, card['y'] + 30); g.mouse.down(); g.mouse.move(card['x'] + 40, card['y'] + 30, steps=6); g.mouse.up(); g.wait_for_timeout(300); check('FC-05', 'Swipe left queues', 'Queue (1)', tx(g, '#cleanPick [data-k=queue]'))
    act(g, 'step', 'queue'); shot(g, 'queue'); act(g, 'opened'); check('FC-05', 'Open next asks, and decides nothing', [True, True], ['Did you unfollow this account' in tx(g, '#next'), '0 of 1 marked' in tx(g, '#cleanTop')]); shot(g, 'queue-confirm')
    pills = lambda: g.evaluate("[...document.querySelectorAll('#v-clean .track')].every(t=>{const b=t.querySelector('.bead'),o=t.querySelector('[aria-pressed=true]');return b&&o&&Math.abs(b.offsetLeft-o.offsetLeft)<3})"); g.wait_for_timeout(500); check('Layout', 'Selected tabs stay highlighted after Open next', True, pills())
    act(g, 'qskip'); check('FC-05', 'Skipping in the queue keeps it queued', 'Queue (1)', tx(g, '#cleanPick [data-k=queue]')); act(g, 'opened'); act(g, 'done', root='#next'); check('FC-05', 'Only “mark as unfollowed” completes it', [True, True], ['Undo changes this app only, not' in tx(g, '#toast'), '1 of 1 marked' in tx(g, '#cleanTop')])
    act(g, 'undo'); check('FC-05', 'Undo returns it to the queue', 'Queue (1)', tx(g, '#cleanPick [data-k=queue]')); nav(g, 'mix'); after = g.inner_text('#plats'); lines = lambda s: [l for l in s.split('\n') if 'not set' in l or 'followers' in l or 'in your list' in l and l.split(':')[0]]; check('FC-05', 'Platform totals unchanged, no tab opened', [lines(before), pages], [lines(after), len(g.context.pages)])
    labels = tx(g, '#v-mix'); check('FC-05', 'Old wording is gone', False, any(x in labels for x in ('misfit', 'Doesn’t fit', 'Check yourself', 'Neither')))
    # ---- A saved version 9 workspace
    row = lambda h, p='ig', **x: {'p': p, 'h': h, 'n': x.pop('n', h), 'f': 1, 'at': 1, **x}
    pub = dict(k='public', g='', r='', y='')
    old = workspace([row('gossip_one', t=['Gossip'], c=3, d='queue', **pub), row('gossip.two', t=['Gossip'], c=3, **pub), row('gossip.hint', t=['Gossip'], c=2, **pub), row('gossip_one', p='x', t=['Gossip'], c=3, **pub), row('mix.one', t=['AI', 'Gossip'], c=3, **pub), row('openai', t=[], c=1, **pub), row('openai_fans', n='OpenAI', t=[], c=1, **pub), row('fionaapple', n='Fiona Apple', t=['Technology'], c=2, **pub), row('friend.one', t=[], c=1, k='person'), row('kept.one', t=['Food'], c=3, d='keep', b=1, **pub), row('done.one', t=['Gossip'], c=3, d='done', **pub)], counts={'ig': [{'at': 1766300000000, 'fol': 386, 'fans': 1240, 'src': 'From your import'}]}, skip=['ig:gossip.two'])
    C = Cloud(json.loads(json.dumps(old))); g = page(C); nav(g, 'clean'); st = g.context.storage_state(); check('FC-07', 'Version 9 workspace opens with its decisions', ['Queue (1)', 'Kept (1)', '1 of 2 marked'], [tx(g, '#cleanPick [data-k=queue]'), tx(g, '#cleanPick [data-k=kept]'), (act(g, 'step', 'queue'), tx(g, '#cleanTop p.mute')[:13])[1]])
    act(g, 'step', 'decide'); sheet = lambda: g.get_attribute('#dlg .proof', 'data-ev')
    def look(h, name):
        act(g, 'filter', 'all'); g.fill('#q', h); g.wait_for_timeout(250); g.locator(f'#card[data-id="ig:{h}"] [data-act=open], .item[data-id="ig:{h}"] .name').first.click(); g.wait_for_timeout(250); o = [tx(g, '#dlg h2'), tx(g, '#dlg .verdict b'), sheet()]; shot(g, 'account-' + name); g.click('#dlg .row [data-act=close]'); g.fill('#q', ''); g.wait_for_timeout(200); return o
    check('FC-03', 'Exact official username', ['openai', 'Fits', 'dir'], look('openai', 'official')); check('FC-03', 'Lookalike gets nothing', ['OpenAI', 'Needs review', 'guess'], look('openai_fans', 'lookalike')); check('FC-03', 'Fiona Apple is a name hint only', ['Fiona Apple', 'Might fit', 'hint'], look('fionaapple', 'hint'))
    act(g, 'filter', 'all'); g.fill('#q', 'mix.one'); g.wait_for_timeout(250); check('FC-03', 'Mixed account shows both reasons', 'Needs review Mixed: AI is on your more list, but Gossip is on your less list.', tx(g, '#card .verdict')); g.fill('#q', ''); g.wait_for_timeout(200)
    act(g, 'filter', 'off'); shot(g, 'bulk-with-hint'); act(g, 'alloff'); saved(g); d = C.rows(); check('FC-03', 'Bulk skips the hint and the mixed account', {'ig:gossip.two': 'queue', 'x:gossip_one': 'queue', 'ig:gossip.hint': '', 'ig:mix.one': ''}, {k: d[k].get('d') or '' for k in ('ig:gossip.two', 'x:gossip_one', 'ig:gossip.hint', 'ig:mix.one')}); act(g, 'undo'); saved(g)
    act(g, 'filter', 'all'); g.fill('#q', 'gossip.hint'); g.wait_for_timeout(250); act(g, 'open', root='#card'); act(g, 'tag', 'AI'); act(g, 'tag', 'Gossip'); saved(g); a = C.rows()['ig:gossip.hint']; check('FC-03', 'Correct topic is saved as yours', [['AI'], 1, 'you'], [a['t'], a.get('m'), sheet()]); shot(g, 'corrected'); act(g, 'uncorrect'); saved(g); a = C.rows()['ig:gossip.hint']; check('FC-03', 'Undo brings back the AI label', [['Gossip'], 2, None], [a['t'], a['c'], a.get('m')]); act(g, 'tag', 'AI'); act(g, 'tag', 'Gossip'); saved(g); g.click('#dlg .row [data-act=close]'); g.fill('#q', '')
    # ---- FC-04
    act(g, 'step', 'queue'); g.click('#cleanList .item[data-id="ig:gossip_one"] .name'); g.wait_for_timeout(250); act(g, 'protect', root='#dlg'); g.click('#dlg .row [data-act=close]'); check('FC-04', 'Protecting takes it off the queue', ['Queue (0)', 'Kept (2)'], [tx(g, '#cleanPick [data-k=queue]'), tx(g, '#cleanPick [data-k=kept]')]); saved(g)
    g = page(C, state=st); nav(g, 'clean'); act(g, 'step', 'kept'); check('FC-04', 'Still protected after a reload', True, 'Protected Remove protection' in tx(g, '#cleanList .item[data-id="ig:gossip_one"]')); shot(g, 'kept')
    nav(g, 'topics'); g.click('.dial[data-t="Gossip"] [data-w="0"]'); g.click('.dial[data-t="Gossip"] [data-w="-1"]'); g.wait_for_timeout(200); nav(g, 'clean'); act(g, 'step', 'decide'); act(g, 'filter', 'off'); ids = [g.get_attribute('#card', 'data-id')] + g.eval_on_selector_all('#rows .item', 'l=>l.map(x=>x.dataset.id)'); check('FC-04', 'After preference edits: not offered, and the X account with the same name is', [False, True], ['ig:gossip_one' in ids, 'x:gossip_one' in ids])
    act(g, 'alloff'); saved(g); d = C.rows(); check('FC-04', 'Bulk leaves it alone', ['', 1, 'queue'], [d['ig:gossip_one'].get('d') or '', d['ig:gossip_one']['pr'], d['x:gossip_one']['d']])
    follows = ['gossip_one', 'gossip.two', 'gossip.hint', 'mix.one', 'openai', 'openai_fans', 'fionaapple', 'friend.one', 'kept.one', 'New.One', 'new.one']; Z = export({'following.json': {'relationships_following': [igrow(h) for h in follows] + [{'title': '', 'string_list_data': []}]}, 'followers_1.json': [igrow('kept.one')], 'followers_2.json': [igrow('fan.one')]})
    nav(g, 'import'); g.click('#impPick [data-k=ig]'); g.set_input_files('#file', Z); g.wait_for_timeout(600); plan = tx(g, '#plan').lower(); shot(g, 'import-preview'); check('FC-07', 'Preview: new, kept, confirmed, repeated, rejected', True, all(x in plan for x in ('new 1', 'topics kept 9', 'unfollows confirmed 1', 'counted once 1', 'could be read 1', 'a row with no username')))
    snap = json.dumps(C.rows(), sort_keys=True); act(g, 'cancelimp'); saved(g); check('FC-07', 'Cancel changes nothing', True, snap == json.dumps(C.rows(), sort_keys=True))
    g.set_input_files('#file', {'name': 'following.json', 'mimeType': 'application/json', 'buffer': b'{"relationships_following": ['}); g.wait_for_timeout(400); m = tx(g, '#preview'); g.set_input_files('#file', {'name': 'broken.zip', 'mimeType': 'application/zip', 'buffer': b'nope'}); g.wait_for_timeout(400); saved(g); check('FC-07', 'Malformed files are refused and change nothing', [True, True, True], ['not readable JSON' in m, 'could not be opened' in tx(g, '#preview'), snap == json.dumps(C.rows(), sort_keys=True)])
    g.set_input_files('#file', Z); g.wait_for_timeout(500); act(g, 'commit'); g.wait_for_timeout(1500); d = C.rows(); one = json.dumps(d, sort_keys=True); check('FC-07', 'Import keeps protection, decisions and corrections', [1, 'keep', ['AI'], 1, 12 + 1], [d['ig:gossip_one']['pr'], d['ig:kept.one']['d'], d['ig:gossip.hint']['t'], d['ig:done.one']['ok'], len(d)])
    nav(g, 'import'); g.set_input_files('#file', Z); g.wait_for_timeout(500); check('FC-07', 'Second import preview: nothing new', True, 'new 0' in tx(g, '#plan').lower()); act(g, 'commit'); g.wait_for_timeout(1500); check('FC-07', 'Second import adds no duplicates and changes no account', True, one == json.dumps(C.rows(), sort_keys=True)); check('FC-04', 'Still protected after two imports', 1, C.rows()['ig:gossip_one']['pr'])
    nav(g, 'clean'); act(g, 'step', 'kept'); act(g, 'protect', root='#cleanList .item[data-id="ig:gossip_one"]'); saved(g); a = C.rows()['ig:gossip_one']; act(g, 'step', 'decide'); act(g, 'filter', 'off'); ids = [g.get_attribute('#card', 'data-id')]; check('FC-04', 'Unprotect: back in review, not queued', [None, '', True], [a.get('pr'), a.get('d') or '', 'ig:gossip_one' in ids + g.eval_on_selector_all('#rows .item', 'l=>l.map(x=>x.dataset.id)')])
    act(g, 'step', 'kept'); act(g, 'ruleback'); saved(g); g2 = page(C, state=st); nav(g2, 'clean'); act(g2, 'step', 'kept'); check('FC-04', 'The follow-back rule is saved', 'true', g2.get_attribute('.rule', 'aria-checked')); act(g2, 'step', 'queue'); check('FC-05', 'The queue survives a reload', ['ig:gossip.two', 'x:gossip_one'], sorted(g2.eval_on_selector_all('#cleanList .item:has([data-act=back]):has(.good)', 'l=>l.map(x=>x.dataset.id)'))); g2.context.close()
    # ---- FC-06, on a fixed clock
    C6 = Cloud(workspace([row('a.one', t=['AI'], c=3, **pub)])); day = lambda d: 1766380000000 + d * 86400000; g = page(C6); st6 = g.context.storage_state(); g.evaluate(f'Date.now=()=>{day(0)}')
    def totals(fans, fol): act(g, 'counts', 'ig'); g.fill('#cFans', fans); g.fill('#cFol', fol); shot(g, 'totals-form'); g.click('#countForm .primary'); g.wait_for_timeout(300)
    totals('1,240', '386'); g.evaluate(f'Date.now=()=>{day(1)}'); totals('', '380'); D = [g.evaluate(f"new Date({day(i)}).toLocaleDateString(undefined,{{day:'numeric',month:'short',year:'numeric'}})") for i in (0, 1)]
    t = tx(g, '#plats [data-k=ig]'); check('FC-06', 'Followers keep day one, following shows day two', True, f'380 following Typed by you, {D[1]}' in t and f'1,240 followers Typed by you, {D[0]}' in t); shot(g, 'totals'); act(g, 'counts', 'ig'); shot(g, 'totals-sheet'); g.click('#dlg [data-act=close]')
    totals('', ''); t2 = tx(g, '#plats [data-k=ig]'); check('FC-06', 'Empty boxes change nothing', t, t2); totals('0', ''); check('FC-06', 'Zero stays zero, unknown stays “not set”', [True, True], ['0 followers' in tx(g, '#plats [data-k=ig]'), 'Followers not set' in tx(g, '#plats [data-k=x]')])
    saved(g); now = json.dumps(C6.db['me'][0]['counts']); nav(g, 'import'); g.set_input_files('#file', {'name': 'following.json', 'mimeType': 'application/json', 'buffer': b'['}); g.wait_for_timeout(300); saved(g); check('FC-06', 'A failed read keeps the last valid date', now, json.dumps(C6.db['me'][0]['counts'])); nav(g, 'clean'); act(g, 'filter', 'all'); act(g, 'drop'); saved(g); check('FC-06', 'Queueing never changes a total', now, json.dumps(C6.db['me'][0]['counts']))
    # ---- Restore, in a separate workspace
    g = page(C, state=st); nav(g, 'import')
    with g.expect_download() as dl: g.click('#exportBtn')
    f = json.load(open(dl.value.path())); fresh = Cloud(); h = page(fresh); nav(h, 'import'); h.set_input_files('#restore', {'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(f).encode()}); h.wait_for_timeout(1800); want = {k: {x: v for x, v in a.items()} for k, a in C.rows().items()}; check('FC-07', 'A backup restores into an empty workspace unchanged', True, want == fresh.rows() and fresh.db['me'][0]['taste'] == C.db['me'][0]['taste'])
    keep = json.dumps(fresh.rows(), sort_keys=True); nav(h, 'import'); h.set_input_files('#restore', {'name': 'x.json', 'mimeType': 'application/json', 'buffer': b'{"app":"other"}'}); h.wait_for_timeout(600); check('FC-07', 'A wrong backup file is refused', [True, True], ['not a Feed Cleanser backup' in tx(h, '#toast'), keep == json.dumps(fresh.rows(), sort_keys=True)])
    # ---- AI reading never overwrites a person's correction, official label or decision
    CA = Cloud(workspace([row('mine.one', t=['Books'], c=3, m=1, **pub), row('friend.two', k='person', km=1, c=1, t=[]), row('unread.one', t=[], c=0), row('openai', c=0, t=[])])); CA.answer = lambda rows: [{'i': i, 'k': 'public', 't': ['Gossip'], 'c': 2, 'g': 'o', 'r': 'TZ', 'n': '', 'y': 'Posts'} for i, _ in enumerate(rows)]
    g = page(CA); check('FC-03', 'Before reading: what leaves the device is stated', True, 'usernames and display names go to the AI service, Groq' in tx(g, '#note')); act(g, 'read'); g.wait_for_timeout(900); saved(g); d = CA.rows(); check('FC-03', 'AI read one unread account and left the others alone', [['unread.one'], ['Books'], 'person', ['Gossip']], [[r['h'] for a in CA.ai for r in a['rows']], d['ig:mine.one']['t'], d['ig:friend.two']['k'], d['ig:unread.one']['t']])
    # ---- Rollback: version 9 code on data saved by this version
    if OLD:
        g = page(C, url=serve(OLD), state=None); nav(g, 'clean'); n9 = tx(g, '#cleanPick'); check('Rollback', 'Version 9 opens the new data, with the queue intact', True, 'To unfollow (2)' in n9 and 'Kept (1)' in n9); g.click('.item .name') if g.locator('.item .name').count() else None; g.wait_for_timeout(200); g.keyboard.press('Escape'); nav(g, 'topics'); g.click('.dial[data-t="Books"] [data-w="1"]'); saved(g); check('Rollback', 'Version 9 keeps the new protection rule when it saves', True, C.db['me'][0]['taste'].get('rules', {}).get('back'))
    # ---- Layout
    for w, hh in ((360, 740), (375, 812), (390, 844), (1280, 860)):
        for dark in (0, 1):
            g = page(w=w, h=hh, dark=bool(dark)); o = 0
            for v in ('mix', 'clean', 'import', 'follow', 'topics'):
                nav(g, v); o = max(o, g.evaluate('document.documentElement.scrollWidth-innerWidth'))
                if v == 'clean':
                    for s in ('queue', 'kept'): act(g, 'step', s); o = max(o, g.evaluate('document.documentElement.scrollWidth-innerWidth'))
                    act(g, 'step', 'decide'); w == 390 and dark and shot(g, 'clean-dark'); w > 1000 and not dark and shot(g, 'clean-desktop')
                if v == 'mix' and w == 390 and dark: shot(g, 'home-dark')
            check('Layout', f'No sideways scrolling at {w}×{hh}, {"dark" if dark else "light"}', 0, o); g.context.close()
    check('All', 'No page errors', [], errs); B.close()
bad = [r for r in R if not r[4]]; print(f'\n{len(R) - len(bad)} passed, {len(bad)} failed'); os.environ.get('REPORT') and json.dump(R, open(os.environ['REPORT'], 'w'), ensure_ascii=False, indent=1); sys.exit(bool(bad))
