# カラーパレット

参照: https://github.com/Ironraptor3/limbus-colortemplates （MIT, `limbus.colortemplate`）

## 採用した色と意味

参照リポジトリは Limbus Company の UI / 執行人テキスト色から抽出した
oklab ベースのパレットを提供している。既存のセマンティック役割を保ったまま、
対応する明るい色を採用した。

| CSS 変数 | 旧値 | 新値 | 参照リポジトリの名前 | 備考 |
|---|---|---|---|---|
| `--gold` | `#C9A96E` | `#d5be00` | `yellowdark` | Status Buff |
| `--gold2` | `#E6C98E` | `#ffef23` | `yellowlite` | Don Quixote。選択 EV・見出し |
| `--green` | `#9EBB9A` | `#8b9c15` | `greenlite` | Sinclair。黄緑の加算 highlight |
| `--red` | `#D58B83` | `#f7abaf` | `magentalite` | Faust。警告・未反映 |
| `--purple` | `#B9A4DB` | `#eccca3` | `tanlite` | Text Normal。派生スキル pill |
| `--focus` | `#E6C98E` | `#ffef23` | `yellowlite` | フォーカスリング |
| `--line` | `#303D49` | `#69350b` | `browndark` | Gregor。茶色の境界線 |
| derived pill bg | `#30283D` | `#69350b` | `browndark` | 派生バッジ背景 |
| derived pill border | `#67557F` | `#eccca3` | `tanlite` | 派生バッジ枠 |
| button bg | `#3A3327` | `#69350b` | `browndark` | Gregor |
| button border | `#8B744C` | `#a86f3c` | `tandark` | Text Special |
| button hover | `#4A4030` | `#9f6a3a` | `brownlite` | Status Neutral |

## 暖色寄りの再構成

初期割り当ては `bluelite` / `magentadark` を含み、寒色が残っていた。
利用者から「全体が暖色になってほしい」との要望があり、寒色を参照リポジトリの
暖色(Thread: `browndark` / `tanlite` / `greenlite`)へ置き換えた。
`--red` は `magentalite`（赤みのあるピンク）を維持し、警告と派生を区別する。

主役は `yellowlite`（選択 EV・見出し・フォーカス）で、
ボーダーとボタンは `browndark`、加算値は黄緑 `greenlite`、派生は `tanlite`。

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
