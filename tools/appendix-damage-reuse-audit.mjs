import { readFileSync } from "node:fs";
import { loadApp, APP_DEFS } from "./app-sandbox.mjs";

const defs={...APP_DEFS,
 includeConditional:{type:"checkbox",checked:true},
 includePassive:{type:"checkbox",checked:true},
 includeEffect:{type:"checkbox",checked:true},
};
const {el,run}=loadApp({defs});
const A=run("records,readSettings,domain,APPENDIX");
const appendix=A.APPENDIX||[];
const appendixRows=A.records.filter(r=>r.persona?.source==="別冊");
const find=(persona,skill,rank)=>appendixRows.find(r=>r.persona?.name===persona&&r.skill?.name===skill&&(!rank||String(r.persona?.rank||"")===String(rank)));
const rowSho=find("黒雲会若衆 ショウゴ","そぉい！！！");
const rowCopy=find("黒雲会若衆 ショウゴ","闇雲");
const rowLast=find("ぽんぽん派構成員 クロム","勢い余った刺突");
const rowRetarget=find("ぽんぽん派ボス エシュカ","じゃ、殺りましょうか");
const rowChance=find("薬指点描派ドーセント ゲルマン","彩りを少々アディクション！");
const rowHank=find("ロジックアトリエ代表 ハンク","集中砲火");
const rowRyu=find("黒獣-酉 RYU","戦に酔い");
const rowKaito=find("黒雲会副組長 ヨーゼフ","快刀乱麻");
const rowHyena=find("群れたハイエナムシリキ アニス","ちびっこ逃走劇");
const rowDada=find("ダンダダダダ工房所属フィクサー チェリク","DADADADA！");
const rowHamlet=find("シー家家主候補 ハムレット","充刀流-薙ぎ払い","MAX");
const rowAlice=find("双鉤海賊団副船長 アリス","信じないのなら");
const rowShip=find("ピークォド号一等航海士 ミンソ","船長の命令通りに...");
const rowTransform=find("R社第4群ウサギチーム アニス","不完全な複製");
const namedRows=[rowSho,rowCopy,rowLast,rowRetarget,rowChance,rowHank,rowRyu,rowKaito,rowHyena,rowDada,rowHamlet,rowAlice,rowShip,rowTransform];
const missing=namedRows.filter(row=>!row).length;
function getData(row){return row?A.domain.flatDamage(row):null;}
const dSho=getData(rowSho),dCopy=getData(rowCopy),dLast=getData(rowLast),dRetarget=getData(rowRetarget),dChance=getData(rowChance),dHank=getData(rowHank),dRyu=getData(rowRyu),dKaito=getData(rowKaito),dHyena=getData(rowHyena),dDada=getData(rowDada),dHamlet=getData(rowHamlet),dAlice=getData(rowAlice),dShip=getData(rowShip),dTransform=getData(rowTransform);
const findCandidate=(d,predicate)=>d?.reuseCandidates?.find(predicate);
const findExclusion=(d,reason)=>d?.reuseExclusions?.find(x=>x.reason===reason);
let mismatch=missing;
const sho=findCandidate(dSho,x=>x.kind==="reuse"&&x.targets.length===1&&x.targets[0]===1&&x.reuseCount===3);
if(!sho)mismatch++;
const copy=findCandidate(dCopy,x=>x.kind==="copy"&&x.scope==="all"&&x.targets.length===rowCopy.dieRows.length&&x.reuseCount===1);
if(!copy)mismatch++;
const last=findCandidate(dLast,x=>x.targets.length===1&&x.targets[0]===rowLast.dieRows.length-1&&x.reuseCount===1);
if(!last)mismatch++;
const kaito=findCandidate(dKaito,x=>x.kind==="copy"&&x.targets.length===1&&x.targets[0]===rowKaito.dieRows.length-1&&x.reuseCount===3);
if(!kaito)mismatch++;
const hyena=findCandidate(dHyena,x=>x.kind==="copy"&&x.targets.length===rowHyena.dieRows.length&&x.reuseCount===2);
if(!hyena)mismatch++;
const dada=findCandidate(dDada,x=>x.kind==="copy"&&x.targets.length===1&&x.targets[0]===rowDada.dieRows.length-1&&x.reuseCount===2);
if(!dada)mismatch++;
const hamlet=findCandidate(dHamlet,x=>x.kind==="copy"&&x.targets.length===1&&x.targets[0]===0&&x.reuseCount===1);
if(!hamlet)mismatch++;
const retargetExcluded=!!findExclusion(dRetarget,"retarget");
const probabilityExcluded=!!findExclusion(dChance,"probability");
const copySourceExcluded=!!findExclusion(dAlice,"copySource");
const otherRecipientExcluded=!!findExclusion(dShip,"otherRecipient");
const transformedSkillExcluded=!!findExclusion(dTransform,"skillTransform");
if(!retargetExcluded||!probabilityExcluded||!copySourceExcluded||!otherRecipientExcluded||!transformedSkillExcluded)mismatch++;
const hank=findCandidate(dHank,x=>x.targets.length===1&&x.targets[0]===rowHank.dieRows.length-1&&x.reuseCount===1&&x.repeatFlatBonus===0&&/弾丸消費数/.test(x.repeatDamageNote||""));
if(!hank)mismatch++;
const ryu=findCandidate(dRyu,x=>x.targets.length===1&&x.targets[0]===2&&x.reuseCount===1&&x.repeatFlatBonus===0);
if(!ryu)mismatch++;

function expectedDamage(row,d){
 const rate=A.domain.critRateValue(row);
 let sum=0;
 for(let i=0;i<row.dieRows.length;i++){
  const metric=A.domain.dieMetric(row,i);
  const base=metric.selected+(row.manualMatchOffset||0)-A.domain.matchPowerPerDie(row,i)+(d.flatDice?.[i]??d.flat)+rate*(2+d.critDice[i]);
  let extra=0;
  for(const x of d.reuseCandidates||[]){
   if((x.targets||[]).includes(i)&&A.domain.conditionModifierEnabled(x))extra+=x.reuseCount*(base+(x.repeatFlatBonus||0));
  }
  sum+=base+extra;
 }
 return sum;
}
let arithmeticChecked=0,arithmeticMismatches=0;
for(const row of appendixRows){
 const d=A.domain.flatDamage(row);
 const expected=expectedDamage(row,d);
 const actual=A.domain.damageValue(row);
 arithmeticChecked++;
 if(Math.abs(expected-actual)>1e-8)arithmeticMismatches++;
}

const beforeObject=A.domain.flatDamage(rowSho);
const beforeValue=A.domain.damageValue(rowSho);
el("includeConditional").checked=false;
A.readSettings();
const disabledObject=A.domain.flatDamage(rowSho);
const disabledValue=A.domain.damageValue(rowSho);
const cacheInvalidated=beforeObject!==disabledObject;
const conditionalReduced=disabledValue<beforeValue;
el("includeConditional").checked=true;
A.readSettings();
const restoredValue=A.domain.damageValue(rowSho);
const restored=A.domain.flatDamage(rowSho)===A.domain.flatDamage(rowSho)&&Math.abs(restoredValue-beforeValue)<1e-8;

const provenance=readFileSync("tools/provenance/betsatsu.txt","utf8");
const sections=provenance.split(/===== PAGE (\d+) =====/);
const pages=new Map();
for(let i=1;i+1<sections.length;i+=2)pages.set(Number(sections[i]),sections[i+1].replace(/\s/g,""));
const evidence=[
 [3,"最後のダイスと同じダイスを追加（最大3）"],
 [5,"自分のパワーの数だけこのダイスを再使用（最大3）"],
 [5,"この戦術スキルの全ダイスをこのスキルの最後にコピーして追加"],
 [41,"40％の確率でこのダイスを再使用（最大2回）"],
 [51,"ランダムな敵1名にこのスキルを再使用（最大1回）"],
 [52,"イスを再利用（最大1回）"],
 [53,"対象のHPが25％以下なら最後のダイスを再使用（最大1回）"],
 [158,"イスを再使用（最大1）"],
 [158,"弾丸x2だけ固定HPダメージ（最大20）"],
 [227,"自分のHPが50％未満ならこのダイスを再使用（最大1回）"],
 [468,"2回コピーして追加する"],
 [606,"最初のダイスを1つ複製"],
];
const sourceEvidenceMismatches=evidence.filter(([page,phrase])=>!(pages.get(page)||"").includes(phrase.replace(/\s/g,""))).length;

const appendixRankKeyCounts=new Map();
for(const persona of appendix)for(const skill of persona.skills||[]){
 const key=[persona.name,persona.rank,skill.name,skill.rank,skill.slot].join("|");
 appendixRankKeyCounts.set(key,(appendixRankKeyCounts.get(key)||0)+1);
}
const sameRankDuplicateGroups=[...appendixRankKeyCounts.values()].filter(count=>count>1).length;
const actionText=s=>[s.effect,...(s.dice||[]).map(d=>d.effect)].filter(Boolean).join(" ");
const allSkills=appendix.flatMap(p=>(p.skills||[]).map(s=>({p,s})));
const reuseSkills=allSkills.filter(({s})=>/(?:再使用|再利用)/.test(actionText(s))).length;
const copySkills=allSkills.filter(({s})=>/(?:コピー|複製|同じダイスを追加|ダイスを追加)/.test(actionText(s))).length;
const candidates=appendixRows.reduce((sum,row)=>sum+(A.domain.flatDamage(row).reuseCandidates?.length||0),0);
const exclusions=appendixRows.reduce((sum,row)=>sum+(A.domain.flatDamage(row).reuseExclusions?.length||0),0);
const summarize=d=>(d?.reuseCandidates||[]).map(x=>({kind:x.kind,scope:x.scope,reuseCount:x.reuseCount,targets:x.targets,repeatFlatBonus:x.repeatFlatBonus,repeatDamageNote:x.repeatDamageNote||""}));
const summarizeExcluded=d=>(d?.reuseExclusions||[]).map(x=>({reason:x.reason,source:x.source}));
const namedMissing=["rowSho","rowCopy","rowLast","rowRetarget","rowChance","rowHank","rowRyu","rowKaito","rowHyena","rowDada","rowHamlet","rowAlice","rowShip","rowTransform"].filter(k=>!({rowSho,rowCopy,rowLast,rowRetarget,rowChance,rowHank,rowRyu,rowKaito,rowHyena,rowDada,rowHamlet,rowAlice,rowShip,rowTransform})[k]);
const caseDiagnostics={
 sho:summarize(dSho),copy:summarize(dCopy),last:summarize(dLast),kaito:summarize(dKaito),hyena:summarize(dHyena),dada:summarize(dDada),hamlet:summarize(dHamlet),hank:summarize(dHank),ryu:summarize(dRyu),
 retarget:summarizeExcluded(dRetarget),probability:summarizeExcluded(dChance),copySource:summarizeExcluded(dAlice),otherRecipient:summarizeExcluded(dShip),skillTransform:summarizeExcluded(dTransform)
};
const out={appendixPersonas:appendix.length,appendixSkills:allSkills.length,appendixRows:appendixRows.length,sameRankDuplicateGroups,reuseSkills,copySkills,sourceEvidenceChecked:evidence.length,sourceEvidenceMismatches,candidates,exclusions,arithmeticChecked,arithmeticMismatches,cacheInvalidated,conditionalReduced,restored,missing:namedMissing,caseDiagnostics,mismatch};
console.log(JSON.stringify(out));
if(mismatch||arithmeticMismatches||sourceEvidenceMismatches||sameRankDuplicateGroups||!cacheInvalidated||!conditionalReduced||!restored||reuseSkills<60||copySkills<8||candidates<40)process.exitCode=1;
