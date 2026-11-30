# 改善タスクプール

優先度順。各タスクは「呼び出し元移行 → 旧実装削除 → 検証 → コミット」を一巡で完了させる。

| ID | タスク | 状態 | 効果 |
|----|--------|------|------|
| R1-1 | `tools/app-sandbox.mjs` の新設 | done | 環境構築の単一権威 |
| R1-2 | 11監査の移行 | done | 重複71箇所を削除 |
| R1-3 | 過去世代ルール3ファイル削除 | done | 呼び出し元0の実装を除去 |
| R1-4 | ドキュメント参照の修正 | done | 参照切れ4箇所を解消 |
| R1-5 | `tools/architecture-guard.mjs` 追加 | done | 回帰の自動防止 |
| R2-1 | `sourceText()` への集約 | done | 原文連結の重複を除去 |
| R2-2 | リソース名リストの単一情報源化 | done | 3重定義を2集合へ整理 |
| R3-1 | `CANDIDATE_SOURCES` への集約 | done | フィールド↔トグル対応の単一化 |
| R4-1 | トップレベル UI 状態の所有権明示化 | done | `ui` 集約 + `topLevelMutable` 検査（ADR-0003） |
| R4-2 | 監査オラクルの契約明文化 | done | `AUDIT-CONTRACTS.md` + 旧ヘッダの修正 |
| R5-1 | 循環依存の自動検出 | done | `architecture-guard.mjs` の `cycles` 検査 |
| R6-1 | EV 計算と DOM の疎結合化 | done | `settings` 4マップ + `readSettings()` 境界（ADR-0004） |
| R7-1 | ドメイン境界の明示化 | done | `domain` IIFE + 9配列の自動検査（ADR-0005） |

## 禁止事項
- 新しいディレクトリ／インターフェースだけを作り呼び出し元を移行しない変更。
- 意味の異なる概念を形式のために統合する変更。
- `index.html` の外部モジュール分割（ADR-0002）。
