// ダメージ系の数値がマッチ威力EVへ混入していないことを検証する。
// 威力EVは「威力 / d値 / d数」由来のみで構成される。ダメージ量・固定HPダメージ・
// クリティカルはダメージビュー専用の指標であり、混ざると期待値が二重計上になる。
import { loadApp } from "./app-sandbox.mjs";

const FILTERS = ["includePassive", "includeEffect", "includeConditional", "condDeferred", "condStatus", "condResource", "condStats", "condTeam", "condTargetStatus", "condTargetStats", "condTargetType", "condTargetAffiliation", "condTrigger", "condOther"];
const { run } = loadApp({ checkedIds: FILTERS });
const A = run("records,candidateValue,conditionModifierEnabled,domain");

const POWER = /威力|d値|d数/;
const DAMAGE_ONLY = /ダメージ|固定HP|クリティカル|回復量|被ダメージ|与ダメージ|HP回復|SAN回復/;

let applied = 0;
const leaks = [];
for (const r of A.records) {
  for (const field of ["passCandidates", "effectCandidates"]) {
    for (const x of (r[field] || [])) {
      if (!A.conditionModifierEnabled(x, false)) continue;
      const value = A.candidateValue(x);
      if (!value) continue;
      applied++;
      const src = String(x.source || "");
      const label = String(x.label || "");
      if (!DAMAGE_ONLY.test(src + label)) continue;
      if (POWER.test(label) || POWER.test(src)) continue;
      leaks.push({ persona: r.persona.name, skill: r.skill.name, label: label.slice(0, 60), value, source: src.slice(0, 80) });
    }
  }
}

// ダメージEVが威力EVへ混ざる代表例: 「…」に変更 の分岐先ダメージ差分。
// 威力候補に conditionalSkill 由来の値が入っていないことも確認する。
let conditionalSkillCandidates = 0;
for (const r of A.records) {
  if (!r.conditionalSkill) continue;
  for (const x of (r.effectCandidates || [])) {
    if (String(x.label || "").includes("条件成立時に使用するスキル")) conditionalSkillCandidates++;
  }
}

const out = { applied, leaks: leaks.length, conditionalSkillCandidates, samples: leaks.slice(0, 20) };
console.log(JSON.stringify(out));
process.exit(leaks.length || conditionalSkillCandidates ? 1 : 0);
