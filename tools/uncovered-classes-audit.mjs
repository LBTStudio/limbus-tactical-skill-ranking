// 移植監査が未網羅だった3クラスを、原文引用付きで横断検証する。
// 1) 「代わりに」は排他: 代替効果は条件成立時のみ（無条件EV加算しない）。
// 2) 「味方の…」は自己包含: 明示的自我除外／特定味方付与だけが対象外。
// 3) d値/d数は別枠: ダイス枠または条件付きで、基礎EVへ無条件加算しない。
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const html=readFileSync("index.html","utf8");
const script=html.match(/<script>\s*("use strict";[\s\S]*?)<\/script>/)[1];
const els=new Map();
const el=id=>{if(!els.has(id))els.set(id,{id,type:"text",value:"",checked:["includePassive","includeEffect","includeConditional","condDeferred","condStatus","condResource","condStats","condTeam","condTargetStatus","condTargetStats","condTargetType","condTargetAffiliation","condTrigger","condOther"].includes(id),textContent:"",innerHTML:"",hidden:false,nextElementSibling:{textContent:""},classList:{toggle(){},add(){},remove(){}},addEventListener(){},setAttribute(){},dataset:{}});return els.get(id);};
const document={getElementById:id=>(id==="persona-data"||id==="appendix-data")?{textContent:html.match(new RegExp('<script id="'+id+'" type="application\\/json">([\\s\\S]*?)<\\/script>'))[1]}:el(id),querySelector:s=>el(s.replace(/^#/,"")),querySelectorAll:()=>[],createElement:()=>({click(){}})};
const ctx={document};vm.createContext(ctx);vm.runInContext(script+"\nglobalThis.api={records};",ctx);

const OTHER_RECIPIENT=/(?:自分|自身|本人)(?:以外|を除く|を除き|を除いて|を除いた|を含まない|を含まず|を含めない)|他の味方|両隣の味方|前方の味方|後方の味方|ランダムな味方|同じ速度の味方|所属の味方|所属チームごとに|チーム：|最も[^、。]{0,12}味方|優先して[^、。]{0,12}味方|味方\d+名に|味方1名に|味方に[^。]{0,20}付与|味方の数/;
const SELF_EXCLUDE=/^(?:.*?)(?:自分|自身|本人)(?:以外|を除く|を含まない)[^、。]{0,24}味方(?:に|へ)/;
const SELF_INCLUDED=/自分(?:と|及び|、)[^、。]{0,24}味方/;

const bad={instead:[],allyExcludedWithoutMarker:[],selfExcludedNotFlagged:[],diceInBase:[]};
let insteadChecked=0,allyChecked=0,diceChecked=0;
const evidence={instead:[],ally:[],dice:[]};
for(const r of ctx.api.records){
 for(const field of ["passCandidates","effectCandidates"])for(const x of (r[field]||[])){
  const raw=String(x.context||""),c=raw.replace(/\s/g,""),src=String(x.source||"");
  const row={p:r.persona.name,s:r.skill.name,src,ctx:raw.slice(0,90)};
  if(c.includes("代わりに")){
   insteadChecked++;
   if(!x.conditional)bad.instead.push({...row,stored:{conditional:x.conditional,value:x.value}});
   else if(evidence.instead.length<5)evidence.instead.push(row);
  }
  if(/味方/.test(c)){
   allyChecked++;
   if(x.excludedRecipient&&!OTHER_RECIPIENT.test(c))bad.allyExcludedWithoutMarker.push({...row,stored:{excluded:x.excludedRecipient}});
   if(!x.excludedRecipient&&SELF_EXCLUDE.test(c)&&!SELF_INCLUDED.test(c))bad.selfExcludedNotFlagged.push({...row,stored:{excluded:x.excludedRecipient}});
   else if(evidence.ally.length<5)evidence.ally.push(row);
  }
  if(/d値|d数/.test(src)){
   diceChecked++;
   if(!x.diceValue&&!x.diceCount&&!x.conditional)bad.diceInBase.push({...row,stored:{diceValue:x.diceValue,diceCount:x.diceCount,conditional:x.conditional,value:x.value}});
   else if(evidence.dice.length<5)evidence.dice.push(row);
  }
 }
}
const out={
 insteadChecked,allyChecked,diceChecked,
 insteadViolations:bad.instead.length,allyMarkerViolations:bad.allyExcludedWithoutMarker.length,
 selfIncludeViolations:bad.selfExcludedNotFlagged.length,diceBucketViolations:bad.diceInBase.length,
 evidence,samples:bad
};
writeFileSync("tmp/uncovered-classes.json",JSON.stringify(out,null,1),"utf8");
console.log(JSON.stringify({insteadChecked,allyChecked,diceChecked,insteadViolations:out.insteadViolations,allyMarkerViolations:out.allyMarkerViolations,selfIncludeViolations:out.selfIncludeViolations,diceBucketViolations:out.diceBucketViolations}));
process.exit(Object.values(bad).some(a=>a.length)?1:0);
