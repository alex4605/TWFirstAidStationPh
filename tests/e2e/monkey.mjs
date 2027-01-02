/* 隨便亂按的人：看得到的按鈕、藥盤、打勾的格子，照種子隨機按，時間一邊往前走。
   不管怎麼按，都不能丟錯，也不能弄壞「隨時都該成立的事」（js/debug.js 的 selfCheck）。整支送進瀏覽器裡執行，不能用外面的東西。 */
export const monkey = ({ seed, clicks }) => {
  let r = seed >>> 0; const rand = n => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) % n;
  const SKIP = /^(bootre|dbg-copy|m-new|fw-menu|endnow|handon)$/, bad = [], trail = []; TROUBLE.strict = true;
  const seen = e => !e.disabled && e.offsetParent !== null && e.getClientRects().length > 0;
  const note = m => { if (bad.length < 5) bad.push(`${m}（種子 ${seed}，最後按的：${trail.slice(-4).join(' → ')}）`); };
  const done = new Set(); let pressed = 0;
  for (let i = 0; i < clicks && !S.over && bad.length < 3; i++) {
    const box = document.getElementById('modal'), root = !box.hidden ? box : rand(10) < 7 ? document.getElementById('detail') : document;      // 多半按在工作面板上
    const all = [...root.querySelectorAll((rand(8) ? '' : 'summary,') + 'button,select,input[type=checkbox],input[type=radio],[data-cmd],[data-job],[data-n]')].filter(e => seen(e) && !SKIP.test(e.id) && !e.closest('#boot'));
    const out = !box.hidden && ['p-go', 'dclose', 'rvclose', 'mclose'].map(id => document.getElementById(id)).find(e => e && seen(e)); if (out && rand(6) === 0) { out.click(); continue; }      // 看夠了就關掉
    if (all.length) { const e = all[rand(all.length)]; trail.push((e.id || e.dataset.cmd || e.className || e.tagName) + '「' + e.textContent.trim().slice(0, 10) + '」');
      try { if (e.tagName === 'SELECT') { e.selectedIndex = rand(e.options.length); e.dispatchEvent(new window.Event('change', { bubbles: true })); } else e.click(); pressed++; done.add(e.id || e.dataset.cmd || e.className); } catch (x) { note(x.message); } }
    try { if (document.getElementById('modal').hidden) { S.running = true; for (let k = 0; k < 14 && !S.over; k++) { S.t += .05; step(.05); } } uiClock = 0; flushUI(); } catch (x) { note(x.message); }
    if (i % 5 === 0) selfCheck().forEach(note);
    const t = document.getElementById('detail').innerText.match(/undefined|\bNaN\b|\[object/); if (t) note('畫面上出現 ' + t[0]);
  }
  TROUBLE.seen.forEach(note); return { bad, pressed, kinds: done.size, t: S.t, over: S.over, last: trail.slice(-3) };
};
