// 全独立監査を一括実行し、1つでも差分があれば失敗させる。
//
// 判定は「差分0」に加えて「被覆件数の下限(min)」を要求する。差分0だけを見ていると、
// スキャン対象が0件のまま緑になる（VACUOUS PASS）ため。下限は現行出力の実測値を根拠に
// 保守的な値を置く（実測の8割程度）。実測が変わって下限を越えたら、意図して増やしたのか
// 確認してから下限を上げる。
import { spawnSync } from "node:child_process";

// expect: 空白正規化した stdout に一致すべき正規表現
// min:    stdout を JSON.parse し、キーの値がこの件数以上であること（ドットでネスト参照可）
const checks = [
  { file: "reference-derived-oracle.mjs", expect: /"mismatch":\s*0/, min: { total: 2000 } },
  { file: "clean-room-oracle.mjs", expect: /"mismatch":\s*0/, min: { total: 2000 } },
  { file: "raw-json-independent-audit.mjs", expect: /"mismatch":\s*0/, min: { baseChecked: 2000, deferredChecked: 20, diceChecked: 1 } },
  // corpus が無い環境(CI)では LBT_ALLOW_ABSENT_CORPUS=1 で明示 skip。その場合 checked は下限判定から外れる。
  // corpus は3冊あれば全照合を要求（ok + misses:0）。別冊のみの環境（CI）では本編分を
  // 照合できないため corpus:"partial" になり、LBT_ALLOW_PARTIAL_CORPUS=1 がない限り失敗。
  // コーパス自体が無い場合は absent になり、LBT_ALLOW_ABSENT_CORPUS=1 がない限り失敗。
  { file: "corpus-verify.mjs",
    expect: (() => {
      const partial = process.env.LBT_ALLOW_PARTIAL_CORPUS === "1";
      const absent = process.env.LBT_ALLOW_ABSENT_CORPUS === "1";
      if (partial && absent) return /"corpus":"(?:ok".*"misses":0|partial"|absent","skipped":1)/;
      if (partial) return /"corpus":"(?:ok".*"misses":0|partial")/;
      if (absent) return /"corpus":"(?:ok".*"misses":0|absent","skipped":1)/;
      return /"corpus":"ok".*"misses":0/;
    })(),
    min: process.env.LBT_ALLOW_PARTIAL_CORPUS === "1" || process.env.LBT_ALLOW_ABSENT_CORPUS === "1" ? {} : { checked: 10000 } },
  { file: "critical-success-coverage-audit.mjs", expect: /"missingRaw":0,"mismatches":0/, min: { total: 2000, checked: 2000 } },
  { file: "match-power-independent-audit.mjs", expect: /"missing":\s*0,"extra":\s*0,"valueBad":\s*0/, min: { checked: 2000 } },
  { file: "conditional-gate-independent-audit.mjs", expect: /"mismatch":\s*0,"damageCandidateChecked":\d+,"damageMissingRaw":0,"damageStructureBad":0/, min: { checked: 2000 } },
  { file: "persona-skill-regression-audit.mjs", expect: /"checked":5/ },
  { file: "ui-filter-consistency-audit.mjs", expect: /"mismatch":\s*0/, min: { checked: 2000 } },
  { file: "defensive-skill-type-audit.mjs", expect: /"filteredCategories":6,"excludedCategories":6,"mismatch":0,"labelMismatches":0/, min: { checked: 2000, "counts.counter": 1, "counts.nonMatchCounter": 1, "counts.defense": 1, "counts.matchDefense": 1, "counts.evade": 1, "counts.normal": 1 } },
  { file: "dice-search-audit.mjs", expect: /"indexMismatches":0,"searchQueries":\d+,"mismatch":0/, min: { checkedRecords: 2000, diceEntries: 4000, uniqueDiceExpressions: 50, searchQueries: 8 } },
  { file: "skill-detail-audit.mjs", expect: /"checked":2,"profileFields":\d+,"diceRendered":\d+,"mismatch":0/, min: { diceRendered: 4 } },
  { file: "power-ev-purity-audit.mjs", expect: /"leaks":0,"conditionalSkillCandidates":0/, min: { applied: 1800 } },
  { file: "power-gate-purity-audit.mjs", expect: /"leaks":0/, min: { conditionalSkipped: 2000 } },
  { file: "recipient-audit.mjs", expect: /"outsourcedLeaks":\s*0/, min: { clausesScanned: 50000, selfExcludeClauses: 200, targetGrantClauses: 1200, outsourcedChecked: 50 } },
  { file: "candidate-gate-verifier.mjs", expect: /"valueMismatch":\s*0,"gateMismatch":\s*0,"deferredTotal":\s*282,"deferredAttrBad":\s*0/, min: { total: 2000 } },
  { file: "independent-boundary-audit.mjs", expect: /"ruleHash":"[0-9a-f]{12}","split":\{"dev":\{"checked":\d+,"mismatch":0\},"holdout":\{"checked":\d+,"mismatch":0\}\},"afterMismatch":\s*0,"excludedMismatch":\s*0,"unresolvedMismatch":\s*0,"unmatched":\s*0/, min: { checked: 2000, matched: 2000 } },
  { file: "uncovered-classes-audit.mjs", expect: /"insteadViolations":\s*0,"allyMarkerViolations":\s*0,"selfIncludeViolations":\s*0,"diceBucketViolations":\s*0/, min: { insteadChecked: 10, allyChecked: 100, diceChecked: 200 } },
  { file: "all-classes-audit.mjs", expect: /"unclassified":0,"clausesWithoutEvidence":0,"classesWithoutQuote":\[\],"classesWithoutCite":\[\],"violationClasses":0/, min: { clausesScanned: 20000, classes: 50 } },
  { file: "appendix-damage-reuse-audit.mjs", expect: /(?=.*"sameRankDuplicateGroups":0)(?=.*"sourceEvidenceMismatches":0)(?=.*"arithmeticMismatches":0)(?=.*"cacheInvalidated":true)(?=.*"conditionalReduced":true)(?=.*"restored":true)(?=.*"mismatch":0)/, min: { appendixPersonas: 280, appendixSkills: 1400, appendixRows: 1400, reuseSkills: 60, copySkills: 8, sourceEvidenceChecked: 10, candidates: 40, arithmeticChecked: 1400 } },
  { file: "damage-text-coverage-audit.mjs", expect: /"mismatch":0/, min: { records: 2000, repeatFactorChecked: 4 } },
  { file: "performance-index-audit.mjs", expect: /"lookupMismatches":0,"buffDescriptionEntries":\d+,"buffDescriptionMismatches":0,"resourceIndexEntries":\d+,"critCacheRows":\d+,"critCacheMismatches":0,"weakCritCache":true,"sourceNodesCleared":2,"cacheIdentity":true/, min: { personas: 200, resourceNames: 20, lookupPairs: 40, resourceIndexEntries: 20, critCacheRows: 2000 } },
  { file: "architecture-guard.mjs", expect: /"orphans":\[\],"missingGate":\[\],"brokenRefs":\[\],"harnessLeaks":\[\],"topLevelMutable":\[\],"cycles":\[\],"domainDomLeaks":\[\],"boundaryIssues":\[\],"unboundedFunctions":\[\],"sortComparatorRecompute":\[\]/, min: { files: 15, domFreeChecked: 20 } },
];

// 出力が JSON 配列で始まるゲート（pretty-print など）にも耐えるよう、最初の { ... } を拾う。
function parseJson(stdout) {
  const s = String(stdout || "");
  const start = s.indexOf("{");
  if (start < 0) return null;
  try { return JSON.parse(s.slice(start)); } catch { return null; }
}
function lookup(obj, path) {
  return path.split(".").reduce((a, k) => (a == null ? a : a[k]), obj);
}

let failed = 0;
if (process.env.LBT_ALLOW_PARTIAL_CORPUS === "1") console.log("WARN corpus: 別冊のみで照合（本編は未検証）— LBT_ALLOW_PARTIAL_CORPUS=1");
if (process.env.LBT_ALLOW_ABSENT_CORPUS === "1") console.log("WARN corpus: コーパス無しで照合を skip — LBT_ALLOW_ABSENT_CORPUS=1");
for (const c of checks) {
  const r = spawnSync(process.execPath, ["tools/" + c.file], { encoding: "utf8", maxBuffer: 20e6 });
  const flat = (r.stdout || "").replace(/\s+/g, "");
  const problems = [];
  if (r.status !== 0) problems.push("exit=" + r.status);
  if (!c.expect.test(flat)) problems.push("expect-miss");
  if (c.min) {
    const json = parseJson(r.stdout);
    if (!json) problems.push("json-unparsable");
    else for (const [k, floor] of Object.entries(c.min)) {
      const v = lookup(json, k);
      if (typeof v !== "number" || Number.isNaN(v) || v < floor) problems.push(k + "=" + v + "<" + floor);
    }
  }
  const pass = problems.length === 0;
  if (!pass) failed++;
  const verboseFailures = ["dice-search-audit.mjs","reference-derived-oracle.mjs","clean-room-oracle.mjs","match-power-independent-audit.mjs","conditional-gate-independent-audit.mjs","power-gate-purity-audit.mjs","independent-boundary-audit.mjs","architecture-guard.mjs","performance-index-audit.mjs","appendix-damage-reuse-audit.mjs","damage-text-coverage-audit.mjs"];
  const diagnostic = ((r.stdout || "") + "\n" + (r.stderr || "")).replace(/\s+/g, " ");
  const preview = c.file === "critical-success-coverage-audit.mjs" ? flat.slice(0, 1200) : (verboseFailures.includes(c.file) && (!pass) ? diagnostic.slice(0, 6000) : flat.slice(0, 150));
  console.log((pass ? "PASS " : "FAIL ") + c.file + " :: " + preview + (problems.length ? " [" + problems.join(",") + "]" : ""));
}
process.exit(failed ? 1 : 0);
