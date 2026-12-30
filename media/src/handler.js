// 動画・写真を配る。元のファイルは、これまで通り Supabase に置く（投稿・削除のしくみは変えない）。
// ・R2 にあれば、R2 から配る（配信料0円）
// ・なければ、Supabase から取ってそのまま渡し、裏で R2 に写しておく（次からは R2 から配る）
// ・Supabase で消されたファイルは、R2 の写しも消す（見られたときに、ときどき元があるか確かめる）
// 鍵やパスワードは持たない。扱うのは、もともと公開されているファイルだけ

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
// 投稿：<ユーザーID>/<投稿ID>/0.mp4・cover.jpg、アイコン：<ユーザーID>/avatar/123.jpg
const PATH_RE = new RegExp(`^${UUID}/(?:${UUID}/(?:\\d{1,2}|cover)|avatar/\\d{1,16})\\.[a-z0-9]{2,5}$`);
const TYPE_RE = /^(video\/[\w.+-]+|image\/(jpeg|png|webp))$/;
const MAX_BYTES = 52428800;                 // 50MB（投稿の上限と同じ）
const RECHECK_MS = 60 * 60 * 1000;          // 元のファイルがまだあるかを確かめる間隔
const CACHE_CONTROL = 'public, max-age=3600'; // 消した動画が長く残らないように1時間まで

function cors(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Content-Length, Content-Range, X-Media',
    'X-Content-Type-Options': 'nosniff',
    ...extra,
  };
}
const fail = (status, message) => new Response(message, { status, headers: cors({ 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' }) });

// 「Range: bytes=0-65535」「bytes=100-」「bytes=-500」を { start, end } に。範囲の外なら null、Range がない・読めないときは undefined
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header || '').trim());
  if (!m || (!m[1] && !m[2])) return undefined;
  let start, end;
  if (!m[1]) { start = Math.max(0, size - Number(m[2])); end = size - 1; if (!Number(m[2])) return null; }
  else { start = Number(m[1]); end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1; }
  if (start >= size || start > end) return null;
  return { start, end };
}

export function createHandler({ fetchImpl = (...a) => fetch(...a), now = () => Date.now() } = {}) {
  const copying = new Set();   // いま写しているファイル（同じものを何度も取りに行かない）
  const checked = new Map();   // 最後に「元がある」と確かめた時刻

  // Supabase から丸ごと取って、R2 に写す
  async function copyToR2(env, path) {
    if (copying.has(path)) return;
    copying.add(path);
    try {
      const res = await fetchImpl(`${env.ORIGIN_BASE}/${path}`);
      const size = Number(res.headers.get('content-length'));
      const type = (res.headers.get('content-type') || '').split(';')[0].trim();
      if (!res.ok || !res.body || !size || size > MAX_BYTES || !TYPE_RE.test(type)) { if (res.body) await res.body.cancel().catch(() => {}); return; }
      await env.MEDIA.put(path, res.body, { httpMetadata: { contentType: type } });
      checked.set(path, now());
    } catch (err) {
      console.error('copy failed', path, err && err.message); // 次に見られたときに、また試す
    } finally {
      copying.delete(path);
    }
  }

  // 元が消されていたら、写しも消す。通信の失敗では消さない
  async function recheck(env, path) {
    if (now() - (checked.get(path) || 0) < RECHECK_MS) return;
    if (checked.size > 5000) checked.clear();
    checked.set(path, now());
    try {
      const res = await fetchImpl(`${env.ORIGIN_BASE}/${path}`, { method: 'HEAD' });
      if (res.status === 400 || res.status === 404) await env.MEDIA.delete(path);
    } catch (err) { checked.delete(path); }
  }

  return async function handle(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors({ 'Access-Control-Allow-Methods': 'GET, HEAD', 'Access-Control-Allow-Headers': 'Range', 'Access-Control-Max-Age': '86400' }) });
    if (request.method !== 'GET' && request.method !== 'HEAD') return fail(405, 'method not allowed');
    let path;
    try { path = decodeURIComponent(new URL(request.url).pathname.slice(1)); } catch (e) { return fail(400, 'bad path'); }
    if (!PATH_RE.test(path)) return fail(404, 'not found');
    const rangeHeader = request.headers.get('Range');

    let head = null;
    try { head = await env.MEDIA.head(path); } catch (err) { console.error('r2 head failed', err && err.message); }
    if (head) {
      const range = parseRange(rangeHeader, head.size);
      if (range === null) return new Response(null, { status: 416, headers: cors({ 'Content-Range': `bytes */${head.size}` }) });
      const length = range ? range.end - range.start + 1 : head.size;
      const headers = cors({
        'Content-Type': (head.httpMetadata && head.httpMetadata.contentType) || 'application/octet-stream',
        'Content-Length': String(length), 'Accept-Ranges': 'bytes', ETag: head.httpEtag, 'Cache-Control': CACHE_CONTROL, 'X-Media': 'r2',
        ...(range ? { 'Content-Range': `bytes ${range.start}-${range.end}/${head.size}` } : {}),
      });
      ctx.waitUntil(recheck(env, path));
      if (!rangeHeader && head.httpEtag && request.headers.get('If-None-Match') === head.httpEtag) { headers['Content-Length'] = '0'; return new Response(null, { status: 304, headers }); }
      if (request.method === 'HEAD') return new Response(null, { status: range ? 206 : 200, headers });
      try {
        const object = await env.MEDIA.get(path, range ? { range: { offset: range.start, length } } : undefined);
        if (object) return new Response(object.body, { status: range ? 206 : 200, headers });
      } catch (err) { console.error('r2 get failed', err && err.message); } // R2 の不調：下で Supabase から渡す
    }

    let res;
    try {
      res = await fetchImpl(`${env.ORIGIN_BASE}/${path}`, { method: request.method, headers: rangeHeader ? { Range: rangeHeader } : {} });
    } catch (err) { return fail(502, 'origin unreachable'); }
    if (!res.ok) {
      if (res.body) await res.body.cancel().catch(() => {});
      return fail(res.status === 400 || res.status === 404 ? 404 : res.status === 416 ? 416 : 502, 'not available');
    }
    if (!head) ctx.waitUntil(copyToR2(env, path));
    const headers = cors({ 'Accept-Ranges': 'bytes', 'Cache-Control': CACHE_CONTROL, 'X-Media': 'origin' });
    for (const h of ['Content-Type', 'Content-Length', 'Content-Range', 'ETag']) if (res.headers.get(h)) headers[h] = res.headers.get(h);
    return new Response(res.body, { status: res.status, headers });
  };
}
