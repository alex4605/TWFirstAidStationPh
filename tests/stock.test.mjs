/* 庫存與疲勞這類很多地方都會動到的數字：不管誰動的，都不能互相矛盾 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const odd = g => JSON.parse(g.run("JSON.stringify(DRUGS.filter(d=>d.counted&&d.book!==d.have||d.have<0||d.book<0).map(d=>[d.n,d.have,d.book]))"));
const open = seed => { const g = loadGame({ seed }); g.run('S.started=true; doStocktake()'); return g; };

test('冷鏈中斷報廢之後，帳面跟著減：不會寫「已核對」卻是舊的數字', () => {
  const g = open('ST1'); g.run("drugById.tt.have=drugById.tt.book=98; S.genOn=false; S.fridge=12; S.coldWarned=true; S.coldBreach=71; tickCold(.1)");
  assert.ok(g.run('drugById.tt.have') < 98); assert.deepEqual(odd(g), []);
});
test('空襲時管制藥品櫃沒鎖，少了的那一樣不再算核對過', () => {
  const g = open('ST2'); g.run('JOBS.length=0; S.pending.length=0; S.pending.push({at:S.t, raidLoss:true}); step(.01)');
  assert.ok(g.run("DRUGS.some(d=>d.st==='ctrl'&&d.have!==d.book)")); assert.deepEqual(odd(g), []);
});
test('點收寫的數量跟箱子裡不一樣，那一樣就要重新核對', () => {
  const g = open('ST3'); g.run("FLOW_AFTER.recv({k:'x',who:'蘇護理師',from:{where:'車'},ans:['ok'],rows:[{own:true,id:'acet',n:'x',q:50,err:'qty',got:{id:'acet',q:30}}]},['bad'])");
  assert.equal(g.run('drugById.acet.book-drugById.acet.have'), 20); assert.deepEqual(odd(g), []);
});
for (const [seed, skill] of [['INV2', .2], ['INV6', 1], ['INV10', .6]]) test(`玩完一整天（${seed}）：核對過的就真的一樣，疲勞、曝光、油都在範圍內，沒油不會有電`, () => {
  const g = loadGame({ seed }); g.run(`var WRONG=''; { const o=step; step=dt=>{ o(dt); if (WRONG) return;
    const d=DRUGS.find(d=>d.counted&&d.book!==d.have||!(d.have>=0)||!(d.book>=0)||d.have%1||d.book%1);
    if (d) WRONG=[Math.round(S.t),d.n,d.have,d.book].join(' '); else if (!(S.fatigue>=0&&S.fatigue<=100&&S.expo>=0&&S.expo<=100&&S.fuel>=0)||S.genOn&&!S.fuel) WRONG=[S.t,S.fatigue,S.expo,S.fuel,S.genOn].join(' '); }; }`);
  playShift(g, { seed, skill }); assert.equal(g.run('WRONG'), '');
});
test('排進待辦的每一種都有人接；認不得的直接報錯，不會被當成處方', () => {
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.js') ? [d + '/' + e.name] : []);
  const g = open('LT'), have = new Set(JSON.parse(g.run('JSON.stringify(Object.keys(LATER))'))); let n = 0;
  for (const f of walk('js')) for (const [, x] of readFileSync(f, 'utf8').matchAll(/S\.pending\.push\(\{((?!\.\.\.c).*)/g)) { n++;
    assert.ok([...x.matchAll(/(?:^|[,\s])(\w+)(?=\s*[:,}])/g)].some(m => have.has(m[1])), `${f}：${x.slice(0, 60)}`); }
  assert.ok(n > 30, `只找到 ${n} 處`);
  g.run('JOBS.length=0; S.pending.length=0; S.pending.push({at:0, nope:1})'); assert.throws(() => g.run('step(.01)'), /不認得的待辦/); assert.equal(g.run('S.pending.length'), 0);
});
test('夜裡的事照格子名字找，不照標題找：標題改字，夜裡用掉的藥不會算錯', () => {
  const run = (day, edit = '') => { const g = loadGame({ seed: 'NT', day }); g.run(`S.started=true; S.t=720; S.handover={orders:true}; ${edit} runNight('split',['ctrl'],null)`); return g.run('JSON.stringify([S.night.took,S.ctrlLedger.length])'); };
  for (const day of [5, 6]) assert.equal(run(day, "for (const k of ['med','ped']) NIGHT_CASES[k].forEach(c=>{ c.title='改過的標題'; });"), run(day));
  const g = open('NT2'); assert.equal(g.run("NIGHT_CASES.ctrl.filter(c=>/Diazepam/.test(c.title)).length"), 1, '不是止痛的那一題，標題裡有 Diazepam（nightDoses 靠它分辨）');
});
test('疲勞怎麼加都在 0～100；油用完發電機就停', () => {
  const g = open('TB'); g.run('tire(500)'); assert.equal(g.run('S.fatigue'), 100); g.run('tire(-500)'); assert.equal(g.run('S.fatigue'), 0);
  g.run('S.genOn=true; S.fuel=3; burn(5)'); assert.deepEqual([g.run('S.fuel'), g.run('S.genOn')], [0, false]);
});
