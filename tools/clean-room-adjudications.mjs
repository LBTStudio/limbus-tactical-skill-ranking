// クリーンルーム v3 が取りこぼした文脈の個別裁定。
// 各項目は原典の逐語引用（quote）とリファレンスの条文（cite）を添えて確定した。
// flags は原文と条文による個別裁定の結果。quote / cite がその根拠。
export const ADJUDICATIONS = [
 {p:"東部親指ソルダートIIII バベル",s:"接射",src:"威力-5",quote:"弾丸を消費できなかった場合、ダイス",cite:"reference.md:37,69 — 威力句と同一句節のタイミング語は事後",flags:{"afterResolution":true,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"薬指点描派ドーセント ゲルマン",s:"酸素に触れたヘモグロビン",src:"貫通威力増加1",quote:"対象が薬指所属ならを追加で付与",cite:"reference.md:37,69 — 威力句と同一句節のタイミング語は事後",flags:{"afterResolution":true,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"20区ユロージヴィ団長 モモ",s:"核心を突く",src:"マッチ威力増加（最大3）",quote:"[結束]：自分以外の結束スキルを使用している味方の数/2だけ",cite:"reference.md:274 — 味方の数だけは自己 scaling、受益者は自分",flags:{"afterResolution":false,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"20区ユロージヴィ団長 モモ",s:"あなたが犯人だね！",src:"全ダイス威力+0~1",quote:"[結束]：戦闘開始時、このRの自分以外の結束スキルを使用している\n味方の",cite:"reference.md:25,35,38 — 明示的自我除外・特定味方付与・受け手未確定",flags:{"afterResolution":false,"excludedRecipient":false,"recipientUnresolved":true}},
 {p:"20区ユロージヴィ団長 モモ",s:"あなたが犯人だね！",src:"マッチ威力+1（最大2）",quote:"[結束]：戦闘開始時、このRの自分以外の結束スキルを使用している\n味方の全ダイス威力+0~1\n対象の振動6につき",cite:"reference.md:25,35,38 — 明示的自我除外・特定味方付与・受け手未確定",flags:{"afterResolution":false,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"ワザリングハイツ・ワイルドハント エーゲ",s:"葬送曲-新月",src:"の威力+4",quote:"未半数的中時、次のダイス",cite:"reference.md:37,69 — 威力句と同一句節のタイミング語は事後",flags:{"afterResolution":true,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"ロボトミーE.G.O::厳粛な哀悼 ベキリー",s:"ヴァニタートゥム",src:"スキル威力+1（最大2）",quote:"保有弾丸数が10以上なら攻撃的中時、沈潜1を付与対象の沈潜6ごとに",cite:"reference.md:37,69 — 威力句と同一句節のタイミング語は事後",flags:{"afterResolution":true,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"ラ・マンチャランド姫 エミール",s:"パレードは幻想と共に",src:"スキル威力+2（最大4）",quote:"破裂を2消費亜流エミール祝血終式-グランドフィナーレは万雷の喝采と共に貫通：色欲広域：対象3体対象の出血6ごとに",cite:"reference.md:37,69 — 威力句と同一句節のタイミング語は事後",flags:{"afterResolution":true,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"笛吹きの音楽隊指導官 サンジェルマン",s:"［同調最終楽章 『我ら』］",src:"スキル威力増加（最大5）",quote:"自分以外の笛吹きの音楽隊所属の味方の数だけ",cite:"reference.md:274 — 味方の数だけは自己 scaling、受益者は自分",flags:{"afterResolution":false,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"笛吹きの音楽隊",s:"大合奏",src:"スキル威力増加（最大3）",quote:"使用時：呼吸を自分を除く味方の数だけ消費し、消費した呼吸の数だけ",cite:"reference.md:274 — 味方の数だけは自己 scaling、受益者は自分",flags:{"afterResolution":false,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"命脈相談窓口 受話器",s:"鳴り止まないコール",src:"威力増加1",quote:"使用時：対象のデバフが2種以上なら、同じ速度の味方にランダムな属性を付与",cite:"reference.md:25,35,38 — 明示的自我除外・特定味方付与・受け手未確定",flags:{"afterResolution":false,"excludedRecipient":true,"recipientUnresolved":true}},
 {p:"ピークォド号船長",s:"最後まで追跡しろ！",src:"威力増加1",quote:"最大共鳴数が4以上なら、援護攻撃を付与した味方に傲慢と傲慢ダメージ量増加2を付与",cite:"reference.md:274 — 味方の数だけは自己 scaling、受益者は自分",flags:{"afterResolution":false,"excludedRecipient":false,"recipientUnresolved":true}},
 {p:"20区ユロージヴィ 隊長",s:"大義のための回収",src:"マッチ威力+1（最大5）",quote:"戦闘開始時：自分を除いた全味方の振動を1名ごとに最大3まで奪う\n使用時：自分の振動9ごとに",cite:"reference.md:274 — 味方の数だけは自己 scaling、受益者は自分",flags:{"afterResolution":false,"excludedRecipient":false,"recipientUnresolved":false}},
 {p:"中指末兄・末姉",s:"苦痛を刻む",src:"スキル威力+2",quote:"戦闘開始時：仕返し対象状態の敵がいるなら、次のRに両隣の味方に嫉妬威力増加1を付与使用時：対象が仕返し対象なら",cite:"reference.md:25,35,38 — 明示的自我除外・特定味方付与・受け手未確定",flags:{"afterResolution":false,"excludedRecipient":false,"recipientUnresolved":false}}
];
