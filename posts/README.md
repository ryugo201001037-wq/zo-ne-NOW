# 投稿づくり（ゾーンNOW に自分で上げる画像・動画）

1つの投稿 ＝ 1つのフォルダ。`post.json` に文字を書いて、コマンド1つで画像と動画を作る。

```
posts/
  make.js                  作るためのプログラム
  _template/post.json      書き方の見本（コピーして使う）
  2026-12-19-sample/       見本の投稿
    post.json              中身（文字・秒数）
    out/slide-1.png ...    写真投稿用（1080x1920。グラデーションの配色は .jpg）
    out/video.mp4          動画投稿用
```

## 作り方

1. `_template` をコピーして `YYYY-MM-DD-内容` のフォルダにする
2. `post.json` を書く
3. 作る：

```bash
node posts/make.js posts/2026-12-19-sample
```

4. `out/` の画像（写真投稿・最大20枚）か `video.mp4`（動画投稿・3分以内）をアプリで投稿する

## post.json の書き方

| 項目 | 意味 |
| --- | --- |
| `theme` | 色。`dark` / `light` / `blue` / `sunset` / `chalk` / `mint` / `pop`（スライドごとにも指定できる） |
| `seconds` | 動画で1枚を出す秒数（既定3秒）。スライドごとにも指定できる |
| `music` | 動画の音楽。`"chill"`（落ち着いた曲・書かなければこれ）/ `"power"`（ノリのいい曲）/ ファイルのパス / `false`（無音）。曲は `music/` にあるゾーンNOWのオリジナル曲 |
| `video` | `false` にすると画像だけ作る |
| `caption` | 投稿の説明文。`out/caption.txt` に書き出す（コピーして貼る） |
| `slides[].kind` | `title` にすると文字が大きくなる |
| `slides[].label` | 上の小さい文字（番号など） |
| `slides[].text` | メインの文字。`\n` で改行、`**ここ**` で強調色 |
| `slides[].note` | 下の補足 |
| `slides[].size` | 文字の大きさ（px）を変えたいとき |

アプリでは右にボタン、下に説明文が重なるので、文字はそこを避けて置いている。
