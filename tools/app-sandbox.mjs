// 監査が index.html のアプリ本体を実行するための環境構築の唯一の権威。
// 判定ロジックは持たない。各監査の独立性は期待値の導出側で担保する。
import { mkdirSync, readFileSync } from "node:fs";
import vm from "node:vm";

export const FILTER_IDS = [
  "includePassive", "includeEffect", "includeConditional",
  "condDeferred", "condStatus", "condResource", "condStats", "condTeam",
  "condTargetStatus", "condTargetStats", "condTargetType", "condTargetAffiliation",
  "condTrigger", "condOther",
];

// クリーンルーム・オラクルが参照する要素定義。初期値は原文どおり。
export const APP_DEFS = {
  sort: { type: "select-one", value: "both" },
  critRate: { type: "number", value: "0" },
  targetCount: { type: "number", value: "1" },
  includePassive: { type: "checkbox", checked: false },
  includeEffect: { type: "checkbox", checked: false },
  includeExtra: { type: "checkbox", checked: true },
  includeConditional: { type: "checkbox", checked: true },
  condDeferred: { type: "checkbox", checked: true },
  condStatus: { type: "checkbox", checked: true },
  condResource: { type: "checkbox", checked: true },
  condStats: { type: "checkbox", checked: true },
  condTeam: { type: "checkbox", checked: true },
  condTargetStatus: { type: "checkbox", checked: true },
  condTargetStats: { type: "checkbox", checked: true },
  condTargetType: { type: "checkbox", checked: true },
  condTargetAffiliation: { type: "checkbox", checked: true },
  condTrigger: { type: "checkbox", checked: true },
  condOther: { type: "checkbox", checked: true },
  excludeEvade: { type: "checkbox", checked: false },
};

export function loadApp(options = {}) {
  const { defs = {}, checkedIds = [], defaultChecked = false, defaultType = "text" } = options;
  // 監査の多くが tmp/*.json に証跡を書く。CI のクリーン環境では tmp/ が無いので
  // ここで一度だけ作る（各監査に mkdirSync を散らさない）。
  mkdirSync("tmp", { recursive: true });
  const html = readFileSync("index.html", "utf8");
  const script = html.match(/<script>\s*("use strict";[\s\S]*?)<\/script>/)[1];
  const dataText = id =>
    html.match(new RegExp('<script id="' + id + '" type="application\\/json">([\\s\\S]*?)<\\/script>'))[1];
  // アプリが parse 後に textContent を空にした状態を、同じ DOM ノードで観測できるよう保持する。
  const dataEls = new Map(["persona-data", "appendix-data"].map(id => [id, { textContent: dataText(id) }]));

  const els = new Map();
  let ctx = null;
  let runtimeReady = false;
  const markSettingsDirty = () => {
    if (!runtimeReady || !ctx) return;
    try { vm.runInContext("ui.settingsDirty=true", ctx); } catch {}
  };
  const el = id => {
    if (!els.has(id)) {
      const d = defs[id] || {};
      let value = d.value ?? "";
      let checked = d.checked ?? (defaultChecked || checkedIds.includes(id));
      const mock = {
        id,
        type: d.type ?? defaultType,
        get value() { return value; },
        set value(next) { value = next; markSettingsDirty(); },
        get checked() { return checked; },
        set checked(next) { checked = next; markSettingsDirty(); },
        textContent: "", innerHTML: "", hidden: false,
        nextElementSibling: { textContent: "" },
        classList: { toggle() {}, add() {}, remove() {} },
        addEventListener() {}, setAttribute() {}, dataset: {},
      };
      els.set(id, mock);
    }
    return els.get(id);
  };

  const document = {
    getElementById: id => dataEls.get(id) || el(id),
    querySelector: sel => el(sel.replace(/^#/, "")),
    querySelectorAll: () => [],
    createElement: () => ({ click() {} }),
  };

  ctx = { document };
  vm.createContext(ctx);
  const run = apiExpr => {
    vm.runInContext(script + "\nglobalThis.api={" + apiExpr + "};", ctx);
    runtimeReady = true;
    return ctx.api;
  };

  return { html, script, dataText, dataEls, el, els, document, ctx, run };
}
