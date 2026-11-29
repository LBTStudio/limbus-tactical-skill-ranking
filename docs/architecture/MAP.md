# アーキテクチャマップ（ラウンド1完了時点）

## 技術方式
| 層 | 方式 | 根拠 |
|----|------|------|
| 配布 | `index.html` 単体（外部通信・ビルドなし） | ADR-0002 |
| データ | 2つの `<script type="application/json">` 埋め込み | README |
| アプリ | vanilla JS 1,267行、手続き的、IIFE なし | index.html:180-1447 |
| 検証 | Node ESM 12本、 `node:vm` でアプリを実行 | tools/verify.mjs |
| 依存 | npm 依存ゼロ | package.json |

## ファイルと依存
```
verify.mjs ─┬─ reference-derived-oracle.mjs ─┐
            ├─ clean-room-oracle.mjs ─────────┤
            ├─ raw-json-independent-audit.mjs ┤
            ├─ match-power-independent-audit.mjs
            ├─ conditional-gate-independent-audit.mjs
            ├─ ui-filter-consistency-audit.mjs
            ├─ recipient-audit.mjs
            ├─ candidate-gate-verifier.mjs
            ├─ independent-boundary-audit.mjs ─┬─ clean-room-rules-v3.mjs
            │                                  ├─ raw-adjudications.mjs
            │                                  └─ frozen-config.mjs
            ├─ uncovered-classes-audit.mjs
            ├─ all-classes-audit.mjs
            └─ architecture-guard.mjs
全11監査 ──> app-sandbox.mjs（環境構築の単一権威）
```
孤立モジュール0。gate 参照切れ0。

## 状態の所有権（index.html）
| 状態 | 行 | 所有 | 変更箇所 |
|------|----|------|----------|
| `records` | 184 | ロード処理 | `addPersona`, `loadDb`, `addAppendix` |
| `resultCache` / `resultCacheKey` | 185 | レンダリング | `render`, 入力ハンドラ |
| `currentPage` | 185 | ページング | 入力ハンドラ, タブ, ソート |
| `viewMode` | 185 | 表示切替 | タブハンドラ |
| `customSortColumn` / `customSortDirection` | 186 | ソート | ヘッダハンドラ |
| `inputTimer` | 1424 | 入力デバウンス | 入力ハンドラ |
| `critCache` | 1153 | `critRateValue` | 内部のみ |
| `flatCache` | 1156 | `flatDamage` | 内部のみ |
| `damageCache` / `damageVersion` | 1317 | `damageValue` | 内部のみ |

キャッシュ3つは所有者が明確（関数内に閉じている）。`records` と UI 状態は
トップレベルで共有され、全ハンドラから直接書き換わる。ここがラウンド2の対象。

## 重複実装の一覧と処理
| 重複 | 箇所数 | 処理 |
|------|--------|------|
| HTML読込/script抽出/DOMモック/VM実行 | 11 | `app-sandbox.mjs` へ集約 |
| 埋め込みJSON抽出 | 8 | `dataText` へ集約 |
| 過去世代ルール実装 | 3 | 削除（呼び出し元0） |
| 条件フィルタID配列 | 4→2 | `FILTER_IDS` + アプリ定数 |
| 原文連結（skill/dice/passive/buff） | 2 | `sourceText()` へ集約 |
| リソース名リスト | 3 | `CONDITION_RESOURCE_NAMES` + 意味別の2集合 |
| 補正候補フィールド↔トグル対応 | 6 | `CANDIDATE_SOURCES` / `CANDIDATE_FIELDS` |
| リソース除外キーワード | 複数 | **残す**: 独立オラクルが条文から再記述しており独立性の根拠 |

## 規範からの逸脱（許容）
1. 単一ファイルの手続き的スクリプト — 配布契約のため残す（ADR-0002）。
2. 独立オラクル間のルール重複 — 期待値の独立性のため残す（ADR-0001）。

## 自動検査
`tools/architecture-guard.mjs`: 孤立モジュール、gate 参照切れ、docs 参照切れ、
ハーネス再重複を検出し、verify.mjs の第12チェックとして動作する。
