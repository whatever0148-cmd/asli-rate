import { readOffer, readWithRoles } from './src/read.mjs';
import { ROLES } from './src/roles.mjs';
import results from './results.mjs';
const $ = id => document.getElementById(id), el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null)); return e; };
const NAMES = { PRINCIPAL: 'amount borrowed', PAYMENT: 'each payment', LAST: 'last payment', TOTAL: 'total to repay', COST: 'interest or cost', FEE: 'fee', DEPOSIT: 'deposit', PRICE: 'cash price', NET: 'money you get', APR: "lender's APR", RATE: 'yearly rate', MRATE: 'monthly rate', DRATE: 'daily rate', FEEPCT: 'fee', TERM: 'length', NPAY: 'number of payments', OTHER: 'not used' };
const SAMPLES = [
  ['A loan app with a processing fee', 'Instant loan approved! Loan amount ₹15,000. Tenure 6 months. EMI ₹2,769. Processing fee (incl. GST) ₹826, amount disbursed ₹14,174. APR 36%'],
  ['A payday loan', 'Need cash before payday? Get a $300 loan for 14 days. We charge just $15 per $100 borrowed.'],
  ['“2% a month” from a shop', 'New phone on easy instalments! Price Rs 120,000, pay Rs 20,000 today and finance Rs 100,000. 12 monthly instalments of Rs 10,333. Only 2% markup per month.'],
  ['A rate that skips one word', 'Personal loan of Rs 500,000 for 36 months at 14% a year.'],
  ['A car with a big last payment', 'Cash price £18,000, deposit £2,000, amount of credit £16,000. 47 monthly payments of £280 and an optional final payment of £7,900. Total amount payable £23,060. Representative 10.9% APR.'],
  ['An ad whose total is off', 'Borrow £2,000 over 12 months. 12 monthly repayments of £189. Total amount repayable £2,150. 14% APR.'],
  ['An ad that says nothing', 'Bad credit? No problem! Borrow up to £5,000 today with low monthly payments. Apply in 2 minutes.'],
];
const slots = [{ text: '', roles: null }, { text: '', roles: null }]; let cur = 0, picked = null;
const pct = x => (Math.abs(x) >= 1000 ? Math.round(x).toLocaleString('en-GB') : x.toFixed(1)) + '%';
const money = (r, t) => ({ code: r.currency, sign: (t.match(/£|€|₹|\bRs\.?\s?|\bPKR\s?|\$/i) ?? [''])[0].replace(/^rs\.?\s?$/i, 'Rs ') });
const cash = (x, c) => c.sign + x.toLocaleString(c.code === 'INR' || c.code === 'PKR' ? 'en-IN' : 'en-GB', { maximumFractionDigits: x < 1000 && x % 1 > 0.004 ? 2 : 0, minimumFractionDigits: x < 1000 && x % 1 > 0.004 ? 2 : 0 });
const span = y => { const m = Math.round(y * 12); return y < 0.17 ? `${Math.round(y * 365)} days` : m < 24 && m !== 12 ? `${m} months` : m === 12 ? 'a year' : m % 12 ? `${m} months` : `${m / 12} years`; };
const read = s => (s.text.trim() ? (s.roles ? readWithRoles(s.text, s.roles) : readOffer(s.text)) : null);

function render() {
  const s = slots[cur], r = read(s), out = $('answer'); out.replaceChildren();
  $('slot0').setAttribute('aria-selected', cur === 0); $('slot1').setAttribute('aria-selected', cur === 1);
  $('read').hidden = !r?.numbers.length;
  if (!r) { out.append(el('p', { className: 'big none', textContent: 'The real yearly rate shows here.' }), el('p', { className: 'lead', textContent: 'Paste an offer, or pick one from the list.' })); compare(); return; }
  marks(s.text, r);
  const c = money(r, s.text), way = r.convention === 'nominal' ? 'the US and South Asian way' : 'the UK and EU way';
  if (r.apr == null) out.append(el('p', { className: 'lead', textContent: 'Real yearly rate' }), el('p', { className: 'big none', textContent: "Can't tell from this offer" }), el('p', { className: 'badge warn' }, el('b', { textContent: "Something important isn't written down." }), 'Get these answers before you decide.'));
  else {
    out.append(el('p', { className: 'lead', textContent: 'Real yearly rate' }), r.range ? el('p', { className: 'big rng', textContent: `${pct(r.range[0])} to ${pct(r.range[1])}` }) : el('p', { className: 'big', textContent: pct(r.apr) }));
    const said = r.stated != null ? `The offer says ${r.stated}% APR.` : r.advertised ? `The offer says ${r.advertised.value}% a ${r.advertised.per}.` : null;
    if (said) out.append(el('p', { className: 'lead', textContent: said }));
    const badge = (k, b, t) => out.append(el('p', { className: 'badge ' + k }, el('b', { textContent: b }), t));
    if (r.range) badge('warn', 'It depends on something the offer leaves out.', r.terms.altFlows ? "It doesn't say if interest is charged on the full amount or on what you still owe." : "It doesn't say if the fee comes out of your cash or is already in the payments.");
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
    if (r.checks.length) out.append(el('h3', { textContent: 'Checks' }), el('ul', { className: 'checks' }, ...r.checks.map(([t, ok]) => el('li', { className: ok ? '' : 'no', textContent: ok ? t : t + ': no' }))));
    if (r.assumed.length) out.append(el('p', { className: 'hint', textContent: 'Assumed: ' + r.assumed.join('; ') + '.' }));
  }
  if (r.ask.length) {
    const b = el('button', { className: 'copy', textContent: r.ask.length > 1 ? 'Copy the questions' : 'Copy the question' });
    b.onclick = async () => { try { await navigator.clipboard.writeText(r.ask.join('\n')); b.textContent = 'Copied'; } catch { b.textContent = "Couldn't copy"; } };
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
    k.setAttribute('role', 'button'); k.setAttribute('aria-label', `${text.slice(m.s, m.e)}, read as ${NAMES[m.role]}. Change`);
    k.onclick = () => pick(m.i, r); k.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(m.i, r); } };
    box.append(k); at = m.e;
  }
  box.append(text.slice(at));
  $('fix').hidden = picked == null;
}
function pick(i, r) {
  picked = i; const n = r.numbers[i], sel = $('role');
  sel.replaceChildren(...ROLES[n.type].map(k => el('option', { value: k, textContent: NAMES[k], selected: k === n.role })));
  sel.onchange = () => { const roles = r.numbers.map(x => x.role); if (sel.value !== 'OTHER' && sel.value !== 'FEE') roles.forEach((x, j) => { if (x === sel.value) roles[j] = 'OTHER'; }); roles[i] = sel.value; slots[cur].roles = roles; render(); };
  render(); sel.focus();
}
$('fixdone').onclick = () => { picked = null; render(); };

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
$('offer').oninput = e => { slots[cur] = { text: e.target.value, roles: null }; picked = null; $('sample').value = ''; render(); };
$('clear').onclick = () => { $('sample').value = ''; put(''); $('offer').focus(); };
[0, 1].forEach(i => { $('slot' + i).onclick = () => { cur = i; picked = null; $('offer').value = slots[i].text; $('sample').value = ''; render(); }; });
$('sample').value = 0; put(SAMPLES[0][1]);

// Proof
const tip = $('tip'), WORD = { r: 'right', w: 'not right, but it warned or refused', x: 'wrong, no warning' }, PLACE = { GB: 'UK', US: 'US', IE: 'Ireland', IN: 'India', CA: 'Canada', ZA: 'South Africa', PH: 'Philippines' };
const show = (e, t) => { tip.textContent = t; tip.hidden = false; const b = e.currentTarget.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - 280, b.left)) + 'px'; tip.style.top = (b.bottom + 90 > innerHeight ? b.top - tip.offsetHeight - 6 : b.bottom + 6) + 'px'; }, hide = () => { tip.hidden = true; };
const n = results.length, right = results.filter(x => x[1] === 'r').length, key = results.filter(x => x[2] === 'r').length, keyNone = results.filter(x => x[2] === 'w').length, silent = results.filter(x => x[1] === 'x').length;
const order = { r: 0, w: 1, x: 2 };
const dots = (id, list, kind, say) => list.forEach(x => { const i = el('i', { className: kind(x) }); i.onpointerenter = e => show(e, say(x)); i.onpointerleave = hide; $(id).append(i); });
dots('dots1', [...results].sort((a, b) => order[a[1]] - order[b[1]]), x => x[1], x => `${PLACE[x[6]]} ad. Real rate ${pct(x[4])}, Asli Rate ${x[5] == null ? 'gave no single answer' : pct(x[5])}: ${WORD[x[1]]}`);
dots('dots2', [...results].sort((a, b) => order[a[2]] - order[b[2]]), x => x[2], x => `${PLACE[x[6]]} ad. Real rate ${pct(x[4])}: keyword reader ${{ r: 'right', w: 'gave no answer', x: 'wrong, no warning' }[x[2]]}`);
$('ours').textContent = `${right} of ${n} right, ${silent} wrong with no warning`; $('theirs').textContent = `${key} of ${n} right, ${n - key - keyNone} wrong with no warning`;

$('tally').append(...[[`${right} of ${n}`, 'real ads read right, first try'], [`${key} of ${n}`, 'for a keyword reader with the same money maths'], ['111 of 114', 'right when it showed no warning']].map(([a, b]) => el('div', {}, el('b', { textContent: a }), el('span', { textContent: b }))));

// Gaps: published APR against what the numbers give, log scale
const near = (a, b) => Math.abs(a - b) <= Math.max(0.5, 0.02 * b), G = results.filter(x => x[3] != null && !near(x[4], x[3])).sort((a, b) => b[4] / b[3] - a[4] / a[3]);
const W = 860, L = 190, R = 90, H = 27, X = v => L + (W - L - R) * (Math.log10(v) - Math.log10(4)) / (Math.log10(400) - Math.log10(4)), svg = [];
for (const v of [5, 10, 20, 50, 100, 200, 400]) svg.push(`<line x1="${X(v)}" x2="${X(v)}" y1="26" y2="${40 + G.length * H}" stroke="#e2e9e5"/><text class="m" x="${X(v)}" y="16" text-anchor="middle">${v}%</text>`);
G.forEach((x, i) => { const y = 44 + i * H; svg.push(`<g data-i="${i}"><rect x="0" y="${y - H / 2}" width="${W}" height="${H}" fill="transparent"/><text x="0" y="${y + 5}">${PLACE[x[6]]} ad ${i + 1}</text><line x1="${X(x[3])}" x2="${X(x[4])}" y1="${y}" y2="${y}" stroke="#4d6058" stroke-width="2"/><circle cx="${X(x[3])}" cy="${y}" r="5.5" fill="#fff" stroke="#10231c" stroke-width="2.5"/><circle cx="${X(x[4])}" cy="${y}" r="6" fill="#c8371f" stroke="#fff" stroke-width="2"/>${i < 4 ? `<text x="${X(x[4]) + 12}" y="${y + 5}">${pct(x[4])}</text>` : ''}</g>`); });
$('gaps').innerHTML = `<ul class="legend" style="margin:0 0 12px"><li><svg width="16" height="16" style="width:16px"><circle cx="8" cy="8" r="5.5" fill="#fff" stroke="#10231c" stroke-width="2.5"/></svg>APR in the ad</li><li><svg width="16" height="16" style="width:16px"><circle cx="8" cy="8" r="6" fill="#c8371f"/></svg>APR its own numbers give</li></ul><div class="wide"><svg viewBox="0 0 ${W} ${52 + G.length * H}" role="img" aria-label="${G.length} ads: APR in the ad against the APR its numbers give">${svg.join('')}</svg></div>`;
$('gaps').querySelectorAll('g').forEach(g => { const x = G[g.dataset.i]; g.onpointerenter = e => show(e, `${PLACE[x[6]]} ad: says ${x[3]}%, its numbers give ${pct(x[4])}`); g.onpointerleave = hide; });
