// 追加機能のテスト：キーワード検索・連続記録・興味なし・通知・設定・iPhoneの案内（実行：npm test）
const fs = require('fs');
const { ASSETS, OUT, APP_URL, startServer, launchBrowser, createChecker } = require('./helpers');
const { check, state, report } = createChecker();

const dayKey = n => { const d = new Date(); const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };

// プロフィールと勉強記録を入れた状態で開く
async function openApp(browser, { name, grade = 'junior2', log = [], ua, query = '' } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, ...(ua ? { userAgent: ua } : {}) });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(([name, grade, log]) => {
    window.confirm = () => false;
    if (name && !sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('zonenow_profile', JSON.stringify({ name, grade, createdAt: 1 }));
      localStorage.setItem('zonenow_study_log', JSON.stringify(log));
    }
  }, [name, grade, log]);
  await page.goto(APP_URL + query);
  // 開いて1.2秒後に「タイマーが動いていたら、おかえり」の確認がある。それが済んでからテストを始める
  // （先にテストでタイマーを動かすと、その確認が出て邪魔をすることがある）
  await page.waitForTimeout(1400);
  return { context, page, errors };
}
const entry = (id, subject, minutes, daysAgo) => ({ id, subject, subjectOther: '', seconds: minutes * 60, date: dayKey(daysAgo), source: 'manual', createdAt: Date.now() - daysAgo * 1000 });

(async () => {
  const server = await startServer();
  const browser = await launchBrowser();
  const toast = page => page.textContent('#toast').catch(() => '');
  const active = page => page.$eval('.screen.active', el => el.id);
  const nav = async (page, n) => { await page.click(`.screen.active [data-nav="${n}"]`); await page.waitForTimeout(150); };

  // ========== 検索・連続記録・興味なし ==========
  const c = await openApp(browser, { name: 'テスト', log: [entry('c1', 'math', 20, 1), entry('c2', 'math', 20, 2)] });
  const page = c.page;
  state.section = '検索';
  await page.click('#search-open-btn');
  await page.fill('#search-input', 'ベクトル');
  check('キーワードで探せる', (await page.textContent('#result-count')) === '1件の動画');
  await page.fill('#search-input', '＃やる気');
  const kinds = await page.$$eval('.result-card .result-meta', ms => ms.map(m => m.textContent));
  check('全角の＃でもハッシュタグで探せる', kinds.length > 0 && kinds.every(k => k.includes('やる気')), kinds.join(','));
  await page.fill('#search-input', 'ぜったいにない言葉');
  check('見つからないときは言葉つきで案内', (await page.textContent('#empty-state')).includes('ぜったいにない言葉'));
  await page.fill('#search-input', '');
  await page.click('#search-back');
  await page.waitForTimeout(200);
  const firstTag = await page.$eval('#feed .short-slide:first-child [data-tag]', b => b.dataset.tag);
  await page.click('#feed .short-slide:first-child [data-tag]');
  await page.waitForTimeout(200);
  check('動画のハッシュタグを押すとそのタグで検索', (await active(page)) === 'search-screen' && (await page.inputValue('#search-input')) === '#' + firstTag && (await page.$$('.result-card')).length > 0, firstTag);
  await page.click('#search-back');
  await page.waitForTimeout(200);

  state.section = '連続記録';
  check('ホームの左上に、連続日数と今日の時間（今日はまだ0分）', (await page.textContent('#feed-streak')) === '連続2日・今日はまだ0分' && await page.isVisible('#feed-streak'), await page.textContent('#feed-streak'));
  await page.click('#feed-streak'); await page.waitForTimeout(200);
  check('押すと記録の画面', (await active(page)) === 'record-screen');
  check('目標の欄はない', !(await page.$('#goal-select')) && !(await page.$('#goal-bar')));
  check('連続日数（昨日まで2日）', (await page.textContent('#streak-badge')).includes('連続2日'));
  await page.click('#manual-subject-chips .chip[data-id="english"]');
  await page.fill('#manual-minutes', '60');
  await page.click('#manual-add');
  await page.waitForTimeout(150);
  check('今日も勉強して連続3日', (await page.textContent('#streak-badge')).includes('連続3日'));
  await nav(page, 'home');
  check('ホームの表示も「連続3日・今日1時間」に変わる', (await page.textContent('#feed-streak')) === '連続3日・今日1時間', await page.textContent('#feed-streak'));
  await nav(page, 'record');
  const notes2 = await page.evaluate(() => JSON.parse(localStorage.getItem('zonenow_notifications')).map(n => n.text));
  check('連続3日の通知', notes2.length === 1 && notes2[0].includes('3日連続'), notes2.join(' / '));
  check('新しい通知の印（プロフィール）', await page.$eval('.screen.active .nav-btn[data-nav="profile"]', el => el.classList.contains('has-unread')));
  state.section = '通知';
  await nav(page, 'profile');
  check('ベルに未読の印', await page.$eval('#profile-bell', el => el.classList.contains('has-unread')));
  await page.click('#profile-bell');
  await page.waitForTimeout(150);
  check('通知の一覧', (await page.$$('.notify-row')).length === 1 && (await page.textContent('#notify-list')).includes('3日連続'));
  check('開くと既読になり印が消える', !(await page.$eval('#profile-bell', el => el.classList.contains('has-unread'))));
  await page.click('#notifications-back');
  await page.waitForTimeout(150);
  check('勉強時間は投稿より上（スクロールしなくても見える）', await page.evaluate(() => {
    const study = document.querySelector('.profile-study-row').getBoundingClientRect(), tabs = document.querySelector('#profile-screen .profile-tabs').getBoundingClientRect();
    const boxes = [...document.querySelectorAll('.profile-study-row > div')].map(el => el.getBoundingClientRect());
    return study.bottom <= tabs.top && study.bottom <= window.innerHeight && boxes.every(b => b.left >= 0 && b.right <= document.documentElement.clientWidth);
  }));
  check('友達は数が0', (await page.textContent('#profile-friends-count')) === '0');
  await page.click('[data-people-tab="friends"]'); await page.waitForTimeout(150);
  check('友達を押すと、友達のなり方を案内（まだいないとき）', (await page.textContent('#people-empty-title')).includes('まだ友達はいません') && (await page.textContent('#people-empty-sub')).includes('お互いにフォロー'));
  await page.click('#people-back'); await page.waitForTimeout(150);
  await page.screenshot({ path: OUT + 'features-profile.png' });

  state.section = '興味なし';
  await nav(page, 'home');
  const first = await page.$eval('#feed .short-slide:first-child', s => s.dataset.id);
  await page.click('#feed .short-slide:first-child [data-role="share"]');
  check('シェアに「興味なし」がある', await page.isVisible('#share-hide-options'));
  await page.click('[data-hide="video"]');
  await page.waitForTimeout(300);
  check('その動画がフィードから消える', !(await page.$(`#feed .short-slide[data-id="${first}"]`)) && (await toast(page)).includes('表示しない'));
  check('次の動画が再生される', await page.evaluate(() => !!currentSlide && currentSlide.classList.contains('is-active')));
  const creator = await page.evaluate(() => VIDEOS.find(v => v.id === currentSlide.dataset.id).creator);
  await page.evaluate(() => currentSlide.querySelector('[data-role="share"]').click());
  check('シェアに「〇〇をブロック」がある', (await page.textContent('#share-hide-creator')) === `${creator}をブロック（動画とコメントを表示しない）`);
  // ブロックする前に、その人のコメントが1件ある動画を用意しておく（ブロックしたらコメントも出なくなる）
  await page.evaluate(creator => { localStorage.setItem('zonenow_comments', JSON.stringify({ [VIDEOS[0].id]: [{ id: 'bc1', author: creator, text: 'ブロックされる人のコメント', createdAt: Date.now() }, { id: 'bc2', author: 'ほかの人', text: 'ふつうのコメント', createdAt: Date.now() }] })); }, creator);
  await page.click('[data-hide="creator"]');
  await page.waitForTimeout(300);
  check('ブロックしたと伝える', (await toast(page)).includes('ブロックしました'));
  const commentsShown = await page.evaluate(() => { commentVideo = VIDEOS[0]; return commentsOfCurrent().map(c => c.text); });
  check('ブロックした人のコメントは出ない（ほかの人のコメントは出る）', !commentsShown.includes('ブロックされる人のコメント') && commentsShown.includes('ふつうのコメント'), commentsShown.join(','));
  for (let i = 1; i <= 12; i++) { await page.evaluate(i => { const f = document.getElementById('feed'); f.scrollTop = i * f.clientHeight; }, i); await page.waitForTimeout(80); }
  const shownCreators = await page.$$eval('#feed .short-slide', (ss) => ss.map(s => VIDEOS.find(v => v.id === s.dataset.id).creator));
  check('ブロックしたクリエイターの動画が出ない', !shownCreators.includes(creator), creator);
  check('検索にも出ない', await page.evaluate(([id, creator]) => !filteredVideos().some(v => v.id === id || v.creator === creator), [first, creator]));

  state.section = '設定';
  await nav(page, 'profile');
  await page.click('#profile-gear');
  await page.waitForTimeout(150);
  check('設定画面が開く', (await active(page)) === 'settings-screen');
  check('ブロックしたユーザーが並ぶ', (await page.textContent('#settings-blocked')).includes(creator) && (await page.textContent(`[data-unblock="${creator}"]`)) === 'ブロック解除');
  check('興味なしの本数', (await page.textContent('#settings-hidden-count')).includes('1本'));
  await page.click(`[data-unblock="${creator}"]`);
  check('ブロックを解除できる', (await toast(page)).includes('ブロックを解除') && !(await page.textContent('#settings-blocked')).includes(creator));
  await page.click('#settings-hidden-reset');
  check('興味なしを戻せる', await page.evaluate(() => JSON.parse(localStorage.getItem('zonenow_hidden_videos')).length === 0));
  await page.screenshot({ path: OUT + 'features-settings.png' });

  // バックアップ
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#backup-export')]);
  const backupPath = OUT + 'backup.json';
  await download.saveAs(backupPath);
  const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  check('バックアップを書き出せる', backup.app === 'zonenow' && backup.data.zonenow_study_log.length === 3 && backup.data.zonenow_profile.name === 'テスト');
  await page.evaluate(() => localStorage.setItem('zonenow_study_log', '[]'));
  await page.setInputFiles('#backup-import', backupPath);
  await page.waitForTimeout(200);
  check('読み込む前に確認', (await page.textContent('#confirm-message')).includes('置き換え'));
  await Promise.all([page.waitForNavigation(), page.click('#confirm-ok')]);
  await page.waitForTimeout(300);
  check('バックアップから戻せる', await page.evaluate(() => JSON.parse(localStorage.getItem('zonenow_study_log')).length === 3));
  fs.writeFileSync(OUT + 'not-backup.json', JSON.stringify({ hello: 1 }));
  await nav(page, 'profile'); await page.click('#profile-gear'); await page.waitForTimeout(150);
  await page.setInputFiles('#backup-import', OUT + 'not-backup.json');
  await page.waitForTimeout(150);
  check('関係ないファイルは読み込まない', (await toast(page)).includes('バックアップファイルではない'));
  // 同じサイトにある前のプロトタイプのデータ（zonenow_mvp_…）
  await page.evaluate(() => localStorage.setItem('zonenow_mvp_study_log', '[{"min":30}]'));
  await page.click('#settings-delete-all');
  await Promise.all([page.waitForNavigation(), page.click('#confirm-ok')]);
  await page.waitForTimeout(400);
  check('すべて削除すると最初の設定画面に戻る', (await active(page)) === 'onboarding-screen' && await page.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('zonenow_') && !k.startsWith('zonenow_mvp_') && k !== 'zonenow_terms_agreed')));
  check('前のプロトタイプのデータは消さない', await page.evaluate(() => localStorage.getItem('zonenow_mvp_study_log') === '[{"min":30}]'));
  check('エラーなし（検索・連続記録・設定）', !c.errors.length, c.errors.join(' / '));
  await c.context.close();

  // ========== 勉強ガチャ（前のプロトタイプと同じ仕組み） ==========
  state.section = '勉強ガチャ';
  {
    const g = await openApp(browser, { name: 'ガチャ' });
    const gp = g.page;
    // （はじめての記録のごほうびは、別のテストで確かめる）
    await gp.evaluate(() => localStorage.setItem('zonenow_first_record_bonus', 'true'));
    const studyFor = async minutes => {
      await gp.evaluate(m => { timerState.startedAt = Date.now() - m * 60 * 1000; saveTimer(); renderTimer(); }, minutes);
      await gp.click('#timer-finish'); await gp.waitForTimeout(150);
    };
    await nav(gp, 'record');
    check('記録画面にガチャの入口（まだ回せない・5分で1回と案内）', (await gp.textContent('#gacha-entry-sub')).includes('5分') && await gp.$eval('#gacha-entry-badge', el => el.hidden));
    await gp.click('#timer-subject-chips .chip[data-id="math"]');
    await studyFor(4);
    check('5分未満ではもらえない', !(await toast(gp)).includes('ガチャ') && await gp.evaluate(() => loadGacha().spins === 0));
    await studyFor(11);
    check('11分勉強すると2回分（5分ごとに1回）', (await toast(gp)).includes('ガチャ2回分ゲット') && await gp.evaluate(() => loadGacha().spins === 2));
    check('入口に「2回」', !(await gp.$eval('#gacha-entry-badge', el => el.hidden)) && (await gp.textContent('#gacha-entry-badge')) === '2回');
    await studyFor(30);
    check('1日にもらえるのは3回分まで', (await toast(gp)).includes('ガチャ1回分ゲット') && await gp.evaluate(() => loadGacha().spins === 3));
    await studyFor(30);
    check('上限のあとはもらえない（記録はできる）', (await toast(gp)).includes('を記録しました') && !(await toast(gp)).includes('ガチャ') && await gp.evaluate(() => loadGacha().spins === 3));
    await gp.evaluate(() => { const x = loadGacha(); x.daily.date = '2000-01-01'; saveGacha(x); });
    await studyFor(6);
    check('次の日になると、またもらえる（たまった分は消えない）', await gp.evaluate(() => loadGacha().spins === 4));

    check('出る確率はプロトタイプと同じ（10種・合計100・スズメ30〜ホウオウ0.1）', await gp.evaluate(() => GACHA_CHARACTERS.length === 10
      && GACHA_CHARACTERS.reduce((s, c) => s + c.weight, 0) === 100 && GACHA_CHARACTERS[0].weight === 30 && GACHA_CHARACTERS[9].weight === 0.1));
    check('抽選は重みどおり（端はスズメ・ホウオウ）', await gp.evaluate(() => pickGachaCharacter(0).id === 'sparrow' && pickGachaCharacter(0.2999).id === 'sparrow'
      && pickGachaCharacter(0.3).id === 'cat' && pickGachaCharacter(0.9995).id === 'phoenix' && pickGachaCharacter(0.99899).id === 'dragon'));

    await gp.click('#gacha-open'); await gp.waitForTimeout(200);
    check('ガチャの画面（残り4回・図鑑は0/10）', (await active(gp)) === 'gacha-screen' && (await gp.textContent('#gacha-spins')).includes('4') && (await gp.textContent('#gacha-book-summary')).includes('0 / 10'));
    await gp.evaluate(() => { window.__realRandom = Math.random; Math.random = () => 0.1; });
    await gp.click('#gacha-spin');
    check('回している間はもう押せない', await gp.$eval('#gacha-spin', b => b.disabled));
    await gp.waitForTimeout(1400);
    check('結果が出る（スズメ・★1・はじめて）', (await gp.textContent('#gacha-result-name')) === 'ちょこちょこスズメ' && (await gp.textContent('#gacha-result-stars')) === '★'
      && await gp.isVisible('#gacha-result-new'));
    check('図鑑に入り、残りが1回減る', (await gp.textContent('#gacha-book-summary')).includes('1 / 10') && (await gp.textContent('#gacha-spins')).includes('3')
      && (await gp.textContent('#gacha-grid [data-gacha-id="sparrow"]')).includes('ちょこちょこスズメ'));
    check('まだの動物は「？？？」', (await gp.textContent('#gacha-grid [data-gacha-id="phoenix"]')).includes('？？？'));
    check('結果が出ている間は「ガチャを回す」を出さず「OK」だけ', !(await gp.isVisible('#gacha-spin')) && await gp.isVisible('#gacha-ok'));
    await gp.click('#gacha-ok'); await gp.waitForTimeout(150);
    check('OKを押すと最初の画面に戻る（前の結果は消える）', !(await gp.isVisible('#gacha-result')) && await gp.isVisible('#gacha-capsule') && await gp.isVisible('#gacha-spin') && !(await gp.isVisible('#gacha-ok')));
    await gp.click('#gacha-spin'); await gp.waitForTimeout(1400);
    check('2回目の同じ動物は「はじめて」を出さず、図鑑に×2', !(await gp.isVisible('#gacha-result-new')) && (await gp.textContent('#gacha-grid [data-gacha-id="sparrow"]')).includes('×2'));
    await gp.evaluate(() => { Math.random = window.__realRandom; });
    await gp.screenshot({ path: OUT + 'gacha.png' });
    await gp.click('#gacha-back'); await gp.waitForTimeout(150);
    check('戻ると記録画面', (await active(gp)) === 'record-screen');
    await gp.click('#gacha-open'); await gp.waitForTimeout(150);
    check('開き直すと、前の結果は残っていない', !(await gp.isVisible('#gacha-result')) && await gp.isVisible('#gacha-spin'));
    await gp.click('#gacha-back'); await gp.waitForTimeout(150);
    check('ガチャもバックアップに入る', await gp.evaluate(() => BACKUP_KEYS.includes('zonenow_gacha')));
    check('エラーなし（ガチャ）', !g.errors.length, g.errors.join(' / '));
    await g.context.close();

    // 前のプロトタイプで集めた分を引き継ぐ（同じサイトなので、ウェブ版では同じ保存場所を読める）
    const h = await openApp(browser, { name: 'ヒキツギ' });
    await h.page.evaluate(() => {
      localStorage.removeItem('zonenow_gacha');
      localStorage.setItem('zonenow_mvp_gacha_spins_available', '2');
      localStorage.setItem('zonenow_mvp_gacha_collection', JSON.stringify({ cat: 3, dragon: 1, unknown: 5 }));
    });
    check('前のプロトタイプのガチャ回数と図鑑を引き継ぐ', await h.page.evaluate(() => { const x = loadGacha(); return x.spins === 2 && x.collection.cat === 3 && x.collection.dragon === 1 && !('unknown' in x.collection); }));
    check('プロトタイプ側のデータは消さない', await h.page.evaluate(() => localStorage.getItem('zonenow_mvp_gacha_spins_available') === '2'));
    await h.context.close();
  }

  // ========== 読み込み中・読み込めないとき・オフライン ==========
  state.section = '読み込み表示';
  {
    const f = await openApp(browser, { name: 'ヨミコミ' });
    let blockVideos = true;
    await f.context.route('**/*.mp4', route => (blockVideos ? route.abort() : route.fulfill({ status: 200, contentType: 'video/webm', body: fs.readFileSync(require('path').join(__dirname, 'assets', 'sample.webm')) })));
    await f.page.reload(); await f.page.waitForTimeout(1200);
    const first = '#feed .short-slide:first-child';
    const isVideo = await f.page.$eval(first, s => !!s.querySelector('video'));
    if (isVideo) {
      check('読み込めない動画には「もう一度読み込む」', await f.page.$eval(first, s => s.classList.contains('is-error')) && await f.page.isVisible(`${first} .video-retry`));
      check('理由を表示', (await f.page.textContent(`${first} .video-status-text`)).includes('読み込めませんでした'));
      blockVideos = false;
      await f.page.click(`${first} .video-retry`);
      check('もう一度読み込むと、読み込めたら表示が消える', await f.page.waitForFunction(s => !document.querySelector(s).classList.contains('is-error') && !document.querySelector(s).classList.contains('is-loading'), first, { timeout: 5000 }).then(() => true).catch(() => false));
    }
    check('最初は「オフライン」の帯を出さない', !(await f.page.isVisible('#offline-banner')));
    await f.context.setOffline(true);
    await f.page.waitForTimeout(200);
    check('電波がなくなると「オフライン」の帯', await f.page.isVisible('#offline-banner'));
    await f.context.setOffline(false);
    await f.page.waitForTimeout(200);
    check('電波が戻ると帯が消える', !(await f.page.isVisible('#offline-banner')));
    await f.page.click('.screen.active [data-nav="profile"]'); await f.page.click('#profile-gear'); await f.page.waitForTimeout(200);
    check('設定にバージョン', (await f.page.textContent('#settings-version')).includes('バージョン 1.1.0（ウェブ）'));
    check('設定からプライバシーポリシーを開ける（公開ページ・別のタブ）', await f.page.$eval('#settings-screen .privacy-link', a => a.href === 'https://ryugo201001037-wq.github.io/zo-ne-NOW/app/privacy.html' && a.target === '_blank'));
    check('登録画面に、利用規約とプライバシーポリシーへの同意（公開ページへのリンク）', await f.page.$eval('#onboarding-terms-row', el => el.textContent.includes('同意する') && el.querySelector('.privacy-link').href.endsWith('/privacy.html') && el.querySelector('.terms-link').href.endsWith('/terms.html')));  // （テストの準備で、規約への同意は済ませてある：tests/helpers.js）
    const policy = await f.context.newPage();
    const policyErrors = [];
    policy.on('pageerror', e => policyErrors.push(e.message));
    await policy.goto(APP_URL.replace(/[^/]*$/, '') + 'privacy.html');
    check('プライバシーポリシーのページが開ける', (await policy.textContent('h1')) === 'プライバシーポリシー' && !policyErrors.length);
    check('ポリシーに、投稿がみんなに見えること・削除のしかたが書いてある', /すべての人が見られます/.test(await policy.textContent('main')) && /すべてのデータを削除する/.test(await policy.textContent('main')));
    const policyText = await policy.textContent('main');
    check('ポリシーに書き忘れ（【要記入】）がなく、運営者と連絡先が入っている', !policyText.includes('要記入') && policyText.includes('ゾーンNOW運営チーム') && /連絡先：\S+@\S+/.test(policyText));
    await policy.close();
    await f.page.click('#feedback-send');
    check('ご意見：空では送らない', (await f.page.textContent('#toast')).includes('入力'));
    await f.page.fill('#feedback-input', 'テストの意見');
    await f.page.click('#feedback-send');
    check('ご意見：サーバーがない画面では送れないと伝える', (await f.page.textContent('#toast')).includes('この画面からは送れません'));
    check('エラーなし（読み込み表示）', !f.errors.length, f.errors.join(' / '));
    await f.context.close();
  }

  // ========== 動画が多いときの重さ対策 ==========
  state.section = '動画が多いとき';
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => {
      window.ZONENOW_CONFIG = Object.assign({}, window.ZONENOW_CONFIG, { feedTrimWaitMs: 100 });
      localStorage.setItem('zonenow_profile', JSON.stringify({ name: 'おおい', grade: 'high1', createdAt: 1 }));
      localStorage.setItem('zonenow_reminder_asked', '1');
    });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(APP_URL); await pg.waitForTimeout(400);
    await pg.evaluate(() => {
      const base = VIDEOS[0];
      for (let i = 0; i < 200; i++) VIDEOS.push({ ...base, id: 'many' + i, title: 'たくさん' + i, hashtags: ['たくさん'], cloud: false });
      searchInput.value = 'たくさん';
      renderResults();
      renderFeed();
    });
    check('検索の一覧は、最初は60本だけ並べる', (await pg.$$('#result-grid .result-card')).length === 60);
    await pg.click('#search-open-btn'); await pg.waitForTimeout(200);
    await pg.fill('#search-input', 'たくさん'); await pg.waitForTimeout(150);
    check('件数は全部の数を出す', (await pg.textContent('#result-count')) === '200件の動画');
    for (let i = 0; i < 6; i++) { await pg.evaluate(() => { const g = document.querySelector('#search-screen .result-card:last-child'); g.scrollIntoView(); }); await pg.waitForTimeout(150); }
    check('下まで見ると、続きを足して全部出す', (await pg.$$('#result-grid .result-card')).length === 200, String((await pg.$$('#result-grid .result-card')).length));
    const ids = await pg.$$eval('#result-grid .result-card', cs => cs.map(c => c.dataset.id));
    check('足したカードも重ならない（同じ動画が2回出ない）', new Set(ids).size === ids.length);
    await pg.click('#result-grid .result-card:nth-child(70)'); await pg.waitForTimeout(300);
    check('足したカードを押しても、その動画が開く', (await active(pg)) === 'home-screen' && await pg.evaluate(id => currentSlide && currentSlide.dataset.id === id, ids[69]));
    // プロフィール：自分の投稿が多くても、最初は60本だけ並べる。開いたときの一覧再生は、まだ並べていない分も含めて全部
    await pg.evaluate(() => { const base = VIDEOS[0]; for (let i = 0; i < 90; i++) VIDEOS.push({ ...base, id: 'mine' + i, title: '自分の' + i, own: true, createdAt: 1e12 - i, cloud: false }); });
    await pg.click('.screen.active [data-nav="profile"]'); await pg.waitForTimeout(300);
    check('プロフィールの投稿も、最初は60本だけ並べる', (await pg.$$('#profile-grid .result-card')).length === 60);
    check('カードの大きさがそろっている（長い題名でも列の幅が変わらない）', await pg.evaluate(() => {
      const g = document.getElementById('profile-grid');
      const t = g.querySelector('.result-title'); t.textContent = 'とても長い題名'.repeat(8) + '#ハッシュタグがとても長いときaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
      const ws = [...g.querySelectorAll('.result-thumb')].slice(0, 6).map(e => Math.round(e.getBoundingClientRect().width));
      const hs = [...g.querySelectorAll('.result-card')].slice(0, 6).map(e => Math.round(e.getBoundingClientRect().height));
      return new Set(ws).size === 1 && new Set(hs).size === 1 && g.scrollWidth <= g.clientWidth + 1;
    }));
    // 投稿を消しても、一覧はその場所のまま
    const del = await pg.evaluate(async () => {
      const scr = document.querySelector('#profile-screen .screen-scroll') || document.getElementById('profile-screen');
      // 下まで見て続き（61本目から）も並べてから、80本目あたりを消す
      for (let i = 0; i < 4; i++) { const w = document.querySelectorAll('#profile-grid .card-wrap'); w[w.length - 1].scrollIntoView(); await new Promise(f => setTimeout(f, 150)); }
      const card = document.querySelectorAll('#profile-grid .card-wrap')[80];
      card.scrollIntoView(); await new Promise(f => setTimeout(f, 150));
      const scroller = [...document.querySelectorAll('#profile-screen *')].find(e => e.scrollTop > 0) || scr;
      return { top: scroller.scrollTop, id: card.querySelector('.result-card').dataset.id, sel: scroller.id || scroller.className };
    });
    await pg.click(`[data-delete-post="${del.id}"]`); await pg.click('#confirm-ok'); await pg.waitForTimeout(400);
    const afterDel = await pg.evaluate(sel => {
      const scroller = [...document.querySelectorAll('#profile-screen *')].find(e => (e.id || e.className) === sel);
      return { top: scroller ? scroller.scrollTop : -1, cards: document.querySelectorAll('#profile-grid .result-card').length, count: document.getElementById('profile-posts-count').textContent };
    }, del.sel);
    check('投稿を消しても、一覧はその場所のまま（上に戻されない）', del.top > 300 && Math.abs(afterDel.top - del.top) < 5 && afterDel.cards === 89 && afterDel.count === '89', JSON.stringify({ del, afterDel }));
    await pg.evaluate(() => { const g = document.getElementById('profile-grid'); g.scrollIntoView(); document.querySelectorAll('#profile-screen *').forEach(e => { if (e.scrollTop) e.scrollTop = 0; }); });
    await pg.click('#profile-grid .result-card:nth-child(40) , #profile-grid .card-wrap:nth-child(40) .result-card'); await pg.waitForTimeout(400);
    const opened = await pg.evaluate(() => ({ n: document.querySelectorAll('#feed .short-slide').length, id: currentSlide && currentSlide.dataset.id, want: document.querySelectorAll('#profile-grid .result-card')[39].dataset.id }));
    check('プロフィールから開くと、押した動画から始まり、画面は前後の分だけ作る（全部は作らない）', opened.id === opened.want && opened.n <= 12, JSON.stringify(opened));
    await pg.evaluate(() => { document.getElementById('study-nudge').classList.remove('show'); window.openStudyNudge = () => {}; });
    for (let i = 0; i < 60; i++) { await pg.evaluate(() => { const f = document.getElementById('feed'); f.scrollBy(0, f.clientHeight); }); await pg.waitForTimeout(60); }
    await pg.waitForTimeout(300);
    check('下にスワイプしていくと、まだ並べていない分も含めて最後まで順番に見られる', await pg.evaluate(() => currentSlide.dataset.id === ownPosts()[ownPosts().length - 1].id));
    await pg.evaluate(() => { const want = ownPosts()[39].id; openPostList(ownPosts().map(v => v.id), want, 'あなたの投稿', 'profile'); });
    await pg.waitForTimeout(300);
    for (let i = 0; i < 10; i++) { await pg.evaluate(() => { const f = document.getElementById('feed'); f.scrollBy(0, -f.clientHeight); }); await pg.waitForTimeout(250); }
    await pg.waitForTimeout(400);
    const up = await pg.evaluate(() => ({ id: currentSlide.dataset.id, want: ownPosts()[29].id, inView: Math.abs(currentSlide.offsetTop - document.getElementById('feed').scrollTop) < 2 }));
    check('上にスワイプしても、前の投稿へ順番に戻れる', up.id === up.want && up.inView, JSON.stringify(up));
    await pg.click('#feed-list-back'); await pg.waitForTimeout(300);
    await pg.click('.screen.active [data-nav="home"]'); await pg.waitForTimeout(300);
    // フィード：何本見ても、見終わった動画は上に5本だけ残す（画面の部品がたまって重くならないように）
    await pg.evaluate(() => renderFeed()); await pg.waitForTimeout(200);
    await pg.evaluate(() => { document.getElementById('study-nudge').remove(); window.openStudyNudge = () => {}; });
    const seen = [];
    for (let i = 0; i < 25; i++) {
      await pg.evaluate(() => { const f = document.getElementById('feed'); f.scrollBy(0, f.clientHeight); });
      await pg.waitForTimeout(80);
      seen.push(await pg.evaluate(() => currentSlide && currentSlide.dataset.id));
    }
    await pg.waitForTimeout(500);
    const after = await pg.evaluate(() => {
      const slides = [...document.querySelectorAll('#feed .short-slide')];
      const f = document.getElementById('feed');
      return { count: slides.length, index: slides.indexOf(currentSlide), id: currentSlide.dataset.id, inView: Math.abs(currentSlide.offsetTop - f.scrollTop) < 2 };
    });
    check('見終わった動画は上に5本だけ残して片づける', after.index === 5 && after.count < 20, JSON.stringify(after));
    check('片づけても、今の動画がそのまま映っている', after.inView && after.id === seen[seen.length - 1], JSON.stringify(after));
    await pg.evaluate(() => { const f = document.getElementById('feed'); f.scrollBy(0, f.clientHeight); }); await pg.waitForTimeout(300);
    check('片づけたあとも、続けて次の動画へ進める', await pg.evaluate(() => [...document.querySelectorAll('#feed .short-slide')].indexOf(currentSlide) === 6));
    await pg.evaluate(() => { const f = document.getElementById('feed'); f.scrollBy(0, -f.clientHeight); }); await pg.waitForTimeout(300);
    check('少し前の動画には戻れる', await pg.evaluate(() => [...document.querySelectorAll('#feed .short-slide')].indexOf(currentSlide) === 5));
    check('エラーなし（動画が多いとき）', !errs.length, errs.join(' / '));
    await ctx.close();
  }

  // ========== まだ記録がない人への「まずは5分だけ」 ==========
  state.section = 'はじめての5分';
  {
    const scrollTo = (pg, k) => pg.evaluate(k => { const s = document.querySelectorAll('#feed .short-slide')[k]; document.getElementById('feed').scrollTo({ top: s.offsetTop }); }, k).then(() => pg.waitForTimeout(250));
    const f1 = await openApp(browser, { name: 'はじめ' });
    const fp = f1.page;
    await fp.evaluate(() => localStorage.setItem('zonenow_reminder_asked', '1'));
    for (let k = 1; k <= 4; k++) await scrollTo(fp, k);
    check('4本目まではまだ出ない', !(await fp.$eval('#study-nudge', el => el.classList.contains('show'))));
    await scrollTo(fp, 5);
    check('記録がないまま5本見たら「まずは5分だけ」', await fp.$eval('#study-nudge', el => el.classList.contains('show')) && (await fp.textContent('#nudge-title')).includes('5分だけ'));
    check('はじめての記録でガチャ1回プレゼントと伝える', (await fp.textContent('#nudge-perk')).includes('プレゼント') && await fp.isVisible('#nudge-perk'));
    check('ボタンは「5分だけやってみる」', (await fp.textContent('#nudge-start')) === '5分だけやってみる');
    await fp.click('#nudge-start'); await fp.waitForTimeout(200);
    check('押すとタイマーが動き、記録の画面へ', (await active(fp)) === 'record-screen' && (await fp.textContent('#timer-toggle')) === '一時停止');
    check('教科を選ぶよう伝える', (await toast(fp)).includes('教科を選んで'));
    check('「まずは5分」から始めると、5分を目標にする', await fp.evaluate(() => timerState.targetMin === 5) && (await fp.textContent('#timer-target')).includes('5分まで'));
    await fp.click('#timer-subject-chips .chip[data-id="math"]');
    await fp.evaluate(() => { timerState.startedAt = Date.now() - 6 * 60 * 1000; saveTimer(); });
    const spinsBefore = await fp.evaluate(() => loadGacha().spins);
    await fp.click('#timer-finish'); await fp.waitForTimeout(200);
    check('はじめてのタイマーの記録で、ガチャがいつもより1回多くもらえる（5分→1回＋ごほうび1回）', (await fp.evaluate(() => loadGacha().spins)) === spinsBefore + 2 && (await toast(fp)).includes('ガチャ2回分'), await toast(fp));
    await fp.click('#timer-toggle'); await fp.evaluate(() => { timerState.startedAt = Date.now() - 6 * 60 * 1000; saveTimer(); });
    await fp.click('#timer-finish'); await fp.waitForTimeout(200);
    check('ごほうびは1回だけ（2回目はふつう）', (await fp.evaluate(() => loadGacha().spins)) === spinsBefore + 3);
    await fp.reload(); await fp.waitForTimeout(400);
    await fp.evaluate(() => { localStorage.removeItem('zonenow_study_log'); });
    for (let k = 1; k <= 6; k++) await scrollTo(fp, k);
    check('「まずは5分だけ」は1回しか出さない', !(await fp.$eval('#study-nudge', el => el.classList.contains('show'))));
    check('エラーなし（はじめての5分）', !f1.errors.length, f1.errors.join(' / '));
    await f1.context.close();
    // もう記録がある人には出さない
    const f2 = await openApp(browser, { name: 'きろく', log: [entry('x1', 'math', 20, 1)] });
    await f2.page.evaluate(() => localStorage.setItem('zonenow_reminder_asked', '1'));
    for (let k = 1; k <= 6; k++) await scrollTo(f2.page, k);
    check('もう記録がある人には出さない', !(await f2.page.$eval('#study-nudge', el => el.classList.contains('show'))));
    await f2.context.close();
  }

  // ========== 利用規約（前から使っている人には、開いたときに一度だけ同意を求める） ==========
  state.section = '利用規約';
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await ctx.addInitScript(() => {
      if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('zonenow_profile', JSON.stringify({ name: 'まえから', grade: 'high1', createdAt: 1 })); }
      window.open = url => { window.__opened = url; return null; };
    });
    const tp = await ctx.newPage();
    const errs = [];
    tp.on('pageerror', e => errs.push(e.message));
    await tp.goto(APP_URL + '?termsTest=1'); await tp.waitForTimeout(1500);
    check('規約に同意していない人には、開いたときに同意を求める', await tp.$eval('#confirm-dialog', el => el.classList.contains('show')) && (await tp.textContent('#confirm-message')).includes('利用規約') && (await tp.textContent('#confirm-ok')) === '同意する');
    await tp.click('#confirm-cancel'); await tp.waitForTimeout(150);
    check('「規約を読む」で規約のページを開く（同意はまだ）', (await tp.evaluate(() => window.__opened || '')).endsWith('terms.html') && !(await tp.evaluate(() => termsAgreed())));
    await tp.goto(APP_URL + '?termsTest=1'); await tp.waitForTimeout(1500);
    check('次に開いたとき、もう一度聞く', await tp.$eval('#confirm-dialog', el => el.classList.contains('show')));
    await tp.click('#confirm-ok'); await tp.waitForTimeout(150);
    await tp.goto(APP_URL + '?termsTest=1'); await tp.waitForTimeout(1500);
    check('同意したら、もう聞かない', await tp.evaluate(() => termsAgreed()) && !(await tp.$eval('#confirm-dialog', el => el.classList.contains('show'))));
    check('設定から利用規約を読める・問い合わせ先がある', (await tp.getAttribute('#settings-screen .terms-link', 'href')).endsWith('terms.html') && (await tp.textContent('#settings-screen')).includes('zonenow2026@gmail.com'));
    check('エラーなし（利用規約）', !errs.length, errs.join(' / '));
    await ctx.close();
  }

  // ========== 止め忘れで長く動いたタイマー ==========
  state.section = '長すぎる記録';
  {
    const t = await openApp(browser, { name: 'わすれ' });
    const tp = t.page;
    await tp.evaluate(() => localStorage.setItem('zonenow_reminder_asked', '1'));
    await nav(tp, 'record');
    await tp.click('#timer-subject-chips .chip[data-id="english"]');
    const startLong = hours => tp.evaluate(h => { timerState.startedAt = Date.now() - h * 3600 * 1000; timerState.accumulatedMs = 0; saveTimer(); renderTimer(); }, hours);
    const logSeconds = () => tp.evaluate(() => JSON.parse(localStorage.getItem('zonenow_study_log') || '[]').map(e => e.seconds));
    await startLong(19);
    await tp.click('#timer-finish'); await tp.waitForTimeout(150);
    check('3時間を超えると、そのまま記録せずに確かめる', await tp.isVisible('#confirm-input') && (await tp.textContent('#confirm-message')).includes('19時間') && (await logSeconds()).length === 0);
    await tp.click('#confirm-cancel'); await tp.waitForTimeout(150);
    check('「やめる」なら記録せず、タイマーはそのまま', (await logSeconds()).length === 0 && await tp.evaluate(() => !!timerState.startedAt));
    await tp.click('#timer-finish'); await tp.waitForTimeout(150);
    await tp.fill('#confirm-input', '99999'); await tp.click('#confirm-ok'); await tp.waitForTimeout(150);
    check('動いていた時間より長い数字は受け付けない', (await logSeconds()).length === 0 && (await toast(tp)).includes('分の数字'));
    await tp.click('#timer-finish'); await tp.waitForTimeout(150);
    await tp.fill('#confirm-input', '90'); await tp.click('#confirm-ok'); await tp.waitForTimeout(200);
    check('入れた時間（90分）で記録する', JSON.stringify(await logSeconds()) === '[5400]', JSON.stringify(await logSeconds()));
    check('記録したらタイマーは止まる', await tp.evaluate(() => !timerState.startedAt && !timerState.accumulatedMs));
    await startLong(2);
    await tp.click('#timer-finish'); await tp.waitForTimeout(200);
    check('3時間以内なら、確かめずにそのまま記録する', (await logSeconds()).length === 2 && (await logSeconds())[1] >= 7200 && !(await tp.isVisible('#confirm-dialog.show')));
    // おかえり（アプリに戻ってきたとき）からでも同じく確かめる
    await startLong(12);
    await tp.evaluate(() => { askToFinishTimer(); }); await tp.waitForTimeout(150);
    await tp.click('#confirm-ok'); await tp.waitForTimeout(150);
    check('おかえりから記録するときも、長ければ確かめる', await tp.isVisible('#confirm-input') && (await tp.textContent('#confirm-message')).includes('12時間'));
    await tp.fill('#confirm-input', '45'); await tp.click('#confirm-ok'); await tp.waitForTimeout(200);
    check('おかえりからも入れた時間で記録する', (await logSeconds())[2] === 2700, JSON.stringify(await logSeconds()));
    await tp.evaluate(() => { confirmDialog('ふつうの確認'); }); await tp.waitForTimeout(50);
    check('ふつうの確認では入力欄を出さない', !(await tp.isVisible('#confirm-input')));
    await tp.click('#confirm-cancel');
    check('エラーなし（長すぎる記録）', !t.errors.length, t.errors.join(' / '));
    await t.context.close();
  }

  // ========== 動画の出だしを速くする ==========
  state.section = '動画の出だし';
  {
    const v = await openApp(browser, { name: 'ハヤ' });
    const r = await v.page.evaluate(async () => {
      const buf = await (await fetch('/tests/assets/moov-at-end.mp4')).arrayBuffer();
      const order = b => mp4Boxes(new DataView(b), 0, b.byteLength).map(x => x.type).filter(t => t === 'moov' || t === 'mdat').join(',');
      const out = fastStartMp4(buf.slice(0));
      const blob = await fastStartVideo(new Blob([buf], { type: 'video/mp4' }));
      const photo = new Blob([buf], { type: 'image/jpeg' });
      return { before: order(buf), after: out && order(out), same: out && out.byteLength === buf.byteLength, again: out && fastStartMp4(out.slice(0)), blobType: blob.type, blobAfter: order(await blob.arrayBuffer()), photoSame: (await fastStartVideo(photo)) === photo, broken: (await fastStartVideo(new Blob([new Uint8Array([0, 0, 0, 99, 1, 2])], { type: 'video/mp4' }))).size };
    });
    check('目次が最後にある動画は、投稿するときに目次を先頭へ移す（大きさは同じ）', r.before === 'mdat,moov' && r.after === 'moov,mdat' && r.same, JSON.stringify(r));
    check('もう先頭にある動画は、そのまま', r.again === null);
    check('投稿用のファイルとしても、形式はそのままで目次が先頭', r.blobType === 'video/mp4' && r.blobAfter === 'moov,mdat');
    check('動画以外や、読めないファイルは、そのまま送る', r.photoSame && r.broken === 6);
    const msg = await v.page.evaluate(() => {
      [300, 500, 1500, 400, 2000, 350].forEach(recordVideoStart); recordVideoStart(null);
      videoPerf.stalls = 2;
      [600, 700, 800].forEach(recordVideoStart);
      return usageSession.events.find(e => e.includes('動画の出だし'));
    });
    check('動画の出だしの速さを、10本ごとにまとめて利用ログに残す', !!msg && msg.includes('10本') && msg.includes('ふつう0.6秒') && msg.includes('1秒以上2本') && msg.includes('始まる前にスワイプ1本') && msg.includes('途中で止まった2回'), msg);
    // 途中で止まったままの動画は、読み込み中を出してから、同じ場所から読み直す（2回まで）
    const stall = await v.page.evaluate(() => {
      const slide = document.createElement('div'); slide.className = 'is-active';
      const sets = [], hooks = {};
      const fake = { paused: false, ended: false, currentTime: 7, buffered: { length: 0 }, dataset: { src: 'https://x/a.mp4' }, play: async () => {}, addEventListener: (n, f) => { hooks[n] = f; }, set src(u) { sets.push(u); }, removeEventListener() {}, pause() {}, playbackRate: 1 };
      slide.querySelector = sel => (sel === 'video' ? fake : null);
      const keep = currentSlide; const rate = window.applyPlaybackRate; window.applyPlaybackRate = () => {};
      currentSlide = slide;
      const later = ms => { stallState.movedAt -= ms; stallState.dataAt -= ms; checkVideoStall(); };
      checkVideoStall(); checkVideoStall();
      later(2000); const shown = slide.classList.contains('is-loading') && sets.length === 0;
      later(9000); fake.currentTime = 0; hooks.loadedmetadata(); const back = sets.length === 1 && sets[0] === fake.dataset.src && fake.currentTime === 7;
      later(9000); later(9000); later(9000); const max = sets.length === 2;
      slide.classList.add('is-paused'); later(20000); const quiet = sets.length === 2;
      currentSlide = keep; window.applyPlaybackRate = rate;
      return { shown, back, max, quiet };
    });
    check('動画が止まったら読み込み中を出し、長く止まれば同じ場所から読み直す（2回まで）', stall.shown && stall.back && stall.max && stall.quiet, JSON.stringify(stall));
    // iPhoneに自動再生を止められたとき
    const auto = await v.page.evaluate(async () => {
      const tick = () => new Promise(r => setTimeout(r, 30));
      const make = allow => {
        const slide = createSlide({ ...VIDEOS[0], id: 'auto' + Math.random(), short: '/tests/assets/sample.webm', mediaType: 'video', musicId: null }); feedEl.appendChild(slide);
        const real = slide.querySelector('video'); let paused = true, muted = true; const log = [];
        Object.defineProperties(real, { paused: { get: () => paused }, ended: { get: () => false }, muted: { get: () => muted, set: x => { muted = x; } } });
        real.play = async () => { log.push(muted ? 'muted' : 'sound'); if (!allow(muted)) throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); paused = false; };
        real.pause = () => { paused = true; };
        return { slide, real, log, stop: () => { paused = true; } };
      };
      const keep = currentSlide, audible = currentAudibleState; currentAudibleState = true; if (keep) deactivateSlide(keep);
      currentSlide = null; await new Promise(r => setTimeout(r, 200)); soundBlocked = false; // 前の動画の「音つきで流せない」を引き継がない
      const use = async m => { currentSlide = m.slide; activateSlide(m.slide); await tick(); };
      const done = m => { deactivateSlide(m.slide); m.slide.remove(); };
      const o = {};
      const a = make(() => true); await use(a); a.stop(); checkVideoStall(); await tick();
      o.resumes = !a.real.paused && !a.real.muted && !a.slide.classList.contains('is-paused');
      a.stop(); togglePause(a.slide); await tick(); o.oneTap = !a.real.paused && !a.slide.classList.contains('is-paused');
      togglePause(a.slide); o.normalPause = a.real.paused && a.slide.classList.contains('is-paused'); done(a);
      let blocked = true;
      const b = make(m => m || !blocked); await use(b); b.stop(); checkVideoStall(); await tick(); await tick();
      o.silent = !b.real.paused && b.real.muted && soundBlocked;
      blocked = false; b.slide.querySelector('[data-role="mute"]').click(); o.soundBack = !b.real.muted && !soundBlocked && currentAudibleState;
      soundBlocked = true; applySlideAudio(b.slide); b.slide.querySelector('.caption-text').click(); await new Promise(r => setTimeout(r, DOUBLE_TAP_MS + 80));
      o.tapKeepsPlaying = !b.real.muted && !b.real.paused && !b.slide.classList.contains('is-paused'); done(b);
      // タップのときに用意した部品を、次のスライドで使う（中身の設定は同じ）
      const ready = soundReady[0], left = soundReady.length; const nextSlide = createSlide({ ...VIDEOS[0], id: 'ready', short: '/tests/assets/sample.webm', mediaType: 'video', musicId: null });
      const nv = nextSlide.querySelector('video'); o.readyUsed = left === SOUND_READY_MAX && nv === ready && soundReady.length === left - 1 && nv.muted && nv.dataset.src === '/tests/assets/sample.webm' && nv.getAttribute('src') === '/tests/assets/sample.webm' && nextSlide.querySelectorAll('video').length === 1;
      let low = true;
      const c = make(() => !low); await use(c); await tick(); checkVideoStall(); await tick();
      const n = c.log.length; checkVideoStall(); checkVideoStall(); await tick();
      o.showsPlay = c.slide.classList.contains('is-paused') && c.log.length === n;
      low = false; togglePause(c.slide); await tick(); o.lowPowerTap = !c.real.paused && !c.slide.classList.contains('is-paused'); done(c);
      soundBlocked = false; currentAudibleState = audible; currentSlide = keep; if (keep) activateSlide(keep);
      return o;
    });
    check('黙って止められた動画は、自動で流し直す', auto.resumes, JSON.stringify(auto));
    check('止まっていた動画は、1回のタップで流れる。流れている動画のタップは一時停止', auto.oneTap && auto.normalPause, JSON.stringify(auto));
    check('音つきで流せないときは音なしで流し、タップで音が戻る', auto.silent && auto.soundBack, JSON.stringify(auto));
    check('音を戻すタップでは、一時停止にならない', auto.tapKeepsPlaying, JSON.stringify(auto));
    check('タップしたあとの新しい動画は、音つきで流せる部品を使う', auto.readyUsed, JSON.stringify(auto));
    check('省電力モードなどで流せないときは▶を出し、1回のタップで流れる', auto.showsPlay && auto.lowPowerTap, JSON.stringify(auto));
    const bps = await v.page.evaluate(() => ({ short: compressVideoBps(30), max: (compressVideoBps(180) + COMPRESS_AUDIO_BPS) * 180 / 8 / 1048576, unknown: compressVideoBps(Infinity) }));
    check('投稿の画質：映像1.8Mbps。3分の動画でも上限の50MBに収まる', bps.short === 1800000 && bps.max < 46 && bps.unknown === 1800000, JSON.stringify(bps));
    // AIの答えに混ざった数式の記号やMarkdownを、ふつうの文字に直す
    const ai = await v.page.evaluate(cases => cases.map(([i, o]) => [i, o, plainAiText(i)]).filter(([, o, r]) => r !== o || plainAiText(r) !== r), [
      ['\\(x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}\\)', 'x = (-b ± √(b²-4ac))/(2a)'], ['$2x + 3 = 11$ を解く', '2x + 3 = 11 を解く'],
      ['\\frac{1}{2} \\times 10 \\div 5', '1/2 × 10 ÷ 5'], ['\\sqrt{2x} と 2\\sqrt{3}', '√(2x) と 2√3'], ['\\frac{1}{2\\sqrt{3}}', '1/(2√3)'],
      ['x^{2} + a_{n+1}', 'x² + aₙ₊₁'], ['90^\\circ', '90°'], ['\\text{面積} = 6 \\text{cm}^2', '面積 = 6 cm²'],
      ['### 解き方\n- **両辺**から3を引く', '解き方\n・両辺から3を引く'], ['|x|1|\n|---|---|\n|y|3|', 'x　1\ny　3'],
      ['x² と 3/4、(^_^) 3*4 5-2 $5', 'x² と 3/4、(^_^) 3*4 5-2 $5'], ['-5 を足す', '-5 を足す'],
    ]);
    check('AIの答えの \\frac や $ や ** を、ふつうの文字に直す（ふつうの文は変えない）', ai.length === 0, JSON.stringify(ai));
    const writing = await v.page.evaluate(() => { const w = '答えは \\frac{1}{2} です。**大事**'; return [...w].map((_, n) => plainAiText(w.slice(0, n + 1), true)).filter(x => /[\\{}*]/.test(x)); });
    check('AIが書いている途中も、書きかけの記号を見せない', writing.length === 0, JSON.stringify(writing));
    // スワイプが止まりきるまでに「画面に入った」が何度か届いても、動画は1回だけ最初から始める
    const starts = await v.page.evaluate(async () => {
      const counts = {};
      const orig = window.activateSlide;
      window.activateSlide = slide => { counts[slide.dataset.id] = (counts[slide.dataset.id] || 0) + 1; return orig(slide); };
      const feed = document.getElementById('feed');
      const s = feed.querySelectorAll('.short-slide')[1];
      feed.style.scrollSnapType = 'none'; // 指で押さえたまま途中で止めている状態を作る
      // ゆっくり止まるスワイプ：60%見えた所 → 80% → ぴったり
      for (const r of [0.62, 0.8, 0.95, 1]) { feed.scrollTo({ top: s.offsetTop - s.offsetHeight * (1 - r) }); await new Promise(f => setTimeout(f, 120)); }
      await new Promise(f => setTimeout(f, 300));
      window.activateSlide = orig;
      feed.style.scrollSnapType = '';
      return { n: counts[s.dataset.id] || 0, active: s.classList.contains('is-active') };
    });
    check('スワイプが止まるまでの間に、動画が最初に戻らない（始めるのは1回だけ）', starts.n === 1 && starts.active, JSON.stringify(starts));
    check('エラーなし', !v.errors.length, v.errors.join(' / '));
    await v.context.close();
  }

  // ========== 写真の読み込み ==========
  state.section = '写真の読み込み';
  {
    const w = await openApp(browser, { name: 'シャシン' });
    const png = require('fs').readFileSync(require('path').join(__dirname, 'assets', 'p1.png'));
    const asked = []; let failing = {}, gate = null;
    await w.context.route('https://photos.test/**', async route => {
      const n = new URL(route.request().url()).pathname.slice(1); asked.push(n);
      if (gate && n === gate.n) await gate.wait;
      if (failing[n] > 0) { failing[n]--; return route.abort(); }
      return route.fulfill({ status: 200, contentType: 'image/png', body: png });
    });
    const until = async f => { for (let i = 0; i < 80; i++) { if (await f()) return true; await w.page.waitForTimeout(100); } return false; };
    const states = () => w.page.evaluate(() => [...document.querySelectorAll('#feed .short-slide')].map(s => [...s.querySelectorAll('.short-media-image')].map(i => i.dataset.state || '-').join(' ')));
    const shown = n => w.page.evaluate(n => getComputedStyle(document.querySelectorAll('#feed .short-slide')[0].querySelectorAll('.short-media-image')[n]).opacity, n);
    let open; gate = { n: 'a0.png', wait: new Promise(r => { open = r; }) };
    await w.page.evaluate(() => {
      const base = VIDEOS[0];
      ['a', 'b', 'c'].forEach((k, j) => VIDEOS.unshift({ ...base, id: 'ph-' + k, title: '写真' + k, mediaType: 'image', short: `https://photos.test/${k}0.png`, images: Array.from({ length: 12 }, (_, n) => `https://photos.test/${k}${n}.png`), musicId: null, cloud: false }));
      openPostList(['ph-a', 'ph-b', 'ph-c'], 'ph-a', 'テスト', 'home');
    });
    await until(() => asked.includes('a1.png'));
    await w.page.waitForTimeout(300);
    check('写真12枚の投稿が3つ並んでも、読むのは今の2枚と、次の投稿の1枚目だけ', asked.slice().sort().join() === 'a0.png,a1.png,b0.png', asked.join());
    check('届くまでは写真を見せない（途中の、下が黒い写真を出さない）', (await shown(0)) === '0');
    open(); gate = null;
    check('届いたら見せて、2枚先まで読む', await until(async () => (await states())[0].startsWith('done done done -')) && await until(async () => (await shown(0)) === '1'), JSON.stringify(await states()));
    failing = { 'a3.png': 1, 'a7.png': 99 };
    await w.page.evaluate(() => { const t = document.querySelector('#feed .photo-track'); t.scrollTo({ left: t.clientWidth * 3, behavior: 'instant' }); });
    check('読み込みに失敗しても、自動で読み直す', await until(async () => (await states())[0].split(' ')[3] === 'done') && asked.filter(n => n === 'a3.png').length === 2, JSON.stringify(await states()));
    await w.page.evaluate(() => { const t = document.querySelector('#feed .photo-track'); t.scrollTo({ left: t.clientWidth * 7, behavior: 'instant' }); });
    const failed = await until(async () => (await states())[0].split(' ')[7] === 'failed');
    const retry = await w.page.isVisible('#feed .short-slide:first-child .photo-page:nth-child(8) .photo-retry');
    check('遠い写真は手放す', (await states())[0].split(' ').slice(0, 4).every(x => x === '-'), JSON.stringify(await states()));
    failing = {};
    await w.page.click('#feed .short-slide:first-child .photo-page:nth-child(8) .photo-retry');
    check('何度も失敗したら「もう一度読み込む」を出し、押すと読める', failed && retry && await until(async () => (await states())[0].split(' ')[7] === 'done'), JSON.stringify(await states()));
    check('エラーなし', !w.errors.length, w.errors.join(' / '));
    await w.context.close();
  }

  // ========== 記念キャラ ==========
  state.section = '記念キャラ';
  {
    const m = await openApp(browser, { name: 'キネン', query: '?milestoneTest' });
    await m.page.waitForTimeout(2800); // 開いてすぐの確認（2.5秒後）が終わるまで待つ
    const first = await m.page.evaluate(() => ({ early: !!loadGacha().badges.early, dialog: document.getElementById('milestone-dialog').classList.contains('show'), text: document.getElementById('milestone-list').textContent }));
    check('2027年3月31日までに登録した人は、開いたときに「はじまりのサクラ」をもらう（お祝いが出る）', first.early && first.dialog && first.text.includes('はじまりのサクラ'), JSON.stringify(first));
    await m.page.click('#milestone-close');
    const r = await m.page.evaluate(() => {
      const day = n => dateKeyDaysAgo(n);
      const log = [];
      // タイマーで合計11時間（10日前〜1日前に毎日）＋手入力で100時間（手入力は数えない）
      for (let i = 1; i <= 10; i++) log.push({ id: 't' + i, subject: 'math', seconds: 3960, date: day(i), source: 'timer', createdAt: 1 });
      log.push({ id: 'm1', subject: 'math', seconds: 360000, date: day(30), source: 'manual', createdAt: 1 });
      saveJSON(STUDY_LOG_KEY, log);
      saveJSON(FRIENDS_KEY, Array.from({ length: 10 }, (_, i) => ({ id: 'f' + i, name: '友' + i })));
      const got = checkMilestones().map(x => x.id).sort();
      const again = checkMilestones().length;
      const notes = loadNotifications().filter(n => n.type === 'milestone').length;
      return { got, again, notes, dialog: document.getElementById('milestone-dialog').classList.contains('show'), rows: document.querySelectorAll('#milestone-list .milestone-row').length };
    });
    check('タイマー10時間・10日連続・友達10人で、記念キャラを3体もらう（手入力の時間は数えない）', JSON.stringify(r.got) === JSON.stringify(['friends10', 'hours10', 'streak10']), JSON.stringify(r));
    check('一度に何体もらっても、お祝いは1回にまとめて出す', r.dialog && r.rows === 3);
    check('もう一度確かめても、同じキャラは2回もらわない（通知も1回ずつ）', r.again === 0 && r.notes === 4, JSON.stringify(r));
    await m.page.click('#milestone-see'); await m.page.waitForTimeout(300);
    const book = await m.page.evaluate(() => ({
      screen: document.querySelector('.screen.active').id,
      summary: document.getElementById('milestone-summary').textContent,
      owned: [...document.querySelectorAll('#milestone-grid .milestone-item:not(.is-unowned) .gacha-item-name')].map(e => e.textContent),
      rest: document.querySelector('#milestone-grid [data-milestone-id="hours50"]').textContent,
      friendsRest: document.querySelector('#milestone-grid [data-milestone-id="friends50"]').textContent,
      celebrate: loadGacha().celebrate.length,
    }));
    check('「図鑑で見る」で、記念キャラの図鑑を開く（もらった4体に名前が出る）', book.screen === 'gacha-screen' && book.summary === '4 / 14 体 もらいました' && book.owned.length === 4 && book.celebrate === 0, JSON.stringify(book));
    check('まだのキャラは、条件とあとどれくらいかを出す', book.rest.includes('タイマーで合計50時間勉強') && book.rest.includes('あと39時間') && book.friendsRest.includes('あと40人'), JSON.stringify(book));
    const post = await m.page.evaluate(() => {
      VIDEOS.unshift({ ...VIDEOS[0], id: 'my-video', own: true, mediaType: 'video', cloud: false });
      return checkMilestones().map(x => x.id);
    });
    check('動画を投稿すると「はっしんオウム」をもらう', JSON.stringify(post) === '["post"]', JSON.stringify(post));
    const inv = await m.page.evaluate(() => { saveJSON(INVITED_BY_LINK_KEY, true); return checkMilestones().map(x => x.id); });
    check('招待リンクで友達になると「てがみのハト」をもらう', JSON.stringify(inv) === '["invite"]', JSON.stringify(inv));
    const late = await m.page.evaluate(() => { const g = loadGacha(); delete g.badges.early; saveGacha(g); saveJSON(PROFILE_KEY, { ...loadProfile(), createdAt: new Date('2027-04-01T00:00:00+09:00').getTime() }); return checkMilestones().map(x => x.id); });
    check('2027年4月1日より後に登録した人は、サクラはもらえない', JSON.stringify(late) === '[]', JSON.stringify(late));
    check('エラーなし', !m.errors.length, m.errors.join(' / '));
    await m.context.close();
  }

  // ========== 好みに合わせた・飽きない並び ==========
  state.section = 'おすすめの並び';
  {
    const g = await openApp(browser, { name: 'コノミ' });
    const r = await g.page.evaluate(() => {
      const base = VIDEOS.find(v => kindOf(v) === 'lesson');
      const make = (kind, i, creator) => ({ ...base, id: `pk-${kind}-${i}`, kind, subject: kind === 'vlog' ? '' : 'math', creator: creator || `${kind}の人${i}`, cloud: false });
      const vlogs = Array.from({ length: 30 }, (_, i) => make('vlog', i));
      const others = ['lesson', 'problem', 'method', 'trivia', 'motivation'].flatMap(k => Array.from({ length: 4 }, (_, i) => make(k, i)));
      const before0 = interestWeight(vlogs[0]);
      for (let i = 0; i < 6; i++) learnInterest(vlogs[i], INTEREST.complete);
      learnInterest(vlogs[0], INTEREST.like);
      const liked = interestWeight(vlogs[0]), other = interestWeight(others[0]);
      // Vlogが好きな人でも、10本の中にほかの種類が混ざり、同じ種類が3本続かない
      const runs = [], kinds = [];
      for (let t = 0; t < 30; t++) {
        const ordered = pickWeighted([...vlogs, ...others], 50, v => interestWeight(v));
        const batch = arrangeForVariety(ordered, 10, []);
        const ks = batch.map(kindOf); kinds.push(ks);
        let run = 1, maxRun = 1; for (let i = 1; i < ks.length; i++) { run = ks[i] === ks[i - 1] ? run + 1 : 1; maxRun = Math.max(maxRun, run); }
        runs.push(maxRun);
      }
      const vlogShare = kinds.flat().filter(k => k === 'vlog').length / kinds.flat().length;
      // 同じ人の動画は続けない
      const same = Array.from({ length: 10 }, (_, i) => make('lesson', 100 + i, 'おなじ先生'));
      const mixed = arrangeForVariety([...same, ...others.slice(0, 10)], 10, []);
      let sameRow = false; for (let i = 1; i < mixed.length; i++) if (mixed[i].creator === mixed[i - 1].creator) sameRow = true;
      // 動画が1種類しかないときも止まらない
      const only = arrangeForVariety(vlogs.slice(0, 10), 10, []).length;
      // すぐ飛ばすと、その種類は少し出にくくなる
      const t0 = interestWeight(others[4]);
      for (let i = 0; i < 5; i++) learnInterest(others[4], INTEREST.quickSkip);
      const skipped = interestWeight(others[4]);
      return { before0, liked, other, maxRun: Math.max(...runs), vlogShare, sameRow, only, t0, skipped, saved: !!localStorage.getItem('zonenow_interest') };
    });
    check('よく最後まで見る・いいねする種類は、出やすくなる', r.liked > r.before0 && r.liked > r.other && r.saved, JSON.stringify(r));
    check('好きな種類が多めに出るが、ほかの種類も必ず混ざる（同じ種類は3本続かない）', r.maxRun <= 2 && r.vlogShare >= 0.3 && r.vlogShare <= 0.45, JSON.stringify(r));
    check('同じ人の動画は2本続けない', !r.sameRow);
    check('動画が1種類しかないときも、ちゃんと並べる', r.only === 10);
    check('すぐ飛ばす種類は、少し出にくくなる', r.skipped < r.t0, JSON.stringify(r));
    check('エラーなし', !g.errors.length, g.errors.join(' / '));
    await g.context.close();
  }

  // ========== iPhoneでホーム画面追加の案内 ==========
  state.section = 'iPhoneの案内';
  const iphoneUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
  const d = await openApp(browser, { name: 'アイ', ua: iphoneUa });
  const bannerShown = () => d.page.$eval('#install-banner', el => el.classList.contains('show'));
  const swipe = k => d.page.evaluate(k => { const s = document.querySelectorAll('#feed .short-slide')[k]; document.getElementById('feed').scrollTo({ top: s.offsetTop }); }, k).then(() => d.page.waitForTimeout(250));
  check('開いてすぐには出さない（まだ使うか決めていないので）', !(await bannerShown()));
  for (let k = 1; k <= 3; k++) await swipe(k);
  check('動画を3本見たら、iPhoneのWeb版ではApp Storeのアプリ版を案内', await bannerShown() && (await d.page.textContent('#install-banner')).includes('App Store') && (await d.page.textContent('#install-btn')) === '入手' && await d.page.isVisible('#install-btn'));
  check('案内にはアプリのアイコンを出す', await d.page.$eval('#install-banner .ib-icon', el => el.tagName === 'IMG' && el.naturalWidth > 0));
  check('SafariのスマートバナーでもApp Storeを案内する', await d.page.$eval('meta[name="apple-itunes-app"]', m => m.content === 'app-id=6830168140'));
  await d.page.evaluate(() => { window.open = url => { window.__opened = url; return null; }; });
  await d.page.click('#install-btn');
  check('「入手」でApp Storeのページを開く', (await d.page.evaluate(() => window.__opened)) === 'https://apps.apple.com/jp/app/id6830168140');
  check('設定にもApp Storeのリンク', await d.page.$eval('#settings-install-section .app-store-link', a => a.href === 'https://apps.apple.com/jp/app/id6830168140'));
  await d.page.reload(); await d.page.waitForTimeout(300);
  for (let k = 1; k <= 4; k++) await swipe(k);
  check('一度押したら（閉じたら）もう出さない', !(await bannerShown()));
  await d.context.close();
  const e = await openApp(browser, { name: 'アン' });
  check('iPhone以外では出さない', !(await e.page.$eval('#install-banner', el => el.classList.contains('show'))));
  await e.context.close();

  report();
  await browser.close();
  server.close();
})();
