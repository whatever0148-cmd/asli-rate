// Baseline: the keyword reader most people would write first. It uses the same money maths as the real reader.
import { effectiveRate, toConvention, schedule, PER_YEAR } from '../src/apr.mjs';
import { freqOf } from '../src/mentions.mjs';
const MONEY = String.raw`(?:£|€|\$|₹|Rs\.?|PKR|INR)\s?([\d,]+(?:\.\d+)?)`;
const num = s => Number(s.replace(/,/g, ''));
const first = (text, res) => { for (const re of res) { const m = text.match(re); if (m) return num(m[1]); } return null; };
const I = s => new RegExp(s, 'i');
export function regexRead(text, convention) {
  const p = first(text, [I(String.raw`(?:amount of credit|amount financed|loan amount|amount borrowed|principal|borrow(?:ing|ed)?|loan of|loan for|credit amount)[^£€$₹\d]{0,25}${MONEY}`), I(String.raw`${MONEY}\s+(?:[a-z]+\s+)?loan`), I(MONEY)]);
  const pay = first(text, [I(String.raw`(?:re)?(?:payments?|instal?lments?|emis?)[^£€$₹\d]{0,25}${MONEY}`), I(String.raw`${MONEY}\s*(?:per|a|\/|each|every)\s*(?:month|week|fortnight)`), I(String.raw`x\s*${MONEY}`)]);
  const total = first(text, [I(String.raw`total[^£€$₹\d]{0,40}${MONEY}`), I(String.raw`(?:repay|pay back)[^£€$₹\d]{0,15}${MONEY}`)]);
  let n = first(text, [/(\d{1,3})\s*(?:x|(?:[a-z-]+\s+){0,2}(?:re)?(?:payments?|instal?lments?|emis?))\b/i, /number of (?:re)?payments[^\d]{0,5}(\d{1,3})/i]);
  const freq = freqOf(text.replace(/\d+\s*-?\s*(?:months?|weeks?|days?|years?)/gi, '')) ?? 'monthly', ppy = PER_YEAR[freq];
  const t = text.match(/(\d{1,3})\s*-?\s*(day|week|month|year)s?/i), years = t ? num(t[1]) / { day: 365, week: 52, month: 12, year: 1 }[t[2].toLowerCase()] : null;
  if (!p) return null;
  let flows = null, per = ppy;
  if (!pay && total && years && years < 0.18) { flows = [{ t: years, amount: total }]; per = 1 / years; }
  else { n ??= years ? Math.max(1, Math.round(years * ppy)) : null; const each = pay ?? (total && n ? total / n : null); if (n && each) flows = schedule(n, ppy, each); }
  if (!flows) return null;
  const e = effectiveRate(p, flows);
  return e == null ? null : 100 * toConvention(e, per, convention);
}
