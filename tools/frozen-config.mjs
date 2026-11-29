// クリーンルーム v3 ルールの実行前ピン。改変されたら監査は失敗する。
// ルールはリファレンス原文と原典JSONのみから独立エージェントが一発導出した。
export const PINNED_RULES_HASH = "ff1618ea9c32";
export const HOLDOUT_ALGORITHM = "sha256(persona|skill|source).readUInt8(0) % 5 === 0";
export const HOLDOUT_CITE = "ルール確定前に固定。分割結果でルールを調整しない。";
