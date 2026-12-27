import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const sandbox=loadApp({defs:APP_DEFS});
const {records,domain}=sandbox.run("records,domain");
function record(personaPart,skillName,rank){
 const r=records.find(x=>String(x.persona.name||"").includes(personaPart)&&x.skill.name===skillName&&(!rank||x.skill.rank===rank));
 if(!r)throw new Error("record missing: "+personaPart+" / "+skillName+" / "+rank);
 return r;
}
function assert(ok,message){if(!ok)throw new Error(message);}
const scoped=[
 ["正午の解体","スキル0-2",4],
 ["射出","スキル4-1",3],
 ["射出-正午","スキル4-2",4]
];
for(const [name,rank,expected] of scoped){
 const r=record("夜明事務所フィクサーA",name,rank),d=domain.flatDamage(r);
 const c=d.conditionalDamageCandidates.find(x=>x.origin==="固有バフ:戦闘感覚"&&x.value===expected);
 assert(!!c,"戦闘感覚 slot-scope missing: "+name+" expected "+expected);
 assert(JSON.stringify(c.targets)===JSON.stringify([0,1,2]),"戦闘感覚 target dice mismatch: "+name);
}
const lccb=domain.flatDamage(record("LCCB係長 エシュカ","標的破壊射撃"));
assert(!lccb.conditionalDamageCandidates.some(x=>/破裂・振動ダメージ量/.test(x.source)),"status-damage leaked into direct skill damage");
const momo=domain.flatDamage(record("第四銀工房弓派代表 モモ","氾濫する光"));
assert(!momo.conditionalDamageCandidates.some(x=>/追撃ダメージ量/.test(x.source)),"follow-up damage leaked into direct skill damage");
console.log(JSON.stringify({checked:5,slotScopedBuffs:scoped.map(([name,rank,value])=>({name,rank,value})),statusDamageLeak:false,followupDamageLeak:false}));
