// Verify that conditional direct-damage clauses stay out of static damage,
// are carried as condition-aware candidates, and are controlled by the existing
// conditional filters. Appendix-only sources are deliberately represented here.
import { loadApp, FILTER_IDS } from "./app-sandbox.mjs";

const sandbox = loadApp({ checkedIds: FILTER_IDS });
const { ctx, run, el } = sandbox;

try {
run("records,flatDamage,candidateValue,damageValue:domain.damageValue,critRateValue:domain.critRateValue,kindMods:domain.kindMods,resourceSupplyFor:domain.resourceSupplyFor");
const normalized = value => String(value || "").replace(/\s/g, "");
const rows = ctx.api.records;
function findRow(persona, skill) {
  const p = normalized(persona), s = String(skill || "");
  const row = rows.find(r => normalized(r.persona?.name) === p && String(r.skill?.name) === s);
  if (!row) throw new Error("fixture row missing: " + persona + " / " + skill);
  return row;
}
function check(ok, message) {
  if (!ok) throw new Error(message);
}
function candidatesFor(row) {
  return ctx.api.flatDamage(row).damageCandidates || [];
}
function hasCandidate(row, phrase, origin) {
  return candidatesFor(row).some(x =>
    String(x.source || "").replace(/\s/g, "").includes(normalized(phrase)) &&
    (!origin || String(x.origin || "").includes(origin))
  );
}

// Appendix passive: condition is a target-speed comparison, not an unconditional +2.
const anis = findRow("エドガー家バトラー アニス", "屋敷ではお静かにお願い致します");
check(hasCandidate(anis, "ダメージ量+2"), "Anis appendix passive +2 was not collected");

// Appendix passive: self-state conditions must be toggle-controlled too.
const hide = findRow("デッドラビッツ構成員 ハイド", "バッドで潰す");
check(hasCandidate(hide, "ダメージ量+2"), "Hide appendix passive +2 was not collected");
const hidePassiveDamage = candidatesFor(hide).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("ダメージ量+2") &&
  String(x.origin||"").includes("別冊パッシブ"));
check(!!hidePassiveDamage && hidePassiveDamage.value === 2,
  "Hide's direct appendix passive +2 was detected but resolved as zero");
const hideSkill = findRow("デッドラビッツ構成員 ハイド", "打ち付けて潰す！潰す！潰す！");
const hideHpScale = candidatesFor(hideSkill).find(x =>
  String(x.context||"").replace(/\\s/g,"").includes("減少したHP/5") &&
  String(x.source||"").replace(/\\s/g,"").includes("ダメージ量+1"));
check(!!hideHpScale && hideHpScale.value === 5 && hideHpScale.conditional,
  "Hide's HP-cost damage scaling was not kept as a +5 conditional candidate: " +
   JSON.stringify({effect:hideSkill.skill?.effect,flat:ctx.api.flatDamage(hideSkill),
    candidates:candidatesFor(hideSkill)}));

// Skill-effect direct damage: target-status thresholds are conditional candidates.
const shogo = findRow("黒雲会若衆 ショウゴ", "そぉい！！！");
check(hasCandidate(shogo, "ダメージ量+1", "スキル効果"), "Shogo target-bleed damage scaling was not collected");
const shunBurn = findRow("東部センク3課フィクサー シュン", "作法に忠実であれ");
const shunCritScale = candidatesFor(shunBurn).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("対象の火傷/3") &&
  x.damageMetric === "crit");
check(!!shunCritScale && shunCritScale.value === 5 &&
  shunCritScale.targetConditions.some(x => x.kind === "targetStatus" && x.value === "火傷"),
  "Shun target-burn critical damage /3 (max 5) was not represented as a target-conditioned critical candidate: " +
  JSON.stringify({passives:shunBurn.persona?.passives,passiveEffect:shunBurn.persona?.passive_effect,
    flat:ctx.api.flatDamage(shunBurn),candidates:candidatesFor(shunBurn)}));

// Recipient-targeted damage buffs must not be counted as this skill's outgoing damage.
const grantOnly = findRow("南部親指カポIII ロンド", "徹底");
check(ctx.api.flatDamage(grantOnly).flatDice.every(value => value === 0),
  "damage bonus granted to absorbed ally was counted as outgoing skill damage");

// The UI's documented 100% critical-success assumption is unchanged, but the source
// detector must now see appendix passives as well.
const lektor = findRow("第四銀工房弓派フィクサー レクトル", "奴が対象だって言うんだな？");
check(ctx.api.critRateValue(lektor) === 1, "Lektor appendix critical source was not detected");

// One-sided attack is a conditional trigger, not guaranteed static damage.
const meo = findRow("ぽんぽん派構成員 メオ", "不意打ち");
const meoOneSided = candidatesFor(meo).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("ダメージ量+3") &&
  String(x.context||"").includes("一方攻撃時"));
check(!!meoOneSided && meoOneSided.conditional &&
  ctx.api.flatDamage(meo).flatDice.every(value => value === 0),
  "Meo one-sided damage was not separated from static damage");

// Match-start bonuses happen before the current attack; they are guaranteed for a matched skill.
const flameHaid = findRow("炎拳事務所フィクサー ハイド", "燃え広がる炎");
check(ctx.api.flatDamage(flameHaid).flatDice.every(value => value === 2),
  "Haid's match-start damage bonus was incorrectly left conditional");

// SAN damage and damage received by the target are not this skill's outgoing HP damage.
const wildHunt = findRow("ワザリングハイツ・ワイルドハント エーゲ", "俺と共に地獄へ落ちろ");
check(ctx.api.flatDamage(wildHunt).flatDice.every(value => value === 0),
  "SAN damage was counted as outgoing HP damage");
const ironChief = findRow("鉄工会組織員 チーフ", "睨む");
check(ctx.api.flatDamage(ironChief).flatDice.every(value => value === 0),
  "target's received panic damage was counted as outgoing skill damage");

// Critical success is intentionally treated as successful; other triggers remain conditional.
const eastDazai = findRow("東部センク4課フィクサー ダザイ", "眠い。騒がしい。麺が冷める。");
check(ctx.api.flatDamage(eastDazai).critDice.some(value => value === 3),
  "unconditional +3 critical damage was lost under the 100% success assumption");
const tottetsu = findRow("西部センク協会3課フィクサー トウテツ", "決闘というのは如何に対象の隙を付くか");
const tottetsuOneSided = candidatesFor(tottetsu).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("クリティカルダメージ量+3") &&
  String(x.context||"").includes("一方攻撃時"));
check(!!tottetsuOneSided && tottetsuOneSided.conditional &&
  ctx.api.flatDamage(tottetsu).critDice.every(value => value === 0),
  "Tōtetsu one-sided critical bonus leaked into static critical damage");
const ryu = findRow("マリアッチボス RYU", "愉悦の踊り");
const ryuRepeat = candidatesFor(ryu).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("クリティカルダメージ量+3"));
check(!!ryuRepeat && ryuRepeat.conditional &&
  ctx.api.flatDamage(ryu).critDice.every(value => value === 0),
  "RYU's majority-hit re-use critical bonus was counted as static");
const oberon = findRow("西部センク協会3課フィクサー オベロン", "ブレイジオン");
const oberonRepeat = candidatesFor(oberon).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("クリティカルダメージ+5"));
check(!!oberonRepeat && oberonRepeat.conditional &&
  ctx.api.flatDamage(oberon).critDice.every(value => value === 0),
  "Oberon's defeat/stagger re-use critical bonus was counted as static: " +
   JSON.stringify({effect:oberon.skill?.effect,dice:oberon.skill?.dice?.map(d=>d.effect),
    candidate:oberonRepeat,flat:ctx.api.flatDamage(oberon)}));
const eshka = findRow("ぽんぽん派ボス エシュカ", "じゃ、殺りましょうか");
const eshkaRepeat = candidatesFor(eshka).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("ダメージ量+7"));
check(!!eshkaRepeat && eshkaRepeat.conditional &&
  ctx.api.flatDamage(eshka).flatDice[0] === 7,
  "Eshka's re-use damage bonus was counted in the initial hit or was not collected");

// Black Beast rabbit: target-speed / target-rupture formula is a conditional max, not a guaranteed +5 or +8.
const rabbitDazai = findRow("黒獣-卯筆頭 ダザイ", "刻呪殺剣 - 瞬歩");
const rabbitDazaiFormula = candidatesFor(rabbitDazai).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("対象との速度差x対象の破裂数") &&
  x.value === 5);
check(!!rabbitDazaiFormula && rabbitDazaiFormula.conditional &&
  rabbitDazaiFormula.targetConditions.some(x => x.kind === "targetStatus" && x.value === "破裂") &&
  ctx.api.flatDamage(rabbitDazai).flatDice.every(value => value === 0),
  "Rabbit Dazai's target-speed / rupture formula was not gated: " +
   JSON.stringify({effect:rabbitDazai.skill?.effect,
    regex:/自分の速度が対象より高いなら[^。]{0,140}?ダメージ量増加\s*[（(]最大\s*\d+\s*[）)]/.test(rabbitDazai.skill?.effect||""),
    flat:ctx.api.flatDamage(rabbitDazai),formula:rabbitDazaiFormula}));

const rabbitUltimate = findRow("黒獣-卯筆頭 ダザイ", "黒獣 卯 奥義-雲解顕現");
const rabbitUltimateFormula = candidatesFor(rabbitUltimate).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("対象との速度差x対象の破裂数") &&
  x.value === 8);
check(!!rabbitUltimateFormula && rabbitUltimateFormula.conditional &&
  ctx.api.flatDamage(rabbitUltimate).flatDice.every(value => value === 0),
  "Rabbit Dazai's ultimate target formula was counted as static");

const hundred = findRow("黒獣-卯 ハンドレッド", "月下に佇む孤独な獣");
const hundredFormula = candidatesFor(hundred).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("対象との速度差x破裂の数") &&
  x.value === 7);
check(!!hundredFormula && hundredFormula.conditional &&
  ctx.api.flatDamage(hundred).flatDice.every(value => value === 0),
  "Hundred's target-speed / rupture formula was counted as static");

// Selis: critical damage from poison and the 巳腕 state are both conditional,
// despite the ranking's successful-critical assumption.
const selis = findRow("黒獣-巳 セリス", "滑らかな受け流し");
const selisPoisonCrit = candidatesFor(selis).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("呪殺【毒】だけ増加") &&
  x.damageMetric === "crit");
check(!!selisPoisonCrit && selisPoisonCrit.value === 5 && selisPoisonCrit.conditional &&
  ctx.api.flatDamage(selis).critDice.every(value => value === 0),
  "Selis target-poison critical scaling was counted as static");
const selisArm = findRow("黒獣-巳 セリス", "絶巳剛腕");
const selisArmCrit = candidatesFor(selisArm).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("クリティカルダメージ量+5"));
check(!!selisArmCrit && selisArmCrit.conditional &&
  ctx.api.flatDamage(selisArm).critDice.every(value => value === 0),
  "Selis 巳腕 critical damage bonus was counted as static");

// Haid's self-burn formula targets the final die and is conditional, not a
// flat +3 on both preceding dice.
const haidAsh = findRow("炎拳事務所フィクサー ハイド", "灰燼一掃");
const haidBurnDamage = candidatesFor(haidAsh).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("自分の火傷4ごとに最終ダイスのダメージ量+1"));
check(!!haidBurnDamage, "Haid self-burn formula candidate missing");
check(haidBurnDamage.value === 3, "Haid self-burn formula must resolve to cap 3: " + JSON.stringify(haidBurnDamage));
check(haidBurnDamage.conditional === true, "Haid self-burn formula must remain conditional: " + JSON.stringify(haidBurnDamage));
check(haidBurnDamage.targets.length === 1 && haidBurnDamage.targets[0] === 2,
  "Haid self-burn formula must target only the final die: " + JSON.stringify(haidBurnDamage));
check(ctx.api.flatDamage(haidAsh).flatDice.every(value => value === 0),
  "Haid self-burn formula leaked into static damage: " + JSON.stringify(ctx.api.flatDamage(haidAsh).flatDice));

// With all condition categories enabled, the appendix passive must add damage only
// when the master conditional switch is enabled.
el("includeConditional").checked = false;
const anisOff = ctx.api.damageValue(anis);
el("includeConditional").checked = true;
const anisOn = ctx.api.damageValue(anis);
check(anisOn > anisOff, "conditional master switch did not gate appendix damage");

// The target threshold candidate is gated by the same switch.
el("includeConditional").checked = false;
const shogoOff = ctx.api.damageValue(shogo);
el("includeConditional").checked = true;
const shogoOn = ctx.api.damageValue(shogo);
check(shogoOn > shogoOff, "conditional master switch did not gate skill damage");

// Conditional clauses must not be folded back into static flat damage.
const shogoStatic = ctx.api.flatDamage(shogo);
check(shogoStatic.damageCandidates.length > 0, "conditional damage audit had zero candidates");
check(shogoStatic.flatDice.every(value => value === 0),
  "target-bleed resource scaling was assumed as unconditional base damage");
const karma = findRow("黒雲会若衆 カルマ", "薄雲");
check(ctx.api.flatDamage(karma).flatDice.every(value => value === 0),
  "bleeding-target passive damage bonus was treated as unconditional");

// Dazai's +2 critical passive has its own "傲慢x3 保有" activation gate.
// Critical success itself is still assumed to be 100%; passive activation remains conditional.
const dazai = findRow("剣契殺手 ダザイ", "不動");
const dazaiCrit = ctx.api.flatDamage(dazai);
const dazaiCritCandidate = candidatesFor(dazai).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("クリティカルダメージ量+2"));
check(!!dazaiCritCandidate && dazaiCritCandidate.damageMetric === "crit" && dazaiCritCandidate.conditional,
  "Dazai's conditional appendix critical damage +2 was not kept as a critical candidate");
check(dazaiCrit.critDice.every(value => value === 0),
  "Dazai's gated critical +2 was added to unconditional base damage");
check(ctx.api.critRateValue(dazai) === 1,
  "Dazai's critical-success=100% rule was not detected separately from passive activation");

// Per-resource scaling: 指令の加護 max 9 / 3 = +3 damage.
const rook = findRow("人差し指伝令：【紙片】ローク", "指令が下賜した指令によって作られた布");
check(ctx.api.flatDamage(rook).flatDice.every(value => value === 3),
  "指令の加護/3 resource scaling was not evaluated as +3");

// A buff maximum is a ceiling, not a current stack. CCA lists 負荷 max 6,
// but no source in its own passive/skill text grants it before the attack.
const wCorp = findRow("W社4級整理要員-CCA", "空間切断-CCAオーバードライブ");
const loadSupply = ctx.api.resourceSupplyFor(wCorp.persona, wCorp.skill, "負荷");
check(loadSupply.total === 0 && ctx.api.flatDamage(wCorp).flatDice.every(value => value === 0),
  "W Corp 負荷 maximum was assumed without a pre-attack supply: " + JSON.stringify(loadSupply));
const wCorpNoCharge = findRow("W社4級整理要員-CCA", "次元の狭間");
check(ctx.api.flatDamage(wCorpNoCharge).flatDice.every(value => value === 0),
  "W Corp 負荷 was incorrectly applied to a non-consuming skill");

// Same pattern: the revenge ledger is obtained only after the attack by
// consuming the target's revenge marks. Its max 30 cannot be treated as a
// pre-attack stack for this attack's direct damage scaling.
const benisakura = findRow("中指長弟 ベニサクラ", "罪復");
const ledgerSupply = ctx.api.resourceSupplyFor(benisakura.persona, benisakura.skill, "仕返し帳簿-ベニサクラ");
check(ledgerSupply.total === 0 && ctx.api.flatDamage(benisakura).flatDice.every(value => value === 0),
  "Benisakura's post-attack revenge ledger maximum leaked into the current attack: " + JSON.stringify(ledgerSupply));

// Effects that only happen when the ranked skill itself is discarded must not
// be counted as damage from that skill's own attack.
const rondoDiscardRange = findRow("南部親指カポIII ロンド", "衝撃弾");
check(ctx.api.flatDamage(rondoDiscardRange).flatDice.every(value => value === 0),
  "Rondo discard-only inserted 1~12 fixed damage leaked into its own attack");
const rondoDiscardRank = findRow("南部親指カポIII ロンド", "即決審判");
check(ctx.api.flatDamage(rondoDiscardRank).flatDice.every(value => value === 0),
  "Rondo discard-rank S4 fixed damage was assumed in the current attack");
const gioDiscard = findRow("南部親指ソルダートIIII ジオ", "差を理解しろ");
check(ctx.api.flatDamage(gioDiscard).flatDice.every(value => value === 0),
  "Gio discard-only damage increase leaked into the current attack");

// Fixed-HP damage behind a random or target-state condition must be a candidate,
// not a guaranteed base addition.
const cherikRoll = findRow("中指末姉 チェリク", "百倍返し");
const cherikRollFixed = candidatesFor(cherikRoll).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("固定HPダメージ100を与える"));
check(!!cherikRollFixed && cherikRollFixed.conditional && cherikRollFixed.value === 100,
  "Cherik 1d100-max fixed damage was not kept as a conditional fixed-damage candidate");
check(ctx.api.flatDamage(cherikRoll).flatDice.every(value => value === 0),
  "Cherik 1d100-max fixed damage was included in unconditional base damage");
const cherikMark = findRow("中指末姉 チェリク", "俺のヘアクｰポォオオオン！！！");
const cherikMarkFixed = candidatesFor(cherikMark).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("固定ダメージ25を与える"));
check(!!cherikMarkFixed && cherikMarkFixed.conditional && cherikMarkFixed.value === 25,
  "Cherik revenge-mark fixed damage was not kept as a target-state candidate");
check(ctx.api.flatDamage(cherikMark).flatDice.every(value => value === 0),
  "Cherik revenge-mark fixed damage was included unconditionally");

// Resonance counts are not owned-buff maxima. Do not silently set them to their caps.
const cherikResonance = findRow("中指末姉 チェリク", "しばき倒す");
check(ctx.api.flatDamage(cherikResonance).flatDice.every(value => value === 0),
  "Cherik envy-resonance damage was calculated from a maximum resonance count");
const benisakuraResonance = findRow("中指長弟 ベニサクラ", "貴様ら全員復讐対象だ！");
check(ctx.api.flatDamage(benisakuraResonance).flatDice.every(value => value === 0),
  "Benisakura resonance-count damage was calculated as its max cap");

// Ordinary on-hit fixed HP damage is part of the current attack's expected damage.
const cherikTen = findRow("中指末姉 チェリク", "十倍返し");
check(JSON.stringify(ctx.api.flatDamage(cherikTen).flatDice) === JSON.stringify([5,5]),
  "ordinary on-hit fixed HP damage +5 per die was not counted in the base attack");
check(!candidatesFor(cherikTen).some(x => String(x.source||"").replace(/\\s/g,"").includes("固定HPダメージ5を与える")),
  "ordinary on-hit fixed HP damage was unnecessarily moved to conditional candidates");

const eschkaOpen = findRow("ぽんぽん派ボス エシュカ", "少し本気で…");
check(JSON.stringify(ctx.api.flatDamage(eschkaOpen).flatDice) === JSON.stringify([3,3,3,3]),
  "ordinary on-hit fixed HP damage +3 per die was not counted");
const eschkaKill = findRow("ぽんぽん派ボス エシュカ", "じゃ、殺りましょうか");
check(ctx.api.flatDamage(eschkaKill).flatDice[0] === 7,
  "ordinary on-hit fixed HP damage +7 was not counted");
const chromeCut = findRow("ぽんぽん派構成員 クロム", "滅多斬り");
check(ctx.api.flatDamage(chromeCut).flatDice[0] === 5,
  "ordinary on-hit fixed HP damage +5 was not counted");
const meoDouble = findRow("ぽんぽん派構成員 メオ", "滅多打ち");
check(JSON.stringify(ctx.api.flatDamage(meoDouble).flatDice) === JSON.stringify([3,2,2]),
  "multi-die ordinary on-hit fixed damage was not applied to the correct dice");
const meoAmbush = findRow("ぽんぽん派構成員 メオ", "不意打ち");
check(ctx.api.flatDamage(meoAmbush).flatDice.every(value => value === 0),
  "one-sided attack damage bonus was assumed unconditionally");

// A hit on die 1 grants the critical modifier to die 2; it is not unconditional
// and must not be placed on the source die.
const wuda = findRow("人差し指 遂行者：【紙片】ウダ", "純信");
const wudaCandidates = candidatesFor(wuda).map(x => ({
  source:x.source, label:x.label, value:x.value, conditional:x.conditional,
  damageMetric:x.damageMetric, targets:x.targets, context:x.context, origin:x.origin
}));
const wudaNextDie = candidatesFor(wuda).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("クリティカルダメージ量+4") &&
  String(x.context||"").replace(/\\s/g,"").includes("次のダイス"));
check(!!wudaNextDie && wudaNextDie.conditional && wudaNextDie.damageMetric === "crit" &&
  wudaNextDie.targets.length === 1 && wudaNextDie.targets[0] === 1 && wudaNextDie.value === 4,
  "Wuda next-die critical +4 was not scoped to die 2 as a conditional candidate: "+JSON.stringify(wudaCandidates));
check(ctx.api.flatDamage(wuda).critDice.every(value => value === 0),
  "Wuda next-die critical +4 was incorrectly added to base critical damage");

// Resource-spend bonuses are not assumed when the required stack is unavailable.
const smokeDazai = findRow("笑う顔たち ダザイ", "屠す刃");
const smokeDazaiSupply = ctx.api.resourceSupplyFor(smokeDazai.persona, smokeDazai.skill, "煙");
const smokeDazaiDamage = candidatesFor(smokeDazai).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("ダメージ量+4"));
const smokeDazaiExpected = smokeDazaiSupply.known && !smokeDazaiSupply.unresolved &&
  Number(smokeDazaiSupply.total) >= 2 ? 4 : 0;
check(!!smokeDazaiDamage && smokeDazaiDamage.resourceName === "煙" &&
  smokeDazaiDamage.conditionCategories.includes("resource") &&
  smokeDazaiDamage.value === smokeDazaiExpected,
  "Dazai smoke-2 damage bonus assumed an unavailable resource: " +
  JSON.stringify({supply:smokeDazaiSupply,candidate:smokeDazaiDamage}));

const smokeFlorul = findRow("笑う顔たち フロル", "欲を満たすために");
const smokeFlorulSupply = ctx.api.resourceSupplyFor(smokeFlorul.persona, smokeFlorul.skill, "煙");
const smokeFlorulFixed = candidatesFor(smokeFlorul).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("固定ダメージ8を与える"));
const smokeFlorulExpected = smokeFlorulSupply.known && !smokeFlorulSupply.unresolved &&
  Number(smokeFlorulSupply.total) >= 4 ? 8 : 0;
check(!!smokeFlorulFixed && smokeFlorulFixed.conditional &&
  smokeFlorulFixed.resourceName === "煙" &&
  smokeFlorulFixed.conditionCategories.includes("resource") &&
  smokeFlorulFixed.value === smokeFlorulExpected,
  "Florul smoke-4 fixed damage was omitted or assumed without smoke: " +
  JSON.stringify({supply:smokeFlorulSupply,candidate:smokeFlorulFixed}));

// Tōtetsu's one-sided critical modifier must remain conditional, not static.
const toutetsuDuel = findRow("西部センク協会3課フィクサー トウテツ", "決闘というのは如何に対象の隙を付くか");
const duelCrit = candidatesFor(toutetsuDuel).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("クリティカルダメージ量+3") &&
  x.damageMetric === "crit");
check(!!duelCrit && duelCrit.conditional &&
  ctx.api.flatDamage(toutetsuDuel).critDice.every(value => value === 0),
  "Tōtetsu one-sided critical bonus leaked into static critical damage");

// Tōtetsu's final die has a rupture-consumption prerequisite followed by a
// resonance-scaled critical bonus. It must be represented as a resource candidate.
const toutetsuShort = findRow("西部センク協会3課フィクサー トウテツ", "貴方との決闘はshort行きです！");
const toutetsuResCrit = candidatesFor(toutetsuShort).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("共鳴数だけクリティカルダメージ量増加") &&
  x.damageMetric === "crit");
check(!!toutetsuResCrit && toutetsuResCrit.conditional &&
  toutetsuResCrit.conditionCategories.includes("resource") &&
  toutetsuResCrit.targets.includes(toutetsuShort.dieRows.length-1) &&
  ctx.api.flatDamage(toutetsuShort).critDice.every(value => value === 0),
  "Tōtetsu resonance-scaled critical formula was not gated to the final die");

// Team-transfer formula: the passive grants a ceiling but is only valid when its
// transfer/formation condition is satisfied. It must never be a static +4 on every skill.
const norman = findRow("南部ツヴァイ協会4課部長 ノーマン", "逆襲ノム！！");
const normanTransfer = candidatesFor(norman).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("譲渡した保護と混乱保護") &&
  x.origin === "別冊パッシブ");
check(!!normanTransfer && normanTransfer.value === 4 && normanTransfer.conditional &&
  normanTransfer.conditionCategories.includes("team") &&
  ctx.api.flatDamage(norman).flatDice.every(value => value === 0),
  "Norman's transferred-protection damage ceiling was counted as static or not collected: " +
  JSON.stringify({candidate:normanTransfer,flat:ctx.api.flatDamage(norman)}));

// Gabner: target must have used a defensive skill; do not include +3 as a guaranteed base value.
const gabner = findRow("南部リウ協会5課部長 ガブナー", "靠撃");
const gabnerDefense = candidatesFor(gabner).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("ダメージ量+3") &&
  x.targetConditions.some(t => t.kind === "targetAction" && t.value === "守備スキル使用"));
check(!!gabnerDefense && gabnerDefense.value === 3 && gabnerDefense.conditional &&
  ctx.api.flatDamage(gabner).flatDice.every(value => value === 0),
  "Gabner's defense-skill target condition leaked into static damage: " +
  JSON.stringify({candidate:gabnerDefense,flat:ctx.api.flatDamage(gabner)}));

// Chrom: damage based on the ranks of discarded skills is conditional on this skill
// surviving the discard selection, not a flat +5.
const chrom = findRow("ロジックアトリエ所属フィクサー クロム", "おしゃべりな頭を吹き飛ばしてやろう");
const chromDiscard = candidatesFor(chrom).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("捨てられたスキルのランクの合計だけダメージ量増加"));
check(!!chromDiscard && chromDiscard.value === 5 && chromDiscard.conditional &&
  chromDiscard.conditionCategories.includes("trigger") &&
  ctx.api.flatDamage(chrom).flatDice.every(value => value === 0),
  "Chrom's discard-rank conditional damage was assumed as static: " +
  JSON.stringify({candidate:chromDiscard,flat:ctx.api.flatDamage(chrom)}));

// Lost-HP proportional damage from the appendix passive is a conditional
// maximum candidate, not a guaranteed static +5.
const shueKampanella = findRow("シュエ家家主候補 カンパネルラ", "こっち来んな");
const shueCandidates = candidatesFor(shueKampanella);
const lostHpBonus = shueCandidates.find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("失ったHP10ごとに与ダメージ量+1") &&
  String(x.origin||"").includes("別冊パッシブ"));
check(!!lostHpBonus && lostHpBonus.value === 5 && lostHpBonus.conditional,
  "Kampanella lost-HP passive candidate missing or has wrong cap: " + JSON.stringify(lostHpBonus));
const assistedCountBonus = shueCandidates.find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("固定HPダメージ5を与える") &&
  (x.conditionCategories||[]).includes("trigger") &&
  (x.targetConditions||[]).some(t=>t.kind==="triggerCount"&&t.value==="援護攻撃"&&t.minimum===5));
check(!!assistedCountBonus && assistedCountBonus.value === 5 && assistedCountBonus.conditional,
  "Kampanella cumulative support-attack fixed damage was not gated: " + JSON.stringify(assistedCountBonus));
check(ctx.api.flatDamage(shueKampanella).flatDice.every(value => value === 0),
  "Kampanella conditional passive / buff leaked into static damage: " + JSON.stringify(ctx.api.flatDamage(shueKampanella).flatDice));

// Gabner's "rupture count" clause is a target-state formula capped at 15.
const gabnerRupture = findRow("ジア家家主候補 ガブナー", "呪殺殺到");
const ruptureFormula = candidatesFor(gabnerRupture).find(x =>
  String(x.source||"").replace(/\\s/g,"").includes("破裂の数だけダメージ量増加") &&
  x.value === 15);
check(!!ruptureFormula && ruptureFormula.conditional &&
  ruptureFormula.targetConditions.some(x => x.kind === "targetStatus" && x.value === "破裂") &&
  ctx.api.flatDamage(gabnerRupture).flatDice.every(value => value === 0),
  "Gabner target rupture-count damage was counted as unconditional +15: " +
  JSON.stringify({candidate:ruptureFormula,flat:ctx.api.flatDamage(gabnerRupture)}));

// A passive that starts only from R3 onward is a round-gated candidate,
 // not a flat damage bonus that applies to every attack.
const kChief = findRow("K社3級摘出職職員 チーフ", "アンプル注入");
const roundPassive = candidatesFor(kChief).find(x =>
  String(x.source||"").replace(/\s/g,"").includes("3R目以降") &&
  String(x.source||"").includes("ダメージ量増加1"));
check(!!roundPassive && roundPassive.value === 1 && roundPassive.conditional &&
  (roundPassive.targetConditions||[]).some(x=>x.kind==="roundThreshold"&&x.minimum===3) &&
  ctx.api.flatDamage(kChief).flatDice.every(value=>value===0),
  "K Corp Chief's R3+ passive was counted as an unconditional damage bonus: "+JSON.stringify({candidate:roundPassive,flat:ctx.api.flatDamage(kChief)}));

// Direct-hit rupture explosions that consume rupture before granting critical
// damage must not retroactively increase the same hit's critical damage.
const sanGermain = findRow("シュエ家家主候補の護衛 サンジェルマン", "加斥我援");
check(ctx.api.flatDamage(sanGermain).critDice.every(value=>value===0),
  "San Germain's post-hit rupture/consume critical bonuses leaked into current-hit EV: "+JSON.stringify(ctx.api.flatDamage(sanGermain).critDice));
const gabnerFollowup = findRow("ジア家家主候補 ガブナー", "畳み掛ける");
check(ctx.api.flatDamage(gabnerFollowup).critDice.every(value=>value===0),
  "Gabner's post-hit rupture/consume critical bonus leaked into current-hit EV: "+JSON.stringify(ctx.api.flatDamage(gabnerFollowup).critDice));

// Damage increases granted for the next round / after a match result must not be
// folded into the current attack's static direct-damage value.
const cherik = findRow("中指末姉 チェリク", "お仕置き");
check(ctx.api.flatDamage(cherik).flatDice.every(value => value === 0),
  "next-round strike damage bonus leaked into the current attack");
const campanella = findRow("中指末弟 カンパネルラ", "浴びせ蹴り");
check(ctx.api.flatDamage(campanella).flatDice.every(value => value === 0),
  "next-round envy damage bonus leaked into the current attack");

// Command Seal max 9 / 3 yields one +3 damage contribution, not +9 duplicate contributions.
const rookDamageScaleTest = findRow("人差し指伝令：【紙片】ローク", "指令に従え");
check(ctx.api.flatDamage(rookDamageScaleTest).flatDice.every(value => value === 3),
  "Command Seal max/3 damage was not counted exactly once as +3");

// Conditional critical damage on the last die must be collected and stay scoped there.
const ege = findRow("人差し指遂行者：【紙片】エーゲ", "容赦なき処刑");
const egeShadow = String(ege.skill.effect||"").replace("クリティカルダメージ量+8","スキル威力+8");
const egeProbe = ctx.api.kindMods(egeShadow,ege.skill.type,ege.skill.dice,ege.persona,ege.skill).reasons;
const egeCrit = candidatesFor(ege).find(x =>
  String(x.source || "").replace(/\s/g,"").includes("クリティカルダメージ量+8"));
check(!!egeCrit && egeCrit.damageMetric === "crit" &&
  egeCrit.targets.includes(ege.dieRows.length - 1),
  "Ege conditional last-die critical +8 was not collected with correct scope: " +
  JSON.stringify({flat:ctx.api.flatDamage(ege).flatDice,crit:ctx.api.flatDamage(ege).critDice,
   candidates:candidatesFor(ege).map(x=>({source:x.source,metric:x.damageMetric,targets:x.targets,value:x.value,conditional:x.conditional,categories:x.conditionCategories,context:x.context,origin:x.origin})),
   probe:egeProbe.map(x=>({source:x.source,label:x.label,targets:x.targets,value:x.value,conditional:x.conditional,afterResolution:x.afterResolution,excludedRecipient:x.excludedRecipient,unresolved:x.unresolved,context:x.context}))}));

// Target vibration scaling is conditional, not a flat unconditional +3.
const toutetsu = findRow("カジノ警備員 トウテツ", "挙不者発見");
const toutetsuDamage = candidatesFor(toutetsu).find(x =>
  String(x.source || "").replace(/\s/g,"").includes("ダメージ量+1"));
check(!!toutetsuDamage && toutetsuDamage.conditional,
  "Toutetsu target-vibration damage scaling was not collected as a condition");

// Same-metric "代わりに" branches: keep the replacement value and exclude the prior one.
function branchCandidate(row, phrase) {
  return [...(row.passCandidates || []), ...(row.effectCandidates || [])]
    .find(x => String(x.source || "").replace(/\s/g, "").includes(phrase));
}
const momo = findRow("20区ユロージヴィ団長 モモ", "あなたが犯人だね！");
check(branchCandidate(momo, "スキルd値+2")?.branchExcluded === true,
  "Momo's <15 d-value branch was not replaced by the >=15 branch");
const anise = findRow("南部リウ協会5課フィクサー アニス", "メイド道南部陸式-鼓腹撃壌");
check(branchCandidate(anise, "マッチ威力+3")?.branchExcluded === true,
  "Anise's emotion-level 3 match-power branch was not replaced by level 5");
const hank = findRow("南部リウ協会6課フィクサー ハンク", "旋炎体脚");
check(branchCandidate(hank, "マッチd値+1")?.branchExcluded === true,
  "Hank's match-d-value branch was not replaced by skill-d-value");
const wCorpB = findRow("W社3級整理要員B", "空間切断");
check(branchCandidate(wCorpB, "スキル威力+3")?.branchExcluded === true,
  "W Corp B's <15 charge skill-power branch was not replaced by >=15");
const wCorpC = findRow("W社3級整理要員C", "次元の狭間");
check(branchCandidate(wCorpC, "スキル威力+1")?.branchExcluded === true,
  "W Corp C's <15 charge skill-power branch was not replaced by >=15");
const teamLeader = findRow("20区ユロージヴィ団長 モモ", "あなたが犯人だね！");
const teamLeaderDieBranches = [...(teamLeader.passCandidates || []), ...(teamLeader.effectCandidates || [])]
  .filter(x => /d値|d数/.test(String(x.label || "")) || /d値|d数/.test(String(x.source || "")));
check(teamLeaderDieBranches.some(x => x.branchExcluded === true),
  "Uroboros leader's <15 d-value branch was not excluded: " +
  JSON.stringify(teamLeaderDieBranches.map(x => ({source:x.source,label:x.label,context:x.context,branchExcluded:x.branchExcluded,origin:x.origin}))));

// Cross-metric "代わりに" branch from appendix passive text.
// Capture the current candidates before adding the branch gate to make the fixture auditable.
const verite = findRow("マルチクラック事務所代表 ヴェリテ", "高圧斬断");
const veriteBranchProbe = [...(verite.passCandidates || []), ...(verite.effectCandidates || [])]
  .filter(x => /マッチ威力|スキル威力/.test(String(x.label || "")))
  .map(x => ({label:x.label, source:x.source, value:x.value, conditional:!!x.conditional, branchExcluded:!!x.branchExcluded, context:String(x.context||"").replace(/\s/g,"").slice(0,90), origin:x.origin||""}));
check(veriteBranchProbe.some(x => x.label.includes("マッチ威力") && x.branchExcluded),
  "Verite alternative match-power branch was not held out of EV");
check(veriteBranchProbe.some(x => x.label.includes("スキル威力") && x.origin === "別冊パッシブ" && x.branchExcluded),
  "Verite alternative skill-power branch was not held out of EV");

const diagnosticRow = (persona, skill) => {
  const r=findRow(persona,skill),d=ctx.api.flatDamage(r);
  return {persona,skill,flatDice:d.flatDice,critDice:d.critDice,
    candidates:(d.damageCandidates||[]).map(x=>({source:x.source,label:x.label,value:x.value,conditional:x.conditional,metric:x.damageMetric,targets:x.targets,context:x.context,origin:x.origin}))};
};
const diagnosticCases=[
 diagnosticRow("ぽんぽん派構成員 メオ","不意打ち"),
 diagnosticRow("デッドラビッツ構成員 ハイド","打ち付けて潰す！潰す！潰す！"),
 diagnosticRow("笑う顔たち ダザイ","屠す刃"),
 diagnosticRow("南部シ協会5課フィクサー ジオ","苦しむ暇もねぇぞ"),
 diagnosticRow("西部センク協会3課フィクサー トウテツ","決闘というのは如何に対象の隙を付くか"),
 diagnosticRow("西部センク協会3課フィクサー スピノ","バレストラフォント"),
 diagnosticRow("東部センク3課フィクサー シュン","作法に忠実であれ")
];
console.log(JSON.stringify({
  checked: 63,
  candidates: rows.reduce((sum, r) => sum + (ctx.api.flatDamage(r).damageCandidates || []).length, 0),
  appendixPassive: true,
  targetCondition: true,
  criticalSource: true,
  conditionalToggle: true,
  veriteBranchProbe,
  diagnosticCases
}));
} catch (error) {
  console.log(JSON.stringify({ checked: 0, error: String(error?.stack || error) }));
  process.exitCode = 1;
}
