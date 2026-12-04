# 監査オラクル契約

15監査は「期待値の導出元」と「ツール出力の読み込み位置」で独立性を担保する。
環境構築（HTML 読込・script 抽出・JSON 抽出・DOM モック・VM 実行）は
`tools/app-sandbox.mjs` に集約済みだが、これはビジネスルールではない（ADR-0001）。

## 共通契約

- 期待値は原典 JSON と `docs/tactical-ranking-terminology-reference.md` の条文番号から導く。
- ツール出力（`records` 等の API）は **微分の被検体として最後に** 読み込む。ルールの入力にしない。
- `run(...)` の文字列が、その監査がアプリから参照する公開 API の一覧。
- 全監査は `tools/verify.mjs` に登録され、1つでも差分があれば exit 1。
- `verify.mjs` は差分0に加えて**被覆件数の下限（`min`）**を要求する。スキャン対象が0件のまま
  緑になる（VACUOUS PASS）のを防ぐため。下限は実測値の8割程度に置き、実測が増えたら意図を
  確認してから上げる。

## 監査一覧

| 監査 | 公開 API (`run`) | 期待値の導出元 | gate 条件 |
|---|---|---|---|
| `reference-derived-oracle.mjs` | `records,flatDamage` | reference.md の条文番号＋埋め込み JSON | `mismatch:0` |
| `clean-room-oracle.mjs` | `records,flatDamage` | reference.md のみ（ツール出力は最後の比較だけ） | `mismatch:0` |
| `raw-json-independent-audit.mjs` | `records` | 生 JSON と reference の行番号 | `mismatch:0`、スキップ件数は記録のみ |
| `match-power-independent-audit.mjs` | `records` | 生 JSON と doc 19/35/37/38/84/89-91/162/164-193。自己破棄条件（`このスキルが捨てられたなら`）の威力句は除外 | `missing:0,extra:0,valueBad:0` |
| `conditional-gate-independent-audit.mjs` | `records,conditionModifierEnabled,candidateValue` | 生 JSON の条件句（doc 37/38/69/188-193） | `mismatch:0` |
| `ui-filter-consistency-audit.mjs` | `records,conditionalPerDie,conditionalBonus,rowEv,dieMetric,candidateValue,conditionModifierEnabled` | 各条件フィルタを切り替えたときの選択 EV 変化量。行レベルの `rowEv` と per-die `all` の合計が一致すること（`row-vs-die-all`） | `mismatch:0` |
| `power-ev-purity-audit.mjs` | `records,candidateValue,conditionModifierEnabled` | 威力EVに入る候補は「威力 / d値 / d数」由来のみ。ダメージ・固定HP・クリティカル・回復量だけの候補は不可 | `leaks:0`、`conditionalSkillCandidates:0` |
| `power-gate-purity-audit.mjs` | `records` | 無条件（`conditional=false`）で加算される威力候補の直前原文が条件・契機・資源判定になっていないこと | `leaks:0`、`conditionalSkipped` が下限以上（空振り検知） |
| `recipient-audit.mjs` | `records,conditionModifierEnabled,candidateValue` | 明示的自我除外／他者付与の原典句 | `outsourcedLeaks:0`、`clausesScanned` / `selfExcludeClauses` / `targetGrantClauses` / `outsourcedChecked` が下限以上 |
| `candidate-gate-verifier.mjs` | `records,candidateValue,conditionModifierEnabled,deferredSkillBonus` | ref 164-193 と 75-91 | `valueMismatch:0,gateMismatch:0,deferredTotal:278,deferredAttrBad:0` |
| `independent-boundary-audit.mjs` | `records` | `clean-room-rules-v3.mjs` + `raw-adjudications.mjs` + `frozen-config.mjs` | `ruleHash` 固定、dev/holdout 各 `mismatch:0` |
| `uncovered-classes-audit.mjs` | `records` | 「代わりに」／「味方の…」／d値・d数 の原文引用 | 4種の violation が 0 |
| `all-classes-audit.mjs` | `records` | 原典 JSON の全文字列を75クラスへ分類（各クラスに引用と条文） | `unclassified:0`、証拠欠損0、違反クラス0 |
| `architecture-guard.mjs` | （アプリを実行しない） | リポジトリ構造、`index.html` のトップレベル束縛、ローカル import グラフ、`filteredRecords()` のソート比較関数 | `orphans` / `missingGate` / `brokenRefs` / `harnessLeaks` / `topLevelMutable` / `cycles` / `domainDomLeaks` / `boundaryIssues` / `unboundedFunctions` / `sortComparatorRecompute` の10配列が空 |

## サポートモジュール

| ファイル | 責務 | 変更の局所性 |
|---|---|---|
| `app-sandbox.mjs` | 監査環境の唯一の権威。`loadApp()` が `html/script/dataText/el/document/ctx/run` を返す | 要素デフォルトの変更はここ1箇所 |
| `clean-room-rules-v3.mjs` | 受け手・境界のルール表（条文引用付き） | ルール追加はここへ |
| `raw-adjudications.mjs` | v3 が取りこぼした文脈の逐語裁定 | 個別裁定はここへ |
| `frozen-config.mjs` | ルールハッシュとホールドアウト定義のピン | 変更時は監査が失敗する（意図的） |

## 意図的な重複（統合禁止）

- 監査間のルール実装は、期待値を独立に導くためのもの。形式だけを理由に統合しない。
- 要素デフォルトや DOM モックは環境であり独立性の根拠ではないため集約した（ADR-0001）。

## 履歴の扱い

旧ヘッダに残っていた "IN PROGRESS" / "NOT A PASSING GATE" / 残差件数の記述は、
現在の gate 状態と矛盾するため削除した（ラウンド4）。現状は全監査が gate 登録済みで差分0。
