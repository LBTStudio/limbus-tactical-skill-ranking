# アーキテクチャマップ（ラウンド1完了時点）

## 技術方式
| 層 | 方式 | 根拠 |
|----|------|------|
| 配布 | `index.html` 単体（外部通信・ビルドなし） | ADR-0002 |
| データ | 2つの `<script type="application/json">` 埋め込み | README |
| アプリ | vanilla JS 1,279行、手続き的。`domain` IIFE のみ（ADR-0005） | index.html:180-1459 |
| 検証 | Node ESM 19本、 `node:vm` でアプリを実行。各ゲートは差分0に加えて被覆件数の下限(`min`)を要求 | tools/verify.mjs |
| 依存 | npm 依存ゼロ | package.json |

## ファイルと依存
```
verify.mjs ─┬─ reference-derived-oracle.mjs ─┐
            ├─ clean-room-oracle.mjs ─────────┤
            ├─ raw-json-independent-audit.mjs ┤
            ├─ match-power-independent-audit.mjs
            ├─ conditional-gate-independent-audit.mjs
            ├─ corpus-verify.mjs
            ├─ ui-filter-consistency-audit.mjs
            ├─ power-ev-purity-audit.mjs
            ├─ power-gate-purity-audit.mjs
            ├─ recipient-audit.mjs
            ├─ candidate-gate-verifier.mjs
            ├─ independent-boundary-audit.mjs ─┬─ clean-room-rules-v3.mjs
            │                                  ├─ raw-adjudications.mjs
            │                                  └─ frozen-config.mjs
            ├─ uncovered-classes-audit.mjs
            ├─ all-classes-audit.mjs
            └─ architecture-guard.mjs
全15監査 ──> app-sandbox.mjs（環境構築の単一権威）
```
孤立モジュール0。gate 参照切れ0。

## 状態の所有権（index.html）
| 状態 | 行 | 所有 | 変更箇所 |
|------|----|------|----------|
| `records` | 184 | ロード処理 | `addPersona`, `loadDb`, `addAppendix`。VM 監査の公開 API としてトップレベルに残す |
| `ui` | 185 | UI 状態と実行時索引の単一所有者 | 既存状態に加え `dataRecordsCache` / `buffDescCache` / `resourceStatusIndex` を保持。全データ一覧・固有バフ説明・資源名索引を遅延構築し再利用 |
| `domain` | 189-1002 | 24ドメイン関数の IIFE | `Object.freeze` で公開（L1001）。内部呼び出しは `domain.X()`。監査 API の8名のみトップレベル別名（L1003） |
| `settings` | 850 | `readSettings()` | `values` / `checked` / `filters` / `conditions` の4マップ。DOM 読み取りは `readSettings()` 一箇所 |
| `critCache` | 1330 | `domain.critRateValue` | 内部のみ |
| `flatCache` | 1332 | `domain.flatDamage` | 内部のみ |
| `damageCache` | 1368 | `domain.damageValue` | 内部のみ（`damageVersion` は未使用のため削除済み） |

キャッシュ3つは所有者が明確（関数内に閉じている）。
`records` は VM 監査の公開 API としてトップレベルに残り、UI 状態は `ui` へ集約済み。
EV 計算の24関数は `$()` を持たず、`readSettings()` 経由の `settings` だけを読む。
`architecture-guard.mjs` が `topLevelMutable` と `domainDomLeaks` を検査する。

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
ハーネス再重複、トップレベル可変束縛、循環依存を検出し、
verify.mjs の第15チェックとして動作する。現状はいずれも0件。被覆件数(`files`/`domFreeChecked`)も出力する。


## UI検索・スキル詳細（2026-12-28）

- 検索インデックスは人格・スキル・効果文に加え、ダイス式（例 3d5）、D1、ダイス1 を含む。
- スキル名はボタンとして動作し、選択したスキルの詳細カードに人格プロフィール、同期/出典、HP/SAN/速度、耐性、パッシブ、固有効果、スキル本文、ダイスごとの式/効果/EVをまとめる。
- 戦術区分は6分類を維持し、UI上では「マッチ可能反撃」「通常反撃」「通常防御」「マッチ可能防御」「回避」「通常」と表記。区分選択と除外チェックはそれぞれ独立。
