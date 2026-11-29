// 実行前に確定した凍結設定。ルール／ホールドアウトの事後調整を検出する。
// 根拠: docs/tactical-ranking-terminology-reference.md の条文（各行 cite 付き）。
// ルール本体: tools/frozen-rules.mjs（11ルール、各ルールに cite と原文引用あり）。
export const PINNED_RULES_HASH = "d97db74ffbc7";
export const HOLDOUT_ALGORITHM = "sha256(persona|skill|source).readUInt8(0) % 5 === 0";
export const HOLDOUT_CITE = "検証用分割。ルール確定後にのみ適用し、分割結果でルールを調整しない。";
