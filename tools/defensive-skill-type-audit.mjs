import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const defs={...APP_DEFS,
 excludeCounter:{type:"checkbox",checked:false},
 excludeDefense:{type:"checkbox",checked:false},
 excludeEvade:{type:"checkbox",checked:false},
 excludeNormal:{type:"checkbox",checked:false},
};
const {el,run}=loadApp({defs});
const A=run("records,filteredRecords");
const records=A.records;
const classify=s=>/反撃/.test(String(s.type||""))?"counter":/防御/.test(String(s.type||""))?"defense":/回避/.test(String(s.type||""))?"evade":"normal";
const expected={defense:records.filter(r=>classify(r.skill)==="defense").length,evade:records.filter(r=>classify(r.skill)==="evade").length};
let mismatch=0;
el("type").value="defense";
const defense=A.filteredRecords();
if(defense.length!==expected.defense||defense.some(r=>classify(r.skill)!=="defense"))mismatch++;
el("type").value="evade";
const evade=A.filteredRecords();
if(evade.length!==expected.evade||evade.some(r=>classify(r.skill)!=="evade"))mismatch++;
el("type").value="";
el("excludeDefense").checked=true;
el("excludeEvade").checked=false;
const defenseExcluded=A.filteredRecords();
if(defenseExcluded.some(r=>classify(r.skill)==="defense")||!defenseExcluded.some(r=>classify(r.skill)==="evade"))mismatch++;
el("excludeDefense").checked=false;
el("excludeEvade").checked=true;
const evadeExcluded=A.filteredRecords();
if(evadeExcluded.some(r=>classify(r.skill)==="evade")||!evadeExcluded.some(r=>classify(r.skill)==="defense"))mismatch++;
const out={checked:records.length,defense:expected.defense,evade:expected.evade,defenseFilter: defense.length,evadeFilter:evade.length,mismatch};
console.log(JSON.stringify(out));
if(mismatch)process.exitCode=1;
