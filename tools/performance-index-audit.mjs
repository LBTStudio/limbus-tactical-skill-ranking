// resourceStatusRecords の索引化が旧線形検索と完全一致すること、
// 再描画用の説明 Map が再利用されること、JSON 原文がDOMから解放されることを検証。
import { loadApp } from "./app-sandbox.mjs";

const sandbox = loadApp();
const app = sandbox.run("records,resourceStatusRecords,ui,EMBEDDED_DB,APPENDIX,critCache,domain");
const sourceRecords = [
  ...(app.EMBEDDED_DB.normal_personas || []),
  ...(app.EMBEDDED_DB.tokui_personas || []),
  ...(app.APPENDIX || []),
];
const personas = [...new Set(app.records.map(row => row.persona))];
const resources = new Set();
const ownerNames = new Map();
for (const record of sourceRecords) {
  for (const item of [...(record.unique_buffs || []), ...(record.unique || [])]) {
    const name = String(item?.name || "");
    if (!name) continue;
    resources.add(name);
    if (!ownerNames.has(name)) ownerNames.set(name, record.name);
  }
}
function signature(item) {
  return [item.name, item.max, item.desc, item.effect].join("|");
}
function oldLinearLookup(persona, resource) {
  const local = [...(persona?.unique_buffs || []), ...(persona?.unique || [])]
    .filter(item => String(item?.name || "") === resource);
  const global = sourceRecords
    .flatMap(record => [...(record.unique_buffs || []), ...(record.unique || [])])
    .filter(item => String(item?.name || "") === resource);
  const seen = new Set();
  return [...local, ...global].filter(item => {
    const key = signature(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).map(signature);
}

let lookupPairs = 0;
let lookupMismatches = 0;
for (const resource of resources) {
  const ownerName = ownerNames.get(resource);
  const owner = personas.find(persona =>
    persona.name === ownerName &&
    [...(persona.unique_buffs || []), ...(persona.unique || [])]
      .some(item => String(item?.name || "") === resource)
  );
  const nonOwner = personas.find(persona =>
    ![...(persona.unique_buffs || []), ...(persona.unique || [])]
      .some(item => String(item?.name || "") === resource)
  );
  for (const persona of [owner, nonOwner].filter(Boolean)) {
    lookupPairs++;
    const expected = oldLinearLookup(persona, resource);
    const actual = app.resourceStatusRecords(persona, resource).map(signature);
    if (JSON.stringify(actual) !== JSON.stringify(expected)) lookupMismatches++;
  }
}

const expectedDescriptions = new Map();
for (const record of sourceRecords) {
  for (const item of [...(record.unique_buffs || []), ...(record.unique || [])]) {
    if (item.name && item.desc && !expectedDescriptions.has(String(item.name))) {
      expectedDescriptions.set(String(item.name), String(item.desc));
    }
  }
}
const descriptions = app.ui.buffDescMap();
let buffDescriptionMismatches = descriptions.size === expectedDescriptions.size ? 0 : 1;
if (!buffDescriptionMismatches) {
  for (const [name, desc] of expectedDescriptions) {
    if (descriptions.get(name) !== desc) { buffDescriptionMismatches++; break; }
  }
}
let critCacheRows = 0;
let critCacheMismatches = 0;
for (const row of app.records) {
  const source = app.domain.sourceText(row, true);
  const expected = /呼吸/.test(source) || /クリティカル/.test(source) ? 1 : 0;
  const actual = app.domain.critRateValue(row);
  const cached = app.critCache.get(row);
  if (actual === expected && cached === expected) critCacheRows++;
  else critCacheMismatches++;
}
const weakCritCache = Object.prototype.toString.call(app.critCache) === "[object WeakMap]";
const cacheIdentity =
  app.ui.personaDataRecords() === app.ui.personaDataRecords() &&
  app.ui.buffDescMap() === descriptions &&
  app.ui.resourceStatusIndexMap() === app.ui.resourceStatusIndex;
const sourceNodesCleared = ["persona-data", "appendix-data"]
  .filter(id => sandbox.dataEls.get(id)?.textContent === "").length;
const result = {
  personas: personas.length,
  resourceNames: resources.size,
  lookupPairs,
  lookupMismatches,
  buffDescriptionEntries: descriptions.size,
  buffDescriptionMismatches,
  resourceIndexEntries: app.ui.resourceStatusIndex.size,
  critCacheRows,
  critCacheMismatches,
  weakCritCache,
  sourceNodesCleared,
  cacheIdentity,
};
console.log(JSON.stringify(result));
if (lookupMismatches || buffDescriptionMismatches || critCacheMismatches || !weakCritCache || sourceNodesCleared !== 2 || !cacheIdentity) {
  process.exitCode = 1;
}
