# provenance

`betsatsu.txt`: 別冊『アンロックド・シンク』(公式 Dropbox 配布 PDF, 630頁) のテキスト層抽出。
`corpus-verify.mjs` ゲートが appendix 人格の照合に使う。

- 出典: 公式配布フォルダ `https://www.dropbox.com/scl/fo/w71v5kjwpmbnjyziusk5q/AE4Fs-XfTwppIE8m5FCohwo` (X @limbustrpg ポスト 2100415189942489584 のツリーより)
- 再抽出コマンド: `pdfvenv python tmp/extract_pdf.py "<別冊.pdf>" tools/provenance/betsatsu.txt` (PyMuPDF venv)
- 取得日: 2026-12-04。原典が更新されたら再抽出して差分を確認する。
