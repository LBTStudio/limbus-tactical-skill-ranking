// 境界フラグの凍結ルール表。
// 根拠は docs/tactical-ranking-terminology-reference.md の条文と原典の引用文のみ。
// 保存フラグは読み込まない。優先度は配列順で、先に一致したルールが勝つ。
// ctx = { head, tail, all, persona }。head/tail は改行を保持した本文。

export const RULES = [
  {
    id: "self-exclusion",
    cite: "reference.md:25,35",
    quote: "味方の威力+N でも『自分以外／自分を除く／他の味方』の明文がある場合のみ除外",
    apply: ({ active, all }) =>
      /(?:自分|自身|本人)(?:以外|を除く|を除き|を除いて|を除いた|を含まない|を含まず|を含めない)[^、。\n]{0,24}味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人|[一二三四五六七八九]+名|[一二三四五六七八九]+人)?(?:に|へ|の(?!数|人数|ごと))/.test(active) ||
      /他の味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人)?(?:に|へ)/.test(active) ||
      /自分が付与した[^、。\n]{0,40}味方/.test(active)
        ? { applies: false, unresolved: false } : null,
  },
  {
    id: "both-adjacent-grant",
    cite: "reference.md:35",
    quote: "両隣の味方に怠惰威力増加2を付与 / 両隣の味方に嫉妬を付与",
    apply: ({ clause }) =>
      /(?:両隣|前方|後方)の味方に[^。]{0,24}(?:付与|与える)/.test(clause)
        ? { applies: false, unresolved: false } : null,
  },
  {
    id: "team-limited",
    cite: "reference.md:33",
    quote: "R社第四群所属の味方の所属チームごとに下記の効果を付与／ウサギチーム：",
    apply: ({ active, persona }) => {
      const m = /(?:^|[、。\n])(ウサギチーム|トナカイチーム|サイチーム|第四群司令官)[：:]$/.exec(active);
      return m ? { applies: !!persona?.team && persona.team === m[1], unresolved: false } : null;
    },
  },
  {
    id: "all-allies-skill",
    cite: "reference.md:25",
    quote: "味方全体の使用するスキル／全ての味方が使用するスキル",
    apply: ({ all }) =>
      /(?:味方全体|味方全員|全ての味方|すべての味方)[^、。\n]{0,16}(?:の|が)使用/.test(all)
        ? { applies: true, unresolved: false } : null,
  },
  {
    id: "next-acting-ally-skill",
    cite: "reference.md:38",
    quote: "次に行動する味方が使用するスキルの（文末『の』は受け手句ではない）",
    apply: ({ head }) =>
      /味方が(?:使用する|使う|使用している)スキルの$/.test(head)
        ? { applies: true, unresolved: false } : null,
  },
  {
    id: "ally-skill-selection",
    cite: "reference.md:38",
    quote: "ランダムな味方1名の指令の印スキル／味方が使用するスキル → 受け手未確定",
    apply: ({ all }) =>
      (/味方[^、。\n]{0,24}(?:の使用する|が使用する|が使う|の使用している|が使用している)スキル/.test(all) ||
       /(?:ランダムな)?[^、。\n]{0,20}味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人)?の指令の印スキル/.test(all))
        ? { applies: true, unresolved: true } : null,
  },
  {
    id: "self-and-ally",
    cite: "reference.md:25",
    quote: "自分と味方／自分を含む → 明文が無ければ自分も含む",
    apply: ({ head }) =>
      (/(?:自分|自身|本人)(?:と|及び|、)[^、。\n]{0,24}(?:味方|キャラクター|フィクサー)/.test(head) ||
       /(?:自分|自身|本人)を含む/.test(head))
        ? { applies: true, unresolved: false } : null,
  },
  {
    id: "same-affiliation",
    cite: "reference.md:35",
    quote: "同じ所属の味方に…／R社第四群所属の味方に…",
    apply: ({ active, persona }) =>
      (/(?:自分と)?同じ所属の(?:味方|キャラクター|フィクサー)(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人)?(?:に|へ|の)$/.test(active) ||
       /(?:[A-ZＡ-Ｚ]社(?:第[一二三四五六七八九0-9０-９]+群)?|ラ・マンチャランド(?:第[一二三]区画)?|黒雲会|双鉤海賊団|[一-龥ぁ-んァ-ヶー]{1,20}?(?:協会|工房|社|組|支部|チーム|事務所|音楽隊|派))(?:所属)?の(?:血鬼の)?(?:味方|キャラクター|フィクサー)(?:全体|全員|複数名|一人|一名|二人|二名|三人|三名|四人|四名|五人|五名|[0-9０-９]+名|[0-9０-９]+人)?(?:に|へ|の)$/.test(active))
        ? { applies: !!String(persona?.affiliation || ""), unresolved: false } : null,
  },
  {
    id: "specific-ally-grant",
    cite: "reference.md:38",
    quote: "同じ速度の味方にランダムな属性威力増加1を付与／援護攻撃を付与した味方に傲慢威力増加1を付与",
    apply: ({ clause }) => {
      const ally = "味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人|[一二三四五六七八九]+名|[一二三四五六七八九]+人)?";
      const grant = new RegExp("(?:ランダムな|同じ速度の|最も[^、。]{0,20}?|優先して|優先的に)?" + ally + "に[^。]{0,40}(?:付与|与える|獲得)").test(clause);
      return grant && !/味方(?:全体|全員)|全ての味方|すべての味方|自分(?:と|及び|、)[^、。]{0,24}味方/.test(clause)
        ? { applies: true, unresolved: true } : null;
    },
  },
  {
    id: "quoted-ally-grant",
    cite: "reference.md:35",
    quote: "自分以外の結束スキルを使う前方の味方1名に『…マッチ威力+1』を追加",
    apply: ({ active }) => /味方[^。]{0,30}に「/.test(active)
        ? { applies: false, unresolved: false } : null,
  },
  {
    id: "recipient-particle",
    cite: "reference.md:35,84",
    quote: "味方1名に…／対象に…／敵に… → 対象・他者への数値変更は除外",
    apply: ({ active, tail }) => {
      const ally = "味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人|[一二三四五六七八九]+名|[一二三四五六七八九]+人)?";
      const before = new RegExp("(?:(?:ランダムな|最も[^、。\n]{0,20}?|優先して|優先的に)?" + ally + "|対象|敵|相手|前方|後方|両隣|キャラクター)(?:に|へ|の)$").test(active);
      const after = new RegExp("^(?:を|が|は)?(?:(?:ランダムな|最も[^、。\n]{0,20}?|優先して|優先的に)?" + ally + "|対象|敵|相手|前方|後方|両隣|キャラクター)(?:全体|全員|複数名|[0-9０-９]+名|[0-9０-９]+人|[一二三四五六七八九]+名|[一二三四五六七八九]+人)?(?:に|へ)(?:付与|与える|得る|受ける|付く|獲得)?").test(tail);
      if (!before && !after) return null;
      return /(?:対象|相手|敵|前方|後方|両隣)/.test(active + " " + tail)
        ? { applies: false, unresolved: false }
        : /味方(?:全体|全員)|全ての味方|すべての味方/.test(active + " " + tail)
          ? { applies: true, unresolved: false }
          : { applies: true, unresolved: true };
    },
  },
];

export function deriveFromRules(ctx) {
  for (const r of RULES) {
    const result = r.apply(ctx);
    if (result) return { rule: r.id, ...result };
  }
  return { rule: "default-self-or-unspecified", applies: true, unresolved: false };
}
