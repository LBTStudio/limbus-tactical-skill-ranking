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
  { file: "corpus-verify.mjs", expect: /"corpus":"(?:ok".*"misses":0|absent","skipped":1)/, min: { checked: process.env.LBT_ALLOW_ABSENT_CORPUS === "1" ? 0 : 10000 } },
  { file: "match-power-independent-audit.mjs", expect: /"missing":\s*0,"extra":\s*0,"valueBad":\s*0/, min: { checked: 2000 } },
  { file: "conditional-gate-independent-audit.mjs", expect: /"mismatch":\s*0/, min: { checked: 2000 } },
  { file: "ui-filter-consistency-audit.mjs", expect: /"mismatch":\s*0/, min: { checked: 2000 } },
  { file: "power-ev-purity-audit.mjs", expect: /"leaks":0,"conditionalSkillCandidates":0/, min: { applied: 1800 } },
  { file: "power-gate-purity-audit.mjs", expect: /"leaks":0/, min: { conditionalSkipped: 2000 } },
  { file: "recipient-audit.mjs", expect: /"outsourcedLeaks":\s*0/, min: { clausesScanned: 50000, selfExcludeClauses: 200, targetGrantClauses: 1200, outsourcedChecked: 50 } },
  { file: "candidate-gate-verifier.mjs", expect: /"valueMismatch":\s*0,"gateMismatch":\s*0,"deferredTotal":\s*278,"deferredAttrBad":\s*0/, min: { total: 2000 } },
  { file: "independent-boundary-audit.mjs", expect: /"ruleHash":"[0-9a-f]{12}","split":\{"dev":\{"checked":\d+,"mismatch":0\},"holdout":\{"checked":\d+,"mismatch":0\}\},"afterMismatch":\s*0,"excludedMismatch":\s*0,"unresolvedMismatch":\s*0,"unmatched":\s*0/, min: { checked: 2000, matched: 2000 } },
  { file: "uncovered-classes-audit.mjs", expect: /"insteadViolations":\s*0,"allyMarkerViolations":\s*0,"selfIncludeViolations":\s*0,"diceBucketViolations":\s*0/, min: { insteadChecked: 10, allyChecked: 100, diceChecked: 200 } },
  { file: "all-classes-audit.mjs", expect: /"unclassified":0,"clausesWithoutEvidence":0,"classesWithoutQuote":\[\],"classesWithoutCite":\[\],"violationClasses":0/, min: { clausesScanned: 20000, classes: 50 } },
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
  console.log((pass ? "PASS " : "FAIL ") + c.file + " :: " + flat.slice(0, 150) + (problems.length ? " [" + problems.join(",") + "]" : ""));
}
process.exit(failed ? 1 : 0);
