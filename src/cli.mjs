#!/usr/bin/env node
// npm run read -- "Borrow £300 over 3 months, 3 monthly payments of £152.65"
import { readFileSync } from 'node:fs';
import { readOffer } from './read.mjs';
const text = process.argv.slice(2).join(' ') || readFileSync(0, 'utf8');
const r = readOffer(text), p = x => x.toLocaleString('en', { maximumFractionDigits: 1 }) + '%';
console.log(r.apr == null ? 'Cannot tell from this offer.' : r.range ? `Between ${p(r.range[0])} and ${p(r.range[1])} a year` : `Real cost: ${p(r.apr)} a year (${r.convention === 'nominal' ? 'US-style APR' : 'UK/EU-style APR'})`);
console.log(`Check: ${r.status}`);
for (const [c, ok] of r.checks) console.log(`  ${ok ? 'yes' : 'NO '}  ${c}`);
for (const n of r.numbers) if (n.role !== 'OTHER') console.log(`  read ${n.value} as ${n.role}`);
for (const x of r.assumed) console.log(`  assumed: ${x}`);
for (const q of r.ask) console.log(`  ask: ${q}`);
