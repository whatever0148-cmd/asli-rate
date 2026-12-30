// Trains the number reader on made-up offers only. Same seed, same weights. About twenty seconds on a laptop.
import { writeFileSync } from 'node:fs';
import { makeOffer, rng } from './generate.mjs';
import { findMentions } from '../src/mentions.mjs';
import { features, ROLES, logProbs } from '../src/roles.mjs';
const N = Number(process.argv[2] ?? 16000), EPOCHS = 6, L2 = 2e-6, LR = 0.25, MIN = 6;
const build = (n, seed) => {
  const r = rng(seed), rows = [];
  for (let i = 0; i < n; i++) {
    const o = makeOffer(r), ms = findMentions(o.text);
    ms.forEach((m, j) => {
      const g = o.gold.find(g => g.start < m.end && m.start < g.end), k = ROLES[m.type].indexOf(g?.role ?? 'OTHER');
      rows.push({ type: m.type, f: features(o.text, ms, j), y: k < 0 ? ROLES[m.type].indexOf('OTHER') : k });
    });
  }
  return rows;
};
const train = build(N, 20261228), held = build(1500, 777);
const count = new Map(); for (const x of train) for (const f of x.f) { const k = x.type + f; count.set(k, (count.get(k) ?? 0) + 1); }
for (const x of [...train, ...held]) x.f = x.f.filter(f => (count.get(x.type + f) ?? 0) >= MIN);
const model = {}, acc = {}; for (const t in ROLES) { model[t] = {}; acc[t] = {}; }
const r = rng(1);
for (let e = 0; e < EPOCHS; e++) {
  for (let i = train.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [train[i], train[j]] = [train[j], train[i]]; }
  for (const x of train) {
    const p = logProbs(model[x.type] && model, x.type, x.f).map(Math.exp), K = p.length;
    for (const f of x.f) {
      const w = (model[x.type][f] ??= new Array(K).fill(0)), a = (acc[x.type][f] ??= new Array(K).fill(1e-6));
      for (let k = 0; k < K; k++) { const g = p[k] - (k === x.y) + L2 * w[k]; a[k] += g * g; w[k] -= LR * g / Math.sqrt(a[k] + 1); }
    }
  }
  const ok = held.filter(x => { const s = logProbs(model, x.type, x.f); return s.indexOf(Math.max(...s)) === x.y; }).length;
  console.log(`epoch ${e + 1}: ${(100 * ok / held.length).toFixed(2)}% of numbers labelled right in ${held.length} from unseen made-up offers`);
}
let kept = 0;
for (const t in model) for (const f in model[t]) { const w = model[t][f].map(v => Math.round(v * 100) / 100); if (Math.max(...w.map(Math.abs)) < 0.08) delete model[t][f]; else { model[t][f] = w; kept++; } }
writeFileSync(new URL('../src/weights.mjs', import.meta.url), '// Made by train/train.mjs. Do not edit by hand.\nexport default ' + JSON.stringify(model) + ';\n');
console.log(`${kept} features kept`);
