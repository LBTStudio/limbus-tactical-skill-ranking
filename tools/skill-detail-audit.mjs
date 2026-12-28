// クリック詳細パネルに人格情報・パッシブ・スキル本文・各ダイス式が出力されることを検証する。
import { loadApp } from "./app-sandbox.mjs";

const sandbox=loadApp();
const A=sandbox.run("records,ui");
const ordinary=A.records.find(r=>r.persona.name==="黒雲会組員"&&r.skill.name==="切り払う");
const appendix=A.records.find(r=>r.persona.name==="黒雲会副組長 ヨーゼフ"&&r.skill.name==="快刀乱麻");
let mismatch=0,checked=0,profileFields=0,diceRendered=0;
for(const [record,required] of [
 [ordinary,["黒雲会組員","切り払う","HP","105","SAN","48","斬撃","2d6","D1"]],
 [appendix,["黒雲会副組長 ヨーゼフ","快刀乱麻","別冊","5d2","D1","D2","D3","墨雲裂傷"]]
]){
 if(!record){mismatch++;continue;}
 A.ui.openSkillDetail(record);
 const html=sandbox.el("skillDetailTitle").textContent+" "+sandbox.el("skillDetailSubtitle").textContent+" "+sandbox.el("skillDetailBody").innerHTML;
 if(sandbox.el("skillDetailDialog").hidden)mismatch++;
 for(const value of required)if(!html.includes(value))mismatch++;
 checked++;
 profileFields+=/detail-stat/.test(html)?1:0;
 diceRendered+=(html.match(/class="skill-detail-die"/g)||[]).length;
 A.ui.closeSkillDetail();
 if(!sandbox.el("skillDetailDialog").hidden)mismatch++;
}
const out={checked,profileFields,diceRendered,mismatch};
console.log(JSON.stringify(out));
if(checked!==2||profileFields<1||diceRendered<4||mismatch)process.exitCode=1;
