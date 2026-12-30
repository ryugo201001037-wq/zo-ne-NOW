// 動画を配るサーバー（media/）が、Supabase と同じ中身を配れるかを、最近の投稿で確かめて速さも比べる（読むだけ）
// 実行：node scripts/check-media.js https://zonenow-media.xxxx.workers.dev
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const pick = name => new RegExp(`const ${name} = '([^']*)'`).exec(html)[1];
const SUPABASE = pick('SUPABASE_URL_DEFAULT');
const media = (process.argv[2] || '').replace(/\/+$/, '');
const client = createClient(SUPABASE, pick('SUPABASE_ANON_KEY_DEFAULT'), { auth: { persistSession: false } });
const hash = buf => crypto.createHash('sha256').update(Buffer.from(buf)).digest('hex');
async function get(url, headers) {
  const t = Date.now();
  const res = await fetch(url, { headers });
  const first = Date.now() - t;
  const body = await res.arrayBuffer();
  return { status: res.status, from: res.headers.get('x-media') || '', first, hash: hash(body), size: body.byteLength };
}

(async () => {
  if (!media) throw new Error('配るサーバーのURLを付けてください');
  const signIn = await client.auth.signInAnonymously(); // 投稿の一覧を読むための一時アカウント（最後に消す）
  if (signIn.error) throw signIn.error;
  let bad = 0;
  try {
    const { data, error } = await client.from('posts').select('media_paths').order('created_at', { ascending: false }).limit(5);
    if (error) throw error;
    for (const [i, row] of data.entries()) {
      const p = row.media_paths[0].split('/').map(encodeURIComponent).join('/');
      const origin = await get(`${SUPABASE}/storage/v1/object/public/posts/${p}`);
      await get(`${media}/${p}`);                                   // 1回目：Supabase から渡して、裏で R2 に写す
      await new Promise(r => setTimeout(r, 4000));
      const second = await get(`${media}/${p}`);                    // 2回目：R2 から
      const range = await get(`${media}/${p}`, { Range: 'bytes=0-99' });
      const ok = second.status === 200 && second.from === 'r2' && second.hash === origin.hash && range.status === 206 && range.size === 100;
      if (!ok) bad++;
      console.log(`- ${ok ? 'OK' : 'NG'} ${i + 1}本目：Supabase ${origin.first}ms → R2 ${second.first}ms（${second.from || '?'}・HTTP ${second.status}・中身${second.hash === origin.hash ? '同じ' : '違う'}）`);
    }
  } finally { await client.rpc('delete_my_account'); }
  if (bad) process.exitCode = 1;
})().catch(e => { console.error(e.message || e); process.exitCode = 1; });
