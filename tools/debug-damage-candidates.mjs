import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const r=records.find(x=>x.persona.name.includes("涙で研ぎ澄まされた剣")&&x.skill.name==="絶望に笑みが零れ");
const h=records.find(x=>x.persona.name.includes("ロジックアトリエ代表")&&x.skill.name==="装填動作");
if(!r||!h)throw new Error("record missing");
const d=domain.flatDamage(r);
const mp=domain.skillBonus(h.skill,h.persona);
console.log(JSON.stringify({
 ryu:{persona:r.persona.name,skill:r.skill.name,flatDice:d.flatDice,conditional:d.conditionalDamageCandidates.map(x=>({source:x.source,context:x.context,origin:x.origin,value:x.value,critValue:x.critValue,afterResolution:x.afterResolution,cats:x.conditionCategories}))},
 hank:{persona:h.persona.name,skill:h.skill.name,passives:h.persona.passives,matchPower:mp.candidates.filter(x=>/マッチ威力/.test(String(x.label||""))).map(x=>({source:x.source,value:x.value,conditional:x.conditional,context:x.context,origin:x.origin}))}
}));
