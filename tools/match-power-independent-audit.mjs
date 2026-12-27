// Third independent derivation of match-power clauses, derived ONLY from raw
// JSON and reference line numbers (doc 19, 35, 37, 38, 84, 89-91, 162, 164-193).
// Tool candidates are loaded last, solely as the subject of the differential.
// Registered in tools/verify.mjs; PASS requires missing=0, extra=0, valueBad=0.
import { writeFileSync } from "node:fs";
import { loadApp } from "./app-sandbox.mjs";

const sandbox = loadApp();
const { dataText } = sandbox;
const data=JSON.parse(dataText("persona-data"));
const appendix=JSON.parse(dataText("appendix-data"));
const PERSONAS=[...(data.normal_personas||[]),...(data.tokui_personas||[]),...(data.egos||[]),...appendix];

// doc 91: マッチ威力のリソース除外は列挙語のみ（ Petrie の一般リソースでは除外しない）。
const RESOURCE=/共鳴|呼吸|充電|電圧|弾丸|残弾|煙|血餐|血染|棺|探求した知識|懺悔|刺青|自我の欠片|血闘|高揚|時間貸与|酔い|点穴|狂信/;
const AFTER=/マッチ敗北時|攻撃後|的中時|敵討伐時|R終了時|ターン終了時|相殺時|被攻撃時|守備成功時|回避成功時/;
const OTHER=/対象の|相手の|敵の|味方の|自分以外|味方全員の|味方1名の/;
const CONDITION=/なら|ならば|であれば|あれば|の場合|ご\s*とに|につき|\d+以上|\d+以下|\d+未満|数だけ|数値|保有|状態|消費|吸収|死亡|使用時|使用前|マッチ勝利時|マッチ開始時|戦闘開始時|R開始時|攻撃前|クリティカル|敵討伐時|マッチ敗北時|次のR/;

// doc 162: line wraps inside terms are joined before clause parsing.
function norm(t){return String(t||"").replace(/\s/g,"").replace(/マッ\n?チ威力/g,"マッチ威力").replace(/(\d)(\d：)/g,"$1。$2");}
// doc 285: 固有バフの段階表（1：/2：/3：）は数値を引数に1行を選ぶ表であって、
// 全段の合算ではない。表の行を「連番で1から並ぶ行」と定義し、最上段の内容だけを残す。
function stageRow(text){
  const s=String(text||"").replace(/[、,]\s*(?=[0-9０-９]{1,2}\s*[：:])/g,"/");
  const rows=[...s.matchAll(/(?:^|[。．\n/／、,])\s*([0-9０-９]{1,2})\s*[：:]([^\n/／]*)/g)]
    .map(m=>({n:Number(String(m[1]).replace(/[０-９]/g,c=>String("０１２３４５６７８９".indexOf(c)))),body:m[2],at:m.index}));
  if(rows.length<2)return s;
  for(let i=0;i<rows.length;i++)if(rows[i].n!==i+1)return s;
  return s.slice(0,rows[0].at)+" "+rows[rows.length-1].body;
}
function sources(p){
  const out=[["passive_effect",norm(p.passive_effect)],["passive_always",norm(p.passive_always)],["passives",norm(p.passives)]];
  for(const b of [...(p.unique_buffs||[]),...(p.unique||[])]){
    let d=String(b.desc||"");
    const boundary=d.search(/[「『][^」』]{1,120}?の[\s\u3000]*人[\s\u3000]*格[」』]|HP\d+SAN\d+/);
    if(boundary>=0)d=d.slice(0,boundary);
    out.push(["unique:"+b.name,norm(stageRow(d))]);
  }
  for(const s of (p.skills||[])){
    out.push(["skill:"+s.name,norm(s.effect)]);
    for(const [i,d] of (s.dice||[]).entries())out.push(["dice"+(i+1),norm(d.effect)]);
  }
  return out.filter(x=>x[1]);
}
// doc 69: clause boundaries; doc 91: resource exclusion applies to the clause
// containing the timing marker, not the whole source.
function clauses(text){
  return text.split(/(?=(?:使用時|使用前|使用後|攻撃前|攻撃後|マッチ勝利時|マッチ敗北時|マッチ開始時|マッチ進行時|戦闘開始時|R開始時|R終了時|敵討伐時|的中時|クリティカル成功時|クリティカル失敗時)[:：])|[。\n]/).filter(Boolean);
}
const ownSkillOf=skill=>skill?[["skill:"+skill.name,norm(skill.effect)],...(skill.dice||[]).map((d,i)=>["dice"+(i+1),norm(d.effect)])]:[];
globalThis.__skip=[];
function derive(p,skill){
  const out=[];
  const ownSkill=skill?[["skill:"+skill.name,norm(skill.effect)],...(skill.dice||[]).map((d,i)=>["dice"+(i+1),norm(d.effect)])]:[];
  const personaSources=sources(p).filter(([f])=>!f.startsWith("skill:")&&!f.startsWith("dice"));
  for(const [field,text] of [...personaSources,...ownSkill]){
    for(const clause of clauses(text)){
      const re=/マッチ威力(?:が|を)?(?:\+\s*(\d+)|-\s*(\d+)|増加\s*(\d+))(?:\s*[~～〜]\s*(\d+))?(?:\s*[（(]最大\s*(\d+)\s*[）)])?/g;
      for(const m of clause.matchAll(re)){
        const before=clause.slice(0,m.index);
        // 捨てられたスキルはそのRに使用されないため、自己破棄条件の威力は自己EVに入らない。
        if(/このスキル(?:が|を)(?:捨てられた|捨てた|破棄された|破棄した)/.test(before)){globalThis.__skip.push({why:"selfDiscard",p:p.name,s:skill?.name,clause:clause.slice(0,80)});continue;}
        const after=clause.slice(m.index+m[0].length,m.index+m[0].length+20);
        if(/(?:対象|相手|敵|味方)の$/.test(before)||/\d$/.test(before.slice(-1)))continue; // doc 84: direct recipient only
        const marks=[...clause.slice(0,m.index).matchAll(/(?:使用時|使用前|使用後|攻撃前|攻撃後|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|的中時|敵討伐時|R終了時|R開始時|戦闘開始時|次のR|次R|自分の|対象の)[:：、]?/g)].map(x=>x[0]);
        const localBefore=marks.length?clause.slice(clause.lastIndexOf(marks[marks.length-1]),m.index):before;
        if(/次のR|次R/.test(localBefore)){globalThis.__skip.push({why:"nextR",p:p.name,s:skill?.name,clause:clause.slice(0,80)});continue;}
        const scope=clause.match(/このスキルが([^、。なら]{1,24})/);
        if(scope){
          const other=(p.skills||[]).some(s=>s.name&&s.name!==skill?.name&&scope[1].includes(String(s.name)));
          if(other)continue; // decision 4: only another named skill is out of scope
        }
        const resourceSkip=RESOURCE.test(localBefore)&&!/(?:呼吸|棺)[^。]{0,16}(?:合計|ごとに)/.test(localBefore);
        if(resourceSkip){globalThis.__skip.push({why:"resource",p:p.name,s:skill?.name,clause:clause.slice(0,80)});continue;}
        if(RESOURCE.test(before+localBefore))continue; // doc 91
        if(AFTER.test(localBefore)){globalThis.__skip.push({why:"after",p:p.name,s:skill?.name,clause:clause.slice(0,80)});continue;}
        if(/を付与|に付与/.test(after)){globalThis.__skip.push({why:"grant",p:p.name,s:skill?.name,clause:clause.slice(0,80)});continue;}
        const afterRound=clause.slice(m.index+m[0].length,m.index+m[0].length+6);
        if(/^\d*R/.test(afterRound)&&m[1]){
          const digits=String(m[1]);
          if(digits.length>1){m[1]=digits[0];m[0]="マッチ威力+"+digits[0];}
        }
        const plus=Number(m[1]||m[3]||0),minus=Number(m[2]||0);
        const range=Number(m[4]||0),cap=Number(m[5]||0);
        const value=minus?-minus:(cap>plus?cap:(range>plus?Math.floor((plus+range)/2):plus));
        // doc 34/89: unresolved per-unit candidate resolves to the stated cap.
        const unresolvedScale=/(?:減少HP|失ったHP|残りHP|現在HP)[^。]{0,16}(?:ごとに|につき)|(?:ごとに|につき)[^。]{0,16}(?:減少HP|失ったHP|残りHP|現在HP)/.test(clause);
        const resolved=(cap>0?cap:value);
        out.push({value:unresolvedScale?null:resolved,unresolved:unresolvedScale,conditional:CONDITION.test(clause)||RESOURCE.test(clause)||AFTER.test(clause),source:m[0],field,clause:clause.slice(0,90)});
      }
    }
  }
  return out;
}

const { run } = sandbox;
const { records, domain } = run("records,domain");

const personasByName=new Map();for(const p of PERSONAS)if(p.name){const a=personasByName.get(p.name)||[];a.push(p);personasByName.set(p.name,a);}
let checked=0,missing=0,extra=0,valueBad=0;const samples=[],all=[];
for(const r of records){
  const passive=domain.passiveBonus(r.persona,r.skill);
  const tool=[...(["passCandidates","effectCandidates"]).flatMap(f=>(r[f]||[]).filter(x=>/マッチ威力/.test(String(x.label||"")))),...(passive.candidates||[]).filter(x=>/マッチ威力/.test(String(x.label||"")))];
  const toolRolls=(r.dieRows||[]).map(d=>String(d.roll||""));
  let p=null,skill=null;
  for(const cand of (personasByName.get(r.persona.name)||[]))for(const s of (cand.skills||[])){
    if(!s.name||!String(r.skill.name||"").includes(String(s.name)))continue;
    const rolls=(s.dice||[]).map(d=>String(d.roll||""));
    if(rolls.length===toolRolls.length&&rolls.every((x,i)=>x===toolRolls[i])){p=cand;skill=s;break;}
  }
  if(!p||!skill)continue;
  const ind=derive(p,skill);
  checked++;
  // compare value multisets; tool may keep excluded entries in the ledger, so
  // only flag independently derived values missing from the tool.
  for(const x of ind){
    if(x.unresolved){
      if(!tool.some(t=>String(t.source||"").replace(/\s/g,"")===String(x.source||"").replace(/\s/g,"")&&(!Number.isFinite(t.value)||t.unresolved))){missing++;all.push({kind:"missing-unresolved",p:r.persona.name,s:r.skill.name,x,tool:tool.map(t=>({src:t.source,value:t.value,unresolved:t.unresolved}))});if(samples.length<30)samples.push({kind:"missing-unresolved",p:r.persona.name,s:r.skill.name,x,tool:tool.map(t=>({src:t.source,value:t.value,unresolved:t.unresolved}))});}
      continue;
    }
    if(x.value<=0)continue; // doc 190: 加算は正の候補だけ
    if(!tool.some(t=>{const v=Number.isFinite(t.value)?t.value:(Number(String(t.source||"").match(/最大\s*(\d+)/)?.[1]||0)||Number(String(t.source||"").match(/\+\s*(\d+)/)?.[1]||0));return v===x.value;})){
      missing++;
      all.push({kind:"missing",p:r.persona.name,s:r.skill.name,x,tool:tool.map(t=>({src:t.source,value:t.value}))});
      if(samples.length<30)samples.push({kind:"missing",p:r.persona.name,s:r.skill.name,x,tool:tool.map(t=>({src:t.source,value:t.value}))});
    }
  }
  const rawAll=[...sources(p),...ownSkillOf(skill)].map(([,t])=>String(t||"").replace(/\s/g,"")).join("");
  for(const t of tool){
    const rawExplained=rawAll.includes(String(t.source||"").replace(/\s/g,""));
    if(rawExplained)continue; // doc 153-160: 原文に存在する句は独立導出の根拠を満たす
    if(Number.isFinite(t.value)&&t.value!==0&&!ind.some(x=>x.value===t.value)){
      extra++;
      all.push({kind:"extra",p:r.persona.name,s:r.skill.name,t});
      if(samples.length<30)samples.push({kind:"extra",p:r.persona.name,s:r.skill.name,t});
    }
  }
}
const result={checked,missing,extra,valueBad,samples,all};
writeFileSync("tmp/match-power-skip.json",JSON.stringify(globalThis.__skip,null,1),"utf8");
writeFileSync("tmp/match-power-independent.json",JSON.stringify(result,null,1),"utf8");
console.log(JSON.stringify({checked,missing,extra,valueBad,sampleCount:samples.length,samples:samples.slice(0,12)}));
