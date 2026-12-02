// 実行前に確定したピン。ルールは v3（独立エージェント導出）と
// raw-adjudications（原典逐語引用＋条文根拠による裁定）の二部。
export const PINNED_RULES_HASH = "f599249c822e";
export const HOLDOUT_ALGORITHM = "sha256(persona|skill|source).readUInt8(0) % 5 === 0";
export const HOLDOUT_CITE = "ルール確定前に固定。分割結果でルールを調整しない。";
