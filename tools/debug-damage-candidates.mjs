import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const r=records.find(x=>x.persona.name.includes("涙で研ぎ澄まされた剣")&&x.skill.name==="絶望に笑みが零れ");
if(!r)throw new Error("record missing");
const d=domain.flatDamage(r);
console.log(JSON.stringify({persona:r.persona.name,skill:r.skill,flatDice:d.flatDice,conditional:d.conditionalDamageCandidates.map(x=>({source:x.source,context:x.context,origin:x.origin,value:x.value,critValue:x.critValue,afterResolution:x.afterResolution,cats:x.conditionCategories}))}));
