import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const r=records.find(x=>x.persona.name==="東部センク3課フィクサー シュン"&&x.skill.name==="我が身、貫いて進ぜよう");
if(!r)throw new Error("record missing");
const d=domain.flatDamage(r);
console.log(JSON.stringify({persona:r.persona.name,hasPassives:!!r.persona.passives,skill:r.skill.name,type:r.skill.type,critDice:d.critDice,candidates:d.conditionalDamageCandidates.filter(x=>/火傷|呼吸/.test(x.source)).map(x=>({source:x.source.slice(0,90),critValue:x.critValue,value:x.value,targets:x.targets,cats:x.conditionCategories}))}));
