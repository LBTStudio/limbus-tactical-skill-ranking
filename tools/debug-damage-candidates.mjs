import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const p="東部センク3課フィクサー シュン",s="我が身、貫いて進ぜよう";
const r=records.find(x=>x.persona.name===p&&x.skill.name===s);
if(!r)throw new Error("record missing");
const d=domain.flatDamage(r);
console.log(JSON.stringify({type:r.skill.type,flatDice:d.flatDice,critDice:d.critDice,dice:r.dieRows.map(x=>x.effect),candidates:d.conditionalDamageCandidates.map(x=>({source:x.source,value:x.value,critValue:x.critValue,targets:x.targets,conditionCategories:x.conditionCategories,targetConditions:x.targetConditions,exclusiveGroup:x.exclusiveGroup}))}));
