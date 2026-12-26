import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler, parseRange } from '../src/handler.js';

const U = '11111111-1111-4111-8111-111111111111', P = '22222222-2222-4222-8222-222222222222';
const VIDEO = `${U}/${P}/0.mp4`;
const DATA = new Uint8Array(1000).map((_, i) => i % 251);

function setup({ files = { [VIDEO]: { data: DATA, type: 'video/mp4' } } } = {}) {
  const store = new Map(), calls = [];
  const state = { time: 1e12, originDown: false, r2Down: false };
  const MEDIA = {
    async head(k) { if (state.r2Down) throw new Error('down'); const o = store.get(k); return o ? { size: o.data.length, httpEtag: '"e1"', httpMetadata: o.meta } : null; },
    async get(k, opt) { const o = store.get(k); const r = opt && opt.range; return o ? { body: new Blob([r ? o.data.slice(r.offset, r.offset + r.length) : o.data]).stream() } : null; },
    async put(k, body, opt) { store.set(k, { data: new Uint8Array(await new Response(body).arrayBuffer()), meta: opt.httpMetadata }); },
    async delete(k) { store.delete(k); },
  };
  const fetchImpl = async (url, opt = {}) => {
    calls.push(`${opt.method || 'GET'} ${(opt.headers && opt.headers.Range) || ''}`.trim());
    if (state.originDown) throw new Error('down');
    const f = files[url.replace('https://origin/', '')];
    if (!f) return new Response('{"error":"not_found"}', { status: 400 });
    const r = parseRange(opt.headers && opt.headers.Range, f.data.length);
    const part = r ? f.data.slice(r.start, r.end + 1) : f.data;
    return new Response(opt.method === 'HEAD' ? null : part, { status: r ? 206 : 200, headers: { 'Content-Type': f.type, 'Content-Length': String(f.size || part.length), ...(r ? { 'Content-Range': `bytes ${r.start}-${r.end}/${f.data.length}` } : {}) } });
  };
  const handle = createHandler({ fetchImpl, now: () => state.time });
  const get = async (path, headers = {}, method = 'GET') => {
    const waits = [];
    const res = await handle(new Request(`https://media/${path}`, { method, headers }), { MEDIA, ORIGIN_BASE: 'https://origin' }, { waitUntil: p => waits.push(p) });
    const body = new Uint8Array(await res.arrayBuffer());
    await Promise.all(waits);
    return { res, body };
  };
  return { get, store, calls, state, files };
}

test('初めての動画は元から渡して裏で写し、2回目からはR2だけで配る', async () => {
  const s = setup();
  const a = await s.get(VIDEO);
  assert.equal(a.res.status, 200); assert.equal(a.res.headers.get('x-media'), 'origin'); assert.deepEqual(a.body, DATA);
  assert.deepEqual(s.store.get(VIDEO).data, DATA);
  const n = s.calls.length;
  const b = await s.get(VIDEO);
  assert.equal(b.res.headers.get('x-media'), 'r2'); assert.deepEqual(b.body, DATA);
  assert.equal(b.res.headers.get('content-type'), 'video/mp4'); assert.equal(b.res.headers.get('access-control-allow-origin'), '*');
  assert.equal(s.calls.length, n, '元のサーバーには取りに行かない');
});
test('途中からの再生（Range）：元からでもR2からでも同じ中身', async () => {
  const s = setup();
  for (const [h, from, to] of [['bytes=0-99', 0, 99], ['bytes=100-', 100, 999], ['bytes=-50', 950, 999], ['bytes=900-5000', 900, 999]]) {
    for (let i = 0; i < 2; i++) {
      const { res, body } = await s.get(VIDEO, { Range: h });
      assert.equal(res.status, 206); assert.equal(res.headers.get('content-range'), `bytes ${from}-${to}/1000`);
      assert.equal(res.headers.get('content-length'), String(to - from + 1)); assert.deepEqual(body, DATA.slice(from, to + 1));
    }
  }
  assert.equal((await s.get(VIDEO, { Range: 'bytes=2000-' })).res.status, 416);
});
test('先頭だけ頼まれても、写すのは動画全部', async () => {
  const s = setup();
  await s.get(VIDEO, { Range: 'bytes=0-9' });
  assert.equal(s.store.get(VIDEO).data.length, 1000);
});
test('投稿とアイコン以外の場所や、書き込みは受け付けない', async () => {
  const s = setup();
  for (const p of ['', 'x', '../secret', `${U}/0.mp4`, `${U}/${P}/0.mp4/../../x`, `${U}/${P}/evil.html.exe/`, 'https://evil.example/a.mp4']) assert.equal((await s.get(p)).res.status, 404, p);
  assert.equal((await s.get(VIDEO, {}, 'PUT')).res.status, 405);
  assert.equal(s.calls.length, 0, '元のサーバーに転送しない');
});
test('動画・写真以外や、50MBを超えるものは写さない', async () => {
  const html = `${U}/${P}/1.html`, big = `${U}/${P}/2.mp4`;
  const s = setup({ files: { [html]: { data: DATA, type: 'text/html' }, [big]: { data: DATA, type: 'video/mp4', size: 60e6 } } });
  await s.get(html); await s.get(big);
  assert.equal(s.store.size, 0);
});
test('元が消されたら、1時間後には写しも消える。通信の失敗では消さない', async () => {
  const s = setup();
  await s.get(VIDEO);
  delete s.files[VIDEO];
  await s.get(VIDEO); assert.ok(s.store.has(VIDEO), '確かめるのは1時間に1回');
  s.state.time += 3601e3; s.state.originDown = true;
  await s.get(VIDEO); assert.ok(s.store.has(VIDEO));
  s.state.originDown = false;
  await s.get(VIDEO); assert.ok(!s.store.has(VIDEO));
  assert.equal((await s.get(VIDEO)).res.status, 404);
});
test('R2が不調でも、元のサーバーから配る', async () => {
  const s = setup(); s.state.r2Down = true;
  const { res, body } = await s.get(VIDEO);
  assert.equal(res.status, 200); assert.deepEqual(body, DATA);
});
test('同じものを持っていれば304、HEADは中身なし', async () => {
  const s = setup(); await s.get(VIDEO);
  assert.equal((await s.get(VIDEO, { 'If-None-Match': '"e1"' })).res.status, 304);
  const h = await s.get(VIDEO, {}, 'HEAD');
  assert.equal(h.res.status, 200); assert.equal(h.res.headers.get('content-length'), '1000'); assert.equal(h.body.length, 0);
});
