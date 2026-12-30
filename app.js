import { readOffer, readWithRoles } from './src/read.mjs';
import { ROLES } from './src/roles.mjs';
import results from './results.mjs';
const $ = id => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const NAMES = { PRINCIPAL: 'amount borrowed', PAYMENT: 'each payment', LAST: 'last payment', TOTAL: 'total to repay', COST: 'interest or cost', FEE: 'fee', DEPOSIT: 'deposit', PRICE: 'cash price', NET: 'money you get', APR: "lender's APR", RATE: 'yearly rate', MRATE: 'monthly rate', DRATE: 'daily rate', FEEPCT: 'fee', DEPPCT: 'deposit', TERM: 'length', NPAY: 'number of payments', OTHER: 'not used' };
const SAMPLES = [
  ['A loan app with a processing fee', 'Instant loan approved! Loan amount ₹15,000. Tenure 6 months. EMI ₹2,769. Processing fee (incl. GST) ₹826, amount disbursed ₹14,174. APR 36%'],
  ['A text from a loan app', 'Dear customer, your loan of Rs 20,000 is approved! Service charges Rs 3,000 deducted. Repay Rs 23,500 in 30 days.'],
  ['A payday loan', 'Need cash before payday? Get a $300 loan for 14 days. We charge just $15 per $100 borrowed.'],
  ['“2% a month” from a shop', 'New phone on easy instalments! Price Rs 120,000, pay Rs 20,000 today and finance Rs 100,000. 12 monthly instalments of Rs 10,333. Only 2% markup per month.'],
  ['A rate that skips one word', 'Personal loan of Rs 500,000 for 36 months at 14% a year.'],
  ['A car with a big last payment', 'Cash price £18,000, deposit £2,000, amount of credit £16,000. 47 monthly payments of £280 and an optional final payment of £7,900. Total amount payable £23,060. Representative 10.9% APR.'],
  ['An ad whose total is off', 'Borrow £2,000 over 12 months. 12 monthly repayments of £189. Total amount repayable £2,050. 14% APR.'],
  ['An ad that says nothing', 'Bad credit? No problem! Borrow up to £5,000 today with low monthly payments. Apply in 2 minutes.'],
];
const slots = [{ text: '', roles: null }, { text: '', roles: null }]; let cur = 0, picked = null, timer = 0, started = false;
const pct = x => (Math.abs(x) >= 1000 ? Math.round(x).toLocaleString('en-GB') : x.toFixed(1)) + '%';
const money = (r, t) => ({ code: r.currency, sign: (t.match(/£|€|₹|\bRs\.?\s?|\bPKR\s?|\$/i) ?? [''])[0].replace(/^rs\.?\s?$/i, 'Rs ') });
const cash = (x, c) => c.sign + x.toLocaleString(c.code === 'INR' || c.code === 'PKR' ? 'en-IN' : 'en-GB', { maximumFractionDigits: x < 1000 && x % 1 > 0.004 ? 2 : 0, minimumFractionDigits: x < 1000 && x % 1 > 0.004 ? 2 : 0 });
const span = y => { const m = Math.round(y * 12); return y < 0.17 ? `${Math.round(y * 365)} days` : m < 24 && m !== 12 ? `${m} months` : m === 12 ? 'a year' : m % 12 ? `${m} months` : `${m / 12} years`; };
// Each offer is read once and kept until its text or roles change. That matters on a slow phone.
const read = s => (s.text.trim() ? (s.r ??= s.roles ? readWithRoles(s.text, s.roles) : readOffer(s.text)) : null);
// One short line for screen readers, so the whole answer isn't read out after every change.
const say = t => { if (started && $('say').textContent !== t) $('say').textContent = t; };
// The short result above the offer box. Phones only (see .peek in styles.css): it links to the full answer.
function peek(value, more) {
  $('peek').hidden = !value; $('peek').replaceChildren();
  if (value) $('peek').append(el('span', {}, el('small', { textContent: 'Real yearly rate' }), ' ', el('b', { textContent: value })), ' ', el('span', { className: 'more', textContent: more }));
}

function render() {
  clearTimeout(timer);
  const s = slots[cur], r = read(s), out = $('answer'); out.replaceChildren();
  $('slot0').setAttribute('aria-pressed', cur === 0); $('slot1').setAttribute('aria-pressed', cur === 1);
  $('read').hidden = !r?.numbers.length;
  if (!r) { out.append(el('p', { className: 'big none', textContent: 'The real yearly rate shows here.' }), el('p', { className: 'lead', textContent: 'Paste an offer, or pick one from the list.' })); peek(); say(''); compare(); return; }
  marks(s.text, r);
  const c = money(r, s.text), way = r.convention === 'nominal' ? 'the US and South Asian way' : 'the UK and EU way';
  let told = '';
  if (r.apr == null) out.append(el('p', { className: 'lead', textContent: 'Real yearly rate' }), el('p', { className: 'big none', textContent: "Can't tell from this offer" }), el('p', { className: 'badge warn' }, el('b', { textContent: "Something important isn't written down." }), 'Get these answers before you decide.'));
  else {
    const rate = r.range ? `${pct(r.range[0])} to ${pct(r.range[1])}` : pct(r.apr);
    out.append(el('p', { className: 'lead', textContent: 'Real yearly rate' }), el('p', { className: r.range ? 'big rng' : 'big', textContent: rate }));
    const said = r.stated != null ? `The offer says ${r.stated}% APR.` : r.advertised ? `The offer says ${r.advertised.value}% a ${r.advertised.per}.` : null;
    if (said) out.append(el('p', { className: 'lead', textContent: said }));
    const badge = (k, b, t) => { told = b; peek(rate, k === 'ok' ? 'See how' : 'Read the warning'); out.append(el('p', { className: 'badge ' + k }, el('b', { textContent: b }), t)); };
    if (r.range) badge('warn', 'It depends on something the offer leaves out.', r.terms.why === 'shape' ? "It doesn't say if you pay it all back at once or in monthly payments." : r.terms.why === 'flat' ? "It doesn't say if interest is charged on the full amount or on what you still owe." : "It doesn't say if the fee comes out of your cash or is already in the payments.");
    else if (r.status === 'does not add up') badge('bad', "The offer's own numbers don't agree.", 'Treat this rate as a guess until the lender explains the difference.');
    else if (r.versus === 'lender lower') badge('bad', 'This costs more than the APR in the offer.', 'The lender may have left out a fee, or shown the interest rate instead.');
    else if (r.versus === 'lender higher') badge('warn', 'The offer gives a higher APR than its numbers do.', "There's probably a fee that this example doesn't show.");
    else if (r.status === 'adds up') badge('ok', 'The numbers add up.', r.versus === 'agrees' ? "They match the lender's own APR too." : 'Two or more facts in the offer agree with each other.');
    else badge('warn', 'There was nothing to check it against.', 'The offer gives only just enough numbers to work it out.');
    if (!r.range) {
    const got = r.terms.inHand, back = r.repaid, w = got / Math.max(back, got) * 100;
    const bar = (name, parts, v) => el('div', {}, el('span', {}, name, el('br'), el('b', { textContent: cash(v, c) })), el('span', { className: 'track' }, ...parts.map(([p, k]) => { const i = el('i', { className: k }); i.style.width = `calc(${p}% - 2px)`; return i; })));
    out.append(el('div', { className: 'pair' }, bar('You get', [[w, '']], got), bar('You pay back', [[w, ''], ...(back > got ? [[100 - w, 'extra']] : [])], back)));
    out.append(el('p', { className: 'plain', textContent: `That's ${cash(back - got, c)} to borrow ${cash(got, c)} for ${span(r.years)}.` }));
    }
    // Nano loans in Pakistan: SECP press release, 18 November 2026
    if (/\bRs\b|PKR|₨/i.test(s.text) && !/₹|INR/.test(s.text) && r.terms.principal <= 50000 && r.years <= 0.25 && (r.range?.[0] ?? r.apr) > 70) out.append(el('p', { className: 'badge bad' }, el('b', { textContent: 'In Pakistan, this is above the limit for small app loans.' }), 'In November 2026 the regulator, SECP, announced a limit of 90% APR for new borrowers and 70% for repeat ones, on app loans up to Rs 50,000 and 90 days.'));
    if (r.checks.length) out.append(el('h3', { textContent: 'Checks' }), el('ul', { className: 'checks' }, ...r.checks.map(([t, ok]) => el('li', { className: ok ? '' : 'no', textContent: ok ? t : t + ': no' }))));
    if (r.assumed.length) out.append(el('p', { className: 'hint', textContent: 'Assumed: ' + r.assumed.join('; ') + '.' }));
  }
  if (r.apr == null) peek("Can't tell", 'What to ask');
  say(r.apr == null ? "Can't tell the real yearly rate from this offer. The answer lists what to ask." : `Real yearly rate ${$('peek').querySelector('b').textContent}. ${told}`);
  if (r.ask.length) {
    const b = el('button', { type: 'button', className: 'copy', textContent: r.ask.length > 1 ? 'Copy the questions' : 'Copy the question' });
    b.onclick = async () => { try { await navigator.clipboard.writeText(r.ask.join('\n')); b.textContent = 'Copied'; } catch { b.textContent = "Couldn't copy"; } say(b.textContent); };
    out.append(el('h3', { textContent: 'Ask the lender' }), el('ul', { className: 'ask' }, ...r.ask.map(q => el('li', { textContent: q }))), b);
  }
  if (r.apr != null && !r.range) out.append(el('p', { className: 'conv', textContent: `Worked out ${way}. ${r.convention === 'nominal' ? 'The UK and EU way, which counts interest on interest,' : 'The US way, which does not count interest on interest,'} gives ${pct(r.convention === 'nominal' ? r.effective : r.nominal)}.` }));
  compare();
}

function marks(text, r) {
  const spans = r.numbers.flatMap((n, i) => n.spans.map(([s, e]) => ({ s, e, i, role: n.role }))).sort((a, b) => a.s - b.s), box = $('marked'); box.replaceChildren(); let at = 0;
  for (const m of spans) {
    box.append(text.slice(at, m.s));
    const k = el('mark', { className: m.role + (picked === m.i ? ' on' : ''), tabIndex: 0, title: NAMES[m.role] }, text.slice(m.s, m.e), m.role === 'OTHER' ? null : el('small', { textContent: NAMES[m.role] }));
    k.dataset.i = m.i; k.setAttribute('aria-expanded', picked === m.i); k.setAttribute('aria-controls', 'fix'); k.setAttribute('role', 'button'); k.setAttribute('aria-label', `${text.slice(m.s, m.e)}, read as ${NAMES[m.role]}. Change`);
    k.onclick = () => pick(m.i, r); k.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(m.i, r); } };
    box.append(k); at = m.e;
  }
  box.append(text.slice(at));
  $('fix').hidden = picked == null;
}
function pick(i, r) {
  if (read(slots[cur]) !== r) return render(); // the text changed a moment ago and these marks are old
  picked = i; const n = r.numbers[i], sel = $('role');
  sel.replaceChildren(...ROLES[n.type].map(k => el('option', { value: k, textContent: NAMES[k], selected: k === n.role })));
  sel.onchange = () => { const roles = r.numbers.map(x => x.role); if (sel.value !== 'OTHER' && sel.value !== 'FEE') roles.forEach((x, j) => { if (x === sel.value) roles[j] = 'OTHER'; }); roles[i] = sel.value; slots[cur] = { text: slots[cur].text, roles }; render(); };
  render(); sel.focus();
}
$('fixdone').onclick = () => { const i = picked; picked = null; render(); document.querySelector(`#marked mark[data-i="${i}"]`)?.focus(); };

function compare() {
  const [a, b] = slots.map(read), box = $('compare'); box.hidden = !(a?.apr != null && b?.apr != null && !a.range && !b.range); if (box.hidden) return;
  const na = a.convention !== b.convention ? [a.effective, b.effective] : [a.apr, b.apr], same = a.currency === b.currency, [xa, xb] = [money(a, slots[0].text), money(b, slots[1].text)];
  const row = (t, x, y) => el('tr', {}, el('th', { scope: 'row', textContent: t }), el('td', { textContent: x }), el('td', { textContent: y }));
  const ca = a.repaid - a.terms.inHand, cb = b.repaid - b.terms.inHand, r = na[0] < na[1] ? 1 : 2, m = ca < cb ? 1 : 2;
  const line = Math.abs(na[0] - na[1]) < 0.1 ? 'Both cost about the same a year.' : !same ? `Offer ${r} has the lower yearly rate. The money is in different currencies, so the totals can't be compared.` : r === m ? `Offer ${r} costs less a year and less in total.` : `Offer ${r} has the lower yearly rate, but offer ${m} costs less money in total, because you borrow less or pay it back sooner.`;
  box.replaceChildren(el('h2', { textContent: 'Side by side' }), el('table', {}, el('thead', {}, el('tr', {}, el('td'), el('th', { scope: 'col', textContent: 'Offer 1' }), el('th', { scope: 'col', textContent: 'Offer 2' }))), el('tbody', {}, row('Real yearly rate', pct(na[0]), pct(na[1])), row('You get', cash(a.terms.inHand, xa), cash(b.terms.inHand, xb)), row('It costs you', cash(ca, xa), cash(cb, xb)), row('You pay for', span(a.years), span(b.years)))), el('p', { textContent: line }));
}

const put = t => { slots[cur] = { text: t, roles: null }; picked = null; $('offer').value = t; render(); };
$('sample').append(el('option', { value: '', textContent: 'Made-up offers' }), ...SAMPLES.map(([n], i) => el('option', { value: i, textContent: n })));
$('sample').onchange = e => { if (e.target.value !== '') put(SAMPLES[e.target.value][1]); };
$('offer').oninput = e => { slots[cur] = { text: e.target.value, roles: null }; picked = null; $('sample').value = ''; clearTimeout(timer); if (e.inputType === 'insertFromPaste') render(); else timer = setTimeout(render, 300); };
$('clear').onclick = () => { $('sample').value = ''; put(''); $('offer').focus(); };
[0, 1].forEach(i => { $('slot' + i).onclick = () => { cur = i; picked = null; $('offer').value = slots[i].text; $('sample').value = ''; render(); }; });
// On slow data someone may paste before this file arrives. Keep their text.
if ($('offer').value.trim()) put($('offer').value); else { $('sample').value = 0; put(SAMPLES[0][1]); }
started = true;

// Proof
const tip = $('tip'), WORD = { r: 'right', w: 'not right, but it warned or refused', x: 'wrong, no warning' }, PLACE = { GB: 'UK', US: 'US', IE: 'Ireland', IN: 'India', CA: 'Canada', ZA: 'South Africa', PH: 'Philippines', PK: 'Pakistan', BD: 'Bangladesh', LK: 'Sri Lanka', NG: 'Nigeria', KE: 'Kenya', GH: 'Ghana', AU: 'Australia', NZ: 'New Zealand', CY: 'Cyprus', GR: 'Greece', LV: 'Latvia', EE: 'Estonia', MT: 'Malta', ES: 'Spain' };
let lit = null;
const hide = () => { tip.hidden = true; lit?.classList.remove('lit'); lit = null; };
const show = (i, t, touch) => {
  hide(); lit = i; i.classList.add('lit'); tip.textContent = t; tip.style.left = '8px'; tip.hidden = false;
  const b = i.getBoundingClientRect(), above = b.top - tip.offsetHeight - 8, below = b.bottom + 8; // above a finger, below a mouse
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, b.left)) + 'px';
  tip.style.top = (touch ? (above > 0 ? above : below) : below + tip.offsetHeight > innerHeight ? above : below) + 'px';
};
document.addEventListener('click', e => { if (!e.target.closest?.('.dots i')) hide(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
document.addEventListener('scroll', hide, { passive: true });
const n = results.length, right = results.filter(x => x[1] === 'r').length, key = results.filter(x => x[2] === 'r').length, keyNone = results.filter(x => x[2] === 'w').length, silent = results.filter(x => x[1] === 'x').length;
const order = { r: 0, w: 1, x: 2 };
const dots = (id, list, kind, say, name) => {
  const box = $(id), count = k => list.filter(x => kind(x) === k).length;
  box.setAttribute('role', 'img'); box.setAttribute('aria-label', `${name}: ${count('r')} right, ${count('w')} not right but it warned or gave no answer, ${count('x')} wrong with no warning. The table below has every ad.`);
  for (const x of list) {
    const i = el('i', { className: kind(x) });
    i.onpointerenter = e => { if (e.pointerType === 'mouse') show(i, say(x)); };
    i.onpointerleave = e => { if (e.pointerType === 'mouse') hide(); };
    i.onclick = e => show(i, say(x), e.pointerType !== 'mouse');
    box.append(i);
  }
};
dots('dots1', [...results].sort((a, b) => order[a[1]] - order[b[1]]), x => x[1], x => `${PLACE[x[6]]} ad. Real rate ${pct(x[4])}, Asli Rate ${x[5] == null ? 'gave no single answer' : pct(x[5])}: ${WORD[x[1]]}`, 'Asli Rate');
dots('dots2', [...results].sort((a, b) => order[a[2]] - order[b[2]]), x => x[2], x => `${PLACE[x[6]]} ad. Real rate ${pct(x[4])}: keyword reader ${{ r: 'right', w: 'gave no answer', x: 'wrong, no warning' }[x[2]]}`, 'Keyword reader');
// The same facts as text. Built when opened, because most people never open it.
$('allads').ontoggle = () => {
  if (!$('allads').open || $('adtable').childElementCount) return;
  const th = t => el('th', { scope: 'col', textContent: t }), OURS = { r: 'right', w: x => (x[5] == null ? 'no single answer' : 'not right, but it warned'), x: 'wrong, no warning' };
  $('adtable').append(el('table', {}, el('thead', {}, el('tr', {}, th('Ad'), th('Real rate'), th('Asli Rate'), th('Keyword reader'))), el('tbody', {}, ...results.map((x, i) => {
    const w = typeof OURS[x[1]] === 'string' ? OURS[x[1]] : OURS[x[1]](x);
    return el('tr', {}, el('th', { scope: 'row', textContent: `${i + 1} ${PLACE[x[6]]}` }), el('td', { textContent: pct(x[4]) }), el('td', { textContent: x[5] == null ? w : `${pct(x[5])} ${w}` }), el('td', { textContent: { r: 'right', w: 'no answer', x: 'wrong, no warning' }[x[2]] }));
  }))));
};
$('ours').textContent = `${right} of ${n} right, ${silent} wrong with no warning`; $('theirs').textContent = `${key} of ${n} right, ${n - key - keyNone} wrong with no warning`;

$('tally').append(...[[`${right} of ${n}`, 'real ads read right'], [`${key} of ${n}`, 'for a keyword reader with the same money maths'], [`${results.filter(x => x[1] === 'r' && !x[7]).length} of ${results.filter(x => !x[7]).length}`, 'right when it showed no warning']].map(([a, b]) => el('div', {}, el('b', { textContent: a }), el('span', { textContent: b }))));

// Gaps: published APR against what the numbers give, log scale
const near = (a, b) => Math.abs(a - b) <= Math.max(0.5, 0.02 * b), G = results.filter(x => x[3] != null && !near(x[4], x[3])).sort((a, b) => b[4] / b[3] - a[4] / a[3]);
// A plain list, so it fits a phone and both values are there as text.
const all = G.flatMap(x => [x[3], x[4]]), lo = Math.log10(Math.min(4, ...all)), hi = Math.log10(Math.max(400, ...all)), at = v => 100 * (Math.log10(v) - lo) / (hi - lo);
const spot = (cls, v, w) => { const i = el('i', { className: cls }); i.style.left = at(v) + '%'; if (w != null) i.style.width = w + '%'; return i; };
const TICKS = [5, 10, 20, 50, 100, 200, 400];
$('gaps').append(
  el('ul', { className: 'legend' }, el('li', {}, el('i', { className: 'o' }), 'APR in the ad'), el('li', {}, el('i', { className: 'd' }), 'APR its own numbers give')),
  el('div', { className: 'axis' }, el('span', {}, ...TICKS.map(v => { const b = el('b', { textContent: v + '%' }); b.style.left = at(v) + '%'; return b; }))),
  el('ol', {}, ...G.map((x, i) => el('li', {}, el('span', { className: 'who', textContent: `${PLACE[x[6]]} ad ${i + 1}` }), ' ', el('span', { className: 'says' }, 'ad: ', el('b', { textContent: x[3] + '%' }), ', numbers: ', el('b', { textContent: pct(x[4]) })),
    el('span', { className: 'rail' }, ...TICKS.map(v => spot('t', v)), spot('l', Math.min(x[3], x[4]), Math.abs(at(x[3]) - at(x[4]))), spot('o', x[3]), spot('d', x[4]))))));
$('gaps').querySelectorAll('.axis,.rail').forEach(e => e.setAttribute('aria-hidden', 'true'));
