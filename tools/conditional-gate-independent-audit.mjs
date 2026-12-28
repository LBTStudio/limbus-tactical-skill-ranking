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

const normalizeRaw=s=>String(s||"")
 .replace(/クリ\s*\n\s*ティカル/g,"クリティカル")
 .replace(/マッ\s*\n\s*チ/g,"マッチ")
 .replace(/威\s*\n\s*力/g,"威力")
 .replace(/ダメージ\s*\n\s*量/g,"ダメージ量").replace(/マッチ\s*\n\s*威力/g,"マッチ威力").replace(/威力増\s*\n\s*加/g,"威力増加")
 .replace(/([^\d\s])\n(?=[+＋]\s*\d)/g,"$1")
 .replace(/\s/g,"");
function rawTexts(p){
  const out=[String(p.passive_cond||""),passiveSourceWithConditions(String(p.passive_effect||"").split(/[。\n]/).filter(Boolean).map(c=>[p.passive_cond,c].filter(Boolean).join(" ")).join("\n")),String(p.passive_effect||""),String(p.passive_always||""),String(p.passives||"")];
  for(const b of [...(p.unique_buffs||[]),...(p.unique||[])])out.push(String(b.desc||""));
  for(const s of (p.skills||[])){
    out.push(String(s.effect||""));
    for(const d of (s.dice||[]))out.push(String(d.effect||""));
  }
  return out.map(normalizeRaw).join("。");
}

// Derive expected enabled flag from the raw clause (verbatim context from raw JSON).
// doc 37/38/84/188-193.
const AFTER=/マッチ敗北時|攻撃後|的中時|R終了時|ターン終了時|相殺時|被攻撃時|守備成功時|回避成功時/; // doc 36: 勝利時は加算可、敗北時は事後
const UNRESOLVED=/(?:ランダムな|最も[^。]{0,16}|前方の|後方の|両隣の|[^。]{0,8}名に|味方の数だけ)[^。]{0,20}(?:味方|キャラクター|人格)/;
// 原典の見出し（スキルN／パッシブN／発動条件／効果／名称／ステータス欄）を
// 分割キーにして、連結された生JSONの本文を句単位へ戻す（doc 153-160 / 69）。
const HEADING=/スキル[0-9０-９]|パッシブ[0-9０-９]|発動条件|常時発動|効果|名称|HP[0-9０-９]+SAN[0-9０-９]+|\[[^\]]{1,30}\]/g;
function passiveSourceWithConditions(raw){
 const normalized=String(raw||"").replace(/\r/g,"").replace(/クリ\s*\n\s*ティカル/g,"クリティカル").replace(/マッ\s*\n\s*チ/g,"マッチ").replace(/威\s*\n\s*力/g,"威力").replace(/ダメージ\s*\n\s*量/g,"ダメージ量").replace(/マッチ\s*\n\s*威力/g,"マッチ威力").replace(/威力増\s*\n\s*加/g,"威力増加").replace(/([^\d\s])\n(?=[+＋]\s*\d)/g,"$1");
 const lines=normalized.split("\n"),out=[];let pending="";
 const conditionHeader=/(?:x|×)\s*\d+\s*(?:保有|共鳴)|(?:HP|SAN|速度|失ったHP|減少HP).{0,24}(?:以上|以下|未満|なら|の場合)|(?:所属|味方).{0,24}\d+名以上|(?:自分|対象).{0,24}(?:以上|以下|未満|なら|の場合)|(?:保有|共鳴)$/;
 const effectLine=/(?:ダメージ|威力|ダイス|得る|付与|回復|消費|変更|固定|指定|除去|吸収|分配|解除|増加|減少|与える|受ける|なら|時|ごとに|以上|以下|未満|超過|攻撃|防御|回避|マッチ|使用|戦闘|R開始|R終了|クイック|パワー|クリティカル|対象)/;
 for(const line of lines){const t=line.trim();if(!t)continue;if(/(?:数値|\d+)(?:ごとに|だけ).{0,30}以下の効果をすべて得る/.test(t)){pending=t;continue;}const effect=effectLine.test(t);if(conditionHeader.test(t)&&!effect){pending=t;continue;}if(!effect){pending="";out.push(t);continue;}out.push(pending?pending+" "+t:t);}
 return out.join("\n");
}
function rawFields(p){
 const out=[];
 const add=(label,t)=>{const raw=String(t||"").replace(/\r/g,"");const s=normalizeRaw(raw);if(s)out.push({label,text:s,raw});};
 add("passive_cond",p.passive_cond);add("passive_effect",p.passive_effect);add("passive_effect-with-condition",passiveSourceWithConditions(String(p.passive_effect||"").split(/[。\n]/).filter(Boolean).map(c=>[p.passive_cond,c].filter(Boolean).join(" ")).join("\n")));add("passive_always",p.passive_always);add("passives",p.passives);add("passives-with-conditions",passiveSourceWithConditions(p.passives));
 for(const b of [...(p.unique_buffs||[]),...(p.unique||[])]){add("buff:"+b.name,[b.name,b.desc].filter(Boolean).join(" "));add("buff-combined:"+b.name,[b.name,b.desc,b.effect].filter(Boolean).join(" "));add("buff-expanded:"+b.name,[b.name,String(b.desc||"").replace(/数値/g,String(b.name||"数値"))].join(" "));add("buff-effect:"+b.name,b.effect);}
 for(const s of (p.skills||[])){add("skill:"+s.name,s.effect);for(const d of (s.dice||[]))add("dice:"+s.name,d.effect);add("skill-combined:"+s.name,[s.name,s.effect,...(s.dice||[]).map(d=>d.effect)].filter(Boolean).join(" "));}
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
   if(common>score){score=common;best=f.raw||f.text;}
  }
  if(!best)return ctx;
  // doc 69: 句節は見出し・改行・タイミング記号でも切れる。
  const headingCuts=[0,...[...best.matchAll(HEADING)].map(m=>m.index),best.length].sort((a,b)=>a-b);
  for(let i=0;i<headingCuts.length-1;i++){
   const chunk=best.slice(headingCuts[i],headingCuts[i+1]);
   const pieces=chunk.split(/\n|(?=(?:使用時|使用前|使用後|攻撃前|攻撃後|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|的中時|敵討伐時|R開始時|R終了時|戦闘開始時|相殺時|次のR)\s*[:：、])|[。]/g);
   for(const piece of pieces){const fp=flatField(piece);if(fp.includes(src))return piece;}
  }
  return best;
}
function expectedGate(raw,x,persona,skill){
  if((x.conditionCategories||[]).includes("deferred")){globalThis.__gr='deferred';return !x.afterResolution&&!x.excludedRecipient&&!x.recipientUnresolved;}
  if(x.afterResolution||x.excludedRecipient||x.recipientUnresolved){globalThis.__gr='toolgate';return false;}
  const src=String(x.source||"").replace(/\s/g,"");
  const ctx=String(x.context||"").replace(/\s/g,"");
  const base=rawClause(persona||{},x);
  const parts=base.split(/(?=(?:使用時|使用前|使用後|攻撃前|攻撃後|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|的中時|敵討伐時|R開始時|R終了時|戦闘開始時)[:：、])|\n|[。]/).filter(Boolean);
  const clause=parts.find(t=>t.replace(/\s/g,"").includes(src))||base;
  const flatClause=clause.replace(/\s/g,"");
  const at=flatClause.indexOf(src),before=at<0?flatClause:flatClause.slice(0,at),after=at<0?"":flatClause.slice(at+src.length);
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
  if(at>=0){
    const currentAttackEvent=/(?:マッチ勝利時|的中時|過半数的中時|未半数的中時|クリティカル成功時)/;
    const directDamage=/(?:固定(?:HP)?ダメ[ー―]?ジ|追加HPダメージ|ダメージ量|クリティカルダメージ)/;
    const futureOrReceived=/(?:次のR|次R|得る|獲得|回復|受ける|被ダメージ|SAN)/;
    // src/context は原文から切り出した候補句そのもの。rawClause の広いフォールバックに
    // 前後の別イベント（SAN回復・次R獲得など）が混ざっても、直接ダメージを誤って除外しない。
    const directContext=ctx||src;
    const damageBuffGranted=/(?:ダメージ量\s*(?:\+|＋)\s*\d+|ダメージ量増加\s*\d+|クリティカルダメージ(?:量)?\s*(?:\+|＋|増加)\s*\d+)[^。]{0,18}を付与/.test(directContext);
    const sameAttackDamage=currentAttackEvent.test(directContext)&&directDamage.test(directContext)&&!futureOrReceived.test(directContext)&&!damageBuffGranted;
    const marks=[...before.matchAll(/(?:マッチ敗北時|攻撃後|的中時|R終了時|ターン終了時|相殺時|被攻撃時|守備成功時|回避成功時|使用前|使用時|攻撃前|攻撃時|マッチ開始時|マッチ進行時|R開始時|戦闘開始時)/g)];
    if(marks.length&&AFTER.test(marks[marks.length-1][0])&&!sameAttackDamage){globalThis.__gr='after';return false;}
  }
  if(at>=0&&/(?:対象|相手|敵)の(?:マッチ威力|威力|スキル威力)/.test(before)){globalThis.__gr='target';return false;}
  globalThis.__gr='ok';return true;
}

const { ctx, run } = sandbox;
run("records,conditionModifierEnabled,candidateValue,flatDamage");
const people=new Map();for(const p of PERSONAS)if(p.name){const list=people.get(p.name)||[];list.push(p);people.set(p.name,list);}
function rawPersonaForRecord(r){
 const candidates=people.get(r.persona.name)||[],rolls=(r.dieRows||[]).map(d=>String(d.roll||""));
 const norm=v=>String(v||"").replace(/\s/g,"");
 let best=null,bestScore=-1;
 for(const p of candidates){
  let score=0;
  if(norm(p.passives)===norm(r.persona.passives))score+=1000;
  if(norm(p.passive_effect)===norm(r.persona.passive_effect))score+=500;
  if(norm(p.passive_always)===norm(r.persona.passive_always))score+=500;
  const pu=JSON.stringify([...(p.unique_buffs||[]),...(p.unique||[])].map(x=>[x.name,norm(x.desc)]));
  const ru=JSON.stringify([...(r.persona.unique_buffs||[]),...(r.persona.unique||[])].map(x=>[x.name,norm(x.desc)]));
  if(pu===ru)score+=300;
  for(const rs of (r.persona.skills||[])){
   const match=(p.skills||[]).find(sk=>sk.name===rs.name&&JSON.stringify((sk.dice||[]).map(d=>String(d.roll||"")) )===JSON.stringify((rs.dice||[]).map(d=>String(d.roll||""))));
   if(match)score+=5;
  }
  const exact=(p.skills||[]).some(sk=>sk.name===r.skill.name&&JSON.stringify((sk.dice||[]).map(d=>String(d.roll||"")) )===JSON.stringify(rolls));
  if(exact)score+=50;
  if(score>bestScore){best=p;bestScore=score;}
 }
 return best||candidates[0]||{};
}

let checked=0,mismatch=0,damageCandidateChecked=0,damageMissingRaw=0,damageStructureBad=0;const bad=[];
for(const r of ctx.api.records){
  const persona=rawPersonaForRecord(r);
  const raw=rawTexts(persona);
  for(const field of ["passCandidates","effectCandidates","conditionalDamageCandidates"])for(const x of (field==="conditionalDamageCandidates"?(ctx.api.flatDamage(r).conditionalDamageCandidates||[]):(r[field]||[]))){
    if(field!=="conditionalDamageCandidates"&&!x.conditional)continue;
    checked++;
    const isDamage=field==="conditionalDamageCandidates";
    if(isDamage){
      damageCandidateChecked++;
      const src=String(x.source||"").replace(/\s/g,"");
      const found=rawFields(persona).some(f=>String(f.text||"").includes(src));
      if(!src||!found){damageMissingRaw++;if(bad.length<500)bad.push({p:r.persona.name,s:r.skill.name,field,src,issue:"source-not-in-raw"});}
      const diceN=(r.dieRows||[]).length;
      if(!Array.isArray(x.targets)||x.targets.some(i=>!Number.isInteger(i)||i<0||i>=diceN)||!Number.isFinite(x.value)||!Number.isFinite(x.critValue)||(!x.value&&!x.critValue)){
        damageStructureBad++;if(bad.length<500)bad.push({p:r.persona.name,s:r.skill.name,field,src,issue:"invalid-target-or-value",targets:x.targets,value:x.value,critValue:x.critValue,diceN});
      }
    }
    globalThis.__gr='';const want=expectedGate(raw,x,r.persona,r.skill);const reason=globalThis.__gr;
    const got=!!ctx.api.conditionModifierEnabled(x);
    // damage candidates may have only critValue; the other candidate families use candidateValue().
    const valueOk=isDamage?(Number(x.value||0)!==0||Number(x.critValue||0)!==0):ctx.api.candidateValue(x)>0;
    if(valueOk&&want!==got){mismatch++;if(bad.length<500)bad.push({p:r.persona.name,s:r.skill.name,field,src:x.source,ctx:String(x.context||"").replace(/\s/g,"").slice(0,90),want,got,after:!!x.afterResolution,excl:!!x.excludedRecipient,unres:!!x.recipientUnresolved,cats:x.conditionCategories,val:x.value,critValue:x.critValue,reason,origin:x.origin,raw:rawClause(persona,x).replace(/\s/g,"").slice(0,220)});}
  }
}
const result={checked,mismatch,damageCandidateChecked,damageMissingRaw,damageStructureBad,samples:bad};
writeFileSync("tmp/conditional-gate-independent.json",JSON.stringify(result,null,1),"utf8");
console.log(JSON.stringify({checked,mismatch,damageCandidateChecked,damageMissingRaw,damageStructureBad,samples:bad.slice(0,20)}));
