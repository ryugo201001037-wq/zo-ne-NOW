// アカウント（名前だけ登録）とサーバー保存のテスト（実行：npm test）
// 本物のSupabaseの代わりに、同じ形で答える「にせSupabase」をローカルで動かし、アプリのSupabaseライブラリ（vendor/supabase.js）をそのまま使う
const http = require('http');
const crypto = require('crypto');
const { OUT, APP_URL, startServer, launchBrowser, createChecker } = require('./helpers');
const { check, state, report } = createChecker();

// ---- にせSupabase（ログイン：GoTrue、データ：PostgREST の必要なところだけ） ----
function startFakeSupabase() {
  const fake = { users: new Map(), profiles: new Map(), logs: new Map(), feedback: [], signups: 0, offline: false, rejectNextLog: false, rpcCalls: 0,
    posts: [], files: new Map(), reports: [], failUpload: false, likes: [], saves: [], comments: [], warmed: [],
    usage: [], follows: [], notifications: [] };
  const userOf = req => {
    const m = /^Bearer tok-(.+)$/.exec(req.headers.authorization || '');
    return m && fake.users.has(m[1]) ? m[1] : null;
  };
  const server = http.createServer(async (req, res) => {
    if (fake.offline) { req.socket.destroy(); return; }
    const cors = {
      'Access-Control-Allow-Origin': req.headers.origin || '*',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || '*',
      'Access-Control-Expose-Headers': '*',
    };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    const isJson = (req.headers['content-type'] || '').includes('json');
    const body = isJson && raw.length ? JSON.parse(raw.toString() || 'null') : null;
    const url = new URL(req.url, 'http://x');
    const send = (status, data) => { res.writeHead(status, { ...cors, 'Content-Type': 'application/json' }); res.end(data === undefined ? '' : JSON.stringify(data)); };
    let p = url.pathname;

    // ---- Storage（投稿のファイル置き場） ----
    if (p === '/switch.json') { if (fake.mediaSwitch === null) { res.writeHead(500, cors); return res.end(); } return send(200, { url: fake.mediaSwitch }); }
    if (p.startsWith('/media/') && req.method !== 'OPTIONS') {
      if (fake.mediaDown) { res.writeHead(503, cors); return res.end(); }
      fake.mediaHits.push(p);
      p = '/storage/v1/object/public/posts/' + p.slice('/media/'.length);
    }
    const PUBLIC = '/storage/v1/object/public/posts/';
    if (p.startsWith(PUBLIC) && (req.method === 'GET' || req.method === 'HEAD')) {
      const file = fake.files.get(decodeURIComponent(p.slice(PUBLIC.length)));
      if (!file) return send(404, { message: 'not found' });
      if (req.method === 'HEAD') { res.writeHead(200, { ...cors, 'Content-Type': file.type, 'Content-Length': file.body.length }); return res.end(); }
      if (req.headers.range === 'bytes=0-65535') fake.warmed.push(decodeURIComponent(p.slice(PUBLIC.length))); // 先読み
      res.writeHead(200, { ...cors, 'Content-Type': file.type, 'Content-Length': file.body.length });
      res.end(file.body);
      return;
    }
    if (p.startsWith('/storage/v1/object/posts/') && req.method === 'POST') {
      const uidUp = userOf(req);
      const name = p.slice('/storage/v1/object/posts/'.length).split('/').map(decodeURIComponent).join('/');
      if (!uidUp) return send(400, { statusCode: '403', error: 'Unauthorized', message: 'no token' });
      if (fake.failUpload) { req.socket.destroy(); return; }
      if (name.split('/')[0] !== uidUp || name.split('/').length < 2) return send(400, { statusCode: '403', error: 'Unauthorized', message: 'row-level security' });
      if (fake.files.has(name)) return send(400, { statusCode: '409', error: 'Duplicate', message: 'exists' });
      fake.files.set(name, { type: req.headers['content-type'], body: raw, owner: uidUp });
      return send(200, { Key: 'posts/' + name });
    }
    if (p === '/storage/v1/object/posts' && req.method === 'DELETE') {
      const uidDel = userOf(req);
      const removed = [];
      for (const name of (body && body.prefixes) || []) {
        if (fake.files.has(name) && fake.files.get(name).owner === uidDel) { fake.files.delete(name); removed.push({ name }); }
      }
      return send(200, removed);
    }

    if (p === '/auth/v1/signup' && req.method === 'POST') {
      fake.signups++;
      const id = crypto.randomUUID();
      const user = { id, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
      fake.users.set(id, user);
      return send(200, { access_token: 'tok-' + id, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'ref-' + id, user });
    }
    if (p === '/auth/v1/logout') return send(204);
    if (p === '/auth/v1/user') { const u = userOf(req); return u ? send(200, fake.users.get(u)) : send(401, { message: 'invalid' }); }

    const uid = userOf(req);
    if (p.startsWith('/rest/v1/') && !uid) return send(401, { message: 'JWT required' });
    if (p === '/rest/v1/profiles' && req.method === 'POST') {
      for (const row of [].concat(body)) {
        if (row.id !== uid) return send(403, { code: '42501', message: 'row-level security' });
        fake.profiles.set(uid, row);
      }
      return send(201);
    }
    if (p === '/rest/v1/study_logs' && req.method === 'POST') {
      if (fake.rejectNextLog) { fake.rejectNextLog = false; return send(400, { code: '23514', message: 'check violation' }); }
      for (const row of [].concat(body)) {
        if (row.user_id !== uid) return send(403, { code: '42501', message: 'row-level security' });
        if (!(row.seconds > 0)) return send(400, { code: '23514', message: 'check violation' });
        fake.logs.set(`${uid}/${row.id}`, row);
      }
      return send(201);
    }
    if (p === '/rest/v1/feedback' && req.method === 'POST') {
      for (const row of [].concat(body)) {
        if (row.user_id && row.user_id !== uid) return send(403, { code: '42501', message: 'row-level security' });
        if (!row.message || row.message.length > 1000) return send(400, { code: '23514', message: 'check violation' });
        fake.feedback.push({ ...row, user_id: uid });
      }
      return send(201);
    }
    if (p === '/rest/v1/posts' && req.method === 'GET') {
      const user = (url.searchParams.get('user_id') || '').replace(/^eq\./, '');
      const rows = fake.posts.filter(r => !user || r.user_id === user).slice().sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
      // 何件目から何件か（アプリは全部の投稿を、何回かに分けて読む）
      const offset = Number(url.searchParams.get('offset')) || 0;
      const limit = url.searchParams.has('limit') ? Number(url.searchParams.get('limit')) : rows.length;
      fake.postReads = (fake.postReads || 0) + 1;
      return send(200, rows.slice(offset, offset + limit));
    }
    if (p === '/rest/v1/posts' && req.method === 'POST') {
      for (const row of [].concat(body)) {
        if (row.user_id && row.user_id !== uid) return send(403, { code: '42501', message: 'row-level security' });
        if (!row.title || !row.media_paths || !row.media_paths.length || !(row.duration >= 1 && row.duration <= 200)) return send(400, { code: '23514', message: 'check violation' });
        // データベースの更新（grades の列を足す）の前のサーバーのふり
        if (fake.noGradesColumn && 'grades' in row) return send(400, { code: 'PGRST204', message: "Could not find the 'grades' column of 'posts' in the schema cache" });
        fake.posts.push({ ...row, user_id: uid, created_at: new Date().toISOString() });
      }
      return send(201);
    }
    if (p === '/rest/v1/posts' && req.method === 'DELETE') {
      const id = (url.searchParams.get('id') || '').replace(/^eq\./, '');
      if (fake.posts.some(r => r.id === id && r.user_id === uid)) {
        fake.posts = fake.posts.filter(r => r.id !== id);
        for (const key of ['likes', 'saves', 'comments']) fake[key] = fake[key].filter(r => r.post_id !== id);
      }
      return send(204);
    }
    if (p === '/rest/v1/reports' && req.method === 'POST') {
      for (const row of [].concat(body)) {
        if (fake.reports.some(r => r.post_id === row.post_id && r.user_id === uid)) return send(409, { code: '23505', message: 'duplicate' });
        fake.reports.push({ ...row, user_id: uid });
      }
      return send(201);
    }
    if (p === '/rest/v1/study_logs' && req.method === 'DELETE') {
      const id = (url.searchParams.get('id') || '').replace(/^eq\./, '');
      const user = (url.searchParams.get('user_id') || '').replace(/^eq\./, '');
      for (const [k, row] of fake.logs) {
        if (row.user_id === uid && (!id || row.id === id) && (!user || row.user_id === user)) fake.logs.delete(k);
      }
      return send(204);
    }
    // ---- いいね・保存・コメント ----
    const eqOf = name => (url.searchParams.get(name) || '').replace(/^eq\./, '');
    const wantsObject = (req.headers.accept || '').includes('vnd.pgrst.object');
    // ---- 使い方の記録・フォロー・通知 ----
    if (p === '/rest/v1/usage_logs' && req.method === 'POST') {
      for (const row of [].concat(body)) {
        if (row.user_id && row.user_id !== uid) return send(403, { code: '42501', message: 'row-level security' });
        if (!row.narrative || row.narrative.length > 8000) return send(400, { code: '23514', message: 'check violation' });
        if (row.client_id && fake.usage.some(u => u.user_id === uid && u.client_id === row.client_id)) return send(409, { code: '23505', message: 'duplicate key value violates unique constraint' });
        fake.usage.push({ ...row, user_id: uid });
      }
      return send(201);
    }
    if (p === '/rest/v1/follows' && req.method === 'POST') {
      for (const row of [].concat(body)) {
        if (row.follower_id !== uid || row.followee_id === uid) return send(403, { code: '42501', message: 'row-level security' });
        if (!fake.follows.some(f => f.follower_id === uid && f.followee_id === row.followee_id)) fake.follows.push({ follower_id: uid, followee_id: row.followee_id });
      }
      return send(201);
    }
    if (p === '/rest/v1/follows' && req.method === 'DELETE') {
      if (eqOf('follower_id') === uid) fake.follows = fake.follows.filter(f => !(f.follower_id === uid && f.followee_id === eqOf('followee_id')));
      return send(204);
    }
    if (p === '/rest/v1/notifications' && req.method === 'GET') {
      return send(200, fake.notifications.filter(n => n.user_id === uid).sort((a, b) => b.created_at.localeCompare(a.created_at)));
    }
    if ((p === '/rest/v1/likes' || p === '/rest/v1/saves') && req.method === 'POST') {
      const list = p.endsWith('likes') ? fake.likes : fake.saves;
      for (const row of [].concat(body)) {
        if (row.user_id && row.user_id !== uid) return send(403, { code: '42501', message: 'row-level security' });
        if (list.some(r => r.post_id === row.post_id && r.user_id === uid)) return send(409, { code: '23505', message: 'duplicate' });
        list.push({ post_id: row.post_id, user_id: uid });
      }
      return send(201);
    }
    if ((p === '/rest/v1/likes' || p === '/rest/v1/saves') && req.method === 'DELETE') {
      const key = p.endsWith('likes') ? 'likes' : 'saves';
      fake[key] = fake[key].filter(r => !(r.post_id === eqOf('post_id') && r.user_id === uid));
      return send(204);
    }
    if (p === '/rest/v1/rpc/post_stats' && req.method === 'POST') {
      return send(200, ((body && body.ids) || []).filter(id => fake.posts.some(r => r.id === id)).map(id => ({
        post_id: id, likes: fake.likes.filter(r => r.post_id === id).length, saves: fake.saves.filter(r => r.post_id === id).length,
        comments: fake.comments.filter(r => r.post_id === id).length,
        liked: fake.likes.some(r => r.post_id === id && r.user_id === uid), saved: fake.saves.some(r => r.post_id === id && r.user_id === uid),
      })));
    }
    if (p === '/rest/v1/comments' && req.method === 'GET') {
      return send(200, fake.comments.filter(r => r.post_id === eqOf('post_id')).sort((a, b) => a.created_at.localeCompare(b.created_at)));
    }
    if (p === '/rest/v1/comments' && req.method === 'POST') {
      const row = [].concat(body)[0];
      if (row.user_id && row.user_id !== uid) return send(403, { code: '42501', message: 'row-level security' });
      if (!row.body || !row.body.trim() || row.body.length > 200) return send(400, { code: '23514', message: 'check violation' });
      const saved = { id: crypto.randomUUID(), post_id: row.post_id, user_id: uid, author: row.author, body: row.body, created_at: new Date().toISOString() };
      fake.comments.push(saved);
      return send(201, wantsObject ? saved : [saved]);
    }
    if (p === '/rest/v1/comments' && req.method === 'DELETE') {
      const id = eqOf('id');
      const target = fake.comments.find(r => r.id === id);
      const allowed = target && (target.user_id === uid || fake.posts.some(x => x.id === target.post_id && x.user_id === uid));
      if (!allowed) return send(200, []);
      fake.comments = fake.comments.filter(r => r.id !== id);
      return send(200, [{ id }]);
    }
    if (p === '/rest/v1/rpc/search_users' && req.method === 'POST') {
      const q = String((body && body.q) || '').trim();
      const rows = q ? [...fake.profiles.values()].filter(r => r.name.includes(q)).map(r => ({ id: r.id, name: r.name })) : [];
      rows.sort((x, y) => (y.name === q) - (x.name === q) || x.name.length - y.name.length);
      return send(200, rows.slice(0, 20));
    }
    if (p === '/rest/v1/rpc/friend_study_stats' && req.method === 'POST') {
      const today = body.p_today;
      const week = new Set(Array.from({ length: 7 }, (_, i) => { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - i); return d.toISOString().slice(0, 10); }));
      const friends = fake.follows.filter(f => f.follower_id === uid && fake.follows.some(g => g.follower_id === f.followee_id && g.followee_id === uid)).map(f => f.followee_id);
      return send(200, friends.map(id => {
        const prof = fake.profiles.get(id) || {};
        const logs = [...fake.logs.values()].filter(l => l.user_id === id);
        const share = prof.share_study !== false;
        return { id, name: prof.name || '', today_seconds: share ? logs.filter(l => l.date === today).reduce((a, l) => a + l.seconds, 0) : null,
          week_seconds: share ? logs.filter(l => week.has(l.date)).reduce((a, l) => a + l.seconds, 0) : null, last_date: null };
      }));
    }
    if (p === '/rest/v1/rpc/my_invite_code' && req.method === 'POST') {
      if (!uid) return send(401, { message: 'not logged in' });
      fake.invites = fake.invites || new Map();
      let code = [...fake.invites].find(([, u]) => u === uid);
      if (!code) { code = [crypto.randomBytes(6).toString('hex'), uid]; fake.invites.set(code[0], uid); }
      return send(200, code[0]);
    }
    if (p === '/rest/v1/rpc/accept_invite' && req.method === 'POST') {
      if (!uid) return send(401, { message: 'not logged in' });
      const inviter = (fake.invites || new Map()).get(body && body.p_code);
      if (!inviter || inviter === uid) return send(200, []);
      for (const [a, b] of [[uid, inviter], [inviter, uid]]) if (!fake.follows.some(f => f.follower_id === a && f.followee_id === b)) fake.follows.push({ follower_id: a, followee_id: b });
      fake.inviteProfileSeen = fake.profiles.has(uid); // 招待した人への通知に名前が出るよう、先に名前が届いているか
      return send(200, [{ id: inviter, name: (fake.profiles.get(inviter) || {}).name || '' }]);
    }
    if (p === '/rest/v1/rpc/public_profiles' && req.method === 'POST') {
      fake.publicProfileCalls = (fake.publicProfileCalls || 0) + 1;
      const ids = (body && body.p_ids) || [];
      return send(200, ids.map(id => fake.profiles.get(id)).filter(Boolean).map(r => ({ id: r.id, name: r.name, avatar_path: r.avatar_path || null, fav_char: r.fav_char || null })));
    }
    if (p === '/rest/v1/rpc/my_followers' && req.method === 'POST') {
      return send(200, fake.follows.filter(f => f.followee_id === uid).map(f => ({ id: f.follower_id, name: (fake.profiles.get(f.follower_id) || {}).name || '' })));
    }
    if (p === '/rest/v1/rpc/delete_my_account' && req.method === 'POST') {
      fake.rpcCalls++;
      fake.users.delete(uid); fake.profiles.delete(uid);
      const gone = fake.posts.filter(r => r.user_id === uid).map(r => r.id);
      fake.posts = fake.posts.filter(r => r.user_id !== uid);
      for (const key of ['likes', 'saves', 'comments']) fake[key] = fake[key].filter(r => r.user_id !== uid && !gone.includes(r.post_id));
      for (const [k, row] of fake.logs) if (row.user_id === uid) fake.logs.delete(k);
      return send(204);
    }
    send(404, { message: 'not found: ' + p });
  });
  return new Promise(r => server.listen(0, () => { fake.url = `http://localhost:${server.address().port}`; fake.close = () => { server.closeAllConnections(); server.close(); }; r(fake); }));
}

(async () => {
  const server = await startServer();
  const browser = await launchBrowser();
  const fake = await startFakeSupabase();
  const logsOf = () => [...fake.logs.values()];
  const waitFor = async (fn, ms = 4000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };

  async function openApp(init = {}, config = {}, query = '') {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(([url, init, config]) => {
      window.confirm = () => false;
      window.ZONENOW_CONFIG = { supabaseUrl: url, supabaseAnonKey: 'test-anon-key', aiServerUrl: '', milestones: false, mediaConfigUrl: '', ...config };
      if (!sessionStorage.getItem('seeded')) {
        sessionStorage.setItem('seeded', '1');
        localStorage.setItem('zonenow_first_try_shown', 'true'); // 「まずは5分だけ」は features.test.js で確かめる
        localStorage.setItem('zonenow_intro_shown', 'true'); // はじめての使い方の説明は full.test.js で確かめる
        Object.entries(init).forEach(([k, v]) => localStorage.setItem(k, JSON.stringify(v)));
      }
    }, [fake.url, init, config]);
    await page.goto(APP_URL + query);
    await page.waitForTimeout(400);
    return { context, page, errors };
  }
  const toast = page => page.textContent('#toast').catch(() => '');
  const active = page => page.$eval('.screen.active', el => el.id);
  const nav = async (page, n) => { await page.click(`.screen.active [data-nav="${n}"]`); await page.waitForTimeout(150); };

  // ========== 名前だけで登録 ==========
  state.section = '登録';
  const { context, page, errors } = await openApp();
  check('最初は登録画面', (await active(page)) === 'onboarding-screen');
  fake.offline = true;
  await page.fill('#onboarding-name', 'みなと');
  await page.click('#onboarding-grade-chips .chip[data-id="high1"]');
  await page.check('#onboarding-terms'); await page.click('#onboarding-submit');
  await page.waitForTimeout(800);
  check('電波がないと登録できず、そのまま待つ', (await toast(page)).includes('登録できませんでした') && (await active(page)) === 'onboarding-screen');
  fake.offline = false;
  await page.click('#onboarding-submit');
  check('名前と学年だけで登録できる', await waitFor(async () => (await active(page)) === 'home-screen'));
  const uid = [...fake.users.keys()][0];
  check('サーバーにアカウントができる（1つだけ）', fake.signups === 1 && fake.users.size === 1);
  check('サーバーにプロフィールが保存される', await waitFor(() => fake.profiles.get(uid) && fake.profiles.get(uid).name === 'みなと' && fake.profiles.get(uid).grade === 'high1'), JSON.stringify(fake.profiles.get(uid)));
  check('ログイン情報が端末に保存される', await page.evaluate(() => !!localStorage.getItem('zonenow_auth')));
  await page.reload(); await page.waitForTimeout(500);
  check('次からは自動でログイン（登録し直さない）', (await active(page)) === 'home-screen' && fake.signups === 1);

  // ========== みんなに見えるアイコン ==========
  state.section = 'アイコン';
  await nav(page, 'profile');
  const avatarPng = require('fs').readFileSync(require('path').join(__dirname, 'assets', 'landscape.png'));
  await page.setInputFiles('#profile-avatar-input', { name: 'me.png', mimeType: 'image/png', buffer: avatarPng });
  const avatarFiles = () => [...fake.files.keys()].filter(k => k.startsWith(uid + '/avatar/'));
  check('アイコンを変えると、画像をサーバーの自分のフォルダに置き、プロフィールにその場所を書く', await waitFor(() => avatarFiles().length === 1 && (fake.profiles.get(uid) || {}).avatar_path === avatarFiles()[0] && fake.files.get(avatarFiles()[0]).type === 'image/jpeg'), JSON.stringify({ files: avatarFiles(), prof: fake.profiles.get(uid) }));
  const firstAvatar = avatarFiles()[0];
  await page.waitForTimeout(50);
  await page.setInputFiles('#profile-avatar-input', { name: 'me2.png', mimeType: 'image/png', buffer: avatarPng });
  check('もう一度変えると、前の画像は消して新しい画像にする', await waitFor(() => avatarFiles().length === 1 && avatarFiles()[0] !== firstAvatar && (fake.profiles.get(uid) || {}).avatar_path === avatarFiles()[0]), JSON.stringify(avatarFiles()));
  await page.evaluate(() => { const g = loadGacha(); g.collection = { cat: 1 }; saveGacha(g); showScreen('gacha'); });
  await page.waitForTimeout(200);
  await page.click('#gacha-grid [data-gacha-id="cat"]'); await page.click('#confirm-ok');
  check('図鑑でキャラを選ぶと、お気に入りキャラとしてサーバーのプロフィールにも送る', await waitFor(() => (fake.profiles.get(uid) || {}).fav_char === 'cat'));
  check('図鑑では、アイコンに付けているキャラに印が付く', await page.$eval('#gacha-grid [data-gacha-id="cat"]', el => el.classList.contains('is-fav')));
  await page.evaluate(() => showScreen('profile')); await page.waitForTimeout(150);
  check('自分のプロフィールのアイコンの右下にキャラが出る', (await page.textContent('.profile-avatar .avatar-fav')) === '🐱');

  // ========== 記録をサーバーにも保存 ==========
  state.section = '記録の保存';
  await nav(page, 'record');
  await page.click('#manual-subject-chips .chip[data-id="math"]');
  await page.fill('#manual-minutes', '45');
  await page.click('#manual-add');
  check('記録がサーバーに保存される', await waitFor(() => logsOf().length === 1 && logsOf()[0].seconds === 2700 && logsOf()[0].subject === 'math' && logsOf()[0].user_id === uid), JSON.stringify(logsOf()));
  await page.click('#today-list .study-row-delete'); await page.click('#confirm-ok');
  check('記録を消すとサーバーからも消える', await waitFor(() => logsOf().length === 0));

  state.section = '電波がないとき';
  fake.offline = true;
  await page.click('#manual-subject-chips .chip[data-id="english"]');
  await page.fill('#manual-minutes', '30');
  await page.click('#manual-add');
  await page.waitForTimeout(800);
  check('電波がなくても記録はできる（端末に保存）', (await page.textContent('#study-today')) === '30分');
  check('送れなかった変更は残しておく', await page.evaluate(() => JSON.parse(localStorage.getItem('zonenow_sync_queue')).length === 1));
  await nav(page, 'profile'); await page.click('#profile-gear'); await page.waitForTimeout(200);
  check('設定に「まだ送れていない変更」', (await page.textContent('#settings-account')).includes('まだ送れていない変更：1件'), await page.textContent('#settings-account'));
  fake.offline = false;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  check('つながったら自動で送る', await waitFor(() => logsOf().length === 1 && logsOf()[0].subject === 'english'));
  check('送れたらキューは空', await waitFor(() => page.evaluate(() => JSON.parse(localStorage.getItem('zonenow_sync_queue')).length === 0)));
  await page.click('#settings-back'); await page.waitForTimeout(150); await page.click('#profile-gear'); await page.waitForTimeout(200);
  check('設定に「ログイン中」', (await page.textContent('#settings-account')).includes('ログイン中'));
  check('設定にアカウント番号と開き方の注意', /アカウント番号：[0-9a-f-]{8}/.test(await page.textContent('#settings-account')) && (await page.textContent('#settings-account')).includes('ホーム画面から開いたとき'), await page.textContent('#settings-account'));

  state.section = 'ご意見';
  await nav(page, 'profile'); await page.click('#profile-gear'); await page.waitForTimeout(200);
  await page.fill('#feedback-input', 'AIの画面の送信ボタンが押しにくい');
  await page.click('#feedback-send');
  check('ご意見がサーバーに届く（誰からか・バージョン・ウェブ）', await waitFor(() => fake.feedback.length === 1 && fake.feedback[0].user_id === uid && fake.feedback[0].message.includes('押しにくい') && fake.feedback[0].platform === 'web' && fake.feedback[0].app_version === '1.1.0'), JSON.stringify(fake.feedback));
  check('送ったら入力欄は空に', (await page.inputValue('#feedback-input')) === '');
  await page.click('#settings-back'); await page.waitForTimeout(150);

  state.section = '使い方の記録';
  await nav(page, 'record');
  await page.click('#timer-subject-chips .chip[data-id="math"]');
  await page.click('#timer-toggle');
  await page.click('#timer-toggle');
  await page.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  check('閉じると、開いてから閉じるまでの行動が1行でサーバーに届く', await waitFor(() => fake.usage.some(u => /\d\d:\d\d 起動 → .*タイマー開始（数学） → .*タイマー一時停止 → \d\d:\d\d 終了$/.test(u.narrative))), JSON.stringify(fake.usage));
  const usageRow = fake.usage.find(u => u.narrative.includes('タイマー開始（数学）'));
  check('だれが・いつ・ウェブ・バージョンも入る', usageRow && usageRow.user_id === uid && usageRow.name === 'みなと' && usageRow.platform === 'web' && usageRow.app_version === '1.1.0'
    && Date.parse(usageRow.ended_at) >= Date.parse(usageRow.started_at), JSON.stringify(usageRow));
  check('記録には、送り直しを見分ける番号（client_id）が付く', !!usageRow.client_id && usageRow.client_id.length >= 16);
  // 送れたのに返事を受け取る前にアプリが閉じられた場合：同じ記録がもう一度キューに入って送られる
  const usageBefore = fake.usage.length;
  await page.evaluate(row => { const q = JSON.parse(localStorage.getItem('zonenow_sync_queue')); q.push({ type: 'usage', row }, { type: 'usage', row }); localStorage.setItem('zonenow_sync_queue', JSON.stringify(q)); flushSync(); }, { ...usageRow, client_id: 'dup-check-0001', user_id: undefined });
  check('同じ記録を2回送っても、1つしか入らない（2回目は断られて捨てる）', await waitFor(async () => fake.usage.length === usageBefore + 1 && await page.evaluate(() => JSON.parse(localStorage.getItem('zonenow_sync_queue')).length === 0)), `${fake.usage.length - usageBefore}件`);
  await page.evaluate(() => usageEvent('テストの操作'));
  check('そのあとの操作は、新しい回（再開）として記録する', await page.evaluate(() => usageSession.events[0].endsWith('再開') && usageSession.events[1].endsWith('テストの操作')));
  await page.evaluate(() => { resetTimer(); renderTimer(); });

  state.section = '通知（ほかの人から）';
  fake.notifications.push(
    { id: 1, user_id: uid, type: 'like', actor_name: 'ゆい', post_title: '二次関数', body: '', created_at: new Date(Date.now() - 60000).toISOString() },
    { id: 2, user_id: uid, type: 'comment', actor_name: 'ゆい', post_title: '二次関数', body: 'わかりやすい！', created_at: new Date().toISOString() },
    { id: 3, user_id: 'someone-else', type: 'follow', actor_name: 'べつのひと', post_title: '', body: '', created_at: new Date().toISOString() });
  await page.evaluate(() => loadCloudNotifications());
  check('ほかの人から通知が届くと、ベルに未読の印', await waitFor(() => page.$eval('#profile-bell', el => el.classList.contains('has-unread'))));
  await nav(page, 'profile'); await page.click('#profile-bell'); await page.waitForTimeout(200);
  const notifyTexts = await page.$$eval('#notify-list .notify-text', els => els.map(e => e.textContent));
  const commentAt = notifyTexts.findIndex(t => t === 'ゆいさんがあなたの投稿「二次関数」にコメントしました：「わかりやすい！」');
  const likeAt = notifyTexts.findIndex(t => t === 'ゆいさんがあなたの投稿「二次関数」にいいねしました');
  check('通知画面に、コメントといいね（新しい順）', commentAt >= 0 && likeAt > commentAt, JSON.stringify(notifyTexts));
  check('ほかの人あての通知は出ない', !notifyTexts.some(t => t.includes('べつのひと')));
  await page.click('#notifications-back'); await page.waitForTimeout(150);
  check('開いたら未読の印が消える', !(await page.$eval('#profile-bell', el => el.classList.contains('has-unread'))));
  await page.evaluate(() => loadCloudNotifications());
  await page.waitForTimeout(300);
  check('読み直しても、読んだ通知は未読に戻らない', !(await page.$eval('#profile-bell', el => el.classList.contains('has-unread'))));

  state.section = '断られた変更';
  fake.rejectNextLog = true;
  await nav(page, 'record');
  await page.click('#manual-subject-chips .chip[data-id="science"]');
  await page.fill('#manual-minutes', '10'); await page.click('#manual-add');
  await page.fill('#manual-minutes', '20'); await page.click('#manual-add');
  // サーバーに届いた直後は、アプリがまだ送信待ちの列から消していないことがあるので、両方そろうまで待つ
  check('サーバーに断られた変更で、後ろの変更が止まらない', await waitFor(async () => logsOf().some(r => r.seconds === 1200) && await page.evaluate(() => JSON.parse(localStorage.getItem('zonenow_sync_queue')).length === 0)));
  await page.screenshot({ path: OUT + 'cloud-record.png' });

  // ========== 投稿をみんなに見せる ==========
  state.section = '投稿（動画）';
  const ASSETS = require('path').join(__dirname, 'assets');
  const postVideo = async (pg, title) => {
    await nav(pg, 'create');
    await pg.setInputFiles('#post-file-input', require('path').join(ASSETS, 'sample.webm'));
    await pg.waitForTimeout(500);
    await pg.fill('#post-title', title);
    await pg.click('#post-grade-chips .chip[data-id="high1"]');
    await pg.click('#post-subject-chips .chip[data-id="math"]');
    await pg.click('#post-next'); await pg.waitForTimeout(300);
    // 進み具合の画面に出た文言を記録しておく（小さい動画だと一瞬で終わるため）
    await pg.evaluate(() => {
      window.__uploadTitles = [];
      new MutationObserver(() => window.__uploadTitles.push(document.getElementById('upload-title').textContent))
        .observe(document.getElementById('upload-overlay'), { subtree: true, childList: true, characterData: true, attributes: true });
    });
    await pg.click('#preview-post'); await pg.click('#confirm-ok');
  };
  const uploadTitles = pg => pg.evaluate(() => window.__uploadTitles.join(' / '));
  await postVideo(page, '二次関数の頂点を一瞬で');
  check('送っている間は進み具合を出す（アップロード→仕上げ）', await waitFor(async () => /アップロードしています.*仕上げています/.test(await uploadTitles(page))), await uploadTitles(page));
  check('投稿がサーバーに保存される（ファイル1つ＋内容）', await waitFor(() => fake.posts.length === 1, 8000), JSON.stringify(fake.posts));
  const vpost = fake.posts[0];
  check('投稿の内容（タイトル・教科・学年・名前・自分のアカウント）', vpost && vpost.title === '二次関数の頂点を一瞬で' && vpost.subject === 'math' && vpost.grade === 'high1' && vpost.creator === 'みなと' && vpost.user_id === uid && vpost.media_type === 'video');
  check('ファイルは自分のフォルダに置く', vpost && vpost.media_paths.length === 1 && vpost.media_paths[0].startsWith(`${uid}/${vpost.id}/0.`) && fake.files.has(vpost.media_paths[0]) && fake.files.get(vpost.media_paths[0]).type.startsWith('video/'));
  const sampleBytes = require('fs').readFileSync(require('path').join(ASSETS, 'sample.webm'));
  check('小さい動画は、元のファイルをそのまま送る（中身が同じ）', !!vpost && fake.files.get(vpost.media_paths[0]).body.equals(sampleBytes), vpost && String(fake.files.get(vpost.media_paths[0]).body.length));
  const coverOf = post => `${post.user_id}/${post.id}/cover.jpg`;
  check('動画の表紙（JPEG）も一緒に保存する', await waitFor(() => fake.files.has(coverOf(vpost))) && fake.files.get(coverOf(vpost)).type === 'image/jpeg' && fake.files.get(coverOf(vpost)).body.length > 0);
  check('投稿したらホームの先頭に出る', await waitFor(async () => (await active(page)) === 'home-screen' && await page.$eval('#feed .short-slide:first-child', el => el.dataset.id) === (vpost && vpost.id)));
  check('「みんなのフィードに流れます」と伝える', (await toast(page)).includes('みんなのフィード'));
  check('進み具合の画面は消える', !(await page.isVisible('#upload-overlay')));

  // 見本の動画は小さいので、普段の設定ではそのまま送られる。ここでは必ず「軽くする」設定で開く
  state.section = '動画を軽くする';
  const small = await openApp({ zonenow_profile: { name: 'みなと2', grade: 'high1', createdAt: 1 } }, { keepAsIsBytesPerSec: 0 });
  await waitFor(() => fake.users.size === 2);
  const uid2 = [...fake.users.keys()].find(id => id !== uid);
  await postVideo(small.page, '軽くした動画');
  check('軽くしている間は「動画を軽くしています」', await waitFor(async () => /動画を軽くしています.*アップロードしています/.test(await uploadTitles(small.page)), 15000));
  check('軽くした動画が送られる', await waitFor(() => fake.posts.some(r => r.title === '軽くした動画'), 15000));
  const spost = fake.posts.find(r => r.title === '軽くした動画');
  const sfile = spost && fake.files.get(spost.media_paths[0]);
  check('軽くした動画はブラウザで再生できる形式', !!sfile && /^video\/(webm|mp4)$/.test(sfile.type) && sfile.body.length > 0, sfile && sfile.type);
  check('軽くした動画は、自分のフォルダ', !!spost && spost.user_id === uid2 && spost.media_paths[0].startsWith(uid2 + '/'));
  // 軽くした結果に映像がなかったら（この端末で映像を読めない形式のとき）、音だけの動画を送らず、元のファイルのまま送る
  // （ここでは「音だけの動画」を、映像を読めない動画の代わりに使う）
  const audioOnly = require('fs').readFileSync(require('path').join(ASSETS, 'audio-only.webm'));
  await nav(small.page, 'create');
  await small.page.setInputFiles('#post-file-input', { name: 'hevc.webm', mimeType: 'video/webm', buffer: audioOnly });
  await small.page.waitForTimeout(500);
  await small.page.fill('#post-title', '映像を読めない動画');
  await small.page.click('#post-grade-chips .chip[data-id="high1"]');
  await small.page.click('#post-next'); await small.page.waitForTimeout(300);
  await small.page.click('#preview-post'); await small.page.click('#confirm-ok');
  check('軽くして映像がなくなるときは、元のファイルのまま送る', await waitFor(() => {
    const r = fake.posts.find(x => x.title === '映像を読めない動画');
    return r && fake.files.has(r.media_paths[0]) && fake.files.get(r.media_paths[0]).body.equals(audioOnly);
  }, 15000));
  // まとめて投稿でも、大きい動画（軽くする必要がある動画）を続けて送れる。軽くする部品は1つだけ作って使い回す
  //（iPhoneは、画面を触った直後に再生を始めた部品でないと、音付きで再生できないため）
  await small.page.evaluate(() => {
    window.__compressors = 0;
    window.__compressed = 0;
    const original = prepareCompressor;
    prepareCompressor = (...args) => { window.__compressors++; return original(...args); };
    const originalCompress = compressVideo;
    compressVideo = async (...args) => { const blob = await originalCompress(...args); window.__compressed++; return blob; };
  });
  await nav(small.page, 'create');
  await small.page.click('#bulk-open'); await small.page.waitForTimeout(200);
  await small.page.setInputFiles('#bulk-file-input', [{ name: '大きい1.webm', mimeType: 'video/webm', buffer: sampleBytes }, { name: '大きい2.webm', mimeType: 'video/webm', buffer: sampleBytes }]);
  await waitFor(async () => (await small.page.$$eval('#bulk-list .bulk-row.ready', rs => rs.length)) === 2);
  const smallTitles = await small.page.$$('#bulk-list [data-title]');
  await smallTitles[0].fill('軽くしてまとめて1');
  await smallTitles[1].fill('軽くしてまとめて2');
  await small.page.click('#bulk-all-grades [data-grade="high1"]');
  await small.page.click('#bulk-submit'); await small.page.click('#confirm-ok');
  const bigPosted = () => ['軽くしてまとめて1', '軽くしてまとめて2'].map(t => fake.posts.find(r => r.title === t));
  // （テスト用の動画はとても小さいので、軽くすると逆に大きくなり、元のファイルが送られる。ここでは「軽くする処理が2本とも最後まで動いたか」を見る）
  check('まとめて投稿でも、大きい動画を続けて軽くして送れる', await waitFor(async () => bigPosted().every(r => r && fake.files.has(r.media_paths[0])) && (await small.page.evaluate(() => window.__compressed)) === 2, 30000),
    JSON.stringify(await small.page.$$eval('#bulk-list .bulk-row', rs => rs.map(r => r.className + ' ' + r.textContent.trim().slice(-40)))));
  check('軽くする部品は1つだけ作って、使い回す', (await small.page.evaluate(() => window.__compressors)) === 1, String(await small.page.evaluate(() => window.__compressors)));
  check('エラーなし', !small.errors.length, small.errors.join(' / '));
  await small.context.close();

  // 軽くする途中で止まっても、いつまでも「軽くしています」のままにしない
  state.section = '動画を軽くする（止まったとき）';
  const stall = await openApp({ zonenow_profile: { name: 'そうた', grade: 'high1', createdAt: 1 } }, { keepAsIsBytesPerSec: 0, compressStallMs: 1500 });
  await stall.page.evaluate(() => {
    window.__pausedOnce = false;
    window.__touchResumed = 0;
    const original = prepareCompressor;
    prepareCompressor = (...args) => {
      const prep = original(...args);
      // 1本目「一時停止される」：途中で1回止められる（iPhoneで音を横取りされたとき） → 見張りが再生し直して最後まで軽くする
      // 2本目「まったく進まない」：再生しても動かない → 止まったとみなし、元のファイルのまま送る
      const mode = document.getElementById('post-title').value;
      if(mode === '一時停止される'){
        prep.video.addEventListener('timeupdate', () => { if(!window.__pausedOnce && prep.video.currentTime > 0.3){ window.__pausedOnce = true; prep.video.pause(); } });
      }
      if(mode === 'まったく進まない'){
        prep.video.play = () => Promise.resolve();
        // 軽くしている間に画面を触っても、楽曲の音の部品は戻さない
        const ctx = getAudioCtx();
        const resume = ctx.resume.bind(ctx);
        ctx.resume = () => { window.__touchResumed++; return resume(); };
        setTimeout(() => { music.track = MUSIC_LIBRARY[0]; document.dispatchEvent(new Event('touchend')); music.track = null; }, 300);
      }
      return prep;
    };
  });
  await postVideo(stall.page, '一時停止される');
  check('途中で一時停止されても、再生し直して最後まで軽くして送る', await waitFor(() => fake.posts.some(r => r.title === '一時停止される'), 20000));
  check('（このテストで本当に途中で止めた）', await stall.page.evaluate(() => window.__pausedOnce));
  await postVideo(stall.page, 'まったく進まない');
  check('軽くする途中でまったく進まなくなったら、元のファイルのまま送る', await waitFor(() => {
    const r = fake.posts.find(x => x.title === 'まったく進まない');
    return r && fake.files.has(r.media_paths[0]) && fake.files.get(r.media_paths[0]).body.equals(sampleBytes);
  }, 20000));
  check('軽くしている間に画面を触っても、楽曲の音の部品は戻さない', (await stall.page.evaluate(() => window.__touchResumed)) === 0);
  check('終わったら「軽くしている最中」の印は消える', (await stall.page.evaluate(() => compressingCount)) === 0);
  check('エラーなし', !stall.errors.length, stall.errors.join(' / '));
  await stall.context.close();

  state.section = '投稿（写真）';
  await nav(page, 'create');
  await page.setInputFiles('#post-file-input', [require('path').join(ASSETS, 'p1.png'), require('path').join(ASSETS, 'p2.png')]);
  await page.waitForTimeout(300);
  await page.fill('#post-title', '英単語まとめ');
  await page.click('#post-grade-chips .chip[data-id="everyone"]');
  await page.click('#post-next'); await page.waitForTimeout(300);
  await page.click('#preview-post'); await page.click('#confirm-ok');
  check('写真2枚の投稿も保存される', await waitFor(() => fake.posts.some(r => r.title === '英単語まとめ'), 6000));
  const ppost = fake.posts.find(r => r.title === '英単語まとめ');
  check('写真は縮小してJPEGで送る', !!ppost && ppost.media_type === 'image' && ppost.media_paths.length === 2 && ppost.media_paths.every(x => x.endsWith('.jpg') && fake.files.get(x).type === 'image/jpeg'));
  check('学年は、前の版のアプリ向けの1つ（grade）と、全部（grades）の両方を送る', !!ppost && ppost.grade === 'everyone' && JSON.stringify(ppost.grades) === '["everyone"]', ppost && JSON.stringify([ppost.grade, ppost.grades]));

  // サーバーにまだ grades の列がない（データベースの更新前）ときも、学年1つで投稿できる
  fake.noGradesColumn = true;
  await nav(page, 'create');
  await page.setInputFiles('#post-file-input', require('path').join(ASSETS, 'p2.png'));
  await page.waitForTimeout(300);
  await page.fill('#post-title', '学年いろいろ');
  await page.click('#post-grade-chips .chip[data-id="junior3"]');
  await page.click('#post-grade-chips .chip[data-id="high1"]');
  await page.click('#post-next'); await page.waitForTimeout(300);
  await page.click('#preview-post'); await page.click('#confirm-ok');
  check('データベースの更新前でも、学年1つで投稿できる', await waitFor(() => fake.posts.some(r => r.title === '学年いろいろ' && r.grade === 'junior3' && !('grades' in r)), 6000));
  fake.noGradesColumn = false;

  state.section = '送れなかったとき';
  fake.failUpload = true;
  const postsBefore = fake.posts.length;
  await nav(page, 'create');
  await page.setInputFiles('#post-file-input', require('path').join(ASSETS, 'p3.png'));
  await page.waitForTimeout(300);
  await page.fill('#post-title', '送れない投稿');
  await page.click('#post-grade-chips .chip[data-id="everyone"]');
  await page.click('#post-next'); await page.waitForTimeout(300);
  await page.click('#preview-post'); await page.click('#confirm-ok');
  check('送れなかったら伝えて、プレビューに残る', await waitFor(async () => /できませんでした/.test(await toast(page)) && (await active(page)) === 'preview-screen'));
  check('中途半端な投稿は残らない', fake.posts.length === postsBefore);
  check('進み具合の画面は消える', !(await page.isVisible('#upload-overlay')));
  fake.failUpload = false;
  await page.click('#preview-post'); await page.click('#confirm-ok');
  check('電波が戻れば、もう一度押して投稿できる', await waitFor(() => fake.posts.some(r => r.title === '送れない投稿'), 6000));

  state.section = 'まとめて投稿';
  const vid = name => ({ name, mimeType: 'video/webm', buffer: sampleBytes });
  await nav(page, 'create');
  check('投稿画面に「まとめて投稿」の入口がある', await page.isVisible('#bulk-open'));
  await page.click('#bulk-open'); await page.waitForTimeout(200);
  check('まとめて投稿の画面が開く', (await active(page)) === 'bulk-screen');
  await page.setInputFiles('#bulk-file-input', [vid('一括1.webm'), vid('一括2.webm'), { name: 'broken.mp4', mimeType: 'video/mp4', buffer: require('fs').readFileSync(require('path').join(ASSETS, 'broken.mp4')) }]);
  check('選んだ動画が一覧に並び、読めない動画は投稿できないと出る', await waitFor(async () => {
    const rows = await page.$$eval('#bulk-list .bulk-row', rs => rs.map(r => r.className));
    return rows.length === 3 && rows.filter(c => c.includes('ready')).length === 2 && rows.filter(c => c.includes('invalid')).length === 1;
  }), JSON.stringify(await page.$$eval('#bulk-list .bulk-row', rs => rs.map(r => r.className + ' ' + r.textContent.trim().slice(0, 40)))));
  await page.click('#bulk-submit');
  check('タイトルが空なら、何本空いているか伝える', (await toast(page)).includes('タイトルが入っていない動画があります（2本）'), await toast(page));
  const titles = await page.$$('#bulk-list [data-title]');
  await titles[0].fill('まとめて投稿その1');
  await titles[1].fill('まとめて投稿その2');
  await page.click('#bulk-submit');
  check('学年が選ばれていない動画があると伝える', (await toast(page)).includes('学年が選ばれていない動画があります（2本）'), await toast(page));
  // 全部まとめて変える → 2本目だけ個別に変える
  await page.click('#bulk-all-grades [data-grade="high1"]');
  await page.selectOption('#bulk-all-fields [data-all="subject"]', 'math');
  const rowSel = (n, field) => `#bulk-list .bulk-row:nth-child(${n}) [data-field="${field}"]`;
  const rowGrades = n => page.$$eval(`#bulk-list .bulk-row:nth-child(${n}) .bulk-grades .chip.active`, cs => cs.map(c => c.dataset.grade).join(','));
  check('「全部まとめて変える」で、全部の動画に入る', (await rowGrades(1)) === 'high1' && (await rowGrades(2)) === 'high1' && (await page.$eval(rowSel(2, 'subject'), el => el.value)) === 'math');
  await page.selectOption(rowSel(2, 'kind'), 'problem');
  await page.click('#bulk-list .bulk-row:nth-child(2) .bulk-grades [data-grade="junior3"]');
  check('学年は1本ずつ、いくつでも選べる', (await rowGrades(2)) === 'junior3,high1', await rowGrades(2));
  await page.selectOption(rowSel(1, 'kind'), 'other');
  check('「その他」を選ぶと、その動画に入力欄が出る', await page.isVisible('#bulk-list .bulk-row:nth-child(1) [data-other="kind"]'));
  check('個別に変えても、ほかの動画は変わらない', (await rowGrades(1)) === 'high1');
  await page.fill('#bulk-tags', '#GPTチャンネル 数学');
  await page.click('#bulk-submit');
  check('「その他」が空なら伝える', (await toast(page)).includes('「その他」の内容が入っていない動画があります（1本）'), await toast(page));
  await page.fill('#bulk-list .bulk-row:nth-child(1) [data-other="kind"]', '体験談');
  check('タイトルは入れたまま残っている', (await page.$eval('#bulk-list .bulk-row:nth-child(1) [data-title]', el => el.value)) === 'まとめて投稿その1');
  await page.click('#bulk-submit');
  check('何本投稿するか確かめる', (await page.textContent('#confirm-message')) === '2本の動画を投稿しますか？');
  await page.click('#confirm-ok');
  const posted = t => fake.posts.find(x => x.title === t);
  check('2本とも投稿される（種類・学年・教科は1本ずつ、タグは共通）', await waitFor(() => {
    const a = posted('まとめて投稿その1'), b = posted('まとめて投稿その2');
    return a && b && a.user_id === uid && b.user_id === uid
      && a.kind === 'other' && a.kind_other === '体験談' && a.grade === 'high1' && a.subject === 'math'
      && JSON.stringify(a.grades) === '["high1"]'
      && b.kind === 'problem' && b.grade === 'junior3' && JSON.stringify(b.grades) === '["junior3","high1"]' && b.subject === 'math'
      && [a, b].every(r => JSON.stringify(r.hashtags) === '["GPTチャンネル","数学"]' && fake.files.has(r.media_paths[0]));
  }, 15000), JSON.stringify(fake.posts.filter(x => x.title.startsWith('まとめて')).map(x => [x.title, x.kind, x.kind_other, x.grade, x.grades, x.subject, x.hashtags])));
  check('終わったら何本投稿したか伝える', await waitFor(async () => (await toast(page)).includes('2本を投稿しました')), await toast(page));
  check('投稿した動画は「投稿しました」になる', (await page.$$eval('#bulk-list .bulk-row.done', rs => rs.length)) === 2);
  check('まとめて投稿でも表紙を作る', await waitFor(() => fake.posts.filter(x => x.title.startsWith('まとめて投稿その')).every(x => fake.files.has(coverOf(x)))));
  check('投稿した動画はアプリのフィードの候補に入る', await page.evaluate(() => VIDEOS.filter(v => v.cloud && v.title.startsWith('まとめて投稿その') && v.short.includes('/storage/v1/object/public/posts/')).length === 2));
  // 送れなかった動画だけ、もう一度押すと送り直す
  fake.failUpload = true;
  await page.setInputFiles('#bulk-file-input', [vid('一括3.webm')]);
  await waitFor(async () => (await page.$$eval('#bulk-list .bulk-row.ready', rs => rs.length)) === 1);
  check('新しく選ぶと、投稿し終わった分は一覧から外れる', (await page.$$eval('#bulk-list .bulk-row', rs => rs.length)) === 2); // 一括3と、読めない動画
  check('あとから選んだ動画にも、まとめて選んだ学年が入っている', (await page.$$eval('#bulk-list .bulk-row.ready .bulk-grades .chip.active', cs => cs.map(c => c.dataset.grade).join(','))) === 'high1');
  await page.fill('#bulk-list [data-title]', 'まとめて投稿その3');
  await page.click('#bulk-submit'); await page.click('#confirm-ok');
  check('送れなかった動画は「失敗」と理由を出す', await waitFor(async () => (await page.$$eval('#bulk-list .bulk-row.failed', rs => rs.length)) === 1), await page.textContent('#bulk-list'));
  check('送れなかった本数を伝える', (await toast(page)).includes('送れなかった動画が1本'), await toast(page));
  fake.failUpload = false;
  await page.click('#bulk-submit'); await page.click('#confirm-ok');
  check('もう一度押すと、送れなかった動画だけ送り直す', await waitFor(() => fake.posts.filter(x => x.title === 'まとめて投稿その3').length === 1, 10000)
    && fake.posts.filter(x => x.title === 'まとめて投稿その1').length === 1);
  await page.click('#bulk-back'); await page.waitForTimeout(150);
  check('戻ると投稿画面', (await active(page)) === 'create-screen');

  state.section = 'ほかの人のフィード';
  const usersBeforeOther = new Set(fake.users.keys());
  const otherUid = () => [...fake.users.keys()].find(id => !usersBeforeOther.has(id));
  fake.postReads = 0;
  const other = await openApp({}, { cloudPageSize: 2 }, `?v=${vpost.id}`); // 2件ずつ読む設定で、全部読めるか確かめる
  await other.page.fill('#onboarding-name', 'ゆい');
  await other.page.click('#onboarding-grade-chips .chip[data-id="high1"]');
  await other.page.check('#onboarding-terms'); await other.page.click('#onboarding-submit');
  const op = other.page;
  check('ほかの人にもみんなの投稿が届く', await waitFor(() => op.evaluate(() => VIDEOS.filter(v => v.cloud).length === 13)));
  const otherSees = async () => op.evaluate(u => {
    const box = [...document.querySelectorAll('#feed .short-slide')].map(s => VIDEOS.find(v => v.id === s.dataset.id) && VIDEOS.find(v => v.id === s.dataset.id).userId === u ? s.querySelector('.avatar-box') : null).find(Boolean);
    if (!box) return null;
    const img = box.querySelector('.avatar img');
    return { src: img ? img.getAttribute('src') : '', fav: (box.querySelector('.avatar-fav') || {}).textContent || '' };
  }, uid);
  check('ほかの人のフィードでも、投稿した人のアイコン画像と右下のキャラが見える', await waitFor(async () => { const r = await otherSees(); return !!r && r.src.endsWith(fake.profiles.get(uid).avatar_path) && r.fav === '🐱'; }), JSON.stringify(await otherSees()));
  check('ほかの人のアイコンは、まとめて読む（動画1本ごとに読まない）', (fake.publicProfileCalls || 0) <= 3, String(fake.publicProfileCalls)); // ふつうの投稿6（映像を読めない動画・学年いろいろを含む）＋まとめて投稿5＋軽くする途中で止まったときの2
  check('投稿は何回かに分けて、全部読む（上限で古い投稿が消えない）', await op.evaluate(n => VIDEOS.filter(v => v.cloud).length === n, fake.posts.length) && fake.postReads >= 4, `読んだ回数 ${fake.postReads}`);
  // 一覧の表紙は、開いている画面で映ったものだけ読み込む（開いていない検索画面の分は読まない）
  const thumbState = () => op.evaluate(() => {
    const thumbs = [...document.querySelectorAll('#result-grid .result-thumb')];
    return { total: thumbs.length, waiting: thumbs.filter(t => t.dataset.bg).length, loadedCover: thumbs.some(t => !t.dataset.bg && t.style.background.includes('cover.jpg')) };
  });
  // 検索は何か入れたときだけ一覧を出すので、投稿した人の名前で探した状態にしておく
  await op.evaluate(() => { searchInput.value = VIDEOS.find(v => v.cloud).creator; renderResults(); });
  const hiddenThumbs = await thumbState();
  check('検索画面を開くまでは、一覧の表紙を読み込まない', hiddenThumbs.total >= 7 && hiddenThumbs.waiting === hiddenThumbs.total, JSON.stringify(hiddenThumbs));
  await op.click('#search-open-btn');
  check('検索画面を開くと、映っている表紙を読み込む', await waitFor(async () => (await thumbState()).loadedCover), JSON.stringify(await thumbState()));
  await op.click('#search-back'); await op.waitForTimeout(150);
  check('共有リンクの投稿が先頭に出る', await waitFor(() => op.$eval('#feed .short-slide:first-child', el => el.dataset.id).then(id => id === vpost.id)));
  // 動画が届くまで真っ黒にならないよう、表紙をぼかして後ろに敷く（poster と同じ画像なので通信は増えない）
  const backdrop = await op.$eval('#feed .short-slide:first-child', el => ({ poster: el.querySelector('video').getAttribute('poster'), bg: el.querySelector('.slide-backdrop').style.background }));
  check('動画の後ろに、表紙をぼかした背景を敷く', !!backdrop.poster && backdrop.bg.includes(backdrop.poster.split('/').slice(-2).join('/')), JSON.stringify(backdrop));
  const src = await op.$eval('#feed .short-slide:first-child video', el => el.dataset.src);
  check('フィードでは、読み込み中に表紙を出す', (await op.$eval('#feed .short-slide:first-child video', el => el.getAttribute('poster'))) === `${fake.url}/storage/v1/object/public/posts/${coverOf(vpost)}`);
  check('動画はサーバーの公開URLから読む', src.startsWith(fake.url + '/storage/v1/object/public/posts/'));
  check('サーバーの動画を再生できる', await op.evaluate(async u => (await fetch(u)).ok, src));
  check('ほかの人の投稿にはフォローボタン', await op.isVisible('#feed .short-slide:first-child [data-role="follow"]'));
  // 先読み：次に出るみんなの投稿の動画は、先頭だけ読んで配信の一時保存に入れておく
  const spostUrl = await op.evaluate(id => VIDEOS.find(v => v.id === id).short, spost.id);
  fake.warmed = [];
  await op.evaluate(url => { WARMED_VIDEOS.clear(); warmVideo(url); warmVideo(url); }, spostUrl); // フィードがもう先読みしていることがあるので、記録を空にしてから
  check('次の動画を先読みする（先頭64KBだけ・同じ動画は1回だけ）', await waitFor(() => fake.warmed.length === 1 && fake.warmed[0] === spost.media_paths[0]), JSON.stringify(fake.warmed));
  fake.warmed = [];
  const ahead = await op.evaluate(() => {
    WARMED_VIDEOS.clear();
    const slides = [...feedEl.children];
    syncFeedMedia(slides[0]);
    const count = n => new Set(slides.slice(1, 1 + n).map(sl => sl.querySelector('video')).filter(v => v && v.dataset.src.startsWith(SUPABASE_URL)).map(v => v.dataset.src)).size;
    return { now: WARMED_VIDEOS.size, near: count(FEED_WARM_NOW), all: count(FEED_WARM_AHEAD) };
  });
  check('先読みは、まず次の2本まで', ahead.now === ahead.near, JSON.stringify(ahead));
  check('今の動画が十分読めてから、4本先まで先読みする', await waitFor(() => fake.warmed.length === ahead.all), `${fake.warmed.length}本 ${JSON.stringify(ahead)}`);
  // 次の1本は、今の動画が十分読めたら丸ごと手元に用意して、スワイプした瞬間に始める
  const whole = await op.evaluate(async id => {
    const wait = async f => { for (let i = 0; i < 60; i++) { if (f()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
    openPostList([id, ...VIDEOS.filter(v => v.cloud && v.mediaType === 'video' && v.id !== id).slice(0, 3).map(v => v.id)], id, 'テスト', 'home');
    await wait(() => currentSlide === feedEl.children[0]);
    const srcOf = k => feedEl.children[k].querySelector('video').getAttribute('src') || '';
    const ready = await wait(() => srcOf(1).startsWith('blob:'));
    const only = !srcOf(2).startsWith('blob:') && feedWhole.size === 1;
    feedEl.scrollTo({ top: feedEl.children[1].offsetTop });
    await wait(() => currentSlide === feedEl.children[1]);
    const playsLocal = srcOf(1).startsWith('blob:');
    // 用意が途中でスワイプしたとき：少ししか届いていなければやめ、半分近く届いていれば続ける
    const late = got => { const u = feedEl.children[1].querySelector('video').dataset.src; dropFeedWhole(u); let aborted = false; feedWhole.set(u, { ctrl: { abort() { aborted = true; } }, objectUrl: null, got, total: 100 }); syncFeedMedia(feedEl.children[1]); feedWhole.delete(u); return aborted; };
    const drops = late(10), keeps = !late(60);
    // 手元の分がだめになっても、サーバーから読み直す
    const v = feedEl.children[1].querySelector('video'); v.src = 'blob:' + location.origin + '/none';
    const fallback = await wait(() => v.getAttribute('src') === v.dataset.src);
    feedEl.scrollTo({ top: feedEl.children[3].offsetTop });
    await wait(() => currentSlide === feedEl.children[3]);
    const released = !srcOf(1) && [...feedWhole.keys()].every(u => u !== v.dataset.src);
    renderFeed(VIDEOS.find(x => x.id === id));
    return { ready, only, playsLocal, fallback, released, drops, keeps };
  }, vpost.id);
  check('次の1本だけ、丸ごと手元に用意する', whole.ready && whole.only, JSON.stringify(whole));
  check('スワイプすると、手元に用意した分で再生する', whole.playsLocal, JSON.stringify(whole));
  check('手元の分がだめなら、サーバーから読む', whole.fallback, JSON.stringify(whole));
  check('用意が途中のとき、半分近く届いていれば捨てない', whole.drops && whole.keeps, JSON.stringify(whole));
  check('通り過ぎたら、用意した分を手放す', whole.released, JSON.stringify(whole));
  // 配るサーバー（R2）に切り替えたとき。今はオフ（空）なので、設定で入れて確かめる
  check('配るサーバーは、まだオフ（Supabaseから直接読む）', await op.evaluate(() => MEDIA_URL === '') && JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'media.json'), 'utf8')).url === '');
  // スイッチ（media.json）：審査なしで切り替えられる。自分たちのサーバー以外は使わない
  {
    const good = 'https://zonenow-media.example.workers.dev';
    const sw = await openApp({}, { mediaConfigUrl: `${fake.url}/switch.json` });
    const setTo = async url => { fake.mediaSwitch = url; await sw.page.evaluate(() => refreshMediaUrl()); return sw.page.evaluate(() => savedMediaUrl()); };
    const on = await setTo(good + '/'), evil = await setTo('https://evil.example/x'), on2 = await setTo(good), broken = await setTo(null);
    await sw.page.reload(); await sw.page.waitForTimeout(400);
    const used = await sw.page.evaluate(() => [MEDIA_URL, postFileUrl('a/b.mp4')]);
    const off = await setTo('');
    check('media.json で、切り替えも取り消しもできる（次に開いたときから）', on === good && used[0] === good && used[1] === good + '/a/b.mp4' && off === '', JSON.stringify({ on, used, off }));
    check('知らないURLは使わない。読めないときは前のまま', evil === '' && on2 === good && broken === good, JSON.stringify({ evil, on2, broken }));
    await sw.context.close();
  }
  {
    fake.mediaHits = [];
    const m = await openApp({}, { mediaUrl: `${fake.url}/media/` }, `?v=${vpost.id}`);
    await m.page.fill('#onboarding-name', 'はいしん'); await m.page.click('#onboarding-grade-chips .chip[data-id="high1"]');
    await m.page.check('#onboarding-terms'); await m.page.click('#onboarding-submit');
    const firstSrc = () => m.page.evaluate(id => { const v = document.querySelector(`#feed .short-slide[data-id="${id}"] video`); return v && { data: v.dataset.src, src: v.getAttribute('src') || '' }; }, vpost.id);
    const viaMedia = await waitFor(async () => { const r = await firstSrc(); return !!r && r.data === `${fake.url}/media/${vpost.media_paths[0]}`; });
    check('オンにすると、動画も表紙も配るサーバーから読む', viaMedia && await waitFor(() => fake.mediaHits.length > 0) && await m.page.evaluate(id => coverUrlOf(VIDEOS.find(v => v.id === id)).startsWith(MEDIA_URL + '/'), vpost.id), JSON.stringify({ r: await firstSrc(), hits: fake.mediaHits.slice(0, 3) }));
    fake.mediaDown = true;
    const back = await m.page.evaluate(async id => {
      const wait = async f => { for (let i = 0; i < 60; i++) { if (f()) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
      const v = document.querySelector(`#feed .short-slide[data-id="${id}"] video`);
      v.src = v.dataset.src + '?x'; v.load();
      const video = await wait(() => v.getAttribute('src').startsWith(SUPABASE_URL + '/storage/'));
      const img = new Image(); document.body.appendChild(img); img.src = MEDIA_URL + '/none.jpg';
      const image = await wait(() => img.getAttribute('src') === SUPABASE_URL + '/storage/v1/object/public/posts/none.jpg'); img.remove();
      mediaFailures = 3;
      return { video, image, after: postFileUrl('a/b.mp4').startsWith(SUPABASE_URL + '/storage/') };
    }, vpost.id);
    check('配るサーバーが止まっても、動画も写真もSupabaseから読み直す', back.video && back.image && back.after, JSON.stringify(back));
    fake.mediaDown = false;
    check('エラーなし（配るサーバー）', !m.errors.length, m.errors.join(' / '));
    await m.context.close();
  }
  check('本物の投稿は見本の動画より出やすい', await op.evaluate(() => feedWeight(VIDEOS.find(v => v.cloud), 'high1') > feedWeight(VIDEOS.find(v => !v.cloud && v.grade === 'high1'), 'high1')));

  state.section = 'いいね・保存・コメント';
  const first = '#feed .short-slide:first-child';
  const countOf = (pg, sel, role) => pg.$eval(`${sel} [data-role="${role}"] .action-count`, el => el.textContent);
  // いいねを押してすぐ保存を押しても、両方とも届く（前は、いいねを送っている間の保存が無視されていた）
  await op.click(`${first} [data-role="like"]`);
  await op.click(`${first} [data-role="bookmark"]`);
  check('いいねがサーバーに届く', await waitFor(() => fake.likes.some(r => r.post_id === vpost.id && r.user_id === otherUid())));
  check('いいねの数が1になり、押した状態になる', (await countOf(op, first, 'like')) === '1' && await op.$eval(`${first} [data-role="like"]`, el => el.classList.contains('active')));
  check('すぐ続けて押した保存もサーバーに届き、数が出る', await waitFor(() => fake.saves.some(r => r.post_id === vpost.id)) && (await countOf(op, first, 'bookmark')) === '1');
  check('保存した投稿は、プロフィールの「保存」にも並ぶ', await waitFor(() => op.evaluate(id => JSON.parse(localStorage.getItem('zonenow_saves') || '[]').includes(id), vpost.id)));
  await op.click(`${first} [data-role="comment"]`);
  check('コメント欄を開ける（まだ0件）', await waitFor(async () => (await op.textContent('#comment-sheet-title')) === 'コメント 0件'));
  await op.fill('#comment-input', 'わかりやすい！');
  await op.click('#comment-send');
  check('コメントがサーバーに届く（書いた人の名前つき）', await waitFor(() => fake.comments.some(r => r.post_id === vpost.id && r.body === 'わかりやすい！' && r.author === 'ゆい')));
  check('コメントの数が出て、自分のコメントは削除できる', await waitFor(async () => (await op.textContent('#comment-sheet-title')) === 'コメント 1件') && (await op.$$('#comment-list [data-delete-comment]')).length === 1);
  // 名前を変えても、自分のコメントは消せる（前は名前で見分けていたので消せなかった）
  await op.click('#comment-sheet-close');
  await op.evaluate(() => { const p = JSON.parse(localStorage.getItem('zonenow_profile')); p.name = 'ゆい改'; localStorage.setItem('zonenow_profile', JSON.stringify(p)); });
  await op.click(`${first} [data-role="comment"]`);
  check('名前を変えたあとでも、自分のコメントは削除できる', await waitFor(async () => (await op.$$('#comment-list [data-delete-comment]')).length === 1));
  await op.click('#comment-sheet-close');
  check('コメントの数もフィードに出る', (await countOf(op, first, 'comment')) === '1');

  // 投稿した本人（みなと）の画面：ほかの人のいいね・コメントの数が見える。自分の投稿についたコメントは消せる
  await page.evaluate(() => loadCloudPosts());
  await page.evaluate(id => jumpToShort(id), vpost.id);
  check('投稿した人にも、ほかの人のいいね・保存・コメントの数が見える', await waitFor(async () => (await countOf(page, first, 'like')) === '1' && (await countOf(page, first, 'bookmark')) === '1' && (await countOf(page, first, 'comment')) === '1'));
  check('自分は押していないので、いいねは押した状態にならない', !(await page.$eval(`${first} [data-role="like"]`, el => el.classList.contains('active'))));
  await page.click(`${first} [data-role="comment"]`);
  check('ほかの人のコメントが読める', await waitFor(async () => (await page.textContent('#comment-list')).includes('わかりやすい！')));
  check('自分の投稿についたコメントは消せる', (await page.$$('#comment-list [data-delete-comment]')).length === 1);
  await page.click('#comment-list [data-delete-comment]'); await page.click('#confirm-ok');
  check('消すとサーバーからも消える', await waitFor(() => !fake.comments.some(r => r.post_id === vpost.id)));
  await page.click('#comment-sheet-close');
  await op.click(`${first} [data-role="like"]`);
  check('いいねを取り消すと、サーバーからも消える', await waitFor(() => !fake.likes.some(r => r.post_id === vpost.id)) && (await countOf(op, first, 'like')) === '0');

  state.section = '通報';
  await op.click('#feed .short-slide:first-child [data-role="share"]');
  check('ほかの人の投稿には「通報する」', await op.isVisible('#share-report'));
  await op.click('#share-report');
  check('理由を選ぶ画面が出る', await op.isVisible('#report-sheet .sheet-card'));
  await op.click('#report-reasons [data-reason="spam"]');
  check('通報がサーバーに届く（どの投稿か・理由・誰から）', await waitFor(() => fake.reports.length === 1 && fake.reports[0].post_id === vpost.id && fake.reports[0].reason === 'spam' && fake.reports[0].user_id === otherUid()), JSON.stringify(fake.reports));
  check('通報した投稿はもう出ない', (await toast(op)).includes('通報しました') && !(await op.$$eval('#feed .short-slide', (els, id) => els.some(el => el.dataset.id === id), vpost.id)));
  await op.click('#feed .short-slide:first-child [data-role="share"]');
  const firstCloud = await op.$eval('#feed .short-slide:first-child', el => VIDEOS.find(v => v.id === el.dataset.id).cloud);
  check('見本の動画には「通報する」を出さない', firstCloud || !(await op.isVisible('#share-report')));
  await op.click('#share-sheet-close');

  state.section = 'ユーザー検索';
  await op.click('#search-open-btn'); await op.waitForTimeout(200);
  await op.fill('#search-input', 'みな');
  check('名前の一部で、登録した人が見つかる', await waitFor(async () => (await op.$$eval('#user-results-list .user-row-name', els => els.map(e => e.textContent))).join(',') === 'みなと,みなと2'), await op.textContent('#user-results-list'));
  await op.screenshot({ path: OUT + 'cloud-user-search.png' });
  await op.click('#user-results-list .user-row:first-child [data-follow-key]');
  check('検索結果からフォローできる（アカウントで覚える）', (await op.textContent('#user-results-list .user-row:first-child [data-follow-key]')) === 'フォロー中'
    && await op.evaluate(id => JSON.parse(localStorage.getItem('zonenow_following')).some(e => e.id === id && e.name === 'みなと'), uid));
  await op.click('#user-results-list .user-row:first-child');
  const visiblePosts = fake.posts.filter(r => r.user_id === uid && r.id !== vpost.id).length; // 通報した投稿は出さない
  check('押すと、その人の投稿一覧', await waitFor(async () => (await op.$eval('.screen.active', el => el.id)) === 'user-screen' && (await op.textContent('#user-title')) === 'みなと'
    && (await op.$$('#user-grid .result-card')).length === visiblePosts), `${visiblePosts}件のはず`);
  check('その画面でもフォロー中と分かる', (await op.textContent('#user-follow')) === 'フォロー中');
  await op.waitForTimeout(300);
  await op.screenshot({ path: OUT + 'cloud-user-profile.png' });
  const firstCard = await op.$eval('#user-grid .result-card', el => el.dataset.id);
  await op.click('#user-grid .result-card');
  check('投稿を押すと、その投稿から再生', await waitFor(async () => (await op.$eval('.screen.active', el => el.id)) === 'home-screen' && await op.$eval('#feed .short-slide:first-child', el => el.dataset.id) === firstCard));
  check('フィードでもフォロー中になっている', await op.$eval('#feed .short-slide:first-child [data-role="follow"]', el => el.classList.contains('active')));
  await op.click('#feed .short-slide:first-child .avatar');
  check('フィードのアイコンを押しても、その人の投稿一覧', await waitFor(async () => (await op.$eval('.screen.active', el => el.id)) === 'user-screen' && (await op.textContent('#user-title')) === 'みなと'));
  // 一覧の2本目を押すと、その投稿から始まり、上下のスワイプで一覧の前後の投稿に移る（ホームのランダムには戻らない）
  await waitFor(async () => (await op.$$('#user-grid .result-card')).length >= 3); // 投稿一覧はサーバーから読み直すので、並ぶまで待つ
  const gridIds = await op.$$eval('#user-grid .result-card', els => els.map(e => e.dataset.id));
  check('（確認用）投稿一覧に3本以上ある', gridIds.length >= 3, `${gridIds.length}本`);
  await op.click(`#user-grid .result-card[data-id="${gridIds[1]}"]`);
  check('一覧の2本目を押すと、その投稿から始まり、並びは一覧と同じ', await waitFor(async () => (await op.$eval('.screen.active', el => el.id)) === 'home-screen'
    && (await op.evaluate(() => currentSlide && currentSlide.dataset.id)) === gridIds[1])
    && JSON.stringify(await op.$$eval('#feed .short-slide', els => els.map(e => e.dataset.id))) === JSON.stringify(gridIds));
  check('上に「←」と「みなとの投稿」（検索ボタンと連続記録は隠す）', await op.isVisible('#feed-list-back') && (await op.textContent('#feed-list-title')) === 'みなとの投稿' && !(await op.isVisible('#search-open-btn')) && !(await op.isVisible('#feed-streak')));
  await op.evaluate(() => feedEl.scrollTo({ top: currentSlide.nextElementSibling.offsetTop }));
  check('スワイプすると、一覧の次の投稿', await waitFor(async () => (await op.evaluate(() => currentSlide && currentSlide.dataset.id)) === gridIds[2]));
  await op.evaluate(() => feedEl.scrollTo({ top: feedEl.lastElementChild.offsetTop }));
  await op.waitForTimeout(500);
  check('一覧の最後まで行っても、ランダムな動画は足さない', (await op.$$('#feed .short-slide')).length === gridIds.length);
  await op.click('#feed-list-back');
  check('「←」で元の画面（その人の投稿一覧）に戻る', await waitFor(async () => (await op.$eval('.screen.active', el => el.id)) === 'user-screen'));
  check('ホームは、いつものランダムな並びに戻る', await op.evaluate(() => feedList === null) && !(await op.isVisible('#feed-list-back')));
  await op.click('#user-follow');
  check('ユーザー画面でフォローを外せる', (await op.textContent('#user-follow')) === 'フォローする' && await op.evaluate(() => JSON.parse(localStorage.getItem('zonenow_following')).length === 0));
  await op.click('#user-follow');
  await op.click('#user-back'); await op.waitForTimeout(200);
  await op.click('.screen.active [data-nav="profile"]'); await op.waitForTimeout(200);
  await op.click('[data-people-tab="following"]'); await op.waitForTimeout(200);
  check('フォロー中の一覧に出る', (await op.textContent('#people-list')).includes('みなと'));
  check('フォローはサーバーにも届く（外してまたフォロー→1件）', await waitFor(() => fake.follows.length === 1 && fake.follows[0].follower_id === otherUid() && fake.follows[0].followee_id === uid), JSON.stringify(fake.follows));
  // フォローされた側（みなと）：プロフィールのフォロワーが1になり、一覧にゆいが出る
  await page.evaluate(() => showScreen('profile'));
  check('フォローされた人のプロフィールで、フォロワーが数えられる', await waitFor(async () => (await page.textContent('#profile-followers-count')) === '1'), await page.textContent('#profile-followers-count'));
  await page.click('[data-people-tab="followers"]'); await page.waitForTimeout(200);
  check('フォロワーの一覧に、フォローしてくれた人が出る', await waitFor(async () => (await page.textContent('#people-list')).includes('ゆい') && (await page.textContent('#people-list [data-follow-back]')) === 'フォローする'));
  await page.click('#people-list [data-follow-back]'); await page.waitForTimeout(200);
  check('フォロワーの一覧からフォローを返せる', (await page.textContent('#people-list [data-follow-back]')) === 'フォロー中'
    && await waitFor(() => fake.follows.some(f => f.follower_id === uid && f.followee_id === otherUid())));
  // お互いにフォローしたので友達：ゆいが今日25分勉強したら、みなとの友達の一覧に出る
  await op.evaluate(() => { addStudyEntry('math', '', 25 * 60, localDateKey(), 'timer'); });
  await waitFor(() => [...fake.logs.values()].some(l => l.user_id === otherUid() && l.seconds === 1500));
  await page.click('[data-tab="friends"]'); await page.waitForTimeout(300);
  check('お互いにフォローすると友達の一覧に出て、今日・7日間の勉強時間が見える', await waitFor(async () => (await page.textContent('#people-list')).includes('ゆい')
    && (await page.textContent('#people-list .friend-study')).includes('今日 25分')), await page.textContent('#people-list'));
  await page.evaluate(() => showScreen('profile'));
  check('プロフィールの友達の数が1になる', await waitFor(async () => (await page.textContent('#profile-friends-count')) === '1'));
  // ゆいが「見せない」にすると、時間は「非公開」になる
  await op.evaluate(() => showScreen('settings')); await op.waitForTimeout(150);
  check('設定に「友達に勉強時間を見せる」（はじめは見せている）', (await op.textContent('#share-study-label')).includes('見せています'));
  await op.click('#share-study-toggle');
  check('「見せない」にすると、サーバーのプロフィールにも送る', await waitFor(() => (fake.profiles.get(otherUid()) || {}).share_study === false));
  await page.evaluate(() => { peopleTab = 'friends'; showScreen('people'); });
  check('見せない設定の友達は「勉強時間は非公開」', await waitFor(async () => (await page.textContent('#people-list .friend-study')) === '勉強時間は非公開'));
  await op.click('#share-study-toggle');
  await op.evaluate(() => { peopleTab = 'following'; showScreen('people'); }); await op.waitForTimeout(150);
  await page.evaluate(() => showScreen('home'));
  await op.click('#people-list .people-row.is-user .people-name');
  check('フォロー中の一覧から、その人の投稿一覧へ', await waitFor(async () => (await op.$eval('.screen.active', el => el.id)) === 'user-screen'));
  await op.click('#user-back'); await op.waitForTimeout(200);
  check('戻ると元の画面（フォロー中の一覧）', (await op.$eval('.screen.active', el => el.id)) === 'people-screen');
  await op.evaluate(() => showScreen('search'));
  await op.fill('#search-input', 'だれもいない名前');
  check('見つからないときはそう伝える', await waitFor(async () => (await op.textContent('#user-results-list')).includes('見つかりませんでした')));
  await op.fill('#search-input', '#数学');
  await op.waitForTimeout(500);
  check('「#」で始まるとき（ハッシュタグ探し）は、ユーザーは探さない', await op.$eval('#user-results', el => el.hidden));
  check('エラーなし', !other.errors.length, other.errors.join(' / '));
  await other.context.close();

  state.section = '自分の投稿を消す';
  await nav(page, 'profile');
  check('プロフィールに自分の投稿（7件：ふつう4＋まとめて3）', (await page.textContent('#profile-posts-count')) === '7');
  await page.click(`[data-delete-post="${vpost.id}"]`); await page.click('#confirm-ok');
  check('消すとサーバーの投稿もファイルも表紙も消える', await waitFor(() => !fake.posts.some(r => r.id === vpost.id) && !fake.files.has(vpost.media_paths[0]) && !fake.files.has(coverOf(vpost))));

  check('ほかの人の投稿・ファイルは残る', !!fake.posts.find(r => r.id === spost.id) && fake.files.has(spost.media_paths[0]));

  state.section = '古い動画の表紙';
  // 表紙の仕組みができる前の投稿（表紙なし）：設定の「動画の表紙を作る」を押したときだけ作る。
  // プロフィールを開いただけでは動画をダウンロードしない（前は開くたびに試して、配信量を大量に使っていた）
  const oldId = crypto.randomUUID();
  fake.files.set(`${uid}/${oldId}/0.webm`, { type: 'video/webm', body: require('fs').readFileSync(require('path').join(ASSETS, 'sample.webm')), owner: uid });
  fake.posts.push({ id: oldId, user_id: uid, creator: 'みなと', title: '表紙のない古い動画', kind: 'lesson', kind_other: '', subject: 'math', subject_other: '', grade: 'high1', grade_other: '',
    unit: '', hashtags: [], music_id: '', media_type: 'video', media_paths: [`${uid}/${oldId}/0.webm`], duration: 2, created_at: new Date().toISOString() });
  await page.evaluate(() => {
    window.__coverCaptures = 0;
    const original = captureCover;
    captureCover = (...args) => { window.__coverCaptures++; return original(...args); }; // 表紙づくり（動画のダウンロード）が何回動いたか数える
    return loadCloudPosts();
  });
  for (let i = 0; i < 3; i++) { await nav(page, 'record'); await nav(page, 'profile'); }
  await page.evaluate(() => loadCloudPosts()); // プロフィールを開いたまま、投稿を読み直しても
  await page.waitForTimeout(1500);
  check('プロフィールを何度開いても、表紙づくり（動画のダウンロード）は動かない',
    (await page.evaluate(() => window.__coverCaptures)) === 0 && !fake.files.has(`${uid}/${oldId}/cover.jpg`));
  await page.click('#profile-gear'); await page.waitForTimeout(200);
  await page.click('#settings-make-covers');
  check('設定のボタンで、古い動画の表紙を作る', await waitFor(() => fake.files.has(`${uid}/${oldId}/cover.jpg`), 15000));
  await page.click('#settings-back'); await page.waitForTimeout(150);
  check('作った表紙がプロフィールの一覧のカードに出る', await waitFor(() => page.$eval(`#profile-grid .result-card[data-id="${oldId}"] .result-thumb`, el => el.style.background.includes('cover.jpg'))));
  check('表紙を作ったと伝える', (await toast(page)).includes('表紙'));
  await page.click('#profile-gear'); await page.waitForTimeout(200);
  await page.click('#settings-make-covers');
  check('設定の「動画の表紙を作る」：全部あれば、そう伝える', await waitFor(async () => (await toast(page)).includes('もう全部表紙があります')));
  // 動画が読めない投稿（ファイルがない）は、作れなかった理由を出す
  const brokenId = crypto.randomUUID();
  fake.posts.push({ id: brokenId, user_id: uid, creator: 'みなと', title: '読めない動画', kind: 'lesson', kind_other: '', subject: 'math', subject_other: '', grade: 'high1', grade_other: '',
    unit: '', hashtags: [], music_id: '', media_type: 'video', media_paths: [`${uid}/${brokenId}/0.webm`], duration: 2, created_at: new Date().toISOString() });
  await page.evaluate(() => loadCloudPosts());
  await page.click('#settings-make-covers');
  check('作れなかったときは、本数と理由を出す', await waitFor(async () => /表紙を0\/1本作りました。作れなかった理由：動画を読み込めなかった/.test(await toast(page)), 25000), await toast(page));
  fake.posts = fake.posts.filter(r => r.id !== brokenId);
  await page.click('#settings-back'); await page.waitForTimeout(150);

  // ========== すべて削除（退会） ==========
  state.section = '退会';
  await nav(page, 'profile'); await page.click('#profile-gear'); await page.waitForTimeout(200);
  await page.click('#settings-delete-all');
  check('確認にアカウントの削除も書いてある', (await page.textContent('#confirm-message')).includes('アカウント'));
  await Promise.all([page.waitForNavigation(), page.click('#confirm-ok')]);
  await page.waitForTimeout(400);
  check('サーバーのアカウントとデータも消える', fake.rpcCalls === 1 && !fake.users.has(uid) && !fake.profiles.has(uid) && logsOf().every(r => r.user_id !== uid));
  check('投稿とそのファイルも消える', !fake.posts.some(r => r.user_id === uid) && ![...fake.files.keys()].some(k => k.startsWith(uid + '/')));
  check('最初の登録画面に戻る', (await active(page)) === 'onboarding-screen' && await page.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('zonenow_') && k !== 'zonenow_terms_agreed')));
  check('エラーなし', !errors.length, errors.join(' / '));
  await context.close();

  // ========== 前から使っていた人 ==========
  state.section = '前から使っていた人';
  const today = new Date(); const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const usersBefore = new Set(fake.users.keys());
  const old = await openApp({
    zonenow_profile: { name: 'さくら', grade: 'junior3', createdAt: 1 },
    zonenow_study_log: [{ id: 'old1', subject: 'japanese', subjectOther: '', seconds: 1500, date: key, source: 'timer', createdAt: 1 }],
  });
  check('登録画面は出さずに使える', (await active(old.page)) === 'home-screen');
  check('自動でアカウントを作り、端末の記録を送る', await waitFor(() => {
    const id = [...fake.users.keys()].find(k => !usersBefore.has(k));
    return id && fake.profiles.get(id) && fake.profiles.get(id).name === 'さくら' && logsOf().some(r => r.id === 'old1' && r.user_id === id);
  }));
  check('エラーなし', !old.errors.length, old.errors.join(' / '));
  await old.context.close();

  // ========== 見本の動画は、サーバーにつながるときは出さない ==========
  state.section = '見本の動画';
  const seedPosts = n => {
    fake.posts = [];
    const owner = [...fake.users.keys()][0];
    fake.files.set(`${owner}/seed/0.jpg`, { type: 'image/jpeg', body: require('fs').readFileSync(require('path').join(ASSETS, 'p1.png')), owner });
    for (let i = 0; i < n; i++) {
      fake.posts.push({ id: crypto.randomUUID(), user_id: owner, creator: 'クリエイター', title: `本物の投稿${i + 1}`, kind: 'lesson', kind_other: '', subject: 'math', subject_other: '',
        grade: 'everyone', grade_other: '', unit: '', hashtags: [], music_id: '', media_type: 'image', media_paths: [`${owner}/seed/0.jpg`], duration: 8,
        created_at: new Date(Date.now() - i * 1000).toISOString() });
    }
  };
  const feedKinds = pg => pg.$$eval('#feed .short-slide', els => els.map(el => VIDEOS.find(v => v.id === el.dataset.id)).map(v => (v.cloud ? 'real' : 'sample')));
  const searchHasSample = pg => pg.evaluate(() => filteredVideos().some(v => !v.cloud && !v.own));
  const profileOf = name => ({ zonenow_profile: { name, grade: 'high1', createdAt: 1 } });
  seedPosts(3);
  const few = await openApp(profileOf('すこし'));
  check('投稿が少なくても、フィードは本物の投稿だけ（開いた直後の1本目も）', await waitFor(async () => { const k = await feedKinds(few.page); return k.length > 0 && k.every(x => x === 'real'); }), (await feedKinds(few.page)).join(','));
  check('検索にも見本は出ない', !(await searchHasSample(few.page)));
  check('動画があるときは案内を出さない', await few.page.$eval('#feed-empty', el => el.hidden));
  check('エラーなし', !few.errors.length, few.errors.join(' / '));
  await few.context.close();

  seedPosts(0);
  const none = await openApp(profileOf('ゼロ'));
  check('投稿が0件なら「まだ見られる動画がありません」（真っ黒にしない）', await waitFor(async () => !(await none.page.$eval('#feed-empty', el => el.hidden)) && (await none.page.textContent('#feed-empty-text')).includes('まだ見られる動画がありません')));
  check('0件でも見本は出ない', (await feedKinds(none.page)).length === 0);
  await none.context.close();

  seedPosts(2);
  fake.offline = true;
  const off = await openApp(profileOf('でんぱなし'));
  check('読み込めないときは「読み込めませんでした」と、もう一度読み込むボタン', await waitFor(async () => (await off.page.textContent('#feed-empty-text')).includes('読み込めませんでした') && await off.page.isVisible('#feed-empty-retry'), 8000));
  fake.offline = false;
  await off.page.click('#feed-empty-retry');
  check('電波が戻って押すと、本物の投稿が出る', await waitFor(async () => { const k = await feedKinds(off.page); return k.length > 0 && k.every(x => x === 'real'); }) && await off.page.$eval('#feed-empty', el => el.hidden));
  await off.context.close();

  // ========== サーバー未設定なら今まで通り ==========
  state.section = 'サーバー未設定';
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await ctx.newPage();
  await p2.goto(APP_URL); await p2.waitForTimeout(300);
  await p2.fill('#onboarding-name', 'ローカル'); await p2.click('#onboarding-grade-chips .chip[data-id="junior1"]'); await p2.check('#onboarding-terms'); await p2.click('#onboarding-submit');
  await p2.waitForTimeout(300);
  check('サーバーなしでも登録して使える', (await active(p2)) === 'home-screen');
  check('Supabaseのライブラリは読み込まない', await p2.evaluate(() => !window.supabase));
  await ctx.close();

  // ========== 友達招待リンク ==========
  state.section = '友達招待';
  {
    const host = await openApp({ zonenow_profile: { name: 'さそう', grade: 'high2', createdAt: 1 } });
    const hp = host.page;
    const hostUid = await hp.evaluate(() => cloudUserId());
    await waitFor(() => fake.profiles.has(hostUid));
    await hp.evaluate(() => showScreen('profile')); await hp.waitForTimeout(200);
    check('友達がまだいなければ、プロフィールに「友達を招待しよう」', await hp.isVisible('#profile-invite'));
    await hp.click('#profile-invite');
    check('押すと友達のタブを開いて、招待リンクを送れる', await waitFor(async () => (await hp.$eval('.screen.active', el => el.id)) === 'people-screen' && await hp.$eval('#share-sheet', el => el.classList.contains('show'))));
    await hp.click('#share-sheet-close');
    await hp.evaluate(() => { peopleTab = 'following'; showScreen('people'); }); await hp.waitForTimeout(150);
    check('「友達を招待する」は友達のタブだけに出る', !(await hp.isVisible('#invite-friend-btn')));
    await hp.click('.people-tab[data-tab="friends"]'); await hp.waitForTimeout(200);
    check('友達のタブに「友達を招待する」', await hp.isVisible('#invite-friend-btn'));
    await hp.click('#invite-friend-btn');
    check('押すと共有の画面が開き、招待リンクを送れる', await waitFor(async () => await hp.isVisible('#share-sheet.show') || await hp.$eval('#share-sheet', el => el.classList.contains('show'))));
    const inviteUrl = await hp.evaluate(() => shareTarget && shareTarget.url);
    check('リンクには合言葉が入っている（アカウントIDではない）', /\?invite=[0-9a-f]{12}$/.test(inviteUrl || '') && !inviteUrl.includes(hostUid), inviteUrl);
    check('説明に「自動で友達になる」と書く', (await hp.textContent('#share-note')).includes('自動で友達'));
    await hp.click('#share-sheet-close');
    await hp.click('#invite-friend-btn'); await hp.waitForTimeout(200);
    check('2回目も同じリンク（合言葉は覚えておく）', (await hp.evaluate(() => shareTarget && shareTarget.url)) === inviteUrl);
    await hp.click('#share-sheet-close');

    // 招待された人：リンクから開いて登録すると、招待した人と友達になる
    const guest = await openApp({}, {}, '?invite=' + inviteUrl.split('invite=')[1]);
    const gp = guest.page;
    check('開いたら、アドレスから合言葉を消す（このページを共有しても広がらない）', !(await gp.evaluate(() => location.search.includes('invite'))));
    await gp.fill('#onboarding-name', 'まねかれ');
    await gp.click('#onboarding-grade-chips .chip[data-id="high2"]');
    await gp.check('#onboarding-terms'); await gp.click('#onboarding-submit');
    const guestUid = () => [...fake.users.keys()].find(id => (fake.profiles.get(id) || {}).name === 'まねかれ');
    check('登録すると、招待した人とお互いにフォローになる', await waitFor(() => {
      const g = guestUid();
      return g && fake.follows.some(f => f.follower_id === g && f.followee_id === hostUid) && fake.follows.some(f => f.follower_id === hostUid && f.followee_id === g);
    }), JSON.stringify(fake.follows.slice(-2)));
    check('名前を先にサーバーに送ってから友達になる（通知に名前が出る）', fake.inviteProfileSeen === true);
    check('「さそうさんと友達になりました」と伝える', await waitFor(async () => (await toast(gp)).includes('さそうさんと友達')), await toast(gp));
    check('この端末でも、招待した人をフォロー中にする', await gp.evaluate(id => loadFollowing().some(e => e.id === id), hostUid));
    check('友達になる手続きは1回だけ（合言葉は消す）', await gp.evaluate(() => localStorage.getItem('zonenow_pending_invite') === null));
    await gp.evaluate(() => { peopleTab = 'friends'; showScreen('people'); });
    check('招待された人の友達の一覧に、招待した人が出る', await waitFor(async () => (await gp.textContent('#people-list')).includes('さそう')));
    await hp.evaluate(() => loadCloudFriends().then(() => renderPeopleScreen()));
    check('招待した人の友達の一覧にも出る', await waitFor(async () => (await hp.textContent('#people-list')).includes('まねかれ')));
    await hp.evaluate(() => showScreen('profile'));
    check('友達ができたら、プロフィールの招待のすすめは消える', await waitFor(async () => !(await hp.isVisible('#profile-invite'))));
    // 自分の招待リンクを自分で開いても、何も起きない
    await hp.evaluate(code => { localStorage.setItem('zonenow_pending_invite', JSON.stringify(code)); return acceptPendingInvite(); }, inviteUrl.split('invite=')[1]);
    check('自分の招待リンクでは何も起きない', !fake.follows.some(f => f.follower_id === hostUid && f.followee_id === hostUid));
    // ユーザーのページからブロックできる（フォローも外れる）
    await gp.evaluate(id => openUserProfile({ id, name: 'さそう' }), hostUid); await gp.waitForTimeout(300);
    check('ユーザーのページに「ブロック」', await gp.isVisible('#user-block'));
    await gp.click('#user-block');
    check('ブロックの前に確認する（解除できること・通報のことも伝える）', (await gp.textContent('#confirm-message')).includes('解除できます'));
    await gp.click('#confirm-ok'); await gp.waitForTimeout(300);
    check('ブロックすると、その人をブロックの一覧に入れ、フォローも外す', await gp.evaluate(id => JSON.parse(localStorage.getItem('zonenow_blocked_creators')).includes('さそう') && !isFollowing(id), hostUid) && (await toast(gp)).includes('ブロックしました'));
    check('エラーなし（友達招待）', !host.errors.length && !guest.errors.length, [...host.errors, ...guest.errors].join(' / '));
    await host.context.close(); await guest.context.close();
  }

  // ========== claude.ai のプレビューの中 ==========
  state.section = 'プレビュー';
  const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const realRequests = [];
  await ctx3.route('**/*.supabase.co/**', route => { realRequests.push(route.request().url()); route.abort(); });
  await ctx3.route('**/*.workers.dev/**', route => { realRequests.push(route.request().url()); route.abort(); });
  const p3 = await ctx3.newPage();
  // テスト用の「つながない」設定を外し、アプリ本来の設定（本物のSupabase）のまま、プレビューの中として開く
  await p3.addInitScript(() => { delete window.ZONENOW_CONFIG; window.claude = { use: async () => null }; });
  await p3.goto(APP_URL); await p3.waitForTimeout(300);
  check('アプリには本物のSupabaseが設定されている', await p3.evaluate(() => SUPABASE_URL_DEFAULT.endsWith('.supabase.co') && SUPABASE_ANON_KEY_DEFAULT.startsWith('sb_publishable_')));
  await p3.fill('#onboarding-name', 'プレビュー'); await p3.click('#onboarding-grade-chips .chip[data-id="junior1"]'); await p3.check('#onboarding-terms'); await p3.click('#onboarding-submit');
  await p3.waitForTimeout(300);
  check('プレビューの中ではサーバーにつながず、そのまま使える', (await active(p3)) === 'home-screen' && realRequests.length === 0, realRequests.join(', '));
  check('アプリには本物のAIサーバーが設定されているが、プレビューの中では使わない', await p3.evaluate(() => AI_SERVER_URL_DEFAULT.endsWith('.workers.dev') && AI_SERVER_URL === ''));
  await ctx3.close();

  report();
  fake.close();
  await browser.close();
  server.close();
})();
