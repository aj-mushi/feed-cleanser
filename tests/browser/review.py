"""What two outside reviews found, so it does not come back: the welcome, target mix without signing in, reasons on the cards,
honest guesses, and changing the language without losing the samples. Run: python3 tests/browser/review.py"""
from kit import *
with sync_playwright() as p:
    B = getattr(p, os.environ.get('ENGINE', 'chromium')).launch(); errs = []; URL = serve(WEB)
    def page(w=390, h=844, cloud=None):
        g = B.new_context(viewport={'width': w, 'height': h}, service_workers='block', has_touch=True, is_mobile=True).new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.route('https://demo.supabase.co/**', cloud or Cloud()); g.goto(URL); g.wait_for_timeout(900); return g
    tx = lambda g, s: ' '.join(g.inner_text(s).split()); tap = lambda g, s, ms=600: (g.locator(s).locator('visible=true').first.click(), g.wait_for_timeout(ms))
    for w, h in ((390, 844), (320, 568)):
        g = page(w, h); t = tx(g, '#gate'); check('Welcome', f'Says what it is, who decides and what is saved, {w}', [True] * 4, [x in t for x in ('Checks who you follow', 'nothing is unfollowed for you', 'AI reading is optional', 'Try it with sample accounts')]); check('Welcome', f'All of it is on the first screen, {w}', True, g.evaluate("[...document.querySelectorAll('#gate h1,#gate p,#gate button')].filter(e=>e.offsetParent).every(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight})")); g.context.close()
    g = page(); tap(g, '#gLook', 1800); check('Home', 'The score is about accounts, and bubbles say more than a colour', [True, True], ['of these sample accounts fit you' in tx(g, '#hTop'), g.locator('[data-b="t:Gossip"]').get_attribute('aria-label').endswith('off-topic')])
    # Resting bubbles
    f = "homeField.list.map(b=>[Math.round(b.x),Math.round(b.y)])"; g.wait_for_timeout(9500); a = g.evaluate(f); g.wait_for_timeout(1200); check('Home', 'Bubbles come to rest', a, g.evaluate(f))
    # Target mix with samples
    tap(g, '#tabs [data-k=insights]'); tap(g, '[data-a=mix]'); g.fill('[data-mix="AI"]', '0'); g.wait_for_timeout(100); g.locator('[data-a=mixrest]').count() and tap(g, '[data-a=mixrest]'); tap(g, '[data-a=mixset]', 900); check('Insights', 'A target mix can be tried without signing in', 1, g.locator('.mix').count()); t = tx(g, '.kn'); check('Insights', 'What the AI read is not called confirmed', [False, True], ['confirmed' in t.lower(), 'have a clear topic' in t])
    # Five decisions and one undo
    tap(g, '#tabs [data-k=clean]'); check('Clean', 'Review starts from a button that says so', 'Start', tx(g, '[data-a=start]')); tap(g, '[data-a=start]', 900); check('Clean', 'The card says why, and where that comes from', [True, True], ['You want less Gossip' in tx(g, '.card.top'), 'AI suggestion' in tx(g, '.card.top')]); check('Clean', 'Queue and Protect are explained the first time', True, 'unfollow later' in tx(g, '.hint'))
    tree = g.locator('#panel').aria_snapshot(); check('Clean', 'Only the current card is exposed to a screen reader', [True, False], ['Tea Spill' in tree, 'Who Dated Who' in tree])
    for _ in range(5): g.click('[data-m=queue]'); g.wait_for_timeout(500)
    g.click('#sUndo'); g.wait_for_timeout(500); tap(g, '[data-a=shutpanel]', 800); g.evaluate("sugs.push({p:'ig',h:'x.y',n:'X',y:'',t:['AI'],s:'plan'});0"); pile = lambda: [g.evaluate("groups('all').queue.length"), g.evaluate('pendingList().length'), g.evaluate('planned().length'), g.evaluate('!!taste.mix')]; was = pile(); check('Clean', 'Five queued, one taken back', 4, was[0])
    # Language
    g.evaluate('profile()'); g.wait_for_timeout(500); check('Profile', 'Visitors are not offered the earlier app', 0, g.locator('a[href="classic.html"]').count()); tap(g, '[data-a=lang][data-k=sw]', 2500); check('Language', 'Changing it keeps every choice made with the samples', [was, 'Safisha', False], [pile(), tx(g, '#tabs [data-k=clean] span'), g.locator('#gate').is_visible()]); check('Language', 'Programming is never tax or rent', ['Programu', 'Uandishi wa programu'], g.evaluate("[tr('Code'),tr('Programming')]"))
    g.context.close(); g = page(); tap(g, '[data-lang=sw]', 1500); check('Language', 'The privacy page is in Swahili too', 'privacy-sw.html', g.get_attribute('#gPriv', 'href')); g.goto(URL + 'privacy-sw.html'); check('Language', 'And opens', 'Faragha yako', tx(g, 'h1')); g.context.close()
    # Sort
    g = page(); tap(g, '#gLook', 1800); g.evaluate('sortPanel()'); g.wait_for_timeout(1200); check('Sort', 'A guess looks and reads like a guess', [True, 1, True], ['guesses from the name' in tx(g, '#sBody'), g.locator('.bub.maybe').count(), g.locator('.bub.maybe').first.get_attribute('aria-label').endswith('a guess')]); g.evaluate("closePanel()"); g.wait_for_timeout(700); g.evaluate("gap('AI')"); g.wait_for_timeout(900); check('Discover', 'A suggestion says why', True, 'You want more AI' in tx(g, '.card.top')); g.context.close()
    check('All', 'No page errors', [], errs[:5]); finish()
