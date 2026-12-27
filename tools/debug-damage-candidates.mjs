import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const specs=[
 ["人差し指遂行者：【紙片】エーゲ","容赦なき処刑"],
 ["双鉤海賊団副船長アリス","フェアリーダスト"],
 ["南部親指カポII ガブナー","双銃乱射"],
 ["東部センク3課フィクサー シュン","我が身、貫いて進ぜよう"],
 ["東部センク3課フィクサー シュン","作法に忠実であれ"],
 ["東部センク3課フィクサー シュン","我が身、貫いて進ぜよう"],
 ["中指末姉チェリク","しばき倒す"]
];
const result=specs.map(([p,s])=>{
 const r=records.find(x=>x.persona.name===p&&x.skill.name===s);
 if(!r)return {p,s,error:"missing"};
 const d=domain.flatDamage(r);
 return {p,s,type:r.skill.type,persona:{passive_effect:r.persona.passive_effect,passive_always:r.persona.passive_always,passives:r.persona.passives,unique:r.persona.unique,unique_buffs:r.persona.unique_buffs},skill:{slot:r.skill.slot,derivedIndex:r.skill.derivedIndex,effect:r.skill.effect,dice:r.skill.dice},flatDice:d.flatDice,critDice:d.critDice,candidates:d.conditionalDamageCandidates};
});
console.log(JSON.stringify(result));
