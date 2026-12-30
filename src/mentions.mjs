// Finds every number in an offer that could matter: money, percentages, lengths of time, counts of payments.
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, eighteen: 18, twenty: 20, 'twenty-four': 24, 'thirty-six': 36, thirty: 30, 'forty-eight': 48, sixty: 60 };
const WORD_RE = Object.keys(WORDS).sort((a, b) => b.length - a.length).join('|');
const NUM = String.raw`\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?`;
const CUR = String.raw`US\$|CA\$|C\$|AU\$|A\$|NZ\$|£|€|\$|₹|₨|\bRs\.?|\bPKR|\bINR|\bUSD|\bGBP|\bEUR|\bAED|\bCAD|\bAUD|\bZAR|\bKES|\bKsh\.?|\bPHP|₱|₦|\bNGN|\bLKR|\bBDT|৳|\bTk\.?|\bSGD|S\$|\bLKR|\bPhp|GH₵|\bGHS|\bUGX|\bTZS|\bP(?=\d{1,3}(?:,\d{3})+)|\bR(?=\s?\d)`;
const MONTH = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DATES = new RegExp(String.raw`\b(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:${MONTH})\.?,?\s+\d{4}|(?:${MONTH})\.?\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2})\b`, 'gi');
// "₱10,000 x 12% / 365 x 91 =" is working, not a set of facts. Only the answer after "=" counts.
const CELL = String.raw`(?:(?:${CUR})\s?)?(?:${NUM})\s?(?:%|${CUR}|days?|months?)?|\[hidden\]`;
const SUMS = new RegExp(String.raw`[(]*(?:${CELL})[)]*(?:\s*(?:[*×÷/+−-]|\bx\b)\s*[(]*(?:${CELL})[)]*)+\s*(?=[=≈])`, 'gi');
const FREQ = [
  ['fortnightly', /\b(?:fortnight(?:ly|s)?|bi-?weekly|bw|fornightly|every (?:two|2|other) weeks?|every 14 days|every 15 days|har (?:15|14) din|har do haft[ae])\b/i],
  ['fourweekly', /\b(?:every (?:four|4) weeks|four-?weekly|4-?weekly)\b/i],
  ['semimonthly', /\b(?:semi-?monthly|twice (?:a|per) month|1st and (?:the )?15th)\b/i],
  ['weekly', /\b(?:weekly|(?:per|a|each|every|\/)\s*(?:week|wk)|p\/?w|weeks?|hafta?-?war|haft[ae]|proti (?:sopta|shopta|shapta)h[ae]?|soptah[ae]|sathiyakata)\b/i],
  ['daily', /\b(?:daily|(?:per|a|each|every|har)\s*(?:day|din|roz)|rozana)\b/i],
  ['quarterly', /\b(?:quarterly|(?:per|a|each|every)\s*quarter)\b/i],
  ['monthly', /\b(?:monthly|(?:per|a|each|every|\/)\s*(?:month|mnth|mth|mo)|p\/?m|pcm|months?|mnths?|emis?|mahana|mahwar|mahina|mahine|maah|mash|mashe)\b|\/\s*mo(?:nth)?\b/i],
  ['yearly', /\b(?:yearly|annually|annual|salana|(?:per|a|each|every)\s*(?:year|annum)|p\.?a)\b/i],
];
export const BENCH = String.raw`(?:\d+\s*-?\s*(?:month|m|y|year)s?\s+)?(?:kibor|sofr|libor|euribor|sonia|mclr|eblr|rllr|repo(?: rate)?|prime(?: rate)?|base rate|policy rate)`;
export const freqOf = s => { for (const [f, re] of FREQ) if (re.test(s)) return f; return null; };
const CURRENCY = { '£': 'GBP', GBP: 'GBP', '€': 'EUR', EUR: 'EUR', '$': 'USD', 'US$': 'USD', USD: 'USD', 'C$': 'CAD', 'CA$': 'CAD', CAD: 'CAD', 'A$': 'AUD', 'AU$': 'AUD', AUD: 'AUD', 'NZ$': 'NZD', '₹': 'INR', INR: 'INR', Rs: 'INR', '₨': 'PKR', PKR: 'PKR', AED: 'AED', ZAR: 'ZAR', KES: 'KES', Ksh: 'KES', PHP: 'PHP', '₱': 'PHP', '₦': 'NGN', NGN: 'NGN', LKR: 'LKR', BDT: 'BDT', '৳': 'BDT', Tk: 'BDT', SGD: 'SGD', 'S$': 'SGD', Php: 'PHP', P: 'PHP', 'GH₵': 'GHS', GHS: 'GHS', UGX: 'UGX', TZS: 'TZS', R: 'ZAR' };
const toNum = s => { const w = WORDS[s.toLowerCase()]; return w ?? Number(s.replace(/,/g, '')); };

export function findMentions(text) {
  // "24.900,00" and "R8 999" are written the English way first, keeping every character's place
  const euro = /(?:€|EUR)\s?\d[\d.]*,\d{2}(?!\d)|\d,\d{2}\s?(?:€|EUR)/.test(text) && !/\d,\d{3}(?!\d)/.test(text);
  const eng = (euro ? text.replace(/\d[\d.,]*\d/g, m => m.replace(/[.,]/g, c => (c === '.' ? ',' : '.'))) : text).replace(/(?<=\bR\s?)\d{1,3}(?: \d{3})*,\d{2}(?!\d)/g, m => m.replace(',', '.').replace(/ /g, ',')).replace(/\b\d{1,3}(?:\.\d{3})+,\d{2}\b/g, m => m.replace(/[.,]/g, c => (c === '.' ? ',' : '.'))).replace(/\b\d{1,2},\d{1,2}(?=\s?%)/g, m => m.replace(',', '.')).replace(/(?<=\bR\s?|€\s?)\d{1,3}(?: \d{3})+(?!\d)/g, m => m.replace(/ /g, ','));
  // Dates are blanked out with same-length filler so that offsets still match the text.
  const t = eng.replace(DATES, m => '~'.repeat(m.length)).replace(/\u00a0/g, ' ').replace(SUMS, m => (/[*×÷/]|x[^x]*(?:%|hidden)|(?:%|hidden)[^%]*x/i.test(m) ? '~'.repeat(m.length) : m));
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
  all(new RegExp(String.raw`(${NUM})\s?(?:%|percent\b|per cent\b|pct\b)`, 'gi'), m => {
    const L = t.slice(Math.max(0, m.index - 26), m.index), Rt = t.slice(m.index + m[0].length, m.index + m[0].length + 26), x = {};
    if (/^\s*(?:\(?\s*)?(?:gst|fed|vat|sales tax|service tax|tax)\b/i.test(Rt) || /\b(?:gst|fed|vat|sales tax|service tax)\s*(?:\(|@|at|of|:|=|-)*\s*$/i.test(L)) x.tax = /(?:\+|plus|and|excl\w*\.?|&)\s*(?:(?:gst|fed|vat|sales tax|service tax)\s*(?:\(|@|at|of|:)*\s*)?$/i.test(L) || /^[^.;|]{0,14}\b(?:extra|additional|applicable|on top)\b/i.test(Rt) ? 'added' : 'other';
    else if (/^\s*(?:down\b|advance|deposit|booking|upfront)/i.test(Rt) || /(?:advance|down ?payment|deposit)\s*(?:of|is|:|=|-|only|sirf)?\s*$/i.test(L)) x.down = true;
    else if (new RegExp(String.raw`(?:${BENCH})\s*(?:rate)?\s*(?:\([^)]*\))?\s*(?:\+|plus|minus|-)\s*$`, 'i').test(L) || new RegExp(String.raw`^\s*(?:over|above|below|\+|plus)\s*(?:the\s+)?(?:${BENCH})`, 'i').test(Rt)) x.spread = true;
    add('percent', m, toNum(m[1]), x);
  });
  all(new RegExp(String.raw`(${CUR})\s?(${NUM})(\s?k\b|\s?lakhs?\b|\s?lacs?\b|\s?crores?\b|\s?million\b|\s?hazar\b|mn?\b)?`, 'gi'), m => {
    const u = (m[3] || '').trim().toLowerCase();
    const mult = u === 'k' ? 1e3 : /^la/.test(u) ? 1e5 : /^cr/.test(u) ? 1e7 : u === 'million' || u === 'm' || u === 'mn' ? 1e6 : u === 'hazar' ? 1e3 : 1;
    const c = m[1].replace(/\.$/, '');
    add('money', m, toNum(m[2]) * mult, { currency: CURRENCY[c] ?? CURRENCY[c.toUpperCase()] ?? CURRENCY[c[0].toUpperCase() + c.slice(1).toLowerCase()] ?? null });
  });
  all(new RegExp(String.raw`(${NUM})\s?(dollars|bucks|pounds|quid|euros|rupees|rupay[ea]?|taka|tk|naira|pesos|rand|bob|shillings|\/-)(?![a-z])`, 'gi'), m => add('money', m, toNum(m[1]), { currency: { d: 'USD', bu: 'USD', po: 'GBP', q: 'GBP', e: 'EUR', ru: 'INR', '/': 'INR', t: 'BDT', n: 'NGN', pe: 'PHP', ra: 'ZAR', bo: 'KES', s: 'KES' }[m[2].slice(0, 2).toLowerCase()] ?? { d: 'USD', q: 'GBP', e: 'EUR', '/': 'INR', t: 'BDT', n: 'NGN', s: 'KES' }[m[2][0].toLowerCase()] }));
  all(/\b(\d{1,4}(?:\.\d+)?)k\b(?!\s?(?:miles|km))/gi, m => add('money', m, toNum(m[1]) * 1e3, { currency: null }));
  all(new RegExp(String.raw`\b(${NUM})\s?(lakhs?|lacs?|crores?|hazar)\b`, 'gi'), m => add('money', m, toNum(m[1]) * (/^l/i.test(m[2]) ? 1e5 : /^c/i.test(m[2]) ? 1e7 : 1e3), { currency: 'INR' }));
  const kind = String.raw`(?:re-?payments?|payments?|pymts?|pmts?|instal?lments?|instl?mnts?|emis?|qist(?:s|ain|ein|en|on)?|kist(?:s|i|ain|ein)?|aqsaat|aqsat)`;
  all(new RegExp(String.raw`\b(${WORD_RE}|\d{1,3})\s*(?:\(\d{1,3}\)\s*)?(?:x\s*)?((?:(?:equal|fixed|regular|scheduled|consecutive|further|subsequent|final|asaan|aasan|easy|simple|interest-free|weekly debit|direct|bi-?weekly|semi-?monthly|weekly|fortnightly|monthly|quarterly|level|${CUR})\s+){0,4})${kind}\b`, 'gi'), m => add('count', m, toNum(m[1]), { freq: freqOf(m[2]) }));
  all(/\b(\d{1,3})\s?(?:times|debits)\b/gi, m => add('count', m, toNum(m[1]), { freq: null }));
  all(new RegExp(String.raw`\bx\s?(\d{1,3})\b(?!\s?(?:months?|weeks?|years?))|(?<![\d,.])(\d{1,3})\s?x(?=\s)`, 'gi'), m => add('count', m, toNum(m[1] ?? m[2]), { freq: null }));
  all(new RegExp(String.raw`\b(${WORD_RE}|\d{1,4}(?:\.\d)?)(?:\s|-)?(days?|dys?|din|weeks?|wks?|haft[ae]|fortnights?|months?|mnths?|mths?|mos?|mahin[ae]|maah|mashe?|years?|yrs?|saal)\b`, 'gi'), m => {
    if (/\b(?:every|har|each)\s*$/i.test(t.slice(Math.max(0, m.index - 8), m.index))) return;   // "every 15 days" is a rhythm, not a length
    const u = m[2].toLowerCase(), v = toNum(m[1]);
    const unit = u[0] === 'd' ? 'day' : u[0] === 'w' || u[0] === 'h' ? 'week' : u[0] === 'f' ? 'fortnight' : u[0] === 'y' || u[0] === 's' ? 'year' : 'month';
    const years = v / { day: 365, week: 52, fortnight: 26, month: 12, year: 1 }[unit];
    add('time', m, v, { unit, years });
  });
  // "Tenure (months): 12", "Instalment Years: 1"
  all(/\b(?:tenure|tenor|term|period|duration|instal?lment)?\s*\(?(?:in )?(months?|years?|weeks?|days?)\)?\s*[:|=]\s*(\d{1,3})\b(?!\s*(?:st|nd|rd|th|year|month|week|day|%|[.,]\d))/gi, m => { const at = m[0].length - m[2].length, u = m[1].toLowerCase().replace(/s$/, ''); add('time', { index: m.index + at, 0: m[2] }, Number(m[2]), { unit: u, years: Number(m[2]) / { day: 365, week: 52, month: 12, year: 1 }[u] }); });
  // "12 to 60 months": the 12 is a length of time too
  all(/\b(\d{1,3})\s*(?:-|–|to|and)\s*(?=\d{1,3}\s*-?\s*(day|week|month|year)s?\b)/gi, m => add('time', { index: m.index, 0: m[1] }, Number(m[1]), { unit: m[2].toLowerCase(), years: Number(m[1]) / { day: 365, week: 52, month: 12, year: 1 }[m[2].toLowerCase()] }));
  // Bare numbers: only useful next to words like "term", or when the offer names no currency at all
  const noCurrency = !out.some(m => m.type === 'money');
  all(new RegExp(String.raw`(?<![\w.,/#-])(${NUM})(?![\w-]|[.,]\d|\/(?!\s?(?:mo|month|week|wk|day)\b))`, 'g'), m => {
    const v = toNum(m[1]); const before = t.slice(Math.max(0, m.index - 40), m.index);
    if (/(?:number of (?:re)?payments?|instal?lments|\bemis?|qists?|payments?|term|tenure|tenor|duration|months?|weeks?)[^.;\d\n]{0,12}$/i.test(before) && Number.isInteger(v) && v >= 1 && v <= 480) add('count', m, v, { freq: null });
    else if (/(?:\bno|number|ref|code|\bid|licen[cs]e|frn|nmls|stock|phone|call)\b\W{0,4}$/i.test(before) && !/number of/i.test(before)) return;
    else if (/mileage\W*$/i.test(before) || /^\s*(?:miles|km|people|customers|points|sq)/i.test(t.slice(m.index + m[0].length, m.index + m[0].length + 12))) return;
    else if (v >= 10 && /^(?:\/-)?\s*(?:back |only |each )?(?:bi-?weekly|weekly|fortnightly|monthly|mahana|har (?:month|mahin|haft)|(?:every|per|a|each|\/)\s?(?:day|week|wk|month|fortnight|mo\b))/i.test(t.slice(m.index + m[0].length, m.index + m[0].length + 22))) add('money', m, v, { currency: null });
    else if (noCurrency ? v >= 50 : v >= 1000 && !(Number.isInteger(v) && v >= 1900 && v <= 2100 && !/,/.test(m[1])) && /(?:return|re-?pay|pay|receive|get|loan|amount|price|total|instal?lment|qist|emi|advance|deposit|fee|charges?|wapas|:|=)\s*(?:back|only|just)?[\s:=-]*$/i.test(before)) add('money', m, v, { currency: null });
  });
  out.sort((a, b) => a.start - b.start);
  out.clean = t;   // the text with dates and written-out sums blanked
  return out;
}
