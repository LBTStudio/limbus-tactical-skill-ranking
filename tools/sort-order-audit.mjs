// 既存のソート仕様（同値時は既定順位、数値/文字列比較、昇順/降順）を
// 独立して再現し、最適化後の全列・全ビュー・個別ダイス表示の順序を照合する。
import { loadApp } from "./app-sandbox.mjs";

const sandbox = loadApp();
const A = sandbox.run("records,ui,filteredRecords,domain,compareSortValues,settings");
const originalRecords = A.records.length;
if (originalRecords < 2000) throw new Error("record corpus is incomplete: " + originalRecords);

// 大規模データを読み込んだ実アプリと同じ判定経路を保ちつつ、監査の実行時間を抑える。
A.records.splice(320);
for (const id of ["q","source","kind","syncRank","slot","derived","type","diceCount","sin"]) {
  sandbox.el(id).value = "";
}
for (const id of ["excludeCounter","excludeNonMatchCounter","excludeDefense","excludeMatchDefense","excludeEvade","excludeNormal"]) {
  sandbox.el(id).checked = false;
}
sandbox.el("includeExtra").checked = true;
sandbox.el("sort").value = "both";

const columns = ["rank","persona","tactic","skill","dice","die","base","passive","effect","conditional","all","selected"];
const modes = [];
const mismatches = [];
let checkedRows = 0;
let checkedSorts = 0;

function identity(row) {
  return String(row.recordId) + "|" + String(row.rankDieIndex ?? -1);
}
function verifyMode(viewMode, sortMode) {
  A.ui.viewMode = viewMode;
  sandbox.el("sort").value = sortMode;
  A.ui.customSortColumn = "";
  A.ui.resultCache = null;
  const baseline = A.filteredRecords().slice();
  checkedRows = Math.max(checkedRows, baseline.length);
  const rank = new Map(baseline.map((row, index) => [identity(row), index]));
  if (!baseline.length) throw new Error("empty baseline: " + viewMode + "/" + sortMode);
  const individual = sortMode === "single";

  for (const column of columns) {
    for (const direction of ["asc","desc"]) {
      const sign = direction === "asc" ? 1 : -1;
      const sortKey = row => column === "rank"
        ? rank.get(identity(row))
        : A.domain.sortValue(row, column, individual);
      const expected = [...baseline].sort((a,b) =>
        sign * A.compareSortValues(sortKey(a), sortKey(b)) ||
        rank.get(identity(a)) - rank.get(identity(b))
      ).map(identity);

      A.ui.customSortColumn = column;
      A.ui.customSortDirection = direction;
      A.ui.resultCache = null;
      const actual = A.filteredRecords().map(identity);
      checkedSorts++;
      if (expected.length !== actual.length || expected.some((id,i) => id !== actual[i])) {
        if (mismatches.length < 8) {
          const first = expected.findIndex((id,i) => id !== actual[i]);
          mismatches.push({viewMode,sortMode,column,direction,expectedCount:expected.length,actualCount:actual.length,firstDifference:first});
        }
      }
    }
  }
  modes.push(viewMode + "/" + sortMode);
}

for (const view of ["match","damage"]) {
  for (const sort of ["both","single"]) verifyMode(view, sort);
}

const result = {originalRecords,checkedRows,checkedSorts,modes,mismatch:mismatches.length,samples:mismatches};
console.log(JSON.stringify(result));
if (originalRecords < 2000 || checkedRows < 200 || checkedSorts !== 96 || mismatches.length) {
  process.exitCode = 1;
}
