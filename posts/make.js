// ゾーンNOW に投稿する画像・動画を作る
//
// 使い方:  node posts/make.js posts/<投稿のフォルダ>
//   <投稿のフォルダ>/post.json を読んで、同じフォルダの out/ に
//   - slide-1.png, slide-2.png ...（写真投稿用。1080x1920・最大20枚。グラデーションの配色は .jpg）
//   - video.mp4（動画投稿用。各スライドを順に表示。3分以内）
//   を作る。書き方は posts/README.md。
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const W = 1080, H = 1920;
const MAX_PHOTOS = 20;          // アプリの写真投稿の上限
const MAX_VIDEO_SECONDS = 180;  // アプリの動画投稿の上限

const THEMES = {
  dark:  { bg: '#0f1020', fg: '#ffffff', accent: '#ffd23f', sub: '#b8bdd6' },
  light: { bg: '#fffaf0', fg: '#1d1d2c', accent: '#ff5a5f', sub: '#6b6b80' },
  blue:  { bg: '#1e3a8a', fg: '#ffffff', accent: '#7dd3fc', sub: '#c7d2fe' },
  // bg には CSS のグラデーションも書ける
  sunset: { bg: 'linear-gradient(160deg,#3b0a57 0%,#a1245f 60%,#f0714b 100%)', fg: '#ffffff', accent: '#ffe066', sub: '#ffd6e0' },
  chalk: { bg: '#1f3b2d', fg: '#f4f1e8', accent: '#ffe873', sub: '#b9cdbf' },
  mint:  { bg: '#e6fbf2', fg: '#0f3d2e', accent: '#00996b', sub: '#4f7a6a' },
  pop:   { bg: 'linear-gradient(160deg,#ff8fb1 0%,#ffb86b 100%)', fg: '#2a1230', accent: '#7a0050', sub: '#5a2a48' },
};

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// **太字** を強調色に、改行をそのまま改行にする
function format(text) {
  return escapeHtml(text).replace(/\*\*([\s\S]+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
}

function slideHtml(slide, index, total, post) {
  const t = THEMES[slide.theme || post.theme || 'dark'] || THEMES.dark;
  const size = slide.size || (slide.kind === 'title' ? 110 : 76);
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:${W}px;height:${H}px;}
  body{background:${t.bg};color:${t.fg};
    font-family:"Liberation Sans","Noto Sans CJK JP","Noto Sans JP","IPAGothic","IPAゴシック",sans-serif;}
  /* アプリでは右にボタン・下に説明文が重なるので、そこを空けておく */
  .safe{position:absolute;top:200px;left:90px;right:170px;bottom:460px;
    display:flex;flex-direction:column;justify-content:center;gap:40px;}
  .label{font-size:44px;color:${t.sub};font-weight:700;letter-spacing:.05em;}
  .main{font-size:${size}px;font-weight:800;line-height:1.45;word-break:break-all;}
  .main b{color:${t.accent};}
  .note{font-size:46px;color:${t.sub};line-height:1.6;}
  .page{position:absolute;top:120px;right:90px;font-size:40px;color:${t.sub};}
  </style></head><body>
  ${total > 1 ? `<div class="page">${index + 1} / ${total}</div>` : ''}
  <div class="safe">
    ${slide.label ? `<div class="label">${format(slide.label)}</div>` : ''}
    <div class="main">${format(slide.text || '')}</div>
    ${slide.note ? `<div class="note">${format(slide.note)}</div>` : ''}
  </div></body></html>`;
}

async function main() {
  const dir = process.argv[2];
  if (!dir) { console.error('使い方: node posts/make.js posts/<投稿のフォルダ>'); process.exit(1); }
  const post = JSON.parse(fs.readFileSync(path.join(dir, 'post.json'), 'utf8'));
  const slides = post.slides || [];
  if (!slides.length) throw new Error('post.json に slides がありません');
  if (slides.length > MAX_PHOTOS) console.warn(`※ スライドが${slides.length}枚あります。写真投稿は${MAX_PHOTOS}枚までです`);

  const out = path.join(dir, 'out');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  // 1) スライドを画像にする
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  const pngs = [];
  for (let i = 0; i < slides.length; i++) {
    await page.setContent(slideHtml(slides[i], i, slides.length, post));
    // グラデーションの背景は PNG だと1枚1.6MBほどになるので JPEG にする（文字だけの背景は PNG のまま）
    const t = THEMES[slides[i].theme || post.theme || 'dark'] || THEMES.dark;
    const jpeg = t.bg.includes('gradient');
    const file = path.join(out, `slide-${i + 1}.${jpeg ? 'jpg' : 'png'}`);
    await page.screenshot(jpeg ? { path: file, type: 'jpeg', quality: 90 } : { path: file });
    pngs.push(file);
  }
  await browser.close();
  console.log(`画像 ${pngs.length}枚 → ${out}`);

  // 投稿の説明文：アプリの説明欄にそのまま貼れるよう、文字だけのファイルにする
  if (post.caption) fs.writeFileSync(path.join(out, 'caption.txt'), post.caption + '\n');

  if (post.video === false) return;

  // 2) 画像をつないで動画にする（各スライド seconds 秒。既定は3秒）
  const durations = slides.map(s => Number(s.seconds) || Number(post.seconds) || 3);
  const total = durations.reduce((a, b) => a + b, 0);
  if (total > MAX_VIDEO_SECONDS) throw new Error(`動画が${total}秒あります。${MAX_VIDEO_SECONDS}秒以内にしてください`);

  const list = pngs.map((f, i) => `file '${path.resolve(f)}'\nduration ${durations[i]}`).join('\n')
    + `\nfile '${path.resolve(pngs[pngs.length - 1])}'\n`; // 最後の画像を表示し続けるための決まりごと
  const listFile = path.join(out, 'frames.txt');
  fs.writeFileSync(listFile, list);

  // 音楽：post.json の music に "chill"（落ち着いた曲・既定）/ "power"（ノリのいい曲）か、
  // 音声・動画ファイルのパスを書く。false にすると無音
  const TRACKS = { chill: 'chill-beat.m4a', power: 'power-drive.m4a' };
  const choice = post.music === undefined ? 'chill' : post.music;
  const music = !choice ? null
    : TRACKS[choice] ? path.join(__dirname, 'music', TRACKS[choice])
    : path.resolve(dir, choice);
  if (music && !fs.existsSync(music)) throw new Error(`音楽ファイルが見つかりません: ${music}`);
  const args = ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', listFile];
  if (music) args.push('-stream_loop', '-1', '-i', music);
  else args.push('-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo'); // iPhoneで再生しやすいよう無音の音声を入れる
  args.push(
    '-map', '0:v', '-map', '1:a',
    '-vf', 'fps=30,format=yuv420p',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
    '-c:a', 'aac', '-b:a', '128k',
    '-af', `afade=t=out:st=${Math.max(0, total - 1)}:d=1`,
    '-t', String(total), '-movflags', '+faststart',
    path.join(out, 'video.mp4'),
  );
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
  fs.unlinkSync(listFile);
  console.log(`動画 ${total}秒 → ${path.join(out, 'video.mp4')}`);
}

main().catch(err => { console.error(err.message || err); process.exit(1); });
