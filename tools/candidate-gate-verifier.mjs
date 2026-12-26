// Independent candidate/gate resolver derived from reference lines 164-193 and 75-91.
// ref 170: numeric value wins.
// ref 171: unresolved -> +N or （最大M） M from the raw source.
// ref 172: negative stays negative.
// ref 173: explicit consumption cap -> max/X.
// ref 188-193: enabled iff conditional ON, source ON, target filter matches,
//             and not afterResolution / excludedRecipient / recipientUnresolved.
import { writeFileSync } from "node:fs";
import { loadApp, FILTER_IDS } from "./app-sandbox.mjs";

const sandbox = loadApp({ defaultChecked: true, defaultType: "checkbox", defs: { sort: { type: "select-one", value: "selected" } } });
const { ctx, run } = sandbox;
run("records,candidateValue,conditionModifierEnabled,deferredSkillBonus");

// ref 91: match-power resource exclusion keywords
const RESOURCE=/共鳴|呼吸|充電|電圧|弾丸|残弾|煙|血餐|血染|棺|探求した知識|懺悔|刺青|自我の欠片|血闘|高揚|時間貸与|酔い|点穴|狂信/;

function refValue(x){
  if(Number.isFinite(x.value))return x.value; // ref 170
  const src=String(x.source||"");
  const cap=src.match(/最大\s*(\d+)\s*[）)]/);
  if(x.unresolved){
    // ref 172: 負の記述は負のまま（正に転換しない）。上限があっても負が優先
    const neg=src.match(/[-−]\s*(\d+)/);
    if(neg)return -Number(neg[1]);
    // ref 35: 他者への付与（source 直後の を付与）は候補にしない
    if(String(x.context||"").includes(String(x.source||"")+"を付与"))return 0;
    // ref 89: 威力+N（最大M）は上限 M を候補値にする
    if(cap)return Number(cap[1]);
    const m=src.match(/[+＋]\s*(\d+)/);
    if(m)return Number(m[1]); // ref 171
  }
  // ref 173: 消費上限が明記されている場合は 上限÷消費数
  if(x.resourceSupply&&x.resourceName){
    const m=String(x.context||"").match(/(\d+)\s*ごとに/);
    const lim=String(x.context||"").match(/最大\s*(\d+)\s*まで消費/);
    if(m&&lim)return Number(lim[1])/Number(m[1]);
  }
  return 0;
}

// ref 285: 「N未満ならX。M以上なら代わりにY」「N以上ならX。M以上ならX'へ変更」は
// 排他分岐で、前件の威力補正は EV に入れない。変更先が威力・d値の場合だけが分岐。
const BRANCH_COND=/\d+(?:以上かつ\d+未満|以上|未満|以下|超)なら/;
const isPowerChange=c=>/代わりに[^。]{0,24}(?:威力|d値|d数)/.test(c)||/(?:マッチ威力|スキル威力|威力|d値|d数)[^。]{0,6}(?:へ変更|に変更)/.test(c);
function branchExcluded(skill,src){
  if(!skill||!src)return false;
  const clauses=String(skill.effect||"").replace(/\s/g,"").split("。").filter(Boolean);
  if(!clauses.some(isPowerChange))return false;
  const idx=clauses.findIndex(c=>{const ci=c.search(BRANCH_COND),si=c.indexOf(src);return si>=0&&ci>=0&&si>ci;});
  if(idx<0)return false;
  const rest=clauses.slice(idx+1);
  return rest.some(isPowerChange)&&rest.some(c=>BRANCH_COND.test(c)||isPowerChange(c));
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
function refGate(x,skill,persona){
  // ref 193: 事後効果・他者付与・受け手未確定は除外
  if(x.afterResolution||x.excludedRecipient||x.recipientUnresolved)return false;
  if(branchExcluded(skill,x.source)||crossMetricBranchExcluded(persona,skill,x))return false;
  const v=refValue(x);
  // ref 172: 負の記述は負のまま（正に転換しない）。加算は正の候補だけ（ref 190）
  // ref 170: 数値確定は負でもそのまま。ref 172: 未解決の負は加算しない
  return Number.isFinite(x.value)||v>0;
}

const badV=[],badG=[];let total=0;
for(const r of ctx.api.records){
  for(const f of ["passCandidates","effectCandidates"])for(const x of (r[f]||[])){
    total++;
    const tv=ctx.api.candidateValue(x),rv=refValue(x);
    if(tv!==rv&&badV.length<30)badV.push({p:r.persona.name,s:r.skill.name,src:x.source,label:x.label,tv,rv,unresolved:x.unresolved,ctx:String(x.context||"").slice(0,100)});
    const tg=ctx.api.conditionModifierEnabled(x),rg=refGate(x,r.skill,r.persona);
    if(tg!==rg&&badG.length<30)badG.push({p:r.persona.name,s:r.skill.name,src:x.source,label:x.label,tg,rg,after:x.afterResolution,excl:x.excludedRecipient,unres:x.recipientUnresolved,cats:x.conditionCategories,origin:x.origin,passivesLen:String(r.persona.passives||"").length,rawPassivesLen:String(r.persona.raw?.passives||"").length,branchHelper:crossMetricBranchExcluded(r.persona,r.skill,x),passiveSnippet:String(r.persona.passives||r.persona.raw?.passives||"").replace(/\\s/g,"").slice(0,260)});
  }
}
// ref 88: deferred candidates must carry one of the four attack attributes
let deferredTotal=0,deferredAttrBad=0;
for(const r of ctx.api.records){
  const d=ctx.api.deferredSkillBonus(r.persona,r.skill);
  for(const c of (d.candidates||[])){deferredTotal++;if(!/斬撃|貫通|打撃|銃撃|威力/.test(String(c.label||"")))deferredAttrBad++;}
}
writeFileSync("tmp/candidate-gate-verification.json",JSON.stringify({total,valueMismatch:badV.length,gateMismatch:badG.length,deferredTotal,deferredAttrBad,badV,badG},null,1),"utf8");
console.log(JSON.stringify({total,valueMismatch:badV.length,gateMismatch:badG.length,deferredTotal,deferredAttrBad,gateSamples:badG.slice(0,8)}));
