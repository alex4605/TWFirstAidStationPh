/* 防止壞掉：故意弄壞每一段，看遊戲撐不撐得住；存檔隨便改壞，網頁都要開得起來；畫面上的按鈕都點得下去 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const shift = (seed, soft, opt = {}) => { const g = loadGame({ seed, ...opt }); for (let i = 0; i < 5; i++) g.frame(100); g.run("S.modalQ.length=0; setWho({from:'second',also:'no',place:'town'}); applyWho(); S.started=true; closeModal(false); JOBS.length=0; S.pending=[]; S.autopause=false; S.running=true; syncSpeed()"); if (soft) g.run('TROUBLE.strict=false'); return g; };
const go = (g, n) => { for (let i = 0; i < n; i++) g.frame(100); };

test('畫面一直出錯：關掉 3D，時間照走、面板照畫', () => {
  const g = shift('GD1', true); g.run("onResize=()=>{}; renderer={getContext:()=>null}; render3D=()=>{ throw new Error('畫不出來'); }"); const t = g.run('S.t'); go(g, 30);
  assert.equal(g.run('renderer'), null); assert.ok(g.run('S.t') > t && g.run('S.running')); assert.ok(g.run("document.documentElement.classList.contains('no3d')")); assert.equal(g.run('TROUBLE.seen.length'), 1, '同樣的錯只記一次');
});
test('劇情出錯一次：那件事跳過，繼續跑；出錯的時候不存檔，蓋不掉上一份好的', () => {
  const g = shift('GD2', true); go(g, 60); assert.ok(g.run('saveGame()')); const was = g.store.get('stillopen.save');
  g.run("var once=0, tb=tickBg; tickBg=dt=>{ if (once++<3) throw new Error('壞一下'); tb(dt); }; lastSave=-1e9"); go(g, 3); assert.equal(g.store.get('stillopen.save'), was);
  const t = g.run('S.t'); go(g, 20); assert.ok(g.run('S.t') > t && !g.run('TROUBLE.stop')); assert.notEqual(g.store.get('stillopen.save'), was, '好了以後接著存');
});
test('劇情一直出錯：停下來，說進度存到幾點，可以從存檔接回去，也可以先繼續看', () => {
  const g = shift('GD3', true); go(g, 60); g.run('saveGame()'); g.run("step=()=>{ throw new Error('<b>壞了</b>'); }"); go(g, 20);
  const h = g.run("$('sheet').innerHTML"); assert.match(h, /這裡出了問題/); assert.match(h, /進度存到/); assert.doesNotMatch(h, /<b>壞了/); assert.match(h, /&lt;b&gt;壞了/); assert.ok(!g.run('S.running'));
  g.run("$('tb-go').onclick()"); assert.ok(g.run("$('modal').hidden&&!TROUBLE.stop")); go(g, 20); assert.match(g.run("$('sheet').innerHTML"), /這裡出了問題/, '還是壞的就再說一次');
  g.run("$('tb-back').onclick()"); assert.equal(g.store.get('stillopen.go'), 'resume');
});
test('一塊面板畫壞了，其他的照樣更新', () => {
  const g = shift('GD4', true); g.run("renderQueue=()=>{ throw new Error('佇列'); }; var painted=0, rd=renderDetail; renderDetail=()=>{ painted++; rd(); }"); g.run('dirty.q=dirty.detail=true; uiClock=-1e9; flushUI()'); assert.equal(g.run('painted'), 1);
});
test('測試裡不會把錯誤藏起來', () => { const g = shift('GD5'); g.run("step=()=>{ throw new Error('要看得到'); }"); assert.throws(() => go(g, 5), /要看得到/); });

/* 存檔：每次隨機改壞幾個地方。可以當作沒有存檔，不可以開不起來，也不可以變成一個算不出來的狀態 */
const prng = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
function spoil(o, r, n) {
  const all = [], top = []; const walk = (x, d, p) => { if (!x || typeof x !== 'object' || d > 6) return; for (const k of Object.keys(x)) { all.push([x, k]); if (p !== 'drugs' && p !== 'patients' && d < 4) top.push([x, k]); walk(x[k], d + 1, p || k); } }; walk(o, 0);
  for (let i = 0; i < n; i++) { const spots = r() < .3 ? all : top, [x, k] = spots[Math.floor(r() * spots.length)], v = [null, -1, 1e9, 'x', [], {}, true, undefined][Math.floor(r() * 8)]; if (v === undefined) delete x[k]; else x[k] = v; }
  return o;
}
const NUMS = "[S.t,S.fuel,S.fatigue,S.expo,S.fridge,...DRUGS.flatMap(d=>[d.have,d.book])].every(Number.isFinite)";
for (const part of [0, 1, 2, 3]) test(`接續的存檔被改壞（第 ${part + 1} 組）：開得起來、開得了站、數字都還是數字`, () => {
  const a = shift('FZ', false, { day: 6 }); go(a, 40); a.run('clockOut()'); const c = JSON.stringify(a.run('buildCarry()'));
  for (let i = part * 30; i < part * 30 + 30; i++) { const r = prng(i * 7919 + 11), s = JSON.stringify(spoil(JSON.parse(c), r, 1 + Math.floor(r() * 4)));
    const g = loadGame({ seed: 'FZ', day: 7, storage: { 'stillopen.carry.FZ.7': s } });
    try { g.run("openBrief(); $('start').onclick()"); go(g, 15); } catch (e) { assert.fail(`第 ${i} 種：${e.message}\n${e.stack.split('\n')[1]}`); }
    assert.ok(g.run(NUMS), `第 ${i} 種：有數字壞掉 ${g.run("JSON.stringify([S.t,S.fuel,S.fatigue,S.expo,S.fridge,DRUGS.filter(d=>!Number.isFinite(d.have)||!Number.isFinite(d.book)).map(d=>[d.id,d.have,d.book])])")}`); assert.ok(g.run('DRUGS.every(d=>d.have>=0)'), `第 ${i} 種：庫存是負的`); }
});
test('班中存檔被改壞或剪斷：不是接得回去，就是回到選單', () => {
  const a = shift('FS', false); go(a, 200); a.run('S.task=null; S.modalQ.length=0; closeModal(false); saveGame()'); const s = a.store.get('stillopen.save'); assert.ok(s);
  for (let i = 0; i < 14; i++) { const r = prng(i * 104729 + 3), x = i < 4 ? s.slice(0, Math.floor(s.length * r())) : JSON.stringify(spoil(JSON.parse(s), r, 2));
    const g = loadGame({ seed: 'FS', storage: { 'stillopen.save': x } }); g.run('TROUBLE.strict=false');
    try { g.run('{ const s=readSave(); if (s && s.kind==="shift") resumeSave(s); else openMenu(); }'); go(g, 10); } catch (e) { assert.fail(`第 ${i} 種：${e.message}\n${e.stack.split('\n')[1]}`); } }
});

/* 整班的狀態：隨時都要成立的事 */
const RULES = `(()=>{ const o=[], ok=(c,t)=>{ if (!c) o.push(t); };
  const ns=S.jobs.map(j=>j.n); ok(new Set(ns).size===ns.length,'工作編號重複'); ok(S.jobs.every(j=>['pending','done','gone','returned','missed'].includes(j.status)),'沒見過的狀態 '+S.jobs.map(j=>j.status).find(s=>!['pending','done','gone','returned','missed'].includes(s)));
  ok(S.sel==null||ns.includes(S.sel),'選到不存在的工作'); ok(S.jobs.every(j=>j.kind in DETAIL&&j.kind in KN),'沒有面板的工作');
  ok(S.t>=0&&S.t<=720.5,'時間 '+S.t); ok(S.fatigue>=0&&S.fatigue<=100,'疲勞 '+S.fatigue); ok(S.fuel>=0,'油 '+S.fuel); ok(S.expo>=-10&&S.expo<=200,'曝光 '+S.expo); ok([1,2,3,4].includes(S.stage)||S.stage===0,'級數 '+S.stage);
  ok(DRUGS.every(d=>Number.isInteger(d.have)&&d.have>=0&&Number.isFinite(d.book)),'庫存 '+DRUGS.filter(d=>!Number.isInteger(d.have)||d.have<0).map(d=>d.id+d.have)); ok(S.nextJob<=JOBS.length,'排程'); ok(JOBS.slice(S.nextJob).every((j,i,L)=>!i||L[i-1].t<=j.t),'排程沒有照時間排');
  ok(!S.task||S.task.remain<=S.task.total+1e-6,'作業時間'); ok(player.pos.every(Number.isFinite),'人不見了'); return o.join('、'); })()`;
for (const seed of [11, 12, 13]) test(`整班隨時都成立的規矩（${seed}）`, () => {
  const g = loadGame({ seed: 'INV' + seed }); let n = 0;
  const r = playShift(g, { seed, rest: true, onStep: (x, i) => { if (i % 40) return; n++; const bad = x.run(RULES); assert.equal(bad, '', `第 ${i} 格`); } });
  assert.ok(!r.stuck && n > 20);
});

test('選單、設定、審題、說明、版本沿革：看得到的按鈕都點一遍，不會丟錯，也沒有寫壞的字', () => {
  for (const open of ['openMenu()', 'openPause()', "openSettings&&openSettings()", 'openReview(openMenu)', 'openDoc(openMenu)', 'openPower()', 'openMap()', 'openHistory&&openHistory()']) {
    const probe = shift('BT', false); const fn = open.replace(/&&.*$/, '').replace(/\(.*$/, ''); if (!probe.run(`typeof ${fn}==='function'`)) continue;
    probe.run(open); const n = probe.run("$('sheet').querySelectorAll('button').length"); 
    for (let i = 0; i < Math.min(n, 25); i++) { const g = shift('BT', false); g.run(open); const b = g.dom.get('sheet').querySelectorAll('button')[i]; if (!b || b.disabled) continue;
      try { g.dom.click(b); go(g, 2); } catch (e) { assert.fail(`${open} 第 ${i} 個按鈕：${e.message}\n${e.stack.split('\n')[1]}`); } assert.doesNotMatch(g.run("$('sheet').innerHTML"), /undefined|NaN|\[object/, `${open} 第 ${i} 個按鈕`); } }
});
