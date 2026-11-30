# 描画性能の計測と改善

## 計測環境
`tools/app-sandbox.mjs` の `loadApp()` で `index.html` のスクリプト全体を
`node:vm` 上で実行し、`node:hrtime.bigint()` で反復平均を算出。
データは2,467スキル・28,382句節。再現スクリプトは `tmp/bench-*.mjs`（git 管理外）。

## 改善前（ベースライン）

| 操作 | ms/call |
|---|---:|
| `readSettings()` | 0.059 |
| `filterKey()` | 0.065 |
| `filteredRecords()`（cold） | 13,179.87 |
| `render()`（warm） | 3,049.19 |

部品計測: `sortFn` 207ms、`sortValue` 265ms、`conditionalBonus` 201ms、
`selectedValue` 241ms（いずれも2,467行）。

**結論: `readSettings()` はボトルネックではない。** 28要素の DOM 走査は
0.059ms であり、デバウンス対象を広げるより、EV 計算の重複除去が優先された。

## 原因
`filteredRecords()` のカスタムソートが比較のたびに
`domain.sortValue(a,...)` と `domain.sortValue(b,...)` を呼んでいた。
比較回数 × EV 計算が累積し、13秒に達していた。

## 改善

1. Schwartzian transform を導入。ソート前に各行のキーを1度だけ計算し、
   `rows=rows.map(r=>({r,k})).sort(...).map(x=>x.r)` に変更。
2. デバウンスをテキスト入力へ拡大（チェックボックスと select は即時性を維持）。
3. DOM に存在しない `critRate` / `targetCount` の死にキーと、
   常に1を返す `targetCountValue()` を削除（数値は不変）。

## 改善後

| 操作 | 改善前 | 改善後 | 変化 |
|---|---:|---:|---:|
| `readSettings()` | 0.059 | 0.01 | 元から軽量（差は計測ノイズ） |
| `filterKey()` | 0.065 | 0.01 | 元から軽量（差は計測ノイズ） |
| `filteredRecords()`（cold） | 13,179.87 | 3,272.86 | **−75%**（ソートキー事前計算による） |
| `render()`（warm） | 3,049.19 | 1,193.57 | 計測間で変動（8: 838〜1,194ms）。本差分は render 本体を変更していないため、改善の帰属は主にソート-key 生成の分離と計測条件の差 |

`readSettings()` / `filterKey()` は元から0.1ms以下であり、デバウンス対象を
広げること自体は性能改善ではない。むしろ連続入力時の再描画回数を減らすための変更である。
`render(warm)` の残り約1秒は、表示100行の EV 計算（約105ms）と
文字列構築・DOM 更新であり、いずれも必須処理。
これ以上の短縮は表示内容の変更を伴うため、ここで収束とする。

## 改善（第2次）

第1次の Schwartzian 化はカスタムソート側にしか入っておらず、**既定ソートの比較関数は
比較のたびに `defaultValue()`（= `selectedValue` / `conditionalBonus`）を呼んでいた**。
比較回数は O(n log n) なので、2,467行で EV 計算が数万回走っていた。これが残っていた最大の原因。

1. 既定ソートも Schwartzian 化。`rows.map(r=>({r,k:defaultValue(r)})).sort(...)` に統一し、
   キー計算を1行1回にする。
2. `render()` の全行集計を1パスに融合。平均・最高・条件補正（候補/適用）で
   同じ EV を4回走査していたのを1回にまとめた。出力は全6モードでバイト一致を確認済み。

### 同一ハーネスでの交互 A/B（4回交互、中央値）

| 操作 | 改善前 | 改善後 | 倍率 |
|---|---:|---:|---:|
| `filteredRecords()`（既定ソート, cold） | 4,459 | 303 | **14.7x** |
| `filteredRecords()`（`selected` 列ソート, cold） | 4,039 | 461 | **8.8x** |
| `filteredRecords()`（`all` 列ソート, cold） | 3,783 | 388 | **9.7x** |
| `filteredRecords()`（`persona` 列ソート, cold） | 3,313 | 223 | **14.9x** |
| `render()`（rows キャッシュ済み, warm） | 1,168 | 602 | **1.94x** |

**順序の同一性**: 6ソートモード × 5列（既定 / selected / die / all / persona）の
計30パターンで、行の並び（人格・スキル・ダイスindex）の SHA-1 が改修前後で完全一致。
**描画の同一性**: 6モード × 9フィールド（件数・平均・最高・人格数・条件補正・対象条件・
ページ情報・HTML長・先頭400字）が完全一致。

計測の絶対値は実行ごとに±30%程度振れる（GC・JIT）。帰属の判断は同一プロセス内で
交互に測った中央値で行う。単発の前後比較は採らない。

## 再発防止（仕組み）

`tools/architecture-guard.mjs` に `sortComparatorRecompute` を追加した。
`filteredRecords()` 内の `.sort((a,b)=>...)` 比較関数が `defaultValue(` または `domain.`
を呼んでいたら fail する。旧コード（比較内で `defaultValue(b)-defaultValue(a)`）を
与えると実際に検出し、現行コードでは空になることを確認済み。
「記録」ではなく `npm test` の12番目のゲートとして物理的に塞いでいる。

## ダメージEV混入の修正（第3次）

### 症状
「『X』に変更」系のスキルで、**分岐先スキルのダメージEV差分がマッチ威力EVに加算**されていた。

```
中指末姉 チェリク / しばき倒す
  base 34, 「俺のヘアクｰポォオオオン！！！」のダメージEV 40.00
  → effectCandidates に value: (40-52)/3 = -4 が入り、3ダイスに加算
  → 選択EV 31（本来 43）
```

### 原因
`index.html` の分岐処理で、ダメージEVの差分を `effectCandidates` に押し込んでいた。

```js
// 修正前: ダメージ差分を威力候補として登録
const altDamage = domain.damageValue(alt), delta = altDamage - domain.damageValue(r);
r.effectCandidates.push({ label: `…のダメージEV …`, value: delta/diceCount, … });
```

威力EV（マッチ期待値）とダメージEVは**別系統の指標**であり、
ダメージ差分を威力候補に入れると二重計上になる。

### 修正
威力候補への push を削除。分岐先スキルのダメージは `conditionalSkill`
（ダメージビュー専用）にのみ保持する。内訳の注記も残したまま。

### 影響（2,467行の全数比較）
| 指標 | 変化 |
|---|---:|
| 選択EV / 全補正EV が変化した行 | **56** |
| ダメージEV が変化した行 | **22** |
| 最大変化幅 | 67.00 |

例: `中指末姉 チェリク / しばき倒す` 31 → **43**（威力+3×3ダイス=+9 が正しい加算）
例: `双鉤海賊団副船長 アリス / 信じないのなら` 22 → **14.5**

### 再発防止
`tools/power-ev-purity-audit.mjs` を追加し、`npm test` の13番目のゲートにした。
威力EVに入る候補が「威力 / d値 / d数」由来のみで構成されていることを検証し、
ダメージ系の語（ダメージ・固定HP・クリティカル・回復量など）だけを持つ候補が
加算されていたら fail する。旧コードでは31件検出、修正後は0件。

## プロダクト判断（保留）

- 広域EVの新設は「しない」と決定した（P-1 = C）。ダメージEVは「1体あたり」のまま、
  広域であることは表示 pill のみで伝える。コード変更は不要。
- `critRate` / `targetCount` の入力 UI は復活させない（P-2 = 復活させない）。
  死にキーは削除済みで、動作に問題はない。
