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
const rollSig = skill => (skill.dice || []).map(d => String(d.roll || "").replace(/\s/g, "")).join("|");
// Verified source profiles deliberately discard OCR tails beginning at the speed/resistance
// block. Those tails may contain the next persona's passive text and must not affect crit state.
const sourceDice = (persona, skill) => (skill.dice || []).map(d => {
  const effect = String(d.effect || "");
  if (!persona.source_profile_verified) return effect;
  const marker = effect.search(/\n(?=速度\s+\d+d\d+(?:[+-]\d+)?(?:\s|$))/);
  return marker < 0 ? effect : effect.slice(0, marker).trimEnd();
});
const rawFor = r => {
  const embedded = r.persona?.raw;
  const candidates = embedded ? [embedded] : (byName.get(r.persona?.name) || []);
  for (const p of candidates) {
    const skills = p.skills || [];
    const named = skills.filter(s => s.name === r.skill?.name || (s.rank && s.rank === r.skill?.rank));
    const exact = named.find(s => rollSig(s) === rollSig(r.skill || {}));
    if (exact) return { p, s: exact };
    if (named.length === 1) return { p, s: named[0] };
  }
  return null;
};
let checked = 0, missingRaw = 0, mismatches = 0;
const samples = [];
for (const r of records) {
  const raw = rawFor(r);
  if (!raw) { missingRaw++; if (samples.length < 12) samples.push({ kind: "raw-unmatched", persona: r.persona?.name, skill: r.skill?.name }); continue; }
  const { p, s } = raw;
  const rawParts = [
    ["skill.effect", s.effect], ...sourceDice(p, s).map((effect, i) => ["skill.dice" + (i + 1), effect]),
    ["passive_cond", p.passive_cond], ["passive_effect", p.passive_effect],
    ["passive_always", p.passive_always], ["passives", p.passives],
    ...(p.unique_buffs || []).flatMap((b, i) => [["unique_buffs[" + i + "].name", b.name], ["unique_buffs[" + i + "].desc", b.desc]]),
    ...(p.unique || []).flatMap((b, i) => [["unique[" + i + "].name", b.name], ["unique[" + i + "].desc", b.desc]]),
  ].filter(([, value]) => value);
  const runtimeParts = [
    ["skill.effect", r.skill?.effect], ...(r.skill?.dice || []).map((d, i) => ["skill.dice" + (i + 1), d.effect]),
    ["passive_cond", r.persona?.passive_cond], ["passive_effect", r.persona?.passive_effect],
    ["passive_always", r.persona?.passive_always], ["passives", r.persona?.passives],
    ...(r.persona?.unique_buffs || []).flatMap((b, i) => [["unique_buffs[" + i + "].name", b.name], ["unique_buffs[" + i + "].desc", b.desc]]),
    ...(r.persona?.unique || []).flatMap((b, i) => [["unique[" + i + "].name", b.name], ["unique[" + i + "].desc", b.desc]]),
  ].filter(([, value]) => value);
  const expected = rawParts.some(([, value]) => /呼吸|クリティカル/.test(String(value))) ? 1 : 0;
  const actual = Number(ctx.api.critRateValue(r));
  checked++;
  if (actual !== expected) {
    mismatches++;
    if (samples.length < 12) samples.push({
      kind: "crit-rate", persona: p.name, skill: s.name, expected, actual,
      rawMarkers: rawParts.filter(([, value]) => /呼吸|クリティカル/.test(String(value))).map(([key]) => key),
      runtimeMarkers: runtimeParts.filter(([, value]) => /呼吸|クリティカル/.test(String(value))).map(([key]) => key),
      rawSkill: s.name, runtimeSkill: r.skill?.name,
    });
  }
}
const out = { total: records.length, checked, missingRaw, mismatches, criticalAssumption: "100% success", samples };
console.log(JSON.stringify(out));
process.exit(missingRaw || mismatches || checked !== records.length ? 1 : 0);
