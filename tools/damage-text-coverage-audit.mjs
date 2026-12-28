// Raw-text damage coverage and repeat-hit arithmetic audit.
// Exercises newly reviewed wording forms against the live domain output.
import { loadApp, APP_DEFS } from "./app-sandbox.mjs";

const defs={...APP_DEFS,
  includeConditional:{type:"checkbox",checked:true},
  includePassive:{type:"checkbox",checked:true},
  includeEffect:{type:"checkbox",checked:true},
};
const {el,run}=loadApp({defs});
const A=run("records,readSettings,domain");
const rows=A.records;
const find=(persona,skill)=>rows.find(r=>r.persona?.name===persona&&r.skill?.name===skill);
let missingRows=0,damageCandidateMissing=0,damageValueMismatches=0,powerCandidateMissing=0;
let reuseCandidateMissing=0,reuseArithmeticMismatches=0,repeatFactorChecked=0;
const samples=[];
function expectRow(name,persona,skill){const row=find(persona,skill);if(!row){missingRows++;samples.push({kind:"missing-row",name,persona,skill});}return row;}
function expectDamage(name,persona,skill,fragment,value,targets=null){
 const row=expectRow(name,persona,skill);if(!row)return;
 const d=A.domain.flatDamage(row);
 const c=(d.conditionalDamageCandidates||[]).find(x=>String(x.source||"").includes(fragment)&&Math.abs(Number(x.value||0)-value)<1e-9);
 if(!c&&value===0){
  const same=(d.conditionalDamageCandidates||[]).filter(x=>String(x.source||"").includes(fragment));
  if(!same.some(x=>Number(x.value||0)>0))return;
 }
 if(!c){damageCandidateMissing++;samples.push({kind:"damage-candidate",name,persona,skill,fragment,expected:value,actual:(d.conditionalDamageCandidates||[]).filter(x=>String(x.source||"").includes(fragment)).map(x=>({source:x.source,value:x.value,afterResolution:x.afterResolution,targets:x.targets}))});return;}
 if(c.afterResolution){damageCandidateMissing++;samples.push({kind:"damage-gated-as-after",name,source:c.source});}
 if(targets&&JSON.stringify(c.targets)!==JSON.stringify(targets)){damageCandidateMissing++;samples.push({kind:"damage-targets",name,expected:targets,actual:c.targets});}
}
function expectPower(name,persona,skill,fragment,value){
 const row=expectRow(name,persona,skill);if(!row)return;
 const candidates=[...(row.passCandidates||[]),...(row.effectCandidates||[])];
 const c=candidates.find(x=>String(x.source||"").includes(fragment)&&Math.abs(A.domain.candidateValue(x)-value)<1e-9&&!x.excludedRecipient);
 if(!c){powerCandidateMissing++;samples.push({kind:"power-candidate",name,persona,skill,fragment,expected:value,supply:A.domain.resourceSupplyFor(row.persona,row.skill,"火傷"),actual:candidates.filter(x=>String(x.source||"").includes(fragment)).map(x=>({source:x.source,label:x.label,value:x.value,resolved:A.domain.candidateValue(x),context:x.context,conditional:x.conditional,unresolved:x.unresolved,afterResolution:x.afterResolution,excludedRecipient:x.excludedRecipient,recipientScope:x.recipientScope}))});}
}
function candidatesForAudit(d){return (d.reuseCandidates||[]).map(x=>({source:x.source,count:x.reuseCount,targets:x.targets,bonus:x.repeatFlatBonus,enabled:A.domain.conditionModifierEnabled(x)}));}
function expectReuse(name,persona,skill,count,target){
 const row=expectRow(name,persona,skill);if(!row)return;
 const d=A.domain.flatDamage(row);
 const c=(d.reuseCandidates||[]).find(x=>x.reuseCount===count&&(x.targets||[]).length===1&&x.targets[0]===target);
 if(!c){reuseCandidateMissing++;samples.push({kind:"reuse-candidate",name,persona,skill,expected:{count,target},actual:(d.reuseCandidates||[]).map(x=>({source:x.source,count:x.reuseCount,targets:x.targets})),excluded:d.reuseExclusions});return;}
 const baseValues=row.dieRows.map((_,i)=>{
  const metric=A.domain.dieMetric(row,i);
  const rate=A.domain.critRateValue(row);
  return metric.selected+(row.manualMatchOffset||0)-A.domain.matchPowerPerDie(row,i)+(d.flatDice?.[i]??d.flat)+rate*(2+(d.critDice?.[i]||0));
 });
 const noReuse=baseValues.reduce((sum,x)=>sum+x,0);
 const expectedExtra=count*(baseValues[target]+(c.repeatFlatBonus||0));
 const before=A.domain.damageValue(row);
 const expected= noReuse+expectedExtra;
 repeatFactorChecked++;
 if(Math.abs(before-expected)>1e-8){reuseArithmeticMismatches++;samples.push({kind:"repeat-factor",name,count,target,baseValues,dieDamageValues:row.dieRows.map((_,i)=>A.domain.dieDamage(row,i)),candidate:candidatesForAudit(d),otherCandidates:(d.reuseCandidates||[]).map(x=>({source:x.source,count:x.reuseCount,targets:x.targets,bonus:x.repeatFlatBonus,enabled:A.domain.conditionModifierEnabled(x)})),repeatFlatBonus:c.repeatFlatBonus,expectedExtra,expected,actual:before});}
}
function expectNotCounted(name,persona,skill,phrase,reason){
 const row=expectRow(name,persona,skill);if(!row)return;
 const d=A.domain.flatDamage(row);
 if(!(d.reuseExclusions||[]).some(x=>x.reason===reason&&String(x.source||"").includes(phrase))){reuseCandidateMissing++;samples.push({kind:"reuse-exclusion",name,reason,phrase,actual:d.reuseExclusions});}
}

// Composite "damage and power" terms: both independent calculation paths must see them.
expectDamage("紅炎殺 展開:damage+power", "LCEE.G.O:紅炎殺","E.G.O紅炎殺 展開","ダメージ量と威力+1",1);
expectPower("紅炎殺 展開:power", "LCEE.G.O:紅炎殺","E.G.O紅炎殺 展開","威力+1",1);
expectDamage("火に思い焦がれて:damage+power", "LCEE.G.O:紅炎殺","火に思い焦がれて","ダメージ量と威力+2",2);
expectPower("火に思い焦がれて:power", "LCEE.G.O:紅炎殺","火に思い焦がれて","威力+2",2);
expectDamage("紅炎殺 最大感応:resource-limited damage", "LCEE.G.O:紅炎殺","紅炎殺 最大感応【劣化侵蝕】","ダメージと威力+1",0);
expectPower("紅炎殺 最大感応:resource-limited power", "LCEE.G.O:紅炎殺","紅炎殺 最大感応【劣化侵蝕】","威力+1",0);

// Current-hit triggers: a direct damage component must not be discarded as a post-attack buff.
expectDamage("追加HPダメージ", "ホイールズ・インダストリー所属フィクサー","ホイールズ・インダストリー","10の追加HPダメージ",10,[0]);
expectDamage("fixed HP on hit", "ぽんぽん派構成員","滅多斬り","固定HPダメージ2",2,[0]);
expectDamage("fixed damage cap-only", "薬指点描派スチューデント","上塗り","固定ダメージを与える（最大30）",30,[2]);
expectDamage("match-win scaled damage", "南部セブン協会5課フィクサー","スラッシュ","ダメージ量+1（最大4）",4);
expectDamage("match-win fixed damage", "旧G社兵士","薙ぎ払う","ダメージ量+2",2);

// Reuse count forms beyond "最大N回".
expectReuse("1度だけ", "黒獣-酉","酔い暴れる",1,2);
expectReuse("2回だけ", "蜘蛛の巣 中指の子方","ガチ殴り",2,1);
expectReuse("2回まで", "夜明事務所フィクサーA","正午の解体",2,2);
expectReuse("1回再使用", "ラ・マンチャランド神父","雪げぬ罪",1,2);
expectNotCounted("dynamic count unresolved", "南部ディエーチ協会4課フィクサーB","知識消耗","探求した知識-2","unbounded");

// A "damage amount increases from 1 to 7" passive is a conditional candidate
// when its header carries a requirement. Its candidate value must be the midpoint 4,
// while an attack-skill-only clause must not leak into defensive skills.
const rangeSource="ダメージ量が1~7増加";
const syntheticBase=rows.find(r=>r.persona?.name==="旧G社兵士"&&r.skill?.name==="薙ぎ払う");
if(!syntheticBase){missingRows++;samples.push({kind:"missing-row",name:"range baseline"});}
else{
 const synthetic={...syntheticBase,skill:{...syntheticBase.skill,effect:""},persona:{...syntheticBase.persona,passive_cond:"暴食x5 保有",passive_effect:"攻撃スキルで与えるダメージ量が1~7増加する。",passive_always:"",passives:"",unique_buffs:[],unique:[]}};
 const range=A.domain.flatDamage(synthetic);
 const rangeCandidate=(range.conditionalDamageCandidates||[]).find(x=>String(x.source||"").includes(rangeSource));
 if(!rangeCandidate||Math.abs(Number(rangeCandidate.value)-4)>1e-9||rangeCandidate.afterResolution||(rangeCandidate.targets||[]).length!==synthetic.dieRows.length||!A.domain.conditionModifierEnabled(rangeCandidate)){
  damageValueMismatches++;samples.push({kind:"damage-range",expected:4,actual:rangeCandidate?{value:rangeCandidate.value,afterResolution:rangeCandidate.afterResolution,targets:rangeCandidate.targets,enabled:A.domain.conditionModifierEnabled(rangeCandidate)}:null,flat:range.flat,source:rangeSource});
 }
 const defense={...synthetic,skill:{...synthetic.skill,type:"防御"}};
 const defenseRange=A.domain.flatDamage(defense);
 const leaked=(defenseRange.conditionalDamageCandidates||[]).some(x=>String(x.source||"").includes(rangeSource)&&Number(x.value)>0);
 if(Math.abs(defenseRange.flat||0)>1e-9||leaked){damageValueMismatches++;samples.push({kind:"defense-range-leak",expected:0,actual:{flat:defenseRange.flat,leaked}});}
}

const diagnostics=samples.map(x=>({k:x.kind,n:x.name||"",e:x.expected??null,v:typeof x.actual==="number"?x.actual:Array.isArray(x.actual)?x.actual[0]?.resolved??x.actual[0]?.value??null:null,detail:x.kind==="damage-range"?{flat:x.actual,skill:x.skillEffect,passive:x.passiveEffect,conditional:x.conditional,damage:x.damageValue}:x.kind==="power-candidate"?{supply:x.supply,source:x.actual?.[0]?.source,value:x.actual?.[0]?.value,resolved:x.actual?.[0]?.resolved}:x.kind==="repeat-factor"?{base:x.baseValues,dieDamage:x.dieDamageValues,candidates:x.otherCandidates,expected:x.expected,actual:x.actual}:null}));
const out={diagnostics,mismatch:missingRows+damageCandidateMissing+damageValueMismatches+powerCandidateMissing+reuseCandidateMissing+reuseArithmeticMismatches,records:rows.length,missingRows,damageCandidateMissing,damageValueMismatches,powerCandidateMissing,reuseCandidateMissing,reuseArithmeticMismatches,repeatFactorChecked};
console.log(JSON.stringify(out));
if(out.mismatch)process.exitCode=1;
