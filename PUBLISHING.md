# 公開の約束 (PUBLISHING.md)

このリポジトリ (talks) は講演資料を GitHub Pages で公開するためのもの．
**ここには，各講演の `make publish` / `make publish-edition` が `static/` に写したものと，
Hugo の設定・hugo が組んだ頁 (`docs/`) だけを置く．`static/` と `docs/` は手で直さない．**
講演の原本 (org・計算・コード) は各講演の private リポジトリにある．

この文書は，公開側 (talks) と講演側 (各講演のリポジトリ) と ox-quarto の
三者の取り決めである．どの作業からも手元のファイルとして読めるよう，ここに置く．
決定: 2026-10-11．主題と版の形に改めた: 2026-10-12．頁を Hugo で組むようにした (build-index.py から): 2026-12-07．

## 0. 場所

| | |
|---|---|
| 手元 | `~/Desktop/claude/talks/` (ox-quarto と同じ階層．講演のフォルダは `~/Desktop/claude/talk_materials/<講演>/`．publish.mk の既定の `PUB_ROOT` は ox-quarto の隣の talks なので，講演のフォルダの深さによらない) |
| GitHub | https://github.com/noboru-murata/talks (public．main の /docs を Pages で公開．2026-12-07 まで main の /) |
| 公開の URL | https://noboru-murata.github.io/talks/ (主題の一覧) |
| 頁の型 | ox-quarto の `hugo/themes/oxq-pages` (lectures と共通のテーマ．`hugo.toml` の `themesDir` で指す)．頁の中身と見た目は build-index.py のときと同じ (右下に白黒の切り替えが増えた) |
| 共通の部品 | ox-quarto の `_quarto/mk/` (talk.mk，publish.mk) と `_quarto/bin/` (oxq-publish.py，oxq-pdf.py --no-notes など)．講演の talk/ からは `_quarto` のリンク越しに読む (2026-12-05 に `tools/` から移した．`tools/` には古い名前のリンクが残る) |

push すると 1〜2 分で反映される．

## 1. 主題と版

同じ主題の資料は，講演を重ねるたびに拡張版として増えていく．そこで二つに分ける．

- **主題** (`<主題>/`): 解説文・デモなど**その講演の補足**．常に最新だが，当日使ったものと小さな修正に留める (2026-12-07)．一覧には主題が 1 つだけ出る．
  講演の後に加筆していく拡張版は，別の主題 (研究紹介．11) にする．
- **講演の版** (`<主題>/<版>/`): その講演で見せたスライド・配布物．**講演の場で見せた URL の先が
  後から変わらない**よう，講演の日の翌日から固定する (4)．

    talks/
    ├── hugo.toml                   Hugo の設定 (一覧の題と説明は [params])
    ├── content/_content.gotmpl     static/ の meta.yml から主題と版の頁を作る (lectures と同じファイル)
    ├── PUBLISHING.md / README.md / LICENSE / LICENSE-CODE / Makefile
    ├── tools/                      check.py (公開前の検査)，build-index.py (旧形式の頁．今は使わない．試験の写しが使う)
    ├── static/                     各講演の make publish・make publish-edition が書く (手で直さない)
    │   ├── .nojekyll
    │   └── physics-informed-ml/    主題 (id)
    │       ├── meta.yml            主題の情報 (make publish が書く)
    │       ├── report/…  demo/…    解説・デモ (当日の補足．make publish が書く)
    │       └── 2026-10-19/         講演の版 (make publish-edition が書く)
    │           ├── meta.yml        版の情報
    │           ├── talk/physics-informed-ml.html, talk/physics-informed-ml-handout.pdf
    │           └── demo/clothoid-pinn.html   スライドが ../demo/ で読むので，版の中に固定して写す
    └── docs/                       hugo が組んだもの (GitHub Pages)．static/ の資料と，一覧・主題・版の頁 (index.html)．手で直さない

  URL は `static/` を除いた並び (`static/physics-informed-ml/2026-10-19/` → `…/talks/physics-informed-ml/2026-10-19/`)．
  頁: 一覧 (最新の講演の日付の新しい順)，主題の頁 (概要，最新の資料，講演の版の一覧)，版の頁 (その講演の資料，最新の資料への案内，訂正の記録)．

- **主題の id** は英小文字・数字・ハイフン (例 `physics-informed-ml`)．URL になるので一度決めたら変えない．
- **版の名前**は講演の日付 `YYYY-MM-DD`．同じ日に 2 つ目があれば `YYYY-MM-DD-b`，`-c` …
  主題の部分には，この形の名前のフォルダを置かない．
- **書き手を分ける**: 主題の部分は `make publish`，版の中は `make publish-edition`，
  頁 (`docs/` の index.html) は hugo だけが書く．
- **並びは原本での相対位置を保つ**: スライドが `../demo/x.html` を読んでいるなら，版の中でも
  `talk/` と `demo/` を兄弟にする (パスを書き換えない)．版の中の参照は版のフォルダの中で閉じる．
  主題の部分から版の中は参照しない (版の頁と主題の頁はテーマが結ぶ)．

## 2. URL の約束

| 何 | URL |
|---|---|
| 主題の一覧 | `https://noboru-murata.github.io/talks/` |
| 主題の頁 | `https://noboru-murata.github.io/talks/<主題>/` |
| **講演で見せる URL・QR コード** | **版の頁** `https://noboru-murata.github.io/talks/<主題>/<版>/` |
| スライドそのもの | `…/talks/<主題>/<版>/talk/<主題>.html` (これも固定) |

版の頁からはその講演の資料と，主題の頁 (最新の解説・デモ) へたどれる．
一度公開した URL は消さない・名前を変えない．

## 3. 役割

| どこ | 受け持つもの |
|---|---|
| talks (ここ) | この約束，`tools/check.py`，`hugo.toml`，`docs/` を組むこと，公開そのもの (push はユーザー) |
| ox-quarto | `_quarto/mk/publish.mk` と `_quarto/bin/oxq-publish.py` (集める・写す・固定)，`oxq-pdf.py --no-notes` |
| 各講演 | 原本の `meta.yml` (既定 `publish/meta.yml`)，Makefile の変数 |

## 4. 版の固定 (封印) と訂正

- **講演の日までは** `make publish-edition` で何度でも上書きできる (前もって公開し，当日まで直してよい)．
- **講演の日の翌日から固定**．同じ版への `make publish-edition` は止まる．判定は版の `date` と今日の日付だけ．
- **訂正だけは例外**として認める: 誤字，壊れたリンク，事実の誤り，権利上の理由での差し替え．
  `make publish-edition PUB_FIX="図 3 の出典を追記"` のように理由を付けて実行する．
  - ファイルの追加・削除・改名はできない (URL を変えないため)．並びが変われば止まる．
  - 理由は版の `meta.yml` の `revisions` に記録され，版の頁に「訂正の記録」として出る．
  - 出し直す前に `make -n publish-edition PUB_FIX=…` で，スライドや PDF が書き出し直されないかを見る．ox-quarto が変わっていると組み直されて
    固定した版の見た目が変わるので，`-o _dist/slide.html -o slide-handout.pdf …` (talk.mk の講演．前からの Makefile は `-o slide.html`) で止める．
- 内容を足したい・作り直したいときは，研究紹介の主題 (11．`kind: intro`，`related:` でこの講演を指す) に加筆するか，次の講演の版にする．
  主題の部分 (`make publish`) は当日の補足と小さな修正に留める (2026-12-07)．
- **講演の後に初めて出す版** (過去の講演の資料を後から公開する) も同じ道具で出せる．公開側に版がまだ無ければ固定の判定はせずに写し，
  版の `published` はその日になる (頁には講演の日と公開の日が並ぶので，特別な印は付けない)．写した時点で講演の日を過ぎているので，
  **その場で固定**される．出す前に主題を `make publish` で作り，`make publish-edition-check` で中身を確かめてから `make publish-edition` する
  (2026-11-23．transformer-attention と foundation-latent-space)．
- スライドを PDF (beamer など) で出してもよい (`kind: slides` で path が `.pdf`)．発表者ノートの照合は `kind: handout` の PDF と
  items に無い PDF だけに掛かる．
- 権利上の理由でファイルそのものを消さなければならないときは，手で talks から消して commit し，
  消した理由を commit の文に書く (例外中の例外)．

## 5. タグ

- 講演が終わって固定されたら，一度だけ `git tag <主題>/<版>` (例 `physics-informed-ml/2026-10-19`)．
- 訂正のたびに新しいタグは付けない (履歴は git と `revisions`)．主題の部分にはタグを付けない．

## 6. 講演側の書き方

### Makefile (例 `talk/Makefile` の最後)

```make
PUB_ID            := my-topic
PUB_FILES         := companion.html=report/my-topic-companion.html \
                     companion.pdf=report/my-topic-companion.pdf \
                     ../demo/demo.html=demo/demo.html
PUB_EDITION       := 2030-01-15
PUB_EDITION_FILES := slide.html=talk/my-topic.html \
                     slide-handout.pdf=talk/my-topic-handout.pdf \
                     ../demo/demo.html=demo/demo.html
include _quarto/mk/talk.mk
```

- 講演の talk/Makefile は ox-quarto の `samples/talk/Makefile` (雛形) を写して作る．書き出しの規則 (slide / slide-notes / companion / bib / snapshot)
  は ox-quarto の `_quarto/mk/talk.mk` にあり，talk.mk が publish.mk も読む (2026-10-27)．前からの Makefile のように publish.mk を直接 include してもよい．
- talk/ には `_quarto` と `_extensions` のリンクを張っておく (`sh <ox-quarto>/_quarto/bin/oxq-init.sh`)．道具はリンク越しに ox-quarto を見つけるので，
  `OXQ` は書かなくてよい (2026-12-05)．前からの書き方 `OXQ ?= ../../../ox-quarto` と `include $(OXQ)/tools/talk.mk` (`tools/publish.mk`) も動く．
- talk.mk を読む講演では，talk/ の `slide.html` は講演で映す**教室版** (chalkboard，演習の解答，1 本の html でない) で，公開しない．
  公開と配布用 PDF には**配付版** `_dist/slide.html` (1 本の html) が使われる (2026-12-06)．`*_FILES` の書き方は `slide.html=…` のままでよい
  (`PUB_DIST` に並ぶ名前は `_dist/` から写す)．`PUB_DIST` を空にしない (教室版が出てしまう)．

- `*_FILES` は「元のパス (Makefile から見た相対パス)=公開側のパス」の並び．
  `PUB_FILES` の右側は主題のフォルダから，`PUB_EDITION_FILES` の右側は版のフォルダから見たパス．
- 主題の部分に置くものがまだ無ければ `PUB_FILES :=` (空) でよい (原本の meta.yml は `items: []`)．主題は meta.yml と頁だけになり，版は今までどおり出せる (2026-11-19)．
- 原本のファイル名は講演の型の一般名 (slide.org → slide.html，companion，`_meta/handoff-talks.md` の「ファイルの名前」)．公開側の名前は右側で決める．
- `PUB_ROOT` は書かなくてよい (既定は ox-quarto と同じ階層の talks)．別の場所なら `PUB_ROOT := …`．
- `PUB_EDITION` はいま作っている版だけ．次の講演では書き換える (過去の版の元ファイルは要らない)．
- `.gitignore` に `_publish/` を足す．

| コマンド | すること |
|---|---|
| `make publish` | 主題の部分を `talks/static/<主題>/` に写す (`rsync --delete`．版のフォルダと頁は消さない) |
| `make publish-edition` | 版を `talks/static/<主題>/<版>/` に写す (その版のフォルダの中だけ)．固定後は `PUB_FIX` が要る |
| `make publish-all` | 上の 2 つを続けて (初めての公開と講演の当日に)．主題がまだ無いと `publish-edition` は止まる |
| `make publish-diff` / `make publish-edition-diff` | 調べたうえで，変わる所を表示するだけ |
| `make publish-check` / `make publish-edition-check` | 仮置き場 (`_publish/`) に集めて調べるだけ |
| `make <名前>-handout.pdf` | ノートなしの配布用 PDF (`oxq-pdf.py --no-notes`．既定は 1 頁 6 枚 (3 段 × 2 列)．org の `#+QUARTO_OPTIONS: handout-grid:4x2` (段x列) で変えられ，`PUB_HANDOUT_OPTS` (例 `--grid 4x2`，`--per-page 4`) が優先) |
| `make slide-handout` | 同じものを短い名前で．名前は配布用 PDF の basename (`slide-handout.pdf` なら `slide-handout`)．対象は `PUB_EDITION_FILES` の左側の `*-handout.pdf` (版が未定で無ければ `$(TALK)-handout.pdf`．`PUB_HANDOUT=…` で変えられる)．前からの `make talk-handout` も同じ |
| `make publish-qr` | 版の頁の URL (`PUB_URL_BASE/PUB_ID/PUB_EDITION/`) の QR コードを `PUB_QR` (既定 `figs/qr-edition.svg`) に作り，org に貼る `#+QUARTO_QR` の 2 行を表示する．公開の前に使える |
| `make publish-draft DRAFT=<名前>` | 議論用 (非公開) の写し `../snapshots/<名前>/` を合言葉で暗号化して drafts に置く (10)．`make draft-pass` で講演の合言葉を先に作る |

どれも最後に hugo で `docs/` (一覧・主題・版の頁と資料) を組み直す (talks に `hugo.toml` があれば．publish.mk の `PUB_SITE=hugo`)．そのあと talks で `git diff` を見て，
ユーザーが commit と push をする．並列 (`make -j`) では動かさない．

### meta.yml (講演側の原本 `publish/meta.yml`．主題の情報と全部の版を 1 つに)

```yaml
title: 物理を組み込む機械学習
subtitle: 制約付き曲線の設計で見る PINN から作用素学習まで
lang: ja
authors:
  - name: 村田 昇
abstract: >
  主題の頁と一覧に出す 2〜3 行の紹介．
license: CC-BY-NC-4.0
publish:                      # 既定．版ごとに上書きできる
  notes: false                # 発表者ノートを公開するか．既定 false
  figures_cleared: true       # 他人の図の引用を確かめたら true (8 の人の確認)．true でないと公開できない
items:                        # 主題の部分 (解説・デモ．当日の補足)．path は <主題>/ から見た相対パス
  - {kind: report,     path: report/physics-informed-ml-review.html, label: 解説}
  - {kind: report-pdf, path: report/physics-informed-ml-review.pdf,  label: 解説 (PDF)}
  - {kind: demo,       path: demo/clothoid-pinn.html,                label: デモ}
editions:                     # 講演の版．キーは版の名前 (引用符で囲んで文字列にする)
  "2026-10-19":
    venue: 第34回鉄鋼工学アドバンストセミナー
    kind: 基調講演
    # 任意: date (省けば名前の日付)，title / subtitle (この版だけの題)，event_url，publish (上書き)
    items:                    # path は <主題>/<版>/ から見た相対パス
      - {kind: slides,  path: talk/physics-informed-ml.html,        label: スライド}
      - {kind: handout, path: talk/physics-informed-ml-handout.pdf, label: 配布用 PDF}
      - {kind: demo,    path: demo/clothoid-pinn.html,              label: デモ (この講演の版)}
```

- `kind` は `slides` `handout` `report` `report-pdf` `demo` `video` `code` のどれか (頁の既定の名前に使う)．
- `path` にはデモの指定 (`?set=…` や `#…`) を付けてよい．check.py はその前のファイルがあるかを確かめる (2026-11-19)．
  `?` や `:` を含む値は引用符で囲む (例 `{kind: demo, path: "demo/atlas.html?set=x", label: "デモ"}`．囲まないと YAML として読めないことがある)．
- 公開側には，この原本から次の 2 つが作られる (手で書かない):
  - `static/<主題>/meta.yml`: `editions` を除いたもの＋ `id`・`updated`．版の一覧は持たない (テーマがフォルダから集める)．
  - `static/<主題>/<版>/meta.yml`: その版の項目＋ `edition`・`topic`・`date`・`title`・`license`・`publish` (主題の値を引き継ぎ，
    版の上書きを反映)・`published` (初めて公開した日)・`revisions` (訂正の記録)．

## 7. 公開前の検査 (`tools/check.py`．publish のたびに必ず通る)

talks で `make check` を実行すると，すべての主題とその中の版を調べ直す．フォルダの種類は
`meta.yml` で見分ける (`edition` があれば版，なければ主題)．

誤り (公開を止める):

1. **許可リスト**: 公開してよい拡張子は html・pdf・css・js・json・yml・画像・フォント・動画だけ．
   org・qmd・tex・bib・R・py・ipynb・csv などのデータやコードはそもそも通らない．
2. **禁止するパス**: `waseda` を含む名前，`_quarto/`，`local/`，`notes/`，隠しファイル，シンボリックリンク．
   ただし Finder が作る `.DS_Store` は `.gitignore` で除いてあり公開されないので，調べない．
3. **ロゴ**: `_quarto/local/` の画像 (校章など．商標) が埋め込まれていないか，base64 の断片で照合する．
4. **手元の情報**: `/Users/…` などの絶対パス，`file://`・`localhost` へのリンク (html・css・js・PDF の文書情報)．
5. **発表者ノート** (`publish.notes: false` のとき): html に `<aside class="notes">` が残っていないこと
   (ノートはスライドの html の中にあるので，stage が取り除く)．配布用 PDF (`kind: handout`，と items に無い PDF)
   にノートの文が載っていないこと．解説文の PDF (`report-pdf`) はノートと同じ文を含むことがあるので照合から除く．
6. **文字コード**: html に `<meta charset>` などの指定が無ければ誤り．
   先頭 1024 バイトより後ろにあるだけなら警告 (stage が `<head>` の直後に足すので，ふつうは出ない．
   Quarto の embed-resources はスクリプトを指定より前に埋め込み，charset を送らないサーバーで文字化けする)．
   `<!doctype html>` が無ければ警告．
7. **相対参照**: 実在するファイルを指すこと．版の中の参照は版のフォルダの中で閉じること．
   主題の部分から版の中を参照しないこと．hugo が作る頁は除く．
8. **meta.yml**:
   - 主題: `id` がフォルダ名と同じ，`title`・`license`，`items` のパスが実在，`editions` を持たない．
   - 版: `edition` がフォルダ名 (`YYYY-MM-DD[-b]`) と同じ，`date` がその日付，`topic` が主題のフォルダ名，
     `title`・`venue`・`items`・`license`，`revisions` には `date` と `note`．
   - どちらも `publish.figures_cleared: true`．
   - 主題の中に，版の名前の形でないのに日付で始まるフォルダがあれば誤り．
9. **大きさ**: 1 ファイル 95MB を超えたら誤り (GitHub の上限は 100MB)．50MB を超えたら警告．

### 人の確認 (自動では調べられない．`figures_cleared: true` にする前に)

- **他人の図の引用**: 会場の参加者から世界中に見る人が広がる．出典の明記，引用の必要性と主従関係を確かめ，
  許諾が要る図は差し替えるか外す．
- **未発表の結果・共同研究者の確認**: 公開してよいと合意しているか．
- **個人の情報**: 写真・氏名 (謝辞の頁など) を公開してよいか．
- ノートを公開する (`notes: true`) ときは，ノートの言い回しが公開に耐えるか．

## 8. html の形

- **スライド (revealjs) は embed-resources で 1 ファイルにする** (ox-quarto の talk.yaml の既定のまま)．
  - デモの iframe は ox-quarto の `iframe.lua` が `data-iframe-src` に入れて表示時に読むので，
    埋め込みの影響を受けない．相対パスは 1 の約束で保つ．
  - MathJax は reveal.js の math プラグインが CDN (jsdelivr) から読む．
- `*_files/` を伴う html (embed-resources を使わないもの) も置ける．stage が `<名前>_files/` の中の参照先を一緒に集める．
- 手で書く html (デモなど) には `<!doctype html>` と `<meta charset="utf-8">` を入れる．
- フォント・ライブラリ (reveal.js，MathJax など) はそれぞれ元のライセンスに従う (README)．

## 9. ライセンス

- 資料 (スライド・PDF・解説文): CC BY-NC 4.0 (`LICENSE`)．
- コード (デモの html に含まれるスクリプト，`tools/`): MIT (`LICENSE-CODE`)．
- 主題や版ごとに変えるときは meta.yml の `license` に書く．

## 10. 議論用 (非公開) の写し: drafts

未発表の結果を含む資料 (共同研究者との議論の途中のスライドなど) は **talks には置かない**．
talks と別のリポジトリ drafts に，中身をすべて合言葉で暗号化して置く (2026-10-19)．
外部の共同研究者にもラボの中にも同じ形で見せる (2026-10-26)．

| | |
|---|---|
| 手元 | `~/Desktop/claude/drafts/` (ox-quarto・talks と同じ階層) |
| GitHub | https://github.com/noboru-murata/drafts (**private**．main の / を Pages で公開 (GitHub Pro)．頁は誰でも開けるので中身は暗号文だけ) |
| URL | `https://noboru-murata.github.io/drafts/<DRAFT_ID>/<名前>/` (`<DRAFT_ID>/` は写しの名前の一覧) |
| 部品 | ox-quarto の `_quarto/bin/oxq-draft.py` (publish.mk の `make publish-draft`) |

- 置き方: 講演側で写しを `snapshots/<名前>/` (`talk/`，`demo/` …．名前は版と同じ `YYYY-MM-DD[-b]`) に作り，
  talk/ で `make publish-draft DRAFT=<名前>`．drafts で commit と push はユーザーが手で．
- 写すのは html と PDF だけ (原本・メモなどは写さない)．html は StatiCrypt，PDF は qpdf (AES-256) で暗号化する．
  html から画像などの暗号化しないファイルを参照していれば止める (スライドは embed-resources の 1 ファイル)．
- 合言葉は講演ごとに別．`make draft-pass` で `~/.config/oxq/drafts/<DRAFT_ID>.pass` に作る．
  **リポジトリにも原本にも書かない**．共同研究者には URL と別の経路で伝える．
- 頁の「この端末で覚える」は既定で印が付き，講演ごとに覚える．一度開けばスライドの中のデモや同じ講演のほかの頁も開ける．
- `drafts/index.html` には講演の題も名前も出さない．`<DRAFT_ID>` は URL に出るので，題を明かしたくなければ
  `DRAFT_ID := …` で別の名前にする．頁には noindex を付ける．
- 写しは固定しない (同じ名前で出し直すと置き換わる)．talks の版の約束 (4) とは別．
  合言葉を変えたら，その講演の写しを全部出し直す (一覧は新しい合言葉で作り直すので，古い写しは開けなくなる)．
- リポジトリを private にする理由 (2026-10-26): Pages の頁は private でも公開される (閲覧を限れるのは Enterprise Cloud だけ) が，
  git の履歴と講演の名前の並びは外から見えない．外から取れるのは今置いてある頁だけで，写しを消せばサイトからも消える．
  GitHub Pro が切れると private のリポジトリの Pages は止まる (そのときは public にするか契約を戻す)．
- 限界: 合言葉が漏れたら，その講演の今置いてある写しが読める．漏れたら合言葉を変えて全部の写しを出し直す
  (一度取られた暗号文は戻らない)．研究が公開された写しは drafts から消す．

## 11. 研究紹介・論文解説 (学内で使う資料．2026-12-07)

学外での講演の拡張版や，自分の論文の解説のスライドを，大学院の講義・模擬講義などの研究紹介で使うための置き場．
**ユーザーの決定** (2026-12-07):

- 一覧の頁の上の段は「学外での講演」(今までの主題．当日使ったものと小さな訂正だけ)，下の段は「研究紹介・論文解説」．
- 下の段の 1 件は talks の主題 (`static/<id>/`．URL `…/talks/<id>/`)．`meta.yml` の `kind` が `intro`．
  (2026-12-25 ユーザーの決定: 研究紹介と論文解説の区別をやめ，`kind: intro` 1 つにした．一覧に種類の札は出さない．
  元の論文があれば `paper:` に書く (一覧の 2 行目と頁に「論文」)．前からの `kind: paper` は `intro` と同じに扱う (検査は書き換えを勧める警告))
- いつも最新で，**版は作らない** (`make publish` だけ)．学内で使った日付や場 (授業名・模擬講義の行き先) は頁に出さない．QR コードは要らない．
- 講演の後の加筆はここにする．もとの講演は `related: <講演の主題>` で指す (一覧と頁に「もとの講演」，講演の側に「拡張版」のボタンが出る)．
- 一覧はどの段も最初の 6 件だけを出し，「さらに表示」で 6 件ずつ足す．15 件を超えた段には絞り込みの欄が出る (JavaScript が無ければ全件)．
  並びは上の段が最新の講演の日付順，下の段が更新の新しい順．

講演側の書き方 (`publish/meta.yml`．講演と同じ雛形・talk.mk・publish.mk を使い，`editions` と `PUB_EDITION*` は書かない):

```yaml
title: 機械学習と情報幾何           # 「拡張版」は付けない．副題をもとの講演と変える
subtitle: 学習機械の推定を幾何学的に見る
kind: intro                   # 研究紹介・論文解説 (2026-12-25 から intro だけ)
related: information-geometry-ml   # もとの学外の講演 (任意)
ai_assisted: true             # 生成 AI (Claude) の助けを借りて作ったものには書く (頁に注記が出る)
# paper: {doi: 10.xxxx/xxxx, cite: "著者 (年) 題．誌名"}   # 元の論文 (あれば．url: … でもよい)
license: CC-BY-NC-4.0
publish: {notes: false, figures_cleared: true}
items:                        # 1 つ以上要る (path は <id>/ から見た相対パス)
  - {kind: slides, path: slide/, label: スライド}      # / で終わる path はその中の index.html
  - {kind: demo,   path: demo/xxx.html,                         label: デモ}
```

- **講演の拡張版は同じ講演のフォルダの `ext/` で作る** (2026-12-08 ユーザーの決定．llm_atlas の相談から)．
  講演の `talk/` で `make ext-init` (talk.mk) とすると，`talk/` と並べて次ができる:
  ```
  <講演>/
  ├── talk/        当日の原本 (slide.org，companion.org．版の元．講演の後は触らない)
  ├── ext/         拡張版 (研究紹介) の作業場
  │   ├── Makefile        PUB_ID := <講演の PUB_ID>-ext (EXT_ID=… で変えられる)，PUB_META := ../publish/meta-ext.yml，include talk.mk
  │   ├── slide.org       拡張版のスライド (講演と同じ名前)
  │   ├── companion.org   拡張版の解説 (あれば．Tufte なら #+SETUPFILE: _quarto/org/handout-latex.org)
  │   ├── refs.bib        make bib で ext の org から作る
  │   └── _quarto  _extensions  figs   リンク (figs は ../talk/figs を共有)
  ├── demo/  data/  code/   講演と共有 (ext/ は talk/ と同じ深さなので ../demo/… はそのまま)
  └── publish/meta.yml，meta-ext.yml   meta-ext.yml は make ext-init が雛形を作る (kind: intro，related: <講演の PUB_ID>)
  ```
  ext/ では `make`・`make slide-handout`・`make companion`・`make bib`・`make snapshot` が講演と同じ意味で動き，`make publish` で
  talks の `static/<講演>-ext/` に写る (版は無い)．公開側の名前は `slide/index.html`，`slide/<id>-handout.pdf`，`companion/index.html`，`companion/<id>-companion.pdf`，
  デモは `demo/…` (ext/Makefile の PUB_FILES に足す)．講演の主題の部分 (talk/ の `PUB_FILES`) からは拡張版のファイルを外して `make publish` し直す．
  (前に用意した `make publish-ext` (talk/ から PUB_EXT_* で出す) も動くが，新しくは ext/ の形にする)
- **一覧と頁の形** (2026-12-25 ユーザーの決定): 一覧の下の段は 1 項目 2 行．1 行目に題 (主題の頁へ)・副題と主な資料のボタン (種類の札は 2026-12-25 にやめた)，
  2 行目に小さく更新日・もとの講演・論文・「資料 N 件 (デモ n) は詳しい頁」．主な資料は items の最初の `slides` と最初の `report`
  (ボタンの名前は「スライド」「解説」)．ほかのものを出したいときは，その項目に `main: true` を書く (書いた項目だけが出る．ボタンの名前は label)．
  主題の頁 (詳しい頁) には全部の資料を種類ごとに並べる: スライド (slides・handout)，解説 (report・report-pdf)，デモ (demo．label の「デモ: 」は外す)，
  そのほか，関連 (もとの講演・論文)．
- **題と注記** (2026-12-25 ユーザーの決定): 題に「拡張版」「拡大版」を付けない (関係はもとの講演へのリンクで分かる)．題がもとの講演と同じなら，
  副題をもとの講演と変える (拡張した中身に合わせて)．一覧の 2 行目は，題がもとの講演と同じなら「もとの講演」だけのリンクになる．
  詳しい頁の概要の下には決まった注記が出る: `related:` があれば「学外の講演「…」の内容を，講演の後に補い，組み替えたものです．…」，
  `ai_assisted: true` なら「スライドと解説は，生成 AI (Anthropic の Claude) の助けを借りて作り，加筆しています．説明や式に誤りが含まれている可能性があります．」．
  解説文 (companion) のアブストか本文の頭にも同じ旨を書く (講演側)．
  注記は研究紹介の全体の約束ごと (2026-12-25 ユーザーの決定): 生成 AI の助けを借りて作ったものには `ai_assisted: true` と解説文の頭の文を付ける．
  一覧に載せない主題 (12) も同じ．既に出しているものは，次に直すときに足せばよい．
- **URL の形** (2026-12-28 ユーザーの決定): 研究紹介のスライドは `…/talks/<id>/slide/`，解説は `…/talks/<id>/companion/` (手元の slide.org・companion.org と同じ名前)．
  html はフォルダの中の `index.html` として置き (`$(TALK).html=slide/index.html`)，items の path は `slide/`・`companion/` と書く．
  PDF は落としたときに何か分かるよう名前を残し，同じフォルダに置く (`slide/<id>-handout.pdf`，`companion/<id>-companion.pdf`)．ほかの html も同じ (`references/index.html`)．
  スライドはデモを `../demo/…` で読むので，`slide/` の 1 段は省かない．学外の講演の版は URL を変えない約束なので，この形にしない．
- **前の URL からの転送** (2026-12-28): 公開した URL を変えるときは，meta.yml に `moved:` (前のパス: 今のパス) を書く．前のパスに，今の場所へ移る小さな頁ができる
  (`?…` と `#…` は引き継ぐ．PDF は同じ名前のフォルダに index.html を置く)．一度書いたら消さない．
  ```yaml
  moved:
    talk/<id>.html: slide/
    talk/<id>-handout.pdf: slide/<id>-handout.pdf
    report/<id>-companion.html: companion/
    report/<id>-companion.pdf: companion/<id>-companion.pdf
  ```
- 検査 (check.py): `kind` は talk・intro (と lectures の course・book．paper は intro と同じで警告)．intro は items が要る．`paper` には url か doi．
  `related` の主題が公開側に無ければ警告．

## 12. 一覧に載せない主題 (限定公開．2026-12-10)

講義用の資料など，いずれ公開する予定だが今は一覧に出したくないものを，URL を知らせた人にだけ見せる置き場．
**ユーザーの決定** (2026-12-10): 講演ごとに一覧の頁に載せるかを選べるようにする．

- 講演の `publish/meta.yml` (研究紹介なら `meta-ext.yml`) に `listed: false` と書く．道具と手順はふつうの主題と同じ
  (`make publish` / `make publish-edition`．版も作れる)．公開前の検査 (7) もふつうと同じに通る．
- 頁 (主題の頁・版の頁) と資料は作られ，URL (`…/talks/<主題>/`，`…/talks/<主題>/<版>/`) を知っていれば誰でも開ける．
  一覧の頁にも，ほかの講演の「拡張版」の案内にも出ない．頁には検索エンジン向けの `noindex` が付く．
- 一覧に載せるときは `listed: false` を消して (または `true` にして) `make publish` し直す．URL は変わらない．
- **注意**: talks は public のリポジトリなので，`static/` と `docs/` のファイルは GitHub でリポジトリを見た人には見え，git の履歴にも残る
  (後で消しても履歴からは消えない)．頁の URL を知らない人に見つかってよいもの (いずれ公開する講義資料など) だけに使う．
  未発表の結果など，見つかって困るものは drafts (10．暗号化) か，講演の private のリポジトリの Pages にする．
- 頁の URL を共有するときは主題の頁 (`…/talks/<主題>/`) を知らせる (版の頁は講演の後に固定される)．
