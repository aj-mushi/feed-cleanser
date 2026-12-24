"""Shared parts of the browser journeys: a stand-in for Supabase, invented accounts and a result list."""
import base64, functools, http.server, io, json, os, sys, threading, time, zipfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WEB, OLD, SHOTS = ROOT + '/web', (sys.argv[1] if len(sys.argv) > 1 else ''), os.environ.get('SHOTS', '')
def serve(folder):
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *a, **k): super().__init__(*a, directory=folder, **k)
        def log_message(s, *a): pass
        # The page's policy names the real database. The tests use a stand-in address, so it is swapped here and nowhere else.
        def do_GET(s):
            # The offline copy asks for this file itself, so it gets the stand-in address too. No test can reach the real database.
            if s.path.split('?')[0].endswith('/config.js'): b = b"window.FEED_CLEANSER={url:'https://demo.supabase.co',key:'k'}"; s.send_response(200); s.send_header('Content-Type', 'text/javascript'); s.send_header('Content-Length', str(len(b))); s.end_headers(); return s.wfile.write(b)
            at = s.path.split('?')[0].split('#')[0]
            if at not in ('/', '/index.html') and not at.endswith('/new/'): return super().do_GET()
            b = open(folder + ('/new' if at.endswith('/new/') else '') + '/index.html', encoding='utf8').read().replace('bwntobiodvymjtawudmu', 'demo').encode(); s.send_response(200); s.send_header('Content-Type', 'text/html; charset=utf-8'); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
        def end_headers(s): s.send_header('Cache-Control', 'no-store'); super().end_headers()
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=s.serve_forever, daemon=True).start(); return 'http://127.0.0.1:%d/' % s.server_port
b64 = lambda o: base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
USER = {'id': '00000000-0000-0000-0000-00000000000a', 'aud': 'authenticated', 'role': 'authenticated', 'email': 'sample@example.com', 'user_metadata': {'full_name': 'Sample Person'}, 'app_metadata': {}, 'created_at': '2026-01-01T00:00:00Z'}
SESSION = {'access_token': b64({'alg': 'HS256', 'typ': 'JWT'}) + '.' + b64({'sub': USER['id'], 'exp': int(time.time()) + 36000, 'role': 'authenticated'}) + '.sig', 'token_type': 'bearer', 'expires_in': 36000, 'expires_at': int(time.time()) + 36000, 'refresh_token': 'r', 'user': USER}
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*'}
class Cloud:
    def __init__(s, docs=None): s.down = False; s.db = {k: (v, '2026-12-20T00:00:00+00:00') for k, v in (docs or {}).items()}; s.n = 0; s.ai = []; s.answer = lambda rows: []
    def rows(s): return {a['p'] + ':' + a['h']: a for k, v in s.db.items() if k[0] == 'a' for a in v[0]['rows'] if 'h' in a}
    def __call__(s, r):
        if s.down: return r.abort('internetdisconnected')
        q = r.request; u, m = q.url, q.method; out = lambda x, c=200: r.fulfill(status=c, headers={**CORS, 'content-type': 'application/json'}, body=json.dumps(x))
        if m == 'OPTIONS': return r.fulfill(status=204, headers=CORS)
        if '/auth/v1/settings' in u: return out({'external': {'google': False}})
        if '/auth/v1/otp' in u: return out({})
        if '/auth/v1/logout' in u: return r.fulfill(status=204, headers=CORS)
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
    return n % 32 + (32 if i.startswith('yt:') else 0)
def workspace(rows, **me):
    d = {'a%d' % i: {'rows': []} for i in range(64)}
    for a in rows: d['a%d' % bucket(a['p'] + ':' + a['h'].lower())]['rows'].append(a)
    d['me'] = {'taste': {'w': {'AI': 1, 'Technology': 1, 'Gossip': -1}, 'custom': []}, 'counts': {}, 'sugs': [], 'demo': False, 'look': {'name': '', 'theme': 'light'}, 'points': [{'id': 'p0', 'at': int(time.time() * 1000), 'why': 'x', 'n': 0, 'parts': 0}], 'skip': [], **me}; return d
def open_tab(g, k):
    # + opens a fan of the chosen apps. Here the first one is tapped; the platform row on Import then switches.
    g.click(f'#tabs [data-k={k}]')
    if k == 'import': g.wait_for_timeout(700); g.locator('.fan [data-fan]').first.click(); g.wait_for_timeout(300)
R = []
def check(task, what, want, got): R.append((task, what, want, got, want == got)); print(('PASS ' if want == got else 'FAIL ') + task, what, '' if want == got else f'\n   expected {want!r}\n   actual   {got!r}')
igrow = lambda h: {'title': '', 'string_list_data': [{'href': 'https://www.instagram.com/' + h, 'value': h, 'timestamp': 1}]}
def export(parts):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        for n, t in parts.items(): z.writestr('connections/followers_and_following/' + n, json.dumps(t))
    return {'name': 'instagram-export.zip', 'mimeType': 'application/zip', 'buffer': b.getvalue()}
def finish():
    bad = [r for r in R if not r[4]]; print(f'\n{len(R) - len(bad)} passed, {len(bad)} failed'); os.environ.get('REPORT') and json.dump(R, open(os.environ['REPORT'], 'w'), ensure_ascii=False, indent=1, default=list); sys.exit(bool(bad))
row = lambda h, p='ig', **x: {'p': p, 'h': h, 'n': x.pop('n', h), 'f': 1, 'at': 1, **x}
pub = dict(k='public', g='', r='', y='')
