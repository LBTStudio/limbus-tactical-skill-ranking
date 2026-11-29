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

## ラウンド2（候補）
- index.html 内の EV 計算モジュール境界と状態所有権の整理（単一ファイル契約を維持したまま）
- 監査間の独立オラクル契約の明文化

## 意思決定
- ADR-0001: 監査ハーネスの集約（独立性は判定ロジック側で維持）
- ADR-0002: 単一ファイル配布契約の維持（index.html を分割しない）
