// Clean-room boundary rules. Each quote is a verbatim clause from the supplied raw JSON.

const flat = (s) => String(s ?? "").replace(/\s*\n\s*/g, "");
const raw = (s) => String(s ?? "");

function inAllyQuoteGrant(clause) {
  const s = raw(clause);
  const re = /(?:両隣|前方|後方|味方)(?:(?!このスキル)[^\n]){0,80}(?:スキル|ダイス)(?:(?!このスキル)[^\n]){0,20}に「/g;
  return re.test(s);
}

function teamHeader(text) {
  const matches = [...raw(text).matchAll(/(?:^|\n)([^\n]{1,24}(?:チーム|司令官))：/g)];
  return matches.length ? matches[matches.length - 1][1] : null;
}

function affiliationRecipient(clause) {
  return /([\p{L}\p{N}]{2,12})所属\n?の味方(?=[はにへ])/u.exec(raw(clause));
}

function isSelfCondition(clause) {
  const s = flat(clause);
  return (
    /このスキルが指令の印スキル/.test(s) ||
    /同じ所属の(?:キャラクター|味方)(?:[^\n。]{0,40})(?:なら|時|を使|を使用|を使う|死亡)/.test(s) ||
    /同じ所属の味方の数/.test(s) ||
    /以外の味方(?:[^\n。]{0,40})なら/.test(s) ||
    /前方の味方(?:[^\n。]{0,40})(?:使用するスキル|が使用する)[^\n。]{0,40}なら/.test(s)
  );
}

export const RULES = [
  {
    id: "explicit-self-exclusion",
    cite: "reference.md:25",
    quote: "自分以外の結束スキルを使用している味方の数/2だけマッ\\nチ威力増加（最大3）",
    apply(ctx) {
      const s = raw(ctx.clause);
      if (/(?:自分以外|自分を除い|自分を除く|使用させ)/.test(s)) {
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "single-ally-recipient",
    cite: "reference.md:25",
    quote: "マッチ敗北時：ランダムな味方1名に煙3を付与",
    apply(ctx) {
      const s = raw(ctx.clause);
      if (/味方1名/.test(s) && !/(?:ランダム|最も|複数|優先|同じ速度)/.test(s)) {
        if (/味方1名[^\n]{0,60}なら/.test(s)) return null;
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "ally-quoted-effect-grant",
    cite: "reference.md:267",
    quote: "味方が使用するスキルの最後のダイスに「的中時、自\\n分に脚力【卯】があるなら[破裂爆発]。破裂を4消費」\\n効果を追加する",
    apply(ctx) {
      if (inAllyQuoteGrant(ctx.clause)) {
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "command-mark-skill",
    cite: "reference.md:224",
    quote: "このスキルが指令の印スキルならダメージ量+3",
    apply(ctx) {
      if (/このスキルが指令の印スキル/.test(flat(ctx.clause))) {
        return { applies: true, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "front-ally-skill-condition",
    cite: "reference.md:274",
    quote: "使用時：前方の味方1名の使用するスキルが嫉妬スキルならスキル\\n威力+2",
    apply(ctx) {
      if (/前方の味方[^\n]{0,40}(?:使用するスキル|が使用する)/.test(raw(ctx.clause)) && isSelfCondition(ctx.clause)) {
        return { applies: true, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "adjacent-ally-grant",
    cite: "reference.md:35",
    quote: "戦闘開始時：両隣の味方のマッチ威力+1。マッチ対象のHPが50%\\n未満ならさらに+1",
    apply(ctx) {
      const s = raw(ctx.clause);
      if (/(?:両隣|前方|後方)の味方/.test(s)) {
        if (/後方の味方[^\n]{0,60}が使用するスキルが[^\n]{0,20}ならこのスキル/.test(s)) return null;
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "team-limited-clause",
    cite: "reference.md:270",
    quote: "R社第四群所属の味方の所属チームごとに下記の効果を付与\\nウサギチーム：銃撃ダイスのダイス威力+2\\nトナカイチーム：沈潜付与量+2",
    apply(ctx) {
      const header = teamHeader(raw(ctx.head) + "\n" + raw(ctx.clause));
      if (!header) return null;
      const team = ctx.persona?.team;
      if (!team) return { applies: true, unresolved: true };
      const h = flat(header);
      const t = flat(team);
      if (h.includes(t) || t.includes(h)) return { applies: true, unresolved: false };
      return { applies: false, unresolved: false };
    },
  },
  {
    id: "affiliation-limited-recipient",
    cite: "reference.md:274",
    quote: "戦闘開始時：味方全体に斬撃ダメージ量増加1を付与。黒雲会所属\\nの味方が3名以上いるなら黒雲会所属の味方は代わりに2付与",
    apply(ctx) {
      const m = affiliationRecipient(ctx.clause);
      if (!m) return null;
      const affiliation = ctx.persona?.affiliation;
      if (!affiliation) return { applies: true, unresolved: true };
      if (flat(m[1]) === flat(affiliation)) return { applies: true, unresolved: false };
      return { applies: false, unresolved: false };
    },
  },
  {
    id: "all-allies-includes-self",
    cite: "reference.md:25",
    quote: "全\\nての味方が黒雲会所属ならスキル威力+5",
    apply(ctx) {
      if (/(?:味方全体|全ての味方|すべての味方|味方全員|同じ速度の味方全員)/.test(flat(ctx.clause))) {
        return { applies: true, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "self-condition-with-affiliation",
    cite: "reference.md:274",
    quote: "使用時：自分と同じ所属のキャラクターがスキル4を使う時、使う\\n味方の数だけスキル威力+2（最大6）",
    apply(ctx) {
      if (isSelfCondition(ctx.clause)) {
        return { applies: true, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "numbered-list-item",
    cite: "reference.md:273",
    quote: "1：火傷付与量+1\\n2：火傷付与量+1、マッチ威力+1\\n3：火傷付与量+1、スキル威力+1",
    apply(ctx) {
      if (/(?:^|\n)[1-9][：:][^\n]*威力/.test(raw(ctx.clause))) {
        return { applies: true, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "given-damage-is-self",
    cite: "reference.md:26",
    quote: "使用時：守備スキルを使用した敵に与えるダメージ量+3",
    apply(ctx) {
      if (/(?:敵|対象|キャラクター)[^\n]{0,12}に与える[^\n]{0,8}ダメージ量/.test(raw(ctx.clause))) {
        return { applies: true, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "target-power-modification",
    cite: "reference.md:84",
    quote: "マッチ開始時：対象のマッチ威力-1",
    apply(ctx) {
      if (/(?:対象|敵)の(?:マッチ)?威力|(?:対象|敵)のダメージ量/.test(flat(ctx.clause))) {
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "other-damage-grant",
    cite: "reference.md:35",
    quote: "的中時、ランダムなキャラクター2名にダメージ量増加1を付\\n与",
    apply(ctx) {
      const s = flat(ctx.clause);
      if (/(?:ランダム|最も|複数|優先|いずれか)/.test(raw(ctx.clause))) return null;
      if (/(?:味方|キャラクター|敵|者)[^\n]{0,20}に[^\n]{0,24}(?:ダメージ量増加|威力増加|ダメージ量\+|威力\+)/.test(s)) {
        return { applies: false, unresolved: false };
      }
      return null;
    },
  },
  {
    id: "unresolved-recipient",
    cite: "reference.md:38",
    quote: "現在のRで最初に敵から攻撃を受けた味方1名に、次の\\nRに保護2を付与（該当者が複数いる場合、最も行動順\\nが速い者が対象となる）。",
    apply(ctx) {
      const s = raw(ctx.clause);
      if (
        /(?:ランダム|最も|優先して|複数|いずれか)/.test(s) &&
        /(?:味方|キャラクター|者|対象)(?:[^\n]{0,12})?(?:に|へ|が|の)/.test(s)
      ) {
        return { applies: true, unresolved: true };
      }
      if (/同じ速度の味方/.test(s)) return { applies: true, unresolved: true };
      return null;
    },
  },
  {
    id: "next-round-other-grant",
    cite: "reference.md:22",
    quote: "次のRにて全ての味方に貫通ダメージ量増加2と打撃ダメージ量増加2を付与",
    apply(ctx) {
      if (/次のR[^\n]{0,40}(?:味方|キャラクター)[^\n]{0,20}に[^\n]{0,30}(?:付与|増加)/.test(raw(ctx.clause))) {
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
  return { rule: "default-self-or-unspecified", applies: true, unresolved: false };
}

function withinCurrentItem(s) {
  const matches = [...raw(s).matchAll(/(?:^|\n)[1-9][：:]/g)];
  if (!matches.length) return raw(s);
  const last = matches[matches.length - 1];
  return raw(s).slice(last.index + last[0].length);
}

function postAttackMarker(window) {
  const tokens = [...window.matchAll(/攻撃後|攻撃解決後|攻撃完了後|的中時|命中時|ダメージを与えた後/g)];
  return tokens.some((m) => {
    const before = window.slice(Math.max(0, m.index - 10), m.index);
    if (/(?:マッチ勝利|クリティカル)$/.test(before) && m[0] === "的中時") return false;
    return true;
  });
}

export function deriveBoundary(ctx) {
  const before = raw(ctx.before);
  const after = raw(ctx.after);
  const clauseText = raw(ctx.clauseText);
  const source = raw(ctx.source);
  const src = flat(source);

  let scopedBefore = withinCurrentItem(before);
  if (!before && clauseText) {
    const flatClause = flat(clauseText);
    const at = src ? flatClause.indexOf(src) : -1;
    scopedBefore = at >= 0 ? withinCurrentItem(flatClause.slice(0, at)) : "";
  }

  let combined;
  let srcAt;
  const context = raw(ctx.context);
  if (context && src && flat(context).includes(src)) {
    combined = flat(context);
    srcAt = combined.indexOf(src);
  } else {
    const pre = flat(scopedBefore);
    combined = pre + src + flat(after);
    srcAt = pre.length;
  }

  const deferredRe = /次のRに[^\n。]{0,80}(?:威力|ダメージ量増加)[^\n。]{0,30}得る/g;
  const deferred = [...combined.matchAll(deferredRe)].some(
    (m) => m.index <= srcAt && srcAt + src.length <= m.index + m[0].length,
  );
  if (deferred) return { after: false, deferred: true };

  const window = flat(scopedBefore) || (srcAt >= 0 ? combined.slice(0, srcAt) : "");
  return { after: postAttackMarker(window), deferred: false };
}
