"""First visit, weekly reminder, topic cards, accounts that do not exist, and what changed between two lists.
Chromium at phone size with a stand-in for Supabase and invented accounts. Run: python3 tests/browser/start.py"""
import re
from kit import *
with sync_playwright() as p:
    B = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(); errs = []; URL = serve(WEB); sent = []
    def page(cloud=None, dark=False, w=402, h=874, state=None):
        c = B.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, service_workers='block', has_touch=True, is_mobile=True, color_scheme='dark' if dark else 'light', timezone_id='Africa/Dar_es_Salaam', accept_downloads=True, storage_state=state); g = c.new_page()
        g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'websocket' not in m.text.lower() else None); g.on('request', lambda r: sent.append(r.url))
        g.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body="window.FEED_CLEANSER={url:'%s',key:'k'}" % ('https://demo.supabase.co' if cloud else ''))); cloud and g.route('https://demo.supabase.co/**', cloud)
        g.goto(URL + 'new/'); g.wait_for_timeout(700)
        if not cloud: g.click('#gLook')
        elif not state: g.fill('#gEmail', 'sample@example.com'); g.click('#gSend'); g.wait_for_timeout(250); g.fill('#gDigits', '123456'); g.click('#gCheck')
        g.wait_for_timeout(1900); return g
    tab = lambda g, k: (open_tab(g, k), g.wait_for_timeout(700)); tx = lambda g, s: ' '.join(g.inner_text(s).split())
    tap = lambda g, s, ms=700: (g.locator(s).locator('visible=true').first.click(), g.wait_for_timeout(ms)); bub = lambda g, t: (g.locator(f'[data-b="{t}"]').first.evaluate('b=>b.click()'), g.wait_for_timeout(250))
    def shot(g, n):
        if SHOTS: g.wait_for_timeout(700); g.screenshot(path=f'{SHOTS}/{n}.png')
    me = lambda C: C.db['me'][0]['taste']
    # ---- First visit
    C = Cloud(); g = page(C); check('Guide', 'Opens by itself for someone new', 'Which apps do you use?', tx(g, '#uBody h1')); check('Guide', 'Waits until an app is chosen', True, g.is_disabled('#uNext')); g.click('[data-app=ig]'); g.click('[data-app=x]'); tap(g, '#uNext'); check('Guide', 'Then asks for topics', 'What do you want more of?', tx(g, '#uBody h1')); check('Guide', 'Next waits for a choice', True, g.is_disabled('#uNext')); shot(g, 's1-more')
    for t in ('Football', 'Music', 'Books'): bub(g, t)
    bub(g, 'Books'); shot(g, 's2-chosen'); check('Guide', 'Tapping twice takes a topic back', '2 chosen', tx(g, '#uNext')); tap(g, '#uNext'); check('Guide', 'A topic you want is not offered as one to avoid', 0, g.locator('#uField [data-b=Football]').count()); bub(g, 'Gossip'); shot(g, 's3-less'); tap(g, '#uNext', 1400)
    check('Guide', 'Only the chosen topics are saved', {'Football': 1, 'Music': 1, 'Gossip': -1}, me(C)['w']); shot(g, 's4-bring'); check('Guide', 'Opens the real Instagram page for the export', 'https://accountscenter.instagram.com/info_and_permissions/', g.get_attribute('#uBody a.cta', 'href')); check('Guide', 'Says what happens to the file', True, 'Never uploaded' in tx(g, '#uBody'))
    tap(g, '[data-p=x]'); check('Guide', 'X asks for screenshots, not a file', 'Add screenshots', tx(g, '#uHave')); tap(g, '[data-p=ig]'); tap(g, '#uAsked', 1200); shot(g, 's5-wait'); check('Guide', 'Remembers what you asked for', 'ig', me(C)['ask']['p'])
    # ---- Reminder
    tap(g, '[data-a=remind]'); tap(g, '[data-k="1"][data-a=remday]'); g.fill('#remAt', '07:30'); shot(g, 's6-remind')
    with g.expect_download() as dl: tap(g, '[data-a=remadd]')
    f = open(dl.value.path()).read(); start = re.search(r'DTSTART:(\d{8})T(\d{6})', f); check('Reminder', 'Weekly, on the chosen day and local time', [True, '073000', 0], ['RRULE:FREQ=WEEKLY;BYDAY=MO' in f, start[2], time.strptime(start[1], '%Y%m%d').tm_wday]); check('Reminder', 'The time and place are shown', True, 'Mondays at 07:30, Dar es Salaam time' in tx(g, '#dlg'))
    with g.expect_download() as dl: tap(g, '[data-a=remadd]')
    f2 = open(dl.value.path()).read(); uid = lambda x: re.search('UID:(.*)', x)[1].strip(); check('Reminder', 'Adding it again replaces it: same ID, higher number', [True, 'SEQUENCE:1'], [uid(f) == uid(f2), re.search('SEQUENCE:.', f2)[0]]); check('Reminder', 'Says how to stop it', True, 'delete “Clean my feed”' in tx(g, '#dlg')); tap(g, '[data-a=remoff]', 1200); check('Reminder', 'Can be turned off', None, me(C).get('rem')); g.evaluate('shut()'); g.wait_for_timeout(400)
    tap(g, '[data-a=shutpanel]', 900); check('Guide', 'Home shows what you are waiting for', 'Instagram file ready?', tx(g, '#hPill')); shot(g, 's7-home'); st = g.context.storage_state(); g.context.close()
    g = page(C, state=st); check('Guide', 'Does not open again', 0, g.locator('#uBody').count()); tap(g, '[data-a=gotfile]'); check('Guide', 'Goes straight to the right import', 'true', g.get_attribute('#import [data-k=ig]', 'aria-pressed'))
    g.set_input_files('#fFile', export({'following.json': {'relationships_following': [igrow('stay'), igrow('leaver')]}, 'followers_1.json': [igrow('fan.a'), igrow('fan.b')]})); g.wait_for_timeout(700); tap(g, '[data-a=commit]', 2500)
    check('Changes', 'A first list has nothing to compare with', [0, None], [g.locator('#dlg[open]').count(), me(C).get('log')]); check('Guide', 'The wait ends with the import', [None, 0], [me(C).get('ask'), g.locator('[data-a=gotfile]').count()])
    # ---- What changed, second complete list: [stay, leaver] to [stay, joiner]
    def bring(files, whole=True):
        tab(g, 'import'); g.set_input_files('#fFile', export(files)); g.wait_for_timeout(700)
        if not whole: g.uncheck('#whole'); g.wait_for_timeout(300)
        tap(g, '[data-a=commit]', 3000)
    bring({'following.json': {'relationships_following': [igrow('stay'), igrow('joiner')]}, 'followers_1.json': [igrow('fan.b'), igrow('fan.c')]}); L = me(C)['log'][-1]
    check('Changes', 'Names who is new and who is gone, with no change in the total', [['joiner'], ['leaver'], 2, 2], [L['fol']['came']['l'], L['fol']['left']['l'], L['fol']['was'], L['fol']['now']]); check('Changes', 'The same for followers', [['fan.c'], ['fan.a']], [L['fans']['came']['l'], L['fans']['left']['l']]); check('Changes', 'Shown after the import', True, 'What changed' in tx(g, '#dlg') and 'fan.a' in tx(g, '#dlg')); shot(g, 's8-changes'); g.evaluate('shut()'); g.wait_for_timeout(400)
    bring({'following.json': {'relationships_following': [igrow('stay')]}}, whole=False); check('Changes', 'Part of a list never says somebody left', 1, len(me(C)['log'])); check('Changes', 'And removes nobody', True, 'ig:joiner' in C.rows())
    bring({'following.json': {'relationships_following': [igrow('stay'), igrow('joiner')]}}); L = me(C)['log'][-1]; check('Changes', 'A file without followers says nothing about them', [False, True], ['fans' in L, 'fol' in L]); g.evaluate("$('dlg').open&&shut()"); g.wait_for_timeout(400)
    tab(g, 'insights'); g.wait_for_timeout(900); check('Changes', 'Insights keeps the last comparison', 1, g.locator('[data-a=changes]').count()); shot(g, 's9-insights'); g.context.close()
    # ---- Unfollowing yourself is not news, and a big drop is questioned
    rows = [row(f'a{i}', k='public', t=['Music'], c=3) for i in range(100)]; rows[0]['d'] = 'done'; C = Cloud(workspace(rows)); C.db['me'][0]['counts'] = {'ig': [{'at': 1766000000000, 'fol': 100, 'folAt': 1766000000000, 'folSrc': 'Import', 'fans': None}]}; g = page(C)
    check('Guide', 'Never opens over a real list', 0, g.locator('#uBody').count()); tab(g, 'import'); g.set_input_files('#fFile', export({'following.json': {'relationships_following': [igrow(f'a{i}') for i in range(1, 40)]}})); g.wait_for_timeout(700); shot(g, 's10-warn'); check('Changes', 'Warns when a lot would disappear', True, 'That is a lot' in tx(g, '#found')); tap(g, '[data-a=commit]', 3000); L = me(C)['log'][-1]; check('Changes', 'An account you marked as unfollowed is left out', [60, False], [L['fol']['left']['n'], 'a0' in L['fol']['left']['l']])
    g.evaluate("$('dlg').open&&shut()"); g.wait_for_timeout(500); tap(g, '[data-a=profile]'); shot(g, 's11-profile'); keep = me(C)['w']; tap(g, '#dlg [data-a=guide]', 1300); tap(g, '#uNext'); check('Guide', 'Opens again from Profile with your topics chosen', True, g.locator('#uField .pick').count() == sum(v > 0 for v in keep.values())); tap(g, '#uSkip', 1300); check('Guide', 'Closing it changes nothing', keep, me(C)['w']); g.context.close()
    # ---- Skipping
    C = Cloud(); g = page(C); tap(g, '#uSkip', 1400); check('Guide', 'Skip saves that, and leaves the samples', [True, 0], [bool(me(C).get('hi')), len(C.rows())]); check('Guide', 'Home still offers it', 'Set up', tx(g, '#hPill')); g.context.close()
    # ---- Accounts that do not exist
    tip = lambda h: {'p': 'ig', 'h': h, 'n': h, 'y': 'Why', 't': ['AI'], 'at': 1}; C = Cloud(workspace([row('ai_one', k='public', t=['AI'], c=3)], sugs=[tip('made.up'), tip('real.one')])); g = page(C); tab(g, 'discover'); bub(g, 'g:AI'); g.wait_for_timeout(900); g.evaluate("window.open=()=>{}"); shot(g, 's12-tip'); first = g.get_attribute('.card.top', 'data-id'); g.click('[data-m=open]'); g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(900); shot(g, 's13-ask'); tap(g, '[data-a=notfound]', 1500)
    check('Not found', 'The card goes and is never suggested again', [True, True], [first.split(':')[2] in ' '.join(me(C)['no']), g.get_attribute('.card.top', 'data-id') != first]); check('Not found', 'It is not counted as followed', 1, len(C.rows())); g.context.close()
    # ---- Cards and score
    g = page(); tab(g, 'clean'); tap(g, '[data-a=start]', 900); f = g.evaluate("[...document.querySelectorAll('.card.top .art s svg')].length"); check('Cards', 'A card shows its topic, not only initials', 6, f); shot(g, 's14-card'); tap(g, '[data-a=shutpanel]', 700); check('Cards', 'Every topic has an icon that exists, and all six patterns are used', [True, 6], g.evaluate("fetch('new/icons.svg').then(r=>r.text()).then(s=>[TOPICS.every(t=>FACES[t]&&s.includes('id=\"'+FACES[t]+'\"')),new Set(TOPICS.map(patternOf)).size])")); check('Cards', 'People and unclear accounts keep their initials', [0, 0], g.evaluate("[art({h:'x',k:'person',t:['AI']}),art({h:'x',t:[]})].map(h=>(h.match(/<svg/g)||[]).length)"))
    tab(g, 'home'); tap(g, '[data-a=score]'); shot(g, 's15-score'); m = re.search(r'([\d,]+) \+ ([\d,]+), out of ([\d,]+), is (\d+)%', tx(g, '#dlg')); a, b, c, d = [int(x.replace(',', '')) for x in m.groups()]; check('Score', 'The sum shown gives the score on Home', [True, f'{d}%'], [round((a + b) * 100 / c) == d, tx(g, '#hTop h1')]); g.evaluate('shut()'); g.context.close()
    # ---- Sizes, dark, accessibility
    axe = os.environ.get('AXE'); bad = []; wide = []
    for w, h, dark in ((320, 568, False), (402, 874, True)):
        C = Cloud(); g = page(C, dark, w, h); d = f'{w}{"d" if dark else ""}'
        for n, go in (('apps', lambda: g.click('[data-app=ig]')), ('more', lambda: tap(g, '#uNext')), ('less', lambda: (bub(g, 'Football'), tap(g, '#uNext'))), ('bring', lambda: tap(g, '#uNext')), ('wait', lambda: tap(g, '#uAsked')), ('remind', lambda: tap(g, '[data-a=remind]'))):
            go(); shot(g, f's-{n}-{d}'); g.evaluate("document.documentElement.scrollWidth>innerWidth||[...document.querySelectorAll('#panel button,#panel a')].some(b=>{const r=b.getBoundingClientRect();return r.width&&getComputedStyle(b).visibility!='hidden'&&!b.closest('.sheetin')&&(r.right>innerWidth+13||r.bottom>innerHeight+1)})") and wide.append(d + n)
            if axe: g.wait_for_timeout(500); g.add_script_tag(path=axe) if False else g.evaluate(open(axe).read()); bad += [(d, n, v['id'], v['nodes'][0]['html'][:90]) for v in g.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']})")['violations']]
        g.context.close()
    check('Layout', 'Nothing is cut off at 320 and 402 points', [], wide); axe and check('Access', 'No automatic accessibility faults', [], bad)
    check('Privacy', 'Nothing went to a social app', [], [u for u in sent if any(x in u for x in ('instagram', 'tiktok', 'threads'))]); check('All', 'No errors in the console', [], errs[:5]); finish()
