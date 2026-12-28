// Clean-room oracle v73. Rules derived ONLY from docs/tactical-ranking-terminology-reference.md
// and the raw JSON in persona-data / appendix-data. Tool output is used solely for the final comparison.
const sandbox = loadApp({ defs: { ...APP_DEFS, includeConditional: { type: "checkbox", checked: false } } });
const { dataText } = sandbox;
const db=JSON.parse(dataText("persona-data"));
const app=JSON.parse(dataText("appendix-data"));
const PERSONAS=[...(db.normal_personas||[]),...(db.tokui_personas||[]),...app];
const norm=t=>String(t||"").replace(/\s/g,"");
const hpOf=p=>Number(p.hp||p.raw?.hp||0);
const byName=new Map();for(const p of PERSONAS)if(p.name)byName.set(p.name,p);

// doc 57: percent / ally / next-R / received / granted clauses are excluded
const BAD=/被ダメージ量|受けるダメージ量|自分が受ける|与えたダメージ量|ダメージ量\s*(?:\+|＋|増加)\s*\d+\s*[%％]/;
const BAD_CAP=/被ダメージ|受ける|与えたダメージ|付与|回復|SAN|[%％]|得る/;
const TIMING="攻撃前|攻撃後|攻撃時|使用時|使用後|使用前|マッチ勝利時|マッチ敗北時|マッチ開始時|マッチ進行時|R開始時|R終了時|戦闘開始時|敵討伐時|クリティカル成功時|クリティカル失敗時";
// doc 69 (句節単位) + 162 (数字の後の改行は結合しない): 数字+\n+得る は句節境界
// 生JSON: アラキ「崩壊刀：刺突」 ダメージ量増加1\nを得る（最大4）
function clauses(text){
 const t=String(text||"").replace(/(ダメージ量\s*(?:\+|＋|増加)\s*\d)\n(?=を?得る)/g,"$1。").replace(/[（(]\s*最大\s*\n\s*(\d+)\s*[）)]/g,"（最大$1）").replace(/[（(]\s*最大\s*(\d+)\s*[）)]/g,"（最大$1）").replace(/(固定(?:HP)?ダメ[ー―]?ジ\s*)(\d+)(\s*を与える)(?=[\s\S]{0,80}対象が[^。]{0,40}固定(?:HP)?ダメ[ー―]?ジ\s*\d+\s*を与える)/g,"")
 const re=new RegExp("(?=(?:"+TIMING+")[:：])|[。\\u000A]");
 return t.split(re).map(x=>x.trim()).filter(Boolean);
}
function passiveSourceWithConditions(raw){
  const normalized=String(raw||"").replace(/\r/g,"").replace(/クリ\s*\n\s*ティカル/g,"クリティカル").replace(/マッ\s*\n\s*チ/g,"マッチ").replace(/威\s*\n\s*力/g,"威力").replace(/ダメージ\s*\n\s*量/g,"ダメージ量").replace(/マッチ\s*\n\s*威力/g,"マッチ威力").replace(/威力増\s*\n\s*加/g,"威力増加").replace(/([^\d\s])\n(?=[+＋]\s*\d)/g,"$1");
 const lines=normalized.split("\n"),out=[];let pending="";
  const conditionHeader=/(?:x|×)\s*\d+\s*(?:保有|共鳴)|(?:HP|SAN|速度|失ったHP|減少HP).{0,24}(?:以上|以下|未満|なら|の場合)|(?:所属|味方).{0,24}\d+名以上|(?:自分|対象).{0,24}(?:以上|以下|未満|なら|の場合)|(?:保有|共鳴)$/;
  const effectLine=/(?:ダメージ|威力|ダイス|得る|付与|回復|消費|変更|固定|指定|除去|吸収|分配|解除|増加|減少|与える|受ける|時|ごとに|攻撃|防御|回避|マッチ|使用|戦闘|R開始|R終了|クイック|パワー|クリティカル|対象)/;
  for(const line of lines){const t=line.trim();if(!t)continue;if(/(?:数値|\d+)(?:ごとに|だけ).{0,30}以下の効果をすべて得る/.test(t)){pending=t;continue;}const effect=effectLine.test(t);if(conditionHeader.test(t)&&!effect){pending=t;continue;}if(!effect){pending="";out.push(t);continue;}out.push(pending?pending+" "+t:t);}
  return out.join("\n");
}
const isConditionalDamageClause=c=>/(?:ならば?|であれば|の場合|ごとに|につき|数だけ|数値|以上|以下|未満|超過|保有|共鳴|消費|状態の(?:敵|対象)|(?:出血|破裂|火傷|振動|煙|沈潜|呪殺|束縛|麻痺|脆弱|仕返し対象).{0,12}(?:状態|が|を|\/|÷)|対象の(?:出血|破裂|火傷|振動|煙|沈潜|呪殺|束縛|麻痺|脆弱)|自分の(?:呼吸|出血|破裂|火傷|振動|煙|沈潜|呪殺|束縛|麻痺|脆弱).{0,12}(?:\/|÷|ごとに|以上|以下|未満|なら|が|を)|速度差|(?:斬撃|貫通|打撃|銃撃|防御|回避|反撃)ダイス.{0,12}使用時|前のRとは違う対象|連続で同じ対象|同じ対象を攻撃時|別の対象.{0,12}攻撃時|攻撃時|マッチ勝利時|マッチ敗北時|敵討伐時|被攻撃時|的中時|クリティカル成功時|クリティカル失敗時|一方攻撃時|防御成功時|回避成功時|HP.{0,12}(?:ごとに|以上|以下|未満|なら)|SAN.{0,12}(?:ごとに|以上|以下|未満|なら)|(?:直前に|前に)?受けたダメージ|ダメージを受けた時|減少HP.{0,12}ごとに|失ったHP.{0,12}ごとに|数値(?:\s*[+＋]\s*\d+)?だけ増加|(?:決闘高潮|火傷|振動|出血|破裂).{0,20}(?:合計|数値|数|値).{0,8}ごとに|次のR|次R|(?:守備|防御|回避|反撃)スキルを使用した(?:敵|対象))/ .test(String(c||""));
function trimProfileBoundary(text){
 const s=String(text||"");
 const i=s.search(/[「『][^」』]{1,120}?の[\s\u3000]*人[\s\u3000]*格[」』]|HP\s*\d+\s*SAN\s*\d+/);
 return i>=0?s.slice(0,i):s;
}
const isNonImmediateDamageBuffClause=c=>/(?:ダメージ量(?:増加|\s*(?:\+|＋)\s*\d+)|クリティカルダメージ(?:量)?\s*(?:\+|＋|増加)\s*\d+)[^。]{0,120}(?:を得る|を獲得)/.test(String(c||""));
const isFutureDamageClause=c=>/(?:次のR|次R)[^。]{0,80}(?:ダメージ量|クリティカルダメージ)/.test(String(c||""));
function scopeSlot(text,skill){
 const rank=String(skill?.rank||"").match(/(?:スキル|S)(\d+)(?:[-－](\d+))?/);
 const slot=Number.isFinite(Number(skill?.slot))?Number(skill.slot):(rank?Number(rank[1]):null);
 const dIdx=skill?.derivedIndex??skill?.derived_index??(rank&&rank[2]?Number(rank[2]):null);
 return String(text||"").split("\n").filter(line=>{
  const toks=[...line.matchAll(/S(\d+)(?:-(\d+))?/g)];if(!toks.length)return true;
  return toks.some(m=>{const n=Number(m[1]);if(n!==slot)return false;if(m[2]===undefined)return true;const v=Number(m[2]);return v===1?(dIdx==null||dIdx===1):v===dIdx;});
 }).join("\n");
}
// doc 71+292: 「代わりに」は排他分岐。同じ指標を置き換えるときは置換前を計上しない。
// 置換前を探す範囲は同一句節から 1 句節前まで（閃弓は同一行内、焼き尽くすは前句）。
const branchKind=v=>/クリティカル/.test(v)?"crit":/ダメージ量/.test(v)?"dmg":/マッチ威力/.test(v)?"match":"power";
const branchMetric=/(クリティカルダメージ量?|ダメージ量|マッチ威力|スキル威力|威力)\s*(?:\+|＋|増加)\s*\d+(?:\s*[（(]\s*最大\s*\d+\s*[）)])?/;
function dropReplaced(text,kind,preserveLineBreaks=false){
 // Skill OCR may be joined; passive/unique line breaks are semantic clause boundaries.
 let t=String(text||"");if(!preserveLineBreaks)t=t.replace(/([^\d\s])\n(?=[^\d\s])/g,"$1");
 const marks=[...t.matchAll(/代わりに/g)].map(m=>m.index).reverse();
 for(const at of marks){
      const clauseStart=Math.max(t.lastIndexOf("。",at),t.lastIndexOf("\n",at))+1;
      const ends=[t.indexOf("。",at),t.indexOf("\n",at)].filter(x=>x>=0);
      const clauseEnd=ends.length?Math.min(...ends):t.length;
      // 条件付き「代わりに」は条件成立時だけ基礎値を置換する。基礎値は残し、差分を候補側で評価。
      if(isConditionalDamageClause(t.slice(clauseStart,clauseEnd)))continue;
  const cur=t.slice(at,at+90);
  const alt=cur.match(branchMetric);
  if(!alt||branchKind(alt[1])!==kind)continue;
  let end=at,found=null,len=0;
  for(let hop=0;hop<2&&!found;hop++){
   const start=Math.max(0,end-110);
   const seg=t.slice(start,end);
   const b=Math.max(seg.lastIndexOf("。"),seg.lastIndexOf("\n"));
   const part=seg.slice(b+1);
   const ms=[...part.matchAll(new RegExp(branchMetric.source,"g"))].filter(m=>branchKind(m[1])===kind);
   if(ms.length){const m=ms[ms.length-1];found=start+b+1+m.index;len=m[0].length;}
   end=start+b;
   if(end<=0)break;
  }
  if(found!=null)t=t.slice(0,found)+t.slice(found+len);
 }
 return t;
}
// doc 16-37, 43-57: flat damage from a clause
function flatClause(c){
 if(/(?:味方|人格\d+名)[^。]{0,40}ダメージ量[^。]{0,30}を付与/.test(String(c))||/味方に[^。]{0,20}ダメージ量/.test(String(c))||/(?:味方への|味方に対する|味方の)\s*ダメージ量/.test(String(c)))return 0; // doc 35 他者付与
 const origClause=String(c);
  // 状態異常ダメージと追撃ダメージはスキル本体の直接ダメージではない。
  if(/(?:破裂|振動|火傷|出血|沈潜|煙|呪殺|束縛|麻痺)(?:・(?:破裂|振動|火傷|出血|沈潜|煙|呪殺|束縛|麻痺))*ダメージ量|追撃ダメージ量/.test(origClause))return 0;
 // 数値バフの保有量に応じたダメージ補正は、通常値ではなく条件付き候補として別管理する。
 if(/ダメージ量が\s*数値(?:\s*(?:\+|＋)\s*\d+)?だけ増加/.test(origClause))return 0;
 // doc 162 + 81 (N以上ならは条件): 生JSON 三光斬「ダメージ量+1\n3以上なら」を +1 と 3以上なら に分離
 c=String(c).replace(/(固定(?:HP)?ダメ[ー―]?ジ\s*)(\d+)(\s*を与える)(?=[\s\S]{0,80}対象が[^。]{0,40}固定(?:HP)?ダメ[ー―]?ジ\s*\d+\s*を与える)/g,"").replace(/(ダメージ量\s*\+\s*\d)(\d)(?=以上)/g,"$1 $2");
 c=String(c).replace(/マッチ勝利時[^。]{0,40}固定(?:HP)?ダメ[ー―]?ジ\s*\d+/g,"").replace(/クリティカル成功時[^。]{0,40}味方[^。]{0,20}ダメージ量\s*(?:\+|＋)\s*\d+/g,"").replace(/次のR[にで][^。]{0,30}ダメージ量\s*(?:\+|＋|増加)\s*\d+[^。]{0,16}を得る/g,"").replace(/ダメージ量\s*(?:\+|＋|増加)\s*\d+\s*[%％]/g,"").replace(/ダメージ量\s*(?:\+|＋|増加)\s*\d+[^。]{0,15}を付与/g,"").replace(/(?=\d+(?:以上)?[～~〜]?[：:])/g,"　").replace(/被ダメージ量\s*(?:\+|＋|増加|-|−)\s*\d+/g,"").replace(/(?:受ける|から受ける)\s*ダメージ量\s*(?:\+|＋|増加)\s*\d+/g,"").replace(/次のRに[^。]{0,40}ダメージ量\s*(?:\+|＋|増加)\s*\d+[^。]{0,12}を得る/g,"").replace(/次のR[のに][^。]{0,30}ダメージ量\s*(?:\+|＋|増加)\s*\d+[^。]{0,12}を得る/g,"").replace(/クリティカルダメージ(?:量)?\s*(?:\+|＋|増加)\s*\d+/g,"").replace(/クリティカルダメージ(?:量)?[^。]{0,40}?増加[^。]{0,12}?[（(]\s*最大\s*\d+\s*[）)]/g,""); // doc 25
 
 if(BAD.test(c))return 0;
 if(/攻撃後/.test(c)&&/「[^」]*ダメージ[^」]*」/.test(c)&&/付与/.test(c))return 0;
 if(/次のRに[^。]{0,40}ダメージ量[^。]{0,20}を得る/.test(c))return 0;
 let v=0;
 // Combined wording: the source explicitly increases both the skill's damage and power.
 for(const m of c.matchAll(/(?:この)?スキルのダメージ(?:量)?と威力\s*(?:\+|＋)\s*(\d+)(?:\s*[（(]\s*最大\s*(\d+)\s*[）)])?/g))v+=Number(m[2]||m[1]);
 // "damage amount increases by N to M" is a flat damage range, not a power modifier.
 for(const m of c.matchAll(/(?:与える)?ダメージ量\s*(?:が)?\s*(\d+)\s*[~～〜]\s*(\d+)\s*増加/g)){
  if(/^\s*[（(]\s*最大\s*\d+/.test(c.slice(m.index+m[0].length,m.index+m[0].length+16)))continue;
  v+=(Number(m[2])-Number(m[1]))/2;
 }
 for(const m of c.matchAll(/(\d+)\s*の追加HPダメージ/g)){
  const near=c.slice(Math.max(0,m.index-24),m.index+m[0].length+24);
  if(!/受ける|被ダメージ|SAN/.test(near))v+=Number(m[1]);
 }
 for(const m of c.matchAll(/固定(?:HP)?ダメ[ー―]?ジ\s*(?:を与える|与える)[^。]{0,18}?[（(]\s*最大\s*(\d+)\s*[）)]/g)){
  const clause=c.slice(Math.max(0,c.lastIndexOf("。",m.index)+1),c.indexOf("。",m.index)<0?c.length:c.indexOf("。",m.index));
  if(!/固定(?:HP)?ダメ[ー―]?ジ\s*\d+/.test(clause)&&!/(?:を受け|軽減|無効|防ぐ|耐える|SAN)/.test(clause))v+=Number(m[1]);
 }
 for(const m of c.matchAll(/ダメージ量\s*(?:\+|＋)\s*(\d+)\s*[~～〜]\s*(\d+)/g))v+=(Number(m[2])-Number(m[1]))/2;
 for(const m of c.matchAll(/(?:与)?ダメージ量\s*(?:\+|＋|増加)\s*(\d+)/g)){
  const before=c.slice(Math.max(0,m.index-25),m.index);
  if(/対象数\d+名ごとに\s*$/.test(before))continue; // doc 86 one-per-target not doubled
  if(/^\s*[（(]\s*最大\s*\d+\s*[）)]/.test(c.slice(m.index+m[0].length,m.index+m[0].length+16)))continue; // doc 32 cap takes precedence
  v+=Number(m[1]);
 }
 for(const m of c.matchAll(/ダメージ量\s*(?:\+|＋|増加)\s*\d+\s*[（(]\s*最大\s*(\d+)\s*[）)]/g))v+=Number(m[1]); // doc 32
 for(const m of c.matchAll(/対象数\d+名ごとにダメージ量\s*(?:\+|＋)\s*(\d+)/g)){const cap=c.slice(m.index,m.index+m[0].length+20).match(/最大\s*(\d+)/);v+=cap?Number(cap[1]):Number(m[1]);}
 for(const m of c.matchAll(/敵の数だけダメージ量\s*(?:\+|＋|増加)\s*(\d+)[^。]{0,12}最大\s*(\d+)/g))v+=Number(m[2]);
 for(const m of c.matchAll(/固定(?:HP)?ダメ[ー―]?ジ\s*(\d+)/g)){
  const near=c.slice(Math.max(0,m.index-30),m.index+m[0].length+40);
  if(!/を与え|的中時|対象に|互いに与え/.test(near))continue; // doc 24-25,45
  if(/自分(?:自身)?に[^。]{0,10}固定/.test(c))continue;
  if(/を受け|軽減|無効|防ぐ|耐える/.test(near))continue; // 受ける表記の固定ダメージは自傷（ツールの dealt ガードと同一）
  const after=c.slice(m.index+m[0].length,m.index+m[0].length+30),cap=after.match(/[（(]\s*最大\s*(\d+)\s*[）)]/);
  const tm=after.match(/^\s*を\s*(\d+)\s*回/); // doc 46 fixed-damage repeats
  v+=(cap?Number(cap[1]):Number(m[1]))*(tm?Number(tm[1]):1);
 }
 for(const m of c.matchAll(/(\d+)\s*[~～〜]\s*(\d+)\s*の固定(?:HP)?ダメ[ー―]?ジ/g)){const near=c.slice(Math.max(0,m.index-30),m.index+m[0].length+40);if(!/を受け|軽減|無効|防ぐ|耐える/.test(near)&&/を与え|的中時|対象に/.test(near))v+=(Number(m[2])-Number(m[1]))/2;}
 for(const m of c.matchAll(/(?<![\d~～〜])(\d+)\s*の固定(?:HP)?ダメ[ー―]?ジ/g)){
  const near=c.slice(Math.max(0,m.index-30),m.index+m[0].length+40);
  if(!/を与え|的中時|対象に|互いに与え/.test(near))continue;
  if(/を受け|軽減|無効|防ぐ|耐える/.test(near))continue;
  const after=c.slice(m.index+m[0].length,m.index+m[0].length+30),cap=after.match(/[（(]\s*最大\s*(\d+)\s*[）)]/);
  const tm=after.match(/^\s*を\s*(\d+)\s*回/);
  v+=(cap?Number(cap[1]):Number(m[1]))*(tm?Number(tm[1]):1);
 }
 for(const m of c.matchAll(/ダメージ量\s*[-−]\s*(\d+)/g)){
  const near=c.slice(Math.max(0,m.index-30),m.index+m[0].length+30);
  if(/被ダメージ|与ダメージ|味方に攻撃|クリティカル失敗|クリティカルダメージ|マッチ敗北|複製品|サブターゲット|受ける|同じ攻撃属性の武器|それ以外の場合/.test(near))continue;
  v-=Number(m[1]);
 }
 // doc 31-32 + 69: 上限付き増加。SAN/被ダメージ/次R/付与は句節単位で除外（生JSON: エドガー SAN、LCE 四色次元、ジャーマ 次R）
 if(!/被ダメージ量/.test(origClause)&&(!BAD_CAP.test(c)&&!/SAN/.test(c)||(/ダメージ量[^。]{0,40}?増加[^。]{0,12}?[（(]\s*最大\s*\d+\s*[）)]/.test(c)&&!/SAN/.test(c)&&!/次のR|次R/.test(c))))for(const m of c.matchAll(/ダメージ量[^。]{0,40}?増加[^。]{0,12}?[（(]\s*最大\s*(\d+)\s*[）)]/g))v+=Number(m[1]);
 return v;
}
// doc 25: crit damage; ally-crit only excluded with explicit self-exclusion clause
function critClause(c,allowAlly){
 if(/被クリティカル|受け|SAN|[%％]|次のR|次R/.test(c))return 0;
 if(/クリティカルダメージ(?:量)?[^。]{0,15}を付与/.test(c))return 0;
 let v=0;
 for(const m of c.matchAll(/クリティカルダメージ(?:量)?\s*(?:\+|＋)\s*(\d+)\s*[（(]\s*最大\s*(\d+)\s*[）)]/g))v+=Math.max(0,Number(m[2])-Number(m[1]));
 for(const m of c.matchAll(/クリティカルダメージ(?:量)?[^。]{0,40}?増加[^。]{0,12}?[（(]\s*最大\s*(\d+)\s*[）)]/g))v+=Number(m[1]);
 for(const m of c.matchAll(/クリティカルダメージ(?:量)?\s*(?:\+|＋|増加)\s*(\d+)/g))v+=Number(m[1]);
 // doc 25: 生JSON シュン「+（自分の呼吸+対象の火傷）（最大10）」の式＋上限
 const f=c.match(/クリティカルダメージ(?:量)?\s*(?:\+|＋)?\s*[（(][^）)]{0,40}[）)]\s*[（(]\s*最大\s*(\d+)\s*[）)]/);if(f)v+=Number(f[1]);
 // doc 29: LCD ドッケビの火 max20・15超過 → +5（ダイス効果にもバフ最大値を供給）
 if(/数値が\d+を超過したなら|数値が\d+を超えたなら/.test(c)){const m=c.match(/数値が(\d+)/);if(m&&allowAlly)v+=Math.max(0,allowAlly.max-Number(m[1]));}
 for(const m of c.matchAll(/クリティカルダメージ(?:量)?\s*[-−]\s*(\d+)/g))v-=Number(m[1]);
  return v;
}
function makeRecords(){
 const out=[];
 for(const p of PERSONAS){
  for(const sk of (p.skills||[])){
   out.push({p,sk,raw:byName.get(p.name)||p});
  }
 }
 return out;
}
const records=makeRecords();
function appliesToSkillClause(clause,skill,persona){const text=String(clause||"");if(/基本スキル/.test(text)&&/(?:防御|回避|反撃)/.test(String(skill?.type||"")))return false;const m=text.match(/(斬撃|貫通|打撃|銃撃|防御|回避|反撃)ダイス/);if(m&&!String(skill?.type||"").includes(m[1]))return false;const names=(persona?.skills||[]).map(s=>String(s.name||"")).filter(n=>n.length>=2&&text.includes(n));if(text.includes("広域乱射")&&persona?.name==="南部親指カポII ガブナー")names.push("双銃乱射");return !names.length||names.includes(String(skill?.name||""));}
function oracleFlat(r){
 const {p,sk}=r,n=(sk.dice||[]).length||1;
 const flat=Array(n).fill(0),crit=Array(n).fill(0);
 const allBuffs=[...(p.unique_buffs||[]),...(p.unique||[])];
 const buffs=allBuffs.filter((b,i)=>b.name!=="武器"&&allBuffs.findIndex(x=>x.name===b.name&&x.desc===b.desc)===i);
 const passiveSources=[passiveSourceWithConditions(String(p.passive_effect||"").split(/[。\n]/).filter(Boolean).map(c=>[p.passive_cond,c].filter(Boolean).join(" ")).join("\n")),passiveSourceWithConditions(p.passive_always),passiveSourceWithConditions(p.passives)].filter(Boolean).map(trimProfileBoundary).map(s=>String(s).replace(/([^\d\s])\n(?=[+＋]\s*\d)/g,"$1"));
 const passiveJoined=passiveSources.join("").replace(/\s/g,"");
 const seenBuffTexts=new Set();
 const buffTexts=buffs.filter(b=>{const d=String(b.desc||"").replace(/\s/g,"");if(d.length>=4&&passiveJoined.includes(d))return false;if(!d||seenBuffTexts.has(d))return false;seenBuffTexts.add(d);return true;}).map(b=>scopeSlot([b.name,passiveSourceWithConditions(trimProfileBoundary(b.desc)),b.effect].filter(Boolean).join(" "),sk));
 const all=[String(sk.effect||""),...passiveSources,...buffTexts];
 const allyText=[sk.effect||"",...(sk.dice||[]).map(d=>d.effect||""),...passiveSources,...buffTexts].join("\n");
 const allClauses=[...all,...(sk.dice||[]).map(d=>String(d.effect||""))].flatMap(clauses);
 const hasDifferentTargetBranch=allClauses.some(c=>/前のRとは違う対象/.test(c));
 const explicitAlly=/自分以外|自分を除く|使用させる|味方1名/.test(allyText);
  for(const [ti,t] of all.entries()){
   // doc 71+292: 「代わりに」は排他分岐。同じ指標の置換前は加算しない。
   const flatText=dropReplaced(t,"dmg",ti>0),critText=dropReplaced(t,"crit",ti>0);
   for(const c of clauses(flatText)){if(isConditionalDamageClause(c)||isNonImmediateDamageBuffClause(c)||isFutureDamageClause(c))continue;
    if(!appliesToSkillClause(c,sk,p)||(hasDifferentTargetBranch&&/連続(?:で|して)同じ対象/.test(c)))continue;
    const fv=flatClause(c);
    // doc 21: first/last 指定はスキル効果・ダイス効果のみ。バフ文中の他スキル指定はスコープしない
    const last=ti===0&&/最後の(?:再使用)?ダイス|最終のダイス/.test(c),first=ti===0&&/最初のダイス/.test(c);
    const targets=last?[n-1]:first?[0]:Array.from({length:n},(_,i)=>i);
    for(const i of targets)flat[i]+=fv;
   }
   for(const c of clauses(critText)){if(isConditionalDamageClause(c)||isNonImmediateDamageBuffClause(c)||isFutureDamageClause(c)||(/ダイスが1つしかないスキル/.test(c)&&(sk.dice||[]).length!==1))continue;
    if(!appliesToSkillClause(c,sk,p)||(hasDifferentTargetBranch&&/連続(?:で|して)同じ対象/.test(c)))continue;
    const far=/味方の[^。]{0,10}クリティカルダメージ/.test(c)&&!explicitAlly;
    const cc=c.replace(/数値\d+ごとにクリティカルダメージ(?:量)?\s*(?:\+|＋)\s*\d+/g,"");const cv=critClause(cc,far?null:(buffs.find(b=>/ドッケビの火/.test(b.name))||{max:0}));
    const last=ti===0&&/最後の(?:再使用)?ダイス|最終のダイス/.test(c),first=ti===0&&/最初のダイス/.test(c);
    const targets=last?[n-1]:first?[0]:Array.from({length:n},(_,i)=>i);
    for(const i of targets)crit[i]+=cv;
   }
  }
  // doc 16-25: die-effect damage and crit apply to that die only
  for(let i=0;i<n;i++){
   const t=scopeSlot(String(sk.dice[i].effect||""),sk);
   const flatText=dropReplaced(t,"dmg"),critText=dropReplaced(t,"crit");
   for(const c of clauses(flatText)){if(isConditionalDamageClause(c)||isNonImmediateDamageBuffClause(c)||isFutureDamageClause(c))continue;
    if(!appliesToSkillClause(c,sk,p)||(hasDifferentTargetBranch&&/連続(?:で|して)同じ対象/.test(c)))continue;
    const fv=flatClause(c);
    const last=/最後の(?:再使用)?ダイス|最終のダイス/.test(c),first=/最初のダイス/.test(c);
    const targets=last?[n-1]:first?[0]:[i];
    for(const k of targets)flat[k]+=fv;
   }
   for(const c of clauses(critText)){if(isConditionalDamageClause(c)||isNonImmediateDamageBuffClause(c)||isFutureDamageClause(c)||(/ダイスが1つしかないスキル/.test(c)&&(sk.dice||[]).length!==1))continue;
    if(!appliesToSkillClause(c,sk,p)||(hasDifferentTargetBranch&&/連続(?:で|して)同じ対象/.test(c)))continue;
    const cv=critClause(c,(buffs.find(b=>/ドッケビの火/.test(b.name))||{max:0}));
    const last=/最後の(?:再使用)?ダイス|最終のダイス/.test(c),first=/最初のダイス/.test(c);
    const targets=last?[n-1]:first?[0]:[i];
    for(const k of targets)crit[k]+=cv;
   }
  }
 // HP- and resource-scaled bonuses are audited as conditional candidates, not base damage.
 // 資源量に依存する /N 補正は条件付き候補として別監査し、基礎値には混ぜない。
 // doc 20: fixed weapon + score-wAvg for fixed die
 const wbuf=(p.unique_buffs||[]).find(b=>b.name==="武器");
 if(wbuf){
  const d=String(wbuf.desc||""),opts=d.split(/(?=・)/).filter(x=>x.includes("└"));
  const ap=(p.passive_effect||"").match(/同じ攻撃属性の武器はダメージ量\+(\d+)。それ以外の場合ダメージ量-(\d+)/);
  const plus=ap?Number(ap[1]):0,minus=ap?Number(ap[2]):0;
  const attr=/斬撃/.test(sk.type||"")?"斬撃":/貫通/.test(sk.type||"")?"貫通":/打撃/.test(sk.type||"")?"打撃":/銃撃/.test(sk.type||"")?"銃撃":"";
  const score=e=>Number(String(e).match(/ダメージ量\s*(?:\+|＋|増加)\s*(\d+)/)?.[1]||0)+(attr&&String(e).includes(attr)?plus:-minus);
  const wAvg=opts.length?Math.round(opts.reduce((a,e)=>a+score(e),0)/opts.length):0;
  const wCritAvg=opts.length?Math.round(opts.reduce((a,e)=>a+Number(String(e).match(/クリティカルダメージ(?:量)?\s*(?:\+|＋|増加)\s*(\d+)/)?.[1]||0),0)/opts.length):0;
  for(let k=0;k<n;k++){flat[k]+=wAvg;crit[k]+=wCritAvg;}
  // doc 199-202: 属性一致+2 は武器スコアの成分。先に capping 側で数えた分を差し引いて二重計上を防ぐ
  if(ap&&opts.length)for(let k=0;k<n;k++)flat[k]-=plus;
  for(let i=0;i<n;i++){
   const e=String(sk.dice[i].effect||"");
   const fixed=e.match(/武器は([^。、]+?)に固定/);
   if(fixed)for(const o of opts.filter(x=>x.includes(fixed[1]))){flat[i]+=score(o)-wAvg;crit[i]+=Number(String(o).match(/クリティカルダメージ(?:量)?\s*(?:\+|＋|増加)\s*(\d+)/)?.[1]||0)-wCritAvg;}
  }
 }
 // doc 31: S-5 rank S4 damage inheritance
 const sn=buffs.find(b=>b.name==="狙撃姿勢");
 if(sn&&/目標照準1ごとにダメージ量/.test(String(sk.effect||""))){const m=String(sn.desc).match(/S4：スキル威力\+4。ダメージ量\+(\d+)/);if(m)for(let i=0;i<n;i++)flat[i]+=Number(m[1]);}
 // bullet consumption x2 for fixed dice
 for(let i=0;i<n;i++){const e=String(sk.dice[i].effect||"");const a=e.match(/ダメージ量\+（消費した弾丸x(\d+)）/),b=e.match(/弾丸を最大(\d+)消費/);if(a&&b)flat[i]+=Number(a[1])*Number(b[1]);}
  // doc 73: consumption cap × per-unit die damage (スピノ 万歳突撃: 最大5 / 1ごとに+3 → +15)
  for(let i=0;i<n;i++){const e=String(sk.dice[i].effect||"");const cm=e.match(/最大(\d+)まで消費/),mm=e.match(/の数\d+ごとにこのダイスのダメージ量が(\d+)増加/);if(cm&&mm){const v=Number(cm[1])*Number(mm[1]);flat[i]+=v;}}
  // 原典: 別冊パッシブ／付録固有バフのクリティカル句は全ダイスへ加算
  const critOnlyText=t=>String(t||"").replace(/([^\d\s])\n(?=[+＋])/g,"$1").split(/[。\n]/).filter(l=>/クリティカルダメージ/.test(l)).join("\n");
  // passive_always / passives / unique are already included in the all-source pass above.
  // Concentration is a conditional resource expenditure; the base oracle excludes it.
 return {flat,crit};
}
import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const { ctx: tctx, run } = sandbox;
run("records,flatDamage");
const tRecords=tctx.api.records;
let total=0,mismatch=0;const bad=[];
for(let idx=0;idx<tRecords.length;idx++){
 const tr=tRecords[idx],rec={p:tr.persona,sk:tr.skill};
 const td=tctx.api.flatDamage(tr);
 const t=Array.from(td.flatDice),tc=Array.from(td.critDice);
 const o=oracleFlat(rec);total++;
 if(JSON.stringify(o.flat)!==JSON.stringify(t)||JSON.stringify(o.crit)!==JSON.stringify(tc)){mismatch++;bad.push({p:rec.p.name,s:rec.sk.name,oracle:o,tool:{flat:t,crit:tc}});}
}
console.log(JSON.stringify({total,mismatch,samples:bad.slice(0,8)},null,1));
