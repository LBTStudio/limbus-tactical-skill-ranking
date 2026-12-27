import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const mk=checked=>loadApp({defs:{...APP_DEFS,includeConditional:{type:"checkbox",checked}}});
const active=mk(true),base=mk(false);
const A=active.run("records,domain"),B=base.run("records,domain");
const targets=[
 ["RYU","涙で研ぎ澄まされた剣","絶望に笑みが零れ"],
 ["Hank","ロジックアトリエ代表","装填動作"],
 ["Pirate","双鉤海賊団組員","そこチクッとしないか？"],
 ["Jeffta","終止符事務所フィクサー ジェフタ","リセット"],
 ["Pecod","ピークォド号一等航海士","掘り穿つ"],
 ["Thumb","蜘蛛の巣 親指の子方","剣先で測る"],
 ["Gabner","南部リウ協会5課部長","靠撃"],
 ["Elize","終止符事務所代表 エリーゼ","かくあらなければならない！"],
 ["LCCB","LCCB係長 エシュカ","標的破壊射撃"],
 ["Night","夜明事務所フィクサーA","正午の解体"],
 ["NightS4","夜明事務所フィクサーA","射出"],
 ["NightS42","夜明事務所フィクサーA","射出-正午"],
 ["LCCB","LCCB係長","必要経費ですよ"],
 ["Elize","終止符事務所代表 エリーゼ","かくあらねばならぬか？"],
 ["Garuda","ラ・マンチャランド神父 ガルーダ","罪は消えない"],
 ["NightB","夜明事務所フィクサーB","後悔"]
];
const out=targets.map(([id,pname,sname])=>{
 const r=A.records.find(x=>x.persona.name.includes(pname)&&x.skill.name===sname);
 const rb=B.records.find(x=>x.persona.name.includes(pname)&&x.skill.name===sname);
 if(!r||!rb)return {id,missing:true};
 const d=A.domain.flatDamage(r),db=B.domain.flatDamage(rb),m=A.domain.passiveBonus(r.persona,r.skill);
 return {id,persona:r.persona.name,skill:r.skill.name,passiveCond:r.persona.passive_cond,passive:r.persona.passive_effect,passives:r.persona.passives,uniqueBuffs:r.persona.unique_buffs,unique:r.persona.unique,skillEffect:r.skill.effect,skillRank:r.skill.rank,slot:r.skill.slot,derivedIndex:r.skill.derivedIndex,
 modifierText:m.text,modifierCandidates:(m.candidates||[]).map(x=>({label:x.label,source:x.source,value:x.value,conditional:x.conditional,context:x.context,kind:x.kind})),modifierReasons:m.reasons,
 base:{flat:db.flatDice,crit:db.critDice},active:{flat:d.flatDice,crit:d.critDice},
 candidates:d.conditionalDamageCandidates.map(x=>({source:x.source,value:x.value,critValue:x.critValue,afterResolution:x.afterResolution,cats:x.conditionCategories}))};
});
console.log(JSON.stringify(out.filter(x=>["Night","NightS4","NightS42","LCCB","Elize","Garuda","NightB"].includes(x.id))));
