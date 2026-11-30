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

## プロダクト判断（保留）

- 広域スキルのダメージEVを「1体あたり」のままにするか、指定人数で乗算するか。
  後者は表示数値が変わるため実装していない。`docs/architecture/TASK-POOL.md` に
  `P-1` として記録し、利用者の決定を待つ。
- `critRate` / `targetCount` の入力 UI を復活させるか。
  復活させればキャッシュキーと EV 計算の契約を再設計する必要がある。
  同じく `P-2` として保留。
