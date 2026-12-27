import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const r=records.find(x=>x.persona.name==="東部センク3課フィクサーシュン"&&x.skill.name==="我が身、貫いて進ぜよう");
if(!r)throw new Error("record missing");
const d=domain.flatDamage(r);
const matches=d.conditionalDamageCandidates.filter(x=>String(x.source).includes("対象の火傷/3"));
console.log(JSON.stringify({hasPassives:!!r.persona.passives,passive:r.persona.passives.split("\n").filter(x=>x.includes("対象の火傷")).join(""),critDice:d.critDice,matchCount:matches.length,matches:matches.map(x=>({source:x.source,critValue:x.critValue,value:x.value,targets:x.targets,cats:x.conditionCategories,targetConditions:x.targetConditions}))}));
