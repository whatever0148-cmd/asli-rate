export const NOMINAL_COUNTRIES = new Set(['US', 'IN', 'PK', 'CA', 'AU', 'NZ', 'ZA', 'KE', 'PH', 'NG', 'LK', 'BD', 'GH']);
const P = String.raw`\d[\d.,]*\s?(?:%|percent|per cent)`;
export const hidePercent = s => s.replace(new RegExp(P, 'gi'), '[hidden]');
// Hides a percentage when "APR", "annual percentage rate" or "comparison rate" is the nearest label.
export const hideApr = s => s
  .replace(new RegExp(String.raw`(${P})(\s*(?:\(?fixed\)?\s*)?(?:representative\s*)?(?:APRC?|annual percentage rate|comparison rate)\b)`, 'gi'), '[hidden]$2')
  .replace(new RegExp(String.raw`((?:\bAPRC?|annual percentage rate|comparison rate)\)?(?:\s*\((?!\d)[^)]*\))?(?:\s*(?:of|is|was|at|:|=|\||-|representative|fixed|variable|\(fixed\)|\(variable\)))*\s*)(${P})`, 'gi'), '$1[hidden]');
