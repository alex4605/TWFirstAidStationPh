/* 夜裡走動：睡前的工作、夜間運補、太晚睡的代價，以及這些怎麼影響夜裡和隔天 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { playShift } from './lib/bot.mjs';
import { loadGame } from './lib/game.mjs';

const J = (g, x) => JSON.parse(g.run(`JSON.stringify(${x})`));
const eve = (seed = 'EVE', opt = {}) => { const g = loadGame({ seed, ...opt }); g.run("setWho({from:'second',also:'no',place:'town'}); applyWho(); S.started=true; $('modal').hidden=true; S.t=720; clockOut(); startEve()"); return g; };
const at = (g, id) => g.run(`player.pos=eveSpot('${id}').slice(); tickEve(0)`);
const car = (test = () => true) => { for (let i = 0; i < 60; i++) { const g = eve('CAR' + i); if (g.run('!!S.eve.car') && test(g)) return g; } throw new Error('沒有車'); };

test('20:00 先問要不要走走；直接睡的人看到原本的交班畫面', () => {
  const g = loadGame({ seed: 'E1' }); g.run("S.started=true; S.t=720; openEve()"); assert.match(g.run("$('sheet').innerHTML"), /在站裡走走/);
  g.dom.get('eve-bed').onclick(); assert.match(g.run("$('sheet').innerHTML"), /你今晚怎麼過/); assert.equal(g.run('!!S.eve'), false); g.dom.get('hback').onclick(); assert.equal(g.run('eveOn()'), true, '改變主意還是可以走走');
});

test('每個地方都走得到、走路不花時間；站到那裡才做得了那裡的事', () => {
  const g = eve(); for (const id of J(g, "Object.keys(EVE_AT).filter(k=>k!=='up')")) { g.run(`eveGo('${id}')`); for (let i = 0; i < 200 && g.run('!!S.eve.go'); i++) g.run('tickEve(.1)'); assert.equal(g.run('S.eve.here'), id); }
  assert.equal(g.run('S.eve.min'), 0); at(g, 'pub'); g.run("eveDo('orders')"); assert.equal(g.run('!!S.eve.did.orders'), false);
  at(g, 'pharm'); g.run("eveDo('orders')"); assert.equal(g.run('S.eve.did.orders'), true); assert.equal(g.run('S.eve.min'), g.run('T.eveOrders')); g.run("eveDo('orders')"); assert.equal(g.run('S.eve.min'), g.run('T.eveOrders'), '做過的不會再算一次');
});

test('走過去做好的，交班時已經勾好、不再花時間；夜裡真的算數', () => {
  const g = eve(); at(g, 'pharm'); g.run("eveDo('orders'); openHandover()"); const box = g.dom.get('h2'); assert.match(g.run("$('sheet').innerHTML"), /睡前已經做好了/); assert.equal(box.disabled, true);
  g.run("$('sheet').querySelector('[data-m=\"delegate\"]').onclick(); $('hdone').onclick()"); assert.equal(g.run('S.handover.orders'), true); assert.equal(g.run('S.handover.ctrl'), false); assert.ok(!/undefined|NaN/.test(g.run("$('sheet').innerHTML")));
});

test('準時睡跟以前一樣；超過該睡的時間，明早比較累；說過話會好一點', () => {
  const g = eve(); g.run('S.fatigue=60'); const base = g.run("fatigueAfter('delegate')"); g.run('S.eve.min=T.eve'); assert.equal(g.run("fatigueAfter('delegate')"), base);
  g.run('S.eve.min=T.eve+30'); assert.equal(g.run("fatigueAfter('delegate')"), base + 12); g.run('S.eve.did.talk=true'); assert.equal(g.run("fatigueAfter('delegate')"), base + 9); g.run('S.eve.min=600; S.fatigue=100'); assert.ok(g.run("fatigueAfter('awake')") <= 100);
});

test('睡前看過的人、排好的冷藏值班，夜裡不用再叫醒你', () => {
  const g = eve(); g.run('S.fuel=10; S.fatigue=60'); at(g, 'fridge'); g.run("eveDo('cold')"); g.run("runNight('split',['cold'],null)"); assert.equal(g.run("S.night.ev.find(e=>/冷藏/.test(e.title)).ok"), 'ok');
  const a = g.run('S.night.fatigue'), h = eve(); h.run("S.fuel=10; S.fatigue=60; runNight('split',['cold'],null)"); assert.ok(h.run('S.night.fatigue') > a, '沒有先排好的，會被叫醒一次');
});

test('夜間運補：數過的照實際入帳，沒數的帳面照單子；架上一定是實際的數量', () => {
  const g = car(h => h.run('S.eve.car.rows.some(r=>r.real!==r.n)')), was = J(g, 'S.eve.car.rows.map(r=>[drugById[r.id].have,drugById[r.id].counted?drugById[r.id].have:drugById[r.id].book])');
  at(g, 'ramp'); g.run("eveDo('wait')"); assert.equal(g.run('S.eve.car.st'), 'here'); g.run("eveDo('car'); eveCount(0)"); assert.equal(g.run('S.eve.min'), g.run('S.eve.car.at+T.eveDark'));
  g.run('eveLamp(); eveCount(1)'); assert.equal(g.run('S.eve.min'), g.run('S.eve.car.at+T.eveDark+T.eveLit')); assert.ok(g.run('S.eve.expo') > 0); g.run('eveCarDone()');
  J(g, 'S.eve.car.rows').forEach((r, i) => { assert.equal(g.run(`drugById['${r.id}'].have`), was[i][0] + r.real); assert.equal(g.run(`drugById['${r.id}'].book`), was[i][1] + (i < 2 ? r.real : r.n)); });
  const have = J(g, 'DRUGS.map(d=>d.have)'); g.run("runNight('delegate',[],null)"); assert.deepEqual(J(g, 'DRUGS.map(d=>d.have)'), have, '不會入庫兩次'); assert.ok(g.run("S.night.ev.some(e=>e.title==='夜間運補'&&e.ok==='mid')"));
});

test('沒有人去接車，東西還是會到，只是沒有人點過', () => {
  const g = car(), id = g.run('S.eve.car.rows[0].id'), was = g.run(`drugById['${id}'].have`); g.run("runNight('delegate',[],null)"); assert.equal(g.run(`drugById['${id}'].have`), was + g.run('S.eve.car.rows[0].real')); assert.equal(g.run('S.eve.car.by'), 'nurse');
});

test('開過燈，隔天早上的曝光比較高；沒有這一格的舊存檔照樣能接', () => {
  const g = eve('LAMP'); g.run("S.eve.expo=EVE_LIGHT; runNight('delegate',[],null)"); const c = J(g, 'buildCarry()'), key = g.run('CARRY_KEY(DAY+1)');
  const next = x => loadGame({ seed: 'LAMP', day: 5, storage: { [key]: JSON.stringify(x) } }).run('CARRY?S.expo:-1'); const old = { ...c }; delete old.eveExpo; assert.equal(next(c) - next(old), g.run('EVE_LIGHT')); assert.ok(next(old) >= 0);
});

test('清點管制藥品：答錯要再數一次，不一樣的更正簿冊', () => {
  const g = eve(); g.run("DRUGS.filter(d=>d.st==='ctrl').forEach(d=>{ d.have=7; d.book=7; d.counted=false; })"); at(g, 'pharm'); g.run("eveDo('ctrl'); S.eve.ctrl.L[1].book=9; eveCtrl(false)"); assert.equal(g.run('S.eve.ctrl.i'), 0); assert.equal(g.run('S.eve.ctrl.miss'), true);
  g.run('eveCtrl(true); eveCtrl(true)'); assert.equal(g.run('S.eve.ctrl.i'), 1); const d = g.run('S.eve.ctrl.L[1].id'); g.run('eveCtrl(false); while(S.eve.open) eveCtrl(true)'); assert.equal(g.run(`drugById['${d}'].book`), 7); assert.equal(g.run('S.eve.did.ctrl'), true);
});

test('下班以後按「回調劑檯」不會壞掉', () => {
  const g = loadGame({ seed: 'BENCH' }); g.run("S.started=true; S.t=720; clockOut(); player.pos=[2.4,-.2]; goTo('pharm')"); assert.equal(g.run('S.task'), null);
});

test('整晚都走走看：面板沒有壞字，走進夜裡不動主亂數', () => {
  for (let s = 0; s < 6; s++) { const g = loadGame({ seed: 'NW' + s }), r = playShift(g, { seed: s + 1, skill: .8, who: { from: s % 2 ? 'owner' : 'clin', past: ['er', 'qa'], skills: [s % 2 ? 'tutor' : 'mentor'], also: [['emt1', 'ja', 'elec'], ['cook', 'drone', 'sign'], 'no'][s % 3], place: ['town', 'front'][s % 2] } }); assert.ok(!r.stuck, 's' + s);
    for (const [id, h] of g.html) if (id === 'detail') assert.ok(!/undefined|NaN|\$\{|\[object/.test(h), h.slice(0, 300)); assert.ok(g.run('!!S.night')); }
  const g = loadGame({ seed: 'RNG' }); g.run("setWho({from:'second',also:'no',place:'town'}); applyWho(); S.t=720; clockOut(); S.r=rng.at(); startEve(); for (const k in EVE_AT){ player.pos=eveSpot(k).slice(); tickEve(.1); eveActs(k).forEach(a=>eveDo(a.id)); }"); assert.equal(g.run('rng.at()===S.r'), true);
});

test('地面層：從車道口上去，待在上面會增加隔天的曝光，拉好遮光布會壓低；回地下室要回得來', () => {
  const g = eve('UP'); at(g, 'pub'); g.run("eveDo('climb')"); assert.equal(g.run('!!S.eve.up'), false, '只能從車道口上去');
  at(g, 'ramp'); g.run("eveDo('climb'); tickEve(.1)"); assert.equal(g.run('S.eve.here'), 'up'); assert.ok(g.run('S.eve.said.length') > 5); const e = g.run('S.eve.expo'); g.run("eveDo('sky')"); assert.ok(g.run('S.eve.expo') > e);
  const f = g.run('S.eve.expo'); g.run("eveDo('cover')"); assert.ok(g.run('S.eve.expo') < f); g.run("eveDo('flash')"); assert.match(g.run('S.eve.said'), /閃了三下/);
  assert.deepEqual(J(g, 'upClamp(99,99)'), J(g, '[UP.x+UP.w,UP.z+UP.s]')); g.run("eveGo('bed'); for(let i=0;i<300&&S.eve.go;i++) tickEve(.1)"); assert.equal(g.run('S.eve.here'), 'bed'); assert.equal(g.run('S.eve.up'), false);
});

test('盤旋的晚上不能上去；在上面直接去睡，人會回到地下室；壓低過的曝光帶到隔天、不會變負的', () => {
  const g = eve('UP2'); g.run('S.stage=3'); at(g, 'ramp'); g.run("eveDo('climb')"); assert.equal(g.run('!!S.eve.up'), false); g.run("S.stage=1; eveDo('climb'); S.eve.expo=-50; runNight('delegate',[],null)"); assert.ok(g.run('player.pos[1]') > -20);
  const c = J(g, 'buildCarry()'), h = loadGame({ seed: 'UP2', day: 5, storage: { [g.run('CARRY_KEY(DAY+1)')]: JSON.stringify(c) } }); assert.ok(h.run('CARRY&&S.expo>=0&&S.expo<6'));
});
