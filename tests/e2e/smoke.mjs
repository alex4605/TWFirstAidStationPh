/* 真的瀏覽器跑一輪：file:// 直接開、桌機與手機、有 3D 與沒有 3D。
   需要 Playwright（沒裝就跳過，不算失敗；CI 會裝）。
   用法：npm run e2e            加 --shots <資料夾> 會存下截圖；加 --only 桌機 只跑一種環境 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/game.mjs';
import { walkers } from './walkers.mjs';
import { vehicles } from './vehicles.mjs';
import { street } from './street.mjs';
import { monkey } from './monkey.mjs';
import { duty, morning } from './duty.mjs';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch {
  if (process.env.CI) { console.error('CI 裡找不到 playwright'); process.exit(1); }
  console.log('略過：沒有安裝 playwright（npm i --no-save playwright && npx playwright install chromium）'); process.exit(0);
}
const arg = n => { const k = process.argv.indexOf(n); return k > 0 ? process.argv[k + 1] : null; };
const shots = arg('--shots'), only = arg('--only');
const URL_ = pathToFileURL(path.join(ROOT, 'index.html')).href + '#seed=SMOKE1';
const CASES = [
  { name: '桌機', opt: { viewport: { width: 1440, height: 900 } }, gl: true },
  { name: '手機', opt: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, gl: true },
  { name: '無 WebGL', opt: { viewport: { width: 1280, height: 800 } }, gl: false },
];
if (only && !CASES.some(c => c.name === only)) { console.log(`沒有「${only}」這種環境：${CASES.map(c => c.name).join('、')}`); process.exit(1); }
let bad = 0;
for (const c of CASES.filter(c => !only || c.name === only)) {
  const browser = await chromium.launch({ args: c.gl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu', '--disable-3d-apis'] });
  const page = await (await browser.newContext(c.opt)).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  // 沒有網路時字型下載會失敗，沒有 WebGL 時 three.js 會自己記一筆——都是預期內的
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|WebGL/i.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route(/^https?:/, r => r.abort());
  await page.goto(URL_, { waitUntil: 'load' });
  const opened = p => p.waitForFunction(() => !document.getElementById('boot'), null, { timeout: 90000 });      // 有載入畫面：等站蓋好
  await opened(page);
  const twoFrames = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));      // 等畫面照新的狀態畫過，不猜毫秒數（CI 的機器一格可能要半秒）
  const snap = async n => shots && page.screenshot({ path: path.join(shots, `${c.name}-${n}.png`) });
  const expect = (ok, what) => { if (!ok) errs.push('預期不符：' + what); };
  await snap('1-開場');
  expect(await page.locator('#m-new').isVisible(), '一開始要看到主選單');
  expect(await page.evaluate(() => document.getElementById('app').inert && document.activeElement.id === 'sheet'), '對話框開著時，焦點在對話框裡、背後按不到');
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  expect(await page.evaluate(() => document.activeElement.id === 'm-review'), '主選單可以用上下鍵走，沒有存檔時跳過「繼續遊戲」');
  for (const [id, back, n] of [['m-set', 'setback', '設定'], ['m-review', 'rvback', '審題']]) {
    await page.locator('#' + id).click(); await page.waitForTimeout(500); await snap('選單-' + n);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, `${n}頁沒有橫向溢出`);
    await page.locator('#' + back).click(); expect(await page.locator('#m-new').isVisible(), `從${n}回得到主選單`); }
  await page.locator('#m-new').click(); await snap('你是誰');
  await page.locator('[data-who="from"][data-v="ward"]').click(); expect(/分裝備藥包 20→12 分/.test(await page.locator('#wf-from').innerText()), '換了身分，底下要寫出差別');
  await page.locator('[data-multi="past"][data-v="er"]').click(); await page.locator('[data-multi="past"][data-v="opd"]').click(); await page.locator('[data-multi="also"][data-v="ja"]').click();
  expect(/50%/.test(await page.locator('[data-multi="past"][data-v="er"]').innerText()) && /25%/.test(await page.locator('[data-multi="past"][data-v="opd"]').innerText()), '以前做過的：第一個 50%、第二個 25%');
  expect(/日語/.test(await page.locator('#wf-also').innerText()), '非藥學專長選得到，底下寫出差別'); await snap('專長複選');
  await page.locator('[data-v="d7"]').click(); await page.locator('.smap [data-v="city"]').click(); expect(/城裡[\s\S]*第七天/.test(await page.locator('#o-story').innerText()), '故事要跟著日子與地點換');
  await page.locator('[data-v="d4"]').click(); await page.locator('.smap [data-v="town"]').click(); await snap('地圖');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, '開局三題沒有橫向溢出');
  await page.locator('.whomore summary').click(); await page.locator('[data-who="bag"][data-v="lamp"]').click(); expect(/停電時配藥只慢/.test(await page.locator('#wf-bag').innerText()), '更多背景展開後選得到'); await snap('更多背景');
  await page.locator('#o-go').click(); await snap('簡報');
  await page.locator('#start').click();
  for (const w of c.gl ? [0] : [0, 360, 1024]) { if (w) { await page.setViewportSize({ width: w, height: 700 }); await page.waitForTimeout(250); }
    expect(await page.evaluate(() => { const bar = $('topbar').getBoundingClientRect(), hit = (a, b) => a.width && b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, r = id => $(id).getBoundingClientRect();
    return [...$('topbar').querySelectorAll('button')].every(b => { const q = b.getBoundingClientRect(); return !q.width || b.closest('#moreset') || q.right <= bar.right + 1; }) && !hit(r('hud-fridge'), r('hud-place')); }), `寬度 ${w || '預設'}：頂列按鈕沒有被切掉，冷藏庫與地點面板沒有疊在一起`); }
  if (!c.gl) { await page.setViewportSize(c.opt.viewport); await page.waitForTimeout(250); }
  if (c.gl) { await twoFrames(); await twoFrames(); expect(await page.evaluate(() => { for (let i = 0; i < 40; i++) stepCamera(M.player.position.x, M.player.position.z, .05); const d = Math.hypot(cam.position.x - M.player.position.x, cam.position.z - M.player.position.z); return !M.menu && Math.abs(d - 8.5) < .6; }), '開始值班後鏡頭要在藥師背後，不能停在主選單的鏡位'); }
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => !!S.running && !document.getElementById('app').inert), '按下開始後時間開始走、畫面可以操作');
  // 場景裡的人：該站的地方站得了人，走過去的每一段都不會穿過東西
  if (c.gl) (await page.evaluate(() => {
    const out = [], bad = (n, a) => { if (navBlocked(a[0], a[1])) out.push(`${n} 站在東西裡（${a.map(v => +(+v).toFixed(2))}）`); };
    const walk = (n, a, b) => { let p = a; for (const q of navPath(a, b)) { if (!navClear(p, q)) { out.push(`${n} 會穿過東西`); return; } p = q; } };
    for (const [role, L] of Object.entries(POI)) L.forEach((a, i) => { bad(`${role} 第 ${i} 個位置`, a); L.forEach((b, k) => { if (i !== k) walk(`${role} ${i}→${k}`, a, b); }); });
    for (const [k, v] of Object.entries(SPOTS)) bad(`幫手的 ${k}`, v);
    [PATROL_IN, ...PATROL_PATH].forEach((a, i, L) => { bad(`巡邏第 ${i} 點`, a); if (i) walk(`巡邏 ${i - 1}→${i}`, L[i - 1], a); });
    M.npcs.forEach((n, i) => M.npcs.slice(i + 1).forEach(o => { if (Math.hypot(n.poi[0] - o.poi[0], n.poi[1] - o.poi[1]) < .5) out.push(`${n.name}和${o.name}疊在同一個位置`); }));
    ZONES.forEach(z => { if (z.id === 'pharm') return; bad(`走到${z.name}`, spotOf(z.id)); walk(`走到${z.name}`, SPOT.pharm, spotOf(z.id)); });
    return out;
  })).forEach(m => errs.push('走路：' + m));
  // 合併網格時，半透明的（光束、玻璃、招牌）不可以被併成實心的：靠固定的幾份材質確認它們還在場景裡用著
  if (c.gl) (await page.evaluate(() => { const used = new Set(); scene.traverse(o => { if (o.material) used.add(o.material); });
    return Object.entries({ 燈管光束: M.haloMat, 工作燈光錐: M.cone.material, 緊急燈光束: M.emg.beamMat, 燈管: M.tube, 天光: M.day.sky, 照進來的光: M.day.inn })
      .filter(([, m]) => !used.has(m) || !m.transparent).map(([n]) => n); })).forEach(m => errs.push('合併之後材質不見了：' + m));
  // 完全透明的東西如果還寫入深度，會在後面的招牌上打出洞來
  if (c.gl) (await page.evaluate(() => { const out = [];
    scene.traverse(o => { if (o.visible && o.material && o.material.transparent && o.material.opacity === 0 && o.material.depthWrite) out.push(`${o.type} #${o.material.color.getHexString()}`); });
    return out; })).forEach(m => errs.push('看不見卻會擋住後面的東西：' + m));
  // 窗口前每一種人都畫得出來；系統設定「減少動態效果」時，打擊的白閃要很淡、鏡頭不震
  if (c.gl) { await page.emulateMedia({ reducedMotion: 'reduce' }); await page.waitForFunction(() => CALM, null, { timeout: 8000 }).catch(() => {});       // 設定改變的通知要等下一格畫面
    const r = await page.evaluate(() => { const n = performance.now(), at = () => cam.position.toArray().map(v => v.toFixed(4)).join();
      stepFigures(.02, n);
      for (let i = 0; i < 40; i++) stepCamera(...player.pos, .1);
      const a = at(); strikeFx(); shake = 1; render3D(.02); const out = [CALM, +M.flashEl.style.opacity, a === at()]; M.flash = 0; M.haze = 0; shake = 0; return out; });
    expect(r[0] && r[1] <= .2 && r[2], `減少動態效果：白閃 ${r[1]}、鏡頭${r[2] ? '不動' : '還在震'}`);
    await page.emulateMedia({ reducedMotion: null }); }
  // 字條點一下就換下一句
  await page.evaluate(() => { speech.q.length = 0; speech.cur = { who: '測試', text: '第一句', ms: 6e4 }; speech.until = performance.now() + 6e4; renderSpeech(); });
  await page.locator('#speech').click({ timeout: 15000 }).catch(() => errs.push('字條點不到'));
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => !speech.cur || speech.cur.text !== '第一句'), '點了字條應該換下一句');
  // 旁白與對話不能蓋住方向鍵
  if (c.name === '手機') { await page.evaluate(() => { speech.cur = { who: '測試', text: '一句夠長的話，用來確認字條換行之後仍然不會蓋到畫面右下角的方向鍵，也不會超出畫面。', ms: 9e3 }; speech.until = performance.now() + 9e3; renderSpeech(); });
    const hit = await page.evaluate(() => { const a = document.getElementById('speech').getBoundingClientRect(), b = document.getElementById('dpad').getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
      return !a.width ? '字條沒有出現' : a.right > b.left && a.bottom > b.top ? '字條蓋住方向鍵' : a.top < st.top ? '字條超出畫面' : ''; });
    expect(!hit, hit || '字條的位置');
    const gate = await page.evaluate(() => { const was = document.body.dataset.tab; speech.cur = null; renderSpeech(); setTab('work'); const b = document.getElementById('btn-gate'), r = b.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); setTab(was); return b.hidden || top === b ? '' : `「去車道口」被 ${top && top.id} 蓋住`; });
    expect(!gate, gate || '去車道口按得到'); }
  // 非標準品項：品名那一欄要有正常的寬度，不能被擠成一個字一行
  if (c.name === '桌機') { const w = await page.evaluate(() => { addOdd('pen', 1); dirty.stock = true; uiClock = 0; flushUI(); const e = document.querySelector('.oddrow .dn'); return e ? Math.round(e.getBoundingClientRect().width) : 0; });
    expect(w > 90, `非標準品項的品名欄只有 ${w}px 寬`); }
  // 鍵盤：看處方時按 Enter 不能送出收起來的「確認替代」；數藥時可以直接打數字、按 Enter 交付
  if (c.name === '桌機') { const j = f => page.evaluate(f);
    await j(() => { setSpeed(0); window.KJ = pushJob({ ...RAW_JOBS.find(x => x.kind === 'rx'), d: 'acet', dose: '500 mg PO q6h ×3 天份', flag: null }); window.KJ.drug.have = window.KJ.drug.book = 200; S.sel = window.KJ.n; dirty.detail = true; });
    // 面板剛換的 0.35 秒內故意不收按鍵（防誤按）。等它真的畫好、可以按了再按，不猜毫秒數：慢的機器 0.9 秒還沒畫完
    const ready = () => page.waitForFunction(() => drawnAs === stageKey() && panelOf === panelKey() && performance.now() - panelAt > 400, null, { timeout: 20000 }).catch(() => errs.push('面板一直沒有畫好'));
    await ready(); await j(() => document.activeElement.blur()); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
    expect(await j(() => window.KJ.status === 'pending' && !S.task), '看處方時按 Enter 不會做任何事');
    await page.keyboard.press('1'); await ready(); await j(() => document.activeElement.blur()); await page.keyboard.press('1'); await j(() => document.activeElement.blur()); await page.keyboard.press('2'); await page.waitForTimeout(300);      // 兩個字之間游標不見了，也要接得起來
    expect(await j(() => window.KJ.cnt && window.KJ.cnt.total) === 12, '兩個數字之間游標離開，要接在後面');
    await j(() => { window.KJ.cnt.total = 0; dirty.detail = true; renderDetail(); document.activeElement.blur(); for (const t of ['pointerdown', 'pointerup']) $('detail').dispatchEvent(new window.Event(t, { bubbles: true })); });
    await page.keyboard.press('1'); await j(() => { dirty.detail = true; renderDetail(); }); await page.keyboard.press('2'); await page.waitForTimeout(300);      // 兩個字之間面板剛好重畫：以前會變成 21
    expect(await j(() => window.KJ.cnt && window.KJ.cnt.total) === 12, '數藥時直接打數字'); expect(await j(() => document.querySelectorAll('.ptrough .pill').length) === 12, '打數字時藥片跟著出現');
    await j(() => { S.sup.label = false; }); for (let i = 0; i < 6; i++) { await page.keyboard.down('Enter'); await page.waitForTimeout(150); } await page.keyboard.up('Enter'); await page.waitForTimeout(400);      // 按住不放：只能前進一步
    { const at = await j(() => [!!document.querySelector('[data-cmd="lbok"]'), window.KJ.status, !!window.KJ.counting, !!window.KJ.labeling, S.sel === window.KJ.n, !!S.task, document.getElementById('modal').hidden, document.getElementById('detail').innerText.slice(0, 60).replace(/\s+/g, ' ')]);
      expect(at[0], `打完數字按 Enter，畫面會換到對標籤（當時：${at.slice(1).join('｜')}）`); }
    expect(await j(() => window.KJ.counted && window.KJ.counted.total) === 12, '按 Enter 交付');
    await j(() => { S.task = null; window.KJ.labeling = null; S.sup.label = true; window.KJ.status = 'done'; window.KJ.doneAt = S.t; S.sel = null; dirty.q = dirty.detail = true; setSpeed(1); }); }
  // 預設的時鐘：看單的時候不走，按了等一下才走
  expect(await page.evaluate(() => SET.clock === 'turn'), '預設是動手才走的時鐘');
  { const s0 = await page.evaluate(() => { S.task = null; S.autopause = false; pushJob({ ...RAW_JOBS.find(x => x.kind === 'con'), title: '時鐘' }); S.running = true; return S.t; });
    await page.waitForTimeout(700); await twoFrames(); expect(await page.evaluate(() => S.t) === s0, '有單要看的時候，時間不走');
    await page.evaluate(() => { S.running = true; skipAhead(); }); await page.waitForTimeout(900); await twoFrames(); expect(await page.evaluate(() => S.t) > s0, '按了等一下，時間要走');
    await page.evaluate(() => { endSkip(); S.jobs = S.jobs.filter(x => x.title !== '時鐘'); S.sel = null; dirty.q = dirty.detail = true; setOption('clock', 'live'); }); }
  await page.evaluate(() => { S.autopause = false; setSpeed(8); });
  const t0 = await page.evaluate(() => S.t);
  await page.waitForTimeout(1500); await twoFrames();      // 慢的機器 1.5 秒可能一格都還沒畫；時鐘真的停住的話，畫了也不會走
  expect(await page.evaluate(() => S.t) > t0, '改成一直走的時鐘，時間要自己走'); await page.evaluate(() => setOption('clock', 'turn'));
  await page.evaluate(() => { const p = pending()[0]; if (p) S.sel = p.n; dirty.detail = dirty.q = true; });
  await page.waitForTimeout(400);
  await snap('2-值班');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide <= 1, `版面沒有橫向溢出（多了 ${wide}px）`);
  // 看得清楚：字不小於 10.5px、品名與含量不會被切掉
  (await page.evaluate(() => {
    const out = new Set(), seen = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    for (const e of document.querySelectorAll('#app *')) {
      if (e.id === 'btn-bench' || !seen(e) || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      if (parseFloat(getComputedStyle(e).fontSize) < 10.4) out.add(`字太小：${e.textContent.trim().slice(0, 12)}`); }
    for (const e of document.querySelectorAll('.drow .dn')) if (seen(e) && e.scrollWidth > e.clientWidth + 1) out.add(`品名被切掉：${e.textContent.trim().slice(0, 20)}`);
    return [...out];
  })).slice(0, 6).forEach(m => errs.push(m));
  // 橫放的平板：3D 不能被兩側的欄位擠到看不見
  if (c.name === '桌機') {
    await page.setViewportSize({ width: 1024, height: 768 }); await twoFrames();
    const w = await page.evaluate(() => [document.getElementById('stage').clientWidth, document.documentElement.scrollWidth - innerWidth]);
    expect(w[0] >= 300 && w[1] <= 1, `1024 寬時 3D 至少 300px、不溢出（實際 ${w}）`);
    await page.setViewportSize(c.opt.viewport); await twoFrames();
    await page.evaluate(() => setShelf(false));
    // 收合、打開藥品架之後，3D 的尺寸要跟著舞台變，畫面不能被拉長
    for (const what of ['收合', '打開']) { await page.locator('#stock-rail').click();
      const same = await page.waitForFunction(() => { const s = $('stage'), z = renderer.getSize(new THREE.Vector2()); return z.x === s.clientWidth && z.y === s.clientHeight; }, null, { timeout: 8000 }).then(() => true, () => false);
      expect(same, `${what}藥品架後，3D 的尺寸沒有跟著變`); }
  }
  // 真的按下去、還沒放開時佇列剛好要重畫：那一下點擊不能不見
  await page.evaluate(() => { setTab('work'); setSpeed(0); queueTempRound(); S.sel = null; dirty.q = true; uiClock = -1e9; flushUI(); });
  const job = page.locator('#joblist .job').first(), want = await job.getAttribute('data-j');
  await page.locator('#btn-bench').focus();
  await job.hover(); await page.mouse.down();
  await page.evaluate(() => { queueTempRound(); S.sel = null; uiClock = -1e9; flushUI(); });
  await page.mouse.up();
  expect(await page.evaluate(() => String(S.sel)) === want, `按住時佇列重畫，點擊仍然選到 #${want}`);
  // 背靠北牆、鏡頭在牆外：牆淡掉時，掛在上面的風管與水管也要一起淡
  if (c.gl) {
    const was = await page.evaluate(() => { const w = [player.pos.slice(), player.yaw]; player.pos = [-9, -8.4]; player.yaw = 0; return w; });
    const ok = await page.waitForFunction(() => M.walls.n[0].userData.fade < .5 && M.walls.n[0].userData.hang.every(h => h.material.opacity < .5)
      && M.occ.filter(o => o.userData.walls === M.walls.n).every(o => o.userData.fade < .5), null, { timeout: 8000 }).then(() => true, () => false);
    expect(ok, '背靠牆時，牆上的風管或水管還橫在畫面中間');
    await page.evaluate(([p, y]) => { player.pos = p; player.yaw = y; }, was);
  }
  // 手機橫著拿：每個分頁都要留得出看得到內容的高度，3D 也還在
  if (c.name === '手機') {
    const v = page.viewportSize(); await page.setViewportSize({ width: v.height, height: v.width });
    await page.waitForFunction(() => document.documentElement.classList.contains('short'));
    for (const [t, sel] of [['work', '#left .scroll'], ['act', '#detail'], ['stock', '#shelf'], ['log', '#log']]) {
      const [h, w, st] = await page.evaluate(([a, q]) => { setTab(a); const b = document.querySelector(q).getBoundingClientRect(); return [Math.min(b.bottom, innerHeight) - Math.max(b.top, 0), b.width, $('stage').getBoundingClientRect().height]; }, [t, sel]);
      expect(h >= (t === 'stock' ? 90 : 180) && w >= 300 && st >= 120, `手機橫拿時「${t}」分頁只剩 ${Math.round(w)}×${Math.round(h)}，3D 高 ${Math.round(st)}`);
    }
    await page.evaluate(() => setTab('work')); await page.waitForTimeout(300); await snap('橫拿');
    await page.setViewportSize(v); await page.waitForFunction(() => !document.documentElement.classList.contains('short'));
  }
  // 用鍵盤操作（手機沒有）：面板重畫之後，焦點要留在同一顆按鈕上
  if (c.name !== '手機') {
    await page.evaluate(() => { setTab('rx'); S.sel = pending()[0].n; dirty.detail = true; uiClock = -1e9; flushUI(); });
    await page.keyboard.press('Shift'); await page.locator('#detail button:not([disabled])').first().focus();
    const kept = await page.evaluate(() => { const a = document.activeElement, t = a.textContent; if (!a.matches(':focus-visible')) return '沒有焦點外框';
      cache.detail = ''; dirty.detail = true; uiClock = -1e9; flushUI(); const b = document.activeElement; return b === a ? '面板沒有重畫' : b.textContent === t ? '' : `焦點掉到 ${b.tagName}`; });
    expect(!kept, `面板重畫後焦點還在：${kept}`);
  }
  // 直接用固定步長把剩下的時間走完：不等真實時間
  const end = await page.evaluate(() => {
    for (let i = 0; i < 40000 && !S.over; i++) { if (!document.getElementById('modal').hidden) { S.modalQ.length = 0; closeModal(); } S.running = true; S.t += .05; step(.05); }
    return { over: S.over, t: S.t };
  });
  expect(end.over, `走到 20:00 交班（停在 ${end.t.toFixed(1)}）`);
  await page.waitForTimeout(300);
  await snap('3-交班');
  const text = await page.evaluate(() => document.body.innerText);
  expect(!/undefined|NaN|\$\{|\[object/.test(text), '畫面上沒有 undefined／NaN／${');
  { const d = await (await browser.newContext(c.opt)).newPage(); d.on('pageerror', e => errs.push('兩個人值班：' + e.message)); await d.route(/^https?:/, r => r.abort()); await d.goto(URL_, { waitUntil: 'load' }); await opened(d);
    (await duty(d, async n => shots && d.screenshot({ path: path.join(shots, `${c.name}-${n}.png`) }))).forEach(m => expect(false, m));
    (await morning(d, async n => shots && d.screenshot({ path: path.join(shots, `${c.name}-${n}.png`) }))).forEach(m => expect(false, m)); await d.close(); }
  // 做完一件：底部可以直接接下一件；連點兩下時，第二下不能替玩家選了新單子的選項
  { const p3 = await (await browser.newContext(c.opt)).newPage(); await p3.route(/^https?:/, r => r.abort()); await p3.goto(URL_, { waitUntil: 'load' }); await opened(p3);
    await p3.locator('#m-new').click(); await p3.locator('#o-go').click(); await p3.locator('#start').click();
    await p3.evaluate(() => { S.running = false; const a = pushJob(RAW_JOBS.find(j => j.kind === 'con')), b = pushJob({ ...RAW_JOBS.find(j => j.kind === 'con'), title: 'b' }); S.running = false;
      a.status = 'done'; a.doneAt = S.t; a.picked = 0; S.sel = a.n; S.b = b.n; if (MOBILE()) setTab('act'); dirty.q = dirty.detail = true; });
    await p3.locator('#nextbar [data-j]').click();
    expect(await p3.evaluate(() => S.sel === S.b), '「接下一件」要打開佇列裡的下一件');
    const pickAt = async at => { await p3.evaluate(t => { uiClock = -1e9; dirty.detail = true; flushUI(); S.running = false; panelAt = t < 0 ? -1e9 : performance.now() + t; }, at); await p3.locator('#detail [data-choice]').first().click(); return p3.evaluate(() => !!S.task); };
    expect(!await pickAt(5000), '面板剛換過來的那一下不能算數'); expect(await pickAt(-1), '之後點選項要有反應');
    // 數藥台：按住會連續撥，放開就停、不多算一次；N 換到下一件
    await p3.evaluate(() => { S.task = null; const d = DRUGS.find(x => x.pk && x.pk.type !== 'blister' && !x.vial && x.st !== 'ctrl'); d.have = d.book = 500; S.running = false;
      const j = pushJob({ ...RAW_JOBS.find(x => x.kind === 'rx'), drug: d.id, dose: '1 顆 PO tid ×7 天份', flag: null }); S.running = false; j.drug = d; j.counting = true; j.cnt = { total: 0, strips: 0, loose: 0 }; S.sel = j.n; S.b = j; dirty.detail = true; uiClock = 0; flushUI(); panelAt = -1e9; });
    const plus = p3.locator('.tray-act [data-st="total"][data-v="1"]'), cnt = () => p3.evaluate(() => S.b.cnt.total);
    await plus.click(); expect(await cnt() === 1, `點一下撥 1 顆（${await cnt()}）`);
    await p3.waitForFunction(() => !S.b.cnt.fresh && !dirty.detail);      // 剛放上去的動畫收掉時會重畫一次，等它畫完再按
    await plus.scrollIntoViewIfNeeded(); await plus.hover(); await p3.mouse.down(); await p3.waitForTimeout(4000); await p3.mouse.up(); await p3.waitForTimeout(60);
    const held = await cnt(); expect(held >= 4, `按住要連續撥（${held}）`); await p3.waitForTimeout(500); expect(await cnt() === held, '放開就停');
    // 文字調到特大：對話框不能比螢幕高，底下的按鈕要看得到
    const tall = await p3.evaluate(() => { const old = SET.text; setOption('text', 'huge'); openBrief(); const R = $('sheet').getBoundingClientRect(), t = R.top < 0 || R.bottom > innerHeight; S.modalQ.length = 0; closeModal(false); setOption('text', old); S.running = false; return t ? `${R.top.toFixed(0)}～${R.bottom.toFixed(0)}／${innerHeight}` : ''; });
    expect(!tall, `特大字時對話框超出螢幕 ${tall}`);
    // 文字調到特大：一行十顆和旁邊的數字都要留在數藥盤裡
    const spill = await p3.evaluate(() => { const old = SET.text; setOption('text', 'huge'); S.b.cnt.total = 60; dirty.detail = true; uiClock = -1e9; flushUI();
      const R = document.querySelector('.ptrough').getBoundingClientRect().right, out = Math.max(...[...document.querySelectorAll('.prow10 b')].map(x => x.getBoundingClientRect().right - R)); setOption('text', old); dirty.detail = true; uiClock = -1e9; flushUI(); return out; });
    expect(spill <= 0, `特大字時數藥盤的數字跑出盤子 ${spill.toFixed(0)}px`);
    // 剪藥排：橫剪一刀五顆，再單顆加一顆；針劑點架上的就拿、點拿出來的就放回
    const tray = (id, dose) => p3.evaluate(([id, dose]) => { S.task = null; S.cutLeft = {}; const j = pushJob({ ...RAW_JOBS.find(x => x.kind === 'rx'), d: id, dose, flag: null }); S.running = false; j.drug.have = j.drug.book = 100; j.counting = true; j.cnt = { total: 0, strips: 0, loose: 0 };
      S.sel = j.n; S.b = j; dirty.detail = true; uiClock = -1e9; flushUI(); panelAt = -1e9; }, [id, dose]);
    await tray('ibu', '400 mg PO tid ×3 天份'); await p3.locator('[data-snip="h"]').click(); await p3.locator('[data-cut="0:0"]').click();
    expect(await p3.evaluate(() => S.b.cnt.loose === 5 && cutTime(S.b.drug, S.b.cnt) === T.cut), '橫剪一刀要拿到五顆');
    await p3.locator('[data-snip="one"]').click(); await p3.locator('[data-cut="0:1"]').click(); expect(await p3.evaluate(() => S.b.cnt.loose) === 6, '單顆再加一顆');
    await tray('txa', '1 g IV over 10 min'); const n3 = () => p3.evaluate(() => S.b.cnt.total);
    await p3.locator('.pbox button').first().click(); await p3.waitForFunction(() => !S.b.cnt.fresh && !dirty.detail); await p3.locator('.pbox button').first().click(); expect(await n3() === 2, `點架上的安瓿要拿起來（${await n3()}）`);
    await p3.waitForFunction(() => !S.b.cnt.fresh && !dirty.detail); await p3.locator('.pout button').first().click(); expect(await n3() === 1, '點拿出來的要放回去');
    await p3.evaluate(() => { document.activeElement.blur(); S.b = S.sel; }); await p3.keyboard.press('n'); expect(await p3.evaluate(() => S.sel !== S.b && selJob().status === 'pending'), 'N 換到下一件');
    // 數字鍵選答案：剛換過來的那一下不算，之後才算
    await p3.evaluate(() => { S.task = null; const j = pushJob({ ...RAW_JOBS.find(x => x.kind === 'con') }); S.running = false; S.sel = j.n; S.b = j; dirty.detail = true; uiClock = 0; flushUI(); panelAt = performance.now() + 5000; });
    await p3.keyboard.press('2'); expect(await p3.evaluate(() => S.b.picked == null && !S.task), '面板剛換，數字鍵不能算');
    await p3.evaluate(() => { panelAt = -1e9; }); await p3.keyboard.press('2'); expect(await p3.evaluate(() => S.b.picked === 1 || !!S.task), '數字鍵 2 選第二個');
    await p3.evaluate(() => { S.task = null; S.modalQ.length = 0; fireEvent('comms'); modalAt = performance.now() + 5000; });
    await p3.keyboard.press('1'); expect(await p3.evaluate(() => !$('modal').hidden), '對話框剛跳出來，數字鍵不能算');
    await p3.evaluate(() => { modalAt = -1e9; }); await p3.keyboard.press('1'); expect(await p3.evaluate(() => $('modal').hidden), '對話框裡數字鍵也能選');
    // 矮的桌機螢幕：按下調劑之後，「交付」那一列要看得到
    if (c.name !== '手機') { await p3.setViewportSize({ width: 1280, height: 700 }); await p3.waitForTimeout(300);
      await p3.evaluate(() => { S.task = null; S.modalQ.length = 0; closeModal(false); const j = pushJob({ ...RAW_JOBS.find(x => x.kind === 'rx' && !x.flag && x.d && drugById[x.d].pk && drugById[x.d].st !== 'ctrl') }); S.running = false;
        j.drug.have = j.drug.book = 500; S.sel = j.n; $('detail').scrollTop = 0; dirty.detail = true; uiClock = 0; flushUI(); panelAt = -1e9; });
      await p3.locator('[data-cmd="disp"]').click(); await p3.waitForTimeout(400);
      expect(await p3.evaluate(() => document.querySelector('.cntfoot').getBoundingClientRect().bottom <= $('detail').getBoundingClientRect().bottom + 1), '矮螢幕數藥時，交付的按鈕在畫面外'); }
    const framed = () => p3.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));      // 捲動排在下一格做：等畫過，不猜毫秒數
    // 小手機直拿、橫拿：按下調劑之後，藥盤要自己捲到看得到的地方，不能躲在「交付」後面
    if (c.name === '手機') for (const [width, height] of [[360, 640], [844, 390]]) {
      await p3.setViewportSize({ width, height }); await p3.waitForTimeout(300);
      await p3.evaluate(() => { S.task = null; S.modalQ.length = 0; closeModal(false); const j = pushJob({ ...RAW_JOBS.find(x => x.kind === 'rx' && !x.flag && x.d === 'azi') || RAW_JOBS.find(x => x.kind === 'rx' && !x.flag && drugById[x.d].pk) }); S.running = false;
        j.drug.have = j.drug.book = 500; S.sel = j.n; setTab('act'); $('detail').scrollTop = 0; dirty.detail = true; uiClock = 0; flushUI(); panelAt = -1e9; });
      await p3.locator('[data-cmd="disp"]').click(); await framed();
      const seen = await p3.evaluate(() => { const t = document.querySelector('.tray').getBoundingClientRect(), f = document.querySelector('.cntfoot').getBoundingClientRect(); return Math.min(t.bottom, f.top) - Math.max(t.top, $('detail').getBoundingClientRect().top); });
      expect(seen >= 100, `${width}×${height} 數藥時藥盤只看得到 ${Math.round(seen)}px`);
      expect(!await p3.locator('#bgbar').isVisible(), `${width}×${height} 數藥時空檔工作列要收起來`);
      // 核對標籤：處方箋和標籤要同時整張看得到，按鈕也是，不然沒辦法對
      await p3.evaluate(() => { const j = selJob(); j.counting = false; j.labeling = { annotate: false, units: 3 }; j.label = makeLabel(j, 3); dirty.detail = true; uiClock = 0; flushUI(); reveal('.matchpair', '.f-label'); }); await framed();
      const hid = await p3.evaluate(() => { const d = $('detail').getBoundingClientRect(), f = document.querySelector('.cntfoot').getBoundingClientRect();
        return [...document.querySelectorAll('.matchpair .paper')].map(x => x.getBoundingClientRect()).filter(r => r.top < d.top - 1 || r.bottom > f.top + 1).length; });
      expect(!hid, `${width}×${height} 核對標籤時，處方箋和標籤沒有一起看得到`);
      await p3.evaluate(() => { const j = selJob(); j.labeling = null; j.status = 'done'; j.doneAt = S.t; dirty.detail = true; uiClock = 0; flushUI(); }); await framed();
      expect(await p3.evaluate(() => $('detail').scrollTop < 5), '處方做完要看得到「已調劑」'); }
    await p3.close(); }
  // 另外開一頁：時間開到 ×8，每個人也要是走過來、走回去的，不會飛、不會憑空出現
  if (c.gl && c.name === '桌機') {
    const p2 = await (await browser.newContext(c.opt)).newPage(); await p2.route(/^https?:/, r => r.abort()); await p2.goto(URL_, { waitUntil: 'load' }); await opened(p2);
    await p2.locator('#m-new').click(); await p2.locator('#o-go').click(); await p2.locator('#start').click(); (await p2.evaluate(walkers)).slice(0, 6).forEach(m => errs.push('人物：' + m));
    (await p2.evaluate(vehicles)).forEach(m => errs.push('街上：' + m)); (await p2.evaluate(street, {})).forEach(m => errs.push('街上的人車：' + m)); await p2.close(); }
  // 另外開兩頁隨便亂按：不管怎麼按都不能丟錯，也不能弄壞隨時都該成立的事
  if (!c.gl) await Promise.all([7, 12].map(async seed => { const m = await (await browser.newContext(c.opt)).newPage(); m.on('pageerror', e => errs.push('亂按：' + e.message)); await m.route(/^https?:/, r => r.abort());
    await m.goto(URL_.replace('SMOKE1', 'MK' + seed), { waitUntil: 'load' }); await opened(m); await m.locator('#m-new').click(); await m.locator('#o-go').click(); await m.locator('#start').click();
    const r = await m.evaluate(monkey, { seed, clicks: 600 }); r.bad.forEach(x => errs.push('亂按：' + x)); expect(r.pressed >= 300 && r.t > 60, `亂按的人只按了 ${r.pressed} 下、走到第 ${Math.round(r.t)} 分鐘`); await m.close(); }));
  console.log(`${errs.length ? '✖' : '✔'} ${c.name}`); errs.slice(0, 8).forEach(e => console.log('    ' + e));
  bad += errs.length; await browser.close();
}
process.exit(bad ? 1 : 0);
