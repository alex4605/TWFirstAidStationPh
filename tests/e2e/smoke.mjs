/* 真的瀏覽器跑一輪：file:// 直接開、桌機與手機、有 3D 與沒有 3D。
   需要 Playwright（沒裝就跳過，不算失敗；CI 會裝）。
   用法：npm run e2e            加 --shots <資料夾> 會存下截圖 */
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { ROOT } from '../lib/game.mjs';

let chromium;
try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
catch {
  if (process.env.CI) { console.error('CI 裡找不到 playwright'); process.exit(1); }
  console.log('略過：沒有安裝 playwright（npm i --no-save playwright && npx playwright install chromium）'); process.exit(0);
}
const k = process.argv.indexOf('--shots'), shots = k > 0 ? process.argv[k + 1] : null;
const URL_ = pathToFileURL(path.join(ROOT, 'index.html')).href + '#seed=SMOKE1';
const CASES = [
  { name: '桌機', opt: { viewport: { width: 1440, height: 900 } }, gl: true },
  { name: '手機', opt: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, gl: true },
  { name: '無 WebGL', opt: { viewport: { width: 1280, height: 800 } }, gl: false },
];
let bad = 0;
for (const c of CASES) {
  const browser = await chromium.launch({ args: c.gl ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--disable-gpu', '--disable-3d-apis'] });
  const page = await (await browser.newContext(c.opt)).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  // 沒有網路時字型下載會失敗，沒有 WebGL 時 three.js 會自己記一筆——都是預期內的
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|Failed to load resource|WebGL/i.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route(/^https?:/, r => r.abort());
  await page.goto(URL_, { waitUntil: 'load' });
  const snap = async n => shots && page.screenshot({ path: path.join(shots, `${c.name}-${n}.png`) });
  const expect = (ok, what) => { if (!ok) errs.push('預期不符：' + what); };
  await snap('1-開場');
  expect(await page.locator('#modal').isVisible(), '一開始要看到開場簡報');
  await page.locator('#start').click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => !!S.running), '按下開始後時間開始走');
  await page.evaluate(() => { S.autopause = false; setSpeed(8); });
  const t0 = await page.evaluate(() => S.t);
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => S.t) > t0, '時間有在走');
  await page.evaluate(() => { const p = pending()[0]; if (p) S.sel = p.n; dirty.detail = dirty.q = true; });
  await page.waitForTimeout(400);
  await snap('2-值班');
  // 真的鍵盤：打字、面板重畫、再按 Ctrl+Z
  await page.evaluate(() => { S.task = null; S.taskStack = []; setSpeed(0); setTab('act');
    const j = pushJob({ kind: 'rx', pid: 2, d: 'pred', dose: '30 mg PO qd ×5 天份', by: '張醫師', flag: null }); S.sel = j.n; dirty.detail = true; });
  await page.locator('[data-cmd="ret"]').click();
  await page.locator('#rettxt').pressSequentially('abc');
  await page.evaluate(() => { document.activeElement.blur(); S.t += 5; dirty.detail = true; });
  await page.waitForTimeout(400);
  await page.keyboard.press('Control+z');
  expect(await page.locator('#rettxt').inputValue() === '', 'Ctrl+Z 復原面板上打的字');
  await page.keyboard.press('Control+y');
  expect(await page.locator('#rettxt').inputValue() === 'abc', 'Ctrl+Y 重做');
  await snap('2b-復原');
  await page.evaluate(() => { S.sel = null; setTab('work'); setSpeed(8); });
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide <= 1, `版面沒有橫向溢出（多了 ${wide}px）`);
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
  console.log(`${errs.length ? '✖' : '✔'} ${c.name}`); errs.slice(0, 8).forEach(e => console.log('    ' + e));
  bad += errs.length; await browser.close();
}
process.exit(bad ? 1 : 0);
