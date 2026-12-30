// Offers written the way people send them, each with the rate worked out separately. null = nobody could tell; [a, b] = two fair readings.
import test from 'node:test'; import assert from 'node:assert/strict';
import { readOffer } from '../src/read.mjs';
const CASES = [
  ["Borrow £1,000 for 12 months, repay £1,200 total",[20,42.5]],
  ["Loan amount Rs. 25,000. Service charge Rs. 3,750 deducted. Total repayment Rs. 32,500 in 30 days.",644],
  ["Bike price Rs. 180,000, advance Rs. 60,000, 12 months qist Rs. 12,500 mahana",43.3],
  ["Car loan Rs 2,500,000 for 5 years at KIBOR + 3%. Processing fee Rs 10,000.",null],
  ["₹50,000 loan. Interest 1.5% per month flat, 12 months. Processing fee ₹999 + 18% GST.",36.5],
  ["Personal loan PKR 500,000. Markup 24% per annum. 24 months. Processing fee Rs 5,000 + FED 16%.",25.2],
  ["Personal loan of 5 lakh for 3 years at 18% p.a. reducing. EMI Rs 18,076",18],
  ["Loan of ₹1,00,000 at 1% per month reducing for 24 months. EMI ₹4,707. Processing fee ₹2,000 + GST 18% (₹360).",14.4],
  ["Haier fridge Rs 95,000 cash. Installment plan: advance 30% and 12 months x Rs 7,500",59.9],
  ["Loan amount: Rs. 50,000/-. Tenure: 90 days. Total repayable: Rs. 68,000/-. Processing fee Rs. 2,500/- deducted upfront.",[175.2,243.9]],
  ["Loan Rs 10,000. You will receive Rs 7,500. Repay Rs 10,000 after 7 days.",1738],
  ["Honda CD 70 price Rs 160,000. Advance Rs 60,000. 12 monthly qist Rs 12,500 each.",82.4],
  ["Dear customer u r aproved 4 loan Rs25000. Service chrg Rs3750 deducted. Repay Rs32500 in 30 dys.",644],
  ["Loan amt Rs.20,000 for 6 mnths. Processing fee 3% + 18% GST on fee. EMI Rs 3,571. Interest 2% per month.",36.9],
  ["Loan 10,000 rupees, return 13,000 in 1 month",360],
  ["Borrow $400. Fee $60. Due in 2 weeks.",391],
  ["Rs 10 lakh car financing, 5 saal, qist Rs 26,500 per month",20],
  ["A $45 fee on $300 for 14 days is about 391% APR.",391],
  ["Deferral period 6 months. Amount of credit £6,400. 78 monthly payments of £115.67.",9.93],
  ["Borrow £500 today. Repay £650 in 30 days. £50 fee included.",2300],
];
for (const [text, want] of CASES) test(text.slice(0, 70), () => {
  const r = readOffer(text);
  if (want == null) { assert.equal(r.apr, null); assert.ok(r.ask.length); }
  else if (Array.isArray(want)) { assert.ok(r.range, 'gives a range'); assert.ok(Math.abs(r.range[0] - want[0]) < 2 && Math.abs(r.range[1] - want[1]) < 3, r.range.join(' to ')); assert.ok(r.ask.length); }
  else { assert.equal(r.range, undefined); assert.ok(Math.abs(r.apr - want) <= Math.max(0.6, 0.025 * want), `${r.apr} is not ${want}`); }
});
test('a lease is not a loan', () => { const r = readOffer('Lease a new car for $329/mo. 36 months, $3,499 due at signing.'); assert.equal(r.apr, null); assert.match(r.ask[0], /lease/); });
test('a final payment with no figure stops the answer', () => { const r = readOffer('Car price £16,750, £2,000 deposit, 48 monthly payments of £189. Optional final payment applies at the end.'); assert.equal(r.apr, null); assert.match(r.ask[0], /final payment/); });
test('late fees and income limits are not part of the loan', () => { const r = readOffer('Borrow £2,000 over 12 months, 12 payments of £180. Late fee £25. Minimum income £15,000.'); assert.equal(r.terms.fee, undefined); assert.equal(r.terms.inHand, 2000); });
test('European number format', () => assert.equal(readOffer('Loan amount 24.900,00 €. 60 monthly instalments of 480,50 €').terms.principal, 24900));
