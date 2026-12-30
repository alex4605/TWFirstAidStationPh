/* 開局三題與可以重複做的盤點 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CALM, loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const start = (who, opt = {}, pre = '') => { const g = loadGame({ seed: 'WHO', ...opt });
  g.run(`${pre}setWho(${JSON.stringify(who)}); applyWho(); S.started=true; S.autopause=false; $('modal').hidden=true; player.pos=[BENCH[0],BENCH[1]+2.5]; S.atBench=true;
    const finish=()=>{ while (S.task){ const f=S.task.then; S.task=null; if (f) f(); } }`); return g; };
const J = (g, code) => JSON.parse(g.run(`JSON.stringify(${code})`));
const plan = 'JOBS.map(j=>[j.t,j.kind,j.title||j.id||j.d||"",j.by||""])';

test('沒有選身分時，班表和時間跟以前一樣', () => {
  const a = loadGame({ seed: 'WHO' }), b = start(null);
  assert.deepEqual(J(b, plan), J(a, plan)); assert.deepEqual(J(b, 'T'), J(a, 'T_BASE'));
  assert.equal(b.run('rng.at()'), a.run('rng.at()'), '不能動到主亂數');
});

test('每一種身分都有好有壞，而且畫面上寫的分鐘數就是實際的分鐘數', () => {
  const g = loadGame({ seed: 'WHO' });
  for (const f of J(g, 'Object.keys(FROM)')) {
    const fx = J(g, `effects(FROM.${f})`); assert.ok(fx.some(x => x[0]) && fx.some(x => !x[0]), f);
    g.run(`setWho({from:'${f}',also:'emt2',place:'town'})`);
    for (const [, t] of fx) { const m = /^(\S+) (\d+)→(\d+) 分$/.exec(t); if (!m) continue;
      const k = g.run(`Object.keys(T_NAME).find(k=>T_NAME[k]===${JSON.stringify(m[1])})`); assert.equal(g.run(`T.${k}`), +m[3], `${f} ${t}`); }
    assert.ok(J(g, 'Object.values(T)').every(v => v > 0), f);
  }
  for (const a of J(g, 'Object.keys(ALSO)')) assert.ok(J(g, `effects(ALSO.${a})`).length >= 2, a);
  g.run(`setWho({from:'clin',also:'talk',place:'city'}); setWho({from:'shop',also:'no',place:'town'}); setWho(null)`);
  assert.deepEqual(J(g, 'T'), J(g, 'T_BASE'), '換來換去不會疊上去');
});

test('地點決定難度：處方、窗口、盤旋、等候時間', () => {
  const at = place => { const g = start({ from: 'shop', also: 'no', place });
    return { rx: g.run('JOBS.filter(j=>j.kind==="rx").length'), total: g.run('RX_STAT.total'), sum: g.run('Object.values(RX_STAT.by).reduce((a,x)=>a+x.ok+x.bad,0)'),
      crowd: g.run('JOBS.filter(j=>j.kind==="crowd").length'), heat: g.run('heatRate()'), gone: g.run('T.goneRx'), sorted: g.run('JOBS.every((j,i)=>!i||j.t>=JOBS[i-1].t)'), by: g.run('JOBS.every(j=>j.kind!=="rx"||!!DOC[j.by])') }; };
  const [r, t, c] = ['rural', 'town', 'city'].map(at);
  assert.ok(r.rx < t.rx && t.rx < c.rx, `${r.rx} ${t.rx} ${c.rx}`); assert.ok(r.crowd <= t.crowd && t.crowd < c.crowd);
  assert.ok(r.heat < t.heat && t.heat < c.heat); assert.ok(r.gone > t.gone && t.gone > c.gone);
  for (const x of [r, t, c]) { assert.equal(x.sum, x.total, '開立者的張數要對得上'); assert.equal(x.rx, x.total); assert.ok(x.sorted && x.by); }
});

test('同一個種子、同樣的選擇，是同一班', () => {
  const w = { from: 'rep', also: 'emt1', place: 'city' }; assert.deepEqual(J(start(w), plan), J(start(w), plan));
});

test('每個人都會被叫去做基礎照護；重大現場只派 EMT-2，其他人由護理師過去，那段時間找不到第二個人核對', () => {
  for (const also of ['no', 'prep', 'talk', 'emt1']) { const g = start({ from: 'hosp', also, place: 'town' });
    const L = J(g, 'JOBS.filter(j=>j.kind==="emt2")'); assert.ok(L.length >= 1, `${also} 也要被叫去做基礎照護`);
    assert.ok(L.every(j => !JSON.stringify(j).includes('EMT-2')), also); if (also !== 'emt1') assert.ok(L.every(j => J(g, 'BASIC_CARE').includes(j.title)));
    assert.ok(J(g, 'BASIC_CARE').includes('幫忙量一輪生命徵象'));
    g.run('S.t=20; var before=S.jobs.length; pushJob(RAW_JOBS.find(j=>j.kind==="emt"))');
    assert.equal(g.run('S.jobs.length'), g.run('before')); assert.equal(g.run('mciBusy()'), true);
    g.run('S.t+=T.emtCover+1'); assert.equal(g.run('mciBusy()'), false);
    g.run('strike()'); assert.equal(g.run('S.jobs.some(j=>j.kind==="emt")'), false); }
  const g = start({ from: 'hosp', also: 'emt2', place: 'town' }); g.run('pushJob(RAW_JOBS.find(j=>j.kind==="emt"))');
  assert.equal(g.run('S.jobs[0].kind'), 'emt');
});

test('EMT-1 找得到的那幾件，題庫裡都還在', () => {
  assert.deepEqual(J(loadGame(), 'EMT1_OK.filter(t=>!EMT_ASSIST.some(a=>a.title===t))'), []);
});

test('存檔記得身分，時間表也接得回來；舊存檔照原本的樣子', () => {
  const g = start({ from: 'clin', also: 'talk', place: 'rural' }); assert.equal(g.run('saveGame()'), true);
  const h = loadGame({ seed: 'WHO', storage: Object.fromEntries(g.store) }); h.run('restoreSave(readSave())');
  assert.equal(h.run('S.who.from'), 'clin'); assert.equal(h.run('T.ask'), g.run('T.ask')); assert.equal(h.run('T.ask'), 2);
  const n = h.run('JOBS.length'); h.run('applyWho()'); assert.equal(h.run('JOBS.length'), n, '接回來不能再套一次');
  const o = loadGame({ seed: 'WHO' }); o.run(`S.started=true; $('modal').hidden=true; delete S.counts; saveGame()`);
  const p = loadGame({ seed: 'WHO', storage: Object.fromEntries(o.store) }); p.run(`setWho({from:'rep',also:'no',place:'city'}); restoreSave(readSave())`);
  assert.equal(p.run('me()===ME0'), true); assert.deepEqual(J(p, 'T'), J(p, 'T_BASE')); p.run('doStocktake()'); assert.equal(p.run('S.counts.length'), 1);
});

test('隔天是同一個人；上一版的交接資料也接得上', () => {
  const g = start({ from: 'plant', also: 'emt1', place: 'city' }); g.run('S.fuel=100; S.fatigue=40; goNextDay()');
  const h = loadGame({ seed: 'WHO', day: 5, storage: Object.fromEntries(g.store) });
  assert.equal(h.run('S.who.from'), 'plant'); assert.equal(h.run('T.idnIntl'), g.run('T.idnIntl'));
  const f = h.run('S.fuel'); h.run('applyWho()'); assert.equal(h.run('S.fuel'), f, '油從昨天帶過來，不再扣一次');
  const c = JSON.parse(g.store.get('stillopen.carry.WHO.5')); delete c.who;
  const old = loadGame({ seed: 'WHO', day: 5, storage: { 'stillopen.carry.WHO.5': JSON.stringify(c) } });
  assert.equal(old.run('!!CARRY && me()===ME0'), true);
});

test('盤點一天可以做很多次：帳面再走鐘就再對回來，沒有落差的重盤不加分', () => {
  const g = start(null), good = () => g.run('S.comp.P4.good'), done = () => { g.run('startBg("count"); S.bg.remain=.01; S.sel=null; tickBg(1)'); };
  assert.equal(g.run('BGJOBS.count.min'), 16); done(); assert.equal(good(), 1); assert.equal(g.run('bgOpen("count")'), true); assert.equal(g.run('BGJOBS.count.min'), 8);
  done(); done(); assert.equal(good(), 1); assert.equal(g.run('S.counts.length'), 3);
  g.run('S.t=S_MCI.t+42; grabbed()'); const off = g.run('DRUGS.filter(d=>d.book!==d.have).length'); assert.ok(off >= 1 && off <= 3);
  assert.ok(g.run('DRUGS.filter(d=>d.book!==d.have).every(d=>!d.counted && seenQty(d)===d.book)'), '沒登記的進出不能在畫面上直接看到');
  done(); assert.equal(good(), 2); assert.equal(g.run('DRUGS.every(d=>d.book===d.have && d.counted)'), true); assert.equal(g.run('bgDone("count")'), true);
  g.run('startBg("ice"); S.bg.remain=.01; tickBg(1)'); assert.equal(g.run('bgOpen("ice")'), false, '其他雜事還是做一次');
});

test('開局選了別的身分，一整班跑得完', () => {
  for (const [i, who] of [{ from: 'none', also: 'no', place: 'rural', years: 'y0', sleep: 'bad', family: 'here', bag: 'ice' }, { from: 'clinic', also: 'emt1', place: 'city' }].entries()) {
    const g = loadGame({ seed: 'ALL' + i }), r = playShift(g, { seed: i + 3, who }); assert.ok(!r.stuck); for (const k in who) assert.equal(g.run(`S.who.${k}`), who[k]);
    assert.equal(g.run('S.over'), true); assert.ok(!/undefined|NaN/.test(g.dom.get('sheet').innerHTML)); }
});

test('有 EMT 的人做基礎照護比較快', () => {
  const took = also => { const g = start({ from: 'shop', also, place: 'town' }); g.run('rng.at(12345); var j=pushJob(EMT_ASSIST.find(a=>a.title===BASIC_CARE[3])); answerEmt2(j,0)'); return g.run('S.task.total'); };
  assert.equal(took('emt1'), took('emt2')); assert.ok(Math.abs(took('emt1') - took('no') * .6) < 1e-9);
});

test('更多背景：開站疲勞、休息、體力、隨身物品都真的有作用；只有三題的舊存檔也認得', () => {
  const W = o => start({ from: 'shop', also: 'no', place: 'town', ...o }, {}, CALM);      // 只看背景的作用：附近的設施和外面的事另外測（world.test.mjs）
  assert.equal(W({}).run('S.fatigue'), 8); assert.equal(W({ sleep: 'bad' }).run('S.fatigue'), 30); assert.equal(W({ sleep: 'ok' }).run('S.fatigue'), 0);
  assert.equal(W({ family: 'here' }).run('restGain()'), 40); assert.equal(W({ family: 'lost' }).run('restGain()'), 20); assert.equal(W({}).run('restGain()'), 30);
  assert.ok(W({ years: 'y0' }).run('stamina()') < 1 && W({ years: 'y2' }).run('stamina()') > 1);
  assert.equal(W({ bag: 'ice' }).run('S.iceReady'), true); assert.ok(W({ bag: 'lamp' }).run('T.dark') < W({}).run('T.dark')); assert.equal(W({ bag: 'snack' }).run('T.rest'), 5);
  assert.equal(W({}).run('me().family'), 'far'); assert.equal(W({ bag: '亂寫' }).run('me().bag'), 'no');
  const g = W({}); for (const k of J(g, 'Object.keys(WHO_OF)')) for (const v of J(g, `Object.keys(WHO_OF.${k})`)) assert.ok(J(g, `effects(WHO_OF.${k}.${v})`).length, k + v);
});

test('家人來找你：手上有事會等，沒事才佔用時間；消息要等通訊恢復', () => {
  const g = start({ from: 'shop', also: 'no', place: 'town', family: 'here' });
  assert.equal(g.run('S.pending.filter(c=>c.fam).length'), 2);
  g.run('S.pending.length=0; S.fatigue=50; startWork("配藥",5,()=>{}); familyTime({fam:"visit",i:0})'); assert.equal(g.run('S.task.n'), '配藥'); assert.equal(g.run('S.pending.length'), 1);
  g.run('S.task=null; S.pending.length=0; familyTime({fam:"visit",i:0})'); assert.equal(g.run('S.task.total'), 2); g.run('finish()'); assert.equal(g.run('S.fatigue'), 44);
  g.run('S.commsDown=S.t+30; familyTime({fam:"news"})'); assert.equal(g.run('S.fatigue'), 44); g.run('S.commsDown=0; familyTime({fam:"news"})'); assert.equal(g.run('S.fatigue'), 24);
});
