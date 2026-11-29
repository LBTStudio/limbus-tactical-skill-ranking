// 独立境界監査: index.html からは「候補と保存フラグ」を読み取るだけ。
// 受け手・原文変体・境界フラグはこのファイル内で原文テキストから導出し、
// ツール側の modifierRecipient / uniqueEffectText / scopeSlotText /
// coexistingMatchPower / supplementMatchPower は一切-call しない。
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const html=readFileSync("index.html","utf8");
const script=html.match(/<script>\s*("use strict";[\s\S]*?)<\/script>/)[1];
const els=new Map();
const el=id=>{if(!els.has(id))els.set(id,{id,type:"text",value:"",checked:["includePassive","includeEffect","includeConditional","condDeferred","condStatus","condResource","condStats","condTeam","condTargetStatus","condTargetStats","condTargetType","condTargetAffiliation","condTrigger","condOther"].includes(id),textContent:"",innerHTML:"",hidden:false,nextElementSibling:{textContent:""},classList:{toggle(){},add(){},remove(){}},addEventListener(){},setAttribute(){},dataset:{}});return els.get(id);};
const document={getElementById:id=>(id==="persona-data"||id==="appendix-data")?{textContent:html.match(new RegExp('<script id="'+id+'" type="application\\/json">([\\s\\S]*?)<\\/script>'))[1]}:el(id),querySelector:s=>el(s.replace(/^#/,"")),querySelectorAll:()=>[],createElement:()=>({click(){}})};
const ctx={document};vm.createContext(ctx);
vm.runInContext(script+"\nglobalThis.api={records};",ctx);
const A=ctx.api;

const norm=s=>String(s||"").replace(/＋/g,"+").replace(/[－−]/g,"-").replace(/\r\n?/g,"\n").split("\n").map(l=>l.replace(/[ \t　]+/g,"")).join("\n");
const flat=s=>String(s||"").replace(/\s/g,"").replace(/＋/g,"+").replace(/[－−]/g,"-");
const joined=s=>norm(s).replace(/(?<=[\u4e00-\u9fff])\n(?=[\u4e00-\u9fff])/g,"").replace(/(?<=[\u3040-\u30ff])\n(?=(?:威力|ダメージ量))/g,"").replace(/マッ\nチ威力/g,"マッチ威力");
const AFTER=/(?:マッチ勝利時|マッチ敗北時|攻撃後|的中時|敵討伐時|R終了時|ターン終了時|相殺時|被攻撃時|被攻撃前|守備成功時|回避成功時)/;

// --- 独立な受け手判定 ---------------------------------------------------
// 根拠は用語リファレンスの裁定: 「味方の…」は自己包含、明示的自我除外・
// 他者付与・所属限定はeV対象外／未確定。ツールの判定関数は参照しない。
function deriveRecipient(before,after,persona){
  // 受益者は「タイミング語以降の最新句」で判断する。条件句の「対象が…なら」
  // や比較句の「味方の数」は威力の受け手ではない。
  const head=norm(before),tail=norm(after);
  const triggers=[...head.matchAll(/戦闘開始時|R開始時|R終了時|ターン終了時|次のRに|次Rに|使用時|使用前|攻撃前|攻撃後|攻撃時|的中時|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|一方攻撃時|敵討伐時|被攻撃時|相殺時|クリティカル/g)];
  const active=head.slice(triggers.length?triggers[triggers.length-1].index:0);
  const shared=active+" "+tail;
  const ALLY="味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人|[一二三四五六七八九]+名|[一二三四五六七八九]+人)?";
  const COUNT="の(?:数|人数|ごと)";
  // 威力句が「両隣/前方/後方の味方に…を付与」の内側にあるときは他者付与。
  if(/(?:両隣|前方|後方)の味方に[^。]{0,24}(?:付与|与える)/.test(shared))return {applies:false,unresolved:false};
  // 「（修飾）味方に…を付与」は受益者が特定できないので未確定としてEV対象外。
  const specificGrant=new RegExp("(?:ランダムな|同じ速度の|最も[^、。]{0,20}?|優先して|優先的に)?"+ALLY+"に[^。]{0,40}(?:付与|与える)").test(shared);
  if(specificGrant&&!/味方(?:全体|全員)|全ての味方|すべての味方|自分(?:と|及び|、)[^、。]{0,24}味方/.test(shared))return {applies:true,unresolved:true};
  if(/(?:自分|自身|本人)(?:以外|を除く|を除き|を除いて|を除いた|を除外(?:して|した)?|を含まない|を含まず|を含めない)[^、。\n]{0,24}味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人|[一二三四五六七八九]+名|[一二三四五六七八九]+人)?(?:に|へ|の(?!数|人数|ごと))/.test(active)||/他の味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人)?(?:に|へ)/.test(active)||/自分が付与した[^、。\n]{0,40}味方/.test(shared))return {applies:false,unresolved:false};
  const team=active.match(/(?:^|[、。\n])(ウサギチーム|トナカイチーム|サイチーム|第四群司令官)[：:]$/);
  if(team)return {applies:!!persona?.team&&persona.team===team[1],unresolved:false};
  if(/(?:味方全体|味方全員|全ての味方|すべての味方)[^、。\n]{0,16}(?:の|が)使用/.test(shared))return {applies:true,unresolved:false};
  if(/味方が(?:使用する|使う|使用している)スキルの$/.test(active))return {applies:true,unresolved:false};
  if(new RegExp("味方[^、。\n]{0,24}(?:の使用する|が使用する|が使う|の使用している|が使用している)スキル").test(shared))return {applies:true,unresolved:true};
  if(/(?:味方全体|味方全員|全ての味方|すべての味方)[^、。\n]{0,20}の指令の印スキル/.test(active))return {applies:true,unresolved:false};
  if(new RegExp("(?:ランダムな)?[^、。\n]{0,20}味方(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人)?の指令の印スキル").test(active))return {applies:true,unresolved:true};
  if(/(?:自分|自身|本人)(?:と|及び|、)[^、。\n]{0,24}(?:味方|キャラクター|フィクサー)/.test(active)||/(?:自分|自身|本人)を含む/.test(active))return {applies:true,unresolved:false};
  const own=String(persona?.affiliation||"").replace(/所属/g,"");
  const affRe=new RegExp("([A-ZＡ-Ｚ]社(?:第[一二三四五六七八九0-9０-９]+群)?|ラ・マンチャランド(?:第[一二三]区画)?|黒雲会|双鉤海賊団|[一-龥ぁ-んァ-ヶー]{1,20}?(?:協会|工房|社|組|支部|チーム|事務所|音楽隊|派))(?:所属)?の(?:血鬼の)?(?:味方|キャラクター|フィクサー)(全体|全員|複数名|一人|一名|二人|二名|三人|三名|四人|四名|五人|五名|[0-9０-９]+名|[0-9０-９]+人)?(?:に|へ|の)(?:優先して|優先的に|ランダムに)?$");
  const affContext=active.slice(-80).replace(/最もHPが少ない|HPが最も少ない|最もHPの少ない/g,"");
  const aff=affContext.match(affRe)||tail.match(new RegExp("^(?:を|が|は)?"+affRe.source));
  if(aff){
    const selection=active.slice(-80)+tail.slice(0,60);
    const selected=(!!aff[2]&&!/^(?:全体|全員)$/.test(aff[2]))||/ランダム|最も|優先して|優先的に|選出|選択|抽選|数だけ|ごとに|につき/.test(selection);
    if(selected)return {applies:true,unresolved:true};
    return {applies:!!own&&(own===aff[1]||own.startsWith(aff[1])),unresolved:false};
  }
  if(/(?:自分と)?同じ所属の(?:味方|キャラクター|フィクサー)(?:全体|全員|一人|一名|複数名|[0-9０-９]+名|[0-9０-９]+人)?(?:に|へ|の)/.test(active))return {applies:!!own,unresolved:false};
  const grant=new RegExp("((?:(?:両隣|前方|後方|ランダムな|優先して|優先的に|最も[^、。\n]{0,20}?)の?)?"+ALLY+"に)[^、。\n]{0,24}$").exec(active);
  if(grant&&/(?:付与|与える|獲得)/.test(tail)){
    if(new RegExp(ALLY+"(?:全体|全員)?|全ての味方|すべての味方").test(active))return {applies:true,unresolved:false};
    if(/(?:両隣|前方|後方)/.test(grant[1]))return {applies:false,unresolved:false};
    return {applies:true,unresolved:true};
  }
  const beforeRecipient=new RegExp("(?:(?:ランダムな|最も[^、。\n]{0,20}?|優先して|優先的に)?"+ALLY+"|対象|敵|相手|前方|後方|両隣|キャラクター)(?:に|へ|の)$").test(active);
  const afterRecipient=new RegExp("^(?:を|が|は)?(?:(?:ランダムな|最も[^、。\n]{0,20}?|優先して|優先的に)?"+ALLY+"|対象|敵|相手|前方|後方|両隣|キャラクター)(?:全体|全員|複数名|[0-9０-９]+名|[0-9０-９]+人|[一二三四五六七八九]+名|[一二三四五六七八九]+人)?(?:に|へ)(?:付与|与える|得る|受ける|付く|獲得)?").test(tail);
  if(beforeRecipient||afterRecipient){
    const c=active+" "+tail;
    if(/(?:対象|相手|敵|前方|後方|両隣)/.test(c))return {applies:false,unresolved:false};
    if(/味方(?:全体|全員)|全ての味方|すべての味方/.test(c))return {applies:true,unresolved:false};
    return {applies:true,unresolved:true};
  }
  return {applies:true,unresolved:false};
}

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
function rawTexts(p,skill){
  const out=[];
  const add=(text,other=false)=>{if(text)out.push({text:String(text),other});};
  add([p.passive_cond,p.passive_effect].filter(Boolean).join("\n"));
  add(p.passive_effect);
  add([p.passive_cond,p.passive_effect].filter(Boolean).join("。"));
  add(p.passive_always);
  add(p.passives);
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
function boundaryFromWindow(w,persona,other){
  const nextR=/次のR|次R/.test(flat(w.clause+w.before));
  const afterResolution=!(nextR&&other)&&(AFTER.test(flat(w.clause))||AFTER.test(flat(w.before)));
  const grantExcluded=/^[、。]?(?:追加で[^。]{0,12})?を付与/.test(w.after)&&(/(?:自分を除く|自分以外|自分を含まない|追加で)/.test(w.before)||(/対象/.test(w.before)&&/(?:ランダム|[0-9０-９]+名|追加で)/.test(w.before)));
  const rec=deriveRecipient(w.before,w.after,persona);
  return {afterResolution,excludedRecipient:!rec.applies||grantExcluded,recipientUnresolved:!!rec.unresolved};
}
function derive(x,persona,skill){
  const src=flat(x.source),xc=flat(x.context);
  for(const {text:field,other} of rawTexts(persona,skill)){
    for(const w of windows(field,src)){
      if(flat(w.before+w.after)===xc)return boundaryFromWindow(w,persona,other);
    }
  }
  for(const {text:field,other} of rawTexts(persona,skill)){
    for(const w of windows(field,src)){
      if((w.before+w.after).trim()===xc)return boundaryFromWindow(w,persona,other);
    }
  }
  // 補完系・空文脈・OCR変体: context のみから導出する。
  const at=xc.indexOf(src);
  const before=at>=0?xc.slice(0,at):xc;
  const after=at>=0?xc.slice(at+src.length,at+src.length+20):"";
  const rec=deriveRecipient(before,after,persona);
  const deferred=/次のR|次R/.test(xc)&&/に[^。]{0,6}得る|に[^。]{0,6}増加/.test(xc);
  const quotedAllyGrant=/味方[^。]{0,30}に「/.test(xc)&&xc.indexOf("「")<at;
  return {afterResolution:deferred?false:AFTER.test(flat(before)),excludedRecipient:!rec.applies||quotedAllyGrant,recipientUnresolved:!!rec.unresolved};
}

let checked=0,matched=0;const bad={afterResolution:[],excludedRecipient:[],recipientUnresolved:[],unmatched:[]};
for(const r of A.records){
  for(const field of ["passCandidates","effectCandidates"])for(const x of (r[field]||[])){
    if(!x.conditional)continue;
    checked++;
    const d=derive(x,r.persona,r.skill);
    if(!d){bad.unmatched.push({p:r.persona.name,s:r.skill.name,src:x.source,ctx:x.context});continue;}
    matched++;
    for(const k of ["afterResolution","excludedRecipient","recipientUnresolved"]){
      if(d[k]!==!!x[k])bad[k].push({p:r.persona.name,s:r.skill.name,src:x.source,stored:!!x[k],derived:d[k],ctx:String(x.context).slice(0,120)});
    }
  }
}
const out={checked,matched,afterMismatch:bad.afterResolution.length,excludedMismatch:bad.excludedRecipient.length,unresolvedMismatch:bad.recipientUnresolved.length,unmatched:bad.unmatched.length,samples:bad};
writeFileSync("tmp/gate-boundary-derivation.json",JSON.stringify(out,null,1),"utf8");
console.log(JSON.stringify({checked,matched,afterMismatch:bad.afterResolution.length,excludedMismatch:bad.excludedRecipient.length,unresolvedMismatch:bad.recipientUnresolved.length,unmatched:bad.unmatched.length}));
