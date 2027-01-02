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
