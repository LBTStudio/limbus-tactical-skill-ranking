// クリーンルーム v3 の網羅不足を補う追加ルール。
// 根拠は reference.md の条文と原典JSONの逐語句のみ。保存フラグは使わない。
// v3 より先に適用する（具体的な受益者・事後句を優先するため）。

const flat=s=>String(s||"").replace(/\s/g,"");

export function deriveCoverage(ctx){
  const all=String(ctx?.all||"");
  const before=String(ctx?.before||"");
  const active=String(ctx?.active||"");

  // reference.md:266 — OCR 改行で分断された「指令\nの印スキル」は受益者がその味方。
  if(/味方(?:全体|全員|一人|一名|複数名|\d+名|\d+人)?[^\n]{0,24}の指令\s*の印スキル/.test(all))
    return {applies:true,unresolved:true};

  // reference.md:267 — 引用スキルを味方へ追加する句は受益者がその味方。
  if(/味方[^。]{0,30}に「/.test(all))
    return {applies:false,unresolved:false};

  // reference.md:35 — 両隣・前方・後方の味方は自分を含まない。
  if(/(?:両隣|前方|後方)の味方に[^。]{0,24}(?:付与|与える|追加)/.test(all))
    return {applies:false,unresolved:false};

  // reference.md:25 — 明示的な自我除外がある味方句は他者付与。
  // reference.md:274 — 「味方の数だけ」は自分の威力を味方数で倍化するので他者付与ではない。
  if(/(?:自分|自身|本人)(?:を除く|以外|を除いた|を除き)[^。]{0,24}味方(?:全員|全体)?の(?!(?:数|人数|ごと))/.test(all))
    return {applies:false,unresolved:false};
  // reference.md:38 — 特定の味方が使用するスキルを条件にする場合、受益者はその味方。
  if(/(?:前方|後方|両隣|ランダムな)の?味方(?:1名|一名|d+名)?の(?:使用する|使用している)スキル/.test(all))
    return {applies:true,unresolved:true};
  // reference.md:274 — 「味方の数だけ」は倍率であり、受益者は自分だが数が未確定。
  if(/(?:自分|自身|本人)(?:を除く|以外|を除いた)[^。]{0,24}味方(?:全員|全体)?の数/.test(all))
    return {applies:true,unresolved:true};

  // reference.md:270 — 所属チーム指定は本人の team と一致するときだけ自分に適用。
  const team=/(ウサギチーム|トナカイチーム|サイチーム|第四群司令官)[：:]/.exec(all);
  if(team&&String(ctx?.persona?.team||"")!==team[1])
    return {applies:false,unresolved:false};

  // reference.md:84 — 「私物状態のキャラクターの…」は受け手が一意でない。
  if(/私物状態のキャラクターの/.test(all))
    return {applies:true,unresolved:true};

  return null;
}

// reference.md:37/69 — 威力句と同一句節の直前にある事後マーカー。
const POST=/マッチ敗北時|攻撃後|的中時|敵討伐時|R終了時|ターン終了時|相殺時|被攻撃時|守備成功時|回避成功時/;
export function deriveBoundaryCoverage(ctx){
  const b=String(ctx?.before||"");
  const seg=b.split(/\n|(?=(?:使用時|使用前|攻撃前|マッチ開始時|マッチ勝利時|的中時|敵討伐時|R開始時|R終了時|戦闘開始時|相殺時)[:：、])|[。]/g).pop()||"";
  return POST.test(flat(seg))?{after:true,deferred:false}:null;
}
