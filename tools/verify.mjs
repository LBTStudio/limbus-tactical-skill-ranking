// 全独立監査を一括実行し、1つでも差分があれば失敗させる。
import { spawnSync } from "node:child_process";

const checks = [
  ["reference-derived-oracle.mjs", /"mismatch":\s*0/],
  ["clean-room-oracle.mjs", /"mismatch":\s*0/],
  ["raw-json-independent-audit.mjs", /"mismatch":\s*0/],
  ["corpus-verify.mjs", /"misses":0/],
  ["match-power-independent-audit.mjs", /"missing":\s*0,"extra":\s*0,"valueBad":\s*0/],
  ["conditional-gate-independent-audit.mjs", /"mismatch":\s*0/],
  ["ui-filter-consistency-audit.mjs", /"mismatch":\s*0/],
  ["power-ev-purity-audit.mjs", /"leaks":0,"conditionalSkillCandidates":0/],
  ["power-gate-purity-audit.mjs", /"leaks":0/],
  ["recipient-audit.mjs", /"outsourcedLeaks":\s*0/],
  ["candidate-gate-verifier.mjs", /"valueMismatch":\s*0,"gateMismatch":\s*0,"deferredTotal":\s*278,"deferredAttrBad":\s*0/],
  ["independent-boundary-audit.mjs", /"ruleHash":"[0-9a-f]{12}","split":\{"dev":\{"checked":\d+,"mismatch":0\},"holdout":\{"checked":\d+,"mismatch":0\}\},"afterMismatch":\s*0,"excludedMismatch":\s*0,"unresolvedMismatch":\s*0,"unmatched":\s*0/],
  ["uncovered-classes-audit.mjs", /"insteadViolations":\s*0,"allyMarkerViolations":\s*0,"selfIncludeViolations":\s*0,"diceBucketViolations":\s*0/],
  ["all-classes-audit.mjs", /"unclassified":0,"clausesWithoutEvidence":0,"classesWithoutQuote":\[\],"classesWithoutCite":\[\],"violationClasses":0/],
  ["architecture-guard.mjs", /"orphans":\[\],"missingGate":\[\],"brokenRefs":\[\],"harnessLeaks":\[\],"topLevelMutable":\[\],"cycles":\[\],"domainDomLeaks":\[\],"boundaryIssues":\[\],"unboundedFunctions":\[\],"sortComparatorRecompute":\[\]/],
];

let failed = 0;
for (const [file, ok] of checks) {
  const r = spawnSync(process.execPath, ["tools/" + file], { encoding: "utf8", maxBuffer: 20e6 });
  const out = (r.stdout || "").replace(/\s+/g, "");
  const pass = r.status === 0 && ok.test(out);
  if (!pass) failed++;
  console.log((pass ? "PASS " : "FAIL ") + file + " :: " + out.slice(0, 160));
}
process.exit(failed ? 1 : 0);
