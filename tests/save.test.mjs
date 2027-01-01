/* 主選單、班中存檔與設定 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const open = (seed, store) => loadGame({ seed, storage: store ? Object.fromEntries(store) : {} });
const idle = '!S.over && !S.task && !S.parked && !(S.taskStack||[]).length && !S.modalQ.length && $("modal").hidden';
/** 玩到某個時間之後的第一個空檔，存檔；回傳那一刻的存檔內容 */
function playTo(seed, t, who) {
  const g = open(seed); let store = null;
  class Stop extends Error {}
  try { playShift(g, { seed: 5, who, onStep: () => { if (g.run(`S.t>${t} && ${idle}`)) { assert.equal(g.run('saveGame()'), true); store = new Map(g.store); throw new Stop(); } } }); }
  catch (e) { if (!(e instanceof Stop)) throw e; }
  assert.ok(store, '應該遇得到空檔'); return { g, store };
}
const state = g => g.run('JSON.stringify(packState(saveRoots()))');

// 後兩個選過身分：外面的傳聞、決定、附近的設施都在班裡
const ME = place => ({ from: 'second', also: 'no', place, since: 'd7' });
for (const [seed, t, who] of [['SAV1', 90], ['SAV2', 330], ['SAV3', 520], ['SAV4', 260, ME('town')], ['SAV5', 480, ME('front')]])
  test(`存檔再讀回來，跟沒有離開過一樣（${seed}，過了 ${t} 分${who ? '，選過身分' : ''}）`, () => {
    const { g: a, store } = playTo(seed, t, who);
    const b = open(seed, store);
    assert.match(b.dom.get('sheet').innerHTML, /還有 \d+ 件在等/, '選單上看得到存檔');
    b.dom.get('m-cont').onclick();
    assert.equal(b.run('S.sel===null||pending().every(j=>j.kind!=="rx"||(j.drug===drugById[j.drug.id]&&j.pat===patById[j.pat.id]))'), true, '工作單指的還是遊戲裡的那個藥、那個人');
    // 之後兩邊用一樣的步調往前走，發生的事要一樣
    for (const g of [a, b]) { g.run('S.autopause=true; S.bg=null; S.bgPaused=null; S.log.length=0; S.modalQ.length=0; closeModal(false); S.sel=null; S.speed=1; S.skip=null; S.skipTo=0; S.wasRunning=false; S.running=false; speech.q.length=0; speech.cur=null; saveRoots().S.jobs.forEach(j=>{ delete j.seen; delete j.form; })'); }
    assert.equal(state(a), state(b));
    for (const g of [a, b]) g.run(`for (let i=0;i<900 && !S.over;i++){ if (!$('modal').hidden){ S.modalQ.length=0; closeModal(false); } S.running=true; S.t+=.1; step(.1); }`);
    assert.equal(a.run('JSON.stringify([S.t,S.log,S.fuel,S.expo,S.jobs.map(j=>[j.n,j.kind,j.status]),DRUGS.map(d=>[d.have,d.book]),rng.at()])'),
      b.run('JSON.stringify([S.t,S.log,S.fuel,S.expo,S.jobs.map(j=>[j.n,j.kind,j.status]),DRUGS.map(d=>[d.have,d.book]),rng.at()])'));
  });

test('手上的事做到一半時不存，也不會蓋掉上一份', () => {
  const g = open('SAVT'); g.run('S.started=true; closeModal(false)');
  assert.equal(g.run('saveGame()'), true); const was = g.store.get('stillopen.save');
  g.run("S.t=50; startWork('測試',5,()=>{})");
  assert.equal(g.run('saveGame()'), false); assert.equal(g.store.get('stillopen.save'), was);
  g.run('S.parked=S.task; S.task=null'); assert.equal(g.run('saveGame()'), false, '先放下的事也算做到一半'); assert.equal(g.store.get('stillopen.save'), was);
});

test('存檔壞掉、或是別的版本的，當作沒有存檔', () => {
  for (const bad of ['', '{', '{"v":1}', '{"v":1,"kind":"shift","seed":"A B","day":4}', '{"v":99,"kind":"next","seed":"AB","day":5}', '[]', '7'])
    { const g = open('BADS', new Map([['stillopen.save', bad]])); assert.equal(g.run('readSave()'), null, bad); assert.equal(g.dom.get('m-cont').disabled, true); }
  // 看起來對、裡面是壞的：不能停在放回一半的狀態
  const g = open('BADS', new Map([['stillopen.save', JSON.stringify({ v: 1, kind: 'shift', seed: 'BADS', day: 4, t: 9, left: 1, rng: 5, nodes: Array(12).fill({ o: {} }) })]]));
  g.dom.get('m-cont').onclick(); assert.equal(g.store.has('stillopen.save'), false);
});

test('白班結束後，選單的「繼續遊戲」接到隔天早上', () => {
  const g = open('NEXT'); playShift(g, { seed: 2 });
  const b = open('NEXT', g.store); assert.match(b.dom.get('sheet').innerHTML, /第五天早上/);
});

test('上一版的玩家回來：只有隔天的交接資料、沒有新格式的存檔，也要能接著第五天', () => {
  const g = open('OLDV'); playShift(g, { seed: 2 }); const old = new Map([...g.store].filter(([k]) => k.startsWith('stillopen.carry.')));
  assert.equal(old.size, 1);
  const b = loadGame({ seed: 'OLDV', day: 5, storage: Object.fromEntries(old) });
  assert.equal(b.dom.get('m-cont').disabled, false); assert.match(b.dom.get('sheet').innerHTML, /第五天早上/);
  b.dom.get('m-cont').onclick(); assert.equal(b.run('takeGo()'), 'new');
  assert.equal(loadGame({ seed: 'OLDV', day: 5 }).dom.get('m-cont').disabled, true, '沒有交接資料就沒有東西可以接');
});

test('設定：壞掉的值用預設；從班中選單進設定再回來，時間會繼續走', () => {
  const g = open('SETS', new Map([['stillopen.set', JSON.stringify({ vol: 900, pace: 'toString', read: 'stop', text: 3 })]]));
  assert.deepEqual(JSON.parse(g.run('JSON.stringify([SET.vol,SET.pace,SET.read,SET.text])')), [60, 'std', 'stop', 'std']);
  g.run('S.started=true; closeModal(false); setSpeed(2); openPause()'); assert.equal(g.run('S.running'), false);
  g.dom.get('p-set').onclick(); g.dom.get('setback').onclick(); g.dom.get('p-go').onclick();
  assert.equal(g.run('S.running && $("modal").hidden'), true);
});

test('第一次打開工作單時時鐘放慢，讀過或動手之後照常', () => {
  const run = (read, prep = '') => { const g = open('READ', new Map([['stillopen.set', JSON.stringify({ clock: 'live', read, autopause: 'off' })]]));
    g.run(`S.started=true; closeModal(false); S.t=0; JOBS.length=0; pushJob(RAW_JOBS.find(j=>j.kind==='con')); setSpeed(1); ${prep}`); g.frame(100); g.frame(300);
    const t = g.run('S.t'); for (let i = 0; i < 20; i++) g.frame(100); return g.run('S.t') - t; };
  const off = run('off'), slow = run('slow'), stop = run('stop');
  assert.ok(Math.abs(off - .8) < .05, `照常：${off}`); assert.ok(Math.abs(slow - .16) < .05, `放慢：${slow}`); assert.ok(stop < .001, `停下：${stop}`);
  assert.ok(Math.abs(run('stop', "startWork('測試',50,()=>{})") - .8) < .05, '動手之後要照常走');
});

test('審題頁：每一類都列得出來，每一題都有內容，搜尋與意見找得回同一題', () => {
  const g = open('REVW'); g.run('openReview(openMenu)');
  const r = JSON.parse(g.run(`JSON.stringify(Object.keys(REVIEW).map(k=>{ const L=reviewItems(k); return [k, L.length, new Set(L.map(x=>x.id)).size, L.map(reviewCard).join('')]; }))`));
  for (const [k, n, ids, html] of r) { assert.ok(n > 0, k); assert.equal(ids, n, `${k} 的代號不重複`); assert.doesNotMatch(html, /undefined|\[object|NaN/, k); }
  g.run(`reviewUI.cat='con'; reviewUI.q=''; reviewNotes={[reviewItems('con')[0].id]:'<b>劑量再確認</b>'}; reviewUI.only='noted'`);
  assert.equal(g.run('reviewList().length'), 1); assert.match(g.run('reviewExport()'), /^【跨職類諮詢】.*\n意見：<b>劑量再確認/);
  assert.match(g.run('reviewCard(reviewList()[0])'), /&lt;b&gt;劑量/);
});

test('審題頁分成兩大類：題目處方、藥品品項；搜尋只找目前這一類，另一類告訴你找到幾項', () => {
  const g = open('REVG'); g.run('openReview(openMenu)');
  assert.deepEqual(JSON.parse(g.run('JSON.stringify([Object.values(RV_GROUP),catsOf("quiz").length+catsOf("drug").length===Object.keys(REVIEW).length])')), [['題目處方維護', '藥品品項維護'], true]);
  g.run("reviewUI.cat='chron'; reviewUI.only='all'; reviewUI.q='Bisoprolol'");
  assert.ok(g.run("reviewList().every(x=>/^(chron|scav|stock|shelf|pens)\\|/.test(x.id))")); assert.ok(g.run("reviewList().length")>=2); assert.ok(g.run("reviewList('quiz').length")>=1);
});

test('存檔時是暫停的，按「繼續值班」之後時間要走；清單上寫的是真的等了幾分鐘', () => {
  const a = open('RESU');
  a.run(`S.started=true; closeModal(false); S.autopause=false; S.t=100; pushJob(RAW_JOBS.find(x=>x.kind==='rx')); S.t=112; S.running=false; S.modalQ.length=0; if (!$('modal').hidden) closeModal(false); var ok=saveGame()`); assert.equal(a.run('ok'), true);
  const g = open('RESU', a.store); g.dom.get('m-cont').onclick();
  assert.equal(g.run('S.running'), false); assert.match(g.dom.get('sheet').innerHTML, /12 分/);
  g.dom.get('p-go').onclick(); assert.equal(g.run('S.running'), true);
});

test('題庫更新過之後讀舊存檔：藥品與傷患資料用目前這一版，庫存用存檔的', () => {
  const { store } = playTo('SAV1', 90), s = JSON.parse(store.get('stillopen.save'));
  const top = s.nodes[0].o, item = (k, id) => s.nodes[s.nodes[top[k].r].find(v => s.nodes[v.r].o.id === id).r].o;
  // 假裝存檔是上一版留下的：藥名與過敏史寫的是舊的，而且那時候還沒有這一種藥
  item('DRUGS', 'ibu').n = '舊的藥名'; item('DRUGS', 'ibu').have = 7; item('PATIENTS', 1).allergy = '舊的過敏史';
  s.nodes[top.DRUGS.r] = s.nodes[top.DRUGS.r].filter(v => s.nodes[v.r].o.id !== 'vac_new' && s.nodes[v.r].o.id !== 'epi');
  s.bank = 'old'; store.set('stillopen.save', JSON.stringify(s));
  const g = open('SAV1', store), was = g.run('JSON.stringify([drugById.ibu.n,patById[1].allergy,DRUGS.length])');
  g.dom.get('m-cont').onclick();
  assert.equal(g.run('JSON.stringify([drugById.ibu.n,patById[1].allergy,DRUGS.length])'), was);
  assert.equal(g.run('drugById.ibu.have'), 7); assert.equal(g.run('DRUGS.every(d=>d===drugById[d.id])'), true);
  assert.match(g.dom.get('sheet').innerHTML, /題目更新過/);
});

test('審題意見：存成檔案再讀回來一模一樣；兩台電腦寫的不一樣就都留著；不認得的代號不收', () => {
  const g = loadGame({ seed: 'RVF' }); assert.equal(g.run('reviewFile()'), null);
  g.run("reviewNotes={[reviewItems('con')[2].id]:'第一行\\n第二行', 'play|fun':'配藥那一段'}; var F=reviewFile(new Date(2026,11,30,9,5))");
  assert.equal(g.run('F.name'), 'review-20261230-0905.md'); const was = g.run('JSON.stringify(reviewNotes)');
  assert.equal(g.run("reviewNotes={}; JSON.stringify(reviewImport(F.text))"), '{"n":2,"lost":0}'); assert.equal(g.run('JSON.stringify(reviewNotes)'), was);
  g.run("reviewNotes['play|fun']='另一台寫的'; reviewImport(F.text.replace(/\\n/g,'\\r\\n'))"); assert.match(g.run("reviewNotes['play|fun']"), /另一台寫的\n配藥那一段/); g.run('reviewImport(F.text)'); assert.equal(g.run("reviewNotes['play|fun'].match(/配藥那一段/g).length"), 1);
  assert.equal(g.run("JSON.stringify(reviewImport('意見：x\\n代號：沒有這題'))"), '{"n":0,"lost":1}');
});

test('8 倍速的時候不會每一秒都整場存一次；第一次空檔馬上存；切走時照樣存得到', () => {
  const g = open('SAV6'); g.dom.get('m-new').onclick(); g.dom.get('o-go').onclick(); g.dom.get('start').onclick(); g.store.delete('stillopen.save');
  g.run('S.modalQ.length=0; closeModal(false); S.task=null; var clk=1e12, N=0; Date.now=()=>clk; saveGame=(f=>()=>{ const ok=f(); if (ok) N++; return ok; })(saveGame); lastSave=savedAt=-1e9;');
  g.run('autoSave()'); assert.equal(g.run('N'), 1, '從來沒有存過：馬上存');
  g.run('for (let i=0;i<20;i++){ S.t+=2; clk+=500; autoSave(); }'); assert.ok(g.run('N') >= 4 && g.run('N') <= 5, `十秒裡存了 ${g.run('N') - 1} 次`);
  g.run('S.t+=1; var was=N; clk+=10; saveGame()'); assert.equal(g.run('N-was'), 1, '直接叫它存的不受間隔限制');
});
