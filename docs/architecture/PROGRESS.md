# アーキテクチャ改善 進捗

作業ブランチ: worktree `arch-refactor`（隔離）。基準コミット: `b18edc6`。

## ベースライン
- `node tools/verify.mjs`: 11/11 PASS。
- worktree 固有の注意: Windows の `core.autocrlf=true` で CRLF 展開されると
  `independent-boundary-audit.mjs` のバイト単位 freeze hash が失敗する。
  worktree では `core.autocrlf=false` + LF 正規化が必須。監査出力先 `tmp/` も必須。

## ラウンド1 — 単一情報源と Historical 除去
- [x] 監査ハーネス（index.html 読込・script 抽出・JSON 抽出・DOM モック・VM 実行）を `tools/app-sandbox.mjs` に集約
- [x] 11監査を新ハーネスへ移行（既存呼び出し元をすべて移行してから旧実装を削除）
- [x] 未使用の過去世代ルール実装3ファイルを削除
- [x] ドキュメント／コメントの参照先を実権威へ修正（参照切れ4件）
- [x] アーキテクチャガード（孤立ファイル・参照切れ・重複ハーネス）を追加し gate に登録（12 check 目）
- [x] `node tools/verify.mjs` 12/12 PASS
- [x] 独立レビュー（指摘2件を修正: 要素デフォルトの契約変更／ガード検出ギャップ）
- [x] コミット（アーキテクチャ改善ラウンド1）

## ラウンド2 — index.html 内の同一意味の集約
- [x] `friendFoe` / `critRateValue` の原文連結を `sourceText()` へ集約
- [x] リソース名の3重定義を `CONDITION_RESOURCE_NAMES` / `SELF_SCALING_RESOURCE_NAMES` と2つの正規表現へ集約
- [x] `node tools/verify.mjs` 12/12 PASS
- [x] 独立レビュー（ブロッカーなし／nit 1件: 正規表現メタ文字の未曾証明 → `escapeRe` を追加して3連結へ適用）
- [x] コミット（アーキテクチャ改善ラウンド2）

## ラウンド3 — 補正候補の契約表を単一化
- [x] `CANDIDATE_SOURCES` / `CANDIDATE_FIELDS` を新設し、フィールド名↔トグルIDの対応を1箇所へ集約（6箇所を置換）
- [x] `node tools/verify.mjs` 12/12 PASS
- [x] 独立レビュー（ブロッカーなし／nit 1件: 共有配列の参照エイリアス → `sources.push([...CANDIDATE_SOURCES[n]])` でコピー）
- [x] コミット（アーキテクチャ改善ラウンド3）

## 収束判定
- 孤立モジュール0、参照切れ0、ハーネス重複0、過去世代ルール0（すべて自動検査で固定）。
- 同一意味の実装は `sourceText` / リソース名 / 補正候補契約 / `app-sandbox` へ集約済み。
- 残るトップレベル UI 状態は単一ファイル配布契約（ADR-0002）下の許容逸脱として
  `MAP.md` と `TASK-POOL.md` に明示。変更の局所性をさらに上げる場合は
  `records` を保ったまま UI 状態のみ `ui` オブジェクトへ移す案を別ラウンドで検討する。

## 意思決定
- ADR-0001: 監査ハーネスの集約（独立性は判定ロジック側で維持）
- ADR-0002: 単一ファイル配布契約の維持（index.html を分割しない）
