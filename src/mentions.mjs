// Finds every number in an offer that could matter: money, percentages, lengths of time, counts of payments.
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, eighteen: 18, twenty: 20, 'twenty-four': 24, 'thirty-six': 36, thirty: 30, 'forty-eight': 48, sixty: 60 };
const WORD_RE = Object.keys(WORDS).sort((a, b) => b.length - a.length).join('|');
const NUM = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const CUR = String.raw`US\$|CA\$|C\$|AU\$|A\$|NZ\$|£|€|\$|₹|₨|\bRs\.?|\bPKR|\bINR|\bUSD|\bGBP|\bEUR|\bAED|\bCAD|\bAUD|\bZAR|\bKES|\bKsh\.?`;
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATES = new RegExp(String.raw`\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:${MONTH})\.?,?\s+\d{4}|(?:${MONTH})\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2})\b`, 'gi');
const FREQ = [
  ['fortnightly', /\b(?:fortnight(?:ly|s)?|bi-?weekly|every (?:two|2|other) weeks?|every 14 days)\b/i],
  ['fourweekly', /\b(?:every (?:four|4) weeks|four-?weekly|4-?weekly)\b/i],
  ['semimonthly', /\b(?:semi-?monthly|twice (?:a|per) month)\b/i],
  ['weekly', /\b(?:weekly|(?:per|a|each|every|\/)\s*(?:week|wk)|p\/?w|weeks?)\b/i],
  ['daily', /\b(?:daily|(?:per|a|each|every)\s*day)\b/i],
  ['quarterly', /\b(?:quarterly|(?:per|a|each|every)\s*quarter)\b/i],
  ['monthly', /\b(?:monthly|(?:per|a|each|every|\/)\s*(?:month|mth|mo)|p\/?m|pcm|months?|emis?)\b|\/\s*mo(?:nth)?\b/i],
  ['yearly', /\b(?:yearly|annually|annual|(?:per|a|each|every)\s*(?:year|annum)|p\.?a)\b/i],
];
export const freqOf = s => { for (const [f, re] of FREQ) if (re.test(s)) return f; return null; };
const CURRENCY = { '£': 'GBP', GBP: 'GBP', '€': 'EUR', EUR: 'EUR', '$': 'USD', 'US$': 'USD', USD: 'USD', 'C$': 'CAD', 'CA$': 'CAD', CAD: 'CAD', 'A$': 'AUD', 'AU$': 'AUD', AUD: 'AUD', 'NZ$': 'NZD', '₹': 'INR', INR: 'INR', Rs: 'INR', '₨': 'PKR', PKR: 'PKR', AED: 'AED', ZAR: 'ZAR', KES: 'KES', Ksh: 'KES' };
const toNum = s => { const w = WORDS[s.toLowerCase()]; return w ?? Number(s.replace(/,/g, '')); };

export function findMentions(text) {
  // Dates are blanked out with same-length filler so that offsets still match the text.
  const t = text.replace(DATES, m => '~'.repeat(m.length)).replace(/\u00a0/g, ' ');
  const taken = new Uint8Array(t.length), out = [];
  const add = (type, m, value, extra = {}) => {
    const s = m.index, e = s + m[0].length;
    for (let i = s; i < e; i++) if (taken[i]) return;
    if (!Number.isFinite(value)) return;
    taken.fill(1, s, e);
    out.push({ type, start: s, end: e, raw: text.slice(s, e), value, ...extra });
  };
  const all = (re, f) => { for (const m of t.matchAll(re)) f(m); };
  // "$15 per $100 borrowed" is a percentage in disguise
  all(new RegExp(String.raw`(${CUR})\s?(${NUM})\s*(?:per|for every|for each|on every)\s*(?:${CUR})\s?100\b(?![\d,.]*\d)`, 'gi'), m => add('percent', m, toNum(m[2]), { per100: true }));
  all(new RegExp(String.raw`(${NUM})\s?(?:%|percent\b|per cent\b|pct\b)`, 'gi'), m => add('percent', m, toNum(m[1])));
  all(new RegExp(String.raw`(${CUR})\s?(${NUM})(\s?k\b|\s?lakhs?\b|\s?lacs?\b|\s?crores?\b|\s?million\b)?`, 'gi'), m => {
    const u = (m[3] || '').trim().toLowerCase();
    const mult = u === 'k' ? 1e3 : /^la/.test(u) ? 1e5 : /^cr/.test(u) ? 1e7 : u === 'million' ? 1e6 : 1;
    const c = m[1].replace(/\.$/, '');
    add('money', m, toNum(m[2]) * mult, { currency: CURRENCY[c] ?? CURRENCY[c.toUpperCase()] ?? CURRENCY[c[0].toUpperCase() + c.slice(1).toLowerCase()] ?? null });
  });
  all(new RegExp(String.raw`(${NUM})\s?(dollars|pounds|euros|rupees|\/-)`, 'gi'), m => add('money', m, toNum(m[1]), { currency: { d: 'USD', p: 'GBP', e: 'EUR', r: 'INR', '/': 'INR' }[m[2][0].toLowerCase()] }));
  const kind = String.raw`(?:re-?payments?|payments?|instal?lments?|emis?)`;
  all(new RegExp(String.raw`\b(${WORD_RE}|\d{1,3})\s*(?:\(\d{1,3}\)\s*)?(?:x\s*)?((?:(?:equal|fixed|regular|scheduled|consecutive|further|subsequent|final|bi-?weekly|semi-?monthly|weekly|fortnightly|monthly|quarterly|level|${CUR})\s+){0,4})${kind}\b`, 'gi'), m => add('count', m, toNum(m[1]), { freq: freqOf(m[2]) }));
  all(new RegExp(String.raw`\bx\s?(\d{1,3})\b(?!\s?(?:months?|weeks?|years?))|\b(\d{1,3})\s?x(?=\s)`, 'gi'), m => add('count', m, toNum(m[1] ?? m[2]), { freq: null }));
  all(new RegExp(String.raw`\b(${WORD_RE}|\d{1,4}(?:\.\d)?)(?:\s|-)?(days?|weeks?|wks?|fortnights?|months?|mths?|mos?|years?|yrs?)\b`, 'gi'), m => {
    const u = m[2].toLowerCase(), v = toNum(m[1]);
    const unit = u[0] === 'd' ? 'day' : u[0] === 'w' ? 'week' : u[0] === 'f' ? 'fortnight' : u[0] === 'y' ? 'year' : 'month';
    const years = v / { day: 365, week: 52, fortnight: 26, month: 12, year: 1 }[unit];
    add('time', m, v, { unit, years });
  });
  // "12 to 60 months": the 12 is a length of time too
  all(/\b(\d{1,3})\s*(?:-|–|to|and)\s*(?=\d{1,3}\s*-?\s*(day|week|month|year)s?\b)/gi, m => add('time', { index: m.index, 0: m[1] }, Number(m[1]), { unit: m[2].toLowerCase(), years: Number(m[1]) / { day: 365, week: 52, month: 12, year: 1 }[m[2].toLowerCase()] }));
  // Bare numbers: only useful next to words like "term", or when the offer names no currency at all
  const noCurrency = !out.some(m => m.type === 'money');
  all(new RegExp(String.raw`(?<![\w.,/#-])(${NUM})(?![\w/-]|[.,]\d)`, 'g'), m => {
    const v = toNum(m[1]); const before = t.slice(Math.max(0, m.index - 40), m.index);
    if (/(?:number of (?:re)?payments?|instal?lments|\bemis?|payments?|term|tenure|tenor|duration|months?|weeks?)[^.;\d]{0,14}$/i.test(before) && Number.isInteger(v) && v >= 1 && v <= 480) add('count', m, v, { freq: null });
    else if (noCurrency && v >= 50) add('money', m, v, { currency: null });
  });
  return out.sort((a, b) => a.start - b.start);
}
