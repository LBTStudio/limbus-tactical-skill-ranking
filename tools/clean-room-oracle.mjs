// Clean-room oracle v73. Rules derived ONLY from docs/tactical-ranking-terminology-reference.md
// and the raw JSON in persona-data / appendix-data. Tool output is used solely for the final comparison.
const sandbox = loadApp({ defs: APP_DEFS });
const { dataText } = sandbox;
const db=JSON.parse(dataText("persona-data"));
const app=JSON.parse(dataText("appendix-data"));
const PERSONAS=[...(db.normal_personas||[]),...(db.tokui_personas||[]),...app];
const norm=t=>String(t||"").replace(/\s/g,"");
const hpOf=p=>Number(p.hp||p.raw?.hp||0);
// Independent pre-attack resource supply resolver (raw source only).
// Resource maxima cap actual stacks; they do not create stacks by themselves.
function suppliedResource(p,sk,name){
 const clean=String(name||"").trim();if(!clean)return 0;
 const esc=clean.replace(/[.*+?^${}()|[\]\\]/g,"\\const hpOf=p=>Number(p.hp||p.raw?.hp||0);");
 const loose=[...clean].map(ch=>ch.replace(/[.*+?^${}()|[\]\\]/g,"\\const hpOf=p=>Number(p.hp||p.raw?.hp||0);")).join("\\s*");
 const grant=new RegExp("(?:"+loose+")\\s*(\\d+)\\s*を得(?:る|て)|(?:"+loose+")を\\s*(\\d+)\\s*(?:得る|得て|回復)|(?:"+loose+")\\s*(\\d+)\\s*回復","g");
 const sources=[
  [p.passive_effect||"","passive"],[p.passive_always||"","passive"],[p.passives||"","passive"],
  ...[...(p.unique_buffs||[]),...(p.unique||[])].map(b=>[b.desc||b.effect||"","passive"]),
  [sk.effect||"","skill"]
 ];
 let total=0;
 for(const [raw,mode] of sources){
  const text=String(raw||"");
  for(const m of text.matchAll(grant)){
   const at=m.index;
   const start=Math.max(text.lastIndexOf("。",at-1),text.lastIndexOf("\\n",at-1))+1;
   const before=text.slice(start,at);
   const lookback=text.slice(Math.max(0,at-120),at);
   const timings=[...lookback.matchAll(/戦闘開始時|舞台開始時|R開始時|R終了時|使用前|使用時|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|攻撃前|攻撃後|攻撃時|的中時|過半数的中時|敵討伐時|被攻撃時|相殺時|クリティカル/g)];
   const timing=timings.length?lookback.slice(timings[timings.length-1].index):before;
   if(/次のR|次R/.test(timing))continue;
   if(/マッチ勝利時|マッチ敗北時|攻撃後|攻撃時|的中時|過半数的中時|敵討伐時|被攻撃時|相殺時|クリティカル|R終了時/.test(timing))continue;
   if(/(?:味方|対象|敵|相手|前方|後方|両隣)に/.test(before)&&!/(?:自分|自身|本人)に/.test(before))continue;
   if(/自分を含めて|生存している|編成|人数|同じ所属/.test(before))continue;
   const timely=mode==="skill"
    ?/(?:使用前|使用時|マッチ開始時|マッチ進行時)/.test(timing)
    :/(?:戦闘開始時|舞台開始時|R開始時)/.test(timing)||/(?:なら|ならば|であれば|の場合|保有|共鳴)/.test(before);
   if(!timely)continue;
   total+=Number(m[1]||m[2]||m[3]||0);
  }
 }
 if(clean==="弾丸"&&Number(p.bullets)>0)total+=Number(p.bullets);
 const maxima=PERSONAS.flatMap(record=>[...(record.unique_buffs||[]),...(record.unique||[])])
  .filter(b=>String(b.name||"")===clean).map(b=>Number(b.max)).filter(n=>Number.isFinite(n)&&n>0);
 return maxima.length?Math.min(total,Math.min(...maxima)):total;
}

const byName=new Map();for(const p of PERSONAS)if(p.name)byName.set(p.name,p);

// doc 57: percent / ally / next-R / received / granted clauses are excluded
const BAD=/被ダメージ量|受けるダメージ量|自分が受ける|与えたダメージ量|ダメージ量\s*(?:\+|＋|増加)\s*\d+\s*[%％]/;
const BAD_CAP=/被ダメージ|受ける|与えたダメージ|付与|回復|SAN|[%％]|得る/;
const TIMING="過半数的中時|再使用的中時|クリティカル的中時|一方攻撃時|的中時|攻撃前|攻撃後|攻撃時|使用時|使用後|使用前|マッチ勝利時|マッチ敗北時|マッチ開始時|マッチ進行時|R開始時|R終了時|戦闘開始時|敵討伐時|クリティカル成功時|クリティカル失敗時";
// doc 69 (句節単位) + 162 (数字の後の改行は結合しない): 数字+\n+得る は句節境界
// 生JSON: アラキ「崩壊刀：刺突」 ダメージ量増加1\nを得る（最大4）
function clauses(text){
 const t=String(text||"").replace(/(ダメージ量\s*(?:\+|＋|増加)\s*\d)\n(?=を?得る)/g,"$1。").replace(/\n/g,"").replace(/[（(]\s*最大\s*\n\s*(\d+)\s*[）)]/g,"（最大$1）").replace(/[（(]\s*最大\s*(\d+)\s*[）)]/g,"（最大$1）").replace(/(固定(?:HP)?ダメ[ー―]?ジ\s*)(\d+)(\s*を与える)(?=[\s\S]{0,80}対象が[^。]{0,40}固定(?:HP)?ダメ[ー―]?ジ\s*\d+\s*を与える)/g,"")
 const re=new RegExp("(?<!一方)(?<!再使用)(?<!クリティカル)(?<!過半数)(?<!マッチ勝利)(?<!マッチ敗北)(?=(?:"+TIMING+")[:：])|[。\\u000A]");
 return t.split(re).map(x=>x.trim()).filter(Boolean);
}
function scopeSlot(text,skill){
 const slot=skill?.slot,dIdx=skill?.derivedIndex??null;
 return String(text||"").split("\n").filter(line=>{
  const toks=[...line.matchAll(/S(\d+)(?:-(\d+))?/g)];if(!toks.length)return true;
  return toks.some(m=>{const n=Number(m[1]);if(n!==slot)return false;if(m[2]===undefined)return true;const v=Number(m[2]);return v===1?(dIdx==null||dIdx===1):v===dIdx;});
 }).join("\n");
}
// doc 71+292: 「代わりに」は排他分岐。同じ指標を置き換えるときは置換前を計上しない。
// 置換前を探す範囲は同一句節から 1 句節前まで（閃弓は同一行内、焼き尽くすは前句）。
const branchKind=v=>/クリティカル/.test(v)?"crit":/ダメージ量/.test(v)?"dmg":/マッチ威力/.test(v)?"match":"power";
const branchMetric=/(クリティカルダメージ量?|ダメージ量|マッチ威力|スキル威力|威力)\s*(?:\+|＋|増加)\s*\d+(?:\s*[（(]\s*最大\s*\d+\s*[）)])?/;
function dropReplaced(text,kind){
 // tool の norm と同じ結合（数字の前の改行は残す）
 let t=String(text||"").replace(/([^\d\s])\n(?=[^\d\s])/g,"$1");
 const marks=[...t.matchAll(/代わりに/g)].map(m=>m.index).reverse();
 for(const at of marks){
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
function hasNonAutomaticDamageCondition(text,allowSimpleOnHit=false,previous=""){
  const raw=[String(previous||""),String(text||"")].filter(Boolean).join(" ");
  const source=raw.replace(/(?:自分が)?クリティカル成功時/g,"");
  const simpleOnHit=/(?:的中時|クリティカル的中時)/.test(source)&&
   !/(?:次のR|次R|マッチ勝利|マッチ敗北|敵討伐|過半数|再使用|一方攻撃|攻撃後|R終了|ターン終了|相殺|被攻撃|死亡|退却|消費|減少したHP|なら|ならば|場合|未満|以上|以下|ごと|につき|対象の|敵の|状態|保有|共鳴)/.test(source);
  const checked=allowSimpleOnHit&&simpleOnHit?source.replace(/(?:的中時|クリティカル的中時)/g,""):source;
  return /(?:なら|ならば|の場合|であれば|あれば|なければ|ごとに|につき|数値|敵の数だけ|(?:対象の)?(?:火傷|出血|破裂|沈潜|振動|束縛|呪い|脆弱|麻痺|恐慌)の数だけ|対象数\d+名ごと|前のRとは違う対象|連続で同じ対象|再使用的中時|敵討伐時|マッチ勝利時|マッチ敗北時|マッチ勝利的中時|過半数的中時|攻撃後|R終了時|次のR|次R|状態|保有|共鳴|次の(?:再使用)?ダイス|一方攻撃時|土気低下効果|消費|(?:減少したHP|失ったHP)\s*(?:\x2f|\d+\s*ごとに)|対象の(?:火傷|出血|破裂|沈潜|振動|束縛|呪い|脆弱|麻痺|恐慌)\s*\x2f|÷\s*\d+だけ|\d+\s*[〜～~]\s*[：:])/.test(checked);
}
function flatClause(c,previous=""){
 if(/(?:味方|人格\d+名)[^。]{0,40}ダメージ量[^。]{0,30}を付与/.test(String(c))||/味方に[^。]{0,20}ダメージ量/.test(String(c))||/味方のダメージ量/.test(String(c)))return 0; // doc 35 他者付与
 const origClause=String(c);
 if(/(?:被ダメージ|受けるダメージ|から受けるダメージ)/.test(origClause))return 0;
 const supportedDynamicDirectDamage=/(?:自分の(?:火傷|出血|破裂|沈潜|振動|束縛|呪い|脆弱|麻痺|恐慌)\\s*\\d+\\s*ごとに(?:最後の|最終)ダイスのダメージ量|(?:対象の)?破裂の数だけダメージ量増加|自分の速度が対象より高いなら[\\s\\S]{0,160}ダメージ量増加|(?:自分の)?失ったHP\\s*\\d+\\s*ごとに(?:与)?ダメージ量|援護攻撃を\\s*\\d+\\s*回行う時[\\s\\S]{0,160}固定HPダメ[ー―]?ジ\\s*\\d+を与える)/.test(origClause);
 if(hasNonAutomaticDamageCondition(origClause,true,previous)&&!supportedDynamicDirectDamage)return 0; // supported formulas are checked at their explicit cap

 // doc 162 + 81 (N以上ならは条件): 生JSON 三光斬「ダメージ量+1\n3以上なら」を +1 と 3以上なら に分離
 c=String(c).replace(/(固定(?:HP)?ダメ[ー―]?ジ\s*)(\d+)(\s*を与える)(?=[\s\S]{0,80}対象が[^。]{0,40}固定(?:HP)?ダメ[ー―]?ジ\s*\d+\s*を与える)/g,"").replace(/(ダメージ量\s*\+\s*\d)(\d)(?=以上)/g,"$1 $2");
 c=String(c).replace(/マッチ勝利時[^。]{0,40}固定(?:HP)?ダメ[ー―]?ジ\s*\d+/g,"").replace(/クリティカル成功時[^。]{0,40}味方[^。]{0,20}ダメージ量\s*(?:\+|＋)\s*\d+/g,"").replace(/次のR[にで][^。]{0,30}ダメージ量\s*(?:\+|＋|増加)\s*\d+[^。]{0,16}を得る/g,"").replace(/ダメージ量\s*(?:\+|＋|増加)\s*\d+\s*[%％]/g,"").replace(/ダメージ量\s*(?:\+|＋|増加)\s*\d+[^。]{0,15}を付与/g,"").replace(/(?=\d+(?:以上)?[～~〜]?[：:])/g,"　").replace(/被ダメージ量\s*(?:\+|＋|増加|-|−)\s*\d+/g,"").replace(/(?:受ける|から受ける)\s*ダメージ量\s*(?:\+|＋|増加)\s*\d+/g,"").replace(/次のRに[^。]{0,40}ダメージ量\s*(?:\+|＋|増加)\s*\d+[^。]{0,12}を得る/g,"").replace(/次のR[のに][^。]{0,30}ダメージ量\s*(?:\+|＋|増加)\s*\d+[^。]{0,12}を得る/g,"").replace(/クリティカルダメージ(?:量)?\s*(?:\+|＋|増加)\s*\d+/g,"").replace(/クリティカルダメージ(?:量)?[^。]{0,40}?増加[^。]{0,12}?[（(]\s*最大\s*\d+\s*[）)]/g,""); // doc 25
 
 if(BAD.test(c))return 0;
 if(/攻撃後/.test(c)&&/「[^」]*ダメージ[^」]*」/.test(c)&&/付与/.test(c))return 0;
 if(/次のRに[^。]{0,40}ダメージ量[^。]{0,20}を得る/.test(c))return 0;
 let v=0;
 const compactOriginal=origClause.replace(/\\s/g,"");
 for(const m of compactOriginal.matchAll(/(?:破裂の数だけダメージ量増加|自分の速度が対象より高いなら[\\s\\S]{0,160}?ダメージ量増加)[（(]最大(\\d+)[）)]/g))v+=Number(m[1]);
 for(const m of c.matchAll(/ダメージ量\s*(?:\+|＋)\s*(\d+)\s*[~～〜]\s*(\d+)/g))v+=(Number(m[2])+Number(m[1]))/2;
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
 for(const m of c.matchAll(/(\d+)\s*[~～〜]\s*(\d+)\s*の固定(?:HP)?ダメ[ー―]?ジ/g)){const near=c.slice(Math.max(0,m.index-30),m.index+m[0].length+40);if(!/を受け|軽減|無効|防ぐ|耐える/.test(near)&&/を与え|的中時|対象に/.test(near))v+=(Number(m[2])+Number(m[1]))/2;}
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
  if(/被ダメージ|与ダメージ|味方に攻撃|クリティカル失敗|マッチ敗北|複製品|サブターゲット|受ける|同じ攻撃属性の武器|それ以外の場合/.test(near))continue;
  v-=Number(m[1]);
 }
 // doc 31-32 + 69: 上限付き増加。SAN/被ダメージ/次R/付与は句節単位で除外（生JSON: エドガー SAN、LCE 四色次元、ジャーマ 次R）
 if(!/被ダメージ量/.test(origClause)&&(!BAD_CAP.test(c)&&!/SAN/.test(c)||(/ダメージ量[^。]{0,40}?増加[^。]{0,12}?[（(]\s*最大\s*\d+\s*[）)]/.test(c)&&!/SAN/.test(c)&&!/次のR|次R/.test(c))))for(const m of c.matchAll(/ダメージ量[^。]{0,40}?増加[^。]{0,12}?[（(]\s*最大\s*(\d+)\s*[）)]/g))v+=Number(m[1]);
 return v;
}
// doc 25: crit damage; ally-crit only excluded with explicit self-exclusion clause
function critClause(c,allowAlly,previous=""){
 if(hasNonAutomaticDamageCondition(c,true,previous))return 0;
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
function stripDiscardBranches(raw){
  let text=String(raw||"");
  const parts=text.split(/(?=\n|。)|(?=(?:戦闘開始時|舞台開始時|R開始時|R終了時|使用時|使用前|使用後|攻撃前|攻撃後|攻撃時|マッチ開始時|マッチ進行時|マッチ勝利時|マッチ敗北時|的中時|過半数的中時|敵討伐時|クリティカル成功時|クリティカル失敗時|相殺時|被攻撃時)[:：])/);
  text=parts.filter(x=>!/(?:このスキル|この戦術スキル)が捨てられたなら/.test(x)).join("");
  return text.replace(/このRで捨てたスキルランクに応じて以下の効果[\s\S]*?(?=\n(?=(?:使用時|使用前|攻撃前|攻撃後|戦闘開始時|R開始時|R終了時)[:：])|$)/g,"");
}
function oracleFlat(r){
 const {p,sk}=r,n=(sk.dice||[]).length||1;
 const flat=Array(n).fill(0),crit=Array(n).fill(0);
 const owned=(name,desc,effect="")=>{
  const text=[name,desc,effect].filter(Boolean).join(" ");
  const boundary=text.search(/[「『][^」』]{1,120}?の[\\s\\u3000]*人[\\s\\u3000]*格[」』]|HP\\d+SAN\\d+/);
  return boundary>=0?text.slice(0,boundary):text;
 };
 const passiveBlock=owned("",p.passives||"");
 const rawBuffs=[...(p.unique_buffs||[]),...(p.unique||[])].map(b=>({...b,desc:owned(b.name,b.desc||"",b.effect||"")}));
 const selfText=[p.passive_effect,p.passive_always,passiveBlock].filter(Boolean).join(" ").replace(/\\s/g,"");
 const buffs=rawBuffs.filter(b=>b.name!=="武器"&&!(String(b.desc||"").replace(/\\s/g,"").length>=4&&selfText.includes(String(b.desc||"").replace(/\\s/g,""))));
 const all=[stripDiscardBranches(String(sk.effect||"")),[p.passive_cond,p.passive_effect].filter(Boolean).join("\n"),String(p.passive_always||""),passiveBlock,...buffs.map(b=>scopeSlot(stripDiscardBranches(b.desc||""),sk))];
 const allyText=[sk.effect||"",...(sk.dice||[]).map(d=>d.effect||""),(p.passive_effect||""),(p.passive_always||""),passiveBlock].join("\\n");
 const explicitAlly=/自分以外|自分を除く|使用させる|味方1名/.test(allyText);
  for(const [ti,t] of all.entries()){
   // doc 71+292: 「代わりに」は排他分岐。同じ指標の置換前は加算しない。
   const flatText=dropReplaced(t,"dmg"),critText=dropReplaced(t,"crit");
   const flatParts=clauses(flatText);
   for(let ci=0;ci<flatParts.length;ci++){
    const c=flatParts[ci],previous=flatParts[ci-1]||"";
    const previousLine=String(t).slice(0,Math.max(0,String(t).indexOf(c))).split("\\n").pop()||"";
    if(ti>0&&/(?:[一二三四五六七八九十0-9]+x|保有|共鳴|発動条件|土気低下効果)/.test(previousLine))continue;
    const fv=flatClause(c,previous);
    // doc 21: first/last 指定はスキル効果・ダイス効果のみ。バフ文中の他スキル指定はスコープしない
    const last=ti===0&&/最後の(?:再使用)?ダイス|最終(?:の)?ダイス/.test(c),first=ti===0&&/最初のダイス/.test(c);
    const targets=last?[n-1]:first?[0]:Array.from({length:n},(_,i)=>i);
    for(const i of targets)flat[i]+=fv;
   }
   const critParts=clauses(critText);
   for(let ci=0;ci<critParts.length;ci++){
    const c=critParts[ci],previous=critParts[ci-1]||"";
    const previousLine=String(t).slice(0,Math.max(0,String(t).indexOf(c))).split("\\n").pop()||"";
    if(ti>0&&/(?:[一二三四五六七八九十0-9]+x|保有|共鳴|発動条件)/.test(previousLine))continue;
    const far=/味方の[^。]{0,10}クリティカルダメージ/.test(c)&&!explicitAlly;
    const cc=c.replace(/数値\d+ごとにクリティカルダメージ(?:量)?\s*(?:\+|＋)\s*\d+/g,"");const cv=critClause(cc,far?null:(buffs.find(b=>/ドッケビの火/.test(b.name))||{max:0}),previous);
    const last=ti===0&&/最後の(?:再使用)?ダイス|最終(?:の)?ダイス/.test(c),first=ti===0&&/最初のダイス/.test(c);
    const targets=last?[n-1]:first?[0]:Array.from({length:n},(_,i)=>i);
    for(const i of targets)crit[i]+=cv;
   }
  }
  // doc 16-25: die-effect damage and crit apply to that die only
  for(let i=0;i<n;i++){
   const t=scopeSlot(stripDiscardBranches(String(sk.dice[i].effect||"")),sk);
   const flatText=dropReplaced(t,"dmg"),critText=dropReplaced(t,"crit");
   const dieFlatParts=clauses(flatText);
   for(let ci=0;ci<dieFlatParts.length;ci++){
    const c=dieFlatParts[ci],previous=dieFlatParts[ci-1]||"";
    const fv=flatClause(c,previous);
    const last=/最後の(?:再使用)?ダイス|最終(?:の)?ダイス/.test(c),first=/最初のダイス/.test(c);
    const next=/次の(?:再使用)?ダイス/.test(c);const targets=last?[n-1]:first?[0]:next?(i+1<n?[i+1]:[]):[i];
    for(const k of targets)flat[k]+=fv;
   }
   const dieCritParts=clauses(critText);
   for(let ci=0;ci<dieCritParts.length;ci++){
    const c=dieCritParts[ci],previous=dieCritParts[ci-1]||"";
    // Carry only explicit re-use / extra-attack triggers across clause boundaries.
    const critPrevious=/(?:再使用|敵討伐時|討伐または混乱|混乱状態にしたなら|過半数的中時|一方攻撃時|マッチ勝利時)/.test(previous)?previous:"";
    const cv=critClause(c,(buffs.find(b=>/ドッケビの火/.test(b.name))||{max:0}),critPrevious);
    const last=/最後の(?:再使用)?ダイス|最終(?:の)?ダイス/.test(c),first=/最初のダイス/.test(c);
    const next=/次の(?:再使用)?ダイス/.test(c);const targets=last?[n-1]:first?[0]:next?(i+1<n?[i+1]:[]):[i];
    for(const k of targets)crit[k]+=cv;
   }
  }
 // doc 28: lost HP proportional
 const hp=hpOf(p);
 for(const t of all)for(const m of t.matchAll(/失ったHP\s*(\d+)\s*ごとに、?与えるダメージ量が\s*(\d+)\s*増加/g)){const v=Math.floor(hp/Number(m[1]))*Number(m[2]);for(let i=0;i<n;i++)flat[i]+=v;}
 // doc 27,30: resource per-unit resolution from buff max
 for(const b of buffs){
  const d=String(b.desc||"");
  for(const m of d.matchAll(/数値(\d+)ごとにダメージ量が(\d+)増加/g)){const cap=d.slice(m.index+m[0].length,m.index+m[0].length+18).match(/最大\s*(\d+)/);const available=suppliedResource(p,sk,b.name);const v=Math.min(cap?Number(cap[1]):Infinity,Math.floor(available/Number(m[1]))*Number(m[2]));for(let i=0;i<n;i++)flat[i]+=v;}
  for(const m of d.matchAll(/数値(\d+)ごとにクリティカルダメージ(?:量)?\s*(?:\+|＋)\s*(\d+)/g)){const cap=d.slice(m.index+m[0].length,m.index+m[0].length+18).match(/最大\s*(\d+)/);const v=cap?Number(cap[1]):Number(m[2]);for(let i=0;i<n;i++)crit[i]+=v;}
  if(/1Rに最大\d+まで得られる/.test(d)&&/(?:影響を及ぼす|基本スキルのダメージ量が数値だけ増加)/.test(d)){const m=d.match(/1Rに最大(\d+)まで得られる/);for(let i=0;i<n;i++)flat[i]+=Number(m[1]);}
 }
 // doc 27: named-resource /N and generic 数値/N damage scaling.
 const resourceSeen=new Set();
 const addResource=(name,unit,amount=1,mode="max")=>{
  const b=buffs.find(x=>String(x.name||"")===String(name||"")&&Number.isFinite(x.max));
  if(!b||unit<=0)return;
  const key=String(b.name)+"/"+unit+"/"+mode;if(resourceSeen.has(key))return;resourceSeen.add(key);
  const available=mode==="max"?Number(b.max):suppliedResource(p,sk,String(name));
  const value=Math.floor(available/unit)*amount;
  for(let i=0;i<n;i++)flat[i]+=value;
 };
 for(const t of all){
  for(const m of String(t||"").matchAll(/([^\s。、]{1,20})\s*\/\s*(\d+)だけダメージ量増加/g))addResource(m[1],Number(m[2]),1,"max");
  for(const m of String(t||"").matchAll(/([^\s。、]{1,20}?)(\d+)ごとにダメージ量\s*(?:\+|＋)(\d+)/g))addResource(m[1],Number(m[2]),Number(m[3]),"current");
 }
 for(const b of buffs){
  const m=String(b.desc||"").match(/数値\s*\/\s*(\d+)だけダメージ量増加/);
  if(m)addResource(b.name,Number(m[1]),1,"max");
 }
 // doc 31: slot-scoped combat sense
 for(const b of buffs){const d=String(b.desc||""),mx=Number(b.max)||0;let v=0;
  if(/S4-1のダメージ量が数値だけ増加/.test(d)&&sk.slot===4&&sk.derivedIndex!==2)v+=mx;
  if(/S4-2、S0-2のダメージ量が数値\+1だけ増加/.test(d)&&(sk.slot===4||sk.slot===0)&&sk.derivedIndex===2)v+=mx+1;
  for(let i=0;i<n;i++)flat[i]+=v;
 }
 // named-resource /N is already handled once by the raw-text pass above.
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
  // passiveBlock and rawBuffs are already in all; avoid double-counting appendix critical clauses.
  for(const m of String(sk.effect||"").replace(/\s/g,"").matchAll(/集中を全て消費し消費数\s*[x×]\s*(\d+)\s*だけクリティカルダメージ量増加/g)){
   const b=[...(p.unique_buffs||[]),...(p.unique||[])].find(x=>x.name==="集中"&&Number.isFinite(x.max));
   if(b)for(let i=0;i<(sk.dice||[]).length;i++)crit[i]+=b.max*Number(m[1]);
  }
  // 原典: 付録人格の固有バフにある資源スケール句（例: 狂信 数値2ごとにダメージ量+1）
  for(const b of (p.unique||[])){
   const t=String(b.desc||"").split(/[。\n]/).filter(l=>/数値\s*\d+\s*ごとに|ダメージ量が\s*数値/.test(l)).join("\n");
   for(const m of t.matchAll(/数値\s*(\d+)\s*ごとにダメージ量が\s*(\d+)\s*増加/g))
    for(let i=0;i<(sk.dice||[]).length;i++)flat[i]+=Math.floor(Number(b.max||0)/Number(m[1]))*Number(m[2]);
   for(const n of t.matchAll(/ダメージ量が\s*数値\s*(?:\+\s*(\d+))?\s*だけ増加/g))for(let i=0;i<(sk.dice||[]).length;i++)flat[i]+=Number(b.max||0)+Number(n[1]||0);
  }
 return {flat,crit};
}
import { loadApp, APP_DEFS } from "./app-sandbox.mjs";
const { ctx: tctx, run } = sandbox;
run("records,flatDamage,candidateValue");
const tRecords=tctx.api.records;
let total=0,mismatch=0;const bad=[];
for(let idx=0;idx<tRecords.length;idx++){
 const tr=tRecords[idx],rec={p:tr.persona,sk:tr.skill};
 const td=tctx.api.flatDamage(tr);
 const t=Array.from(td.flatDice),tc=Array.from(td.critDice);
  for(const x of td.damageCandidates||[]){
    // The flat oracle compares only bonuses that can affect this attack. Recipient grants,
    // post-resolution effects and unresolved recipients are not outgoing damage.
    if(x.conditional||x.excludedRecipient||x.recipientUnresolved||x.afterResolution||x.branchExcluded)continue;
    const value=tctx.api.candidateValue(x);
    if(!Number.isFinite(value))continue;
    for(const index of (x.targets||[])){
      if(index<0||index>=t.length)continue;
      if(x.damageMetric==="crit")tc[index]+=value;
      else t[index]+=value;
    }
  }
 const o=oracleFlat(rec);total++;
 if(JSON.stringify(o.flat)!==JSON.stringify(t)||JSON.stringify(o.crit)!==JSON.stringify(tc)){mismatch++;bad.push({p:rec.p.name,s:rec.sk.name,oracle:o,tool:{flat:t,crit:tc}});}
}
console.log(JSON.stringify({total,mismatch,samples:bad.slice(0,8)},null,1));
