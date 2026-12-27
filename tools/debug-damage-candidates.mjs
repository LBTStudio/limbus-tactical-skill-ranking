import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const r=records.find(x=>x.persona.name.includes("剣契殺手")&&x.skill.name==="不動");
if(!r){console.log(JSON.stringify({error:"record missing",matches:records.filter(x=>x.persona.name.includes("剣契殺手")).map(x=>({p:x.persona.name,s:x.skill.name}))}));}
else{
 const d=domain.flatDamage(r);
 console.log(JSON.stringify({persona:r.persona.name,passives:r.persona.passives,passiveEffect:r.persona.passive_effect,passiveAlways:r.persona.passive_always,critDice:d.critDice,conditional:d.conditionalDamageCandidates.map(x=>({source:x.source,value:x.value,critValue:x.critValue,targets:x.targets}))}));
}
