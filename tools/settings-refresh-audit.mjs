// 設定値の読み取りを同一処理内で何度も反復しないこと、
// 入力変更後には必ず再同期されることを実アプリの関数呼び出しで検証する。
import { loadApp } from "./app-sandbox.mjs";

const sandbox = loadApp();
const A = sandbox.run("records,ui,settings,filteredRecords,domain");
A.ui.settingsDirty = false;
A.ui.settingsRefreshCount = 0;
A.ui.resultCache = null;

const rows = A.filteredRecords();
const row = rows.find(item => item.dieRows?.length);
let mismatch = 0;
if (!row || A.ui.settingsRefreshCount !== 1) mismatch++;

for (let i = 0; i < 3; i++) {
  A.domain.conditionalPerDie(row, 0);
  A.domain.conditionalBonus(row);
  A.domain.selectedValue(row);
  A.domain.dieMetric(row, 0);
  A.domain.sortValue(row, "base", false);
  A.domain.targetConditionalStats(rows.slice(0, 4));
  A.domain.damageValue(row);
}
if (A.ui.settingsRefreshCount !== 1) mismatch++;

const input = sandbox.el("includePassive");
input.checked = !input.checked;
if (!A.ui.settingsDirty) mismatch++;
A.domain.selectedValue(row);
if (A.ui.settingsRefreshCount !== 2 || A.settings.checked.includePassive !== input.checked) mismatch++;

A.domain.conditionalPerDie(row, 0);
A.domain.damageValue(row);
A.domain.targetConditionalStats(rows.slice(0, 4));
if (A.ui.settingsRefreshCount !== 2) mismatch++;

A.ui.resultCache = null;
A.filteredRecords();
if (A.ui.settingsRefreshCount !== 3) mismatch++;

const result = {checkedRows:rows.length,refreshes:A.ui.settingsRefreshCount,mismatch};
console.log(JSON.stringify(result));
if (rows.length < 2000 || A.ui.settingsRefreshCount !== 3 || mismatch) process.exitCode = 1;
