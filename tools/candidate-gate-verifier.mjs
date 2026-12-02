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
function refGate(x,skill){
  // ref 193: 事後効果・他者付与・受け手未確定は除外
  if(x.afterResolution||x.excludedRecipient||x.recipientUnresolved)return false;
  if(branchExcluded(skill,x.source))return false;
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
    const tg=ctx.api.conditionModifierEnabled(x),rg=refGate(x,r.skill);
    if(tg!==rg&&badG.length<30)badG.push({p:r.persona.name,s:r.skill.name,src:x.source,label:x.label,tg,rg,after:x.afterResolution,excl:x.excludedRecipient,unres:x.recipientUnresolved,cats:x.conditionCategories});
  }
}
// ref 88: deferred candidates must carry one of the four attack attributes
let deferredTotal=0,deferredAttrBad=0;
for(const r of ctx.api.records){
  const d=ctx.api.deferredSkillBonus(r.persona,r.skill);
  for(const c of (d.candidates||[])){deferredTotal++;if(!/斬撃|貫通|打撃|銃撃|威力/.test(String(c.label||"")))deferredAttrBad++;}
}
writeFileSync("tmp/candidate-gate-verification.json",JSON.stringify({total,valueMismatch:badV.length,gateMismatch:badG.length,deferredTotal,deferredAttrBad,badV,badG},null,1),"utf8");
console.log(JSON.stringify({total,valueMismatch:badV.length,gateMismatch:badG.length,deferredTotal,deferredAttrBad}));
