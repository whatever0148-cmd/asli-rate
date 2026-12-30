// Runs the reader on a test set and writes each ad's outcome: eval/outcomes.json, and results.mjs for the page.
// node eval/outcomes.mjs [test set] [--page]
import { readFileSync, writeFileSync } from 'node:fs';
import { readOffer } from '../src/read.mjs'; import { regexRead } from './regex-reader.mjs'; import { NOMINAL_COUNTRIES, hidePercent } from './hide.mjs';
import { effectiveRate, toConvention, schedule, PER_YEAR } from '../src/apr.mjs';
const set = process.argv.slice(2).find(a => !a.startsWith('-')) ?? 'test4', here = p => new URL(p, import.meta.url), two = x => Math.round(x * 100) / 100;
const right = (x, t) => x != null && Math.abs(x - t) <= Math.max(0.5, 0.02 * t);
const rows = readFileSync(here(`../data/${set}.jsonl`), 'utf8').trim().split('\n').map(l => JSON.parse(l)).map(o => {
  const g = o.g, conv = NOMINAL_COUNTRIES.has(o.c) ? 'nominal' : 'effective';
  const flows = g.seq ? g.seq.flatMap(([n, a]) => Array(n).fill(a)).map((a, k) => ({ t: (k + 1) / PER_YEAR[g.f], amount: a })) : g.days ? [{ t: g.days / 365, amount: g.total }] : schedule(g.n, PER_YEAR[g.f], g.pay, g.last);
  const own = 100 * toConvention(effectiveRate(g.p, flows), g.days ? 365 / g.days : PER_YEAR[g.f], conv), text = hidePercent(o.text), r = readOffer(text, { convention: conv }), k = regexRead(text, conv);
  return { id: o.id, country: o.c, published: o.apr, fromItsNumbers: two(own), asliRate: r.range || r.apr == null ? null : two(r.apr), range: r.range?.map(two), says: r.status, warned: ['does not add up', 'range', 'cannot tell'].includes(r.status), right: !r.range && right(r.apr, own), keyword: k == null ? null : two(k), keywordRight: right(k, own) };
});
const n = f => rows.filter(f).length;
console.log(`${set}: ${rows.length} ads. Right ${n(r => r.right)}. No warning ${n(r => !r.warned)}, right ${n(r => !r.warned && r.right)}. Keyword reader right ${n(r => r.keywordRight)}, no answer ${n(r => r.keyword == null)}.`);
if (process.argv.includes('--page')) {
  writeFileSync(here('./outcomes.json'), JSON.stringify(rows, null, 0).replace(/\},\{/g, '},\n{') + '\n');
  const one = r => [r.id, r.right ? 'r' : r.warned ? 'w' : 'x', r.keywordRight ? 'r' : r.keyword == null ? 'w' : 'x', r.published, Math.max(0, r.fromItsNumbers), r.asliRate, r.country, r.warned ? 1 : 0];
  writeFileSync(here('../results.mjs'), `// Made by eval/outcomes.mjs: [ad, our outcome, keyword reader outcome, published APR, APR its numbers give, our answer, country, 1 if we warned]\n// r right, w not right but it warned or gave no answer, x wrong with no warning\nexport default ${JSON.stringify(rows.map(one))};\n`);
}
