"""App lock and sliding along the dock. Invented accounts, a stand-in for Supabase and, in Chromium, a pretend fingerprint reader.
Run: python3 tests/browser/lock.py. With ENGINE=webkit the fingerprint part is skipped: that engine has no pretend reader, so Face ID needs a real iPhone."""
from kit import *
WK = os.environ.get('ENGINE') == 'webkit'; PIN = '204816'
with sync_playwright() as p:
    B = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(); errs = []; URL = serve(WEB).replace('127.0.0.1', 'localhost'); rows = [row(f'gos{i}', t=['Gossip'], c=3, **pub) for i in range(14)] + [row(f'ai{i}', t=['AI'], c=3, **pub) for i in range(8)]
    C = Cloud(workspace(rows)); C.db['me'][0]['taste'].update(w={'AI': 1, 'Gossip': -1}, hi=1)
    c = B.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=2, service_workers='block', has_touch=True, is_mobile=True); c.route('https://demo.supabase.co/**', C); g = c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)))
    if not WK: cd = c.new_cdp_session(g); cd.send('WebAuthn.enable'); au = cd.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'transport': 'internal', 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}})['authenticatorId']; face = lambda on: cd.send('WebAuthn.setUserVerified', {'authenticatorId': au, 'isUserVerified': on})
    tx = lambda s: ' '.join(g.inner_text(s).split()); shot = lambda n: SHOTS and g.screenshot(path=f'{SHOTS}/{n}.png')
    def pin(v): [g.click(f'#lock [data-n="{n}"]') for n in v]; g.wait_for_timeout(900)
    def tap(s, ms=600): g.click(s); g.wait_for_timeout(ms)
    def enter(): g.fill('#gEmail', 'sample@example.com'); g.click('#gSend'); g.wait_for_timeout(300); g.fill('#gDigits', '123456'); g.click('#gCheck'); g.wait_for_timeout(2000)
    is_locked = lambda: g.locator('#lock[open]').count() == 1; away = lambda m: g.evaluate(f"localStorage.setItem('fc-away',Date.now()-{int(m * 60000)})")
    hide = "Object.defineProperty(document,'visibilityState',{value:'%s',configurable:true});document.dispatchEvent(new Event('visibilitychange'))"
    leave = lambda m: (g.evaluate(hide % 'hidden'), away(m), g.evaluate(hide % 'visible'), g.wait_for_timeout(500))
    # Leaving the page notes the time, so the note is changed from another page before the app is opened again.
    cold = lambda m: (g.goto(URL + 'privacy.html'), away(m), g.goto(URL), g.wait_for_timeout(1200))
    g.goto(URL); g.wait_for_timeout(700); enter()

    # ---------- Sliding
    def slide(sel, a, b, up=True, dy=0, steps=12):
        r = [g.locator(sel).nth(n).bounding_box() for n in (a, b)]; x, y = [q['x'] + q['width'] / 2 for q in r], r[0]['y'] + r[0]['height'] / 2; g.mouse.move(x[0], y); g.mouse.down(); g.mouse.move(x[1], y + dy, steps=steps); g.wait_for_timeout(250)
        if up: g.mouse.up(); g.wait_for_timeout(1100)
    S = lambda: g.evaluate('S.tab'); gap = lambda row, on: g.evaluate(f"(()=>{{const r=[...document.querySelectorAll('{row}')].find(x=>x.offsetParent),a=r.querySelector('.pill,.bead').getBoundingClientRect(),b=r.querySelector('{on}').getBoundingClientRect();return Math.round(Math.abs(a.x+a.width/2-b.x-b.width/2))<=1}})()")
    slide('.dock button', 0, 2, up=False); check('Glide', 'Under the finger: Discover is lit, Home is still open', ['home', 'discover', True], [S(), g.get_attribute('.dock .near', 'data-k'), gap('.dock', '.near')]); shot('glide'); g.mouse.up(); g.wait_for_timeout(1100); check('Glide', 'Letting go opens it, with the highlight in place', ['discover', True, 0], [S(), gap('.dock', '[aria-current]'), g.locator('.near,.gliding').count()])
    slide('.dock button', 2, 1); check('Glide', 'Back to Clean', ['clean', True], [S(), gap('.dock', '[aria-current]')])
    slide('.dock button', 1, 1, dy=0); check('Glide', 'A press without moving is a tap', 'clean', S())
    slide('#clean .seg button', 0, 3); check('Glide', 'The Clean switch: from Review to Kept', ['kept', True], [g.evaluate('S.pile'), gap('#clean .seg', '[aria-pressed=true]')]); g.evaluate("A.pile('review')"); g.wait_for_timeout(600)
    slide('#clean .plats button', 0, 1); check('Glide', 'The platform row in Clean', ['ig', True], [g.evaluate('ui.plat'), gap('#clean .plats', '[aria-pressed=true]')]); slide('.dock button', 1, 0)
    slide('#home .plats button', 1, 0); check('Glide', 'The platform row in Home', ['home', 'all', True], [S(), g.evaluate('ui.plat'), gap('#home .plats', '[aria-pressed=true]')])
    slide('.dock button', 0, 3, up=False); g.evaluate("dispatchEvent(new PointerEvent('pointercancel',{pointerId:1}))"); g.wait_for_timeout(700); g.mouse.up(); g.wait_for_timeout(700); check('Glide', 'Interrupted: nothing changes and the highlight goes home', ['home', True, 0], [S(), gap('.dock', '[aria-current]'), g.locator('.near,.gliding').count()])
    slide('.dock button', 0, 0, dy=-160, steps=6); check('Glide', 'Moving up from the dock is not a slide', ['home', True], [S(), gap('.dock', '[aria-current]')])
    if not WK:
        q = [g.locator('.dock button').nth(n).bounding_box() for n in (0, 1)]; P = lambda b: [{'x': b['x'] + b['width'] / 2, 'y': b['y'] + 20}]; cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': P(q[0])}); [cd.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': P(q[0])[0]['x'] + (P(q[1])[0]['x'] - P(q[0])[0]['x']) * k / 8, 'y': P(q[0])[0]['y']}]}) for k in range(1, 9)]; cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait_for_timeout(900); check('Glide', 'With real touch events', 'clean', S())
    tap('.dock [data-k=home]'); check('Glide', 'Taps still work', 'home', S())

    # ---------- Setting a PIN
    g.evaluate('profile()'); g.wait_for_timeout(500); check('Lock', 'Off until it is asked for', 'App lock Off', tx('[data-a=lock]')); tap('[data-a=lock]'); shot('lock-off'); tap('[data-a=lockset]'); shot('lock-choose'); pin('123456'); check('PIN', 'An obvious PIN is refused', 'Too easy to guess. Choose another.', tx('#lockN')); pin(PIN); pin('204817'); check('PIN', 'Two different entries start again', ['Choose a PIN', 'Those did not match. Choose again.'], [tx('#lockT'), tx('#lockN')]); pin(PIN); pin(PIN); check('PIN', 'Set', 'App lock is on', tx('#dlgT')); shot('lock-on')
    kept = g.evaluate("localStorage.getItem('fc-lock')"); check('PIN', 'The PIN itself is not kept, and nothing about it reaches the account', [False, False], [PIN in kept, 'lock' in json.dumps([v[0] for v in C.db.values()])])
    g.evaluate('profile()'); g.wait_for_timeout(400); check('Lock', 'The earlier app, which has no lock, is no longer offered', 0, g.locator('a[href="classic.html"]').count()); g.goto(URL + 'classic.html'); g.wait_for_timeout(1500); check('Lock', 'And its address leads to the main app', False, 'classic' in g.url)

    # ---------- Locking
    cold(6); check('Lock', 'Opening later: locked, and no part of the list has been loaded', [True, 'undefined', ''], [is_locked(), g.evaluate('typeof acc'), g.evaluate("document.getElementById('home').textContent")]); shot('locked')
    g.keyboard.press('Escape'); g.wait_for_timeout(200); g.keyboard.press('Escape'); g.wait_for_timeout(300); check('Lock', 'Escape does not open it', True, is_locked())
    g.evaluate(hide % 'hidden'); g.reload(); g.wait_for_timeout(1000); check('Lock', 'Closing it while locked and coming back is still locked', True, is_locked())
    pin('111222'); check('Lock', 'Wrong PIN', ['Wrong PIN', True], [tx('#lockN'), is_locked()]); g.keyboard.type(PIN); g.wait_for_timeout(2500); check('Lock', 'The right one opens the list, also from a keyboard', [False, 22], [is_locked(), g.evaluate('acc.size')])
    g.reload(); g.wait_for_timeout(2200); check('Lock', 'Coming straight back does not ask again', False, is_locked()); leave(2); check('Lock', 'Two minutes in Instagram does not ask', [False, 'visible'], [is_locked(), g.evaluate("getComputedStyle($('app')).visibility")])
    g.evaluate("accountSheet('ig:gos1')"); g.wait_for_timeout(400); leave(6); check('Lock', 'Six minutes does, and hides what was open', [True, 'hidden', 'hidden'], [is_locked(), g.evaluate("getComputedStyle($('app')).visibility"), g.evaluate("getComputedStyle($('dlg')).visibility")]); g.evaluate('shut()'); g.wait_for_timeout(400); g.evaluate("sheet('<h2 id=dlgT>Late question</h2>')"); g.wait_for_timeout(300); pin(PIN); check('Lock', 'A question that arrives while locked waits behind it', [False, 'Late question'], [is_locked(), tx('#dlgT')])
    g.evaluate("shut()"); g.wait_for_timeout(400); g.evaluate(hide % 'hidden'); check('Lock', 'The list is hidden as the app is left', 'hidden', g.evaluate("getComputedStyle($('app')).visibility")); g.evaluate(hide % 'visible'); g.wait_for_timeout(200)
    leave(6); [pin(f'11122{n}') for n in range(5)]; check('Tries', 'Five wrong ones start a wait', [True, True], ['Too many tries' in tx('#lockN'), g.is_disabled('#lock [data-n="5"]')]); shot('lock-wait'); g.reload(); g.wait_for_timeout(1000); check('Tries', 'Closing the app does not end the wait', True, is_locked() and 'Too many tries' in tx('#lockN')); g.keyboard.type(PIN); g.wait_for_timeout(700); check('Tries', 'Nor does typing', True, is_locked())
    g.evaluate("(()=>{const l=JSON.parse(localStorage['fc-lock']);l.until=Date.now()+900;localStorage['fc-lock']=JSON.stringify(l)})()"); g.wait_for_timeout(1700); pin(PIN); g.wait_for_timeout(1500); check('Tries', 'After the wait the right PIN works', False, is_locked())

    # ---------- Face or fingerprint
    if WK: print('SKIPPED Face ID: this engine has no pretend reader')
    else:
        tap('[data-a=profile]'); tap('[data-a=lock]'); check('Face', 'Offered where the phone has it', 1, g.locator('#lockBio').count()); face(False); tap('#lockBio', 1500); check('Face', 'Not confirmed: stays off, and says so', [False, True], [g.is_checked('#lockBio'), 'did not confirm' in tx('#dlg')]); face(True); tap('#lockBio', 1500); check('Face', 'Confirmed: on', True, g.is_checked('#lockBio')); g.evaluate('shut()'); g.wait_for_timeout(400)
        leave(6); g.wait_for_timeout(1000); check('Face', 'A recognised face opens it without the PIN', False, is_locked()); face(False); leave(6); g.wait_for_timeout(1000); check('Face', 'Another face does not', True, is_locked()); shot('locked-face'); tap('#lock [data-n=bio]', 1200); check('Face', 'And the PIN is asked for', [True, 'Not recognised. Use your PIN.'], [is_locked(), tx('#lockN')]); pin(PIN); check('Face', 'Which still works', False, is_locked()); face(True); tap('[data-a=profile]'); tap('[data-a=lock]'); tap('#lockBio', 900); check('Face', 'Can be turned off', '', g.evaluate("FC_LOCK.get().bio")); g.evaluate('shut()'); g.wait_for_timeout(400)

    # ---------- Changing and turning off
    tap('[data-a=profile]'); tap('[data-a=lock]'); tap('[data-a=lockwait][data-k="0"]'); check('Settings', 'No waiting time', 0, g.evaluate('FC_LOCK.get().wait')); g.evaluate('shut()'); g.wait_for_timeout(400); leave(0); check('Settings', 'Then it locks every time', True, is_locked()); pin(PIN); tap('[data-a=profile]'); tap('[data-a=lock]'); tap('[data-a=lockpin]'); pin('999111'); check('Settings', 'Changing needs the current PIN', 'Wrong PIN', tx('#lockN')); pin(PIN); pin('739155'); pin('739155'); check('Settings', 'Changed', ['739155', 0], ['739155' if g.evaluate("document.querySelector('#dlg').innerText.includes('PIN changed')") else '', g.evaluate('FC_LOCK.get().wait')])
    tap('[data-a=lockoff]'); pin('739155'); check('Settings', 'Off again, and nothing is left behind', ['App lock', None, None], [tx('#dlgT'), g.evaluate("localStorage.getItem('fc-lock')"), g.evaluate("localStorage.getItem('fc-away')")])

    # ---------- Forgotten, also with no connection
    tap('[data-a=lockset]'); pin(PIN); pin(PIN); cold(9); tap('#lock [data-n=forgot]'); shot('lock-forgot'); tap('.lockask [data-q=no]'); check('Forgot', 'Cancel goes back to the lock', [True, 0], [is_locked(), g.locator('.lockask').count()]); C.down = True; tap('#lock [data-n=forgot]'); tap('.lockask [data-q=yes]', 3500); left = g.evaluate("Object.keys(localStorage).filter(k=>/^sb-|fc-(user|lock|away)/.test(k))"); check('Forgot', 'Signs out for real, even with no connection: the door, no list and no login left', [[], False, 'undefined'], [left, is_locked(), g.evaluate('typeof acc')]); C.down = False; g.reload(); g.wait_for_timeout(1500); enter(); check('Forgot', 'Signing in again brings the list back, with no lock', [22, False], [g.evaluate('acc.size'), g.evaluate('FC_LOCK.on()')])

    # ---------- Accessible, small phones, visitors
    AXE = os.environ.get('AXE'); g.evaluate('profile()'); g.wait_for_timeout(400); tap('[data-a=lock]'); tap('[data-a=lockset]')
    if AXE:
        g.evaluate(open(AXE).read())
        for m in ('light', 'dark'): g.emulate_media(color_scheme=m); g.evaluate("look.theme='auto';applyLook()"); g.wait_for_timeout(500); check('Access', f'The lock screen has no serious problems, {m}', [], [v['id'] for v in g.evaluate("axe.run('#lock').then(r=>r.violations)") if v['impact'] in ('serious', 'critical')]); shot('lock-' + m)
    g.set_viewport_size({'width': 320, 'height': 568}); g.wait_for_timeout(300); check('Access', 'Fits the smallest iPhone', True, g.evaluate("(()=>{const d=document.getElementById('lock');return d.scrollHeight<=d.clientHeight+1&&d.scrollWidth<=d.clientWidth})()")); shot('lock-small')
    v = B.new_context(service_workers='block').new_page(); v.route('https://demo.supabase.co/**', Cloud()); v.goto(URL); v.wait_for_timeout(700); v.click('#gLook'); v.wait_for_timeout(1500); v.evaluate('profile()'); v.wait_for_timeout(400); check('Visitors', 'No lock on the samples', 0, v.locator('[data-a=lock]').count())
    # WebKit also reports a request that was cut short, by leaving the page or by the switched-off connection above, as a page error. Only those are set aside.
    check('All', 'No page errors', [], [x for x in errs if not (WK and 'demo.supabase.co' in x and x.endswith('due to access control checks.'))][:5]); finish()
