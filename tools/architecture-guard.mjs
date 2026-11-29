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

const out = { orphans, missingGate, brokenRefs, harnessLeaks, topLevelMutable, cycles };
console.log(JSON.stringify(out));
process.exit(Object.values(out).some(v => v.length) ? 1 : 0);
