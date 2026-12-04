// 埋め込みデータの全テキスト(本編・E.G.O・appendix)を原典PDFテキスト層コーパスと照合する。
// 3冊(基本・特定抽出パック・アンロックド・シンク)のコーパスは LIMBUS_BUILD_TERMINAL
// リポジトリの data/provenance/*.txt(extract_pdf_corpus.py の出力)。別冊抽出版は
// tools/provenance/betsatsu.txt に同梱し appendix 人格をカバーする。
// どちらも無い環境では「検証できなかった」こと自体が失敗。黙って緑にしない。
// コーパスを置かずに作業したいときだけ LBT_ALLOW_ABSENT_CORPUS=1 で明示 skip する。
// strict（3冊あり）では文がコーパスに現れない = 原典との文字差分なので失敗させる。
//
// 正規化の根拠(照合を通すために吸収する表記差):
// - 長音記号: 原典テキスト層は ―(U+2015) を使いデータは ー(U+30FC)
// - 全角数字: 原典は 火傷付与量増加１、データは 増加1
// - ページマーカー: 抽出コーパスの `PAGE n` とページ番号
// - 編集上の句読点・括弧: データは読みやすさのため 。 を補う(原典の表セルは句点なし)
// - レクイエムの「死ぬまで走れ、デュラハンよ」は原典219/220頁の改ページで分断される
//   (データ側の結合が正しいため KNOWN_EXCEPTIONS で許可)
import fs from "node:fs";
import path from "node:path";
import { loadApp } from "./app-sandbox.mjs";

const PROV = process.env.LBT_PROVENANCE || path.resolve("..", "LIMBUS_BUILD_TERMINAL", "data", "provenance");
const FILES = ["core.txt", "pack1.txt", "supplement.txt", "plain_full.txt", "layout_full.txt"];
// 別冊『アンロックド・シンク』(公式Dropbox配布)の抽出テキスト。リポジトリ内に同梱し
// appendix 人格の照合に使う。原典更新時は tools/provenance/README.md の手順で再抽出する。
const BETSATSU = path.resolve("tools", "provenance", "betsatsu.txt");

const longVowel = s => String(s || "").replace(/[\u2015\u2500\uFF0D]/g, "ー").replace(/[０-９]/g, c => String("０１２３４５６７８９".indexOf(c)));
const content = s => longVowel(s).replace(/[^一-龥ぁ-んァ-ヶーA-Za-z0-9ａ-ｚＡ-Ｚ]/g, "");

// 改ページ等の抽出アーティファクトで、データ側が正しいと確認済みの文。
// key は persona/kind/sentence の content 形。追加するときは根拠(頁)を書く。
const KNOWN_EXCEPTIONS = new Set([
  // レクイエム(基本219-220頁跨ぎ): 原典の改ページで「死ぬまで走れ、デュラハンよ」が分断される
  "ワザリングハイツ・ワイルドハント|skill:レクイエム|使用前：自分にデュラハンがあるなら、このスキルを「死ぬまで走れ、デュラハンよ」に変更",
]);

if (!fs.existsSync(path.join(PROV, FILES[0])) && !fs.existsSync(BETSATSU)) {
  const msg = { corpus: "absent", skipped: 1, checked: 0, misses: 0, exceptions: 0,
    how: "LBT_PROVENANCE=<dir with core.txt...> or tools/provenance/betsatsu.txt" };
  console.log(JSON.stringify(msg));
  process.exit(process.env.LBT_ALLOW_ABSENT_CORPUS === "1" ? 0 : 1);
}

let corpus = "";
let hasBooks = false;
for (const f of FILES) if (fs.existsSync(path.join(PROV, f))) { corpus += fs.readFileSync(path.join(PROV, f), "utf8") + "\n"; hasBooks = true; }
let betsatsu = false;
if (fs.existsSync(BETSATSU)) { corpus += fs.readFileSync(BETSATSU, "utf8") + "\n"; betsatsu = true; }
if (!corpus.trim()) {
  const msg = { corpus: "absent", skipped: 1, checked: 0, misses: 0, exceptions: 0,
    how: "LBT_PROVENANCE=<dir with core.txt...> or tools/provenance/betsatsu.txt" };
  console.log(JSON.stringify(msg));
  process.exit(process.env.LBT_ALLOW_ABSENT_CORPUS === "1" ? 0 : 1);
}
const hay = content(corpus.replace(/PAGE\s*\d+/g, " "));
// 3冊コーパスが無い(別冊のみ)環境では本編分を担保できない。その場合は corpus:"partial" を
// 出して exit 0 にするが、verify.mjs は LBT_ALLOW_PARTIAL_CORPUS=1 がない限り失敗させる
// （黙って緑にしない）。strict は診断用の区分として残す。
const strict = hasBooks;

const s = loadApp();
const data = JSON.parse(s.dataText("persona-data"));
const appendix = JSON.parse(s.dataText("appendix-data"));
const P = [...(data.normal_personas || []), ...(data.tokui_personas || []), ...(data.egos || []), ...appendix];

let checked = 0, misses = 0, exceptions = 0;
const bad = [];
for (const p of P) {
  const fields = [];
  for (const k of ["passive_effect", "passive_always", "passives"]) fields.push({ kind: k, text: p[k] });
  for (const u of [...(p.unique_buffs || []), ...(p.unique || [])]) fields.push({ kind: "buff:" + (u.name || "?"), text: u.desc });
  for (const k of p.skills || []) {
    fields.push({ kind: "skill:" + (k.name || k.rank), text: k.effect });
    (k.dice || []).forEach((d, i) => fields.push({ kind: "skill:" + (k.name || k.rank) + "#die" + (i + 1), text: d.effect }));
  }
  for (const f of fields) {
    for (const seg of String(f.text || "").replace(/\n/g, "。").split(/。/)) {
      const n = content(seg);
      if (n.length < 6) continue;
      checked++;
      if (hay.includes(n)) continue;
      const key = p.name + "|" + f.kind + "|" + String(seg).replace(/\n/g, "");
      if (KNOWN_EXCEPTIONS.has(key)) { exceptions++; continue; }
      misses++;
      if (bad.length < 8) bad.push({ persona: p.name, kind: f.kind, seg: key.split("|")[2].slice(0, 60) });
    }
  }
}
// strict（3冊あり）では全文を照合して misses>0 で失敗。別冊のみ（partial）では本編分を
// 照合できないため misses は必ず本編由来の大量になる。この場合の判定は verify.mjs 側が
// LBT_ALLOW_PARTIAL_CORPUS で制御する。
const verdict = strict ? "ok" : "partial";
const out = { corpus: verdict, strict, betsatsu, checked, misses, exceptions, samples: bad };
console.log(JSON.stringify(out));
process.exit(strict && misses ? 1 : 0);
