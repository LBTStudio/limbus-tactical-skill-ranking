# UX 改善レポート — 戦術スキル期待値ランキング (index.html)

- Date: 2026-12-07
- Method: `$ux-audit`（実機ウォークスルー）→ `$impeccable`（視覚/UX 修正）→ `$transitions-dev`（状態遷移モーション）の順で実施。Playwright / Chromium、`http://127.0.0.1:4173/index.html` でローカル配信して実測。
- 詳細な所見一覧は `ui-review/FINDINGS.md`（15 件）、CSS 在庫計測は `node ui-review/inventory.mjs` で再実行可。

## 検証サマリ（Reported → Verified）

| 項目 | 修正前 | 修正後 |
|---|---|---|
| `node tools/verify.mjs`（EV 15 ゲート） | **15/15 PASS, exit=0** | **15/15 PASS, exit=0**（最終再実行、FAIL/ERROR 0 件を実測） |
| `--transition` トークン | 未定義（transition 3 箇所が無効） | `0.15s cubic-bezier(0.22,1,0.36,1)` で有効（computed style 実測） |
| console error | favicon 404 あり | **0 件**（実測） |
| 条件パネル開閉 | `display` 即時切替 | grid-rows アコーディオン **7px → 207.5px** を実測 |
| CSV 出力フィードバック | 無し | `✓ 出力しました` → 1.8s 後 `CSV出力` に復帰を実測 |
| タップ領域 (pointer:coarse) | checkbox 16px / input 34px | **checkbox 20px / input 38px / button 9px 12px** を CDP タッチエミュレーションで実測 |
| 数値表記 | `9336.5` / `4035.0` | `9,336.5` / `4,035` に統一（実測） |
| 閉パネルのフォーカスリーク（2次パスで発見） | 折りたたんだ条件パネルの中身が Tab でフォーカス可 | `visibility:hidden` で遮断（実測 `focused:false`） |
| タブのキーボード操作（2次パスで発見） | 矢印キー非対応・tabpanel 無し | ←/→/Home/End 切替＋roving tabindex＋`aria-controls`/`role=tabpanel`（実測 ArrowRight→damage view） |

## Before / After スクリーンショット（`ui-review/`）

| 状態 | Desktop 1440px | Mobile 390px |
|---|---|---|
| Before | `before-desktop-top.png` | `before-mobile-top.png` / `before-mobile-tabs.png` / `before-mobile-table.png` |
| After | `after-desktop-top.png` | `after-mobile-top.png` / `after-mobile-actions.png` / `after-mobile-table.png` |
| フロー記録（監査時） | `flow-search-results.png` / `flow-empty-state.png` / `flow-derived-expanded.png` / `flow-damage-view.png` | 〃 |

目に見える差分: before-mobile-top では CSV ボタンがチェックボックス行に紛れ、`条件補正 9336.5` が区切り無し。after-mobile-top/actions では CSV ボタンが独立行・右寄せ・大型化、チェックボックス 20px、数値は `9,336.5` / `4,035`。

## 最も重要な改善 5 つ

1. **壊れていた transition の復活（バグ修正）** — `--transition` が `:root` に定義されておらず、ボタン/タブ/ソートヘッダの色遷移 3 箇所が CSS として無効だった。トークンを定義して復活。evidence: `#export` の computed transition = `background 0.15s cubic-bezier(0.22,1,0.36,1)`（`.view-tab` / `.sort-head` / `tbody tr` も同様に実測）。
2. **状態変化のフィードバック** — 絞り込み・並び替え・タブ切替・ページングで 100 行の表が瞬時に入り替わっていた問題に、`@keyframes t-fade-in`（`is-swap` 再発火）で薄いフェードを追加。条件付き補正パネルは grid-rows アコーディオン化（実測 7px → 207.5px のアニメーション）。CSV 出力は `✓ 出力しました` 表示（1.8s で復帰、実測）。
3. **入力の触り心地** — `:active` 押下 `translateY(1px)`（17 個のボタン）、行 hover への `background-color` transition、生 hex 5 件（`#69350b` 等）の `:root` トークン化（`--btn-*` / `--purple-*`）。
4. **モバイルのタップ領域と横スクロール** — `@media(pointer:coarse)` で checkbox 16→20px、input 34→38px、button padding 7px 10px→9px 12px（CDP `Emulation.setTouchEmulationEnabled` で実測）。`.tablewrap` に thin スクロールバー＋`@keyframes` フェード。モバイル幅で 786px が隠れている状態の横スクロールを実測。
5. **モバイル配置・表記・壊れの解消** — ≤900px で CSV ボタンを独立行・右寄せ、検索入力幅を `min(230px,100%)` に、条件補正数値の 3 桁区切り統一、空状態に再確認ガイド（`.empty-sub`）追加、data-URI favicon で console error 0。

## 追加バグ修正（2 回目の探索パスで発見）

1. **折りたたみパネルのフォーカスリーク（今回の修正で入った退行）** — grid-rows アコーディオン化により、閉じた条件パネルの中身が `opacity:0` で不可視のままキーボード Tab で到達できていた（旧 `display:none` ではタブ順から外れていた）。`.conditional-filters-inner` に `visibility:hidden`＋閉方向のみ遅延を付け、実測で `focused:false / visibility:hidden`、開時は可視かつ操作可を確認。
2. **検索入力幅の縮み（同様に退行）** — `width:min(230px,100%)` がデスクトップで 202px まで縮めていた。`width:230px;max-width:100%` に修正し実測 230px に復帰。
3. **タブのキーボード操作と ARIA 完装** — `role=tablist/tab` を使いつつ矢印キー非対応・`aria-controls`/tabpanel 無しだった。←/→/Home/End での移動＋即切替、roving tabindex（非アクティブ tab は `-1`）、`aria-controls="viewPanel"`＋`role="tabpanel"` を追加。実測: `ArrowRight` → damage view 切替＋`aria-selected` 更新。
4. **`#pageInfo` に `aria-live="polite"`** — ページ/件数の変化がスクリーンリーダーに伝わらなかった。

調査したが問題無かったもの: CSV は BOM（`\ufeff`）＋クォート エスケープ済みで Excel 対応済み、ソートヘッダは `aria-sort` 実装済み、空状態の `colspan=12` は実際の列数 12 と一致。

## ユーザー報告 2 件の修正（3 回目のパス）

1. **「所属が一つのタグごとに分割されない」** — 人格セルが `別冊・同期化 · 黒雲会` のように区分と所属を一つのテキストに結合していた問題。所属を独立したタグ（`<span class="pill aff-pill">所属: 黒雲会</span>`）に分離。また補正内訳の `対象:速度・点穴-ダザイ` のような複数条件値の「・」結合も、値ごとの独立タグ（`.cond-tag`）に分割。実測: `所属: ラ・マンチャランド` 表示、`対象:` が `HP` / `火傷と振動の合計` の個別タグに分割。なおデータ上 278+145 人格で所属文字列に複数値（区切り入り）は 0 件のため、分割対象は表示側の結合のみ。
2. **「脚力などの効果がカーソルを合わせても表示されない」** — スキル効果本文・ダイス効果・固有バフの説明（`unique_buffs.desc`）が UI のどこにも出ていなかった問題。(a) スキル名に `title` で効果＋各ダイス効果の全文ツールチップを追加（実測: 黒獣 卯 奥義-雲解顕現 で「使用時：呼吸20と脚力【卯】3を得る…」を hover 表示）、(b) 補正内訳中の固有バフ名（脚力【卯】・点穴-ダザイ・指令の加護 等）に点線下線＋`title` で定義ツールチップを追加（実測: `点穴斬-アラキ` で段階表を表示）。

実装中に自発見・即修正: 対象値分割を用語ラップ後に実行すると `title` 属性内まで誤分割して HTML が壊れるため、順序を「分割 → ラップ」に入れ替え。6 ビュー（既定・ダザイ・ヨーゼフ・蜘蛛の巣・アニス・ヴェリテ）でタグ/用語要素内の壊れたマークアップ 0 件を確認。

## 補正内訳の表記統一と抜け監査（4 回目のパス）

**表記の統一**（表示のみ・EV 計算は不変）:
- 多重接頭辞の解消: `固有/パッシブ: 固有バフ:点穴-ダザイ: スキル威力 +1` → `固有/パッシブ「点穴-ダザイ」: スキル威力 +1`、`スキル効果: 他スキル:殺手 / スキル効果: 威力増加 +2` → `スキル効果: 他スキル「殺手」: 威力増加 +2`、`スキル効果: ダイス2: …` → `スキル効果（ダイス2）: …`
- ダメージ内訳の整饬: `クリティカル +2/ダイス + 明記分` → `クリティカル +2 / ダイス（明記分含む）`、`ダメージEV(1体) +82.00` → `合計 +82.00（1体あたり）`（render の `ダメージEV:` 接頭辞との重複解消）
- `d数` → `d値` に表記統一、`d増加 d値 +N` → `d値 +N`
- 実測: 8 ビュー（既定・ダザイ・ヨーゼフ・蜘蛛・アニス・ヴェリテ・呼吸・脚力）の全内訳行で表記違反（残存チェーン・旧表記・括弧破損）**0 件**、console error 0

**抜けの監査**（全 2,467 レコードを in-page スキャン）:
- 値が非ゼロなのに内訳が空の行: **0 件**
- 旧フィルタ `\+0(?!\d)` が `+0.5` 等の非ゼロ小数を誤って落とす理論バグを発見 → `\+0(?:\.0+)?(?![\d.])` に修正（実データでは誤落とし 0 件＝実害は未発生だったが、構造として修正）
- passive/effect の内訳は EV 候補と 1:1 で生成される構造のため、表示フィルタ以外の経路での欠落は無し

## まだ未解決のもの

1. **モバイルの行の高さ** — before/after で表の見た目がほぼ同じなのはこのため。行の高さを作っているのはダイス内訳ブロック（D1…Dn）の内容量であり、CSS では縮まない。折りたたみや列持ち替えなど情報設計の変更が必要（今回のスコープ外として保留）。
2. **モバイルでの横スクロール affordance** — スクロールバー整備はデスクトップで有効だが、タッチ端末はオーバーレイ表示のため静止時には見えない。先頭列の影やヒント表示など別の手だてが要る。
3. **ページャの `0件` 表示** — 空状態時のみ形式が変わるが機能しているため、今回は変更せず（判断として維持）。
4. `--fs-xs: 11px` の補助文字密度 — データツールとして意図的な密度と判断し維持（`FINDINGS.md` の Probably fine）。

## 自分で開いて試せる最終版

```powershell
# repo root を配信する任意の静的サーバーで起動（検証に使ったもの）
node C:\Users\hanap\AppData\Local\Temp\opencode\serve.mjs
# → http://127.0.0.1:4173/index.html
```

確認チェックリスト（上の 5 改善に対応）:
1. 行 / ボタン / タブに hover → 色が 0.15s でなじむ。ボタン押下で 1px 沈む。
2. 『条件付き補正も加算』を off/on → パネルがアコーディオンで開閉。チェックを外すと表がフェードして入替。
3. `CSV出力` をクリック → ダウンロード＋ `✓ 出力しました` 表示。
4. DevTools の device toolbar で 390px 幅＋タッチ → チェックボックス/入力/ボタンが大きい。CSV ボタンが独立行。
5. 検索に存在しない語（例: `zzz`）→ 空状態に見直しガイド表示。console に error が出ない。
6. キーボードのみで操作: Tab 移動で閉じた条件パネルに迷い込まず、タブ上で ←/→ キーでビュー切替。
7. スキル名にカーソルを合わせる → 効果＋各ダイスの効果全文。補正内訳の固有バフ名（点線下線）に合わせる → 定義。人格セルの「所属:」タグと内訳の対象条件タグ（個別分割）を確認。
8. 補正内訳を開く → 行ごとに源が一意（`固有/パッシブ（別冊）`・`固有/パッシブ「バフ名」`・`スキル効果（ダイス2）`）、ダメージ側は `合計 +N（1体あたり）` 表記。

再検証コマンド: `node tools/verify.mjs`（15/15 PASS, exit=0）/ `node ui-review/inventory.mjs`（CSS 在庫）
