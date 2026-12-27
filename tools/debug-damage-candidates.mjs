import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const find=(persona,skill)=>records.find(x=>x.persona.name.includes(persona)&&x.skill.name===skill);
const targets=[
 find("涙で研ぎ澄まされた剣","絶望に笑みが零れ"),
 find("ロジックアトリエ代表","装填動作"),
 find("双鉤海賊団組員","そこチクッとしないか？"),
 find("終止符事務所","リセット")
];
const missing=targets.map((x,i)=>x?null:i).filter(x=>x!==null);
const out=targets.filter(Boolean).map(r=>{
 const d=domain.flatDamage(r),m=domain.passiveBonus(r.persona,r.skill);
 return {persona:r.persona.name,skill:r.skill.name,passiveCond:r.persona.passive_cond,passive:r.persona.passive_effect,passives:r.persona.passives,modifierText:m.text,modifierReasons:m.reasons.map(x=>({label:x.label,source:x.source,value:x.value,conditional:x.conditional,context:x.context})),flatDice:d.flatDice,critDice:d.critDice,damageCandidates:d.conditionalDamageCandidates.map(x=>({source:x.source,context:x.context,value:x.value,critValue:x.critValue,afterResolution:x.afterResolution})),matchPower:m.candidates.filter(x=>/マッチ威力/.test(String(x.label||""))).map(x=>({source:x.source,value:x.value,conditional:x.conditional,context:x.context}))};
});
console.log(JSON.stringify({missing,out}));
