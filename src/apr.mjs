// Money maths. No reading of text happens here.
export const PER_YEAR = { daily: 365, weekly: 52, fortnightly: 26, semimonthly: 24, fourweekly: 13, monthly: 12, quarterly: 4, yearly: 1 };

// flows: [{ t: years from today, amount }], amounts the borrower pays back. inHand: cash received at t=0.
// Returns the effective yearly rate r with inHand = sum(amount / (1+r)^t), or null when there is none.
export function effectiveRate(inHand, flows) {
  if (!(inHand > 0) || !flows.length || flows.some(f => !(f.t >= 0) || !Number.isFinite(f.amount))) return null;
  const pv = x => flows.reduce((s, f) => s + f.amount * Math.exp(-x * f.t), 0); // x = ln(1+r)
  if (pv(0) < inHand * 0.9995) return null;                     // pays back less than was lent
  let lo = -0.02, hi = 1;
  while (pv(hi) > inHand && hi < 5000) hi *= 2;
  if (pv(hi) > inHand) return null;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (pv(mid) > inHand) lo = mid; else hi = mid; }
  return Math.expm1((lo + hi) / 2);
}

// 'effective' is the UK and EU rule (interest on interest counts).
// 'nominal' is the US rule: rate per payment period times periods in a year.
export function toConvention(effective, perYear, convention) {
  if (effective == null) return null;
  return convention === 'nominal' ? perYear * Math.expm1(Math.log1p(effective) / perYear) : effective;
}

export function levelPayment(principal, ratePerPeriod, n, balloon = 0) {
  if (Math.abs(ratePerPeriod) < 1e-12) return (principal - balloon) / n;
  const v = Math.pow(1 + ratePerPeriod, -n);
  return (principal - balloon * v) * ratePerPeriod / (1 - v);
}

export function schedule(n, perYear, payment, last) {
  const flows = Array.from({ length: n }, (_, k) => ({ t: (k + 1) / perYear, amount: payment }));
  if (last != null) flows[n - 1].amount = last;
  return flows;
}

// What most people work out by hand: interest over amount borrowed, divided by years.
export const backOfEnvelope = (principal, total, years) => (total - principal) / principal / years;
