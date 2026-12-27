import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
const r=records.find(x=>x.persona.name==="人差し指遂行者：【紙片】エーゲ"&&x.skill.name==="容赦なき処刑");
if(!r)throw new Error("record missing");
const d=domain.flatDamage(r);
console.log(JSON.stringify({flatDice:d.flatDice,critDice:d.critDice,candidates:d.conditionalDamageCandidates}));
