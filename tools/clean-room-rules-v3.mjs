const POST = new Set([
  'マッチ敗北時', '攻撃後', '的中時', '敵討伐時', 'R終了時', 'ターン終了時',
  '相殺時', '被攻撃時', '被攻撃前', '守備成功時', '回避成功時',
]);

// マッチ勝利時 / マッチ勝利的中時 are resolved before the attack (reference.md:36).
const NON_POST = new Set(['マッチ勝利時', 'マッチ勝利的中時']);

const MARKERS = [
  ...POST, ...NON_POST,
  '敵討伐失敗時', 'マッチ開始時', 'マッチ進行時', 'マッチ対抗時', 'マッチ終了時',
  '戦闘開始時', '舞台開始時', 'ターン終了時', 'R開始時', '守備成功時', '回避成功時',
  '防御成功時', '被攻撃時', '被攻撃前', '敵討伐時', 'マッチ勝利時', 'マッチ敗北時',
  '攻撃後', '攻撃前', '的中時', '相殺時', '使用時', '使用前', '使用後', 'R終了時',
].filter((m, i, a) => a.indexOf(m) === i).sort((a, b) => b.length - a.length);

const OTHER = { applies: true, unresolved: false };
const SELF = { applies: false, unresolved: false };
const UNRESOLVED = { applies: true, unresolved: true };

function str(ctx, key) {
  return typeof ctx?.[key] === 'string' ? ctx[key] : '';
}

function flat(s) {
  return String(s ?? '').replace(/[\r\n]/g, '');
}

function flatWithMap(s) {
  let out = '';
  const map = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\r' || ch === '\n') continue;
    out += ch;
    map.push(i);
  }
  return { str: out, map };
}

// The three adjacent texts are contiguous in the original, so joining them
// preserves the recipient's line structure (reference.md:269).
function windowText(ctx) {
  const w = str(ctx, 'before') + str(ctx, 'source') + str(ctx, 'after');
  return w || str(ctx, 'clauseText') || str(ctx, 'context');
}

function matches(re, text) {
  return new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`).test(String(text));
}

function hasOnSameLine(re, before) {
  const { str: s, map } = flatWithMap(before);
  const rx = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  let m;
  while ((m = rx.exec(s))) {
    const origEnd = map[rx.lastIndex - 1] + 1;
    if (!before.slice(origEnd).includes('\n')) return true;
    if (m.index === rx.lastIndex) rx.lastIndex++;
  }
  return false;
}

function gainAfter(ctx) {
  const a = str(ctx, 'after');
  if (a) return a;
  const clause = str(ctx, 'clauseText');
  const source = str(ctx, 'source');
  const i = clause.indexOf(source);
  return i >= 0 ? clause.slice(i + source.length) : clause;
}

function nextRBefore(ctx) {
  if (hasOnSameLine(/次のR/g, str(ctx, 'before'))) return true;
  const clause = str(ctx, 'clauseText');
  const source = str(ctx, 'source');
  const i = clause.indexOf(source);
  return i >= 0 && /次のR/.test(flat(clause.slice(0, i)));
}

export const RULES = [
  {
    id: 'self-exclusion',
    cite: 'reference.md:35',
    quote: 'ランダムな自分以外の味方1名に次のRにダメージ量\n増加2を付与',
    apply(ctx) {
      const w = windowText(ctx);
      if (!/(?:自分以外|自分を除く|自分を除いた|自分を除き)/.test(w)) return null;
      if (!/(?:味方|キャラクター|味方全員|味方全体)/.test(w)) return null;
      return matches(/(?:に|へ)[^。\n]{0,24}(?:付与|与える|追加|増加|得る|使用)/g, w) ? OTHER : null;
    },
  },
  {
    id: 'adjacent-flank',
    cite: 'reference.md:35',
    quote: 'このスキルが捨てられたなら両隣の味方にパワー1を付与',
    apply(ctx) {
      const w = windowText(ctx);
      // Require a recipient particle: 「前方の味方が…なら」 is a condition (reference.md:274).
      if (!/(?:両隣|前方|後方)(?:と(?:前方|後方))?の味方[^。\n]{0,12}(?:に|へ)/.test(w)) return null;
      return matches(/(?:付与|与える|追加|得る|増加|威力)/g, w) ? OTHER : null;
    },
  },
  {
    id: 'team-newline',
    cite: 'reference.md:270',
    quote: 'R社第四群所属の味方の所属チームごとに下記の効果を付与\nウサギチーム：銃撃ダイスのダイス威力+2',
    apply(ctx) {
      const w = windowText(ctx);
      if (!/チーム[：:]/.test(w)) return null;
      const line = w.split('\n').find((l) => /チーム[：:]/.test(l) && /威力|ダメージ量/.test(l));
      return line ? OTHER : null;
    },
  },
  {
    id: 'all-allies',
    cite: 'reference.md:35',
    quote: '戦闘開始時、音符を持つ味方の数だけ味方全体にダメ\nージ量増加と混乱保護を付与（最大3）',
    apply(ctx) {
      const w = windowText(ctx);
      return /(?:味方全体|全ての味方|味方全員|全員の味方)[^。\n]{0,12}(?:に|へ)/.test(w) ? OTHER : null;
    },
  },
  {
    id: 'ally-uses-skill',
    cite: 'reference.md:267',
    quote: '過半数的中時、次に行動する味方が\n使用するスキルのスキル威力+1。対象が音符を得ているならさらに\n+1',
    apply(ctx) {
      const w = windowText(ctx);
      return /(?:次に行動する味方|味方が\n?使用するスキル|味方の使用するスキル|使う味方)/.test(w) && /威力/.test(w)
        ? OTHER
        : null;
    },
  },
  {
    id: 'command-seal-self',
    cite: 'reference.md:269',
    quote: 'このスキルが指令の印スキルならスキル威力+1',
    apply(ctx) {
      const w = windowText(ctx);
      return /このスキルが指令\n?の印\n?スキル/.test(w) ? SELF : null;
    },
  },
  {
    id: 'command-seal-ally-ocr',
    cite: 'reference.md:266',
    quote: '戦闘開始時、ランダムな人差し指所属の味方1名の指令\nの印スキルのスキル威力+2',
    apply(ctx) {
      const w = windowText(ctx);
      return /味方[^。\n]{0,16}の指令\n?の印\n?スキル[^。\n]{0,12}威力/.test(w) ? OTHER : null;
    },
  },
  {
    id: 'same-affiliation',
    cite: 'reference.md:274',
    quote: '使用時：自分と同じ所属のキャラクターがスキル4を使う時、使う\n味方の数だけスキル威力+2（最大6）',
    apply(ctx) {
      const w = windowText(ctx);
      if (!/同じ所属/.test(w)) return null;
      // 受け手句（に／へ）だけを所属限定とし、that が…なら/時 は条件扱い。
      if (matches(/(?:同じ所属|同じ所属の味方)[^。\n]{0,16}(?:に|へ)/g, w)) return OTHER;
      return matches(/同じ所属[^。\n]{0,24}(?:が|なら|時)/g, w) ? SELF : null;
    },
  },
  {
    id: 'random-ally-grant',
    cite: 'reference.md:35',
    quote: '戦闘開始時：前のRでスキルを捨てているならランダムな味方1名\n（振動保有者優先）にダメージ量増加1を付与',
    apply(ctx) {
      const w = windowText(ctx);
      return /ランダムな[^。\n]{0,18}味方[^。\n]{0,16}(?:に|へ)/.test(w) ? OTHER : null;
    },
  },
  {
    id: 'most-priority-grant',
    cite: 'reference.md:35',
    quote: '消費した血餐10ごとに自分と最\n大HPが最も高い味方1名に咲き出す棘1を付与（血鬼人格の味方優\n先）',
    apply(ctx) {
      const w = windowText(ctx);
      if (!/(?:最も|優先|最適|最高|最低)/.test(w)) return null;
      return /味方[^。\n]{0,16}(?:に|へ)/.test(w) ? OTHER : null;
    },
  },
  {
    id: 'same-speed-ally-grant',
    cite: 'reference.md:35',
    quote: '同じ速度の味方全体に次のRにパワー1と忍\n耐1を付与',
    apply(ctx) {
      const w = windowText(ctx);
      return /(?:同じ速度|同速度|同じ速度値)の味方[^。\n]{0,12}(?:に|へ)/.test(w) ? OTHER : null;
    },
  },
  {
    id: 'target-enemy-change',
    cite: 'reference.md:84',
    quote: 'マッチ開始時：対象のマッチ威力-2',
    apply(ctx) {
      const w = windowText(ctx);
      if (/対象の(?:マッチ)?威力\s*[+\-＋−]/.test(flat(w))) return OTHER;
      return /対象(?:全体)?[^。\n]{0,10}(?:に|へ)[^。\n]{0,20}威力[^。\n]{0,8}(?:付与|与える|追加)/.test(w)
        ? OTHER
        : null;
    },
  },
  {
    id: 'quoted-effect-grant',
    cite: 'reference.md:267',
    quote: '味方が使用するスキルの最後のダイスに「的中時、自\n分に脚力【卯】があるなら[破裂爆発]。破裂を4消費」\n効果を追加する',
    apply(ctx) {
      const w = windowText(ctx);
      return /「[^」]{1,80}」/.test(w) && /(?:を)?追加する|に「/.test(w) ? OTHER : null;
    },
  },
  {
    id: 'count-based-self-scaling',
    cite: 'reference.md:274',
    quote: '使用時：群れたハイエナ所属の味方/2だけスキルd数+1（最大3）',
    apply(ctx) {
      const w = windowText(ctx);
      return /(?:味方|味方の数)\s*(?:\/\s*\d+|x\s*\d+)?だけ/.test(w) ? SELF : null;
    },
  },
  {
    id: 'plain-ally-power-includes-self',
    cite: 'reference.md:25',
    quote: 'クリティカル成功時：後方の全ての味方の破裂爆発ダメージ量+3',
    apply(ctx) {
      const w = windowText(ctx);
      if (!/味方[^。\n]{0,20}(?:威力|マッチ威力|ダメージ量)\s*[+＋]/.test(w)) return null;
      if (/(?:自分以外|自分を除く|を除いた)/.test(w)) return null;
      if (/(?:味方|味方全体)[^。\n]{0,12}(?:に|へ)/.test(w)) return null;
      return SELF;
    },
  },
  {
    id: 'recipient-undetermined',
    cite: 'reference.md:38',
    quote: 'ランダムな味方(消費した数)名に\n保護1を付与（ヴィリーブ工房所属優先）',
    apply(ctx) {
      const w = windowText(ctx);
      return /(?:次に行動する味方|ランダムな味方|いずれかの味方|誰か|使う味方)/.test(w)
        ? UNRESOLVED
        : null;
    },
  },
];

export function deriveFromRules(ctx) {
  const ids = [];
  let recipientScope = false;
  let otherGrant = false;
  let unresolved = false;
  for (const rule of RULES) {
    let result = null;
    try {
      result = rule.apply(ctx);
    } catch {
      result = null;
    }
    if (!result) continue;
    ids.push(rule.id);
    recipientScope = true;
    if (result.applies) {
      otherGrant = true;
      if (result.unresolved) unresolved = true;
    }
  }
  return { recipientScope, otherGrant, applies: otherGrant, unresolved, ids };
}

export function deriveBoundary(ctx) {
  const before = str(ctx, 'before');
  const { str: flatBefore, map } = flatWithMap(before);

  // Longest-first scan: 「マッチ勝利的中時」 must not decomposes into 的中時 (reference.md:36).
  const found = [];
  let i = 0;
  while (i < flatBefore.length) {
    let hit = null;
    for (const mk of MARKERS) {
      if (flatBefore.startsWith(mk, i)) {
        hit = mk;
        break;
      }
    }
    if (!hit) {
      i++;
      continue;
    }
    const end = i + hit.length;
    found.push({ marker: hit, origEnd: map[end - 1] + 1 });
    i = end;
  }

  // A newline between the marker and the source puts the marker in an earlier clause (reference.md:265,273).
  const sameClause = found.filter((f) => !before.slice(f.origEnd).includes('\n'));
  const governing = sameClause[sameClause.length - 1];
  const post = !!governing && POST.has(governing.marker) && !NON_POST.has(governing.marker);

  const deferred = nextRBefore(ctx) && /威力/.test(flat(str(ctx, 'source'))) && /得/.test(flat(gainAfter(ctx)));

  // 次のRに…威力…得る goes to the deferred bucket, not 事後判定 (reference.md:264).
  return { after: !deferred && post, deferred };
}
