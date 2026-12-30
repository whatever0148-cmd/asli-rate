// Makes practice loan offers. Every number carries its true role, so the reader can be trained without any real ad.
import { levelPayment } from '../src/apr.mjs';
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function makeOffer(r) {
  const pick = a => a[Math.floor(r() * a.length)], chance = p => r() < p;
  const cur = pick(['£', '£', '£', '$', '$', '$', '€', '€', '₹', 'Rs. ', 'Rs ', 'PKR ', 'Rs.', '₨ ', 'A$', 'R', '₱']);
  const south = /₹|Rs|PKR|₨/.test(cur);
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

  // Shops, apps and text messages in South Asia: advance, qist, receive-and-repay, tax on the fee, spellings from a phone
  if (chance(south ? 0.45 : 0.07)) {
    const L = (role, x) => (x % 1e5 === 0 && chance(0.6) ? `[[${role}|${chance(0.6) ? pick(['Rs ', 'Rs. ', '₹']) : ''}${x / 1e5} ${pick(['lakh', 'lac', 'lakhs'])}]]` : chance(0.12) ? `[[${role}|${Math.round(x).toLocaleString('en-US')}]] ${''}`.trim() : M(role, x));
    const Q = pick(['qist', 'installment', 'instalment', 'EMI', 'monthly qist', 'qist', 'mahana qist']), many = pick(['qist', 'installments', 'instalments', 'monthly installments', 'EMIs', 'aqsat', 'months qist']);
    const mo = `[[TERM|${n % 12 === 0 && chance(0.4) ? `${n / 12} ${pick(['saal', 'year', 'years', 'yr'])}` : `${n} ${pick(['months', 'mahine', 'mnths', 'month', 'months'])}`}]]`;
    const taxed = fee && chance(0.4), tx = pick(['GST', 'FED', 'GST', 'tax']), tp = pick([13, 15, 16, 18]);
    const feeText = role => { const nm = pick(['processing fee', 'service charges', 'service charge', 'processing charges', 'platform fee', 'documentation charges', 'file charges', feeName]), val = chance(0.6) ? M('FEE', fee) : pc('FEEPCT', feeP);
      return `${nm}${pick([' ', ': ', ' of ', ' is '])}${val}${taxed ? pick([` + [[OTHER|${tp}%]] ${tx}`, ` + ${tx} [[OTHER|${tp}%]] (${M('FEE', Math.round(fee * tp / 100))})`, ` plus ${tx} [[OTHER|${tp}%]]`, ` + ${M('FEE', Math.round(fee * tp / 100))} ${tx}`]) : ''}${pick(['', '', ' deducted', ' deducted upfront', ' kaat kar', ' in advance'])}`; };
    const kind = lump ? 'app' : pick(['shop', 'shop', 'bank', 'bank', 'slip']);
    if (kind === 'app') {
      const cut = Math.round(P * pick([0.1, 0.15, 0.2, 0.25, 0.3])), back = Math.round(P + (chance(0.5) ? pay - P : cut));
      S(pick([`Loan ${L('PRINCIPAL', P)}. You will receive ${L('NET', P - cut)}. Repay ${L('TOTAL', back)} after ${T('TERM')}`, `Loan approved ${L('PRINCIPAL', P)}, ${pick(['service charge', 'processing fee', 'service fee'])} ${M('FEE', cut)} deducted, repay ${L('TOTAL', back)} in ${T('TERM')}`, `Loan ${L('PRINCIPAL', P)}, return ${L('TOTAL', back)} in ${T('TERM')}`, `${L('PRINCIPAL', P)} loan, wapas ${L('TOTAL', back)} ${T('TERM')} mein`, `Gold loan ${L('PRINCIPAL', P)} for ${T('TERM')}, markup ${M('COST', back - P)}, total ${L('TOTAL', back)}`, `flat monthly interest of ${pc('MRATE', 0.05)} on ${L('PRINCIPAL', P)}, total interest ${M('COST', back - P)}, repay ${L('TOTAL', back)} after ${T('TERM')}`, `Get ${L('PRINCIPAL', P)} now, pay back ${L('TOTAL', back)} within ${T('TERM')}`, `Loan amount: ${L('PRINCIPAL', P)}${join}Term: ${T('TERM')}${join}Total interest: ${M('COST', back - P)}${join}Total repayment = ${M('PRINCIPAL', P)} + ${M('COST', back - P)} = ${M('TOTAL', back)}`, `${M('PRINCIPAL', P)} loan over ${T('TERM')} would cost ${M('COST', back - P)} in interest, with total repayment of ${M('TOTAL', back)}`, `Loan amount: ${L('PRINCIPAL', P)}${join}Tenure: ${T('TERM')}${join}Total repayable: ${L('TOTAL', back)}`, `A ${M('COST', cut)} ${pick(['fee', 'charge'])} on ${M('PRINCIPAL', P)} for ${T('TERM')}`, `Borrow ${M('PRINCIPAL', P)}. ${pick(['Fee', 'Charge', 'Service fee'])} ${M('FEE', cut)}. Due in ${T('TERM')}`, `You receive ${L('NET', P - cut)} in your ${pick(['account', 'wallet', 'JazzCash', 'Easypaisa'])} and pay ${L('TOTAL', back)} on day [[TERM|${days} days]]`]));
    } else if (kind === 'shop') {
      const item = pick(['Bike', 'Mobile', 'Fridge', 'AC', 'Honda CD 70', 'Laptop', 'Solar panel', 'Car', 'LED TV', 'Washing machine', 'Phone']), d = pick([0.1, 0.2, 0.25, 0.3, 0.4]), price = Math.round(P / (1 - d)), adv = price - P;
      S(pick([`${item} price ${L('PRICE', price)}`, `${item} ${L('PRICE', price)} cash`, `${item} cash price ${L('PRICE', price)}`, `${item}: ${L('PRICE', price)}`, `${item} worth ${L('PRICE', price)}`, `naqad qeemat ${L('PRICE', price)}`, `${item} ka cash rate ${L('PRICE', price)}`]));
      S(pick([`${pick(['Advance', 'advance payment', 'Down payment', 'advance'])} ${chance(0.3) ? `[[DEPPCT|${Math.round(d * 100)}%]]` : L('DEPOSIT', adv)}`, `Pay ${L('DEPOSIT', adv)} advance`, `only [[DEPPCT|${Math.round(d * 100)}%]] ${pick(['advance', 'down payment', 'deposit'])}`]));
      if (chance(0.15)) S(`financed amount ${L('PRINCIPAL', P)}`);
      S(pick([`[[NPAY|${n} ${many}]] ${M('PAYMENT', pay)} ${pick(['each', '', 'mahana', 'per month'])}`, `${mo} qist ${M('PAYMENT', pay)} ${pick(['mahana', 'per month', ''])}`, `${mo} x ${M('PAYMENT', pay)}`, `${Q} ${M('PAYMENT', pay)} for ${mo}`, `baqi ${mo} mein, ${Q} ${M('PAYMENT', pay)}`, `[[NPAY|${n} ${many}]] of ${M('PAYMENT', pay)}`]));
      if (chance(0.2)) S(`total ${L('TOTAL', total + (chance(0.5) ? adv : 0))}`);
      if (chance(0.25)) S(pick([`${pc('MRATE', rate / 12)} markup per month`, `markup ${pc('RATE', rate)}`]));
      if (useLast) S(pick([`akhri qist ${M('LAST', last)}`, `last qist ${M('LAST', last)} ki`, `aur akhri qist ${M('LAST', last)}`]));
      if (fee && chance(0.4)) S(feeText());
    } else if (kind === 'bank') {
      S(pick([`Personal loan of ${L('PRINCIPAL', P)} for ${mo}`, `Personal loan ${L('PRINCIPAL', P)}`, `${L('PRINCIPAL', P)} ${pick(['car financing', 'loan', 'personal loan', 'gold loan', 'home loan', 'business loan'])}, ${mo}`, `Loan amt ${L('PRINCIPAL', P)} for ${mo}`, `Loan of ${L('PRINCIPAL', P)}`, `Finance amount ${L('PRINCIPAL', P)}`]));
      S(mo); if (chance(0.7)) S(`${Q} ${M('PAYMENT', pay)}${pick(['', '', ' per month', '/month', ' mahana'])}`);
      if (chance(0.6)) S(pick([`${pick(['Markup', 'Profit rate', 'Interest', 'Mark-up'])} ${pc('RATE', rate)} ${pick(['per annum', 'p.a.', 'p.a. reducing', 'flat', 'yearly'])}`, `at ${pc('MRATE', rate / 12)} per month ${pick(['reducing', 'flat', ''])}`, `Interest ${pc('MRATE', rate / 12)} per month`, `@${pc('RATE', rate)}`]));
      if (fee) S(feeText());
    } else if (chance(0.35)) {
      // headings carry the currency, cells are bare; and apps that write their sums out
      const bare = (role, x) => `[[${role}|${Math.round(x).toLocaleString('en-US')}]]`, cu = pick(['(Rs.)', '(PKR)', '(Rs)', '(INR)']);
      if (chance(0.5)) { const adv = Math.round(P * 0.25); S(pick([`Price ${cu}: ${bare('PRICE', P + adv)}`, `Model: Honda CD70 | Price ${cu}: ${bare('PRICE', P + adv)}`])); S(`Down Payment${chance(0.4) ? ' (25%)'.replace('25%', '[[DEPPCT|25%]]') : ''} ${cu}: ${bare('DEPOSIT', adv)}`); if (chance(0.5)) S(`Processing Fee ${cu}: ${bare('FEE', fee || 1800)}`); S(`${pick(['Months', 'Tenure (months)', 'No. of months'])}: [[TERM|${n}]]`); S(`Monthly ${pick(['Installment', 'Instalment', 'Payment'])} ${cu}: ${bare('PAYMENT', pay)}`); }
      else { S(`Loan Amount: ${M('PRINCIPAL', P)}`); S(`Tenure: ${mo}`); S(`Total ${pick(['Interest', 'Markup', 'Service Charges'])}: ${M('PRINCIPAL', P).replace('PRINCIPAL', 'OTHER')} ${pick(['*', '×', 'x'])} [[OTHER|${(rate * 100).toFixed(1)}%]] ${pick(['*', '×'])} ${n}/12 = ${M('COST', total - P)}`); S(`Total Repayment Amount: ${M('PRINCIPAL', P)} + ${M('COST', total - P)} = ${M('TOTAL', total)}`); if (chance(0.6)) S(`Monthly ${pick(['installment', 'payment'])}: ${M('PAYMENT', pay)}`); }
    } else {
      S(`${pick(['Loan Amount', 'Sanctioned amount', 'Principal'])}: ${M('PRINCIPAL', P)}`); S(`Tenure: ${mo}`); if (fee) S(cap(feeText()));
      if (fee && chance(0.4)) S(`${pick(['Disbursed amount', 'Amount credited', 'Net disbursement', 'In hand'])}: ${M('NET', P - fee)}`);
      if (chance(0.5)) S(`Interest: ${M('COST', total - P)}`); S(`${pick(['EMI', 'Monthly EMI', 'Monthly repayment'])}: ${M('PAYMENT', pay)}`); if (chance(0.5)) S(`${pick(['Total repayment', 'Total payable', 'Total Repayment Amount'])}: ${M('TOTAL', total)}`);
      if (chance(0.4)) S(`APR: ${pc('APR', rate * 1.1)}`); if (chance(0.3)) S(`Interest rate: ${pc('RATE', rate)} p.a.`);
    }
  // A bare row from a table with no headings
  } else if (!lump && chance(0.03)) S([M('PRINCIPAL', P), chance(0.6) ? N : T('TERM'), ...(chance(0.5) ? [M('PAYMENT', pay)] : []), `${pc('APR', rate * 1.1)} APR`, ...(chance(0.7) ? [M('TOTAL', total)] : [])].join(pick([' | ', ' · ', ', ', ' - '])));
  // US fee boxes: the finance charge is broken into parts
  else if (chance(0.06)) {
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
    if (dep) rows.push(pick(['Cash price', 'Vehicle price', 'Purchase price', 'On the road price', 'Price']) + sep + M('PRICE', P + dep), pick(['Deposit', 'Customer deposit', 'Down payment', 'Initial deposit', 'Advance payment', 'Deposit amount', 'Deposit amount ([[DEPPCT|10%]])', 'Deposit ([[DEPPCT|10%]])', 'Down payment ([[DEPPCT|10%]])', 'Down payment (around [[DEPPCT|10%]])']) + sep + M('DEPOSIT', dep), ...(chance(0.25) ? [pick(['Dealer deposit contribution', 'Finance deposit contribution', 'Manufacturer contribution', 'Deposit contribution']) + sep + `[[OTHER|${cur}${pick([250, 500, 750, 1000, 1500])}]]`] : []));
    rows.push(pick(['Loan amount', 'Amount borrowed', 'Amount of credit', 'Total amount of credit', 'Amount financed', 'Principal', 'Borrow', 'Loan', 'You borrow', 'Amount', 'Amount to finance', 'Principal amount', 'Credit amount', 'Cash advance']) + sep + M('PRINCIPAL', P));
    rows.push(pick(['Term', 'Loan term', 'Tenure', 'Duration', 'Repayment period', 'Length of agreement', 'Agreement length', 'Period', 'Over', 'Due in']) + sep + T('TERM'));
    if (!lump) rows.push(pick([cap(freq) + ' payment', cap(freq) + ' repayment', 'Repayment', 'Instalment', 'EMI', 'Your EMI amount', 'Monthly amortization', `Repayment (includes ${cur}${pick(['2.50', '5', '10'])} service fee)`,  'Payment amount', 'Amount of payments', cap(freq) + ' instalment', 'You pay', 'Cost per ' + per]) + sep + M('PAYMENT', pay) + (chance(0.15) ? ` x [[NPAY|${pays}]]`.replace('x [[NPAY|', '[[NPAY|x ') : ''));
    if (!lump && chance(0.3)) rows.push(pick(['Number of payments', 'No. of instalments', 'Number of repayments', 'Payments', 'Instalments', 'Installments']) + sep + `[[NPAY|${pays}]]`);
    if (useLast) rows.push(pick(['Final payment', 'Optional final payment', 'Balloon payment', 'Last payment', 'Optional Final Repayment', `Optional Final Repayment (including ${cur}10 Purchase Fee)`, 'Guaranteed Future Value']) + sep + M('LAST', last));
    if (chance(0.7)) rows.push(pick(['Total amount payable', 'Total repayable', 'Total of payments', 'Total to repay', 'Total repayment', 'Total payable', 'You repay', 'Total cost', 'Amount due', 'Total payment']) + sep + M('TOTAL', total));
    if (chance(0.45)) rows.push(pick(['Total cost of credit', 'Cost of credit', 'Total interest', 'Finance charge', 'Interest amount', 'Interest payable', 'Total charge for credit', 'Cost of borrowing', 'Total Markup', 'Total Interest Fee', 'Interest', 'Total interest payable', 'Credit charge', 'Charges']) + sep + M('COST', total - P));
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
    } else S(pick([`repay ${M('TOTAL', pay)} after ${T('TERM')}`, `one repayment of ${M('TOTAL', pay)} due in ${T('TERM')}`, `pay back ${M('TOTAL', pay)} in ${T('TERM')}`, `Single repayment of ${M('TOTAL', pay)} on day ${days}`, `the fee is ${M('COST', pay - P)} for ${T('TERM')}`, `with a fee of ${M('COST', pay - P)}, due in ${T('TERM')}`, `costs ${M('COST', pay - P)}, due on your next payday in ${T('TERM')}`, `[[FEEPCT|$${(3 + Math.floor(r() * 25))} per $100]] borrowed for ${T('TERM')}`]));
    if (chance(0.65)) S(pick([`Total amount payable ${M('TOTAL', total)}`, `total repayable ${M('TOTAL', total)}`, `Total repayment: ${M('TOTAL', total)}`, `total amount repayable of ${M('TOTAL', total)}`, `and a total amount payable of ${M('TOTAL', total)}`, `Total amount repayable would be ${M('TOTAL', total)}`, `you repay ${M('TOTAL', total)} in total`, `for a total of ${M('TOTAL', total)}`, `total cost ${M('TOTAL', total)}`, `bringing the total paid to ${M('TOTAL', total)}`, `${M('TOTAL', total)} total repayment amount`, `${M('TOTAL', total)} total`, `= ${M('TOTAL', total)} total repayable`]));
    if (chance(0.35)) S(pick([`Total cost of credit ${M('COST', total - P)}`, `Cost of Credit ${M('COST', total - P)}`, `Interest: ${M('COST', total - P)}`, `including interest of ${M('COST', total - P)}`, `total interest ${M('COST', total - P)}`, `total charge for credit is ${M('COST', total - P)}`, `you pay ${M('COST', total - P)} in interest`, `finance charge of ${M('COST', total - P)}`, `${M('COST', total - P)} interest over ${T('TERM')}`, `${M('COST', total - P)} interest`, `cost of borrowing ${M('COST', total - P)}`, `${M('COST', total - P)} (interest)`]));
    if (fee) S(pick([`${feeName} ${M('FEE', fee)}`, `a ${pc('FEEPCT', feeP)} ${feeName}`, `with ${/^[aeiou]/.test(feeName) ? 'an' : 'a'} ${feeName} of ${pc('FEEPCT', feeP)} (${M('FEE', fee)})`, `${feeName} of ${M('FEE', fee)} deducted from the loan`, `plus ${feeName} of ${M('FEE', fee)}`, `including a ${M('FEE', fee)} ${feeName}`, `${feeName}: ${pc('FEEPCT', feeP)}`, `less a ${feeName} of ${M('FEE', fee)}, so you receive ${M('NET', P - fee)}`, `with a ${pc('FEEPCT', feeP)} ${feeName} and an amount financed of ${M('NET', P - fee)}`, `Of this, ${M('NET', P - fee)} is paid to you`]));
    if (chance(0.6)) S(pick([`Interest rate ${pc('RATE', rate)} ${rateWord}`, `at an interest rate of ${pc('RATE', rate)} ${rateWord}`, `Rate of interest ${pc('RATE', rate)} per annum variable`, `at ${pc('RATE', rate)} p.a. (fixed)`, `annual interest rate of ${pc('RATE', rate)} (fixed)`, `@ ${pc('RATE', rate)} pa`, `a rate of ${pc('RATE', rate)}`, `${pc('RATE', rate)} flat rate per year`, `interest ${pc('MRATE', rate / 12)} per month`, `${pc('MRATE', rate / 12)} monthly markup`, `at just ${pc('MRATE', rate / 12)} a month`, `${pc('DRATE', 0.008)} per day`, `daily interest of ${pc('DRATE', 0.005)}`]));
    if (chance(0.65)) S(pick([`Representative ${pc('APR', rate * 1.1)} APR`, `${pc('APR', rate * 1.1)} APR (fixed)`, `${pc('APR', rate * 1.1)} APR Representative`, `Representative APR ${pc('APR', rate * 1.1)}`, `corresponding APR of ${pc('APR', rate * 1.1)}`, `with an APR of ${pc('APR', rate * 1.1)}`, `results in a ${pc('APR', rate * 1.1)} APR`, `APR: ${pc('APR', rate * 1.1)}`, `annual percentage rate of ${pc('APR', rate * 1.1)}`, `comparison rate ${pc('APR', rate * 1.1)}`]));
    if (chance(0.3)) for (let i = seg.length - 1; i > 1; i--) { const j = 1 + Math.floor(r() * i); [seg[i], seg[j]] = [seg[j], seg[i]]; }
  }
  let text = lender + (seg.length === 1 ? seg[0] : seg.join(join)) + (join === ', ' || join === '. ' ? '.' : '');
  const D = x => `[[OTHER|${cur}${Math.round(x).toLocaleString('en-US')}]]`;
  const noise = [`Loans from ${D(P / 5 + 1)} to ${D(P * 5)}`, `Rates from [[OTHER|${(rate * 80).toFixed(1)}%]] to [[OTHER|${(rate * 150).toFixed(1)}%]] APR`, `Loan terms from [[OTHER|3 months]] to [[OTHER|60 months]]`, `Maximum APR [[OTHER|${(rate * 200).toFixed(1)}%]]`, `Late payment fee ${D(pick([12, 15, 25, 30]))}`, `A late fee of ${D(15)} applies after [[OTHER|7 days]]`, `Borrow up to ${D(P * 4)}`, `Decision in [[OTHER|2 days]]`, `The maximum APR you will be offered is [[OTHER|${(rate * 180).toFixed(0)}%]]`, `Save up to ${D(P / 10 + 3)} when you switch`, `Repay early with [[OTHER|0%]] penalty`, `APRs range from [[OTHER|7.99%]] to [[OTHER|35.99%]]`, `Terms of [[OTHER|12]] to [[OTHER|60 months]] available`.replace('[[OTHER|12]]', '12'), `A returned payment fee of ${D(30)} may apply`, `Minimum income ${D(P * 3)}`, `[[OTHER|0.25%]] autopay discount included`, `Prices from ${D(P / 2 + 7)}`, `Monthly income of at least ${D(P / 3)} needed`, `Apply with CNIC only`, `Rates [[OTHER|4.29%]]-[[OTHER|9.99%]] with autopay`, `Your current payment of ${D(P / 9 + 12)} would go away`, `Cashback of ${D(P / 20 + 5)}`];
  const k = chance(0.45) ? 1 + Math.floor(r() * 2) : 0;
  for (let i = 0; i < k; i++) { const s = pick(noise); text = chance(0.25) ? s + '. ' + text : text + ' ' + s + '.'; }
  // spellings from a phone
  if (chance(south ? 0.2 : 0.05)) for (const [a, b] of [[/\bpayments?\b/gi, 'pymt'], [/\bamount\b/gi, 'amt'], [/\bcharges?\b/gi, 'chrg'], [/\brepay\b/gi, 'pay bak'], [/\breceive\b/gi, 'recieve'], [/\binstall?ments?\b/gi, 'instalmnt'], [/\bprocessing\b/gi, 'procesing'], [/\bmonthly\b/gi, 'mnthly']]) if (chance(0.5)) text = text.replace(/\[\[[^\]]*\]\]|[^\[]+/g, m => (m.startsWith('[[') ? m : m.replace(a, b)));
  if (chance(0.12)) text = text.toLowerCase(); else if (chance(0.05)) text = text.replace(/\[\[(\w+)\|([^\]]*)\]\]/g, (m, a, b) => `[[${a}|${b.toUpperCase()}]]`);
  // hide percentages sometimes, the way the test does
  if (chance(0.35)) text = text.replace(/\[\[(?:APR|RATE|MRATE|DRATE|OTHER|FEEPCT|DEPPCT)\|[\d.]+ ?(?:%|percent)\]\]/gi, '[hidden]');
  let plain = '', gold = [], i = 0;
  for (const m of text.matchAll(/\[\[(\w+)\|([^\]]*)\]\]/g)) { plain += text.slice(i, m.index); const s = plain.length; plain += m[2]; gold.push({ role: m[1].toUpperCase(), start: s, end: plain.length }); i = m.index + m[0].length; }
  plain += text.slice(i);
  return { text: plain, gold };
}
const cap = s => s[0].toUpperCase() + s.slice(1);
