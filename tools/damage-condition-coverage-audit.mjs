// Damage-source coverage and condition-gate regression audit.
// Expected clauses are derived from raw persona/skill JSON; app candidates are the subject.
import { loadApp, FILTER_IDS, APP_DEFS } from "./app-sandbox.mjs";

function appWithConditional(enabled) {
  const ids = enabled ? FILTER_IDS : FILTER_IDS.filter(x => x !== "includeConditional");
  const sandbox = loadApp({ checkedIds: ids });
  const api = sandbox.run("records,domain");
  return { ...api, html: sandbox.html };
}
const on = appWithConditional(true);
const off = appWithConditional(false);
const db = JSON.parse(on.html.match(/<script id="persona-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const people = [
  ...(db.normal_personas || []),
  ...(db.tokui_personas || []),
  ...(db.egos || []),
  ...JSON.parse(on.html.match(/<script id="appendix-data" type="application\/json">([\s\S]*?)<\/script>/)[1])
];
const norm = s => String(s || "").replace(/\s/g, "");
const split = s => String(s || "").replace(/(最大\s*)\n(\s*\d+)/g, "$1$2")
  .split(/(?=(?:マッチ勝利時|マッチ敗北時|敵討伐時|被攻撃時|的中時|クリティカル成功時|クリティカル失敗時|一方攻撃時|防御成功時|回避成功時)[:：])|[。\n]/)
  .map(x => x.trim()).filter(Boolean);
const conditional = s => /(?:ならば?|であれば|の場合|ごとに|につき|数だけ|数値|以上|以下|未満|超過|保有|共鳴|消費|状態の(?:敵|対象)|(?:出血|破裂|火傷|振動|煙|沈潜|呪殺|束縛|麻痺|脆弱|仕返し対象).{0,12}(?:状態|が|を)|速度差|HP.{0,12}(?:ごとに|以上|以下|未満|なら)|SAN.{0,12}(?:ごとに|以上|以下|未満|なら)|マッチ勝利時|マッチ敗北時|敵討伐時|被攻撃時|的中時|クリティカル成功時|クリティカル失敗時|一方攻撃時|防御成功時|回避成功時)/.test(s);
const directDamage = s => /(?:ダメージ量\s*(?:\+|＋|増加)\s*\d+|クリティカルダメージ(?:量)?\s*(?:\+|＋|増加)\s*\d+|固定(?:HP)?ダメ[ー―]?ジ\s*\d+\s*を与える)/.test(s);
const nonSelf = s => /(?:対象|敵|相手)に[^。]{0,36}ダメージ量\s*(?:増加|\+|＋)\s*\d+[^。]{0,20}を付与/.test(s);
const recordsByPersona = new Map();
for (const r of on.records) {
  const a = recordsByPersona.get(r.persona.name) || [];
  a.push(r); recordsByPersona.set(r.persona.name, a);
}
const candidatesByPersona = new Map();
let totalCandidates = 0;
for (const [name, rs] of recordsByPersona) {
  const set = new Set();
  for (const r of rs) {
    const flat = on.domain.flatDamage(r);
    for (const x of flat.conditionalDamageCandidates || []) {
      set.add(norm(x.source)); totalCandidates++;
    }
  }
  candidatesByPersona.set(name, set);
}
const expectedByPersona = new Map();
let expectedClauses = 0;
for (const p of people) {
  const sources = [
    [p.passive_cond, p.passive_effect].filter(Boolean).join(" "),
    p.passive_always, p.passives,
    ...(p.unique_buffs || []).map(x => x.desc),
    ...(p.unique || []).map(x => x.desc),
    ...(p.skills || []).flatMap(s => [s.effect, ...(s.dice || []).map(d => d.effect)])
  ];
  const expected = new Set();
  for (const raw of sources) for (const clause of split(raw)) {
    if (!conditional(clause) || !directDamage(clause) || nonSelf(clause)) continue;
    if (/被ダメージ|受ける|次のR|次R|ダメージ量減少|を付与/.test(clause)) continue;
    expected.add(norm(clause));
  }
  if (expected.size) expectedByPersona.set(p.name, expected);
  expectedClauses += expected.size;
}
const missing = [];
for (const [name, expected] of expectedByPersona) {
  const got = candidatesByPersona.get(name) || new Set();
  for (const clause of expected) {
    if (![...got].some(x => x.includes(clause) || clause.includes(x))) {
      if (missing.length < 100) missing.push({ persona: name, clause });
    }
  }
}
function findRecord(api, personaName, skillName) {
  return api.records.find(r => r.persona.name === personaName && r.skill.name === skillName);
}
function checkCase(spec) {
  const a = spec.skill
    ? findRecord(on, spec.persona, spec.skill)
    : on.records.find(r => r.persona.name === spec.persona);
  const b = spec.skill
    ? findRecord(off, spec.persona, spec.skill)
    : off.records.find(r => r.persona.name === spec.persona);
  if (!a || !b) return { ...spec, ok: false, error: "record-not-found" };
  const af = on.domain.flatDamage(a), bf = off.domain.flatDamage(b);
  const candidate = (af.conditionalDamageCandidates || []).find(x => String(x.source).includes(spec.source));
  if (!candidate) return { ...spec, ok: false, error: "candidate-not-found" };
  const field = spec.kind === "crit" ? "critDice" : "flatDice";
  const diff = af[field].reduce((s,x)=>s+x,0) - bf[field].reduce((s,x)=>s+x,0);
  const expected = (spec.kind === "crit" ? candidate.critValue : candidate.value) * candidate.targets.length;
  return { ...spec, value: spec.kind === "crit" ? candidate.critValue : candidate.value,
    targetCount: candidate.targets.length, diff, expected, ok: Math.abs(diff-expected)<1e-9 && expected>0 };
}
const cases = [
  checkCase({persona:"黒雲会組員",skill:"快刀乱麻",source:"対象の出血4ごとに",kind:"flat"}),
  checkCase({persona:"黒雲会若衆",skill:"発勁",source:"対象の出血が7以上",kind:"flat"}),
  checkCase({persona:"南部リウ協会6課フィクサー",skill:"練武掌打",source:"対象の火傷が6以上",kind:"flat"}),
  checkCase({persona:"剣契殺手A",skill:"骨断",source:"自分の呼吸が10以上",kind:"crit"}),
  checkCase({persona:"黒雲会若衆 カルマ",source:"出血状態の敵に与えるダメージ量+2",kind:"flat"})
];
const typeCounts = { counter:0, defense:0, evade:0, normal:0 };
for (const r of on.records) {
  const t=String(r.skill.type||"");
  const category=/反撃/.test(t)?"counter":/防御/.test(t)?"defense":/回避/.test(t)?"evade":"normal";
  typeCounts[category]++;
}
const categoryMarkup = on.html.includes('<option value="defense">防御</option><option value="evade">回避</option>')
  && on.html.includes('id="excludeDefense"') && on.html.includes('id="excludeEvade"');
const filterCount = type => {
  const sandbox = loadApp({ defs: { ...APP_DEFS, type: { type: "select-one", value: type } } });
  return sandbox.run("filteredRecords").filteredRecords().length;
};
const defenseFilterCount = filterCount("defense");
const evadeFilterCount = filterCount("evade");
const evadeExcludedCount = (() => {
  const sandbox = loadApp({ defs: { ...APP_DEFS, type: { type: "select-one", value: "evade" }, excludeEvade: { type: "checkbox", checked: true } } });
  return sandbox.run("filteredRecords").filteredRecords().length;
})();
const result = {
  records: on.records.length, personas: people.length,
  conditionalCandidates: totalCandidates, expectedRawConditionalClauses: expectedClauses,
  missingRawClauses: missing.length, missingSamples: missing.slice(0,20),
  targetedCases: cases, typeCounts, categoryMarkup, defenseFilterCount, evadeFilterCount, evadeExcludedCount
};
console.log(JSON.stringify(result));
if (missing.length || cases.some(x=>!x.ok) || !categoryMarkup || !typeCounts.defense || !typeCounts.evade || defenseFilterCount !== typeCounts.defense || evadeFilterCount !== typeCounts.evade || evadeExcludedCount !== 0) process.exit(1);
