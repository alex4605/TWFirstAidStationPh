/* 兩個人分著做、做到一半交棒：真的瀏覽器裡用滑鼠（手指）點過一遍。回傳有問題的地方 */
export async function duty(page, snap) {
  const bad = [], ok = (c, t) => { if (!c) bad.push(t); };
  await page.locator('#m-new').click(); await page.locator('#o-go').click();
  const half = page.locator('[data-duty="half"]'); await half.scrollIntoViewIfNeeded(); await half.click();
  ok(await half.getAttribute('aria-pressed') === 'true' && await page.locator('[data-duty="full"]').getAttribute('aria-pressed') === 'false', '選了「兩個人分著做」，那一顆要亮起來');
  ok(await page.evaluate(() => { const b = document.getElementById('dutybox').getBoundingClientRect(), s = document.getElementById('sheet').getBoundingClientRect(); return b.left >= s.left && b.right <= s.right; }), '選擇不能超出對話框');
  await snap('選今天做多少'); await page.locator('#start').click();
  ok(await page.evaluate(() => JOBS.some(j => j.mate)), '開站後有一部分歸同事');
  // 走到中午，再從選單交棒
  await page.evaluate(() => { for (let i = 0; i < 8000 && S.t < 240; i++) { if (!$('modal').hidden) { S.modalQ.length = 0; closeModal(); } S.running = true; S.t += .05; step(.05); } S.running = false; S.modalQ.length = 0; closeModal(false); uiClock = -1e9; flushUI(); });
  await page.evaluate(() => askEndEarly()); await page.waitForTimeout(500); await snap('請同事接手'); await page.locator('#handon').click();
  ok(await page.evaluate(() => S.over && S.t === 720 && S.mate.rx > 10), '按了以後直接到 20:00，同事把處方配完'); ok(await page.locator('#eve-bed').isVisible(), '接著是晚上');
  await page.evaluate(() => { S.night = { mode: 'delegate', wake: [], ev: [], fatigue: 20 }; S.modalQ.length = 0; closeModal(false); endGame(); });
  const sum = page.locator('#sheet summary', { hasText: '今天用掉的藥' }); await sum.scrollIntoViewIfNeeded(); await page.waitForTimeout(450); await sum.click();
  const fit = await page.evaluate(() => { const d = [...document.querySelectorAll('#sheet details')].find(x => /今天用掉的藥/.test(x.textContent)); return { rows: d.querySelectorAll('tr').length, text: d.innerText, wide: $('sheet').scrollWidth > $('sheet').clientWidth + 1 }; });
  ok(fit.rows > 5 && /同事接手到 20:00/.test(fit.text) && !/undefined|NaN/.test(fit.text), '檢討報告列得出今天用掉的藥'); ok(!fit.wide, '表格不能把整頁撐寬'); await snap('今天用掉的藥');
  return bad;
}
/* 昨晚冰箱失溫、架上混到別的藥：隔天早上真的點一遍 */
export async function morning(page, snap) {
  const bad = [], ok = (c, t) => { if (!c) bad.push(t); };
  await page.evaluate(() => { drugById.acet.mixed = 60; drugById.ibu.spoiled = 60; S.night = { mode: 'split', wake: [], ev: [{ t: '04:50', title: '冷藏庫溫度再次上升', ok: 'bad', txt: '沒有人看溫度。' }], fatigue: 30, cold: true };
    localStorage.setItem(CARRY_KEY(DAY + 1), JSON.stringify(buildCarry())); S.leaving = true; sessionStorage.setItem(GO_KEY, 'new'); location.hash = `#seed=${SEED}&day=${DAY + 1}`; });
  await page.waitForFunction(() => typeof DAY !== 'undefined' && DAY === 5 && !!document.getElementById('start'), null, { timeout: 60000 });
  ok(/先隔離/.test(await page.locator('#sheet').innerText()), '早上的簡報要寫冰箱的藥先隔離'); await page.locator('#sheet li', { hasText: '先隔離' }).scrollIntoViewIfNeeded(); await snap('早上的簡報'); await page.locator('#start').click();
  await page.evaluate(() => { const j = pushJob(JOBS.find(x => x.mode === 'cold')); S.running = false; S.sel = j.n; S.j = j; if (MOBILE()) setTab('act'); dirty.q = dirty.detail = true; uiClock = -1e9; flushUI(); panelAt = -1e9; });
  const n = await page.evaluate(() => S.j.rows.length);
  for (let i = 0; i < n; i++) { const to = await page.evaluate(k => S.j.rows[k].to, i); await page.evaluate(() => { panelAt = -1e9; }); const b = page.locator(`#detail [data-fl="ans"][data-i="${i}"][data-v="${to}"]`); await b.scrollIntoViewIfNeeded(); await b.click(); }
  ok(await page.evaluate(() => flowReady(S.j) && S.j.ans.every((a, i) => a === S.j.rows[i].to)), '每一批點得到'); await snap('判斷冷藏藥');
  for (const [id, name] of [['acet', '混到別的藥'], ['ibu', '受潮的藥']]) {
    await page.evaluate(d => { const j = pushJob({ kind: 'rx', pid: 1, d, dose: '1 顆 PO tid ×3 天份', by: PRESCRIBERS[0].n, flag: null }); S.running = false; j.counting = true; j.cnt = newCnt(j); S.sel = j.n; S.j = j; dirty.detail = true; uiClock = -1e9; flushUI(); panelAt = -1e9; }, id);
    const at = await page.evaluate(() => S.j.cnt.odd.at); await page.locator(`[data-oddp="${at[0]}"]`).scrollIntoViewIfNeeded(); await page.locator(`[data-oddp="${at[0]}"]`).click();
    ok(await page.evaluate(() => S.j.cnt.odd.out.length === 1), '點得到不一樣的那一顆'); ok(await page.evaluate(() => $('detail').scrollWidth <= $('detail').clientWidth + 1), '這一把不能撐寬面板'); await snap(name);
  }
  return bad;
}
