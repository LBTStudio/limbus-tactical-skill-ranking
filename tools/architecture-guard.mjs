// アーキテクチャ規範の決定論的チェック。
// 孤立モジュール、参照切れ、環境構築ハーネスの再重複を防止する。
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const tools = readdirSync("tools").filter(f => f.endsWith(".mjs"));
const verify = readFileSync("tools/verify.mjs", "utf8");
const gate = [...verify.matchAll(/"([\w-]+\.mjs)"/g)].map(m => m[1]);

const toolsDir = resolve("tools");
const deps = new Map();
for (const f of tools) {
  const s = readFileSync("tools/" + f, "utf8");
  const local = [];
  for (const m of s.matchAll(/(?:from|import)\s*\(?\s*["']((?:\.\.?\/|[A-Za-z]:[\\/]|file:\/\/)[^"']+)["']/g)) {
    let p;
    try { p = m[1].startsWith("file://") ? fileURLToPath(m[1]) : resolve("tools", m[1]); }
    catch { continue; }
    if (p.startsWith(toolsDir + sep) && p.endsWith(".mjs")) local.push(p.slice(toolsDir.length + 1).split(sep).pop());
  }
  deps.set(f, local);
}
const reachable = new Set(gate);
for (let i = 0; i < tools.length; i++) {
  let grew = false;
  for (const f of [...reachable]) for (const d of deps.get(f) || []) {
    if (!reachable.has(d)) { reachable.add(d); grew = true; }
  }
  if (!grew) break;
}
const orphans = tools.filter(f => f !== "verify.mjs" && !reachable.has(f));
const missingGate = gate.filter(f => !tools.includes(f));

// 承認されていない循環依存を検出する。deps はローカル import のみ。
const cycles = [];
const cycleKeys = new Set();
const visiting = new Set();
const visited = new Set();
function walk(f, path) {
  if (visiting.has(f)) {
    const cycle = [...path.slice(path.indexOf(f)), f].join(" -> ");
    if (!cycleKeys.has(cycle)) { cycleKeys.add(cycle); cycles.push(cycle); }
    return;
  }
  if (visited.has(f)) return;
  visiting.add(f);
  path.push(f);
  for (const d of deps.get(f) || []) if (deps.has(d)) walk(d, path);
  path.pop();
  visiting.delete(f);
  visited.add(f);
}
for (const f of tools) walk(f, []);

const docs = ["README.md", ...readdirSync("docs", { recursive: true })
  .filter(f => f.endsWith(".md")).map(f => join("docs", f))];
const brokenRefs = [];
for (const d of docs) {
  if (!existsSync(d)) continue;
  for (const m of readFileSync(d, "utf8").matchAll(/tools\/([\w.-]+\.mjs)/g)) {
    if (!tools.includes(m[1])) brokenRefs.push(d + " -> " + m[1]);
  }
}

// 空白・引用符の書式に依存せず、環境構築の再実装を検出する。
const HARNESS = [
  /const\s+html\s*=\s*readFileSync\(\s*["']index\.html["']/,
  /const\s+els\s*=\s*new\s+Map\s*\(/,
  /vm\.createContext\s*\(/,
  /vm\.runInContext\s*\(\s*script\s*\+/,
  /import\s+vm\s+from\s+["']node:vm["']/,
];
const harnessLeaks = [];
for (const f of tools) {
  if (f === "app-sandbox.mjs" || f === "architecture-guard.mjs") continue;
  const s = readFileSync("tools/" + f, "utf8");
  HARNESS.forEach((h, i) => { if (h.test(s)) harnessLeaks.push(f + " :: pattern#" + i); });
}

// アプリ本体のトップレベル可変束縛は VM 監査の公開 API (`records`) だけを許す。
// UI 状態は ui オブジェクトへ集約済み。新しい let/var の追加はここで検出する。
const scriptMatch = readFileSync("index.html", "utf8")
  .match(/<script>\s*("use strict";[\s\S]*?)<\/script>/);
if (!scriptMatch) throw new Error('index.html: script with "use strict" not found');
const appScript = scriptMatch[1];
const ALLOWED_TOP_LEVEL_MUTABLE = ["records"];
const topLevelMutable = [];
let inTemplate = false;
for (const line of appScript.split(/\r?\n/)) {
  if (!inTemplate) {
    const decl = /^(?:let|var)\s+(.+?);?$/.exec(line);
    if (decl) {
      for (const m of decl[1].matchAll(/(?:^|[,{[}\s])([A-Za-z_$][\w$]*)/g)) {
        if (!ALLOWED_TOP_LEVEL_MUTABLE.includes(m[1])) topLevelMutable.push(m[1]);
      }
    }
  }
  if (((line.match(/`/g) || []).length % 2) !== 0) inTemplate = !inTemplate;
}

// EV 計算（ドメイン）関数は DOM を直接読まない。選好は readSettings() が
// settings へ集約し、render/filterKey 境界で同期する（ADR-0004）。
const DOM_FREE_FUNCTIONS = [
  "sourceText", "friendFoe", "critRateValue", "conditionModifierEnabled",
  "conditionalPerDie", "conditionalBonus", "rowEv", "targetConditionalStats",
  "matchPowerPerDie", "dieDamage", "damageValue", "selectedValue", "sortValue",
  "flatDamage", "dieMetric", "candidateValue", "deferredSkillBonus", "kindMods",
  "passiveBonus", "skillBonus", "targetConditionMatches",
  "selectedResourceSupportPassives", "resourceSupplyFor", "activeSort",
];
const DOM_ACCESS = /\$\(|document\.(?:getElementById|querySelector|querySelectorAll)\s*\(/;
const domainDomLeaks = [];
for (const name of DOM_FREE_FUNCTIONS) {
  const i = appScript.indexOf("function " + name + "(");
  if (i < 0) { domainDomLeaks.push(name + "::missing"); continue; }
  // 関数宣言行のインデントが本体の基準。同じインデントの `}` が関数の終わり。
  // 入れ子ブロックの `}` はより深いインデントなので打ち切られない。
  const scriptLines = appScript.split(/\r?\n/);
  const startLine = appScript.slice(0, i).split(/\r?\n/).length - 1;
  const indent = /^[\t ]*/.exec(scriptLines[startLine])[0];
  const endPattern = new RegExp("^" + indent + "\\}\\s*$");
  let endLine = startLine;
  if (!/\}$/.test(scriptLines[startLine].trim())) {
    while (endLine + 1 < scriptLines.length && !endPattern.test(scriptLines[endLine + 1])) endLine++;
    endLine++;
  }
  const body = scriptLines.slice(startLine, endLine + 1).join("\n");
  if (!body || DOM_ACCESS.test(body)) domainDomLeaks.push(name);
}

// ドメイン境界: 23関数は domain IIFE 内にのみ宣言し、7つだけを公開 API として別名化する。
// 新しいトップレベル関数は境界外へ増やせない（意図的な追加は allowlist を更新する）。
const AUDIT_API = ["candidateValue","conditionModifierEnabled","deferredSkillBonus","flatDamage","dieMetric","conditionalPerDie","conditionalBonus","rowEv"];
const TOP_LEVEL_ALLOW = ["evRoll","slotOf","derivedIndexOf","normalizeSkillRecord","normalizeSkillSet","derivedSkillMatches","tacticalCategory","readSettings","targetConditionDetails","resourceScalingDetails","resourceConditionDetails","resourceStatusRecords","resourceMaximumFor","resourceExpiresAfterRound","resourcePersistenceKnown","modifierRecipient","conditionClasses","targetsForModifier","diceIncreaseSupply","formatModifierReason","manualAuditNotes","damageBreakdown","uniqueEffectText","coexistingMatchPower","supplementMatchPower","selfDiscardCondition","normalizeDbPersona","addPersona","loadDb","recoverAppendixEmbeddedPassives","affiliationFromName","teamFromName","addAppendix","aoeLabel","roundDie","weaponScore","weaponExpectedDamage","weaponExpectedCrit","attributeExpectedBonus","scopeSlotText","dieDisplayValue","compareSortValues","updateSortHeaders","filterKey","filteredRecords","render","exportCsv","domain","$","esc","escapeRe", "passiveSourceWithConditions"];
const boundaryIssues = [];
const bStart = appScript.indexOf("const domain=(()=>{");
const bEnd = appScript.indexOf("\n})();", bStart);
if (bStart < 0 || bEnd < 0) boundaryIssues.push("missing-IIFE");
else {
  const block = appScript.slice(bStart, bEnd);
  const exported = (block.match(/return Object\.freeze\(\{([^}]*)\}\)/) || [])[1] || "";
  const exportedNames = exported.split(",").map(x => x.trim()).filter(Boolean);
  for (const n of DOM_FREE_FUNCTIONS) {
    const decl = appScript.indexOf("function " + n + "(");
    if (decl < bStart || decl > bEnd) boundaryIssues.push("outside:" + n);
    if (!exportedNames.includes(n)) boundaryIssues.push("not-returned:" + n);
  }
  const aliases = [...appScript.matchAll(/^const ([A-Za-z_$][\w$]*=domain\.[A-Za-z_$][\w$]*(?:,[A-Za-z_$][\w$]*=domain\.[A-Za-z_$][\w$]*)*);/gm)]
    .flatMap(m => m[1].split(",").map(x => x.split("=")[0].trim()));
  if (aliases.length !== AUDIT_API.length || AUDIT_API.some(n => !aliases.includes(n))) {
    boundaryIssues.push("alias-mismatch:" + aliases.join(","));
  }
}
const unboundedFunctions = [...appScript.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|^const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/gm)]
  .map(m => m[1] || m[2]).filter(n => !TOP_LEVEL_ALLOW.includes(n));

// ソート比較関数は EV を再計算しない。比較ごとの再計算は O(n log n) 回の EV 計算になり、
// 2,467行で数秒規模の遅延を生む（sort-value の事前計算に統一する）。
// 発火条件: `.sort(` の比較引数内で `defaultValue(` / `domain.` 呼び出しを書いたとき。
const sortComparatorRecompute = [];
{
  const fStart = appScript.indexOf("function filteredRecords(");
  const fBody = fStart < 0 ? "" : appScript.slice(fStart, appScript.indexOf("\nfunction render(", fStart));
  for (const m of fBody.matchAll(/\.sort\(\s*\(([A-Za-z_$][\w$]*),([A-Za-z_$][\w$]*)\)\s*=>/g)) {
    const from = m.index + m[0].length;
    let depth = 0, end = from;
    for (let i = from; i < fBody.length; i++) {
      const ch = fBody[i];
      if (ch === "(") depth++;
      else if (ch === ")") { if (depth === 0) break; depth--; }
      else if (ch === "," && depth === 0) break;
      end = i;
    }
    const comparator = fBody.slice(from, end);
    if (/defaultValue\s*\(|domain\./.test(comparator)) sortComparatorRecompute.push(comparator.slice(0, 80));
  }
}

// 被覆件数。全項目が空配列でも「何も走査していない」空振り緑を防ぐために出力する。
const out = { files: tools.length, domFreeChecked: DOM_FREE_FUNCTIONS.length, orphans, missingGate, brokenRefs, harnessLeaks, topLevelMutable, cycles, domainDomLeaks, boundaryIssues, unboundedFunctions, sortComparatorRecompute };
const problems = [orphans, missingGate, brokenRefs, harnessLeaks, topLevelMutable, cycles, domainDomLeaks, boundaryIssues, unboundedFunctions, sortComparatorRecompute];
console.log(JSON.stringify(out));
process.exit(problems.some(v => v.length) ? 1 : 0);
