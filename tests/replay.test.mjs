/* 同一個種子要跑出同一場；存檔壞了也要開得起來 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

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
