"""Journeys through the new design (web/new) in Chromium at phone size, with a stand-in for Supabase and invented accounts only.
Run: npm install --no-save axe-core && python3 tests/browser/preview.py"""
import copy
from kit import *
AXE = open((os.environ.get('AXE') or ROOT + '/node_modules/axe-core/axe.min.js')).read()
OFF = lambda n, s='gossip': [row(f'{s}_{i}', t=['Gossip'], c=3, **pub) for i in range(n)]
with sync_playwright() as p:
    B = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(); errs = []; URL = serve(WEB)
    def page(cloud=None, w=402, h=874, dark=False, at='new/', state=None, calm=False):
        c = B.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, service_workers='block', storage_state=state, has_touch=True, is_mobile=True, color_scheme='dark' if dark else 'light', reduced_motion='reduce' if calm else 'no-preference', timezone_id='Africa/Dar_es_Salaam'); g = c.new_page()
        g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' and not any(x in m.text.lower() for x in ('websocket', 'internet_disconnected', 'err_failed')) else None)
        g.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body="window.FEED_CLEANSER={url:'%s',key:'%s'}" % (('https://demo.supabase.co', 'k') if cloud else ('', ''))))
        g.route('**/picks.json', lambda r: r.fulfill(content_type='application/json', body='[]'))
        if cloud: g.route('https://demo.supabase.co/**', cloud)
        g.goto(URL + at); g.wait_for_timeout(700)
        if not cloud: g.click('#gLook')
        elif not state: g.fill('#gEmail', 'sample@example.com'); g.click('#gSend'); g.wait_for_timeout(250); g.fill('#gDigits', '123456'); g.click('#gCheck')
        g.wait_for_timeout(1500); return g
    tab = lambda g, k: (g.click(f'#tabs [data-k={k}]'), g.wait_for_timeout(700))
    act = lambda g, a, k=None: (g.locator(f'[data-a={a}]' + (f'[data-k="{k}"]' if k else '')).locator('visible=true').first.click(), g.wait_for_timeout(650))
    tx = lambda g, s: ' '.join(g.inner_text(s).split())
    saved = lambda C, i: {k: C.rows().get(i, {}).get(k) for k in ('d', 'pr')}
    def swipe(g, dx, dy):
        b = g.locator('.card.top').bounding_box(); x, y = b['x'] + b['width'] / 2, b['y'] + b['height'] / 2; g.mouse.move(x, y); g.mouse.down(); g.mouse.move(x + dx / 2, y + dy / 2, steps=4); g.mouse.move(x + dx, y + dy, steps=4); g.mouse.up(); g.wait_for_timeout(700)

    # ---- Cleaning is saved to the same place, in the same form
    docs = workspace(OFF(6) + [row('ai_one', t=['AI'], c=3, **pub), row('ai_two', t=['AI', 'Technology'], c=3, **pub), row('friend', k='person', c=3), row('new_one', c=0), row('new_two', c=0)]); C = Cloud(copy.deepcopy(docs)); g = page(C)
    check('Home', 'Score matches the shared scoring code', '25%', tx(g, '#hTop h1'))
    act(g, 'tab', 'clean'); act(g, 'start'); ids = []
    for dx, dy, d in ((-260, 0, {'d': 'queue', 'pr': None}), (260, 0, {'d': 'keep', 'pr': None}), (0, -260, {'d': None, 'pr': 1}), (0, 260, {'d': None, 'pr': None})):
        i = g.get_attribute('.card.top', 'data-id'); swipe(g, dx, dy); ids.append((i, d))
    g.wait_for_timeout(1500); check('Clean', 'Swipes left, right, up and down are saved', [d for _, d in ids], [saved(C, i) for i, _ in ids])
    x = g.locator('.card.top').get_attribute('data-id'); swipe(g, -30, 0); check('Clean', 'A small drag springs back', x, g.get_attribute('.card.top', 'data-id'))
    g.click('#sUndo'); g.wait_for_timeout(300); g.click('#sUndo'); g.wait_for_timeout(1500); check('Clean', 'Undo steps back twice', [ids[2][0], {'d': None, 'pr': None}], [g.get_attribute('.card.top', 'data-id'), saved(C, ids[2][0])])
    for _ in range(4): g.locator('[data-m=queue]').click(); g.wait_for_timeout(500)
    check('Clean', 'The session ends with its totals', True, 'Done' in tx(g, '.fin') and '5' in tx(g, '.sums')); act(g, 'toqueue'); check('Clean', 'Queue holds them', '5', tx(g, '#clean h1'))
    # Going to the platform and coming back
    g.evaluate("window.open=(...a)=>{window.opened=a}"); act(g, 'visit', 'unfollow'); check('Return', 'Opens the real profile address', True, g.evaluate('opened[0]').startswith('https://www.instagram.com/gossip_')); check('Return', 'Nothing is marked before the person answers', 5, sum(a.get('d') == 'queue' for a in C.rows().values()))
    g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(900); check('Return', 'Asks on return', 'Unfollowed?', tx(g, '#dlgT')); act(g, 'didunfollow'); g.wait_for_timeout(1300); check('Return', 'Yes marks one as unfollowed', [4, 1], [sum(a.get('d') == k for a in C.rows().values()) for k in ('queue', 'done')])
    tab(g, 'home'); mine = tx(g, '#hTop h1'); st = g.context.storage_state(); g.context.close()
    old = page(C, state=st, at='classic.html#insights'); check('Shared', 'The current app shows the same score', True, mine in tx(old, '#summary')); old.goto(URL + 'classic.html#clean'); old.wait_for_timeout(600); check('Shared', 'The current app shows the same queue', True, 'Queue (4)' in tx(old, '#cleanPick')); old.context.close()

    # ---- AI reading
    C.answer = lambda rows: [{'i': i, 'k': 'public', 't': ['AI'], 'c': 3, 'y': 'Tools', 'n': '', 'g': 'o', 'r': ''} for i, _ in enumerate(rows)]; g = page(C, state=st); n0 = len(C.ai); act(g, 'readask'); check('AI', 'Nothing is sent before Read is pressed', n0, len(C.ai)); check('AI', 'Says what leaves the phone', True, 'Groq' in tx(g, '#dlg')); act(g, 'read'); g.wait_for_timeout(1500)
    check('AI', 'Only platform, username and name are sent', [['h', 'n', 'p']], [sorted(C.ai[-1]['rows'][0])]); check('AI', 'Topics are saved', ['AI'], C.rows()['ig:new_one'].get('t'))
    # ---- Discover
    real = C.__call__
    C.answer = lambda rows: [{'h': 'found.one', 'n': 'Found One', 'y': 'Good', 't': ['AI']}, {'h': 'ai_one', 'n': 'Followed'}, {'h': 'bad name!'}, {'h': 'found.two', 'n': 'Found Two', 'y': 'Also good', 't': ['AI']}]
    tab(g, 'discover'); g.wait_for_timeout(900); lvl = g.evaluate("[...document.querySelectorAll('.bub.gap')].map(b=>[b.querySelector('b').textContent,+getComputedStyle(b).getPropertyValue('--l')])"); check('Discover', 'A fuller bubble means more accounts followed', True, len(lvl) == 2 and sorted(lvl, key=lambda x: int(x[0])) == sorted(lvl, key=lambda x: x[1]))
    g.locator('.bub.gap', has_text='AI').evaluate('b=>b.click()'); g.wait_for_timeout(700); n0 = len(C.ai); check('Discover', 'Opening a topic sends nothing', True, 'Groq' in tx(g, '#panel')); g.click('[data-f]'); g.wait_for_timeout(900); a = C.ai[-1]
    check('Discover', 'The request holds topics and platform, not the list', [1, True, False], [len(C.ai) - n0, a['t'] == 'AI', 'ai_one' in json.dumps(a)]); check('Discover', 'Followed and invalid ones are left out', '2 suggestions', tx(g, '#tankN')); check('Discover', 'Says who it is like', True, 'Like ' in tx(g, '.card.top'))
    first = g.get_attribute('.card.top', 'data-id'); swipe(g, 260, 0); g.wait_for_timeout(1200); check('Discover', 'Swipe right saves it', 'plan', next(s for s in C.db['me'][0]['sugs'] if 's:ig:' + s['h'] == first).get('s'))
    g.evaluate("window.open=(...a)=>{window.opened=a}"); before = tx(g, '#tank b'); g.click('[data-m=open]'); g.wait_for_timeout(200); g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(900); check('Discover', 'Asks on return', 'Following now?', tx(g, '#dlgT')); act(g, 'didfollow'); g.wait_for_timeout(1300)
    check('Discover', 'Yes adds it and raises the level', [int(before) + 1, 1], [int(tx(g, '#tank b')), next((a['f'] for k, a in C.rows().items() if k.startswith('ig:found.')), 0)]); g.context.close()
    C = Cloud(workspace(OFF(3) + [row('ai_one', t=['AI'], c=3, **pub)], sugs=[{'p': 'ig', 'h': 'tip.one', 'n': 'Tip', 'y': 'Why', 't': ['AI'], 'at': 1}])); g = page(C); st = g.context.storage_state(); tab(g, 'discover'); g.locator('.bub.gap', has_text='AI').evaluate('b=>b.click()'); g.wait_for_timeout(700); g.evaluate("window.open=()=>{}"); g.click('[data-m=open]'); g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(900); act(g, 'didfollow'); check('Discover', 'Offers one off-topic account in exchange', True, 'One in, one out?' in tx(g, '#dlg')); act(g, 'swap'); g.wait_for_timeout(1300); check('Discover', 'Swap queues exactly one', 1, sum(a.get('d') == 'queue' for a in C.rows().values())); g.context.close()

    # ---- Import
    C = Cloud(workspace([row('stay', t=['AI'], c=3, d='keep', **pub), row('gone', t=['AI'], c=3, **pub), row('did', t=['Gossip'], c=3, d='done', **pub)])); g = page(C); tab(g, 'import'); g.set_input_files('#fFile', export({'following.json': {'relationships_following': [igrow('stay'), igrow('fresh.one'), igrow('fresh.two')]}, 'followers_1.json': [igrow('stay')]})); g.wait_for_timeout(700)
    check('Import', 'Shows what will change first', ['New 2', 'Already here 1', 'No longer followed 1', 'Unfollows confirmed 1', 'Followers 1'], [' '.join(x.split()) for x in g.locator('#found .sumrow:not(label)').all_inner_texts()]); check('Import', 'Nothing changes before Import is pressed', 3, len(C.rows())); act(g, 'commit'); g.wait_for_timeout(1800); r = C.rows()
    check('Import', 'Saved, with earlier decisions kept', [True, 'keep', 1, False, 0], ['ig:fresh.one' in r, r['ig:stay'].get('d'), r['ig:stay'].get('b'), 'ig:gone' in r, r['ig:did'].get('f')]); check('Import', 'A restore point is made first', True, any(k.startswith('vault/') for k in C.db))
    tab(g, 'import'); act(g, 'paste'); g.fill('#names', '@typed.one\nnot a name!\ntyped.two'); act(g, 'names'); g.wait_for_timeout(500); check('Import', 'Typed names', ['New 2', 'Skipped 1'], [x for x in (' '.join(x.split()) for x in g.locator('#found .sumrow:not(label)').all_inner_texts()) if x[0] in 'NS']); g.context.close()
    # Offline
    C = Cloud(workspace(OFF(3))); g = page(C); C.down = True; g.context.set_offline(True); tab(g, 'clean'); act(g, 'queue'); g.wait_for_timeout(900); C.down = False; g.context.set_offline(False); g.wait_for_timeout(9500); check('Offline', 'A decision made offline is saved later', 1, sum(a.get('d') == 'queue' for a in C.rows().values())); g.context.close()

    # ---- A large list
    many = [row(f'acct_{i}', t=[('AI', 'Technology', 'Gossip', 'Football', 'Food', 'Music')[i % 6]], c=3, **pub) for i in range(4957)]; g = page(Cloud(workspace(many))); g.wait_for_timeout(1500)
    t = g.evaluate("(()=>{const t=performance.now();for(let i=0;i<10;i++)render();return (performance.now()-t)/10})()"); print(f'SPEED Home redraw with 4,957 accounts: {t:.0f} ms'); check('Speed', 'Home redraws in under 100 ms', True, t < 100)
    f = g.evaluate("new Promise(r=>{let n=0,t=performance.now();const s=()=>{n++;performance.now()-t<1500?requestAnimationFrame(s):r(n/1.5)};s()})"); print(f'SPEED Home frames a second: {f:.0f}'); g.context.close()
    # ---- Every screen, several sizes: no overflow, tap sizes, contrast
    for w, h, dark, calm in ((402, 874, False, False), (402, 874, True, False), (375, 667, False, True), (320, 568, True, True)):
        g = page(w=w, h=h, dark=dark, calm=calm); g.evaluate(AXE); name = f'{w}×{h} {"dark" if dark else "light"}'
        for k in ('home', 'clean', 'discover', 'insights', 'import', 'profile', 'topic', 'session', 'account'):
            if k in ('home', 'clean', 'discover', 'insights', 'import'): tab(g, k)
            elif k == 'profile': tab(g, 'home'); act(g, 'profile')
            elif k == 'topic': act(g, 'shut') if g.locator('[data-a=shut]').count() else g.evaluate('shut()'); g.wait_for_timeout(400); tab(g, 'discover'); g.locator('.bub.gap').first.evaluate('b=>b.click()')
            elif k == 'session': act(g, 'shutpanel'); tab(g, 'clean'); act(g, 'start')
            else: act(g, 'shutpanel'); g.locator('#clean [data-a=open]').first.click()
            g.wait_for_timeout(1100)
            if SHOTS: g.screenshot(path=f'{SHOTS}/{k}-{w}-{"dark" if dark else "light"}.png')
            wide = g.evaluate("[...document.querySelectorAll('#app *,#dlg *')].filter(e=>!e.closest('.field,.deck,.liq,svg')&&e.getClientRects().length&&e.getBoundingClientRect().right>innerWidth+1&&!e.matches('.pill,.bead')).map(e=>e.className||e.tagName).slice(0,3)")
            small = g.evaluate("""(()=>{const root=document.querySelector('#dlg[open]')||(!document.getElementById('panel').hidden&&document.getElementById('panel'))||document.getElementById('app');return [...root.querySelectorAll('button,a,input:not([type=file])')].filter(e=>e.getClientRects().length&&!e.disabled&&!e.closest('[inert]')&&!e.closest('p')&&!e.closest('label')).filter(e=>{const r=e.getBoundingClientRect(),a=getComputedStyle(e,'::after');const ex=a.position==='absolute'&&a.content!=='none'?[-parseFloat(a.top)||0,-parseFloat(a.left)||0]:[0,0];return r.height+2*Math.max(0,ex[0])<43.5||r.width+2*Math.max(0,ex[1])<39.5}).map(e=>(e.getAttribute('aria-label')||e.textContent).trim().slice(0,20)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)).slice(0,4)})()""")
            bad = g.evaluate("axe.run({runOnly:['wcag2a','wcag2aa']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target+' '+(n.any[0]?.data?.contrastRatio||'')).join(' | ')))")
            check('Screens', f'{k}, {name}: fits, tap sizes, axe', [[], [], []], [wide, small, bad])
        g.context.close()
    check('Screens', 'No errors in the console', [], errs[:5]); finish()
