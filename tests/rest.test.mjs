/* 輪替：請人代班，留在站裡休息一兩天 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

/** 第七天晚上有人來輪替，選了休息 n 天，睡到隔天，回傳存檔 */
function accept(seed, n, opt = {}) {
  const g = loadGame({ seed, day: 7, ...opt });
  g.run("setWho(me()); S.who=me(); applyWho(); S.started=true; for (const q in FAREWELL) FAREWELL[q].p=q==='relief'?1:0; openEve()");
  assert.ok(g.run("!!$('sheet').querySelector('#fw-rest1')"), '有休息的選項'); g.run(`$('fw-rest${n}').onclick()`);
  assert.match(g.run("$('sheet').innerHTML"), /代班藥師/); g.run("$('eve-bed').onclick()");
  assert.equal(g.run('S.night.mode'), 'rest'); assert.match(g.run("$('sheet').innerHTML"), /行動後檢討/, '答應的那一天照樣有檢討'); assert.doesNotMatch(g.run("$('sheet').innerHTML"), /undefined|NaN|夜班沒有藥師。<\/div>/);
  return g;
}
const next = (g, seed, day) => loadGame({ seed, day, storage: { ['stillopen.carry.' + seed + '.' + day]: JSON.stringify(g.run('buildCarry()')) } });

test('輪替可以留下來休息：說幾天就是幾天，那幾天沒有工作單、不評分，之後照常上班', () => {
  const g = accept('REST2', 2); let h = next(g, 'REST2', 8);
  assert.ok(h.run('S.off&&S.rest.left===1')); h.run('openBrief()'); assert.match(h.run("$('sheet').innerHTML"), /你休息/); h.run("$('start').onclick()");
  assert.equal(h.run('JOBS.length'), 0); assert.ok(h.run('S.running&&offDay()')); assert.ok(!h.run("document.body.classList.contains('inmenu')"), '面板要出來，不能停在選單的樣子');
  const t0 = h.run('S.t'); for (let i = 0; i < 50; i++) h.frame(100); assert.equal(h.run('S.t'), t0, '沒有做事，時間不走');
  h.run("restGo('pub')"); for (let i = 0; i < 300 && h.run('!!S.restAt'); i++) h.frame(100); h.frame(100); assert.equal(h.run('S.restHere'), 'pub'); assert.equal(h.run('S.t'), t0, '走路不花時間');
  const f = h.run('S.fatigue=40'); h.run("restDo('eat')"); for (let i = 0; i < 60 && h.run('!!S.task'); i++) h.frame(100); assert.ok(h.run('S.t') >= t0 + 29 && h.run('S.fatigue') < f); h.run("restDo('eat')"); assert.ok(!h.run('!!S.task'), '一天一次');
  assert.equal(h.run("pushJob({kind:'rx'})"), null); assert.equal(h.run('S.jobs.length'), 0); assert.ok(h.run('saveGame()'), '休息日也能存檔');
  h.run("$('btn-aar').onclick()"); assert.match(h.run("$('sheet').innerHTML"), /就這樣過/); h.run("$('endnow').onclick()"); for (let i = 0; i < 200 && h.run('!S.over'); i++) h.frame(100);
  assert.match(h.run("$('sheet').innerHTML"), /休息日的晚上/); h.run("$('eve-walk').onclick()"); assert.ok(h.run('eveOn()&&!S.eve.car')); assert.ok(!h.run("eveActs('pharm').some(a=>['pack','orders','ctrl'].includes(a.id))"), '夜裡也沒有工作');
  h.run('openHandover()'); assert.match(h.run("$('sheet').innerHTML"), /休息日結束/); assert.doesNotMatch(h.run("$('sheet').innerHTML"), /undefined|NaN/); assert.equal(h.run('Object.values(S.comp).reduce((a,c)=>a+c.good+c.bad,0)'), 0, '不評分');
  assert.ok(h.run("DRUGS.every(d=>d.have>=0&&d.book>=0)"));
  h = next(h, 'REST2', 9); assert.ok(h.run('S.off&&S.rest.left===0')); h.run('openBrief()'); h.run("$('start').onclick()"); h.run('clockOut(); openHandover()');
  h = next(h, 'REST2', 10); assert.ok(h.run('!S.off&&!S.rest&&S.fresh')); h.run('openBrief()'); assert.match(h.run("$('sheet').innerHTML"), /累得比較慢/); assert.ok(h.run('JOBS.length') > 10); assert.match(h.run('diaryAll().map(x=>x.note).join()'), /休息一天/);
});
test('停火那一天一定是自己值班；舊存檔、壞掉的休息欄位都當作沒有', () => {
  const g = loadGame({ seed: 'RESTZ', day: 7 }); g.run('S.who=me()');
  for (const [left, n] of [[0, 0], [1, 0], [2, 1], [3, 2], [9, 2]]) { const m = g.run(`Math.max(0,Math.min(REST_MAX,${left}-1))`); assert.equal(m, n); }
  for (const r of ['undefined', 'null', '5', '{}', '{left:-1}', '{left:9}', "{left:'2'}"]) assert.equal(g.run(`restOf({rest:${r}})`), null, r);
  const c = accept('RESTC', 1).run('buildCarry()'); delete c.rest; const h = loadGame({ seed: 'RESTC', day: 8, storage: { 'stillopen.carry.RESTC.8': JSON.stringify(c) } }); assert.ok(h.run('!!CARRY&&!S.off&&!S.rest'));
});
test('休息日可以上地面、可以離開；亂按的玩家也走得完一天', () => {
  const g = next(accept('RESTB', 1), 'RESTB', 8); g.run('openBrief()'); g.run("$('start').onclick()");
  g.run("player.pos=spotOf('ramp').slice(); openGate()"); assert.ok(g.run("gateOn()&&gateActs().some(a=>a.id==='climb')")); g.run("gate().warned=true; gateDo('climb')"); for (let i = 0; i < 100 && g.run('!!S.task'); i++) g.frame(100); assert.ok(g.run('dayUp()')); assert.ok(g.run("gateActs().some(a=>a.id==='leave')"));
  g.run("gateDo('down'); gateDo('back')"); assert.ok(g.run('!gateOn()'));
  for (const seed of [1, 2, 3]) { const h = next(accept('RESTB' + seed, 1), 'RESTB' + seed, 8); h.run('openBrief()'); const r = playShift(h, { seed }); assert.ok(!r.stuck, 'seed ' + seed); assert.match(h.run("$('sheet').innerHTML"), /休息日結束|你離開了|整站撤離|家人找來了/); }
});
