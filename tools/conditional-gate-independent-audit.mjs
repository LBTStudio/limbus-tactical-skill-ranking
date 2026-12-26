// Independent gate audit: derives enable/disable from raw JSON condition clauses
// (doc 37/38/69/188-193) and compares against the tool's applied candidates.
// Tool candidates are used only as the subject of the differential.
import { writeFileSync } from "node:fs";
import { loadApp, FILTER_IDS } from "./app-sandbox.mjs";

const sandbox = loadApp({ checkedIds: FILTER_IDS });
const { dataText } = sandbox;
const data=JSON.parse(dataText("persona-data"));
const app=JSON.parse(dataText("appendix-data"));
const PERSONAS=[...(data.normal_personas||[]),...(data.tokui_personas||[]),...(data.egos||[]),...app];

function rawTexts(p){
  const out=[String(p.passive_effect||""),String(p.passive_always||""),String(p.passives||"")];
  for(const b of [...(p.unique_buffs||[]),...(p.unique||[])])out.push(String(b.desc||""));
  for(const s of (p.skills||[])){
    out.push(String(s.effect||""));
    for(const d of (s.dice||[]))out.push(String(d.effect||""));
  }
  return out.map(x=>x.replace(/\s/g,"")).join("。");
}

// Derive expected enabled flag from the raw clause (verbatim context from raw JSON).
// doc 37/38/84/188-193.
const AFTER=/マッチ敗北時|攻撃後|的中時|R終了時|ターン終了時|相殺時|被攻撃時|守備成功時|回避成功時/; // doc 36: 勝利時は加算可、敗北時は事後
const UNRESOLVED=/(?:ランダムな|最も[^。]{0,16}|前方の|後方の|両隣の|[^。]{0,8}名に|味方の数だけ)[^。]{0,20}(?:味方|キャラクター|人格)/;
// 原典の見出し（スキルN／パッシブN／発動条件／効果／名称／ステータス欄）を
// 分割キーにして、連結された生JSONの本文を句単位へ戻す（doc 153-160 / 69）。
const HEADING=/スキル[0-9０-９]|パッシブ[0-9０-９]|発動条件|常時発動|効果|名称|HP[0-9０-９]+SAN[0-9０-９]+|\[[^\]]{1,30}\]/g;
function rawFields(p){
 const out=[];
 const add=(label,t)=>{const s=String(t||"").replace(/\s/g,"");if(s)out.push({label,text:s});};
 add("passive_effect",p.passive_effect);add("passive_always",p.passive_always);add("passives",p.passives);
 for(const b of [...(p.unique_buffs||[]),...(p.unique||[])])add("buff:"+b.name,b.desc);
 for(const s of (p.skills||[])){add("skill:"+s.name,s.effect);for(const d of (s.dice||[]))add("dice:"+s.name,d.effect);}
 return out;
}
function rawClause(p,x){
  const src=String(x.source||"").replace(/\s/g,"");
  const ctx=String(x.context||"").replace(/\s/g,"");
  const flatField=t=>String(t).replace(/\s/g,"");
  let best="",score=-1;
  for(const f of rawFields(p)){
   const ff=flatField(f.text);
   if(!ff.includes(src))continue;
   let common=0;for(let i=0;i<Math.min(40,ctx.length,ff.length);i++){if(ctx[i]===ff[i])common++;else break;}
   if(common>score){score=common;best=f.text;}
  }
  if(!best)return ctx;
  // doc 69: 句節は見出し・改行・タイミング記号でも切れる。
  const headingCuts=[0,...[...best.matchAll(HEADING)].map(m=>m.index),best.length].sort((a,b)=>a-b);
  for(let i=0;i<headingCuts.length-1;i++){
   const chunk=best.slice(headingCuts[i],headingCuts[i+1]);
   const pieces=chunk.split(/\n|(?=(?:使用時|使用前|使用後|攻撃前|攻撃後|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|的中時|敵討伐時|R開始時|R終了時|戦闘開始時|相殺時|次のR)\s*[:：、])|[。]/g);
   for(const piece of pieces){const fp=flatField(piece);if(fp.includes(src))return fp;}
  }
  return flatField(best);
}
function crossMetricBranchExcluded(persona,skill,x){
  const origin=String(x?.origin||""),source=String(x?.source||"").replace(/\s/g,"");
  const label=String(x?.label||"");
  const metricKind=metric=>{
    if(/クリティカル/.test(metric))return "crit";
    if(/ダメージ量/.test(metric))return "damage";
    if(/マッチ威力/.test(metric))return "matchPower";
    if(/スキル威力|(?:斬撃|貫通|打撃|銃撃)?威力/.test(metric))return "skillPower";
    if(/マッチd値|マッチd数/.test(metric))return "matchDice";
    if(/スキルd値|スキルd数|d値|d数/.test(metric))return "skillDice";
    return "";
  };
  const kindFromLabel=metricKind(source||label);
  if(!kindFromLabel||!source)return false;
  const own=text=>{
    let value=String(text||"");
    const boundary=value.search(/[「『][^」』]{1,120}?の[\s\u3000]*人[\s\u3000]*格[」』]|HP\d+SAN\d+/);
    if(boundary>=0)value=value.slice(0,boundary);
    return value.replace(/\s/g,"");
  };
  let sources=[];
  if(origin==="別冊パッシブ")sources=[persona?.passives||""];
  else if(origin==="パッシブ")sources=[persona?.passive_effect||""];
  else if(origin==="常時パッシブ")sources=[persona?.passive_always||""];
  else if(origin.startsWith("固有バフ:")){
    const name=origin.slice("固有バフ:".length);
    sources=[...(persona?.unique_buffs||[]),...(persona?.unique||[])].filter(b=>String(b.name||"")===name).map(b=>b.desc||"");
  }else sources=[skill?.effect||"",...(skill?.dice||[]).map(d=>d.effect||"")];
  const metricRe=/(クリティカルダメージ(?:量)?|ダメージ量|マッチ威力|スキル威力|マッチd値|マッチd数|スキルd値|スキルd数|威力|d値|d数)\s*(?:\+|＋|増加)\s*\d+(?:\s*[（(]\s*最大\s*\d+\s*[）)])?/g;
  for(const raw of sources){
    const text=own(raw);
    for(const marker of text.matchAll(/代わりに/g)){
      const at=marker.index,after=text.slice(at+marker[0].length);
      metricRe.lastIndex=0;const alt=metricRe.exec(after);metricRe.lastIndex=0;
      if(!alt)continue;
      const prior=text.slice(Math.max(0,at-160),at);
      const previous=[...prior.matchAll(new RegExp(metricRe.source,"g"))].pop();
      if(!previous)continue;
      const previousKind=metricKind(previous[0]),altKind=metricKind(alt[0]);
      if(!previousKind||!altKind)continue;
      if(!/(?:なら|ならば|の場合|未満|以上|以下|超|高ければ|低ければ|状態|であれば|あれば)/.test(prior.slice(-90)))continue;
      const sides=previousKind===altKind
        ?(kindFromLabel===previousKind?[previous[0]]:[])
        :[previous[0],alt[0]].filter(m=>metricKind(m)===kindFromLabel);
      for(const side of sides){
        const sig=side.replace(/\s/g,"");
        const noCap=sig.replace(/[（(]最大\d+[）)]/g,"");
        if(source===sig||source===noCap||source.startsWith(noCap)||noCap.startsWith(source))return true;
      }
    }
    // Same-metric replacement written as "N以上なら威力+Xへ変更".
    const changeRe=new RegExp(metricRe.source+"(?=へ変更|に変更)","g");
    for(const change of text.matchAll(changeRe)){
      const altMetric=change[0],at=change.index,kind=metricKind(altMetric);
      const prior=text.slice(Math.max(0,at-160),at);
      const previous=[...prior.matchAll(new RegExp(metricRe.source,"g"))].pop();
      if(!previous||!kind||metricKind(previous[0])!==kind)continue;
      if(!/(?:なら|ならば|の場合|未満|以上|以下|超|高ければ|低ければ|状態|であれば|あれば)/.test(prior.slice(-90)))continue;
      const sig=previous[0].replace(/\\s/g,"");
      const noCap=sig.replace(/[（(]最大\\d+[）)]/g,"");
      if(kind===kindFromLabel&&(source===sig||source===noCap||source.startsWith(noCap)||noCap.startsWith(source)))return true;
    }
  }
  return false;
}
function expectedGate(raw,x,persona,skill){
  if((x.conditionCategories||[]).includes("deferred")){globalThis.__gr='deferred';return !x.afterResolution&&!x.excludedRecipient&&!x.recipientUnresolved;}
  if(x.afterResolution||x.excludedRecipient||x.recipientUnresolved){globalThis.__gr='toolgate';return false;}
  if(crossMetricBranchExcluded(persona,skill,x)){globalThis.__gr='cross-metric-alternative';return false;}
  const src=String(x.source||"").replace(/\s/g,"");
  const ctx=String(x.context||"").replace(/\s/g,"");
  const base=rawClause(persona||{},x);
  const parts=base.split(/(?=(?:使用時|使用前|使用後|攻撃前|攻撃後|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|的中時|敵討伐時|R開始時|R終了時|戦闘開始時)[:：])|[。]/).filter(Boolean);
  const clause=parts.find(t=>t.includes(src))||base;
  const at=clause.indexOf(src),before=at<0?clause:clause.slice(0,at),after=at<0?"":clause.slice(at+src.length);
  // doc 184: 条件成立時に使用するスキルは攻撃後イベントでも条件付き候補として有効
  if(/条件成立時に使用するスキル|(?:に|へ)変更/.test(String(x.label||"")+src)){globalThis.__gr='conditional-skill';return !x.excludedRecipient&&!x.recipientUnresolved;}
  // doc 285「代わりに」は排他分岐。原典のスキル効果を句（。区切り）に分け、
  // src を含む句が「N以上/未満/以下/超なら」の前件で、後続の句が威力・d値への
  // 変更なら EV から外す（内訳には残す）。
  const isPowerChange=c=>/代わりに[^。]{0,24}(?:威力|d値|d数)/.test(c)||/(?:マッチ威力|スキル威力|威力|d値|d数)[^。]{0,6}(?:へ変更|に変更)/.test(c);
  const BRANCH=/\d+(?:以上かつ\d+未満|以上|未満|以下|超)なら/;
  if(at>=0&&skill){
   const clauses=String(skill.effect||"").replace(/\s/g,"").split("。").filter(Boolean);
   // 原典は改行で句が切れており、タイミング見出し（使用時：等）も句の境界。
   // src が分岐条件より後ろにある句だけが前件側。OCR で同じ句に別効果が
   // 併記されている場合（対象の振動が6ごとに…15未満なら）は対象外。
   const idx=clauses.findIndex(c=>{const ci=c.search(BRANCH),si=c.indexOf(src);return si>=0&&ci>=0&&si>ci;});
   if(idx>=0&&BRANCH.test(clauses[idx])&&clauses.slice(idx+1).some(isPowerChange)&&clauses.slice(idx+1).some(c=>BRANCH.test(c)||isPowerChange(c))){
    globalThis.__gr='alt-branch';return false;
   }
  }
  if(at>=0&&AFTER.test(before)){globalThis.__gr='after';return false;}
  if(at>=0&&/(?:対象|相手|敵)の(?:マッチ威力|威力|スキル威力)/.test(before)){globalThis.__gr='target';return false;}
  globalThis.__gr='ok';return true;
}

const { ctx, run } = sandbox;
run("records,conditionModifierEnabled,candidateValue");
const people=new Map();for(const p of PERSONAS)if(p.name&&!people.has(p.name))people.set(p.name,p);

let checked=0,mismatch=0;const bad=[];
for(const r of ctx.api.records){
  const raw=rawTexts(people.get(r.persona.name)||{});
  for(const field of ["passCandidates","effectCandidates"])for(const x of (r[field]||[])){
    if(!x.conditional)continue;
    checked++;
    globalThis.__gr='';const want=expectedGate(raw,x,r.persona,r.skill);const reason=globalThis.__gr;
    const got=!!ctx.api.conditionModifierEnabled(x);
    // candidates with non-finite non-positive value are never applied (ref 190/193)
    const valueOk=ctx.api.candidateValue(x)>0;
    if(valueOk&&want!==got){mismatch++;if(bad.length<500)bad.push({p:r.persona.name,s:r.skill.name,src:x.source,ctx:String(x.context||"").replace(/\s/g,"").slice(0,90),want,got,after:!!x.afterResolution,excl:!!x.excludedRecipient,unres:!!x.recipientUnresolved,cats:x.conditionCategories,val:x.value,reason});}
  }
}
const result={checked,mismatch,samples:bad};
writeFileSync("tmp/conditional-gate-independent.json",JSON.stringify(result,null,1),"utf8");
console.log(JSON.stringify({checked,mismatch,samples:bad.slice(0,8)}));
