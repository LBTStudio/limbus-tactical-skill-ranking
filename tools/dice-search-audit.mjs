// ダイス式そのものと、D1 / ダイス1 の検索インデックス・実際の絞り込みを検証する。
import { loadApp } from "./app-sandbox.mjs";

const {el,run}=loadApp();
const A=run("records,filteredRecords,ui");
const rows=A.records;
// 検索そのものだけを検査するため、他のUIフィルタを明示的に解除する。
for(const id of ["source","kind","syncRank","slot","derived","type","diceCount","sin"])el(id).value="";
el("sort").value="both";
el("includeExtra").checked=true;
for(const id of ["excludeCounter","excludeNonMatchCounter","excludeDefense","excludeMatchDefense","excludeEvade","excludeNormal"])el(id).checked=false;
A.ui.viewMode="match";A.ui.customSortColumn="";A.ui.customSortDirection="desc";A.ui.resultCache=null;
let diceEntries=0,indexMismatches=0;
const frequencies=new Map();
for(const r of rows){
 for(const [i,d] of (r.skill?.dice||[]).entries()){
  diceEntries++;
  const roll=String(d.roll||"").toLowerCase();
  if(roll&&!r.searchText.includes(roll))indexMismatches++;
  for(const token of ["d"+(i+1),"ダイス"+(i+1)]){
   if(!r.searchText.includes(token))indexMismatches++;
  }
  if(roll)frequencies.set(roll,(frequencies.get(roll)||0)+1);
 }
}
const queries=[...frequencies.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,12).map(([q])=>q);
if(frequencies.has("3d5"))queries.unshift("3d5");
const selected=[...new Set(queries)].slice(0,12);
let searchQueries=0,mismatch=0;
const mismatchSamples=[];
for(const query of selected){
 el("q").value=query;
 A.ui.resultCache=null;
 const expected=rows.filter(r=>r.searchText.includes(query)).map(r=>r.recordId).sort((a,b)=>a-b);
 const actual=A.filteredRecords().map(r=>r.recordId).sort((a,b)=>a-b);
 searchQueries++;
 if(JSON.stringify(actual)!==JSON.stringify(expected)){mismatch++;mismatchSamples.push({query,expectedCount:expected.length,actualCount:actual.length,missing:expected.filter(id=>!actual.includes(id)).slice(0,5),extra:actual.filter(id=>!expected.includes(id)).slice(0,5)});}
}
const out={checkedRecords:rows.length,diceEntries,uniqueDiceExpressions:frequencies.size,indexMismatches,searchQueries,mismatch,mismatchSamples};
console.log(JSON.stringify(out));
if(rows.length<2000||diceEntries<4000||indexMismatches||mismatch||!selected.length)process.exitCode=1;
