// node eval/run.mjs [dev|test|test2|test3|test4] [--show]
import { readFileSync, writeFileSync } from 'node:fs';
import { readOffer } from '../src/read.mjs';
import { regexRead } from './regex-reader.mjs';
import { effectiveRate, toConvention, schedule, backOfEnvelope, PER_YEAR } from '../src/apr.mjs';
import { NOMINAL_COUNTRIES, hideApr, hidePercent } from './hide.mjs';
const set = process.argv.slice(2).find(a => !a.startsWith('-')) ?? 'test4', show = process.argv.includes('--show');
const all = readFileSync(new URL(`../data/${set}.jsonl`, import.meta.url), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const rows = all.filter(o => !o.skip);

// Right = within half a percentage point, or within 2% of the figure for very high rates. Fixed before the test ads were collected.
export const right = (x, truth) => x != null && Math.abs(x - truth) <= Math.max(0.5, 0.02 * truth);
const gold = o => {
  const g = o.g, conv = NOMINAL_COUNTRIES.has(o.c) ? 'nominal' : 'effective';
  const steps = g.seq?.flatMap(([n, a]) => Array(n).fill(a)); // payments that change part-way
  const flows = steps ? steps.map((a, k) => ({ t: (k + 1) / PER_YEAR[g.f], amount: a })) : g.days ? [{ t: g.days / 365, amount: g.total }] : schedule(g.n, PER_YEAR[g.f], g.pay, g.last);
  const per = g.days ? 365 / g.days : PER_YEAR[g.f];
  const paid = flows.reduce((s, f) => s + f.amount, 0);
  return { apr: 100 * toConvention(effectiveRate(g.p, flows), per, conv), env: 100 * backOfEnvelope(g.p, paid, flows[flows.length - 1].t), conv };
};
const med = a => { const s = a.filter(x => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const wilson = (k, n) => { const z = 1.96, p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)); return [100 * (c - h) / d, 100 * (c + h) / d].map(x => Math.round(x)); };
const methods = {
  'Back of the envelope (perfect reading)': o => o.gold.env,
  'Keyword reader': (o, x) => regexRead(x, o.gold.conv),
  'Number reader, no money check': (o, x) => { const r = readOffer(x, { convention: o.gold.conv, useMoney: false }); return r.range ? null : r.apr; },
  'Asli Rate': (o, x) => { const r = readOffer(x, { convention: o.gold.conv }); return r.range ? null : r.apr; },
};
for (const o of rows) o.gold = gold(o);
const report = { set, offers: rows.length, sources: new Set(rows.map(o => new URL(o.src).host)).size, countries: [...new Set(rows.map(o => o.c))], results: [] };

function table(name, subset, hide, truth) {
  const lines = [];
  for (const [m, f] of Object.entries(methods)) {
    const out = subset.map(o => f(o, hide(o.text))), k = out.filter((x, i) => right(x, truth(subset[i]))).length;
    const errs = out.map((x, i) => (x == null ? null : Math.abs(x - truth(subset[i]))));
    lines.push({ method: m, right: k, of: subset.length, pct: Math.round(100 * k / subset.length), ci: wilson(k, subset.length), noAnswer: out.filter(x => x == null).length, medianErrorPoints: med(errs) == null ? null : Number(med(errs).toFixed(2)) });
  }
  report.results.push({ name, lines });
  console.log(`\n${name} (${subset.length} offers)`);
  console.table(lines.map(l => ({ method: l.method, right: `${l.right}/${l.of} (${l.pct}%)`, '95% range': l.ci.join(' to ') + '%', 'no answer': l.noAnswer, 'median miss (points)': l.medianErrorPoints })));
}
const money = rows.filter(o => !o.needsPct), pub = o => o.apr;
const supported = money.filter(o => o.apr != null && right(o.gold.apr, o.apr));
report.publishedSupported = { of: money.filter(o => o.apr != null).length, k: supported.length };
table('A. Every % hidden. Truth = the APR the lender publishes', supported, hidePercent, pub);
table('B. Every % hidden. Truth = APR worked out from the offer\'s own numbers', money, hidePercent, o => o.gold.apr);
table('C. Only the APR hidden. Truth = the APR the lender publishes', rows.filter(o => o.apr != null), hideApr, pub);
console.log(`\nPublished APRs that their own numbers support: ${supported.length} of ${report.publishedSupported.of}`);
const inRange = money.map(o => [o, readOffer(hidePercent(o.text), { convention: o.gold.conv })]).filter(([, r]) => r.range);
report.ranges = { given: inRange.length, holdTruth: inRange.filter(([o, r]) => o.gold.apr >= r.range[0] - 0.5 && o.gold.apr <= r.range[1] + 0.5).length };
console.log(`Range given instead of one number: ${report.ranges.given}, holding the hand answer: ${report.ranges.holdTruth}`);
const st = {};
for (const o of money) { const r = readOffer(hidePercent(o.text), { convention: o.gold.conv }); (st[r.status] ??= [0, 0])[1]++; if (right(r.apr, o.gold.apr) && !r.range) st[r.status][0]++; }
report.byStatus = st; console.log('\nRight, by what the app says about its own answer:', JSON.stringify(st));
if (show) for (const o of rows) {
  const r = readOffer(hidePercent(o.text), { convention: o.gold.conv }), ok = right(r.apr, o.gold.apr), sup = o.apr == null || right(o.gold.apr, o.apr);
  if (!ok || !sup) console.log(`${ok ? 'pub ' : 'MISS'} ${o.id} published ${o.apr} by hand ${o.gold.apr.toFixed(2)} got ${r.apr?.toFixed(2)} [${r.status}] ${r.numbers.filter(n => n.role !== 'OTHER').map(n => n.role + '=' + n.value).join(' ')} ${o.needsPct ? '(needs %)' : ''}`);
}
if (process.argv.includes('--save')) writeFileSync(new URL(`./results-${set}.json`, import.meta.url), JSON.stringify(report, null, 1));
