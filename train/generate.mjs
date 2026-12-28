// Makes practice loan offers. Every number carries its true role, so the reader can be trained without any real ad.
import { levelPayment } from '../src/apr.mjs';
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function makeOffer(r) {
  const pick = a => a[Math.floor(r() * a.length)], chance = p => r() < p;
  const cur = pick(['£', '£', '£', '$', '$', '$', '€', '€', '₹', 'Rs. ', 'Rs ', 'PKR ', 'A$']);
  const south = /₹|Rs|PKR/.test(cur);
  const freq = pick(['monthly', 'monthly', 'monthly', 'monthly', 'monthly', 'weekly', 'fortnightly']);
  const ppy = { monthly: 12, weekly: 52, fortnightly: 26 }[freq], per = { monthly: 'month', weekly: 'week', fortnightly: 'fortnight' }[freq];
  const lump = chance(0.12);
  const n = lump ? 1 : freq === 'monthly' ? pick([3, 4, 5, 6, 9, 10, 12, 12, 18, 24, 24, 36, 36, 48, 48, 60, 60, 72, 84]) : pick([10, 12, 13, 20, 26, 52, 104]);
  let P = pick([100, 200, 300, 500, 750, 1000, 1200, 1500, 2000, 2500, 3000, 5000, 6000, 7500, 8000, 10000, 15000, 20000, 25000]) * (south ? pick([10, 20, 50]) : 1);
  if (chance(0.15)) P += Math.round(r() * 900) + (chance(0.5) ? 0.5 : 0);
  const rate = pick([0.03, 0.05, 0.069, 0.079, 0.099, 0.129, 0.159, 0.199, 0.249, 0.299, 0.349, 0.499, 0.8, 1.6, 2.9]) + Math.round(r() * 20) / 1000;
  const days = pick([7, 14, 15, 28, 30, 31, 62]);
  const pay = lump ? P * (1 + Math.max(rate, 0.3) * days / 365) : levelPayment(P, rate / ppy, n);
  const c2 = x => { const s = chance(0.85) ? x.toFixed(2) : String(Math.round(x)); return Number(s).toLocaleString('en-US', { minimumFractionDigits: s.includes('.') ? 2 : 0 }); };
  const M = (role, x, round) => `[[${role}|${cur}${round || (Number.isInteger(x) && chance(0.8)) ? (chance(0.88) ? Math.round(x).toLocaleString('en-US') : Math.round(x)) : c2(x)}${south && chance(0.15) ? '/-' : ''}]]`;
  const pc = (role, x) => `[[${role}|${(x * 100).toFixed(pick([1, 1, 2, 0]))}${pick(['%', '%', '%', '%', ' %', ' percent'])}]]`;
  const T = role => {
    if (lump) return `[[${role}|${days}${pick([' days', ' days', '-day'])}]]`;
    if (freq !== 'monthly') return `[[${role}|${n * (freq === 'weekly' ? 1 : 2)} weeks]]`;
    if (n % 12 === 0 && chance(0.35)) return `[[${role}|${n / 12}${n === 12 ? pick([' year', '-year']) : pick([' years', ' years', '-year'])}]]`;
    return `[[${role}|${n}${pick([' months', ' months', ' months', '-month', ' Months'])}]]`;
  };
  const useLast = !lump && chance(0.18), last = useLast ? pay + pick([-3, -1, 1, 10, 50, P * 0.3]) : null;
  const pays = useLast ? n - 1 : n;
  const reps = pick(['payments', 'repayments', 'instalments', 'installments', ...(south ? ['EMIs'] : [])]);
  const N = `[[NPAY|${pays} ${pick(['', '', 'equal ', 'fixed ', 'scheduled ', 'consecutive '])}${chance(0.8) ? freq + ' ' : ''}${reps}]]`;
  const total = pays * Number(pay.toFixed(2)) + (last ?? 0);
  const feeP = chance(0.4) ? pick([0.01, 0.02, 0.03, 0.05, 0.08, 0.1]) : 0, fee = feeP ? Math.round(P * feeP) : 0;
  const dep = !lump && chance(0.15) ? Math.round(P * pick([0.1, 0.2, 0.25])) : 0;
  const feeName = pick(['processing fee', 'origination fee', 'administration fee', 'arrangement fee', 'admin fee', 'documentation fee', 'service charge', 'application fee', 'set-up fee', 'establishment fee', 'lien fee', 'option to purchase fee', 'acceptance fee', 'platform fee', 'broker fee']);
  const join = pick(['. ', '. ', ', ', '; ', ' | ', '\n']);
  const rateWord = pick(['fixed', 'variable', 'p.a. fixed', 'p.a.', 'per annum', 'pa (fixed)', 'a year', 'per year', '']);
  const lender = pick(['', '', '', 'Representative example: ', 'Representative Example\n', 'Typical example: ', 'For example, ', 'Example: ', 'Illustration: ', 'Loan example - ']);
  const seg = [], S = s => seg.push(s);
  const table = chance(0.3), sep = pick([': ', ': ', ' = ', ' ', ' - ', ' | ']);

  // US fee boxes: the finance charge is broken into parts
  if (chance(0.06)) {
    const part = Math.round((total - P) * 0.9 * 100) / 100, rest = (lump ? pay : total) - P - part, tot = lump ? pay : total;
    const rows = [`${pick(['Amount financed', 'Loan amount', 'Amount of loan', 'Cash you get'])}: ${M('PRINCIPAL', P)}`];
    if (!lump) rows.push(`${pick(['Payment', 'Payment amount', 'Amount of each payment'])}${chance(0.4) ? ` ([[NPAY|x${pays}]])` : ''}: ${M('PAYMENT', pay)}`);
    if (!lump && chance(0.5)) rows.push(`Number of payments: [[NPAY|${pays}]]`, `Payment frequency: ${cap(freq)}`);
    if (useLast) rows.push(`Final payment amount: ${M('LAST', last)}`);
    if (Math.abs(rest) > 0.01 && part > 0) rows.push(`${pick(['CAB fee', 'CSO fee', 'Service fee', 'Lien fee', 'Origination fee', 'Database fee'])}: ${M('FEE', part)}`, `${pick(['Lender interest', 'Interest charge', 'Third-party lender interest'])}${chance(0.5) ? ' ([[OTHER|9.99%]])' : ''}: ${M('FEE', Math.abs(rest))}`);
    rows.push(`${pick(['Finance charge', 'Total finance charge', 'Interest total'])}: ${M('COST', tot - P)}`, `${pick(['Total of payments', 'Total payments', 'Total loan amount', 'Total due'])}: ${M('TOTAL', tot)}`, `APR: ${pc('APR', rate * 1.1)}`);
    S(`${pick(['Payday loan', 'Installment loan', 'Title loan', 'Cash advance', 'Personal loan'])} (${T('TERM')}${pick([' term', ''])})${pick([': ', '. ', '\n'])}${rows.join(pick([' | ', '\n', '. ', ', ']))}`);
  } else if (table) {
    const rows = [];
    if (dep) rows.push(pick(['Cash price', 'Vehicle price', 'Purchase price', 'On the road price', 'Price']) + sep + M('PRICE', P + dep), pick(['Deposit', 'Customer deposit', 'Down payment', 'Initial deposit', 'Advance payment']) + sep + M('DEPOSIT', dep));
    rows.push(pick(['Loan amount', 'Amount borrowed', 'Amount of credit', 'Total amount of credit', 'Amount financed', 'Principal', 'Borrow', 'Loan', 'You borrow', 'Amount', 'Amount to finance', 'Principal amount', 'Credit amount', 'Cash advance']) + sep + M('PRINCIPAL', P));
    rows.push(pick(['Term', 'Loan term', 'Tenure', 'Duration', 'Repayment period', 'Length of agreement', 'Agreement length', 'Period', 'Over', 'Due in']) + sep + T('TERM'));
    if (!lump) rows.push(pick([cap(freq) + ' payment', cap(freq) + ' repayment', 'Repayment', 'Instalment', 'EMI', 'Your EMI amount', 'Payment amount', 'Amount of payments', cap(freq) + ' instalment', 'You pay']) + sep + M('PAYMENT', pay) + (chance(0.15) ? ` x [[NPAY|${pays}]]`.replace('x [[NPAY|', '[[NPAY|x ') : ''));
    if (!lump && chance(0.3)) rows.push(pick(['Number of payments', 'No. of instalments', 'Number of repayments', 'Payments']) + sep + `[[NPAY|${pays}]]`);
    if (useLast) rows.push(pick(['Final payment', 'Optional final payment', 'Balloon payment', 'Last payment']) + sep + M('LAST', last));
    if (chance(0.7)) rows.push(pick(['Total amount payable', 'Total repayable', 'Total of payments', 'Total to repay', 'Total repayment', 'Total payable', 'You repay', 'Total cost', 'Amount due', 'Total payment']) + sep + M('TOTAL', total));
    if (chance(0.45)) rows.push(pick(['Total cost of credit', 'Cost of credit', 'Total interest', 'Finance charge', 'Interest amount', 'Interest payable', 'Total charge for credit', 'Interest', 'Total interest payable', 'Credit charge', 'Charges']) + sep + M('COST', total - P));
    if (fee) rows.push(cap(feeName) + sep + (chance(0.7) ? M('FEE', fee) : pc('FEEPCT', feeP)));
    if (fee && chance(0.3)) rows.push(pick(['Amount disbursed', 'You receive', 'Net disbursal', 'Amount you get', 'Cash in hand', 'Net amount received', 'Paid to your account']) + sep + M('NET', P - fee));
    if (chance(0.6)) rows.push(pick(['Interest rate', 'Rate of interest', 'Annual interest rate', 'Fixed rate', 'Nominal rate', 'Borrowing rate', 'Rate of interest (fixed)']) + sep + pc('RATE', rate) + ' ' + rateWord);
    if (chance(0.7)) rows.push(pick(['APR', 'Representative APR', 'Annual percentage rate', 'APR (fixed)', 'Comparison rate', 'APRC']) + sep + pc('APR', rate * 1.1));
    if (chance(0.25)) for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    S(rows.join(pick([' | ', '; ', '\n', '\n', ', ', ' '])));
  } else {
    if (dep && chance(0.8)) S(pick([
      `Cash price ${M('PRICE', P + dep)}, deposit ${M('DEPOSIT', dep)}, borrowing ${M('PRINCIPAL', P)}`,
      `${M('PRICE', P + dep)} car, ${M('DEPOSIT', dep)} deposit, ${M('PRINCIPAL', P)} loan amount`,
      `A cash price of ${M('PRICE', P + dep)} with a deposit of ${M('DEPOSIT', dep)} leaving an amount of credit of ${M('PRINCIPAL', P)}`,
      `Phone worth ${M('PRICE', P + dep)}, pay ${M('DEPOSIT', dep)} today and finance ${M('PRINCIPAL', P)}`,
      `Based on a purchase price of ${M('PRICE', P + dep)} and a down payment of ${M('DEPOSIT', dep)}, you finance ${M('PRINCIPAL', P)} over ${T('TERM')}`]));
    else S(pick([
      `borrow ${M('PRINCIPAL', P)} over ${T('TERM')}`, `Borrowing ${M('PRINCIPAL', P)} for ${T('TERM')}`, `a ${T('TERM')} ${M('PRINCIPAL', P)} loan`, `a ${M('PRINCIPAL', P)} loan`,
      `${M('PRINCIPAL', P)} personal loan repayable over ${T('TERM')}`, `Based on a loan amount of ${M('PRINCIPAL', P)} over ${T('TERM')}`, `Loan amount ${M('PRINCIPAL', P)} over ${T('TERM')}`,
      `If you borrow ${M('PRINCIPAL', P)}`, `a borrower receives a loan of ${M('PRINCIPAL', P)} for a term of ${T('TERM')}`, `Amount of credit: ${M('PRINCIPAL', P)} for ${T('TERM')}`, `Get ${M('PRINCIPAL', P)} today`,
      `A loan of ${M('PRINCIPAL', P)} repaid over ${T('TERM')}`, `Assumed borrowing of ${M('PRINCIPAL', P)} over ${T('TERM')}`, `if you are approved for a ${M('PRINCIPAL', P)} loan with a ${T('TERM')} term`,
      `Loan of ${M('PRINCIPAL', P)} over ${T('TERM')}`, `Need cash? ${M('PRINCIPAL', P)} in your account in minutes`, `${M('PRINCIPAL', P)} over ${T('TERM')}`, `On an assumed loan amount of ${M('PRINCIPAL', P)}`, `You take a loan for ${M('PRINCIPAL', P)} with a tenure of ${T('TERM')}`, `Financing of ${M('PRINCIPAL', P)}, tenor ${T('TERM')}`]));
    if (!lump) {
      const p = M('PAYMENT', pay);
      S(pick([`${N} of ${p}`, `you would make ${N} of ${p}`, `${freq} repayments of ${p}`, `${freq} repayment ${p}`, `at ${p} per ${per}`, `with ${freq} payments of ${p}`, `you'll pay just ${p} per ${per}`, `repay ${p} a ${per} for ${T('TERM')}`, `${N} at ${p}`, `followed by ${N} of ${p}`, `your ${freq} payment would be ${p}`, `only ${p}/${per}`, `[[NPAY|${pays}]] x ${p}`.replace(`${pays}]] x`, `${pays} x]]`), `EMI of ${p} for ${T('TERM')}`, `repayable in ${N} of ${p}`, `the amount payable would be ${N} of ${p} per ${per}`, `pay back ${p} every ${per}, ${N}`, `${p} x [[NPAY|${pays}]]`.replace('x [[NPAY|', '[[NPAY|x ')]));
      if (useLast) S(pick([`with one final repayment of ${M('LAST', last)}`, `and a final payment of ${M('LAST', last)}`, `(final payment ${M('LAST', last)})`, `Optional final balloon payment of ${M('LAST', last)}`, `plus a last instalment of ${M('LAST', last)}`, `and [[OTHER|1 final payment]] of ${M('LAST', last)}`]));
    } else S(pick([`repay ${M('TOTAL', pay)} after ${T('TERM')}`, `one repayment of ${M('TOTAL', pay)} due in ${T('TERM')}`, `pay back ${M('TOTAL', pay)} in ${T('TERM')}`, `Single repayment of ${M('TOTAL', pay)} on day ${days}`, `the fee is ${M('COST', pay - P)} for ${T('TERM')}`, `costs ${M('COST', pay - P)}, due on your next payday in ${T('TERM')}`, `[[FEEPCT|$${(3 + Math.floor(r() * 25))} per $100]] borrowed for ${T('TERM')}`]));
    if (chance(0.65)) S(pick([`Total amount payable ${M('TOTAL', total)}`, `total repayable ${M('TOTAL', total)}`, `Total repayment: ${M('TOTAL', total)}`, `total amount repayable of ${M('TOTAL', total)}`, `and a total amount payable of ${M('TOTAL', total)}`, `Total amount repayable would be ${M('TOTAL', total)}`, `you repay ${M('TOTAL', total)} in total`, `for a total of ${M('TOTAL', total)}`, `total cost ${M('TOTAL', total)}`, `bringing the total paid to ${M('TOTAL', total)}`]));
    if (chance(0.35)) S(pick([`Total cost of credit ${M('COST', total - P)}`, `Cost of Credit ${M('COST', total - P)}`, `Interest: ${M('COST', total - P)}`, `including interest of ${M('COST', total - P)}`, `total interest ${M('COST', total - P)}`, `total charge for credit is ${M('COST', total - P)}`, `you pay ${M('COST', total - P)} in interest`, `finance charge of ${M('COST', total - P)}`]));
    if (fee) S(pick([`${feeName} ${M('FEE', fee)}`, `a ${pc('FEEPCT', feeP)} ${feeName}`, `with ${/^[aeiou]/.test(feeName) ? 'an' : 'a'} ${feeName} of ${pc('FEEPCT', feeP)} (${M('FEE', fee)})`, `${feeName} of ${M('FEE', fee)} deducted from the loan`, `plus ${feeName} of ${M('FEE', fee)}`, `including a ${M('FEE', fee)} ${feeName}`, `${feeName}: ${pc('FEEPCT', feeP)}`, `less a ${feeName} of ${M('FEE', fee)}, so you receive ${M('NET', P - fee)}`, `with a ${pc('FEEPCT', feeP)} ${feeName} and an amount financed of ${M('NET', P - fee)}`, `Of this, ${M('NET', P - fee)} is paid to you`]));
    if (chance(0.6)) S(pick([`Interest rate ${pc('RATE', rate)} ${rateWord}`, `at an interest rate of ${pc('RATE', rate)} ${rateWord}`, `Rate of interest ${pc('RATE', rate)} per annum variable`, `at ${pc('RATE', rate)} p.a. (fixed)`, `annual interest rate of ${pc('RATE', rate)} (fixed)`, `@ ${pc('RATE', rate)} pa`, `a rate of ${pc('RATE', rate)}`, `${pc('RATE', rate)} flat rate per year`, `interest ${pc('MRATE', rate / 12)} per month`, `${pc('MRATE', rate / 12)} monthly markup`, `at just ${pc('MRATE', rate / 12)} a month`, `${pc('DRATE', 0.008)} per day`, `daily interest of ${pc('DRATE', 0.005)}`]));
    if (chance(0.65)) S(pick([`Representative ${pc('APR', rate * 1.1)} APR`, `${pc('APR', rate * 1.1)} APR (fixed)`, `${pc('APR', rate * 1.1)} APR Representative`, `Representative APR ${pc('APR', rate * 1.1)}`, `corresponding APR of ${pc('APR', rate * 1.1)}`, `with an APR of ${pc('APR', rate * 1.1)}`, `results in a ${pc('APR', rate * 1.1)} APR`, `APR: ${pc('APR', rate * 1.1)}`, `annual percentage rate of ${pc('APR', rate * 1.1)}`, `comparison rate ${pc('APR', rate * 1.1)}`]));
    if (chance(0.3)) for (let i = seg.length - 1; i > 1; i--) { const j = 1 + Math.floor(r() * i); [seg[i], seg[j]] = [seg[j], seg[i]]; }
  }
  let text = lender + (seg.length === 1 ? seg[0] : seg.join(join)) + (join === ', ' || join === '. ' ? '.' : '');
  const D = x => `[[OTHER|${cur}${Math.round(x).toLocaleString('en-US')}]]`;
  const noise = [`Loans from ${D(P / 5 + 1)} to ${D(P * 5)}`, `Rates from [[OTHER|${(rate * 80).toFixed(1)}%]] to [[OTHER|${(rate * 150).toFixed(1)}%]] APR`, `Loan terms from [[OTHER|3 months]] to [[OTHER|60 months]]`, `Maximum APR [[OTHER|${(rate * 200).toFixed(1)}%]]`, `Late payment fee ${D(pick([12, 15, 25, 30]))}`, `A late fee of ${D(15)} applies after [[OTHER|7 days]]`, `Borrow up to ${D(P * 4)}`, `Decision in [[OTHER|2 days]]`, `The maximum APR you will be offered is [[OTHER|${(rate * 180).toFixed(0)}%]]`, `Save up to ${D(P / 10 + 3)} when you switch`, `Repay early with [[OTHER|0%]] penalty`, `APRs range from [[OTHER|7.99%]] to [[OTHER|35.99%]]`, `Terms of [[OTHER|12]] to [[OTHER|60 months]] available`.replace('[[OTHER|12]]', '12'), `A returned payment fee of ${D(30)} may apply`, `Minimum income ${D(P * 3)}`, `[[OTHER|0.25%]] autopay discount included`, `Prices from ${D(P / 2 + 7)}`];
  const k = chance(0.45) ? 1 + Math.floor(r() * 2) : 0;
  for (let i = 0; i < k; i++) { const s = pick(noise); text = chance(0.25) ? s + '. ' + text : text + ' ' + s + '.'; }
  if (chance(0.12)) text = text.toLowerCase(); else if (chance(0.05)) text = text.replace(/\[\[(\w+)\|([^\]]*)\]\]/g, (m, a, b) => `[[${a}|${b.toUpperCase()}]]`);
  // hide percentages sometimes, the way the test does
  if (chance(0.35)) text = text.replace(/\[\[(?:APR|RATE|MRATE|DRATE|OTHER|FEEPCT)\|[\d.]+ ?(?:%|percent)\]\]/gi, '[hidden]');
  let plain = '', gold = [], i = 0;
  for (const m of text.matchAll(/\[\[(\w+)\|([^\]]*)\]\]/g)) { plain += text.slice(i, m.index); const s = plain.length; plain += m[2]; gold.push({ role: m[1].toUpperCase(), start: s, end: plain.length }); i = m.index + m[0].length; }
  plain += text.slice(i);
  return { text: plain, gold };
}
const cap = s => s[0].toUpperCase() + s.slice(1);
