// iPhoneアプリ（Capacitor）の中で動いたときのテスト（実行：npm test）
// 本物のiPhoneアプリの代わりに、Capacitor があるふり（window.Capacitor）をして確かめる
const { APP_URL, startServer, launchBrowser, createChecker } = require('./helpers');
const { check, state, report } = createChecker();

const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';

async function open(browser, native, { reminderAsked = true, platform = 'ios' } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(({ native, reminderAsked, platform }) => {
    window.confirm = () => false;
    if (native) {
      window.__haptics = [];
      // 端末の中の通知（勉強リマインド）：予約・取り消し・許可を記録する。__permission で許可するかを変えられる
      window.__ln = { scheduled: [], cancelled: 0, listeners: {}, permission: 'granted', asked: 0 };
      const LocalNotifications = {
        checkPermissions: async () => ({ display: window.__ln.asked ? window.__ln.permission : 'prompt' }),
        requestPermissions: async () => { window.__ln.asked++; return { display: window.__ln.permission }; },
        schedule: async o => { window.__ln.scheduled = o.notifications; },
        cancel: async () => { window.__ln.cancelled++; window.__ln.scheduled = []; },
        addListener: (name, fn) => { window.__ln.listeners[name] = fn; },
      };
      // Android の「戻る」ボタン（App プラグイン）：登録された処理と、アプリを裏に回した回数を記録する
      window.__app = { listeners: {}, minimized: 0 };
      const App = { addListener: (name, fn) => { window.__app.listeners[name] = fn; }, minimizeApp: async () => { window.__app.minimized++; } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: { Haptics: { impact: async o => { window.__haptics.push(o.style); } }, LocalNotifications, App } };
      // iPhone の音の種類の設定（Audio Session API）があるふり
      Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { type: 'auto' } });
    }
    localStorage.setItem('zonenow_profile', JSON.stringify({ name: 'テスト', grade: 'junior2', createdAt: 1 }));
    // 勉強リマインドのおすすめ（開いたときに一度だけ出る）は、別のところで確かめる
    if (reminderAsked && !sessionStorage.getItem('reminderSeeded')) { sessionStorage.setItem('reminderSeeded', '1'); localStorage.setItem('zonenow_reminder_asked', 'true'); }
  }, { native, reminderAsked, platform });
  await page.goto(APP_URL);
  await page.waitForTimeout(700);
  return { context, page, errors };
}

(async () => {
  const server = await startServer();
  const browser = await launchBrowser();

  state.section = 'iPhoneアプリの中';
  const app = await open(browser, true);
  const p = app.page;
  check('アプリでは、音つきで流すための準備はいらない（タップなしで流せる設定）', await p.evaluate(() => { document.body.click(); return SOUND_READY_MAX === 0 && soundReady.length === 0; }));
  // 1.1.0 では、アプリでも動画の音が消えることがあった
  const sound = await p.evaluate(async () => {
    const tick = () => new Promise(r => setTimeout(r, 30));
    const keep = currentSlide; if (keep) deactivateSlide(keep); currentSlide = null; await tick();
    const slide = createSlide({ ...VIDEOS[0], id: 'native-sound', short: '/tests/assets/sample.webm', mediaType: 'video', musicId: null }); feedEl.appendChild(slide);
    const v = slide.querySelector('video'); let paused = true, muted = true, ok = false, n = 0;
    Object.defineProperties(v, { paused: { get: () => paused }, ended: { get: () => false }, muted: { get: () => muted, set: x => { muted = x; } } });
    v.play = async () => { n++; if (!ok) throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); paused = false; }; v.pause = () => { paused = true; };
    currentSlide = slide; activateSlide(slide); await tick();
    const first = { muted, blocked: soundBlocked, pausedShown: slide.classList.contains('is-paused') };
    ok = true; checkVideoStall(); await tick(); const second = { playing: !paused, muted };
    ok = false; paused = true; for (let i = 0; i < 6; i++) { checkVideoStall(); await tick(); }
    const gaveUp = slide.classList.contains('is-paused'); ok = true; togglePause(slide); await tick(); const tap = { playing: !paused, muted };
    deactivateSlide(slide); slide.remove(); currentSlide = keep; if (keep) activateSlide(keep);
    return { first, second, gaveUp, tap };
  });
  check('アプリでは、流せないときも動画の音を消さず、音つきで流し直す', !sound.first.muted && !sound.first.blocked && !sound.first.pausedShown && sound.second.playing && !sound.second.muted, JSON.stringify(sound));
  check('アプリで何度も流せないときは▶を出し、1回のタップで音つきで流れる', sound.gaveUp && sound.tap.playing && !sound.tap.muted, JSON.stringify(sound));
  check('アプリの中だと分かる', await p.evaluate(() => IS_NATIVE_APP === true));
  check('Service Workerは使わない', await p.evaluate(async () => !(await navigator.serviceWorker.getRegistration())));
  check('アプリの中では、App Storeやホーム画面に追加の案内は出さない', !(await p.$eval('#install-banner', el => el.classList.contains('show'))));
  await p.click('.screen.active [data-nav="profile"]'); await p.click('#profile-gear'); await p.waitForTimeout(200);
  check('設定の「ホーム画面に追加する方法」も出さない', !(await p.isVisible('#settings-install-section')));
  check('バージョンに「iPhoneアプリ」', (await p.textContent('#settings-version')).includes('（iPhoneアプリ）'));

  state.section = '勉強リマインド';
  check('設定に勉強リマインド（最初はオフ・時刻は選ばない）', await p.isVisible('#settings-reminder-section') && (await p.textContent('#reminder-toggle')) === 'オンにする' && !(await p.$('#settings-reminder-section input')));
  await p.click('#reminder-toggle'); await p.waitForTimeout(200);
  const plan = await p.evaluate(() => window.__ln.scheduled.map(n => ({ id: n.id, at: new Date(n.schedule.at).getTime() })));
  const inWindow = t => { const d = new Date(t); const m = d.getHours() * 60 + d.getMinutes(); return m >= 17 * 60 && m < 21 * 60; };
  const days = new Set(plan.map(n => new Date(n.at).toDateString()));
  check('オンにすると、通知を許可してもらってから、この先30日分を1日1回ずつ予約', await p.evaluate(() => window.__ln.asked === 1) && plan.length >= 29 && plan.length <= 30 && days.size === plan.length && new Set(plan.map(n => n.id)).size === plan.length, JSON.stringify(plan.slice(0, 3)));
  check('時刻はどれも17〜21時の間', plan.every(n => inWindow(n.at)));
  check('時刻は日によってばらばら', new Set(plan.map(n => { const d = new Date(n.at); return d.getHours() * 60 + d.getMinutes(); })).size > 5);
  check('もう過ぎた時刻は予約しない', plan.every(n => n.at > Date.now()));
  check('ボタンは「オフにする」に変わる', (await p.textContent('#reminder-toggle')) === 'オフにする' && (await p.textContent('#reminder-status')).includes('17〜21時'));
  await p.evaluate(() => applyReminder({ silent: true }));
  const again = await p.evaluate(() => window.__ln.scheduled.map(n => new Date(n.schedule.at).getTime()));
  check('アプリを開き直しても、決めた時刻は変わらない（同じ日に2回は来ない）', JSON.stringify(again) === JSON.stringify(plan.map(n => n.at)));
  // 今日の分を送ったあと（今日の時刻が過ぎた）に開いたとき：今日の分を別の時刻で予約し直さない
  await p.evaluate(() => { const r = JSON.parse(localStorage.getItem('zonenow_reminder')); r.plan[localDateKey()] = Date.now() - 60000; localStorage.setItem('zonenow_reminder', JSON.stringify(r)); });
  await p.evaluate(() => applyReminder({ silent: true }));
  check('今日の分が過ぎていたら、今日はもう予約しない', await p.evaluate(() => !window.__ln.scheduled.some(n => new Date(n.schedule.at).toDateString() === new Date().toDateString())));
  // 文面にその人の数字を入れる（今日と明日の分）
  const bodies = await p.evaluate(() => ({
    todayStreak: reminderBodyFor(0, { today: 0, streak: 3 }),
    todayDone: reminderBodyFor(0, { today: 600, streak: 4 }),
    tomorrowAfterDone: reminderBodyFor(1, { today: 600, streak: 4 }),
    later: reminderBodyFor(5, { today: 600, streak: 4 }),
    noStreak: reminderBodyFor(0, { today: 0, streak: 0 }),
  }));
  check('連続中で今日まだなら「連続3日がとぎれちゃう」', bodies.todayStreak.includes('連続3日がとぎれちゃう'), bodies.todayStreak);
  check('今日もう勉強したら、今日の分は送らない', bodies.todayDone === null);
  check('今日勉強したら、明日の分は「連続5日目に挑戦」', bodies.tomorrowAfterDone.includes('連続5日目'), bodies.tomorrowAfterDone);
  check('それより先の日と、連続がないときは、いつもの文面', await p.evaluate(bs => bs.every(b => REMINDER_MESSAGES.includes(b)), [bodies.later, bodies.noStreak]), JSON.stringify(bodies));
  // 記録したら予約を入れ直し、今日の分は消す
  await p.evaluate(() => { const r = JSON.parse(localStorage.getItem('zonenow_reminder')); r.plan[localDateKey()] = Math.min(Date.now() + 5 * 60000, new Date().setHours(23, 59, 0, 0)); localStorage.setItem('zonenow_reminder', JSON.stringify(r)); });
  await p.evaluate(() => applyReminder({ silent: true }));
  const todayBefore = await p.evaluate(() => window.__ln.scheduled.filter(n => new Date(n.schedule.at).toDateString() === new Date().toDateString()).length);
  await p.evaluate(() => addStudyEntry('math', '', 600, localDateKey(), 'manual'));
  await p.waitForTimeout(100);
  const todayAfter = await p.evaluate(() => window.__ln.scheduled.filter(n => new Date(n.schedule.at).toDateString() === new Date().toDateString()).length);
  check('今日勉強を記録すると、今日のリマインドは取り消す', todayBefore === 1 && todayAfter === 0, `${todayBefore}→${todayAfter}`);
  await p.click('#reminder-toggle'); await p.waitForTimeout(200);
  check('オフにすると予約を消す', await p.evaluate(() => window.__ln.scheduled.length === 0) && (await p.textContent('#reminder-toggle')) === 'オンにする');
  await p.evaluate(() => { window.__ln.permission = 'denied'; });
  await p.click('#reminder-toggle'); await p.waitForTimeout(200);
  check('通知を許可されなければ、オフのまま理由を伝える', (await p.textContent('#reminder-toggle')) === 'オンにする' && (await p.textContent('#toast')).includes('通知が許可されていません') && await p.evaluate(() => window.__ln.scheduled.length === 0));
  await p.click('#settings-back'); await p.waitForTimeout(150);
  await p.evaluate(() => window.__ln.listeners.localNotificationActionPerformed({}));
  await p.waitForTimeout(200);
  check('リマインドの通知を押して開くと、記録（タイマー）の画面', await p.$eval('.screen.active', el => el.id) === 'record-screen');
  await p.click('.screen.active [data-nav="profile"]'); await p.click('#profile-gear'); await p.waitForTimeout(200);
  await p.click('#settings-back'); await p.waitForTimeout(150);
  await p.click('.screen.active [data-nav="home"]'); await p.waitForTimeout(200);
  await p.click('#feed .short-slide:first-child [data-role="share"]');
  check('リンクを開くとその動画から再生されると伝える', (await p.textContent('#share-note')).includes('リンクを開くと'));
  check('共有のURLは capacitor:// ではなく公開ページ', await p.evaluate(() => shareUrlOf(VIDEOS[0]) === `https://ryugo201001037-wq.github.io/zo-ne-NOW/app/?v=${VIDEOS[0].id}`));
  await p.click('#share-sheet-close'); await p.waitForTimeout(150);
  await p.click('#feed .short-slide:first-child [data-role="like"]');
  check('いいねで軽く振動', await p.evaluate(() => window.__haptics.includes('LIGHT')));
  check('ボタンや文字は長押しで選択されない', await p.evaluate(() => getComputedStyle(document.body).webkitUserSelect === 'none' || getComputedStyle(document.body).userSelect === 'none'));
  check('音の種類を「再生」にする（マナーモードでもオリジナル楽曲が鳴る）', await p.evaluate(() => navigator.audioSession.type === 'playback'));
  const unlockCount = (playing, compressing) => p.evaluate(([playing, compressing]) => {
    let resumed = 0;
    const real = audioCtx, realTrack = music.track;
    audioCtx = { state: 'interrupted', resume: () => { resumed++; return Promise.resolve(); } };
    music.track = playing ? MUSIC_LIBRARY[0] : null;
    compressingCount += compressing ? 1 : 0;
    document.dispatchEvent(new Event('touchend'));
    compressingCount -= compressing ? 1 : 0;
    audioCtx = real; music.track = realTrack;
    return resumed;
  }, [playing, compressing]);
  check('楽曲を流しているとき、止まっている音は、指を離したときに鳴らせる状態に戻す', (await unlockCount(true, false)) === 1);
  check('楽曲を流していないときは、音の部品を勝手に戻さない', (await unlockCount(false, false)) === 0);
  check('動画を軽くしている間は、音の部品を勝手に戻さない（軽くする処理が止まらないように）', (await unlockCount(true, true)) === 0);
  // 「まずは5分だけ」から始めたタイマー：決めた時間になったら通知でも知らせる（通知が許可されているときだけ）
  const targetNotice = async granted => p.evaluate(async granted => {
    window.__ln.asked = 1; window.__ln.permission = granted ? 'granted' : 'denied'; window.__ln.scheduled = [];
    resetTimer(); startTimerFor(25);
    await new Promise(r => setTimeout(r, 50));
    const n = window.__ln.scheduled.find(x => x.id === 2001);
    const result = n ? { body: n.body, minutes: Math.round((new Date(n.schedule.at).getTime() - Date.now()) / 60000) } : null;
    resetTimer();
    return result;
  }, granted);
  const notice = await targetNotice(true);
  check('25分で始めると、25分後に「25分たったよ」の通知を予約する', !!notice && notice.minutes === 25 && notice.body.includes('25分たったよ'), JSON.stringify(notice));
  check('通知が許可されていなければ、予約しない（許可も聞かない）', (await targetNotice(false)) === null);
  check('AIの回答は選んでコピーできる', await p.evaluate(() => { const b = document.createElement('div'); b.className = 'ai-bubble'; document.body.appendChild(b); const v = getComputedStyle(b).userSelect || getComputedStyle(b).webkitUserSelect; b.remove(); return v === 'text'; }));
  check('iPhoneでは「戻る」ボタンの処理をつけない（iPhoneにはない）', await p.evaluate(() => !window.__app.listeners.backButton));
  check('エラーなし', !app.errors.length, app.errors.join(' / '));
  await app.context.close();

  state.section = '勉強リマインドのおすすめ';
  {
    const s1 = await open(browser, true, { reminderAsked: false });
    await s1.page.waitForTimeout(1000);
    check('はじめて開いたとき、勉強リマインドを一度だけすすめる', await s1.page.$eval('#confirm-dialog', el => el.classList.contains('show'))
      && (await s1.page.textContent('#confirm-message')).includes('17〜21時') && (await s1.page.textContent('#confirm-ok')) === '受け取る' && (await s1.page.textContent('#confirm-cancel')) === 'あとで');
    await s1.page.click('#confirm-ok'); await s1.page.waitForTimeout(300);
    check('「受け取る」で、通知を許可してもらってからリマインドをオンにする', await s1.page.evaluate(() => window.__ln.asked === 1 && window.__ln.scheduled.length >= 29 && loadReminder().on));
    await s1.page.reload(); await s1.page.waitForTimeout(1800);
    check('一度聞いたら、次に開いたときはもう聞かない', !(await s1.page.$eval('#confirm-dialog', el => el.classList.contains('show'))));
    check('エラーなし（おすすめ）', !s1.errors.length, s1.errors.join(' / '));
    await s1.context.close();
    const s2 = await open(browser, true, { reminderAsked: false });
    await s2.page.waitForTimeout(1000);
    await s2.page.click('#confirm-cancel'); await s2.page.waitForTimeout(200);
    check('「あとで」ならオフのまま（通知の許可も聞かない）', await s2.page.evaluate(() => !loadReminder().on && window.__ln.asked === 0));
    await s2.context.close();
  }

  state.section = 'Androidアプリの中';
  {
    const a = await open(browser, true, { platform: 'android' });
    const ap = a.page;
    const back = async () => { await ap.evaluate(() => window.__app.listeners.backButton()); await ap.waitForTimeout(250); };
    const screen = () => ap.$eval('.screen.active', el => el.id);
    check('バージョンに「Androidアプリ」', (await ap.textContent('#settings-version')).includes('（Androidアプリ）'));
    check('「戻る」ボタンの処理をつける', await ap.evaluate(() => typeof window.__app.listeners.backButton === 'function'));
    await ap.evaluate(() => showScreen('settings')); await ap.waitForTimeout(200);
    await back();
    check('設定で「戻る」→ 画面の←と同じく、プロフィールに戻る', await screen() === 'profile-screen', await screen());
    await back();
    check('プロフィールで「戻る」→ ホームに戻る', await screen() === 'home-screen', await screen());
    await ap.evaluate(() => openComments(VIDEOS[0])); await ap.waitForTimeout(300);
    const sheetOpen = await ap.$eval('#comment-sheet', el => el.classList.contains('show'));
    await back();
    check('コメント欄を開いているときは「戻る」で閉じる（アプリは閉じない）', sheetOpen && !(await ap.$eval('#comment-sheet', el => el.classList.contains('show'))) && await ap.evaluate(() => window.__app.minimized === 0));
    await ap.evaluate(() => { confirmDialog('テスト', 'はい', 'いいえ').then(r => { window.__confirmResult = r; }); }); await ap.waitForTimeout(200);
    await back();
    check('確認のダイアログは「戻る」で「いいえ」と同じく閉じる', await ap.evaluate(() => window.__confirmResult === false && !document.getElementById('confirm-dialog').classList.contains('show')));
    await back();
    check('ホームで「戻る」→ アプリを裏に回す（終わらせない）', await screen() === 'home-screen' && await ap.evaluate(() => window.__app.minimized === 1));
    await ap.evaluate(() => { window.__ln.permission = 'denied'; window.__ln.asked = 1; }); 
    await ap.evaluate(() => showScreen('settings')); await ap.waitForTimeout(200);
    await ap.click('#reminder-toggle'); await ap.waitForTimeout(300);
    check('通知が許可されていないときは、Androidの設定の場所を伝える', (await ap.textContent('#toast')).includes('「アプリ」→「ゾーンNOW」'), await ap.textContent('#toast'));
    check('エラーなし', !a.errors.length, a.errors.join(' / '));
    await a.context.close();
  }

  state.section = 'ウェブ（今まで通り）';
  const web = await open(browser, false, { reminderAsked: false });
  check('ウェブではアプリの中ではない', await web.page.evaluate(() => IS_NATIVE_APP === false));
  check('ウェブでは勉強リマインドを出さない（端末の通知が使えない）', !(await web.page.isVisible('#settings-reminder-section')));
  await web.page.waitForTimeout(1200);
  check('ウェブでは勉強リマインドをすすめない', !(await web.page.$eval('#confirm-dialog', el => el.classList.contains('show'))));
  for (let k = 1; k <= 3; k++) { await web.page.evaluate(k => { const s = document.querySelectorAll('#feed .short-slide')[k]; document.getElementById('feed').scrollTo({ top: s.offsetTop }); }, k); await web.page.waitForTimeout(250); }
  check('iPhoneのWeb版では（動画を何本か見たら）App Storeのアプリ版を案内する', await web.page.$eval('#install-banner', el => el.classList.contains('show')));
  check('共有リンクは今のページのURL', await web.page.evaluate(() => shareUrlOf(VIDEOS[0]).startsWith(location.origin) && shareUrlOf(VIDEOS[0]).includes('?v=')));
  check('エラーなし', !web.errors.length, web.errors.join(' / '));
  await web.context.close();

  report();
  await browser.close();
  server.close();
})();
