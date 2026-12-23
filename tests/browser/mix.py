"""Target mix, trends, and reports of accounts that do not exist. Chromium at phone size with a stand-in for Supabase
and invented accounts. Run: python3 tests/browser/mix.py"""
from kit import *
DAY = 86400000; NOW = int(time.time() * 1000)
key = lambda n: time.strftime('%Y-%m-%d', time.gmtime((NOW - n * DAY) / 1000 + 10800))
with sync_playwright() as p:
    B = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(); errs = []; URL = serve(WEB)
    def page(cloud, dark=False, w=402, h=874):
        c = B.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, service_workers='block', has_touch=True, is_mobile=True, color_scheme='dark' if dark else 'light', timezone_id='Africa/Dar_es_Salaam'); g = c.new_page()
        g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' and 'websocket' not in m.text.lower() else None)
        g.route('**/config.js', lambda r: r.fulfill(content_type='text/javascript', body="window.FEED_CLEANSER={url:'https://demo.supabase.co',key:'k'}")); g.route('https://demo.supabase.co/**', cloud)
        g.goto(URL + 'new/'); g.wait_for_timeout(700); g.fill('#gEmail', 'sample@example.com'); g.click('#gSend'); g.wait_for_timeout(250); g.fill('#gDigits', '123456'); g.click('#gCheck'); g.wait_for_timeout(1900); return g
    tab = lambda g, k: (g.click(f'#tabs [data-k={k}]'), g.wait_for_timeout(700)); tx = lambda g, s: ' '.join(g.inner_text(s).split())
    tap = lambda g, s, ms=600: (g.locator(s).locator('visible=true').first.click(), g.wait_for_timeout(ms))
    def shot(g, n):
        if SHOTS: g.wait_for_timeout(700); g.screenshot(path=f'{SHOTS}/{n}.png')
    me = lambda C: C.db['me'][0]['taste']
    # 25 accounts with a clear topic: 2 AI only, 2 AI and Music (half each) = 3 of 25 = 12% AI. The person, the unclear one and the queued one do not count.
    rows = [row(f'ai{i}', t=['AI'], c=3, **pub) for i in range(2)] + [row(f'both{i}', t=['AI', 'Music'], c=3, **pub) for i in range(2)] + [row(f'mu{i}', t=['Music'], c=3, **pub) for i in range(9)] + [row(f'go{i}', t=['Gossip'], c=3, **pub) for i in range(12)] + [row('friend', k='person', c=3, t=[]), row('dunno', t=[], c=1, **pub), row('queued', t=['AI'], c=3, d='queue', **pub)]
    new = lambda: json.loads(json.dumps(rows))
    C = Cloud(workspace(new())); me(C).update(w={'AI': 1, 'Music': 1, 'Gossip': -1}); g = page(C); tab(g, 'insights'); tap(g, '[data-a=mix]'); shot(g, 'm1-set')
    put = lambda t, v: (g.fill(f'[data-mix="{t}"]', str(v)), g.wait_for_timeout(80)); check('Mix', 'Starts at 100 with your own topics', [True, ['AI', 'Music', 'Everything else']], ['100% in total' in tx(g, '#mixSum'), [x.get_attribute('data-mix') for x in g.locator('[data-mix]').all()]])
    out = []
    for v in (39, 41, 40): put('AI', 20); put('Music', 40); put('Everything else', v); out.append(g.is_disabled('#mixOk'))
    check('Mix', '99% and 101% are refused, 100% is accepted', [True, True, False], out); put('AI', 0); put('Music', 0); put('Everything else', 100); check('Mix', 'At least one topic is needed', True, g.is_disabled('#mixOk')); put('AI', 20); put('Music', 40); put('Everything else', 0); tap(g, '[data-a=mixrest]'); check('Mix', 'The rest can go to everything else', '40', g.input_value('[data-mix="Everything else"]')); tap(g, '[data-a=mixset]', 1500)
    check('Mix', 'Saved', {'AI': 20, 'Music': 40, 'Everything else': 40}, me(C)['mix']); t = tx(g, '.mix'); shot(g, 'm2-mix'); check('Mix', 'AI is 12% of a 20% target, 8 points short', True, 'AI 12% of 20% 8 points short' in t); check('Mix', 'Two topics count half each: Music is 40%', True, 'Music 40% of 40% On target' in t); check('Mix', 'Says how many accounts, and that it is only who you follow', True, 'From 25 accounts' in t and 'not what the apps show you' in t)
    tap(g, '[data-a=mixgo][data-k=AI]', 1200); check('Mix', 'A gap leads to matching suggestions', 'AI', tx(g, '#panel h1')); tap(g, '[data-a=shutpanel]', 800)
    tab(g, 'insights'); tap(g, '.mix [data-a=mix]'); tap(g, '[data-a=mixadd]'); check('Mix', 'Another topic can be added', 4, g.locator('[data-mix]').count()); tap(g, '[data-a=mixoff]', 1300); check('Mix', 'And the target removed', None, me(C).get('mix')); g.context.close()
    # ---- Trends
    C = Cloud(workspace(new())); me(C).update(w={'AI': 1, 'Music': 1, 'Gossip': -1}); g = page(C); g.wait_for_timeout(900); check('Trends', 'Today is noted once, with score and total', [[me(C)['days'][key(0)][0] is not None, me(C)['days'][key(0)][1]]], [[True, 28]]); n0 = C.n; g.evaluate('keepDay()'); g.wait_for_timeout(900); check('Trends', 'Not saved again when nothing changed', n0, C.n); tab(g, 'insights'); tap(g, '[data-a=trends]'); shot(g, 'm3-one'); check('Trends', 'One reading asks for another instead of drawing', [True, 0], ['Another one will start the line' in tx(g, '#dlg'), g.locator('.tr svg').count()]); g.context.close()
    R2 = new(); R2[-1]['d'] = ''
    for k, a in enumerate(R2[13:16]): a.update(d='done', at2=NOW - 1000, **({'ok': 1, 'f': 0} if k == 0 else {}))
    R2[16].update(d='done', at2=NOW - 70 * DAY); C = Cloud(workspace(R2)); me(C).update(w={'AI': 1, 'Music': 1, 'Gossip': -1}, days={key(25): [31, 60], key(12): [36, 55], key(11): [40, 50], key(3): [44, 40], key(1): [None, 30]}); C.db['me'][0]['counts'] = {'ig': [{'at': NOW - 26 * DAY, 'fol': 1240, 'folAt': NOW - 26 * DAY, 'folSrc': 'Typed'}, {'at': NOW - 4 * DAY, 'fol': 1154, 'folAt': NOW - 4 * DAY, 'folSrc': 'Typed'}]}
    g = page(C); g.wait_for_timeout(700); tab(g, 'insights'); tap(g, '[data-a=trends]'); shot(g, 'm4-trends'); t = tx(g, '#dlg'); check('Trends', 'Following shows the measured change', True, '1,154 −86' in t); tb = g.locator('.tr').first.locator('tr'); check('Trends', 'Missing days are left out, never zero', [5, False], [tb.count(), any(x.endswith(' 0%') or 'null' in x for x in g.locator('.tr').first.locator('table').all_inner_texts())]); check('Trends', 'Long gaps are dashed', 3, g.locator('.tr').first.locator('[stroke-dasharray]').count())
    s = g.locator('.tr svg').first.bounding_box(); g.mouse.move(s['x'] + 8, s['y'] + 40); g.wait_for_timeout(100); check('Trends', 'Touching the line names the reading', True, '31%' in tx(g, '.trt'))
    check('Trends', 'The month counts only this month', True, 'Unfollowed, as you told the app 3' in t and 'Confirmed by a later list 1' in t); tap(g, '[data-a=range][data-k="7"]'); check('Trends', 'Seven days shows only those', 2, g.locator('.tr').first.locator('tr').count()); tap(g, '[data-a=range][data-k="1"]'); check('Trends', '24 hours says there is no reading of the total', True, 'The latest is 1,154' in tx(g, '#dlg')); shot(g, 'm5-day')
    g.evaluate('shut()'); g.wait_for_timeout(400); g.evaluate("decide(['ig:go1'],'queue','x')"); g.wait_for_timeout(300); g.evaluate('trendSheet(30)'); g.wait_for_timeout(500); check('Trends', 'Taking a decision back lowers the month', True, 'Unfollowed, as you told the app 2' in tx(g, '#dlg')); g.context.close()
    # ---- Reports
    tip = lambda h: {'p': 'ig', 'h': h, 'n': h, 'y': 'Why', 't': ['AI'], 'at': 1}; C = Cloud(workspace([row('ai_one', t=['AI'], c=3, **pub)], sugs=[tip('made.up')])); g = page(C); tab(g, 'discover'); g.locator('[data-b="g:AI"]').first.evaluate('b=>b.click()'); g.wait_for_timeout(900); g.evaluate("window.open=()=>{}"); g.click('[data-m=open]'); g.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); g.wait_for_timeout(900); n = len(C.ai); tap(g, '[data-a=notfound]', 1200); check('Reports', 'Sends the platform and username, nothing else', {'p': 'ig', 'h': 'made.up'}, C.ai[n]); g.context.close()
    axe = os.environ.get('AXE'); bad = []; wide = []
    for w, h, dark in ((320, 568, False), (402, 874, True)):
        C = Cloud(workspace(json.loads(json.dumps(R2)))); me(C).update(w={'AI': 1, 'Music': 1, 'Gossip': -1}, mix={'AI': 20, 'Music': 40, 'Everything else': 40}, days={key(25): [31, 60], key(12): [36, 55], key(3): [44, 40]}); C.db['me'][0]['look'] = {'name': '', 'theme': 'dark' if dark else 'light'}; g = page(C, dark, w, h); tab(g, 'insights'); d = f'{w}{"d" if dark else ""}'
        for n, go in (('ins', lambda: None), ('set', lambda: g.evaluate('mixSheet()')), ('trend', lambda: g.evaluate('trendSheet(30)'))):
            go(); g.wait_for_timeout(500); shot(g, f'm-{n}-{d}'); g.evaluate("(()=>{const e=$('dlg').open?$('dlg'):$('insights');return e.scrollWidth>e.clientWidth})()") and wide.append(d + n)
            if axe: g.evaluate(open(axe).read()); bad += [(d, n, v['id'], v['nodes'][0]['html'][:90]) for v in g.evaluate("axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa']})")['violations']]
        g.context.close()
    check('Layout', 'Nothing is cut off at 320 and 402 points', [], wide); axe and check('Access', 'No automatic accessibility faults', [], bad); check('All', 'No errors in the console', [], errs[:5]); finish()
