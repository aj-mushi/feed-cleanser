"""Turns the public records into small files the phone can search by itself, so no username has to leave it.
Usage: build-directory.py <folder with the downloads> <output folder>
Each record is 7 bytes: 5 of a one-way code for the username, then up to two kinds from kinds.json."""
import collections, gzip, hashlib, json, os, re, sys
SRC, OUT = sys.argv[1], sys.argv[2]; KINDS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kinds.json')))
def rows(f):
    for l in gzip.open(f'{SRC}/{f}.tsv.gz', 'rt').read().split('\n')[1:]:
        p = l.split('\t')
        if len(p) > 1 or p[0]: yield [x.rsplit('/', 1)[1][:-1] if x.startswith('<http') else re.sub(r'^"(.*)"(@[\w-]+)?$', r'\1', x, flags=re.S).replace('\\"', '"') for x in p]
# Adult performers are left out entirely, and so is anything people would not put on a public card.
DROP = re.compile(r'porn|erotic|adult (video|film|model|entertainment)|AV idol|sex |stripper|escort|criminal|murder|terroris|serial killer|victim', re.I)
RULES = [(re.compile(r'(?<![\w-])(?:' + k[2] + r')(?![\w-])', re.I), re.compile(k[3], re.I) if len(k) > 3 else None) for k in KINDS]
def find(text):
    """Kinds in the order the text names them. A longer match at the same place wins."""
    hits = []
    for i, (r, no) in enumerate(RULES):
        for m in r.finditer(text):
            if no and no.search(text): break
            hits.append((m.start(), -(m.end() - m.start()), i)); break
    out, used = [], -1
    for s, n, i in sorted(hits):
        if s >= used: out.append(i); used = s - n
    return out
cache = {}
def label_kinds(l):
    if l not in cache: cache[l] = [i for i in find(l)][:1]
    return cache[l]
names, links = {}, {}
for i, l, s in rows('names'): names[i] = l; links[i] = int(s)
about = {r[0]: r[1] for r in rows('about')}
labels = collections.defaultdict(list)
for p in ('P106', 'P641', 'P31', 'P452', 'P136'):
    n = {a: b for a, b in rows(p + '-names')}
    for f in (p, p + '-x'):
        for i, v in rows(f):
            if v in n and n[v] != 'human' and n[v] not in labels[i]: labels[i].append(n[v])
def kinds(i):
    d = about.get(i, ''); ls = labels.get(i, [])
    if DROP.search(d) or any(DROP.search(x) for x in ls): return None
    votes = collections.Counter(k for x in ls for k in label_kinds(x)); said = find(re.sub(r'\([^)]*\)', '', d))
    generic = {n for n, k in enumerate(KINDS) if k[0] in ('Creator', 'Business', 'Education', 'TV personality', 'Charity', 'Technology')}
    order = said + [k for k, _ in votes.most_common() if k not in said]
    strong = [k for k in order if k not in generic] or order
    # The description leads. A second kind counts only when the record also states it, and it is not vague.
    out = strong[:1] + [k for k in strong[1:] if (k in votes and k in said) and KINDS[k][1] != KINDS[strong[0]][1]][:1]
    return out
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); memo = {}; stats = {}
    for p in ('ig', 'tt', 'th', 'x'):
        rec = {}
        for i, h in rows(p):
            h = h.lower().strip().lstrip('@')
            if not re.fullmatch(r'[a-z0-9_.]{1,30}', h): continue
            if i not in memo: memo[i] = kinds(i)
            k = memo[i]
            if not k: continue
            key = hashlib.sha256((('ig' if p == 'th' else p) + ':' + h).encode()).digest()[:5]
            if key not in rec or links.get(i, 0) > rec[key][1]: rec[key] = (k, links.get(i, 0), names.get(i, ''))
        with open(f'{OUT}/{p}.bin', 'wb') as f:
            for key in sorted(rec): k = rec[key][0]; f.write(key + bytes([k[0], k[1] if len(k) > 1 else 255]))
        stats[p] = len(rec); json.dump({k.hex(): v for k, v in rec.items()}, open(f'/tmp/rec-{p}.json', 'w'))
    json.dump({'kinds': [[k[0], k[1]] for k in KINDS], 'count': stats, 'source': 'Wikidata, CC0'}, open(f'{OUT}/kinds.json', 'w'), separators=(',', ':')); print(stats)
