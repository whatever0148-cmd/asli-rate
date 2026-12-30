// Reads an offer: label the numbers, then keep the labelling whose money adds up.
import { findMentions, freqOf, BENCH } from './mentions.mjs';
import { features, logProbs, ROLES } from './roles.mjs';
import { effectiveRate, toConvention, levelPayment, schedule, backOfEnvelope, PER_YEAR } from './apr.mjs';
import weights from './weights.mjs';

const close = (a, b, rel = 0.004, abs = 0.06) => Math.abs(a - b) <= Math.max(abs, rel * Math.abs(b));
const sum = a => a.reduce((s, x) => s + x, 0);
const TAKEN = /(?<!not |never |n't )(?:deduct|payable now|paid today|paid at|pay cash|(?:lete|leta) h|taken (?:out|from)|withheld|kaat|cut from|less a )/i;
const DEDUCT = /deduct|less a|net |receive|disburs|originat|processing|platform|upfront|up-front|in advance|first payment/i;
const INSIDE = /includ|based on (?:the|an?) |\binc\b|\bincl\b|billed (?:along )?with|added to (?:the|your) (?:loan|balance)|financed fee|lien/i;
const AT_END = /option[- ]to[- ]purchase|purchase fee|completion fee|title fee/i;
const SINGLE = /single (?:re)?payment|one (?:re)?payment|rolled[- ]up|in full|pay ?day|lump sum|on day \d|bullet|rolled up|nothing to pay until|at redemption|on maturity|at maturity|in one go|ek saath|all at once/i;

// "Advance Rs 60,000" is money you pay, never the loan itself. ("Cash advance" is.)
const notDeposit = (text, m, lp) => (m.type === 'money' && /price|qist|instal|qeemat|\bemi\b|naqad|cash rate|\/mo\b/i.test(text) && /(?<!cash )(?:\badvance|\bdeposit|down ?payment|\bbooking)\W{0,3}(?:is |of |only |sirf )?$/i.test(text.slice(Math.max(0, m.start - 26), m.start)) ? lp.map((x, k) => (/PRINCIPAL|FEE|NET|PRICE/.test(ROLES.money[k]) ? x - 9 : x)) : m.type === 'percent' && (/^\s*(?:representative )?\(?APRC?\b/i.test(text.slice(m.end, m.end + 22)) || !/fee|charge|commission|cost|per \D?100/i.test(text.slice(Math.max(0, m.start - 50), m.end + 40))) ? lp.map((x, k) => (ROLES.percent[k] === 'FEEPCT' ? x - 9 : x)) : lp);

// "$25.84 per $1,000 borrowed": the 1,000 is the loan
const perThousand = (text, m) => m.type === 'money' && m.value >= 1000 && m.value % 1000 === 0 && /(?:\bper|for every|for each)\s*$/i.test(text.slice(Math.max(0, m.start - 12), m.start));
// Money for something else: a late fee, the income you need, delivery, one end of a range
const ASIDE = /\b(?:late|nsf|returned|dishonou?r|bounced?|extension|penalt(?:y|ies)|overdue|missed?|min(?:imum|\.)?|max(?:imum|\.)?|up to|excess|income|salary|credit limit|delivery|stock|limit|settlement|total upfront|difference|sav(?:e|ing)s?|first[- ]year insurance|1st year (?:advance )?insurance|(?:daily|monthly) (?:interest|markup|mark-up|service charges?))\b[^.;|\n\d]{0,26}$/i;
function aside(text, m) {
  if (m.type !== 'money' && m.type !== 'percent') return false;
  if (/\bmsrp\b[^.;|\n\d]{0,14}$/i.test(text.slice(Math.max(0, m.start - 30), m.start)) && /sale price|selling price|\bnow\b|\bdown\b/i.test(text)) return true;
  const L = text.slice(Math.max(0, m.start - 44), m.start).replace(/~+/g, ' '), R = text.slice(m.end, m.end + 26), n = String.raw`(?:£|€|\$|₹|₦|৳|₱|R|Rs\.?|PKR|KES|KSh)?\s?[\d,.]+\s?(?:%|k\b|lakh)?`;
  if (ASIDE.test(L) || /^\s*(?:per (?:mile|instance|missed|late)|late|nsf|settlement|early)/i.test(R)) return true;
  if (m.type === 'percent') return /^\s*(?:-|–|to)\s*\d[\d.]*\s?%/.test(R) || /\d\s?%?\s*(?:-|–|\bto)\s*$/.test(L);
  return new RegExp(String.raw`^\s*(?:-|–|to)\s*${n}(?!\s*(?:payment|per|a month))`, 'i').test(R) && /[£€$₹₦৳₱]|\bR|K/.test(R.slice(0, 8)) || /[\d]\s?(?:k|lakh)?\s*(?:-|–|\bto)\s*$/.test(L) && /from|between|loans?|amount|borrow/i.test(L);
}

// A site often lists its whole range first and then one worked example. Read the example.
function exampleOnly(text, mentions) {
  const at = text.search(/\b(?:(?:representative|typical|worked|loan|payment|repayment)\s+)?(?:example|illustration)\b(?:\s*(?:loan )?(?:scenario|calculation)?)(?=\s*(?:[:\n,|(-]|of |if |\d|borrow))/i);
  if (/\b(?:this|the|each|an)\s*$/i.test(text.slice(Math.max(0, at - 6), at))) return mentions;
  if (at < 25) return mentions;
  const after = mentions.filter(m => m.start > at), before = mentions.filter(m => m.start < at);
  if (new Set(after.filter(m => m.type === 'money').map(m => m.value)).size < 2 || !after.some(m => m.type === 'time' || m.type === 'count') || !before.some(m => m.type === 'money')) return mentions;
  return mentions.map(m => (m.start < at && m.type !== 'percent' ? { ...m, role: 'OTHER' } : m));
}

const withClean = text => { const all = findMentions(text), kept = exampleOnly(text, all); kept.clean = all.clean; return kept; };

function group(text, mentions, model) {
  const groups = [];
  mentions.forEach((m, i) => {
    // A tax on a fee, or the part added to a market rate, is never the loan's own rate.
    const pin = m.role ?? (m.per100 ? 'FEEPCT' : perThousand(text, m) ? 'PRINCIPAL' : m.type === 'money' && m.value === 0 ? 'OTHER' : null) ?? (aside(text, m) ? 'OTHER' : null) ?? (m.down ? 'DEPPCT' : m.tax || m.spread ? 'OTHER' : null);
    const lp = pin ? ROLES[m.type].map(r => (r === pin ? 0 : -99)) : notDeposit(text, m, logProbs(model, m.type, features(text, mentions, i)));
    const g = groups.find(g => g.type === m.type && (pin === 'OTHER') === (g.pin === 'OTHER') && (m.type === 'time' ? close(g.years, m.years, 0.003, 0.0005) : g.value === m.value) && (m.type !== 'percent' || g.lp.indexOf(Math.max(...g.lp)) === lp.indexOf(Math.max(...lp))));
    if (g) { g.all.push(m); g.lps.push(lp); g.freq ??= m.freq; g.lp = g.lp.map((_, k) => sum(g.lps.map(l => l[k])) / g.lps.length); }
    else groups.push({ ...m, pin, all: [m], lps: [lp], lp });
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
function realFees(groups, cost, text, tax) {
  let f = groups.filter(g => !/deposit|contribut|discount|cashback|trade-?in|part[- ]exchange/i.test(text.slice(Math.max(0, g.start - 28), g.start))).flatMap(g => {
    const names = new Set(g.all.map(m => (text.slice(Math.max(0, m.start - 60), m.start).match(/([a-z]+)[ -](?:fee|charge)s?\b[^a-z]*(?:\{?incl[^:]*:?\s*)?(?:₹|£|€|\$|Rs\.?|PKR)?\s*$/i) ?? [])[1]?.toLowerCase()).filter(Boolean));
    return Array(Math.max(1, names.size)).fill(g.value);
  }).sort((x, y) => y - x);
  if (tax) f = f.filter(x => !f.some(y => y > x && close(y, x * (1 + tax / 100), 0.004, 1)));   // 299 + 18% tax = 353
  for (const big of [...f]) {
    const rest = f.filter((x, i) => i !== f.indexOf(big));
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
  if (out.length < 2) { // "20,000/month for the first 12 months and 25,000/month for the next 12 months"
    const alt = [...text.matchAll(/([\d,]+(?:\.\d+)?)(?:\/-)?\s*(?:\/|per|a|each)\s*(?:month|week|fortnight)\s+for\s+(?:the\s+)?(?:first|next|last|remaining|final|following)\s+(\d{1,3})/gi)].map(m => [Number(m[2]), Number(m[1].replace(/,/g, ''))]);
    if (alt.length > 1) return alt;
  }
  return out.length > 1 && out.every(x => x[0] > 0 && x[0] <= 600) && new Set(out.map(x => x[1])).size > 1 ? out : null;
}

// Turn one labelling into cash flows, and count how many independent facts agree.
export function toTerms(a, text, { amounts = [], given = 0, tax = 0, anyTax = 0, effective = false } = {}) {
  const v = r => a[r]?.value, checks = [], t = { assumed: [] };
  const near = g => (g ? text.slice(Math.max(0, g.start - 45), g.start) + ' ' + text.slice(g.end, g.end + 30) : '');
  const dep = v('DEPOSIT') ?? (v('DEPPCT') != null && v('PRICE') != null ? v('DEPPCT') / 100 * v('PRICE') : undefined);
  t.principal = v('PRINCIPAL') ?? (v('PRICE') != null ? v('PRICE') - (dep ?? 0) : undefined);
  if (v('PRICE') != null && v('PRINCIPAL') != null && dep != null) checks.push(['Price minus deposit is the amount borrowed', [0, given].some(g => close(v('PRICE') - dep - g, v('PRINCIPAL')))]);
  if (t.principal == null && v('NET') != null) t.principal = v('NET');
  if (t.principal == null && v('TOTAL') != null && v('COST') != null) t.principal = v('TOTAL') - v('COST');
  t.total = v('TOTAL') ?? (v('COST') != null && t.principal != null ? t.principal + v('COST') : undefined);
  t.payment = v('PAYMENT'); t.last = v('LAST') || undefined;
  t.years = a.TERM?.years;
  const f0 = a.NPAY?.freq ?? (a.PAYMENT && (freqOf(text.slice(a.PAYMENT.end, a.PAYMENT.end + 24).replace(/\S*$/, w => (a.PAYMENT.end + 24 >= text.length ? w : '')).slice(0, 18).split(/[.;|\n,](?!\d)/)[0]) ?? freqOf(text.slice(Math.max(0, a.PAYMENT.start - 40), a.PAYMENT.start).split(/[;|\n]|\.\s/).pop())));
  const said = text.match(/frequency\W{1,4}([a-z][a-z -]{3,20})/i);
  const rhythm = freqOf(text.replace(/\d+(?:\s|-)?(?:days?|dys?|weeks?|months?|mnths?|years?|yrs?)\b/gi, ''));
  const f1 = f0 ?? (said ? freqOf(said[1]) : null) ?? (/week|fort|semi/.test(rhythm) && !/monthly|per month|a month|mahana/i.test(text) ? rhythm : null);
  t.freq = f1 ?? (a.PAYMENT || a.NPAY ? (a.TERM?.unit === 'week' ? 'weekly' : 'monthly') : null);
  if (!f1 && t.freq) t.assumed.push(`payments are ${t.freq}`);
  const fees = realFees([a.FEE, ...(a.FEES ?? [])].filter(Boolean), v('COST'), text, tax || anyTax);
  const plusTax = tax && !fees.some((x, _, all) => all.some(y => close(x, y * tax / 100, 0.01, 1))) ? 1 + tax / 100 : 1;
  let fee = (fees.length ? sum(fees) : undefined) ?? (v('FEEPCT') != null && t.principal ? v('FEEPCT') / 100 * t.principal : undefined);
  if (fees.length && t.principal && v('COST') != null) { // "service charge 1,415 a month", twelve times, is the interest already counted
    const kept = fees.filter(x => ![t.years * 12, t.years * 365].some(k => k > 1.5 && close(x * Math.round(k), v('COST'), 0.012, 1)));
    if (kept.length < fees.length) fee = kept.length ? sum(kept) : undefined;
  }
  if (fee) fee *= plusTax;
  // "Total loan amount" can mean the loan with its fees added, not everything you pay back
  if (fee && v('TOTAL') != null && t.payment != null && a.NPAY == null && t.years && t.payment * t.years * 12 > 1.1 * v('TOTAL') && v('TOTAL') > t.principal && v('TOTAL') <= t.principal + 1.3 * fee && /loan amount\W*$/i.test(text.slice(Math.max(0, a.TOTAL.start - 24), a.TOTAL.start))) { a = { ...a, TOTAL: undefined }; t.total = undefined; t.feeIn = true; }
  if (fee && v('FEE') != null && v('FEEPCT') != null && t.principal) checks.push(['The fee matches its percentage', [fee, fee / plusTax, v('FEE')].some(x => close(x, v('FEEPCT') / 100 * t.principal, 0.02, 1))]);
  const downPct = a.FEEPCT && /^\s*(?:down|deposit|advance)/i.test(text.slice(a.FEEPCT.end, a.FEEPCT.end + 12));
  if (downPct && v('FEE') == null) fee = undefined;
  const lump = t.payment == null && (a.NPAY?.value === 1 || (a.NPAY == null && t.years != null && (t.years <= 0.18 || SINGLE.test(text) || (a.TERM.unit === 'day' && !/instal|\bemis?\b|qist|repayments|monthly payment|per week|weekly/i.test(text)))));
  if (lump && t.years > 0.18 && !SINGLE.test(text)) t.assumed.push('you pay it all back at once, at the end');
  if (a.FEEPCT?.per100 && t.principal && v('TOTAL') != null) checks.push(['The charge per 100 gives the total', close(t.principal * (1 + v('FEEPCT') / 100), v('TOTAL'), 0.01, 1)]);
  if (lump && fee && t.principal && v('TOTAL') != null && [0, v('COST') ?? 0].some(c => close(t.principal + fee + c, v('TOTAL'), 0.001, 0.6)) && !TAKEN.test(near(a.FEE ?? a.FEEPCT))) t.feeUsed = true;   // the "fee" is the whole cost
  if (a.FEEPCT?.per100 && t.principal && (t.total == null || (v('COST') != null && close(fee, v('COST'), 0.01, 1)) || close(t.principal + fee, t.total, 0.002, 0.5))) { t.total ??= t.principal + fee; t.feeUsed = true; }
  if (lump && fee && v('COST') != null && v('TOTAL') != null && t.principal && fee <= v('COST') * 1.001 && close(t.principal + v('COST'), v('TOTAL'), 0.002, 0.5) && !TAKEN.test(near(a.FEE ?? a.FEEPCT))) t.feeUsed = true;
  // "You receive 7,500, repay 10,000 after 7 days": what you borrow is what you pay back
  if (lump && t.total == null && t.principal && t.years) {
    if (v('NET') != null && v('NET') < t.principal) t.total = t.principal;
    else if (fee && !TAKEN.test(near(a.FEE ?? a.FEEPCT))) { t.total = t.principal + fee; t.feeUsed = true; t.assumed.push('you pay the fee together with the loan'); }
    else if (fee && v('RATE') == null && v('MRATE') == null && v('DRATE') == null) { t.total = t.principal; t.assumed.push('you pay back the amount borrowed, because no other cost is given'); }
  }
  if (lump) {
    if (t.principal && t.total && t.years) t.flows = [{ t: t.years, amount: t.total }];
    t.single = true; t.perYear = t.years ? 1 / t.years : 1; t.n = 1;
  } else if (t.freq || (t.total != null && t.principal && t.years && t.payment == null)) {
    // An amount, a total and a length, with no word on how it's repaid: one payment at the end or monthly ones?
    const shapeless = !t.freq && !freqOf(text.replace(/\d+(?:\s|-)?(?:days?|dys?|weeks?|months?|mnths?|years?|yrs?)\b/gi, '')) && !/instal|\bemi|qist|repayments/i.test(text);
    t.freq ??= 'monthly';
    t.perYear = PER_YEAR[t.freq];
    const wait = waitFor(text); if (wait) { t.wait = wait; if (a.NPAY && t.years && close(t.years, wait, 0.01, 0.01)) t.years = undefined; }
    const ns = new Set();
    const byTerm = t.years ? Math.max(1, Math.round(t.years * t.perYear)) : null;
    if (a.NPAY && t.last != null && (byTerm === a.NPAY.value + 1 || /(?:\+|and|plus|followed by|with|:|\|)[^.]{0,40}$/i.test(text.slice(Math.max(0, a.LAST.start - 60), a.LAST.start))) && byTerm !== a.NPAY.value) ns.add(a.NPAY.value + 1);
    if (a.NPAY) { ns.add(a.NPAY.value); if (t.last != null) ns.add(a.NPAY.value + 1); }
    if (byTerm) { ns.add(byTerm); if (wait && byTerm > wait * t.perYear) ns.add(byTerm - Math.round(wait * t.perYear)); }
    let best = null; const atEnd = t.last != null && a.NPAY == null && byTerm && t.payment != null && t.last > t.payment ? t.last : null;
    for (const n of [...ns].filter(n => n >= 1 && n <= 4000)) {
      const paid = t.payment != null ? (t.last != null ? (n - 1) * t.payment + t.last : n * t.payment) : null;
      const goal = v('TOTAL') ?? (v('COST') != null && t.last == null ? t.total : null);
      const gap = paid != null && goal != null ? Math.min(...[0, fee ?? 0, dep ?? 0, (fee ?? 0) + (dep ?? 0), given, given + (dep ?? 0), v('PRICE') != null && t.principal ? v('PRICE') - t.principal : 0].map(x => Math.abs(paid + x - goal))) / goal : 0;
      if (!best || gap < best.gap - 1e-9) best = { n, gap, paid };
    }
    if (atEnd && best) { // "24 months at 249 and a final 21,644": 23 payments and the big one, or 24 and the big one?
      const goal = v('TOTAL') ?? t.total, sums = [(byTerm - 1) * t.payment + atEnd, byTerm * t.payment + atEnd], near = sums.map(x => (goal ? Math.min(...[0, dep ?? 0, fee ?? 0, (dep ?? 0) + (fee ?? 0)].map(y => Math.abs(x + y - goal))) : 0));
      if ((goal && near[1] < near[0]) || (!goal && t.principal && sums[0] < t.principal)) { t.last = t.payment + atEnd; best = { n: byTerm, gap: goal ? near[1] / goal : 0, paid: sums[1] }; }
    }
    // The count and the total disagree, but another rhythm fits both: 104 weeks and 52 payments is every two weeks
    if (best && v('TOTAL') != null && t.payment && t.years && t.last == null && best.gap > 0.02) {
      const m = Math.round(v('TOTAL') / t.payment), f = Object.keys(PER_YEAR).find(k => close(m / PER_YEAR[k], t.years, 0.03, 0.02));
      if (f && close(m * t.payment, v('TOTAL'), 0.001, 0.6)) { t.freq = f; t.perYear = PER_YEAR[f]; best = { n: m, gap: 0, paid: m * t.payment }; if (a.NPAY) a = { ...a, NPAY: undefined }; t.assumed.push(`payments are ${f}, because that fits the total`); }
    }
    if (best) {
      t.n = best.n;
      if (a.NPAY && t.years) checks.push(['The number of payments fits the length', [0, wait ?? 0].some(w => close(best.n / t.perYear + w, t.years, 0.05, 0.05))]);
      // The total settles a smaller last payment that the offer doesn't spell out
      if (best.paid != null && t.last == null && best.n > 1 && best.gap > 0 && Math.abs(best.paid - t.total) > 0.005 * best.n + 0.011 && t.total != null && !steps(text)) {
        const tail = t.total - (best.n - 1) * t.payment;
        if (tail > 0 && tail < t.payment && t.total > (t.principal ?? 0)) { best.tail = best.gap >= 0.006; t.last = tail; best.gap = 0; if (tail < 0.97 * t.payment) t.assumed.push('the last payment is smaller, so that the payments come to the total'); }
      }
      if (best.paid != null && v('TOTAL') != null) { if (!best.tail) checks.push(['The payments add up to the total', best.gap < 0.006]); }
      if (t.payment == null && t.total != null) { t.payment = t.total / t.n; t.assumed.push('all payments are equal'); }
      if (t.payment != null) t.flows = schedule(t.n, t.perYear, t.payment, t.last);
      if (t.flows && wait) t.flows = t.flows.map(f => ({ t: f.t + wait, amount: f.amount }));
      if (t.flows && shapeless && t.n > 1) { t.altFlows = [{ t: t.years, amount: t.total }]; t.why = 'shape'; t.altPerYear = 1 / t.years; t.assumed = t.assumed.filter(x => !/equal/.test(x)); }
    } else if (t.payment != null && v('TOTAL') != null) {
      const n = Math.round(v('TOTAL') / t.payment);
      if (n >= 1 && n <= 4000 && close(n * t.payment, v('TOTAL'))) { t.n = n; t.flows = schedule(n, t.perYear, t.payment); t.guessedN = true; t.assumed.push(`${n} payments, worked out from the total`); }
    }
  }
  if (t.flows && !lump && t.principal && t.last == null && /interest[- ]only/i.test(text) && t.payment * t.n < t.principal * 0.98 + (v('COST') ?? 0) && /principal|full amount|loan amount/i.test(text) && (v('COST') == null || close(t.payment * t.n, v('COST'), 0.02, 1))) {
    t.last = t.payment + t.principal; t.flows = schedule(t.n, t.perYear, t.payment, t.last); t.assumed.push('you pay only interest until the end, then the whole loan');
    const i = checks.findIndex(c => /add up to the total/.test(c[0])); if (i >= 0) checks[i][1] = close(t.payment * t.n + t.principal, v('TOTAL'));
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
      const word = /\bflat\b|\badd-?on\b/i.test(text) ? 'flat' : /reducing|declining|diminishing|p\.?a\.? \(?fixed|per annum/i.test(text) ? 'reducing' : null;
      t.perYear = py; t.n = n; t.freq ??= 'monthly';
      t.flows = schedule(n, py, word === 'flat' ? flat : amort);
      if (!word) { t.altFlows = schedule(n, py, flat); t.why = 'flat'; }
      if (/interest[- ]only|principal[^.]{0,40}(?:at the end|last|maturity|final|with the \d+)/i.test(text)) { t.flows = schedule(n, py, t.principal * yearly / 100 / py, t.principal * (1 + yearly / 100 / py)); t.altFlows = undefined; t.why = undefined; t.assumed = ['you pay only interest until the end, then the whole loan']; t.fromRate = 'only'; t.payment = t.flows[0].amount; }
      t.fromRate ??= word ?? 'unknown';
      t.payment = t.flows[0].amount;
      if (t.fromRate !== 'only') t.assumed.push(word === 'flat' ? 'interest is charged on the full amount for the whole term (flat)' : word ? 'interest is charged on what you still owe (reducing)' : 'equal payments; the offer does not say if the rate is flat or reducing');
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
      const ctx = [a.FEE, ...(a.FEES ?? []), a.FEEPCT].filter(Boolean).map(near).join(' ');
      const each = /(?:monthly|weekly|per month|a month|every month)\s+(?:[a-z]+\s+){0,2}(?:fee|charge)|(?:fee|charge)s?[^.;|\d]{0,24}\d[\d,.]*\s*(?:per|a|each|every|\/)\s*month/i.test(text.slice(Math.max(0, (a.FEE ?? a.FEEPCT).start - 40), (a.FEE ?? a.FEEPCT).end + 34));
      const outside = v('TOTAL') != null && v('PAYMENT') != null && close(paid + fee, v('TOTAL'), 0.002, 0.05) && !close(paid, v('TOTAL'), 0.0005, 0.02);
      // The sums decide first: borrowed + interest + fees = what you repay means the fees are already in the payments.
      const summed = (v('COST') == null && close(t.principal + fee, paid, 0.002, 0.05)) || [...(v('COST') != null ? [v('COST')] : []), ...(v('COST') == null ? amounts.filter(x => ![t.principal, v('TOTAL'), ...fees].some(y => y != null && Math.abs(x - y) < 0.005)) : [])].some(c => c > 0 && close(t.principal + c + fee, paid, v('COST') != null ? 0.002 : 0.0004, 0.6) && !close(t.principal + c, paid, 0.0005, 0.02));
      // A US "finance charge" and "amount financed" already count every fee, by law.
      // Total and payments agree, and there's more on top than interest alone: the fees are what fills the gap
      const gapFilled = v('TOTAL') != null && v('PAYMENT') != null && v('COST') != null && close(paid, v('TOTAL'), 0.0005, 0.6) && paid - t.principal - v('COST') > 0.8 * fee;
      const inCost = summed || gapFilled || (v('COST') != null && fee <= v('COST') && close(paid - t.principal, v('COST'), 0.01, 0.6) && /finance charge|cost of credit|charge for credit/i.test(near(a.COST)));
      const py = t.perYear ?? 12, financed = yearly != null && n && t.payment != null && t.last == null && close(t.payment, levelPayment(t.principal + fee, yearly / 100 / py, n), 0.004) && !close(t.payment, levelPayment(t.principal, yearly / 100 / py, n), 0.004);
      const financedFees = v('PRICE') != null && v('PRINCIPAL') != null && close(v('PRICE') + fee - (dep ?? 0), v('PRINCIPAL'), 0.0005, 0.5);
      if (financedFees) checks.push(['Price plus fees minus deposit is the amount borrowed', true]);
      const taken = TAKEN.test(ctx) && !t.feeIn;
      // In UK and EU ads the total payable must hold every fee. If it equals the payments, the fee is inside them.
      const lawful = effective && v('TOTAL') != null && v('PAYMENT') != null && close(paid, v('TOTAL'), 0.0005, 0.02);
      if (each && t.n > 1 && !taken) {
        if (v('TOTAL') != null && close(paid, v('TOTAL'), 0.002, 1)) t.feeHow = 'inside';
        else { t.flows = t.flows.map(f => ({ ...f, amount: f.amount + fee })); t.feeHow = 'each'; t.assumed.push('the regular fee is paid on top of each payment'); }
      } else if (AT_END.test(ctx)) { if (outside || v('TOTAL') == null) t.flows[t.flows.length - 1].amount += fee; t.feeHow = 'end'; }
      else if (!outside && !taken && (t.feeIn || financedFees || financed || inCost || lawful || (INSIDE.test(ctx) && !DEDUCT.test(ctx)))) t.feeHow = 'inside';
      else { t.inHand -= fee; t.feeHow = outside ? 'extra' : 'deducted'; if (!outside && !taken && !DEDUCT.test(ctx) && fee > 0.002 * t.principal) { t.altInHand = t.principal; t.why ??= 'fee'; t.assumed.push('the offer does not say if the fee is taken from your cash or already in the payments'); } }
      t.fee = fee;
    }
  }
  t.checks = checks;
  return t;
}

// "Deferral period: 6 months", "first payment after 3 months": years before the clock of payments starts
function waitFor(text) {
  const u = String.raw`(\d{1,2})\s*-?\s*(day|week|month)s?`;
  const m = text.match(new RegExp(String.raw`(?:deferral period|deferred (?:for|by)|payment holiday(?: of)?|pay nothing(?: for)?|nothing to pay for|non-?payment period|no payments?(?: and no interest| or interest)?(?: for)?(?: the first)?|first (?:payment|instal?lment) (?:is )?(?:after|in))\W{0,4}${u}`, 'i')) ?? text.match(new RegExp(String.raw`${u}\s*(?:deferral|deferred|payment holiday|interest[- ]free deferral|(?:to|until|before) (?:the |your )?first (?:payment|instal?lment))`, 'i'));
  const from = text.match(/\bfrom month (\d{1,2})\b/i);
  if (!m) return from && from[1] > 1 ? (from[1] - 1) / 12 : null;
  const y = Number(m[1]) / { day: 365, week: 52, month: 12 }[m[2].toLowerCase()];
  return /first (?:payment|instal?lment)/i.test(m[0]) ? Math.max(0, y - 1 / 12) : y;
}

// Money bigger than everything the reading uses, with no job: a sign that the loan itself was missed
const loose = (a, t, free) => { const top = Math.max(...['PRICE', 'PRINCIPAL', 'TOTAL', 'NET'].map(k => a[k]?.value ?? 0), t.total ?? 0); return free.filter(x => x > top * 1.001); };

function score(h, text, useMoney, facts) {
  const t = toTerms(h.a, text, facts);
  let s = h.s;
  if (useMoney) {
    for (const [, ok] of t.checks) s += ok ? 2.5 : -2.5;
    if ((h.a.DEPOSIT || h.a.DEPPCT) && !h.a.PRICE && !(h.a.DEPOSIT && h.a.PRINCIPAL && h.a.COST && h.a.TOTAL && close(h.a.PRINCIPAL.value + h.a.COST.value + h.a.DEPOSIT.value, h.a.TOTAL.value, 0.001, 0.6))) s -= 6;                       // a deposit needs something to be a deposit on
    if (h.a.PRICE && !h.a.DEPOSIT && !h.a.DEPPCT && h.a.PRINCIPAL) s -= 3;
    if (h.a.DEPOSIT && h.a.DEPPCT) s -= close(h.a.DEPPCT.value / 100 * (h.a.PRICE?.value ?? 0), h.a.DEPOSIT.value, 0.02, 1) ? 0 : 6;
    if (h.a.PAYMENT && t.n > 1 && t.principal && h.a.PAYMENT.value > t.principal) s -= 12;   // no single instalment is bigger than the loan
    if (h.a.NET && t.principal && h.a.NET.value > t.principal) s -= 6;
    if (t.guessedN || t.why === 'shape') s -= 3;
    if (t.principal && t.total && t.total < t.principal) s -= 8;
    if (h.a.LAST && !h.a.PAYMENT) s -= 6;                       // a last payment needs payments before it
    if (h.a.PAYMENT && t.principal && t.n > 1 && t.payment * t.n < t.principal * 0.5 && !h.a.LAST) s -= 5;
    if (t.flows && loose(h.a, t, facts.free).length) s -= 4;
    if (!t.flows) s -= 4;
    else {
      const r = t.principal ? effectiveRate(t.inHand, t.flows) : null;
      if (r == null) s -= 8; else if (r < 1e-4 && t.fee) s -= 6; else if (Math.log1p(r) > 12) s -= 4;
    }
  }
  return { ...h, t, total: s };
}

// Facts that hold whatever the labels: money the dealer adds, a tax on the fee, which country's rule applies.
const currencyOf = groups => groups.find(g => g.type === 'money' && g.currency)?.currency ?? null;
function factsOf(text, groups, convention) {
  const money = groups.filter(g => g.type === 'money');
  return { free: money.filter(g => g.pin !== 'OTHER' && g.currency).map(g => g.value), amounts: money.map(g => g.value), given: sum(money.filter(g => /contribution[^\d]{0,12}$/i.test(text.slice(Math.max(0, g.start - 30), g.start))).map(g => g.value)),
    tax: groups.find(g => g.tax === 'added')?.value ?? 0, anyTax: groups.find(g => g.tax)?.value ?? 0, effective: (convention ?? (NOMINAL.has(currencyOf(groups)) ? 'nominal' : 'effective')) === 'effective' };
}
const NOMINAL = new Set(['PHP', 'NGN', 'LKR', 'BDT', 'USD', 'INR', 'PKR', 'CAD', 'AUD', 'NZD', 'ZAR', 'KES', 'AED', null]);

export function readOffer(text, { convention, model = weights, useMoney = true } = {}) {
  const mentions = withClean(text), groups = group(text, mentions, model);
  const facts = factsOf(text, groups, convention);
  const hyps = hypotheses(groups, useMoney ? 400 : 1).map(h => score(h, text, useMoney, facts)).sort((a, b) => b.total - a.total);
  return finish(text, groups, hyps[0], convention);
}

// Same maths, with roles fixed by the user or by another reader. roles: one role per group.
export function readWithRoles(text, roles, { convention, model = weights } = {}) {
  const groups = group(text, withClean(text), model), a = {};
  groups.forEach((g, i) => { if (!roles[i] || roles[i] === 'OTHER') return; if (roles[i] === 'FEE' && a.FEE) (a.FEES ??= []).push(g); else a[roles[i]] = g; });
  return finish(text, groups, { a, tags: roles, t: toTerms(a, text, factsOf(text, groups, convention)) }, convention);
}

function finish(text, groups, best, convention) {
  const t = best?.t ?? { checks: [], assumed: [] }, a = best?.a ?? {};
  const waits = /\bdeferral period|\bdeferred (?:for|period|payment)|payment holiday|no payments? (?:for|until)|buy now,? pay later/i.test(text);
  if (waits && !t.wait) t.flows = null; // interest may run during the gap and the offer rarely says how
  const hidden = t.flows && a.LAST == null && !t.stepped && a.PAYMENT && /optional final payment|balloon|gmfv|guaranteed (?:minimum )?future value/i.test(text) && !/no (?:balloon|optional final)|final (?:re)?payment[^.\d]{0,20}0(?:\.00)?(?![\d.,]*[1-9])/i.test(text);
  if (hidden) t.flows = null;
  const lease = /\blease\b(?! purchase)/i.test(text) && !/hire purchase|loan/i.test(text);
  if (lease) t.flows = null;
  const currency = currencyOf(groups);
  const conv = convention ?? (NOMINAL.has(currency) ? 'nominal' : 'effective');
  const out = { currency, convention: conv, terms: t, checks: t.checks, assumed: t.assumed, ask: [], stated: a.APR?.value ?? null,
    advertised: a.RATE ? { value: a.RATE.value, per: 'year' } : a.MRATE ? { value: a.MRATE.value, per: 'month' } : a.DRATE ? { value: a.DRATE.value, per: 'day' } : null,
    numbers: groups.map((g, i) => ({ type: g.type, value: g.value, role: best?.tags[i] ?? 'OTHER', sure: Math.exp(g.lp[ROLES[g.type].indexOf(best?.tags[i] ?? 'OTHER')]), spans: g.all.map(m => [m.start, m.end]) })) };
  if (t.flows && t.inHand > 0) {
    const eff = effectiveRate(t.inHand, t.flows), pct = (e, per = t.perYear) => { const x = e == null ? null : 100 * toConvention(e, per, conv); return x != null && Math.abs(x) < 0.02 ? 0 : x; };
    out.apr = pct(eff); out.effective = eff == null ? null : 100 * eff; out.nominal = eff == null ? null : 100 * toConvention(eff, t.perYear, 'nominal');
    if (t.altFlows) out.range = [out.apr, pct(effectiveRate(t.inHand, t.altFlows), t.altPerYear)].sort((x, y) => x - y);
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
    if (hidden) out.ask.push('How big is the final payment? The offer mentions one without a figure.');
    if (lease) out.ask.push('This is a lease, so you give it back at the end. What is the car worth then, and what would a loan cost?');
    if (waits && !t.wait) out.ask.push('Payments start late here, which I cannot work out yet. What is the APR, and does interest run while I wait?');
    if (groups.some(g => g.spread) && !t.payment) out.ask.push(`What is the ${(text.match(new RegExp(BENCH, 'i')) ?? ['market rate'])[0]} today, how often does it change, and what is each payment at that rate?`);
    if (!t.principal) out.ask.push('How much money do I actually receive?');
    if (!t.payment && !t.total) out.ask.push('How much is each payment, and what is the total I pay back?');
    if (!t.n && !t.years) out.ask.push('How many payments are there, and how often?');
    if (t.flows && t.inHand && effectiveRate(t.inHand, t.flows) == null) out.ask.push('These numbers pay back less than was borrowed. Is a payment or a fee missing?');
  } else {
    if (t.why === 'shape') out.ask.push('Do I pay it all back at once, or in monthly payments?');
    if (t.why === 'flat') out.ask.push('Is the interest flat (on the full amount) or reducing (on what I still owe)?');
    if (t.fee && t.assumed.some(x => /fee/.test(x))) out.ask.push('Is the fee taken out of the money I receive, or added to my payments?');
    if (t.fee && /(?:\+|plus|and)\s*(?:gst|fed|vat|tax)\b/i.test(text) && !groups.some(g => g.tax)) out.ask.push('How much is the tax on the fee? It is not in this answer.');
    if (t.fee == null && !a.NET) out.ask.push('Are there any fees that are not in this offer?');
  }
  if (out.apr == null && !out.ask.length) out.ask.push('What do I receive, what is each payment, and when is it due?');
  if (out.apr != null && loose(a, t, factsOf(text, groups, convention).free).length) t.checks.push(['Every large amount in the offer has a place', false]);
  const failed = t.checks.filter(c => !c[1]).length, passed = t.checks.length - failed;
  out.status = out.apr == null ? 'cannot tell' : out.range ? 'range' : failed ? 'does not add up' : passed ? 'adds up' : 'single source';
  return out;
}
