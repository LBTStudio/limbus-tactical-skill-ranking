# カラーパレット

参照: https://github.com/Ironraptor3/limbus-colortemplates （MIT, `limbus.colortemplate`）

## 採用した色と意味

参照リポジトリは Limbus Company の UI / 執行人テキスト色から抽出した
oklab ベースのパレットを提供している。既存のセマンティック役割を保ったまま、
対応する明るい色を採用した。

| CSS 変数 | 旧値 | 新値 | 参照リポジトリの名前 | 備考 |
|---|---|---|---|---|
| `--gold` | `#C9A96E` | `#C9A96E`（維持） | — | 文字色は元の値に復元 |
| `--gold2` | `#E6C98E` | `#E6C98E`（維持） | — | 選択 EV・見出し。元の値に復元 |
| `--green` | `#9EBB9A` | `#9EBB9A`（維持） | — | 加算 highlight。元の値に復元 |
| `--red` | `#D58B83` | `#D58B83`（維持） | — | 警告。元の値に復元 |
| `--purple` | `#B9A4DB` | `#B9A4DB`（維持） | — | 派生スキル pill 文字。元の値に復元 |
| `--focus` | `#E6C98E` | `#E6C98E`（維持） | — | 元の値に復元 |
| `--line` | `#303D49` | `#69350b` | `browndark` | Gregor。茶色の境界線（非文字） |
| derived pill bg | `#30283D` | `#30283D`（復元） | — | 文字色復元に合わせて元の背景へ |
| derived pill border | `#67557F` | `#67557F`（復元） | — | 同上 |
| button bg | `#3A3327` | `#69350b` | `browndark` | Gregor |
| button border | `#8B744C` | `#a86f3c` | `tandark` | Text Special |
| button hover | `#4A4030` | `#9f6a3a` | `brownlite` | Status Neutral |

## 文字色の復元（最終）

暖色への再構成時に文字色まで明るく変更したところ、
利用者から「文字色は前のバージョンの方が良かった／きもちわるい」との指摘があった。
文字色（`--gold` / `--gold2` / `--green` / `--red` / `--purple` / `--focus` と
派生 pill の背景・枠）はすべて元の値へ復元した。

暖色は非文字の面にのみ残した: 境界線 `--line:#69350b`、
ボタン背景 `#69350b` / 枠 `#a86f3c` / hover `#9f6a3a`。
これにより可読性は元の水準を保ちつつ、UI のアクセントは Limbus 由来の茶色系になる。

教訓: 利用者の「暖色にして」は、文字色まで明るく変えろという意味ではなかった。
可読性に関わる文字色は変更せず、装飾面だけを変えるのが安全である。

## コントラスト検証

背景 `#101419` / 行 `#171E25` に対して WCAG 相対輝度から算出:

| 組 | 比 | 判定 |
|---|---:|---|
| gold / bg | 9.85 | AA 以上 |
| gold2 / bg | 15.51 | AA 以上 |
| green / row | 5.50 | AA 以上 |
| red / row | 9.13 | AA 以上 |
| purple / derived bg | 6.49 | AA 以上 |
| purple / bg | 12.09 | AA 以上 |
| gold2 / thead | 12.22 | AA 以上 |
| gold2 / selected | 11.71 | AA 以上 |
| button text / button bg | 8.33 | AA 以上 |

境界線（装飾）は 1.61 でテキスト要件の対象外。

## 検証
- `node tools/verify.mjs`: 12/12 PASS
- Playwright で `http://127.0.0.1:8899/index.html` を描画確認。
  コンソールエラーは favicon 404 のみで、アプリ本体は正常。
