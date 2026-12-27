import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const r=records.find(x=>x.persona.name==="東部センク3課フィクサー シュン"&&x.skill.name==="我が身、貫いて進ぜよう");
if(!r)throw new Error("record missing");
const d=domain.flatDamage(r);
const short=x=>String(x||"").slice(0,500);
console.log(JSON.stringify({
 persona:{name:r.persona.name,passive_cond:short(r.persona.passive_cond),passive_effect:short(r.persona.passive_effect),passive_always:short(r.persona.passive_always),passives:short(r.persona.passives),unique_buffs:(r.persona.unique_buffs||[]).map(b=>({name:b.name,desc:short(b.desc),effect:short(b.effect),max:b.max})),unique:(r.persona.unique||[]).map(b=>({name:b.name,desc:short(b.desc),effect:short(b.effect),max:b.max}))},
 skill:{name:r.skill.name,type:r.skill.type,slot:r.skill.slot,derivedIndex:r.skill.derivedIndex,effect:short(r.skill.effect),dice:(r.skill.dice||[]).map(x=>short(x.effect))},
 flatDice:d.flatDice,critDice:d.critDice,
 candidates:d.conditionalDamageCandidates.map(x=>({source:short(x.source),value:x.value,critValue:x.critValue,targets:x.targets,origin:x.origin,conditionCategories:x.conditionCategories}))
}));
