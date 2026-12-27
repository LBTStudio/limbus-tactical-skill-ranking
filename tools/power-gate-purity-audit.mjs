// 威力EVへ「無条件」として加算される候補が、原文では条件・契機・受け手制限を
// 持っていないかを検証する。
//
// conditional-gate-independent-audit は `x.conditional === true` の候補だけを
// 検証するため、条件フラグが false のまま漏れた候補は検出できない。
// ここでは perDie（固有・パッシブ / スキル効果）へ直接加算される候補を対象にする。
import { writeFileSync } from "node:fs";
import { loadApp, FILTER_IDS } from "./app-sandbox.mjs";

const sandbox = loadApp({ checkedIds: FILTER_IDS });
const { dataText } = sandbox;
const data = JSON.parse(dataText("persona-data"));
const app = JSON.parse(dataText("appendix-data"));
const PERSONAS = [...(data.normal_personas || []), ...(data.tokui_personas || []), ...(data.egos || []), ...app];

const HEADING = /スキル[0-9０-９]|パッシブ[0-9０-９]|発動条件|常時発動|効果|名称|HP[0-9０-９]+SAN[0-9０-９]+|\[[^\]]{1,30}\]/g;
function passiveSourceWithConditions(raw){
  const lines=String(raw||"").replace(/\r/g,"").split("\n"),out=[];let pending="";
  const conditionHeader=/(?:x|×)\s*\d+\s*(?:保有|共鳴)|(?:HP|SAN|速度|失ったHP|減少HP).{0,24}(?:以上|以下|未満|なら|の場合)|(?:所属|味方).{0,24}\d+名以上|(?:自分|対象).{0,24}(?:以上|以下|未満|なら|の場合)|(?:保有|共鳴)$/;
  const effectLine=/(?:ダメージ|威力|ダイス|得る|付与|回復|消費|変更|固定|指定|除去|吸収|分配|解除|増加|減少|与える|受ける|なら|時|ごとに|以上|以下|未満|超過|攻撃|防御|回避|マッチ|使用|戦闘|R開始|R終了|クイック|パワー|クリティカル|対象)/;
  for(const line of lines){const t=line.trim();if(!t)continue;const effect=effectLine.test(t);if(conditionHeader.test(t)&&!effect){pending=t;continue;}if(!effect){pending="";out.push(t);continue;}out.push(pending?pending+" "+t:t);}
  return out.join("\n");
}
function rawFields(p) {
  const out = [];
  const add = (label, t) => { const s = String(t || "").replace(/\s/g, ""); if (s) out.push({ label, text: s }); };
  add("passive_effect", p.passive_effect); add("passive_always", p.passive_always); add("passives", p.passives); add("passives-with-conditions", passiveSourceWithConditions(p.passives));
  for (const b of [...(p.unique_buffs || []), ...(p.unique || [])]) { add("buff:" + b.name, [b.name, b.desc].filter(Boolean).join(" ")); add("buff-expanded:" + b.name, String(b.desc || "").replace(/数値/g, String(b.name || "数値"))); add("buff-effect:" + b.name, b.effect); }
  for (const s of (p.skills || [])) { add("skill:" + s.name, s.effect); for (const d of (s.dice || [])) add("dice:" + s.name, d.effect); }
  return out;
}
function rawClause(p, x) {
  const src = String(x.source || "").replace(/\s/g, "");
  const ctx = String(x.context || "").replace(/\s/g, "");
  const flat = t => String(t).replace(/\s/g, "");
  let best = "", score = -1;
  for (const f of rawFields(p)) {
    const ff = flat(f.text);
    if (!src || !ff.includes(src)) continue;
    let common = 0;
    for (let i = 0; i < Math.min(40, ctx.length, ff.length); i++) { if (ctx[i] === ff[i]) common++; else break; }
    if (common > score) { score = common; best = f.text; }
  }
  if (!best) return ctx;
  const cuts = [0, ...[...best.matchAll(HEADING)].map(m => m.index), best.length].sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i++) {
    const chunk = best.slice(cuts[i], cuts[i + 1]);
    const pieces = chunk.split(/\n|(?=(?:使用時|使用前|使用後|攻撃前|攻撃後|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|的中時|敵討伐時|R開始時|R終了時|戦闘開始時|相殺時|次のR)\s*[:：、])|[。]/g);
    for (const piece of pieces) { const fp = flat(piece); if (fp.includes(src)) return fp; }
  }
  return flat(best);
}

// 原文の句で、候補の直前に置かれた条件・契機。これがあれば無条件加算は誤り。
const CONDITION_BEFORE = /(?:なら|ならば|であれば|あれば|の場合|の時|時、|時に|時：|時:)\s*$/;
const TRIGGER_BEFORE = /(?:使用時|使用前|使用後|攻撃前|攻撃後|攻撃時|的中時|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|相殺時|被攻撃時|被攻撃前|守備成功時|回避成功時|破壊された時|敵討伐時|R開始時|R終了時|ターン終了時|戦闘開始時|舞台開始時|復帰した)[、：:\s]*$/;
const RESOURCE_BEFORE = /(?:保有|共鳴|消費|以上の時|以下|未満)/;

const { ctx, run } = sandbox;
run("records");
const people = new Map();
for (const p of PERSONAS) if (p.name && !people.has(p.name)) people.set(p.name, p);

let applied = 0, conditional = 0, leaks = 0;
const bad = [];
for (const r of ctx.api.records) {
  const p = people.get(r.persona.name) || {};
  for (const field of ["passCandidates", "effectCandidates"]) {
    for (const x of (r[field] || [])) {
      const value = Number.isFinite(x.value) ? x.value : 0;
      if (x.conditional) { conditional++; continue; }
      if (x.excludedRecipient || x.unresolved) continue;
      if (!(x.targets || []).length) continue;
      if (!(value > 0)) continue;
      applied++;
      const clause = rawClause(p, x);
      const src = String(x.source || "").replace(/\s/g, "");
      const at = clause.indexOf(src);
      const before = at < 0 ? "" : clause.slice(0, at);
      const isConditional = CONDITION_BEFORE.test(before);
      const isTrigger = TRIGGER_BEFORE.test(before);
      const isResource = RESOURCE_BEFORE.test(before);
      if (isConditional || isTrigger || isResource) {
        leaks++;
        if (bad.length < 60) bad.push({
          p: r.persona.name, s: r.skill.name, label: x.label, value,
          src, before: before.slice(-45),
          why: [isConditional && "condition", isTrigger && "trigger", isResource && "resource"].filter(Boolean).join("+"),
        });
      }
    }
  }
}
const result = { applied, conditionalSkipped: conditional, leaks, samples: bad };
writeFileSync("tmp/power-gate-purity.json", JSON.stringify(result, null, 1), "utf8");
console.log(JSON.stringify({ conditionalSkipped: conditional, applied, leaks, samples: bad.slice(0,10) }));
process.exit(leaks ? 1 : 0);
