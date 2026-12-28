// Reads an offer: label the numbers, then keep the labelling whose money adds up.
import { findMentions, freqOf } from './mentions.mjs';
import { features, logProbs, ROLES } from './roles.mjs';
import { effectiveRate, toConvention, levelPayment, schedule, backOfEnvelope, PER_YEAR } from './apr.mjs';
import weights from './weights.mjs';

const close = (a, b, rel = 0.004, abs = 0.06) => Math.abs(a - b) <= Math.max(abs, rel * Math.abs(b));
const sum = a => a.reduce((s, x) => s + x, 0);
const DEDUCT = /deduct|less a|net |receive|disburs|originat|processing|platform|upfront|up-front|in advance|first payment/i;
const INSIDE = /includ|added to (?:the|your) (?:loan|balance)|financed fee|lien/i;
const AT_END = /option[- ]to[- ]purchase|purchase fee|completion fee|title fee/i;
const SINGLE = /single (?:re)?payment|one (?:re)?payment|in full|pay ?day|lump sum|on day \d|bullet/i;

function group(text, mentions, model) {
  const groups = [];
  mentions.forEach((m, i) => {
    const lp = logProbs(model, m.type, features(text, mentions, i));
    const g = groups.find(g => g.type === m.type && (m.type === 'time' ? close(g.years, m.years, 0.003, 0.0005) : g.value === m.value) && (m.type !== 'percent' || g.lp.indexOf(Math.max(...g.lp)) === lp.indexOf(Math.max(...lp))));
    if (g) { g.all.push(m); g.lps.push(lp); g.freq ??= m.freq; g.lp = g.lp.map((_, k) => sum(g.lps.map(l => l[k])) / g.lps.length); }
    else groups.push({ ...m, all: [m], lps: [lp], lp });
  });
  return groups;
}

// Every plausible way to hand out roles, best first. Each role is used once; anything can be OTHER.
function hypotheses(groups, width = 600) {
  let beam = [{ s: 0, a: {}, tags: [] }];
  for (const g of groups) {
    const roles = ROLES[g.type], opts = roles.map((r, k) => [r, g.lp[k]]).filter(([r, l]) => l > -7 || r === 'OTHER').sort((x, y) => y[1] - x[1]).slice(0, 4);
    if (!opts.some(o => o[0] === 'OTHER')) opts.push(['OTHER', g.lp[roles.indexOf('OTHER')]]);
    const next = [];
    for (const h of beam) for (const [r, l] of opts) {
      if (r === 'FEE' && h.a.FEE) { if ((h.a.FEES?.length ?? 0) < 3) next.push({ s: h.s + Math.max(l, -9), a: { ...h.a, FEES: [...(h.a.FEES ?? []), g] }, tags: [...h.tags, r] }); continue; }
      if (r !== 'OTHER' && h.a[r]) continue;
      next.push({ s: h.s + Math.max(l, -9), a: r === 'OTHER' ? h.a : { ...h.a, [r]: g }, tags: [...h.tags, r] });
    }
    beam = next.sort((x, y) => y.s - x.s).slice(0, width);
  }
  return beam;
}

// Drops money the lender gives (a deposit contribution) and never counts a subtotal and its parts twice.
function realFees(groups, cost, text) {
  let f = groups.filter(g => !/contribut|discount|cashback|trade-?in|part[- ]exchange/i.test(text.slice(Math.max(0, g.start - 28), g.start))).map(g => g.value).sort((x, y) => y - x);
  for (const big of [...f]) {
    const rest = f.filter(x => x !== big);
    for (let m = 1; m < 1 << rest.length; m++) {
      const part = rest.filter((_, i) => m >> i & 1);
      if (part.length > 1 && close(sum(part), big, 0.001, 0.6)) { f = f.filter(x => !part.includes(x)); break; }
      if (cost && close(sum(part) + cost, big, 0.001, 0.6)) { f = f.filter(x => x !== big); break; }
    }
  }
  return f;
}

// "60 monthly payments of £198.09 and 48 monthly payments of £196.94"
function steps(text) {
  const out = [...text.matchAll(/\b(\d{1,3})\s+(?:[a-z-]+\s+){0,3}(?:re-?payments?|payments?|instal?lments?|emis?)\s+(?:of|at)\s+(?:£|€|\$|₹|Rs\.?\s?)\s?([\d,]+(?:\.\d+)?)/gi)].map(m => [Number(m[1]), Number(m[2].replace(/,/g, ''))]);
  return out.length > 1 && out.every(x => x[0] > 0 && x[0] <= 600) && new Set(out.map(x => x[1])).size > 1 ? out : null;
}

// Turn one labelling into cash flows, and count how many independent facts agree.
export function toTerms(a, text, amounts = []) {
  const v = r => a[r]?.value, checks = [], t = { assumed: [] };
  const near = g => (g ? text.slice(Math.max(0, g.start - 45), g.start) + ' ' + text.slice(g.end, g.end + 30) : '');
  t.principal = v('PRINCIPAL') ?? (v('PRICE') != null ? v('PRICE') - (v('DEPOSIT') ?? 0) : undefined);
  if (v('PRICE') != null && v('PRINCIPAL') != null && v('DEPOSIT') != null) checks.push(['Price minus deposit is the amount borrowed', close(v('PRICE') - v('DEPOSIT'), v('PRINCIPAL'))]);
  if (t.principal == null && v('NET') != null) t.principal = v('NET');
  if (t.principal == null && v('TOTAL') != null && v('COST') != null) t.principal = v('TOTAL') - v('COST');
  t.total = v('TOTAL') ?? (v('COST') != null && t.principal != null ? t.principal + v('COST') : undefined);
  t.payment = v('PAYMENT'); t.last = v('LAST');
  t.years = a.TERM?.years;
  const f0 = a.NPAY?.freq ?? (a.PAYMENT && (freqOf(text.slice(a.PAYMENT.end, a.PAYMENT.end + 16).split(/[.;|\n,](?!\d)/)[0]) ?? freqOf(text.slice(Math.max(0, a.PAYMENT.start - 40), a.PAYMENT.start).split(/[;|\n]|\.\s/).pop())));
  const said = text.match(/frequency\W{1,4}([a-z][a-z -]{3,20})/i);
  const f1 = f0 ?? (said ? freqOf(said[1]) : null);
  t.freq = f1 ?? (a.PAYMENT || a.NPAY ? (a.TERM?.unit === 'week' ? 'weekly' : 'monthly') : null);
  if (!f1 && t.freq) t.assumed.push(`payments are ${t.freq}`);
  const fees = realFees([a.FEE, ...(a.FEES ?? [])].filter(Boolean), v('COST'), text);
  const fee = (fees.length ? sum(fees) : undefined) ?? (v('FEEPCT') != null && t.principal ? v('FEEPCT') / 100 * t.principal : undefined);
  if (fee && v('FEE') != null && v('FEEPCT') != null && t.principal) checks.push(['The fee matches its percentage', [fee, v('FEE')].some(x => close(x, v('FEEPCT') / 100 * t.principal, 0.02, 1))]);
  const lump = t.payment == null && (a.NPAY?.value === 1 || (a.NPAY == null && t.years != null && (t.years <= 0.18 || SINGLE.test(text))));
  if (a.FEEPCT?.per100 && t.total == null && t.principal) { t.total = t.principal + fee; t.feeUsed = true; }
  if (lump) {
    if (t.principal && t.total && t.years) t.flows = [{ t: t.years, amount: t.total }];
    t.single = true; t.perYear = t.years ? 1 / t.years : 1; t.n = 1;
  } else if (t.freq) {
    t.perYear = PER_YEAR[t.freq];
    const ns = new Set();
    if (a.NPAY) { ns.add(a.NPAY.value); if (t.last != null) ns.add(a.NPAY.value + 1); }
    if (t.years) ns.add(Math.max(1, Math.round(t.years * t.perYear)));
    let best = null;
    for (const n of [...ns].filter(n => n >= 1 && n <= 4000)) {
      const paid = t.payment != null ? (t.last != null ? (n - 1) * t.payment + t.last : n * t.payment) : null;
      const gap = paid != null && v('TOTAL') != null ? Math.min(...[0, fee ?? 0, v('DEPOSIT') ?? 0, (fee ?? 0) + (v('DEPOSIT') ?? 0)].map(x => Math.abs(paid + x - v('TOTAL')))) / v('TOTAL') : 0;
      if (!best || gap < best.gap - 1e-9) best = { n, gap, paid };
    }
    if (best) {
      t.n = best.n;
      if (a.NPAY && t.years) checks.push(['The number of payments fits the length', close(best.n / t.perYear, t.years, 0.05, 0.05)]);
      if (best.paid != null && v('TOTAL') != null) checks.push(['The payments add up to the total', best.gap < 0.006]);
      if (t.payment == null && t.total != null) { t.payment = t.total / t.n; t.assumed.push('all payments are equal'); }
      if (t.payment != null) t.flows = schedule(t.n, t.perYear, t.payment, t.last);
    } else if (t.payment != null && v('TOTAL') != null) {
      const n = Math.round(v('TOTAL') / t.payment);
      if (n >= 1 && n <= 4000 && close(n * t.payment, v('TOTAL'))) { t.n = n; t.flows = schedule(n, t.perYear, t.payment); t.guessedN = true; t.assumed.push(`${n} payments, worked out from the total`); }
    }
  }
  const st = !lump && steps(text);
  if (st && t.principal) {
    t.flows = st.flatMap(([n, x]) => Array(n).fill(x)).map((amount, k) => ({ t: (k + 1) / t.perYear, amount })); t.n = t.flows.length; t.last = undefined; t.stepped = true;
    const i = checks.findIndex(c => /add up to the total/.test(c[0])), paid = sum(t.flows.map(f => f.amount));
    if (i >= 0) checks[i] = ['The payments add up to the total', [0, fee ?? 0, v('DEPOSIT') ?? 0].some(x => close(paid + x, v('TOTAL'), 0.012))];
    const j = checks.findIndex(c => /fits the length/.test(c[0])); if (j >= 0) checks[j] = ['The number of payments fits the length', close(t.n / t.perYear, t.years, 0.05, 0.05)];
  }
  // Rate on its own: work the payment out, but flat and reducing interest give very different answers.
  const yearly = v('RATE') ?? (v('MRATE') != null ? v('MRATE') * 12 : v('DRATE') != null ? v('DRATE') * 365 : undefined);
  const n = t.n ?? (t.years && t.years < 100 ? Math.max(1, Math.round(t.years * 12)) : undefined);
  if (yearly != null && t.principal && n && !lump) {
    const py = t.perYear ?? 12, amort = levelPayment(t.principal, yearly / 100 / py, n), flat = t.principal * (1 + yearly / 100 * n / py) / n;
    const comp = levelPayment(t.principal, Math.expm1(Math.log1p(yearly / 100) / py), n);
    if (t.payment != null && t.last == null) checks.push(['The payment matches the advertised rate', close(t.payment, amort, 0.01) || close(t.payment, flat, 0.01) || close(t.payment, comp, 0.01)]);
    if (!t.flows) {
      const word = /\bflat\b/i.test(text) ? 'flat' : /reducing|declining|diminishing|p\.?a\.? \(?fixed|per annum/i.test(text) ? 'reducing' : null;
      t.perYear = py; t.n = n; t.freq ??= 'monthly';
      t.flows = schedule(n, py, word === 'flat' ? flat : amort);
      if (!word) t.altFlows = schedule(n, py, flat);
      t.fromRate = word ?? 'unknown';
      t.payment = t.flows[0].amount;
      t.assumed.push(word === 'flat' ? 'interest is charged on the full amount for the whole term (flat)' : word ? 'interest is charged on what you still owe (reducing)' : 'equal payments; the offer does not say if the rate is flat or reducing');
    }
  } else if (yearly != null && lump && !t.flows && t.principal && t.years) t.flows = [{ t: t.years, amount: t.principal * (1 + yearly / 100 * t.years) }];

  if (t.flows && t.principal) {
    const paid = sum(t.flows.map(f => f.amount));
    if (v('COST') != null && v('TOTAL') != null) checks.push(['Borrowed plus cost is the total', [0, fee ?? 0, v('DEPOSIT') ?? 0].some(x => close(t.principal + v('COST') + x, v('TOTAL'), 0.004) || close(t.principal + v('COST') - x, v('TOTAL'), 0.004))]);
    else if (v('COST') != null && v('PAYMENT') != null) checks.push(['Payments minus borrowed is the cost', [0, fee ?? 0].some(x => close(paid - t.principal + x, v('COST'), 0.02, 1))]);
    t.inHand = t.principal;
    if (v('NET') != null && v('NET') <= t.principal) {
      if (fee != null) checks.push(['Borrowed minus the fee is what you receive', close(t.principal - fee, v('NET'), 0.01, 1)]);
      t.inHand = v('NET'); t.feeHow = 'deducted';
    } else if (fee && !t.feeUsed) {
      const ctx = near(a.FEE ?? a.FEEPCT) + ' ' + (a.FEE && a.FEEPCT ? near(a.FEEPCT) : '');
      const outside = v('TOTAL') != null && v('PAYMENT') != null && close(paid + fee, v('TOTAL'), 0.002, 0.05) && !close(paid, v('TOTAL'), 0.0005, 0.02);
      // The sums decide first: borrowed + interest + fees = what you repay means the fees are already in the payments.
      const summed = (v('COST') == null && close(t.principal + fee, paid, 0.002, 0.05)) || [...(v('COST') != null ? [v('COST')] : []), ...(v('COST') == null ? amounts : [])].some(c => c > 0 && close(t.principal + c + fee, paid, v('COST') != null ? 0.002 : 0.0004, 0.6) && !close(t.principal + c, paid, 0.0005, 0.02));
      // A US "finance charge" and "amount financed" already count every fee, by law.
      const inCost = summed || (v('COST') != null && fee <= v('COST') && close(paid - t.principal, v('COST'), 0.01, 0.6) && /finance charge|cost of credit|charge for credit/i.test(near(a.COST)));
      const py = t.perYear ?? 12, financed = yearly != null && n && t.payment != null && t.last == null && close(t.payment, levelPayment(t.principal + fee, yearly / 100 / py, n), 0.004) && !close(t.payment, levelPayment(t.principal, yearly / 100 / py, n), 0.004);
      if (AT_END.test(ctx)) { if (outside || v('TOTAL') == null) t.flows[t.flows.length - 1].amount += fee; t.feeHow = 'end'; }
      else if (!outside && (financed || inCost || (INSIDE.test(ctx) && !DEDUCT.test(ctx)))) t.feeHow = 'inside';
      else { t.inHand -= fee; t.feeHow = outside ? 'extra' : 'deducted'; if (!outside && !DEDUCT.test(ctx) && fee > 0.002 * t.principal) { t.altInHand = t.principal; t.assumed.push('the offer does not say if the fee is taken from your cash or already in the payments'); } }
      t.fee = fee;
    }
  }
  t.checks = checks;
  return t;
}

function score(h, text, useMoney, amounts) {
  const t = toTerms(h.a, text, amounts);
  let s = h.s;
  if (useMoney) {
    for (const [, ok] of t.checks) s += ok ? 2.5 : -2.5;
    if (h.a.DEPOSIT && !h.a.PRICE) s -= 6;                       // a deposit needs something to be a deposit on
    if (h.a.PRICE && !h.a.DEPOSIT && h.a.PRINCIPAL) s -= 3;
    if (h.a.NET && t.principal && h.a.NET.value > t.principal) s -= 6;
    if (t.guessedN) s -= 3;
    if (t.principal && t.total && t.total < t.principal) s -= 8;
    if (h.a.LAST && !h.a.PAYMENT) s -= 6;                       // a last payment needs payments before it
    if (h.a.PAYMENT && t.principal && t.n > 1 && t.payment * t.n < t.principal * 0.5 && !h.a.LAST) s -= 5;
    if (!t.flows) s -= 4;
    else {
      const r = t.principal ? effectiveRate(t.inHand, t.flows) : null;
      if (r == null) s -= 8; else if (r < 1e-4 && t.fee) s -= 6; else if (Math.log1p(r) > 12) s -= 4;
    }
  }
  return { ...h, t, total: s };
}

const NOMINAL = new Set(['USD', 'INR', 'PKR', 'CAD', 'AUD', 'NZD', 'ZAR', 'KES', 'AED', null]);

export function readOffer(text, { convention, model = weights, useMoney = true } = {}) {
  const mentions = findMentions(text), groups = group(text, mentions, model);
  const amounts = groups.filter(g => g.type === 'money').map(g => g.value);
  const hyps = hypotheses(groups, useMoney ? 400 : 1).map(h => score(h, text, useMoney, amounts)).sort((a, b) => b.total - a.total);
  return finish(text, groups, hyps[0], convention);
}

// Same maths, with roles fixed by the user or by another reader. roles: one role per group.
export function readWithRoles(text, roles, { convention, model = weights } = {}) {
  const groups = group(text, findMentions(text), model), a = {};
  groups.forEach((g, i) => { if (!roles[i] || roles[i] === 'OTHER') return; if (roles[i] === 'FEE' && a.FEE) (a.FEES ??= []).push(g); else a[roles[i]] = g; });
  return finish(text, groups, { a, tags: roles, t: toTerms(a, text, groups.filter(g => g.type === 'money').map(g => g.value)) }, convention);
}

function finish(text, groups, best, convention) {
  const t = best?.t ?? { checks: [], assumed: [] }, a = best?.a ?? {};
  const waits = /\bdeferral period|\bdeferred (?:for|period|payment)|payment holiday|no payments? (?:for|until)|buy now,? pay later/i.test(text);
  if (waits) t.flows = null; // interest may run during the gap and the offer rarely says how
  const currency = groups.find(g => g.type === 'money' && g.currency)?.currency ?? null;
  const conv = convention ?? (NOMINAL.has(currency) ? 'nominal' : 'effective');
  const out = { currency, convention: conv, terms: t, checks: t.checks, assumed: t.assumed, ask: [], stated: a.APR?.value ?? null,
    advertised: a.RATE ? { value: a.RATE.value, per: 'year' } : a.MRATE ? { value: a.MRATE.value, per: 'month' } : a.DRATE ? { value: a.DRATE.value, per: 'day' } : null,
    numbers: groups.map((g, i) => ({ type: g.type, value: g.value, role: best?.tags[i] ?? 'OTHER', sure: Math.exp(g.lp[ROLES[g.type].indexOf(best?.tags[i] ?? 'OTHER')]), spans: g.all.map(m => [m.start, m.end]) })) };
  if (t.flows && t.inHand > 0) {
    const eff = effectiveRate(t.inHand, t.flows), pct = e => (e == null ? null : 100 * toConvention(e, t.perYear, conv));
    out.apr = pct(eff); out.effective = eff == null ? null : 100 * eff; out.nominal = eff == null ? null : 100 * toConvention(eff, t.perYear, 'nominal');
    if (t.altFlows) out.range = [out.apr, pct(effectiveRate(t.inHand, t.altFlows))].sort((x, y) => x - y);
    else if (t.altInHand && !t.fromRate) { const other = pct(effectiveRate(t.altInHand, t.flows)); if (other != null && Math.abs(other - out.apr) > Math.max(0.5, 0.02 * out.apr)) out.range = [other, out.apr].sort((x, y) => x - y); }
    out.repaid = sum(t.flows.map(f => f.amount)); out.cost = out.repaid - t.inHand;
    out.years = t.flows[t.flows.length - 1].t;
    if (t.principal) out.envelope = 100 * backOfEnvelope(t.principal, out.repaid, out.years);
  }
  // Set the lender's own APR beside ours. Same tolerance as the test.
  if (out.stated != null && out.apr != null && !out.range) {
    const d = out.stated - out.apr, tol = Math.max(0.5, 0.02 * out.stated);
    out.versus = Math.abs(d) <= tol ? 'agrees' : d > 0 ? 'lender higher' : 'lender lower';
    if (out.versus === 'lender higher') out.ask.push('Your APR is higher than these numbers give. Which fee is missing from the example?');
    if (out.versus === 'lender lower') out.ask.push('These numbers cost more than the APR you quote. Does your APR leave out a fee, or is it only the interest rate?');
  }
  if (out.apr == null) {
    out.apr = null;
    if (waits) out.ask.push('Payments start late here, which I cannot work out yet. What is the APR, and does interest run while I wait?');
    if (!t.principal) out.ask.push('How much money do I actually receive?');
    if (!t.payment && !t.total) out.ask.push('How much is each payment, and what is the total I pay back?');
    if (!t.n && !t.years) out.ask.push('How many payments are there, and how often?');
    if (t.flows && t.inHand && effectiveRate(t.inHand, t.flows) == null) out.ask.push('These numbers pay back less than was borrowed. Is a payment or a fee missing?');
  } else {
    if (t.altFlows) out.ask.push('Is the interest flat (on the full amount) or reducing (on what I still owe)?');
    if (t.fee && t.assumed.some(x => /fee/.test(x))) out.ask.push('Is the fee taken out of the money I receive, or added to my payments?');
    if (t.fee == null && !a.NET) out.ask.push('Are there any fees that are not in this offer?');
  }
  const failed = t.checks.filter(c => !c[1]).length, passed = t.checks.length - failed;
  out.status = out.apr == null ? 'cannot tell' : out.range ? 'range' : failed ? 'does not add up' : passed ? 'adds up' : 'single source';
  return out;
}
