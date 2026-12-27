// 独立境界監査: index.html からは「候補と保存フラグ」を読み取るだけ。
// 受け手・原文変体・境界フラグはこのファイル内で原文テキストから導出し、
// ツール側の modifierRecipient / uniqueEffectText / scopeSlotText /
// coexistingMatchPower / supplementMatchPower は一切-call しない。
// 受け手ルールは tools/clean-room-rules-v3.mjs と tools/raw-adjudications.mjs に凍結。
// 保存フラグは比較時にだけ読み、ルール調整のシグナルには使わない。
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { loadApp, FILTER_IDS } from "./app-sandbox.mjs";
import { RULES, deriveFromRules, deriveBoundary } from "./clean-room-rules-v3.mjs";
import { deriveRaw, deriveRawBoundary } from "./raw-adjudications.mjs";
import { PINNED_RULES_HASH, HOLDOUT_ALGORITHM } from "./frozen-config.mjs";

const sandbox = loadApp({ checkedIds: FILTER_IDS });
const { ctx, run } = sandbox;
run("records");
const A=ctx.api;

const norm=s=>String(s||"").replace(/＋/g,"+").replace(/[－−]/g,"-").replace(/\r\n?/g,"\n").split("\n").map(l=>l.replace(/[ \t　]+/g,"")).join("\n");
const flat=s=>String(s||"").replace(/\s/g,"").replace(/＋/g,"+").replace(/[－−]/g,"-");
const joined=s=>norm(s).replace(/(?<=[\u4e00-\u9fff])\n(?=[\u4e00-\u9fff])/g,"").replace(/(?<=[\u3040-\u30ff])\n(?=(?:威力|ダメージ量))/g,"").replace(/マッ\nチ威力/g,"マッチ威力");
// 死亡時・退却時は攻撃を解決した後にしか起きない（reference.md:37,88）。
const AFTER=/(?:マッチ勝利時|マッチ敗北時|攻撃後|的中時|敵討伐時|R終了時|ターン終了時|相殺時|被攻撃時|被攻撃前|守備成功時|回避成功時|死亡時|退却時)/;

// --- 独立な受け手判定 ---------------------------------------------------
// 根拠は用語リファレンスの裁定: 「味方の…」は自己包含、明示的自我除外・
// 他者付与・所属限定はeV対象外／未確定。ツールの判定関数は参照しない。
function deriveRecipient(before,after,persona){
  const head=norm(before),tail=norm(after);
  const triggers=[...head.matchAll(/戦闘開始時|R開始時|R終了時|ターン終了時|次のRに|次Rに|使用時|使用前|攻撃前|攻撃後|攻撃時|的中時|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|一方攻撃時|敵討伐時|被攻撃時|相殺時|クリティカル/g)];
  const active=head.slice(triggers.length?triggers[triggers.length-1].index:0);
  const judged=deriveRaw({head,tail,active,clause:active+" "+tail,all:head+" "+tail,persona,source:CURRENT_SRC,context:flat(head+" "+tail)});
  // ルール層は before/after/source/clauseText/context を読む。head/tail だけを渡すと
  // 全ルールが null を返し、監査が「常に false」を検証する空回りになる。
  const raw=judged||deriveFromRules({
    head,tail,active,clause:active+" "+tail,all:head+" "+tail,persona,
    before:head,after:tail,source:CURRENT_SRC,
    clauseText:head+String(CURRENT_SRC||"")+tail,
    context:flat(head+" "+tail),
  });
  // v3 は applies を「他者付与か」として返す。監査側の applies（本人に適用）へ変換する。
  const result=raw.otherGrant!==undefined
    ? {rule:(raw.ids||[]).join("+")||"v3",applies:!raw.otherGrant,unresolved:!!raw.unresolved}
    : raw;
  RULE_HITS[result.rule]=(RULE_HITS[result.rule]||0)+1;
  return result;
}

const RULE_HITS={};
// --- 独立な原文変体 -----------------------------------------------------
// uniqueEffectText / scopeSlotText の入力は原典 JSON の desc。ここでは
// 「数値→固有バフ名」「段階境界」「人格カード境界」「スロット行」だけを
// 原文から作り直す（ツール関数は呼ばない）。
function uniqueTextLocal(u){
  const name=String(u?.name||"");
  let d=String(u?.desc||"").replace(/数値/g,name||"数値").replace(/(\d)\s*(\d：)/g,"$1。$2");
  const text=[name,d,u.effect].filter(Boolean).join(" ");
  const boundary=text.search(/[「『][^」』]{1,120}?の[\s\u3000]*人[\s\u3000]*格[」』]|HP\d+SAN\d+/);
  return (boundary>=0?text.slice(0,boundary):text).replace(/ディエーチ協会フィクサーの特定スキル威力上昇/g,"");
}
function slotTextLocal(text,skill){
  const slot=skill?.slot,dIdx=skill?.derivedIndex??null,lines=String(text||"").split("\n");
  const replacement=slot===5&&lines.some(l=>/S1[～~〜]4[^。\n]{0,40}S-5に置き換わる/.test(l));
  return lines.filter(line=>{
    const toks=[...line.matchAll(/S(\d+)(?:-(\d+))?/g)];
    if(!toks.length)return true;
    return toks.some(m=>{
      const n=Number(m[1]);
      if(replacement&&n>=1&&n<=4)return true;
      if(n!==slot)return false;
      if(m[2]===undefined)return true;
      const v=Number(m[2]);
      return v===1?(dIdx==null||dIdx===1):v===dIdx;
    });
  }).join("\n");
}
function passiveSourceWithConditions(raw){
  const lines=String(raw||"").replace(/\r/g,"").split("\n"),out=[];let pending="";
  const conditionHeader=/(?:x|×)\s*\d+\s*(?:保有|共鳴)|(?:HP|SAN|速度|失ったHP|減少HP).{0,24}(?:以上|以下|未満|なら|の場合)|(?:所属|味方).{0,24}\d+名以上|(?:自分|対象).{0,24}(?:以上|以下|未満|なら|の場合)|(?:保有|共鳴)$/;
  const effectLine=/(?:ダメージ|威力|ダイス|得る|付与|回復|消費|変更|固定|指定|除去|吸収|分配|解除|増加|減少|与える|受ける|なら|時|ごとに|以上|以下|未満|超過|攻撃|防御|回避|マッチ|使用|戦闘|R開始|R終了|クイック|パワー|クリティカル|対象)/;
  for(const line of lines){const t=line.trim();if(!t)continue;const effect=effectLine.test(t);if(conditionHeader.test(t)&&!effect){pending=t;continue;}if(!effect){pending="";out.push(t);continue;}out.push(pending?pending+" "+t:t);}
  return out.join("\n");
}
function rawTexts(p,skill){
  const out=[];
  const add=(text,other=false)=>{if(text)out.push({text:String(text),other});};
  add([p.passive_cond,p.passive_effect].filter(Boolean).join("\n"));
  add(p.passive_effect);
  add([p.passive_cond,p.passive_effect].filter(Boolean).join("。"));
  add(p.passive_always);
  add(p.passives);
  add(passiveSourceWithConditions(p.passives));
  for(const b of [...(p.unique_buffs||[]),...(p.unique||[])]){
    add(String(b.desc||""));
    const u=uniqueTextLocal(b);
    add(u);
    const u2=u.replace(/(\d)(\d：)/g,"$1。$2").replace(/(\d)(\dR)/g,"$1。$2");
    add(u2);
    add(u2.replace(/(\d)(\d以上)/g,"$1。$2"));
    add(u2.replace(/([^\n])(?:作品名|パッシブ\d*)[：:]/g,"$1。"));
    add(slotTextLocal(u,skill));
    add(slotTextLocal(u2,skill));
  }
  add(skill.effect);
  for(const d of (skill.dice||[]))add(d.effect);
  for(const s of (p.skills||[])){
    if(s===skill)continue;
    add(s.effect,true);
    for(const d of (s.dice||[]))add(d.effect,true);
  }
  const expanded=[];
  for(const x of out){
    expanded.push({text:norm(x.text),other:x.other});
    expanded.push({text:joined(x.text),other:x.other});
    expanded.push({text:flat(x.text),other:x.other});
  }
  return expanded;
}

// --- 境界フラグの独立導出 -----------------------------------------------
function windows(field,src){
  const list=[];
  let from=0;
  while(true){
    const at=field.indexOf(src,from);
    if(at<0)break;
    const clauseStart=field.lastIndexOf("。",at-1)+1;
    const lineStart=field.lastIndexOf("\n",at-1)+1;
    const previousLineEnd=lineStart-1;
    const previousLineStart=previousLineEnd>clauseStart?field.lastIndexOf("\n",previousLineEnd-1)+1:clauseStart;
    const previousLine=field.slice(previousLineStart,previousLineEnd);
    const completedPowerLine=/(?:スキル|マッチ|ダイス)?威力(?:増加|上昇)?[+-]\d+(?:[（(]最大\d+[）)])?$/.test(previousLine);
    const localStart=completedPowerLine?lineStart:Math.max(clauseStart,at-80);
    const before=field.slice(localStart,at);
    const lineEnd=field.indexOf("\n",at+src.length),clauseEnd=field.indexOf("。",at+src.length);
    const afterEnd=[lineEnd,clauseEnd].filter(i=>i>=0).reduce((v,i)=>Math.min(v,i),Math.min(field.length,at+src.length+35));
    const after=field.slice(at+src.length,afterEnd);
    list.push({at,clauseStart,before,after,clause:field.slice(clauseStart,at)});
    from=at+1;
  }
  return list;
}
function boundaryFromWindow(w,persona,other,src){
  const bd=deriveRawBoundary({before:w.before,after:w.after,source:src})||deriveBoundary({before:w.before,after:w.after,clauseText:w.clause+w.before,context:w.clause+w.before+w.after,source:src});
  const afterResolution=bd.after&&!(/次のR|次R/.test(flat(w.clause+w.before))&&other);
  const grantExcluded=/^[、。]?(?:追加で[^。]{0,12})?を付与/.test(w.after)&&(/(?:自分を除く|自分以外|自分を含まない|追加で)/.test(w.before)||(/対象/.test(w.before)&&/(?:ランダム|[0-9０-９]+名|追加で)/.test(w.before)));
  const rec=deriveRecipient(w.before,w.after,persona);
  return {afterResolution,excludedRecipient:!rec.applies||grantExcluded,recipientUnresolved:!!rec.unresolved};
}
let CURRENT_SRC="";
function derive(x,persona,skill){
  const src=flat(x.source),xc=flat(x.context);
  CURRENT_SRC=String(x.source||"");
  for(const {text:field,other} of rawTexts(persona,skill)){
    for(const w of windows(field,src)){
      if(flat(w.before+w.after)===xc)return boundaryFromWindow(w,persona,other,src);
    }
  }
  for(const {text:field,other} of rawTexts(persona,skill)){
    for(const w of windows(field,src)){
      if((w.before+w.after).trim()===xc)return boundaryFromWindow(w,persona,other,src);
    }
  }
  // 補完系・空文脈・OCR変体: context のみから導出する。
  const at=xc.indexOf(src);
  const before=at>=0?xc.slice(0,at):xc;
  const after=at>=0?xc.slice(at+src.length,at+src.length+20):"";
  const rec=deriveRecipient(before,after,persona);
  const bd=deriveBoundary({before,after,clauseText:xc,context:xc,source:src});
  return {afterResolution:bd.after,excludedRecipient:!rec.applies,recipientUnresolved:!!rec.unresolved};
}

const ruleHash=createHash("sha256").update(Buffer.concat([readFileSync("tools/clean-room-rules-v3.mjs"),readFileSync("tools/raw-adjudications.mjs")])).digest("hex").slice(0,12);
if(ruleHash!==PINNED_RULES_HASH)throw new Error("FROZEN RULE TAMPERED: "+ruleHash+" != "+PINNED_RULES_HASH);
// 分割はルール確定前に固定した frozen-config.mjs の定義に従う。
const holdout=x=>createHash("sha256").update(String(x.p)+"|"+String(x.s)+"|"+String(x.src)).digest().readUInt8(0)%5===0;
let checked=0,matched=0;const bad={afterResolution:[],excludedRecipient:[],recipientUnresolved:[],unmatched:[]};
const split={dev:{checked:0,mismatch:0},holdout:{checked:0,mismatch:0}};
for(const r of A.records){
  for(const field of ["passCandidates","effectCandidates"])for(const x of (r[field]||[])){
    if(!x.conditional)continue;
    checked++;
    const d=derive(x,r.persona,r.skill);
    if(!d){bad.unmatched.push({p:r.persona.name,s:r.skill.name,src:x.source,ctx:x.context});continue;}
    matched++;
    const bucket=holdout({p:r.persona.name,s:r.skill.name,src:x.source})?split.holdout:split.dev;
    bucket.checked++;
    for(const k of ["afterResolution","excludedRecipient","recipientUnresolved"]){
      if(d[k]!==!!x[k]){bad[k].push({p:r.persona.name,s:r.skill.name,src:x.source,stored:!!x[k],derived:d[k],ctx:String(x.context).slice(0,120)});bucket.mismatch++;}
    }
  }
}
const out={checked,matched,ruleHash,ruleHits:RULE_HITS,split,afterMismatch:bad.afterResolution.length,excludedMismatch:bad.excludedRecipient.length,unresolvedMismatch:bad.recipientUnresolved.length,unmatched:bad.unmatched.length,samples:bad};
writeFileSync("tmp/gate-boundary-derivation.json",JSON.stringify(out,null,1),"utf8");
const summary={checked,matched,ruleHash,split,afterMismatch:bad.afterResolution.length,excludedMismatch:bad.excludedRecipient.length,unresolvedMismatch:bad.recipientUnresolved.length,unmatched:bad.unmatched.length,ruleHits:RULE_HITS};
if(summary.afterMismatch||summary.excludedMismatch||summary.unresolvedMismatch||summary.unmatched)summary.samples=bad;
console.log(JSON.stringify(summary));
