// Writes the sample accounts and the expected answers from the web app's own rules, so the iPhone app is tested against them.
// node ios/Tools/fixtures.mjs          writes both files
// node ios/Tools/fixtures.mjs --check  fails if either is out of date
import fs from 'node:fs'; import {createRequire} from 'node:module';
const root = new URL('../../', import.meta.url), core = createRequire(import.meta.url)(new URL('web/core.js', root).pathname);
const SAMPLE = new Function(fs.readFileSync(new URL('web/sample.js', root), 'utf8') + ';return SAMPLE')();
const cases = [], add = (a, back = false) => { const j = core.judge(a, core.START, {back}); cases.push({a, back, v: j.v, why: j.why, up: j.up || [], down: j.down || [], evidence: core.evidenceOf(a), bulk: core.canBulk(a, core.START, {back})}); };
SAMPLE.forEach(a => add(a));
const topics = [[], ['AI'], ['Gossip'], ['AI', 'Gossip'], ['Food'], ['AI', 'Books'], ['Gossip', 'Drama']];
for (const t of topics) for (const c of [0, 1, 2, 3]) for (const x of [{}, {d: 'queue'}, {d: 'keep'}, {d: 'done'}, {pr: 1}, {pr: 1, d: 'queue'}, {k: 'person'}, {k: 'person', km: 1, pr: 1}, {m: 1}, {s: 'dir'}, {b: 1}]) for (const back of [false, true]) add({p: 'ig', h: 'Case.One', n: 'Case', f: 1, k: 'public', c, t, ...x}, back);
const mixed = SAMPLE.map((a, i) => ({...a, ...(i % 7 === 0 ? {d: 'queue'} : i % 11 === 0 ? {d: 'keep'} : i % 13 === 0 ? {d: 'done'} : i % 5 === 0 ? {pr: 1} : i % 17 === 0 ? {c: 0} : {})}));
const unread = SAMPLE.map((a, i) => i % 2 ? {...a, c: 0} : a);
const pick = n => Object.fromEntries(['fits', 'kept', 'off', 'unsure', 'neutral', 'person', 'unread', 'gone', 'queue', 'pool', 'read', 'enough', 'score'].map(k => [k, n[k]]));
const tallies = [SAMPLE, mixed, unread, []].map(list => ({list, n: pick(core.tally(list, core.START, {}))}));
const files = {'ios/App/Resources/sample.json': {topics: core.TOPICS, weights: core.START, accounts: SAMPLE}, 'ios/Tests/parity.json': {weights: core.START, cases, tallies}};
let bad = 0; for (const [f, v] of Object.entries(files)) { const s = JSON.stringify(v) + '\n', u = new URL(f, root); if (process.argv[2] === '--check') { if (fs.readFileSync(u, 'utf8') !== s) { bad = 1; console.log(f + ' is out of date'); } } else fs.writeFileSync(u, s); }
console.log(cases.length + ' cases, ' + tallies.length + ' totals'); process.exit(bad);
