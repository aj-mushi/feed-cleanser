"""Priority 2 acceptance journeys in Chromium, with a stand-in for Supabase and invented accounts only. A phone-sized browser, not a phone.
Run: npm install --no-save axe-core && python3 tests/browser/priority2.py [folder with the previous web/ for the rollback check]"""
import re, shutil, tempfile
from kit import *
AXE = open(ROOT + '/node_modules/axe-core/axe.min.js').read()
OFFTOPIC = lambda n, p='ig', s='gossip': [row(f'{s}_{i}', p, t=['Gossip'], c=3, **pub) for i in range(n)]
with sync_playwright() as p:
    B = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(); errs = []
    def page(cloud=None, w=390, h=844, state=None, dark=False, url=None, clock=False, ctx=None, **k):
        c = ctx or B.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, service_workers='block', storage_state=state, has_touch=True, is_mobile=w < 700, color_scheme='dark' if dark else 'light', timezone_id='Africa/Dar_es_Salaam', **k); g = c.new_page()
        if clock: g.clock.install()
        g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' and not any(x in m.text.lower() for x in ('websocket', 'estimating resolution', 'internet_disconnected', 'err_failed')) else None)
        g.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body="window.FEED_CLEANSER={url:'%s',key:'%s'}" % (('https://demo.supabase.co', 'k') if cloud else ('', ''))))
        if cloud: g.route('https://demo.supabase.co/**', cloud)
        g.goto(url or URL + 'classic.html'); wait(g, 700, clock)
        if not cloud: g.click('#gLook')
        elif not state: g.fill('#gEmail', 'sample@example.com'); g.click('#gSend'); wait(g, 250, clock); g.fill('#gDigits', '123456'); g.click('#gCheck')
        wait(g, 1000, clock); return g
    def wait(g, ms, clock=False):
        if clock: g.clock.run_for(ms); g.wait_for_timeout(150); g.clock.run_for(50)
        g.wait_for_timeout(120 if clock else ms)
    def nav(g, v): g.click('#profBtn' if v == 'profile' else f'#nav a[href="#{v}"]'); g.wait_for_timeout(300)
    def act(g, a, k=None, root='', ck=False): g.locator(f'{root} [data-act={a}]' + (f'[data-k="{k}"]' if k else '')).locator('visible=true').first.click(); wait(g, 300, ck)
    def tx(g, s): return ' '.join(g.inner_text(s).split())
    def shot(g, n):
        if SHOTS: g.evaluate("document.getElementById('toast').hidden=true"); g.wait_for_timeout(450); g.screenshot(path=f'{SHOTS}/{n}.png')
    URL = serve(WEB)
    # ---- FC-08: the next action, in every state, size and theme
    states = {'sample': (None, '11 off-topic accounts to review'), 'empty': (workspace([]), 'Bring in your following list'), 'returning': (workspace(OFFTOPIC(23) + [row('ai_one', t=['AI'], c=3, **pub)]), '23 off-topic accounts to review'), 'queue left': (workspace([row('g1', t=['Gossip'], c=3, d='queue', **pub), row('ai_one', t=['AI'], c=3, **pub)]), '1 account in your queue'), 'unread': (workspace([row(f'u{i}', c=0, t=[]) for i in range(9)]), '9 accounts to read'), 'finished': (workspace([row('ai_one', t=['AI'], c=3, **pub), row('done_one', t=['Gossip'], c=3, d='done', **pub)]), 'All reviewed')}
    fits = "(()=>{const b=document.querySelector('#nextB .btn').getBoundingClientRect(),d=document.querySelector('#nav .add svg').getBoundingClientRect();return scrollY===0&&b.top>64&&b.bottom<=d.top&&document.documentElement.scrollWidth<=innerWidth})()"
    for name, (docs, title) in states.items():
        for w, h in ((375, 812), (390, 844)):
            for dark in (False, True):
                if docs: docs['me']['look']['theme'] = 'dark' if dark else 'light'
                g = page(Cloud(json.loads(json.dumps(docs))) if docs else None, w=w, h=h, dark=dark); check('FC-08', f'Next action, {name}, {w}×{h}, {"dark" if dark else "light"}', [title, True], [tx(g, '#nextT'), g.evaluate(fits)])
                if name == 'finished': check('FC-08', 'Finished means the progress line agrees', '1 of 1 reviewed', tx(g, '#progress'))
                if w == 390: shot(g, f'home-{name.split()[0]}-{"dark" if dark else "light"}')
                g.context.close()
    C = Cloud(workspace(OFFTOPIC(4) + OFFTOPIC(3, 'x') + [row('ai_one', t=['AI'], c=3, **pub)])); g = page(C); st = g.context.storage_state(); act(g, 'plat', 'x', '#platPick'); got = []
    for v in ('clean', 'import', 'follow', 'insights', 'profile', 'mix'):
        nav(g, v); got.append(tx(g, '#badge')); v in ('clean', 'insights', 'mix') and got.append(g.locator('[data-act=plat][aria-pressed=true]').locator('visible=true').inner_text())
    check('FC-08', 'Platform and pending count survive every page', {'3', 'X'}, set(got)); g.reload(); g.wait_for_timeout(1600); check('FC-08', 'And a reload', ['3', 'X'], [tx(g, '#badge'), g.locator('#platPick [aria-pressed=true]').inner_text()])
    seen = []
    for v, want in (('mix', '#hello'), ('clean', '#cleanHead'), ('import', '#drop'), ('follow', '#gapHead'), ('topics', '#dials'), ('discover', '#gapHead'), ('insights', '#foam'), ('profile', '#centre')): g.goto(URL + 'classic.html#' + v); g.wait_for_timeout(350); seen.append(g.is_visible(want))
    check('FC-08', 'Every former page still opens at its old address', [True] * 8, seen); nav(g, 'profile'); g.click('#links a[href="#topics"]'); g.wait_for_timeout(300); check('FC-08', 'Topics is one tap from Profile', True, g.is_visible('#dials')); nav(g, 'insights'); check('FC-08', 'Charts, groups and score are on Insights', [True] * 5, [g.is_visible(x) for x in ('#summary', '#foam', '#keys', '#plats', '#pWhere')]); shot(g, 'insights')
    # ---- FC-09
    C9 = Cloud(workspace([row('ai_one', t=['AI'], c=3, **pub)])); g = page(C9); st9 = g.context.storage_state(); nav(g, 'profile'); ig = '[data-plat=ig]'; check('FC-09', 'Instagram offers two ways to update', ['Type them', 'Use a screenshot'], [x.strip() for x in g.locator(ig + ' .btn').all_inner_texts()])
    check('FC-09', 'No Connect or Reconnect control', 0, g.locator('#v-profile button, #v-profile a').filter(has_text=re.compile('connect', re.I)).count()); check('FC-09', 'App login is separate from social profiles', True, 'It is separate from your social accounts' in tx(g, '#v-profile') and 'never asks for their passwords' in tx(g, '#v-profile'))
    def setname(h): act(g, 'profedit', 'ig'); g.fill('#profH', h); g.click('#profForm .primary'); g.wait_for_timeout(300)
    def totals(fans, fol): act(g, 'counts', 'ig', '#centre'); g.fill('#cFans', fans); g.fill('#cFol', fol); g.click('#countForm .primary'); g.wait_for_timeout(300)
    setname('bad name!'); check('FC-09', 'An impossible username is refused', 'That is not a valid username.', tx(g, '#profMsg')); g.fill('#profH', '@First.Me'); g.click('#profForm .primary'); g.wait_for_timeout(300); check('FC-09', 'Initials stand in for a picture', ['FI', '@First.Me'], [tx(g, ig + ' .pav'), tx(g, ig + ' .who p')])
    totals('1240', '386'); s = B.new_page(viewport={'width': 400, 'height': 300}); s.set_content('<body style="font:16px Arial;margin:0"><div style="padding:30px">first.me</div><div style="display:grid;grid-template-columns:repeat(3,90px);margin-left:60px;text-align:center"><b>54</b><b>1,250</b><b>390</b><span>posts</span><span>followers</span><span>following</span></div>'); pic = s.screenshot(); s.close()
    act(g, 'profedit', 'ig'); g.set_input_files('#profPic', {'name': 'me.png', 'mimeType': 'image/png', 'buffer': pic}); g.wait_for_timeout(600); g.click('#profForm .primary'); g.wait_for_timeout(300); check('FC-09', 'A picture replaces the initials', True, (g.get_attribute(ig + ' img.pav', 'src') or '').startswith('data:image/jpeg'))
    with g.expect_file_chooser() as fc: act(g, 'shotfor', 'ig')
    fc.value.set_files({'name': 'profile.png', 'mimeType': 'image/png', 'buffer': pic})
    try: g.wait_for_selector('[data-act=commit]', timeout=30000); act(g, 'commit'); g.wait_for_timeout(1200)
    except Exception: pass
    nav(g, 'profile'); t = tx(g, ig + ' .tot'); check('FC-09', 'A screenshot updates the totals and says so', True, all(x in t for x in ('1,250 Followers Screenshot', '390 Following Screenshot'))); shot(g, 'profile')
    A1 = [tx(g, ig + ' .tot'), g.get_attribute(ig + ' img.pav', 'src')]; setname('second_me'); check('FC-09', 'A new username asks if it is the same account', True, 'the same account?' in tx(g, '#dlgT')); act(g, 'profswitch', root='#dlg'); check('FC-09', 'A different profile starts blank', ['SE', 'Not set Followers Not set Following'], [tx(g, ig + ' .pav'), tx(g, ig + ' .tot')])
    totals('77', '9'); B1 = tx(g, ig + ' .tot'); act(g, 'profswitch', root=ig); check('FC-09', 'Switching back brings its own totals, dates and picture', A1, [tx(g, ig + ' .tot'), g.get_attribute(ig + ' img.pav', 'src')]); act(g, 'counts', 'ig', '#centre'); check('FC-09', 'History stays separate', [True, False], ['1,240 followers' in tx(g, '#dlg'), '77' in tx(g, '#dlg')]); g.click('#dlg [data-act=close]')
    act(g, 'profswitch', root=ig); check('FC-09', 'And the second profile kept its own', B1, tx(g, ig + ' .tot')); g.wait_for_timeout(1300); g = page(C9, state=st9); nav(g, 'profile'); check('FC-09', 'Profiles survive a reload', [B1, '@second_me', True], [tx(g, ig + ' .tot'), tx(g, ig + ' .who p'), 'Switch to @First.Me' in tx(g, ig)])
    G = Cloud(workspace([row('ai_one', t=['AI'], c=3, **pub)])); g = page(G, w=375, h=812); nav(g, 'profile'); g.click('#pointBtn'); g.wait_for_timeout(900); g.locator('.tools').scroll_into_view_if_needed(); r = g.evaluate("[...document.querySelectorAll('.tools>*')].filter(e=>e.offsetWidth).map(e=>{const b=e.getBoundingClientRect();return [Math.round(b.top),b.width>=44&&b.height>=44]})")
    check('FC-09', 'Save, Download, Restore and Delete are icons on one line', [4, 1, True], [len(r), len({x[0] for x in r}), all(x[1] for x in r)]); check('FC-09', 'Saving a restore point lists it with its own restore button', True, g.locator('.again').count() >= 1); shot(g, 'backups'); g.locator('.again').first.click(); g.wait_for_timeout(300); check('FC-09', 'Restoring asks first', True, 'Go back to' in tx(g, '#dlgT')); g.click('#dlg [data-act=dopoint]'); g.wait_for_timeout(1500); check('FC-09', 'Then it restores', True, 'Restored to' in tx(g, '#toast'))
    # ---- FC-10: Quick Clean
    C10 = Cloud(workspace(OFFTOPIC(7) + [row('safe_one', t=['Gossip'], c=3, pr=1, **pub), row('friend_one', k='person', c=1, t=[]), row('ai_one', t=['AI'], c=3, **pub)])); g = page(C10); nav(g, 'clean'); act(g, 'quick'); ids = []
    for i in range(7): ids.append(g.get_attribute('#card', 'data-id')); act(g, 'keep' if i % 2 else 'drop', root='#card')
    check('FC-10', 'Seven accounts end after seven, protected and personal left out', [7, True, False, '7 accounts reviewed.'], [len(set(ids)), g.is_visible('#runEnd'), 'ig:safe_one' in ids or 'ig:friend_one' in ids, tx(g, '#runEnd b')]); act(g, 'undo'); check('FC-10', 'Undo steps back to the last account', [ids[-1], 'Quick Clean 7 of 7'], [g.get_attribute('#card', 'data-id'), tx(g, '.runbar h1')]); act(g, 'drop', root='#card'); shot(g, 'session-end')
    g = page(Cloud(workspace(OFFTOPIC(23)))); act(g, 'quick'); check('FC-10', 'Quick Clean stops at ten', 'Quick Clean 1 of 10', tx(g, '.runbar h1')); g.context.close()
    g = page(); act(g, 'quick'); shot(g, 'quick'); def_ids = []
    def swipe(dx, dy): g.wait_for_timeout(150); b = g.locator('#card').bounding_box(); i = g.get_attribute('#card', 'data-id'); x, y = b['x'] + 180, b['y'] + 150; g.mouse.move(x, y); g.mouse.down(); g.mouse.move(x + dx, y + dy, steps=6); g.mouse.up(); g.wait_for_timeout(300); return i
    done = [swipe(-140, 0), swipe(140, 0), swipe(0, -130), swipe(0, 130)]; pos = tx(g, '.runbar h1'); act(g, 'pauserun'); q = [tx(g, f'#cleanPick [data-k={k}]') for k in ('queue', 'kept')]; check('FC-10', 'Swipes: left queues, right keeps, up protects, down skips', ['Quick Clean 5 of 10', 'Queue (1)', 'Kept (2)'], [pos, *q])
    act(g, 'resume'); check('FC-10', 'Closing and carrying on keeps the place', 'Quick Clean 5 of 10', tx(g, '.runbar h1'))
    for k in ('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'): g.keyboard.press(k); g.wait_for_timeout(250)
    pos = tx(g, '.runbar h1'); act(g, 'pauserun'); check('FC-10', 'The same four with the keyboard', ['Quick Clean 9 of 10', 'Queue (2)', 'Kept (4)'], [pos, tx(g, '#cleanPick [data-k=queue]'), tx(g, '#cleanPick [data-k=kept]')]); g.context.close()
    # ---- FC-10: Focus, on a simulated clock
    CF = Cloud(workspace(OFFTOPIC(12))); g = page(CF, clock=True); stf = g.context.storage_state(); act(g, 'focus', ck=True); shot(g, 'focus'); act(g, 'drop', root='#card', ck=True); act(g, 'keep', root='#card', ck=True); sec = lambda: (lambda m, s: int(m) * 60 + int(s))(*tx(g, '#clock').split(':'))
    while sec() > 120: g.clock.run_for(1000)
    at = [tx(g, '#clock'), g.get_attribute('#card', 'data-id'), tx(g, '#runPos')]; act(g, 'pauserun', ck=True); g.clock.run_for(60000); act(g, 'resume', ck=True); near = abs(sec() - 120) <= 1; check('FC-10', 'Leave Focus at 2:00, return after a minute: still two minutes', ['2:00', True, at[1:]], [at[0], near, [g.get_attribute('#card', 'data-id'), tx(g, '#runPos')]])
    nav(g, 'mix'); g.clock.run_for(60000); check('FC-10', 'Going to another page also stops the clock', True, 'Focus paused with 1:5' in tx(g, '#nextT') or 'Focus paused with 2:00' in tx(g, '#nextT')); act(g, 'resume', ck=True); was = sec(); g.clock.fast_forward(600000); wait(g, 300, True); check('FC-10', 'A locked phone does not use up the time', True, was - sec() <= 3)
    wait(g, 6000, True); at = [g.get_attribute('#card', 'data-id'), tx(g, '#runPos'), sec()]; g.context.close(); g = page(CF, state=stf); check('FC-10', 'After a reload Home offers to carry on', True, 'Focus paused with' in tx(g, '#nextT')); act(g, 'resume'); check('FC-10', 'Reload restores the account, position and time (within 6 s)', [at[0], at[1], True], [g.get_attribute('#card', 'data-id'), tx(g, '#runPos'), abs(sec() - at[2]) <= 6]); g.context.close()
    CE = Cloud(workspace(OFFTOPIC(12), )); g = page(CE, clock=True); act(g, 'focus', ck=True); [g.clock.run_for(30000) for _ in range(11)]; check('FC-10', 'Focus ends after five minutes', 'Time’s up', tx(g, '#runEnd h1')); g.context.close()
    # ---- FC-10: several at once
    CM = Cloud(workspace(OFFTOPIC(3) + OFFTOPIC(2, 'x') + [row('hint_one', t=['Gossip'], c=2, **pub), row('mix_one', t=['AI', 'Gossip'], c=3, **pub), row('safe_one', t=['Gossip'], c=3, pr=1, **pub)])); g = page(CM); nav(g, 'clean'); act(g, 'plat', 'ig', '#cleanPlat'); act(g, 'filter', 'all'); act(g, 'select'); act(g, 'selall'); n = tx(g, '#selN'); shot(g, 'select'); act(g, 'selgo', 'queue'); d = tx(g, '#dlg'); shot(g, 'select-confirm')
    check('FC-10', 'Select all, then Queue: asks first, and leaves out the unclear ones', ['5 selected', True, True], [n, 'Queue 3 accounts on Instagram?' in d, '2 accounts are left out' in d]); g.click('#dlg [data-act=close]'); g.wait_for_timeout(200); check('FC-10', 'Cancel changes nothing', 'Queue (0)', tx(g, '#cleanPick [data-k=queue]'))
    act(g, 'selgo', 'queue'); act(g, 'selyes', root='#dlg'); g.wait_for_timeout(1300); d = CM.rows(); check('FC-10', 'Confirming queues only this platform, never the protected one', ['ig:gossip_0', 'ig:gossip_1', 'ig:gossip_2'], sorted(k for k, a in d.items() if a.get('d') == 'queue')); act(g, 'undo'); check('FC-10', 'One Undo takes them all back', 'Queue (0)', tx(g, '#cleanPick [data-k=queue]'))
    # ---- FC-11: automatic accessibility checks on every screen
    views = ['mix', 'clean', 'import', 'follow', 'insights', 'profile', 'topics']; small = "(()=>[...document.querySelectorAll('button,a[href],input,select,textarea,summary,[role=button]')].filter(e=>e.checkVisibility()&&!e.closest('p')&&!e.closest('svg')).map(e=>[e,(e.closest('label')||e).getBoundingClientRect()]).filter(([e,r])=>r.width>2&&(r.width<43.5||r.height<43.5)).map(([e,r])=>(e.id||e.dataset.act||e.textContent.trim().slice(0,20))+' '+Math.round(r.width)+'x'+Math.round(r.height)))()"
    for dark in (False, True):
        bad, tiny, side, dup = [], [], 0, []; g = page(dark=dark)
        def scan(v):
            g.wait_for_timeout(500); r = g.evaluate("async()=>(await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa']})).violations.map(v=>v.id+': '+v.nodes.slice(0,3).map(n=>n.target.join(' ')).join(' | '))"); bad.extend(f'{v}: {x}' for x in r); tiny.extend(f'{v}: {x}' for x in g.evaluate(small)); dup.extend(g.evaluate("(()=>{const s={};document.querySelectorAll('[id]').forEach(e=>s[e.id]=(s[e.id]||0)+1);return Object.keys(s).filter(k=>s[k]>1)})()"))
        g.evaluate(AXE)
        for v in views: g.evaluate(f'location.hash="{v}"'); scan(v)
        nav(g, 'clean'); act(g, 'quick'); scan('session'); act(g, 'drop', root='#card'); act(g, 'pauserun'); act(g, 'select'); scan('select'); act(g, 'select'); act(g, 'step', 'queue'); scan('queue'); act(g, 'step', 'kept'); scan('kept'); act(g, 'step', 'decide'); act(g, 'open', root='#card'); scan('account'); g.keyboard.press('Escape'); nav(g, 'profile'); act(g, 'counts', 'ig', '#centre'); scan('totals'); g.keyboard.press('Escape'); act(g, 'profedit', 'ig'); scan('profile form'); g.keyboard.press('Escape')
        name = 'dark' if dark else 'light'; check('FC-11', f'axe: contrast, labels and roles, {name}, 14 screens', [], sorted(set(bad))); check('FC-11', f'Tap targets are at least 44 px, {name}', [], sorted(set(tiny))); check('FC-11', f'No repeated ids, {name}', [], sorted(set(dup))); g.context.close()
    g = page(); g.set_viewport_size({'width': 390, 'height': 480}); cov = []
    for h, sel, pre in (('topics', '#addTopic', None), ('topics', '#say', None), ('import', '#paste', None), ('clean', '#q', None), ('follow', '#askX', None)):
        g.evaluate(f'location.hash="{h}"'); g.wait_for_timeout(300); g.focus(sel); g.evaluate("s=>document.querySelector(s).scrollIntoView({block:'nearest'})", sel); g.wait_for_timeout(500); cov.append(g.evaluate("s=>{const r=document.querySelector(s).getBoundingClientRect();return r.top>=60&&r.bottom<=document.querySelector('#nav .add svg').getBoundingClientRect().top}", sel))
    check('FC-11', 'With a short screen, as when a keyboard is open, the focused box stays visible (emulated)', [True] * 5, cov)
    g.set_viewport_size({'width': 390, 'height': 844}); g.evaluate('location.hash="topics"'); g.wait_for_timeout(300); g.fill('#addTopic', 'A very long topic name for wrapping here'); g.click('#addForm button'); g.wait_for_timeout(200); g.locator('.dial', has_text='A very long topic').locator('[data-w="-1"]').click(); nav(g, 'clean'); act(g, 'filter', 'all'); act(g, 'open', root='#card'); g.locator('#dlg .chips button', has_text='A very long topic').click(); g.wait_for_timeout(200); g.keyboard.press('Escape'); g.wait_for_timeout(200); nav(g, 'insights'); nav(g, 'clean'); check('FC-11', 'Edit topics, switch screens: long tags wrap, nothing scrolls sideways', [True, 0], ['A very long topic' in tx(g, '#card .tags'), g.evaluate('document.documentElement.scrollWidth-innerWidth')]); g.context.close()
    g = page(w=375, h=812); act(g, 'quick'); check('FC-11', 'All four card actions sit above the dock at 375×812', True, g.evaluate("(()=>{const d=document.querySelector('#nav .add svg').getBoundingClientRect().top;return [...document.querySelectorAll('#card .acts button,#card .acts3 button')].every(b=>b.getBoundingClientRect().bottom<=d)})()")); g.keyboard.press('Tab'); f = g.evaluate("getComputedStyle(document.activeElement).outlineStyle+getComputedStyle(document.activeElement).outlineWidth"); check('FC-11', 'Keyboard focus is visible', 'solid3px', f); g.context.close()
    g = page(reduced_motion='reduce'); nav(g, 'clean'); g.click('#themeBtn'); act(g, 'quick'); check('FC-11', 'Reduced motion: nothing animates', 0, g.evaluate("document.getAnimations().length")); g.context.close()
    # ---- FC-11: offline, with the real service worker
    tmp = tempfile.mkdtemp(); shutil.copytree(WEB, tmp + '/w'); open(tmp + '/w/config.js', 'w').write("window.FEED_CLEANSER={url:'https://demo.supabase.co',key:'k'}"); U = serve(tmp + '/w')
    CO = Cloud(workspace([row('keep_me', t=['Gossip'], c=3, **pub), row('other_one', t=['Gossip'], c=3, **pub), row('ai_one', t=['AI'], c=3, **pub)])); ctx = B.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, service_workers='allow'); ctx.route('https://demo.supabase.co/**', CO); g = ctx.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.goto(U + 'classic.html'); g.wait_for_timeout(700); g.fill('#gEmail', 'sample@example.com'); g.click('#gSend'); g.wait_for_timeout(250); g.fill('#gDigits', '123456'); g.click('#gCheck'); g.wait_for_timeout(1200)
    g.evaluate("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready)"); g.wait_for_timeout(1500); g.reload(); g.wait_for_timeout(2000)
    g.evaluate("(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('sb-')),s=JSON.parse(localStorage[k]);s.expires_at=1;localStorage[k]=JSON.stringify(s)})()"); CO.down = True; ctx.set_offline(True); g.reload(); g.wait_for_timeout(2500); check('FC-11', 'Reopens offline with your own list, even when the login needs renewing', ['Good', '2 off-topic accounts to review'], [tx(g, '#hello')[:4], tx(g, '#nextT')])
    nav(g, 'clean'); g.locator('#card[data-id="ig:keep_me"] [data-act=drop], .item[data-id="ig:keep_me"] [data-act=dropone]').first.click(); g.wait_for_timeout(1500); nav(g, 'profile'); check('FC-11', 'Offline edits say they are kept on this device', True, 'kept on this device' in tx(g, '#saved')); g.reload(); g.wait_for_timeout(2500); nav(g, 'clean'); check('FC-11', 'They survive closing and reopening offline', 'Queue (1)', tx(g, '#cleanPick [data-k=queue]'))
    for k, v in list(CO.db.items()):
        for a in v[0].get('rows', []):
            if a['h'] in ('keep_me', 'other_one'): a['y'] = 'Changed elsewhere'; CO.db[k] = (v[0], '2026-12-23T00:00:00+00:00')
    CO.down = False; ctx.set_offline(False); g.evaluate("(()=>{const k=Object.keys(localStorage).find(k=>k.startsWith('sb-')),s=JSON.parse(localStorage[k]);s.expires_at=%d;localStorage[k]=JSON.stringify(s)})()" % (time.time() + 36000)); g.evaluate("dispatchEvent(new Event('online'))"); g.wait_for_timeout(8000); d = CO.rows(); check('FC-11', 'Back online: the offline edit and the other device’s edit are both saved', ['queue', 'Changed elsewhere', 'Changed elsewhere'], [d['ig:keep_me'].get('d'), d['ig:keep_me']['y'], d['ig:other_one']['y']])
    nav(g, 'profile'); g.click('#signOut'); g.wait_for_timeout(1500); check('FC-11', 'Signing out removes the copy on this device', [0, None], [g.evaluate("new Promise(ok=>{const r=indexedDB.open('feed-cleanser',1);r.onsuccess=()=>{const q=r.result.transaction('kv').objectStore('kv').count();q.onsuccess=()=>ok(q.result)}})"), g.evaluate("localStorage.getItem('fc-user')")]); ctx.close()
    # ---- Rollback
    if OLD:
        g = page(C9, state=None, url=serve(OLD)); g.evaluate('location.hash="topics"'); g.wait_for_timeout(300); g.click('.dial[data-t="Books"] [data-w="1"]'); g.wait_for_timeout(1300); t = C9.db['me'][0]['taste']; check('Rollback', 'The live version opens this data and keeps profiles when it saves', ['second_me', ['ig:first.me']], [t['profiles']['ig']['h'], list(t['past'])])
    check('All', 'No page errors', [], errs); B.close()
finish()
