// アーキテクチャ規範の決定論的チェック。
// 孤立モジュール、参照切れ、環境構築ハーネスの再重複を防止する。
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const tools = readdirSync("tools").filter(f => f.endsWith(".mjs"));
const verify = readFileSync("tools/verify.mjs", "utf8");
const gate = [...verify.matchAll(/"([\w-]+\.mjs)"/g)].map(m => m[1]);

const deps = new Map();
for (const f of tools) {
  const s = readFileSync("tools/" + f, "utf8");
  deps.set(f, [...s.matchAll(/(?:from|import)\s*\(?\s*["'](\.\.?\/[^"']+)["']/g)]
    .map(m => m[1].split("/").pop()));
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

const out = { orphans, missingGate, brokenRefs, harnessLeaks };
console.log(JSON.stringify(out));
process.exit(Object.values(out).some(v => v.length) ? 1 : 0);
