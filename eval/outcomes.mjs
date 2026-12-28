// Writes each ad's outcome. node eval/outcomes.mjs <repo folder> <test|test2> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
const [,, root, set, out] = process.argv;
const { readOffer } = await import(root + '/src/read.mjs'); const { regexRead } = await import(root + '/eval/regex-reader.mjs');
const { NOMINAL_COUNTRIES: N, hidePercent } = await import(root + '/eval/hide.mjs'); const A = await import(root + '/src/apr.mjs');
const right = (x, t) => x != null && Math.abs(x - t) <= Math.max(0.5, 0.02 * t);
const rows = readFileSync(`${root}/data/${set}.jsonl`, 'utf8').trim().split('\n').map(JSON.parse).map(o => {
  const g = o.g, c = N.has(o.c) ? 'nominal' : 'effective';
  const f = g.seq ? g.seq.flatMap(([n, a]) => Array(n).fill(a)).map((a, k) => ({ t: (k + 1) / A.PER_YEAR[g.f], amount: a })) : g.days ? [{ t: g.days / 365, amount: g.total }] : A.schedule(g.n, A.PER_YEAR[g.f], g.pay, g.last);
  const hand = 100 * A.toConvention(A.effectiveRate(g.p, f), g.days ? 365 / g.days : A.PER_YEAR[g.f], c), x = hidePercent(o.text), r = readOffer(x, { convention: c });
  const warn = ['does not add up', 'range', 'cannot tell'].includes(r.status);
  return { id: o.id, c: o.c, apr: o.apr, hand: Math.round(hand * 100) / 100, got: r.range || r.apr == null ? null : Math.round(r.apr * 100) / 100, status: r.status, right: !r.range && right(r.apr, hand), warn, keyword: right(regexRead(x, c), hand), keywordAnswered: regexRead(x, c) != null, supported: o.apr == null ? null : right(hand, o.apr) };
});
writeFileSync(out, JSON.stringify(rows)); const k = f => rows.filter(f).length;
console.log(set, rows.length, 'right', k(r => r.right), 'no warning', k(r => !r.warn), 'right', k(r => !r.warn && r.right), 'keyword', k(r => r.keyword), 'pub', k(r => r.apr != null), 'supported', k(r => r.supported), 'low', k(r => r.supported === false && r.apr < r.hand), 'high', k(r => r.supported === false && r.apr > r.hand));
