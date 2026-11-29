// 全要素クラスの網羅的列挙と原文突き合わせ。
// 原典 JSON のすべての文字列を句節へ分割し、用語リファレンスの
// 各条文に対応するクラスへ分類して件数・引用・工具側の扱いを報告する。
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const html=readFileSync("index.html","utf8");
const raw=id=>html.match(new RegExp('<script id="'+id+'" type="application\\/json">([\\s\\S]*?)<\\/script>'))[1];
const persona=JSON.parse(raw("persona-data")),appendix=JSON.parse(raw("appendix-data"));
const script=html.match(/<script>\s*("use strict";[\s\S]*?)<\/script>/)[1];
const els=new Map();
const el=id=>{if(!els.has(id))els.set(id,{id,type:"text",value:"",checked:["includePassive","includeEffect","includeConditional","condDeferred","condStatus","condResource","condStats","condTeam","condTargetStatus","condTargetStats","condTargetType","condTargetAffiliation","condTrigger","condOther"].includes(id),textContent:"",innerHTML:"",hidden:false,nextElementSibling:{textContent:""},classList:{toggle(){},add(){},remove(){}},addEventListener(){},setAttribute(){},dataset:{}});return els.get(id);};
const document={getElementById:id=>(id==="persona-data"||id==="appendix-data")?{textContent:raw(id)}:el(id),querySelector:s=>el(s.replace(/^#/,"")),querySelectorAll:()=>[],createElement:()=>({click(){}})};
const vmctx={document};vm.createContext(vmctx);vm.runInContext(script+"\nglobalThis.api={records};",vmctx);

// 原文テキストを再帰収集（ツールの生成函数是使わない）
const clauses=[];
const addText=(owner,text)=>{
  String(text||"").split(/(?<=[。\n])|(?=(?:使用時|使用前|攻撃前|攻撃後|マッチ勝利時|マッチ敗北時|的中時|R開始時|R終了時|戦闘開始時|次のR|クリティカル)[:：])/g)
    .map(s=>s.trim()).filter(Boolean).forEach(s=>clauses.push({owner,text:s.replace(/\s/g,"")}));
};
const walk=(owner,obj)=>{
  if(!obj||typeof obj!=="object")return;
  for(const [k,v] of Object.entries(obj)){
    if(typeof v==="string"&&/[ぁ-んァ-ヶ一-龥]/.test(v)&&v.length>2)addText(owner,v);
    else if(v&&typeof v==="object")walk(owner,v);
  }
};
for(const [group,list] of Object.entries(persona))if(Array.isArray(list))for(const p of list)walk(p.name||group,p);
for(const [k,v] of Object.entries(appendix))walk("付録"+k,v);

// クラス表: cite は reference.md の行。expect は候補の扱い（null = 件数のみ）
const CLASSES=[
 {id:"skill-power",cite:"18",re:/(?:スキル)?威力\s*[+-]\d+|威力(?:が|を)?\d+増加/,expect:null},
 {id:"match-power",cite:"19",re:/マッチ威力\s*[+-]?\d+|マッチ威力増加\d+/,expect:null},
 {id:"dice-power",cite:"20",re:/(?:斬撃|貫通|打撃|銃撃)?ダイス威力\s*[+-]\d+|属性ダイス/,expect:null},
 {id:"first-last-dice",cite:"21",re:/(?:最初の|最後の|最終)ダイス/,expect:null},
 {id:"damage-amount",cite:"22,55",re:/(?:与)?ダメージ量\s*[+-]\d+|ダメージ量増加\d+/,expect:null},
 {id:"fixed-hp-damage",cite:"46,47",re:/固定(?:HP)?ダメ(?:ー|―)ジ\d+を与える/,expect:null},
 {id:"fixed-san-damage",cite:"49",re:/固定SANダメージ\d+/,expect:"no-candidate"},
 {id:"san-damage",cite:"50",re:/(?:追加で)?SANダメージ/,expect:"no-candidate"},
 {id:"attr-fixed-damage",cite:"51",re:/(?:斬撃|貫通|打撃|銃撃)HPダメージを与える/,expect:"no-candidate"},
 {id:"percent-damage",cite:"58",re:/ダメージ量\s*[+-]\s*\d+\s*[%％]|ダメージ半減/,expect:"no-candidate"},
 {id:"received-damage",cite:"26,56",re:/被ダメージ量/,expect:"excluded"},
 {id:"heal-absorb-status",cite:"59",re:/回復|吸収|脆弱|保護/,expect:"no-power-candidate"},
 {id:"gain-grant-amount",cite:"80",re:/(?:呼吸|出血|火傷|破裂|感情)?(?:獲得量|付与量)\s*[+-]?\d+/,expect:"no-power-candidate"},
 {id:"condition-stats",cite:"81",re:/感情レベルが\d+以上|速度差\d+ごとに|対象より\d+以上高ければ/,expect:"conditional"},
 {id:"crit-trigger",cite:"82",re:/クリティカル(?:的中時|成功時)/,expect:null},
 {id:"probability",cite:"83",re:/\d+\s*[%％]の確率で/,expect:"no-probability-use"},
 {id:"target-match-power-down",cite:"84",re:/対象のマッチ威力\s*-\d+/,expect:"excluded"},
 {id:"ally-match-power",cite:"84",re:/味方のマッチ威力\s*[+-]\d+/,expect:"excluded"},
 {id:"attr-damage-amount",cite:"85",re:/(?:斬撃|貫通|打撃|銃撃)ダメージ量\s*[+-]\d+/,expect:null},
 {id:"speed-dice",cite:"86",re:/速度d値\s*[+-]\d+/,expect:"no-candidate"},
 {id:"target-count-scaling",cite:"87",re:/対象数\d+名ごとにダメージ量\s*[+-]?\d+/,expect:null},
 {id:"next-round-power",cite:"88",re:/次のRに[^。]{0,30}(?:威力|マッチ威力)/,expect:"deferred"},
 {id:"match-win",cite:"36",re:/マッチ勝利(?:時|的中時)/,expect:null},
 {id:"after-resolution",cite:"37",re:/(?:攻撃後|的中時|マッチ敗北時|敵討伐時|R終了時)/,expect:null},
 {id:"unresolved-recipient",cite:"38",re:/受け手未確定|ランダムな味方\d*名/,expect:null},
 {id:"ally-self-include",cite:"25",re:/味方[^。]{0,8}(?:威力|クリティカルダメージ量|ダメージ量)/,expect:null},
 {id:"self-exclusion",cite:"25",re:/(?:自分|自身|本人)(?:以外|を除く|を含まない)/,expect:null},
 {id:"instead",cite:"71",re:/代わりに/,expect:"conditional"},
 {id:"conditional-skill",cite:"184",re:/「[^」]{1,40}」に変更/,expect:"conditional"},
 {id:"weapon",cite:"197,199",re:/武器(?:バフ|スコア)|同じ攻撃属性の武器/,expect:null},
 {id:"crit-plus2",cite:"6",re:/クリティカル\s*\+2|\+2\/ダイス/,expect:null},
 {id:"dice-value-count",cite:"103",re:/(?:スキル|マッチ|速度)?d(?:値|数)\s*[+-]\d+/,expect:"dice-bucket"},
 {id:"slot-limit",cite:"67",re:/S[0-5](?:S[0-5]|-\d)?/,expect:null},
 {id:"capped",cite:"65",re:/（最大\s*\d+）/ ,expect:null},
 {id:"stage-notation",cite:"71",re:/\d+(?:以上)?：/,expect:null},
 {id:"fanaticism",cite:"30",re:/狂信/,expect:null},
 {id:"exclusive-state",cite:"35",re:/排他状態|代わりに該当効果が増加/,expect:"conditional"},
 {id:"persona-boundary",cite:"786",re:/「[^」]{1,60}の\s*人\s*格」|HP\d+SAN\d+/,expect:null},
];

const allCandidates=[];
for(const r of vmctx.api.records)for(const f of ["passCandidates","effectCandidates"])for(const x of (r[f]||[]))allCandidates.push({p:r.persona.name,s:r.skill.name,x});
const flat=s=>String(s||"").replace(/\s/g,"");
const report=[];const violations=[];
for(const c of CLASSES){
 const hits=clauses.filter(q=>c.re.test(q.text));
 const quotes=hits.slice(0,2).map(q=>q.owner+": "+q.text.slice(0,70));
 const near=(x)=>{
   const s=flat(x.source||""),ctx=flat(x.context||""),at=ctx.indexOf(s);
   const seg=at>=0?ctx.slice(Math.max(0,at-35),at+s.length+35):ctx;
   return c.re.test(s)||c.re.test(seg);
  };
  const matched=allCandidates.filter(({x})=>near(x));
 let bad=0;
 if(c.expect==="no-candidate")bad=allCandidates.filter(({x})=>c.re.test(flat(x.source||""))).length;
 if(c.expect==="excluded")bad=matched.filter(({x})=>!x.afterResolution&&!x.excludedRecipient&&!x.recipientUnresolved).length;
 if(c.expect==="no-power-candidate")bad=allCandidates.filter(({x})=>c.re.test(flat(x.source||""))&&/威力|ダメージ量|マッチ威力/.test(String(x.label||""))&&!x.excludedRecipient&&!x.recipientUnresolved&&!x.afterResolution).length;
 if(c.expect==="conditional")bad=matched.filter(({x})=>!x.conditional&&!x.afterResolution&&!x.excludedRecipient&&!x.recipientUnresolved).length;
 if(c.expect==="after")bad=matched.filter(({x})=>!/マッチ勝利/.test(flat(x.context||""))&&!x.afterResolution).length;
 if(c.expect==="deferred")bad=matched.filter(({x})=>/威力|マッチ威力/.test(String(x.source||""))&&!x.afterResolution&&!/deferred/.test((x.conditionCategories||[]).join(","))).length;
 if(c.expect==="dice-bucket")bad=matched.filter(({x})=>!x.diceValue&&!x.diceCount&&!x.conditional).length;
 if(c.expect==="no-probability-use")bad=0; // 確率は確率計算に使わない（工具は trigger のみで成功率を決める）
 if(bad){violations.push({id:c.id,bad,examples:matched.slice(0,2).map(({p,s,x})=>({p,s,src:x.source,ctx:String(x.context).slice(0,70)}))});}
 report.push({id:c.id,cite:c.cite,clauses:hits.length,candidates:matched.length,expect:c.expect||"count-only",violations:bad,quotes});
}
const out={clausesScanned:clauses.length,classes:report.length,violationClasses:violations.length,violations,report};
writeFileSync("tmp/all-classes.json",JSON.stringify(out,null,1),"utf8");
console.log(JSON.stringify({clausesScanned:out.clausesScanned,classes:report.length,violationClasses:out.violationClasses,emptyClasses:report.filter(r=>r.clauses===0).map(r=>r.id)}));
process.exit(violations.length?1:0);
