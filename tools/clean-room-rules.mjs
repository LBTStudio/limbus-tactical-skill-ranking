// Recipient and boundary decision rules derived only from tmp/cleanroom/reference.md
// and the two raw JSON sources. Order is significant: first match wins.

const clauseOf = (ctx) => String(ctx?.clause ?? ctx?.active ?? "");

// reference.md:273 — exclusion is judged per clause (`.` and timing marks cut it).
// reference.md:269 — recipient judgement must keep newlines; do not flatten here.
const recipientText = (ctx) => clauseOf(ctx);

// reference.md:266 — OCR-split keywords such as `R終\n了時` are normalized before matching.
const timingText = (s) => String(s ?? "").replace(/\n/g, "");
const lastClause = (s) => {
  const parts = String(s ?? "").split("。");
  return parts[parts.length - 1] ?? "";
};

export const RULES = [
  {
    id: "self-excluded-ally",
    cite: "reference.md:25",
    quote: "自分を除いた黒雲会所属の味方の数/2だけ最後のダイスと\n同じダイスを追加（最大3）",
    apply(ctx) {
      const s = recipientText(ctx);
      // reference.md:25 — 自分以外／自分を除く／使用させる／味方1名 are explicit
      // self-excluding text. reference.md:269 — 味方1名 must bind to に/へ, not
      // to a flattened `味方1名の指令の印スキル`.
      if (/自分(?:以外|を除く|を除いた)|使用させる|味方1名(?:に|へ)/.test(s)) {
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "unresolved-recipient",
    cite: "reference.md:38",
    quote: "戦線離脱時、ランダムな味方2名にマッチ威力増加1を付与",
    apply(ctx) {
      const s = recipientText(ctx);
      if (/ランダム[^。\n]{0,16}(?:味方|敵)[^。\n]{0,12}(?:に|へ)/.test(s)) {
        return { applies: true, unresolved: true };
      }
      return null;
    },
  },
  {
    id: "power-to-target",
    cite: "reference.md:84",
    quote: "マッチ開始時：対象のマッチ威力-1",
    apply(ctx) {
      const s = recipientText(ctx);
      if (/対象の(?:マッチ威力|スキル威力|威力|ダメージ量|クリティカルダメージ量)|味方のマッチ威力/.test(s)) {
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "ally-recipient-grant",
    cite: "reference.md:267",
    quote: "味方にマッチ威力増加1を付与",
    apply(ctx) {
      const s = recipientText(ctx);
      // reference.md:267 — 味方…に「…威力…」を追加 makes that ally the beneficiary.
      // reference.md:274 — only a recipient phrase ending in に/へ counts;
      // `…以外の味方が…なら` stays a condition, so it is not matched here.
      if (/味方(?:全体|全て|達|\d+名)?(?:所属)?[^。\n]{0,10}(?:に|へ)[^。\n]{0,24}(?:マッチ威力|スキル威力|威力|ダメージ量)[^。\n]{0,12}(?:を付与|を追加|得る)/.test(s)) {
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
];

export function deriveFromRules(ctx) {
  for (const r of RULES) {
    const v = r.apply(ctx);
    if (v) return { rule: r.id, ...v };
  }
  return { rule: "default", applies: true, unresolved: false };
}

// reference.md:37 — these resolve after the attack. reference.md:36 — マッチ勝利時
// resolves before it and is deliberately absent from this list.
const POST_ATTACK = [
  "マッチ敗北時",
  "攻撃後",
  "的中時",
  "敵討伐時",
  "R終了時",
  "ターン終了時",
  "相殺時",
  "被攻撃時",
  "守備成功時",
  "回避成功時",
];

export const BOUNDARY_RULES = [
  {
    id: "deferred-next-round",
    cite: "reference.md:264",
    quote: "次のRに斬撃威力増加2を得る",
    apply(ctx) {
      // reference.md:264/88 — 次のRに…威力…を得る is a deferred bucket and must
      // not raise the post-attack flag.
      const c = timingText(ctx?.clauseText ?? ctx?.clause ?? "");
      if (/次のRに[^。]{0,40}威力[^。]{0,20}得る/.test(c)) {
        return { after: false, deferred: true };
      }
      return null;
    },
  },
  {
    id: "post-attack-marker",
    cite: "reference.md:37",
    quote: "攻撃後、スキルで与えたHPダメージ10ごとに次のRに\n出血1を付与（最大3）",
    apply(ctx) {
      // reference.md:265 — only a timing word before the source counts, and it
      // must not be borrowed from another numbered-list item (last clause only).
      const head = timingText(lastClause(ctx?.before ?? ""));
      if (POST_ATTACK.some((m) => head.includes(m))) {
        return { after: true, deferred: false };
      }
      return null;
    },
  },
  {
    id: "match-victory-before-attack",
    cite: "reference.md:36",
    quote: "マッチ勝利時、対象が出血状態なら、スキルの最後のダイス威力+1",
    apply(ctx) {
      const head = timingText(lastClause(ctx?.before ?? ""));
      if (head.includes("マッチ勝利時")) {
        return { after: false, deferred: false };
      }
      return null;
    },
  },
];

export function deriveBoundary(ctx) {
  for (const r of BOUNDARY_RULES) {
    const v = r.apply(ctx);
    if (v) return { after: v.after, deferred: v.deferred };
  }
  return { after: false, deferred: false };
}
