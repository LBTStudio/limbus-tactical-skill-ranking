// UI/filter consistency audit across all records.
// Toggles each condition filter and checks that the displayed selected EV
// changes exactly by the sum of the candidates in that category.
import { writeFileSync } from "node:fs";
import { loadApp } from "./app-sandbox.mjs";

const FILTERS={status:"condStatus",resource:"condResource",stats:"condStats",team:"condTeam",targetStatus:"condTargetStatus",targetStat:"condTargetStats",targetType:"condTargetType",targetAffiliation:"condTargetAffiliation",trigger:"condTrigger",other:"condOther",deferred:"condDeferred"};
const sandbox = loadApp({ checkedIds: ["includePassive","includeEffect","includeConditional",...Object.values(FILTERS)] });
const { el, run } = sandbox;
const A = run("records,conditionalPerDie,conditionalBonus,rowEv,dieMetric,candidateValue,conditionModifierEnabled");

let checked=0,mismatch=0;const bad=[];
for(const r of A.records){
 checked++;
 const idx=0;
 const first=A.dieMetric(r,idx).selected;
 const all=A.conditionalPerDie(r,idx,"all","both");
 for(const [cat,id] of Object.entries(FILTERS)){
  const node=el(id),was=node.checked;
  node.checked=false;
  const after=A.dieMetric(r,idx).selected;
  node.checked=was;
  // 期待: このカテゴリの候補のうち他カテゴリ全部ONで有効なものの合計
  let expected=0;
  for(const field of ["passCandidates","effectCandidates"])for(const x of (r[field]||[])){
   if(!x.conditional||!(x.conditionCategories||["other"]).includes(cat))continue;
   if(!(x.targets||[]).includes(idx))continue;
   if(!A.conditionModifierEnabled(x))continue;
   const v=A.candidateValue(x);
   if(x.diceCount){
    const roll=String(r.dieRows[idx]?.roll||"");
    const sub=roll.match(/-(\d*)d(\d+)/i),add=roll.match(/(\d*)d(\d+)/i);
    if(sub)expected-=v*(Number(sub[2])+1)/2;
    else if(add)expected+=v*(Number(add[2])+1)/2;
   }else expected+=v;
  }
  if(Math.abs((first-after)-expected)>0.051){
   mismatch++;
   if(bad.length<40)bad.push({p:r.persona.name,s:r.skill.name,cat,delta:first-after,expected,first,after});
  }
 }
 // 全ON時の selected は base+passive+effect+conditional と一致するはず
 const d0=r.dieRows[0];const want=d0.base+d0.passive+d0.effect+all-(r.manualMatchOffset||0);
 if(Math.abs(first-want)>0.051){mismatch++;if(bad.length<40)bad.push({p:r.persona.name,s:r.skill.name,cat:"all-on",delta:first-want});}
 // 行レベルの全補正EV(rowEv)は per-die の all 合計と一致するはず。
 // 7333a1c で per-die にだけ -manual を入れたため、行が n*manual だけ食い違う退行があった。
 let dieAllSum=0;
 for(let j=0;j<r.dieRows.length;j++)dieAllSum+=A.dieMetric(r,j).all;
 const rowAll=A.rowEv(r);
 if(Math.abs(rowAll-dieAllSum)>0.051){
  mismatch++;
  if(bad.length<40)bad.push({p:r.persona.name,s:r.skill.name,cat:"row-vs-die-all",delta:rowAll-dieAllSum,rowAll,dieAllSum,manual:r.manualMatchOffset||0});
 }
}
const out={checked,mismatch,samples:bad};
writeFileSync("tmp/ui-filter-consistency.json",JSON.stringify(out,null,1),"utf8");
console.log(JSON.stringify({checked,mismatch}));
