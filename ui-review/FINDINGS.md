# UX Audit — 戦術スキル期待値ランキング (index.html)

- Date: 2026-12-07
- Scope: 単一ファイル静的ツール `index.html`（リンバスTRPG 人格戦術スキルのEVランキング）。`http://127.0.0.1:4173/index.html` でローカル配信して実機確認（Playwright / Chromium）。**監査フェーズは読み取り専用**。修正はその後の impeccable / transitions-dev フェーズ。
- Assumptions: 主用途は「TRPG卓上でスキルEVを素早く引き、条件をいじって比較する」。主要フローは ①検索→絞り込み ②並び替え ③マッチ/ダメージ view 切替 ④条件付き補正パネル操作 ⑤CSV出力 ⑥ページング。チームの次の計画は不明のため priorities は proposal として出さない。

## Inventory（計測コマンド）

`node ui-review/inventory.mjs`（スクリプト同梱、再実行可）:

| 項目 | 値 |
|---|---|
| style blocks / bytes | 1 / 9,120 B |
| `:root` カラートークン | 19（bg/panel/gold 等） |
| `var()` 使用 | 110 |
| メディアクエリ | 3（1100px, 900px, reduced-motion） |
| **`--transition` の定義** | **0（参照は 3 箇所）** ← 欠陥 |
| keyframes / animation | 0 / 0 |
| `:focus-visible` | 4 ルール |
| hover / active | 4 / **0** |
| 生 hex（:root 外） | 5（`#69350b` 等 button、`#30283D/#67557F` pill） |
| button / input / select / details | 17 / 21 / 8 / 1 |
| position:sticky | 2（thead、第2列） |
| scrollbar 規定 | 0 |

## Findings（観察。重要度は推測値 0–4）

### Cross-cutting
1. **`--transition` トークンが未定義** — `transition:background var(--transition)` が 3 箇所（`thead th .sort-head`:44 / `button`:72 / `.view-tab`:77）で参照されるが `--transition:` の定義が 0 件。hover/タブの色遷移は**無効**（invalid として無視）。evidence: `Select-String "var(--transition)"` → 3 行、`grep --transition:` → 0 件。重要度 2。measured。
2. **ボタンが生 hex**（`#69350b/#a86f3c/#9f6a3a`）— `:root` 外にトークン化されていない色が 5 件。重要度 1。measured。
3. **押下フィードバック無し** — `:active` ルール 0 件。17 個の button（CSV・ページャ・タブ・ソート）がどれも押した感覚を返さない。重要度 1。measured。
4. **行 hover の即時切替** — `tbody tr:hover` に transition が無く、背景が瞬時に切り替わる。重要度 1。observed。
5. **状態変化のフィードバックが 0** — タブ切替・絞り込み・並び替え・ページング・チェックボックスいずれも、100 行の表が**無機質に瞬時入替**する。何が起こったか分かりにくい。重要度 2。observed。
6. **CSV出力に成功フィードバック無し** — クリック→即ダウンロード、画面上の変化なし。重要度 1。observed（download event を待受けて確認）。
7. favicon 404 — `GET /favicon.ico` が 404（`<link rel=icon>` 未定義）。GitHub Pages でも同様に出る。重要度 0（cosmetic）。measured（console）。

### Flow: 絞り込み / 条件付き補正パネル
8. **条件パネルの開閉が瞬時** — `includeConditional` のチェックで `.conditional-filters` が `display:none→flex` で飛ぶ。最大のフィルタ面なのに何が開いたか追いにくい。重要度 2。observed。
9. **数値フォーマット不整合** — メトリクスは `2,467` と 3 桁区切りなのに `条件補正 9336.5` / `対象条件 4035.0` は区切り無し（`render()` :1696）。重要度 1。measured（`mSkills` vs `#conditionalState` textContent）。
10. **`対象条件の文字列で絞り込み` 入力の固定幅 230px** — 390px 幅でラベルと組むと溢れ気味。重要度 1。observed（mobile screenshot）。

### Flow: モバイル
11. **CSVボタンがチェックボックス行に紛れる** — ≤900px で `.actions{margin-left:0}` になり、ボタンが 3 行目に単独で宙吊り（before-mobile-top.png）。重要度 2。observed。
12. **タップ領域が小さい** — checkbox 16px / input 34px。coarse pointer で把握しづらい。重要度 2。measured（CSS 値）。
13. **横スクロールの affordance 無し** — `table{min-width:1120px}` に対し scrollbar 規定 0。モバイルで右に列が続くことが分からない。重要度 2。observed（before-mobile-table.png: D1 2d9 以降が画面外）。

### Flow: 空状態 / ページング
14. 空状態メッセージは機能している（「条件に一致するスキルがありません。」）。ページャだけ `0件` と形式が変わる。重要度 1。observed。
15. **ページャ/ソート/フィルタ変更時に先頭行に戻るが通知無し** — 3 ページ目を見ている時にチェックを外すと page 1 に飛ぶ（`toggle` 実測: before 行201 → after 行1）。挙動自体は妥当だが、遷移が瞬時で起きたことが分からない。重要度 1。observed。

## Probably fine
- スティッキーな 1 列目＋thead（z-index 設計は妥当）、ゼブラ行、`tabular-nums`、`:focus-visible` リング（`--focus` 2px）、`prefers-reduced-motion` の transition 打ち消し（ただし animation は未カバー→修正）、タブの `title` による詳細説明、`<label>` 29 個による暗黙ラベル、空状態の文案、ページャの disabled 表示。
- `--fs-xs:11px` のテーブル補助文字はデータツールとして意図的な密度。h1 24px / eyebrow 10px の階層も機能している。

## Proposed priorities（proposal — 要決定）
ない。チームの現計画・既知の壊れの情報がこの監査には無いため、優先順位は提案しない。

## How to re-run
- サーバ: `node <tmp>/serve.mjs`（4173 番、repo root を配信）
- ウォーク: 検索「バベル」→ 絞り込み → タブ切替 → 補正内訳展開 → CSV → ソート → ページング → 空検索
- スクリーンショット: `ui-review/*.png`
- 在庫: `node ui-review/inventory.mjs`

> This is a findings list. It does not say what to fix first, what to leave alone, or which of these is costing you customers. Those are decisions, and they take someone who knows the product and its plans and is accountable for the answer. If you want them made, send this report to hello@product.inc. Alex Zapadenko turns findings into a build order as a fixed-scope audit: https://www.product.inc/hire
