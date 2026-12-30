// Labels each number with the job it does in the offer. A softmax classifier over the words around it.
export const ROLES = {
  money: ['PRINCIPAL', 'PAYMENT', 'LAST', 'TOTAL', 'COST', 'FEE', 'DEPOSIT', 'PRICE', 'NET', 'OTHER'],
  percent: ['APR', 'RATE', 'MRATE', 'DRATE', 'FEEPCT', 'DEPPCT', 'OTHER'],
  time: ['TERM', 'OTHER'],
  count: ['NPAY', 'OTHER'],
};
const KEEP = /[a-z]+(?:'[a-z]+)?|[£€$₹%]|[:;|=.()+/@-]|\d[\d,.]*/gi;
const toks = s => (s.toLowerCase().match(KEEP) || []).map(w => (/^\d/.test(w) ? '#' : w));

export function features(text, mentions, i) {
  const m = mentions[i], f = ['b'];
  text = mentions.clean ?? text;
  const left = text.slice(Math.max(0, m.start - 260), m.start).replace(/~+/g, ' '), right = text.slice(m.end, m.end + 200).replace(/~+/g, ' ');
  const L = toks(left.slice(-90)).slice(-8), R = toks(right.slice(0, 70)).slice(0, 6);
  const at = (a, k) => a[k] ?? '<>';
  for (let k = 1; k <= 3; k++) { f.push(`l${k}=${at(L, L.length - k)}`, `r${k}=${at(R, k - 1)}`); }
  L.forEach(w => /[a-z]/.test(w) && f.push('L=' + w));
  R.forEach(w => /[a-z]/.test(w) && f.push('R=' + w));
  for (let k = 0; k + 1 < L.length; k++) f.push(`LL=${L[k]}_${L[k + 1]}`);
  for (let k = 0; k + 1 < R.length; k++) f.push(`RR=${R[k]}_${R[k + 1]}`);
  // nearest heading, for tables pasted as "Loan amount: £500 | Fee: £20"
  const head = left.slice(-60).match(/([a-z][a-z ()/'-]{2,40})\s*[:=|]\s*(?:\S\s)?$/i);
  if (head) for (const w of toks(head[1])) f.push('H=' + w);
  if (/^\s*[-–]\s*[£€$₹\d]|^\s*(?:to|and|–)\s+[£€$₹\d]/i.test(text.slice(m.end, m.end + 8))) f.push('rangeR');
  if (/(?:to|and|[-–]|between|from|up to|maximum|minimum)\s*$/i.test(text.slice(0, m.start).slice(-10))) f.push('rangeL');
  if (m.type === 'money') {
    const vals = [...new Set(mentions.filter(x => x.type === 'money').map(x => x.value))].sort((a, b) => b - a);
    const r = vals.indexOf(m.value);
    f.push('rank=' + Math.min(r, 4), 'low=' + Math.min(vals.length - 1 - r, 3), 'nm=' + Math.min(vals.length, 5));
    if (m.value % 100 === 0) f.push('round');
    if (/\.\d\d/.test(m.raw)) f.push('cents');
    if (mentions.find(x => x.type === 'money') === m) f.push('first');
  } else {
    f.push('v=' + (m.value < 2 ? 'one' : m.value < 7 ? 'few' : m.value < 61 ? 'mid' : 'big'), 'u=' + (m.unit ?? m.freq ?? ''));
    if (m.per100) f.push('per100');
    if (mentions.find(x => x.type === m.type) === m) f.push('first');
  }
  return f;
}

export function logProbs(model, type, feats) {
  const roles = ROLES[type], W = model[type], s = roles.map(() => 0);
  for (const f of feats) { const w = W[f]; if (w) for (let k = 0; k < s.length; k++) s[k] += w[k]; }
  const mx = Math.max(...s), z = Math.log(s.reduce((a, x) => a + Math.exp(x - mx), 0)) + mx;
  return s.map(x => x - z);
}
