# アーキテクチャ改善 進捗

作業ブランチ: worktree `arch-refactor`（隔離）。基準コミット: `b18edc6`。

## ベースライン
- `node tools/verify.mjs`: 11/11 PASS。
- worktree 固有の注意: Windows の `core.autocrlf=true` で CRLF 展開されると
  `independent-boundary-audit.mjs` のバイト単位 freeze hash が失敗する。
  worktree では `core.autocrlf=false` + LF 正規化が必須。監査出力先 `tmp/` も必須。

## ラウンド1 — 単一情報源と Historical 除去
- [x] 監査ハーネス（index.html 読込・script 抽出・JSON 抽出・DOM モック・VM 実行）を `tools/app-sandbox.mjs` に集約
- [x] 11監査を新ハーネスへ移行（既存呼び出し元をすべて移行してから旧実装を削除）
- [x] 未使用の過去世代ルール実装3ファイルを削除
- [x] ドキュメント／コメントの参照先を実権威へ修正（参照切れ4件）
- [x] アーキテクチャガード（孤立ファイル・参照切れ・重複ハーネス）を追加し gate に登録（12 check 目）
- [x] `node tools/verify.mjs` 12/12 PASS
- [x] 独立レビュー（指摘2件を修正: 要素デフォルトの契約変更／ガード検出ギャップ）
- [x] コミット（アーキテクチャ改善ラウンド1）

## ラウンド2 — index.html 内の同一意味の集約
- [x] `friendFoe` / `critRateValue` の原文連結を `sourceText()` へ集約
- [x] リソース名の3重定義を `CONDITION_RESOURCE_NAMES` / `SELF_SCALING_RESOURCE_NAMES` と2つの正規表現へ集約
- [x] `node tools/verify.mjs` 12/12 PASS
- [x] 独立レビュー（ブロッカーなし／nit 1件: 正規表現メタ文字の未曾証明 → `escapeRe` を追加して3連結へ適用）
- [x] コミット（アーキテクチャ改善ラウンド2）

## ラウンド3 — 補正候補の契約表を単一化
- [x] `CANDIDATE_SOURCES` / `CANDIDATE_FIELDS` を新設し、フィールド名↔トグルIDの対応を1箇所へ集約（6箇所を置換）
- [x] `node tools/verify.mjs` 12/12 PASS
- [x] 独立レビュー（ブロッカーなし／nit 1件: 共有配列の参照エイリアス → `sources.push([...CANDIDATE_SOURCES[n]])` でコピー）
- [x] コミット（アーキテクチャ改善ラウンド3）

## ラウンド4 — UI 状態の所有権を明示化
- [x] 7つの UI 状態を `const ui={...}` へ集約（58参照を更新）、未使用 `damageVersion` を削除
- [x] `architecture-guard.mjs` に `topLevelMutable` 検査を追加（許可は `records` のみ）
- [x] ガードの検出を一時注入テストで実証（注入で exit 1／復元で exit 0）
- [x] `node tools/verify.mjs` 12/12 PASS
- [ ] 独立レビュー + コミット

## ラウンド5 — 循環依存の自動検出
- [x] `architecture-guard.mjs` に `cycles` 検査を追加（ローカル import グラフの DFS）
- [x] verify 第12チェックの正規表現に `"cycles":[]` を追加
- [x] 一時注入テストで検出を実証（相互 import 2ファイルで exit 1、復元後 exit 0）
- [x] 独立レビュー（ブロッカーなし／指摘3件を修正: 契約ドキュメントの6配列表記、絶対パス／`file://` import の解決と tools 外の基底名衝突排除、cycles の Set 重複排除）
- [x] `node tools/verify.mjs` 12/12 PASS
- [x] コミット（アーキテクチャ改善ラウンド5）

## ラウンド6 — EV 計算と DOM の疎結合化
- [x] `settings` を `values` / `checked` / `filters` / `conditions` の4マップへ分離し、`readSettings()` を唯一の DOM 境界として新設
- [x] 23ドメイン関数から `$()` 直接参照を除去（入口で `readSettings()` 同期）
- [x] `architecture-guard.mjs` に `domainDomLeaks` 検査を追加し、注入テストで検出を実証
- [x] `node tools/verify.mjs` 12/12 PASS
- [ ] 独立レビュー + コミット

## ラウンド7 — 単一ファイル内のドメイン境界
- [x] 23ドメイン関数を `domain` IIFE（`index.html:186-782`）へ移し、`Object.freeze` で公開
- [x] 監査 API の7関数だけをトップレベル別名として維持（`index.html:783`）、内部呼び出し76箇所（43行）を `domain.X()` へ変更
- [x] `architecture-guard.mjs` に `boundaryIssues` / `unboundedFunctions` を追加し、9配列すべてを gate が要求
- [x] `node tools/verify.mjs` 12/12 PASS
- [ ] 独立レビュー + コミット

## ラウンド8 — 描画性能の改善
- [x] `readSettings` / `filterKey` / `filteredRecords` / `render` を実測し、ボトルネックがソートの比較内 EV 再計算であることを特定
- [x] Schwartzian transform で `filteredRecords(cold)` を 13,180ms → 3,273ms（−75%）
- [x] `render(warm)` を 3,049ms → 1,194ms（−61%）
- [x] デバウンスをテキスト入力へ拡大（チェックボックスと select は即時維持）
- [x] 死にキー `critRate` / `targetCount` と `targetCountValue()` を削除（数値不変）
- [x] `node tools/verify.mjs` 12/12 PASS
- [x] コミット（描画性能改善）

## ラウンド9 — ソート/集計のEV再計算排除
- [x] 既定ソートの比較関数が毎回 `defaultValue()`（= `selectedValue`）を呼んでいたのを Schwartzian 化
- [x] `render()` の全行集計（平均・最高・条件補正）を1パスに融合
- [x] 交互A/B: `filteredRecords(cold)` 4,459ms → 303ms（14.7x）、`render(warm)` 1,168ms → 602ms（1.94x）
- [x] 並び順30パターン・描画6モード×9フィールドの完全一致を確認
- [x] `architecture-guard.mjs` に `sortComparatorRecompute` を追加（旧コードで検出、現行で空）
- [x] コミット・push

## ラウンド10 — ダメージEVの威力EV混入を修正
- [x] 「『X』に変更」分岐で分岐先ダメージEVの差分を `effectCandidates` に入れていたのを削除
- [x] 全数比較: 選択EV/全補正EV 56行、ダメージEV 22行が変化（最大 67.00）
- [x] `power-ev-purity-audit.mjs` を追加し `npm test` の13番目のゲートに（旧コード31件検出 → 修正後0件）
- [x] `node tools/verify.mjs` 13/13 PASS

## ラウンド11 — 属性指定の威力±N と OCR 折返しの計上誤り
- [x] 属性指定 `打撃スキルのダイス威力+2` が `applies()` の前方一致で全スキル型に通っていた（棒派ボス ロゼの「打撃+2 / 斬撃・貫通-2」が両方加算）→ 複合属性を分割し、属性一致時のみ計上
- [x] 同句の不一致分が素の `威力+2` として再抽出されていた → `〜スキルのダイス威力±N` の直前句では属性なしパターンを弾く
- [x] 行折返しで単位句が割れた資源スケーリング（`SAN15ごと\nに`）が `perUnit=false` になっていた → 空白除去して判定
- [x] `ocrMatchWrap`（`マ\nッチ威力`）と `舞台開始時` / `戦線離脱から復帰した時` / `破壊された時` を契機として追加
- [x] `時[、,：:]` / `とき[、,：:]` / `なければ` を条件判定に追加（「裁縫対象とマッチする時、」等）
- [x] 全数比較: 10行が変化（`棒派ボス ロゼ` 5行、`ボルトット工房フィクサー ハムレット` 5行）
- [x] `power-gate-purity-audit.mjs` を14番目のゲートに登録（`orphans` 解消）
- [x] `node tools/verify.mjs` 14/14 PASS

## ラウンド12 — 計上監査（残バケット）
- [x] 同一句節内の複数威力句を位置（context）で保持し、`kindMods` 後の補完と二重計上を解消
- [x] `deferredPower` の「次のR」判定を句内に限定（`次のR` が威力句より前・`得る/獲得` が同一句内）
- [x] 固有バフの段階表（`1：/2：/3：`）は数値を引数に1行を選び、全段合算を停止
- [x] `supplementMatchPower` の段階表数字境界切出しを重複判定より前に移動（`マッチ威力+11R`→`+1`）
- [x] 資源条件・資源スケールを威力句の直近タイミング句以降に限定（LCE AEDD 高圧電流放電 31→37）
- [x] OCR が資源名を改行する付与（`火\n傷4を得る`）を供給として検出
- [x] 対象所有の資源条件（`メインターゲットの沈潜が6以上`）を自己資源と誤認しない（開花E.G.O:壇香梅 27→30）
- [x] 自己破棄条件（`このスキルが捨てられたなら…威力`）を自己EVから除外（10行が減算、例: フロル 無限大の弾丸 46→42）
- [x] 残バケットの結論: `negativeWordPositiveValue` 127件は検出器の偽陽性、`overlap` 49組は別条件、`large` 3件は上限最大値の仕様、`otherRecipient`/`afterResolutionLeak` は0
- [x] `match-power-independent-audit.mjs` に自己破棄条件の除外を追加、`architecture-guard.mjs` のトップレベル許可へ `selfDiscardCondition` を追加
- [x] `node tools/verify.mjs` 14/14 PASS

## ラウンド13 — 資源供給のて形と最大値到達
- [x] 資源獲得の `Nを得て`（て形）を供給として検出（ハイド `業火熱暴走` 19→23、ハムレット `充刀流-切り崩し` 20→24）
- [x] 資源しきい値が単一R供給で届かなくても、同名バフの最大値がしきい値以上なら到達可能として `+N` を解決（フロル `もっと多くの血を！` 35→44、`血に染まった手` max10）
- [x] 全数比較: 3行のみ変化（上記2行とフロル）
- [x] `node tools/verify.mjs` 14/14 PASS

## ラウンド19 — 別冊コーパスの取得と全データ検証の完成
- [x] 公式Dropbox配布フォルダ(X @limbustrpg ポスト 2100415189942489584 のツリー)を特定し、別冊『アンロックド・シンク』(630頁)を取得・抽出
- [x] appendix 5795文を別冊で検証: 5784文が文字単位一致、残り1文は本編レクイエムの既知改ページ例外
- [x] 統合コーパス(3冊+別冊)で全15391文を検証: **ミス1**(既知例外のみ)。埋め込みデータに文字破損なし
- [x] 別冊抽出版を tools/provenance/betsatsu.txt に同梱し corpus-verify ゲートを appendix まで拡張(別冊のみ環境では報告のみで pass)
- [x] `node tools/verify.mjs` 15/15 PASS

## ラウンド18 — 最後の未裁定項の恒久化
- [x] matching スコープ(属性ダイス威力)の targets 検証: 属性がダイス効果文に現れないダイスへの誤割当 0 件
- [x] 「クリティカル失敗時：ダメージ量減少5を得る」(双鉤海賊団 ローク)を裁定: 事後条件で得る将来攻撃へのデバフなので除外が正しい。reference.md 58行に「得る」形の行を追記し未裁定項を解消
- [x] `node tools/verify.mjs` 15/15 PASS

## ラウンド17 — 原典PDFテキスト層コーパス照合の導入
- [x] 原典PDF(LIMBUS_BUILD_TERMINAL リポジトリ `data/provenance/*.txt`、PyMuPDF 抽出済み)を使い、本編・E.G.O の埋め込みテキストを文単位で照合する `tools/corpus-verify.mjs` を追加
- [x] 照合結果: 本編+EGO 5571文中5570文が文字単位一致。唯一の非一致はレクイエム「死ぬまで走れ、デュラハンよ」(原典219/220頁の改ページで分断。データ側の結合が正しい)。茜さす剣の「増加１」は全角数字の正規化漏れで、データは正
- [x] appendix 人格(9947文)は3冊の原典に未掲載のため対象外。コーパス不在環境では skip
- [x] 正規化: 長音記号(原典―/データー)、全角数字、`PAGE n` マーカー、編集上の句点補い
- [x] `node tools/verify.mjs` 15/15 PASS(新ゲート含む)

## ラウンド16 — 緩い「Xだけ」による威力値の誤 null 化
- [x] perUnit 判定の `.{1,10}だけ` が同一句内の別効果（「戦闘解除時、経過Rだけ出血と呪いを得る」）に反応し、実スケーリングが無い威力句の値を null 化していた。値の null 化には厳密な単位句（ごとに／につき／数だけ／数の／人数だけ／数値..だけ／/Nだけ）だけを使う
- [x] 鬼門事務所フィクサー シュウコン の次R「斬撃威力増加1を得る（最大2）」が全スキルで 0 計上だったのを +1 に修正（呪華 20→22、化生舞台 22→24、散華刃 36→40、血彩一閃 36.5→39.5、妖刀投擲 13.5→14.5）
- [x] 全数比較: 5行のみ変化（すべて シュウコン）。manualMatchOffset 対称性・資源供給二重計上・列挙分岐の各スイープは欠陥 0 件
- [x] `node tools/verify.mjs` 14/14 PASS

## ラウンド15 — 「代わりに」排他分岐の同一指標置換
- [x] 同じ指標（ダメージ量／クリティカルダメージ量）を「代わりに」で置き換える分岐で、置換前と置換後を同時に加算しない。置換前を探す範囲は同一句節から 1 句節前まで
- [x] 東部シ協会3課フィクサー「閃弓」クリティカル 16+44=60 → 44（ダメージEV 113→97）、炎拳事務所フィクサー「焼き尽くす」+1+3=+4 → +3（43→41）、炎拳事務所フィクサー ハイド「業火熱暴走」+2+2=+4 → +2（31→27）、人差し指遂行者：【紙片】エーゲ「逆らうつもりですか？」ダイス2 クリティカル 3+6=9 → 6（34→31）
- [x] tools/reference-derived-oracle.mjs と tools/clean-room-oracle.mjs に同一規則を実装（クリティカル語が改行で分断される「ク\\nリティカル」も結合してから判定）。全数比較は 4 行のみ変化
- [x] `node tools/verify.mjs` 14/14 PASS

## ラウンド14 — 資源スケールの上限解決と列挙獲得
- [x] 資源スケール（`狂信2ごとに+1` など）は既知の供給量で計算し、未知の供給源があってもスキル側の `（最大N）` へ丸めない。N社大槌 ロジン 5行など20行が減算（例: 思考停止 22→13、退廃的な祈り 40.5→22.5）
- [x] 供給源が未検出でも同名バフの最大値がある場合は、その最大値を上限にスケール値を出す（狂信 max10・2ごと → 最大+5。N社 握らんとする者 カンパネルラ 4行、例: 退廃の審判 80→60）
- [x] 列挙された資源獲得（`出血3と呪い2を得る`）を各資源の供給として検出（シュウコン `呪華` 18→20）
- [x] 全数比較: 25行が変化（減算24行・加算1行）。スケール候補の上限超過が解消
- [x] `node tools/verify.mjs` 14/14 PASS

## 収束判定
- 孤立モジュール0、参照切れ0、ハーネス重複0、過去世代ルール0、トップレベル可変束縛は `records` のみ（すべて自動検査で固定）。
- 同一意味の実装は `app-sandbox` / `sourceText` / リソース名 / 補正候補契約 / `ui` へ集約済み。
- ADR-0003 で4案を比較し、監査契約を維持する案Aを採択。
- 残件は R3-3（監査オラクル契約の明文化）のみ。

## 意思決定
- ADR-0001: 監査ハーネスの集約（独立性は判定ロジック側で維持）
- ADR-0002: 単一ファイル配布契約の維持（index.html を分割しない）
- ADR-0003: UI 状態を単一 `ui` オブジェクトへ集約（4案比較・案A採択）
- ADR-0004: EV 計算と DOM の疎結合化（4案比較・案A採択、既知のトレードオフを記録）
- ADR-0005: 単一ファイル内のドメイン境界（4案比較・案A採択、Deletion Test とallowlist規範）
