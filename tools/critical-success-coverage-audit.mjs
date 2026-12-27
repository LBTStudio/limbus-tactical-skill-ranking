// Critical-success coverage audit. Criticals are intentionally treated as 100% successful
// whenever the persona/skill source text identifies Breath or Critical mechanics.
// The expected value is derived directly from raw persona JSON, not tool candidates.
import { loadApp } from "./app-sandbox.mjs";

const sandbox = loadApp();
const { dataText } = sandbox;
const db = JSON.parse(dataText("persona-data"));
const appendix = JSON.parse(dataText("appendix-data"));
const PERSONAS = [...(db.normal_personas || []), ...(db.tokui_personas || []), ...(db.egos || []), ...appendix];
const { ctx, run } = sandbox;
run("records,critRateValue:domain.critRateValue");
const records = ctx.api.records;
const byName = new Map();
for (const p of PERSONAS) {
  if (!p.name) continue;
  const list = byName.get(p.name) || [];
  list.push(p);
  byName.set(p.name, list);
}
const rollSig = skill => (skill.dice || []).map(d => String(d.roll || "").replace(/\\s/g, "")).join("|");
const rawFor = r => {
  const candidates = byName.get(r.persona?.name) || [];
  for (const p of candidates) {
    for (const s of p.skills || []) {
      if (s.name !== r.skill?.name && s.rank !== r.skill?.rank) continue;
      if (rollSig(s) === rollSig(r.skill || {})) return { p, s };
    }
  }
  return null;
};
let checked = 0, missingRaw = 0, mismatches = 0;
const samples = [];
for (const r of records) {
  const raw = rawFor(r);
  if (!raw) { missingRaw++; if (samples.length < 12) samples.push({ kind: "raw-unmatched", persona: r.persona?.name, skill: r.skill?.name }); continue; }
  const { p, s } = raw;
  const source = [
    s.effect, ...(s.dice || []).map(d => d.effect),
    p.passive_cond, p.passive_effect, p.passive_always, p.passives,
    ...(p.unique_buffs || []).flatMap(b => [b.name, b.desc]),
    ...(p.unique || []).flatMap(b => [b.name, b.desc]),
  ].filter(Boolean).join("\\n");
  const expected = /呼吸|クリティカル/.test(source) ? 1 : 0;
  const actual = Number(ctx.api.critRateValue(r));
  checked++;
  if (actual !== expected) {
    mismatches++;
    if (samples.length < 12) samples.push({ kind: "crit-rate", persona: p.name, skill: s.name, expected, actual });
  }
}
const out = { total: records.length, checked, missingRaw, mismatches, criticalAssumption: "100% success", samples };
console.log(JSON.stringify(out));
process.exit(missingRaw || mismatches || checked !== records.length ? 1 : 0);
