// クリーンルーム v3 が取りこぼした文脈の個別裁定。
// 各 quote は原典 JSON の逐語引用、cite は reference.md の条文。
// result は原文の意味（受益者／事後）から決定しており、保存フラグは読まない。

export const RAW_RULES = [
  {
    id: "same-speed-ally-grant",
    cite: "reference.md:38 — 同じ速度の味方へ属性威力を付与する句は受益者未確定",
    quote: "使用時：対象のデバフが2種以上なら、同じ速度の味方にランダムな属性威力増加1を付与",
    test: (s, ctx) => /同じ速度の味方に/.test(String(ctx?.context || s).replace(/\s/g, "")),
    result: { applies: true, unresolved: true },
  },
  {
    id: "ally-count-scaling",
    cite: "reference.md:274 — 味方の数だけは自分の威力を味方数で倍化する",
    quote: "[結束]：自分以外の結束スキルを使用している味方の数/2だけ",
    test: s => /(?:自分|自身|本人)(?:以外|を除く|を除いた)[^。]{0,24}味方(?:全体|全員)?の(?:数|人数)/.test(s),
    result: { applies: true, unresolved: false },
  },
  {
    id: "ally-power-after-self-exclusion",
    cite: "reference.md:38 — 味方の数で倍化する威力は受益者が自分だが数が未確定",
    quote: "[結束]：戦闘開始時、このRの自分以外の結束スキルを使用している\n味方の全ダイス威力+0~1",
    test: (s, ctx) => /(?:自分|自身|本人)(?:以外|を除く|を除いた)[^。]{0,24}味方(?:全体|全員)?の\s*$/.test(String(ctx?.context || s).replace(/\s/g, "")) && /^(?:全ダイス威力|威力|マッチ威力)/.test(String(ctx?.source || "")),
    result: { applies: true, unresolved: true },
  },
  {
    id: "quoted-ally-grant",
    cite: "reference.md:35 — 明確な他者付与は除外",
    quote: "[結束]：自分以外の結束スキルを使う前方の味方1名に「対象の振動が6以上ならマッチ威力+1」を追加",
    test: (s, ctx) => /味方[^。]{0,30}に「/.test(String(ctx?.clause || s)),
    result: { applies: false, unresolved: false },
  },
  {
    id: "flank-ally-grant",
    cite: "reference.md:35 — 両隣・前方・後方の味方は自分を含まない",
    quote: "戦闘開始時：両隣の味方に嫉妬を付与",
    test: (s, ctx) => /(?:両隣|前方|後方)の味方に[^。]{0,24}(?:付与|与える|追加)/.test(String(ctx?.clause || s)),
    result: { applies: false, unresolved: false },
  },
  {
    id: "self-excluded-ally-grant",
    cite: "reference.md:25 — 自分を除く明文がある味方句は他者付与",
    quote: "戦闘開始時：自分を除く味方全員の",
    test: (s, ctx) => /(?:自分|自身|本人)(?:を除く|以外|を除いた)[^。]{0,24}味方(?:全員|全体)?の(?!(?:数|人数|ごと|全ダイス威力|威力|マッチ威力))/.test(String(ctx?.clause || s)),
    result: { applies: false, unresolved: false },
  },
  {
    id: "team-limited-grant",
    cite: "reference.md:270 — 所属チーム指定は本人の team と一致するときだけ適用",
    quote: "R社第四群所属の味方の所属チームごとに下記の効果を付与／ウサギチーム：",
    test: (s, ctx) => {
      const m = /(ウサギチーム|トナカイチーム|サイチーム|第四群司令官)[：:]/.exec(s);
      return !!m && String(ctx?.persona?.team || "") !== m[1];
    },
    result: { applies: false, unresolved: false },
  },
  {
    id: "ocr-command-seal-ally",
    cite: "reference.md:266,38 — OCR改行で分断された味方の指令の印スキルは受益者未確定",
    quote: "戦闘開始時、ランダムな人差し指所属の味方1名の指令\nの印スキルのスキル威力+2",
    test: s => /味方(?:全体|全員|一人|一名|複数名|\d+名)?[^\n]{0,24}の指令\s*の印スキル/.test(s),
    result: { applies: true, unresolved: true },
  },
  {
    id: "ally-uses-skill-condition",
    cite: "reference.md:38 — 特定の味方が使用するスキルへ威力を付与する句は受益者がその味方",
    quote: "過半数的中時、次に行動する味方が使用するスキルのスキル威力+1",
    // 「…スキルが打撃属性なら＋2」は味方側を条件にした自分の威力で、付与ではない。
    test: (s, ctx) => {
      const t = String(ctx?.clause || s).replace(/\s/g, "");
      if (/(?:なら|場合|とき|時)$/.test(t)) return false;
      return /(?:前方|後方|両隣|ランダムな|次に行動する)?の?味方(?:1名|一名|\d+名)?(?:の使用する|の使用している|が使用する|が使用している)スキル/.test(t);
    },
    result: { applies: true, unresolved: true },
  },
  {
    id: "reception-ally-grant",
    cite: "reference.md:38 — 援護攻撃を付与した味方へ威力増加を付与する句は受益者未確定",
    quote: "最も多い共鳴の共鳴数が4以上かつ傲慢共鳴なら、援護攻撃を付与した味方に傲慢威力増加1とダメージ量増加2を付与",
    test: (s, ctx) => /援護攻撃を付与した味方に/.test(String(ctx?.context || s).replace(/\s/g, "")),
    result: { applies: true, unresolved: true },
  },
  {
    id: "private-state-character",
    cite: "reference.md:38 — 私物状態のキャラクターの如同属は受益者未確定",
    quote: "戦闘開始時：私物状態のキャラクターの",
    test: s => /私物状態のキャラクターの/.test(s),
    result: { applies: true, unresolved: true },
  },
];

export function deriveRaw(ctx) {
  const all = String(ctx?.all || "");
  for (const r of RAW_RULES) {
    if (r.test(all, ctx)) return { rule: r.id, ...r.result };
  }
  return null;
}

export const RAW_BOUNDARY_QUOTES = [
  { cite: "reference.md:37", quote: "未半数的中時、次のダイス\nの威力+4" },
  { cite: "reference.md:37", quote: "保有弾丸数が10以上なら攻撃的中時、沈潜1を付与対象の沈潜6ごとに" },
];
export function deriveRawBoundary(ctx) {
  const before = String(ctx?.before || "");
  if (before.includes("未半数的中時、次のダイス") || before.includes("保有弾丸数が10以上なら攻撃的中時、沈潜1を付与"))
    return { after: true, deferred: false };
  return null;
}
