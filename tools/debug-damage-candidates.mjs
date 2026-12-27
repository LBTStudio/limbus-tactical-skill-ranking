import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const r=records.find(x=>x.persona.name.includes("涙で研ぎ澄まされた剣")&&x.skill.name==="磨り減ってしまった矜恃");
if(!r)throw new Error("record missing");
const d=domain.flatDamage(r);
console.log(JSON.stringify({persona:r.persona.name,passives:r.persona.passives,unique:r.persona.unique,skill:r.skill,flatDice:d.flatDice,critDice:d.critDice,conditional:d.conditionalDamageCandidates.map(x=>({source:x.source,context:x.context,value:x.value,critValue:x.critValue,targets:x.targets,cats:x.conditionCategories}))}));
