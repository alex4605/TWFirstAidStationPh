/* 讓一個「會亂按的玩家」把整班跑完，檢查永遠都該成立的事。
   這裡抓的是沒有人想到要測的那種錯：某條路走下去會卡住、數字變成 NaN、畫面冒出 undefined。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const LEAK = /undefined|NaN|\$\{|\[object |Infinity/;
const seen = new Set();

function run(opt, bot) {
  const g = loadGame(opt), leaks = new Set(), broke = new Set();
  let scanned = 0;
  const r = playShift(g, { ...bot, onStep: (g, i) => {
    if (i % 25) return;
    for (; scanned < g.html.length; scanned++) { const m = LEAK.exec(g.html[scanned][1]);
      if (m) leaks.add(`#${g.html[scanned][0]}：…${g.html[scanned][1].slice(Math.max(0, m.index - 40), m.index + 40)}…`); }
    const bad = g.run(`(()=>{ const o=[];
      DRUGS.forEach(d=>{ if (!(d.have>=0)||!(d.book>=0)||!Number.isInteger(d.have)||!Number.isInteger(d.book)) o.push(d.n+' 架上 '+d.have+' 帳面 '+d.book); });
      for (const k of ['t','fuel','fridge','iceMin','fatigue']) if (!Number.isFinite(S[k])) o.push('S.'+k+' = '+S[k]);
      if (S.fuel<0) o.push('柴油是負的');
      return o.join('；'); })()`);
    if (bad) broke.add(bad);
  } });
  r.seen.forEach(k => seen.add(k));
  assert.ok(!r.stuck, `卡住了，停在 t=${g.run('S.t')}`);
  assert.ok(Math.abs(g.run('S.t') - 720) < 1e-6, `白班應該在 20:00 結束，實際 ${g.run('S.t')}`);
  // AAR：每張表的每一列都跟標題一樣多欄，沒有內容的表不出現
  g.run('S.modalQ.length=0; closeModal(); endGame()');
  const aar = g.dom.get('sheet').innerHTML, wrong = [];
  for (const t of aar.match(/<table>[\s\S]*?<\/table>/g)) { const [head, ...rows] = t.split('<tr>').slice(1), n = head.match(/<th>/g).length;
    if (!rows.length) wrong.push(`空的表：${head}`);
    rows.forEach(r => { if (r.match(/<td[ >]/g).length !== n) wrong.push(`${head} → ${r.slice(0, 60)}`); }); }
  assert.deepEqual(wrong, []); assert.ok(!LEAK.test(aar));
  assert.deepEqual([...leaks].slice(0, 5), []); assert.deepEqual([...broke].slice(0, 5), []);
  return g;
}

for (const [seed, skill] of [['A1', 1], ['B2', .7], ['C3', .7], ['D4', .4], ['E5', .4], ['F6', 0]])
  for (const clock of ['turn', 'live'])      // 兩種時鐘都要跑得完
    test(`整班跑完：種子 ${seed}，答對率約 ${skill * 100}%，${clock === 'turn' ? '動手才走' : '一直走'}`, () => { run({ seed, storage: { 'stillopen.set': JSON.stringify({ clock }) } }, { seed: skill * 10 + 1, skill }); });

test('連值三天：每天都能接續、都能跑完', () => {
  let storage = {};
  for (const day of [4, 5, 6]) {
    const g = run({ seed: 'CARRY', day, storage }, { seed: day, skill: .6 });
    g.run('goNextDay()'); storage = Object.fromEntries(g.store);
  }
});

test('three.js 沒有載入時，純面板也能跑完', () => { run({ seed: 'NOGL', noThree: true }, { seed: 9 }); });

test('走過了每一種工作', () => {
  const all = JSON.parse(loadGame().run('JSON.stringify(Object.keys(KN))'));
  assert.deepEqual(all.filter(k => !seen.has(k)), []);
});

test('同一個種子、同樣的操作，畫面每一個字都一樣', () => {
  const hash = () => { const g = loadGame({ seed: 'SAME' }); playShift(g, { seed: 3 });
    return createHash('sha256').update(JSON.stringify(g.html)).digest('hex'); };
  assert.equal(hash(), hash());
});

test('不同的種子會排出不同的班', () => {
  const plan = seed => loadGame({ seed }).run('JSON.stringify(JOBS)');
  assert.notEqual(plan('X1'), plan('X2'));
});

test('瀏覽器裡的存檔壞掉時，照樣開得了第五天', () => {
  const key = [...(() => { const g = loadGame({ seed: 'BAD' }); g.run('goNextDay()'); return g.store.keys(); })()].find(k => /BAD/.test(k));
  assert.ok(key, '找不到存檔的鍵');
  for (const v of ['', '{', 'null', '[]', '{"day":5}', '42']) {
    const g = loadGame({ seed: 'BAD', day: 5, storage: { [key]: v } }); g.frame(16);
    assert.equal(g.run('DAY'), 5);
  }
});
