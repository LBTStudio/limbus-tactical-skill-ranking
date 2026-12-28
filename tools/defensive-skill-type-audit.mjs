import { loadApp, APP_DEFS } from "./app-sandbox.mjs";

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
const out={checked:A.records.length,counts,filteredCategories:categories.length,excludedCategories:categories.length,mismatch};
console.log(JSON.stringify(out));
if(mismatch)process.exitCode=1;
