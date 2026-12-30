// Checks the page's files without a browser. Run: node --test
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync, readdirSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { readOffer, readWithRoles } from '../src/read.mjs';
import results from '../results.mjs';
const file = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), html = file('index.html'), js = file('app.js'), css = file('styles.css');
const tags = html.replace(/<!--[\s\S]*?-->/g, '').match(/<[a-z][^>]*>/gi), attr = (t, a) => t.match(new RegExp(`\\s${a}="([^"]*)"`, 'i'))?.[1];
const ids = tags.map(t => attr(t, 'id')).filter(Boolean);
const samples = Function(`return ${js.match(/const SAMPLES = (\[[\s\S]*?\n\]);/)[1]}`)();

test('every id app.js looks up is in index.html, once', () => {
  const used = new Set([...js.matchAll(/\$\('([\w-]+)'\)|dots\('([\w-]+)'/g)].map(m => m[1] ?? m[2]));
  assert.ok(js.includes("$('slot' + i)")); used.delete('slot'); used.add('slot0').add('slot1');
  assert.ok(used.size > 15, 'found too few ids, has $() been renamed?');
  for (const id of used) assert.equal(ids.filter(x => x === id).length, 1, `id "${id}"`);
  assert.equal(new Set(ids).size, ids.length, 'an id is used twice');
});

test('labels, page links and aria ids point at something', () => {
  const need = tags.flatMap(t => [attr(t, 'for'), attr(t, 'aria-controls'), attr(t, 'aria-labelledby'), attr(t, 'href')?.match(/^#(.+)/)?.[1]]).filter(Boolean);
  assert.ok(need.length > 5);
  for (const id of need) assert.ok(ids.includes(id), `nothing has the id "${id}"`);
  for (const t of tags.filter(t => /^<(select|textarea|input)\b/.test(t))) assert.ok(tags.some(l => attr(l, 'for') === attr(t, 'id')), `no label for ${t}`);
});

test('nothing is loaded from another site', () => {
  for (const t of tags.filter(t => !/^<(a|meta)\b/i.test(t))) for (const a of ['src', 'href', 'srcset', 'action', 'data', 'poster']) assert.doesNotMatch(attr(t, a) ?? '', /^\s*(https?:)?\/\//i, t);
  assert.doesNotMatch(css, /@import|url\(\s*['"]?(https?:)?\/\//i);
  for (const f of ['app.js', ...readdirSync(new URL('../src/', import.meta.url)).filter(f => f.endsWith('.mjs')).map(f => 'src/' + f)]) {
    assert.doesNotMatch(file(f), /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|importScripts/, f);
    assert.doesNotMatch(file(f), /(?:from|import)\s*\(?\s*['"`]https?:/, f);
  }
});

test('every file the page asks for exists, and every module has a preload', () => {
  const local = tags.filter(t => !/^<a\b/i.test(t)).flatMap(t => [attr(t, 'src'), attr(t, 'href')]).filter(x => x && !x.startsWith('#'));
  for (const f of local) assert.ok(existsSync(fileURLToPath(new URL('../' + f, import.meta.url))), f);
  const seen = new Set(), walk = f => { if (seen.has(f)) return; seen.add(f); for (const m of file(f).matchAll(/^import .*?from '(\.[^']+)'/gm)) walk(new URL(m[1], 'file:///' + f).pathname.slice(1)); };
  walk('app.js');
  const pre = tags.filter(t => attr(t, 'rel') === 'modulepreload').map(t => attr(t, 'href'));
  assert.deepEqual([...pre].sort(), [...seen].sort());
});

test('phone and accessibility basics are still there', () => {
  assert.match(html, /<html lang="en">/); assert.match(html, /name="viewport"/); assert.doesNotMatch(html, /user-scalable=no|maximum-scale/);
  assert.match(html, /name="theme-color"/); assert.match(html, /property="og:title"/); assert.match(html, /property="og:description"/); assert.match(html, /<noscript><p/);
  assert.match(html, /class="skip"/); assert.match(css, /prefers-reduced-motion/);
  assert.equal(tags.filter(t => /aria-live|role="(status|alert)"/.test(t)).length, 1, 'only the short status line should be read out');
});

// What each sample should show. A new sample has to be added here too.
const WANT = {
  'A loan app with a processing fee': r => r.versus === 'lender lower' && r.apr > 50 && r.apr < 65,
  'A text from a loan app': r => r.terms.inHand === 17000 && r.apr > 450 && r.apr < 480,
  'A payday loan': r => Math.abs(r.apr - 15 / 100 * 365 / 14 * 100) < 1,
  '“2% a month” from a shop': r => r.status === 'adds up' && r.apr > 35 && r.apr < 48,
  'A rate that skips one word': r => r.range && Math.abs(r.range[0] - 14) < 0.1 && r.range[1] > 23 && r.range[1] < 26,
  'A car with a big last payment': r => r.status === 'adds up' && r.versus === 'agrees',
  'An ad whose total is off': r => r.status === 'does not add up' && r.versus === 'lender lower',
  'An ad that says nothing': r => r.apr === null && r.ask.length === 3,
};
for (const [name, text] of samples) test(`sample offer: ${name}`, () => {
  const r = readOffer(text), want = WANT[name];
  assert.ok(want, 'no expected result for this sample'); assert.ok(want(r), JSON.stringify({ apr: r.apr, range: r.range, status: r.status, versus: r.versus, ask: r.ask }));
  assert.ok(r.apr === null || (Number.isFinite(r.apr) && r.repaid > r.terms.inHand && r.years > 0));
  for (const n of r.numbers) for (const [s, e] of n.spans) assert.ok(s >= 0 && e > s && e <= text.length);
  const same = readWithRoles(text, r.numbers.map(n => n.role)); // pressing a number and changing nothing must not move the rate
  assert.equal(same.apr === null, r.apr === null); if (r.apr !== null) assert.ok(Math.abs(same.apr - r.apr) < 0.01);
});

test('every number type and role has a plain name on the page', async () => {
  const { ROLES } = await import('../src/roles.mjs'), names = Function(`return ${js.match(/const NAMES = (\{[^}]*\})/)[1]}`)();
  for (const k of Object.values(ROLES).flat()) assert.ok(names[k], k);
});

test('test results have the shape the charts expect', () => {
  assert.ok(results.length > 0);
  const places = Function(`return ${js.match(/PLACE = (\{[^}]*\})/)[1]}`)();
  for (const x of results) { assert.match(x[1], /^[rwx]$/); assert.match(x[2], /^[rwx]$/); assert.ok(x[3] === null || Number.isFinite(x[3])); assert.ok(Number.isFinite(x[4])); assert.ok(x[5] === null || Number.isFinite(x[5])); assert.ok(places[x[6]], x[6]); }
});
