"""Verified accounts to suggest, by topic: Tanzanian ones first, then the best known. Names and usernames are public records.
Usage: build-picks.py <folder with the downloads> <output file>"""
import collections, importlib.util, json, os, re, sys
here = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location('d', here + '/build-directory.py'); d = importlib.util.module_from_spec(spec); sys.argv = ['x', sys.argv[1], sys.argv[2]]; spec.loader.exec_module(d)
hand = collections.defaultdict(dict)
for p in ('ig', 'tt', 'th', 'x'):
    for i, h in d.rows(p):
        h = h.strip().lstrip('@')
        if re.fullmatch(r'[A-Za-z0-9_.]{2,30}', h): hand[i].setdefault(p, []).append(h)
gone = {r[0] for r in d.rows('gone')}; tz = {r[0] for r in d.rows('tz')}; topics = collections.defaultdict(list)
# Several usernames for one place on one platform mean the record does not say which is the main one.
clean = lambda i: {p: v[0] for p, v in hand[i].items() if len(v) == 1}
SKIP = re.compile(r'^(\w+ ){0,3}(city|town|village|municipality|country|capital|state|county|province|commune)\b|died|\(\d{4}[–-]\d{4}\)|former (country|state)', re.I)
for i in hand:
    s = d.links.get(i, 0)
    if s < 12 and i not in tz or i in gone: continue
    k = d.kinds(i); about = d.about.get(i, '')
    if not k or i not in d.names or SKIP.search(about) and i not in tz: continue
    # Leaders and officials appear only when someone asks for Politics.
    if d.KINDS[k[0]][1] != 'Politics' and any(re.search(r'politician|head of state|minister|supreme leader|president of|diplomat', x, re.I) for x in d.labels.get(i, []) + [about]): continue
    t = [d.KINDS[x][1] for x in k if d.KINDS[x][1]]; c = clean(i)
    if t and c: topics[t[0]].append((i in tz, s, {'n': d.names[i][:60], 'y': about[:90], 't': t, 'z': int(i in tz), **c}))
out = []
for t, l in topics.items():
    l.sort(key=lambda x: (-x[0], -x[1])); z = [x[2] for x in l if x[0]][:40]; out += z + [x[2] for x in l if not x[0]][:60]
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'accounts;', {t: len(l) for t, l in topics.items()}); print('Tanzanian:', sum(x['z'] for x in out)); print([x['n'] + ' (' + x['t'][0] + ')' for x in out if x['z']][:60])
for t in ('Football', 'AI', 'Technology', 'Books', 'Music'): print(t, [x['n'] for x in out if x['t'][0] == t and not x['z']][:14])
