import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
import { readFileSync } from "node:fs";

const categories=["counter","nonMatchCounter","defense","matchDefense","evade","normal"];
const excludeIds={
 counter:"excludeCounter",
 nonMatchCounter:"excludeNonMatchCounter",
 defense:"excludeDefense",
 matchDefense:"excludeMatchDefense",
 evade:"excludeEvade",
 normal:"excludeNormal",
};
const defs={...APP_DEFS};
for(const id of Object.values(excludeIds))defs[id]={type:"checkbox",checked:false};
const {el,run}=loadApp({defs});
const A=run("records,filteredRecords,tacticalCategory");
const classify=s=>A.tacticalCategory(s.type);
const counts=Object.fromEntries(categories.map(k=>[k,A.records.filter(r=>classify(r.skill)===k).length]));
let mismatch=0;
for(const category of categories){
 el("type").value=category;
 const rows=A.filteredRecords();
 if(rows.length!==counts[category]||rows.some(r=>classify(r.skill)!==category))mismatch++;
}
el("type").value="";
for(const category of categories){
 for(const id of Object.values(excludeIds))el(id).checked=false;
 el(excludeIds[category]).checked=true;
 const rows=A.filteredRecords();
 if(rows.some(r=>classify(r.skill)===category)||rows.length!==A.records.length-counts[category])mismatch++;
}
const labels={counter:"マッチ可能反撃",nonMatchCounter:"通常反撃",defense:"通常防御",matchDefense:"マッチ可能防御",evade:"回避",normal:"通常戦術（反撃・防御・回避以外）"};
const html=readFileSync("index.html","utf8");
let labelMismatches=0;
for(const [category,label] of Object.entries(labels)){
 if(!html.includes('<option value="'+category+'">'+label+'</option>'))labelMismatches++;
 const exclusionId=excludeIds[category];
 if(!html.includes('id="'+exclusionId+'"> '+label+'</label>'))labelMismatches++;
}
const out={checked:A.records.length,counts,filteredCategories:categories.length,excludedCategories:categories.length,mismatch,labelMismatches};
console.log(JSON.stringify(out));
if(mismatch||labelMismatches)process.exitCode=1;
