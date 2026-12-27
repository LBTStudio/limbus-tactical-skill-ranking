import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
try {
 const sandbox=loadApp({defs:APP_DEFS});
 const {records,domain}=sandbox.run("records,domain");
 const r=records.find(x=>x.persona.name.includes("東部センク3課フィクサー")&&x.skill.name.includes("我が身、貫いて進ぜよう"));
 if(!r){console.log(JSON.stringify({error:"record missing",matches:records.filter(x=>x.persona.name.includes("東部センク3課フィクサー")).map(x=>({p:x.persona.name,s:x.skill.name}))}));}
 else {
  const d=domain.flatDamage(r);
  const matches=d.conditionalDamageCandidates.filter(x=>String(x.source).includes("対象の火傷"));
  console.log(JSON.stringify({persona:r.persona.name,skill:r.skill.name,hasPassives:!!r.persona.passives,passive:r.persona.passives.split("\n").filter(x=>x.includes("対象の火傷")).join(""),critDice:d.critDice,matchCount:matches.length,matches:matches.map(x=>({source:x.source,critValue:x.critValue,value:x.value,targets:x.targets,cats:x.conditionCategories,targetConditions:x.targetConditions}))}));
 }
} catch(e) { console.log(JSON.stringify({debugError:String(e),stack:String(e?.stack||"").slice(0,1200)})); }
