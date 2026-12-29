/* 題目不重複、空檔工作自己接著做、曝光度看得懂也管得到 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const J = (g, x) => JSON.parse(g.run(`JSON.stringify(${x})`));
const open = (seed = 'VAR', set = '') => { const g = loadGame({ seed }); g.run(`${set}; S.started=S.running=true; $('modal').hidden=true; JOBS.length=0; S.pending.length=0; S.t=60`); return g; };
const KEYS = 'JOBS.filter(j=>["rx","con","edu","emt2","crowd","lang","ass"].includes(j.kind)).map(j=>j.kind+"|"+(j.pid||"")+(j.d||"")+(j.topic||j.title||j.q||j.id||""))';

test('同一副牌連著玩：下一班很少遇到上一班的題目，而同一個種子永遠是同一場', () => {
  const run = s => J(loadGame({ seed: s }), KEYS);
  let same = 0, all = 0; for (const d of ['KQ7ZA', 'M2', 'ABCDEF']) for (let i = 1; i < 6; i++) { const a = new Set(run(`${d}-${i}`)), b = run(`${d}-${i + 1}`); all += b.length; same += b.filter(x => a.has(x)).length; }
  assert.ok(same / all < .15, `重複 ${Math.round(same / all * 100)}%`);
  assert.deepEqual(run('KQ7ZA-3'), run('KQ7ZA-3')); assert.deepEqual(run('CLASSA'), run('CLASSA'));
});

test('發牌：一輪發完之前不重複，一手裡不會有兩張一樣的，牌比要的少也不會卡住', () => {
  const at = (n, k, N = 10) => J(loadGame({ seed: 'DECK-' + n }), `deal([...Array(${N}).keys()],${k},'t',4)`);
  const a = [1, 2].flatMap(n => at(n, 4)); assert.equal(new Set(a).size, 8);
  for (let n = 1; n < 30; n++) { const h = at(n, 4); assert.equal(new Set(h).size, 4); }
  assert.equal(at(5, 4, 2).length, 2); assert.deepEqual(at(5, 4, 0), []);
});

test('開始值班才算用掉一手；別人的種子不會動到自己的牌組', () => {
  const g = loadGame({ seed: 'MYDECK-1', storage: { 'stillopen.deck': '{"id":"MYDECK","n":0}' } });
  assert.equal(g.run('newSeed()'), 'MYDECK-1'); g.run('useDeck()'); assert.equal(g.run('newSeed()'), 'MYDECK-2');
  const h = loadGame({ seed: 'OTHER-7', storage: Object.fromEntries(g.store) }); h.run('useDeck()'); assert.equal(h.run('newSeed()'), 'MYDECK-2');
  const bad = loadGame({ seed: 'X', storage: { 'stillopen.deck': '{"id":"<b>","n":-3}' } }); assert.match(bad.run('newSeed()'), /^[A-Z0-9]{1,8}-1$/);
});

test('同一個人的同一種藥，一場不會開兩張乾淨的處方', () => {
  for (let i = 1; i < 9; i++) for (const place of ['town', 'front']) { const g = loadGame({ seed: 'DUP-' + i });
    g.run(`setWho({from:'hosp',also:'no',place:'${place}'}); applyWho()`);
    const L = J(g, 'JOBS.filter(j=>j.kind==="rx"&&!j.flag).map(j=>j.pid+j.d)'); assert.deepEqual(L.filter((x, k) => L.indexOf(x) !== k), [], `${place} ${i}`); }
});

test('空檔工作：沒有人在等就自己接著做；有人在等、正在看結果、自己放下、設定關掉都不會動', () => {
  const g = open(); g.run('autoBg()'); assert.equal(g.run('S.bg.id'), 'count');
  g.run("var a=pushJob({...EXTRA_CONSULTS[0],kind:'con'})"); assert.equal(g.run('S.bg.hold'), true, '有人來就停');
  g.run('stopBg(); autoBg()'); assert.equal(g.run('S.bg'), null, '有人在等');
  g.run("a.status='done'; a.doneAt=S.t; a.picked=0; S.sel=a.n; autoBg()"); assert.equal(g.run('S.bg'), null, '結果還攤在面前');
  g.run('S.sel=null; autoBg()'); assert.equal(g.run('S.bg.id'), 'count', '接回做到一半的那一件');
  g.run('stopBg(); S.bgOff=true; autoBg()'); assert.equal(g.run('S.bg'), null, '自己放下的');
  g.run("S.bgOff=false; SET.auto='off'; autoBg()"); assert.equal(g.run('S.bg'), null, '設定關掉');
});

test('空檔工作都做完了就不再佔時間；隔三小時才再盤一次', () => {
  const g = open(); g.run('S.counted=S.iceReady=S.packReady=S.tidy=true; S.counts=[{t:60,off:0}]; autoBg()'); assert.equal(g.run('!S.bg'), true);
  g.run('S.t=60+RECOUNT_EVERY; autoBg()'); assert.equal(g.run('S.bg.id'), 'count');
});

test('曝光：全開會上升，省電慢慢退但累得快、雜事慢，停機退得最快；等的人多就升得更快', () => {
  const g = open(); const v = p => g.run(`S.genOn=true; S.dim=false; S.genPause=0; ${p}; heatNet()`);
  const full = v(''), dim = v("setPower('dim')"), off = v('setPower(20)');
  assert.ok(full > .1 && dim < -.05 && dim > -.15 && off < -.3, `${full} ${dim} ${off}`);
  assert.ok(g.run("setPower('full'); tiredBy()") < g.run("setPower('dim'); tiredBy()"));
  const bg = p => g.run(`S.bg=null; startBg('count'); setPower('${p}'); var r0=S.bg.remain; tickBg(1); r0-S.bg.remain`); assert.ok(bg('dim') < bg('full')); g.run('S.bg=null');
  g.run('for (let i=0;i<8;i++) pushJob({...EXTRA_CONSULTS[i],kind:"con"})'); assert.ok(v('') > full + .1);
});

test('升到第二級有人會開口提醒；省電退回第一級，也會提醒可以把燈開回來', () => {
  const g = open(); g.run("var said=[]; say=(a,b)=>said.push(b); S.expo=31.99; S.stage=1; tickThreat(1)"); assert.match(g.run("said.join()"), /關幾盞燈/);
  g.run("said=[]; setPower('dim'); S.expo=32.01; S.stage=2; for(let i=0;i<6;i++) tickThreat(1)"); assert.match(g.run("said.join()"), /開回來/);
});

test('第三級：車和志工停在外面，退下去才進來；天黑還沒退就不來了', () => {
  const g = open(); g.run("var c={kind:'logi',c:CONVOYS[0],mode:'give',t:60}; JOBS.push(c); S.nextJob=0; S.expo=70; S.stage=3; step(.01)");
  assert.equal(g.run("S.jobs.some(j=>j.kind==='logi')"), false); assert.equal(g.run('JOBS.length-S.nextJob'), 1, '還排在後面');
  g.run('S.expo=20; S.stage=1; S.t=80; step(.01)'); assert.equal(g.run("S.jobs.some(j=>j.kind==='logi')"), true);
  g.run('S.jobs.length=0; S.stage=3; S.expo=70; S.t=670'); assert.equal(g.run('heldOutside({...c})'), true); assert.equal(g.run('S.turned'), 1);
});

test('用電：面板打得開、選了就生效；配電室壞了或沒油就不能再開', () => {
  const g = open(); g.run('openPower()'); assert.match(g.run("$('sheet').innerHTML"), /窗口前的人/);
  g.run("closeModal(); setPower('dim')"); assert.equal(g.run('powerNow()'), 'dim');
  g.run("setPower(20)"); assert.equal(g.run('powerNow()'), 'off'); g.run("setPower('full')"); assert.equal(g.run('powerNow()'), 'full');
  g.run('S.genOn=false; S.genHit=true; setPower("full")'); assert.equal(g.run('powerNow()'), 'off');
  assert.doesNotThrow(() => g.run('expoAar(); openPower()'));
});

test('順手：排裝連續數對三次才有；照填的總數拿、用最省的剪法；數錯就重來，太累也不行', () => {
  const g = open(); g.run("const rx=(d,dose)=>{ const j=pushJob({kind:'rx',pid:33,d,dose,by:'張醫師',flag:null,t:S.t}); j.drug.have=j.drug.book=200; S.sel=j.n; j.counting=true; j.cnt={total:0,strips:0,loose:0}; return j; }; const c=ok=>judgeCount({n:1,drug:drugById.ibu,dose:'400 mg PO tid ×3 天份',counted:{total:ok?18:17,strips:1,loose:ok?8:7,want:18,right:ok,packRight:true}})");
  g.run('c(true);c(true)'); assert.equal(g.run('handy()'), false); g.run('c(true)'); assert.equal(g.run('handy()'), true);
  g.run("var j=rx('ibu','400 mg PO tid ×3 天份'); renderDetail()"); assert.match(g.run("$('detail').innerHTML"), /順手了/);
  g.run('quickStrips(j,18)'); assert.deepEqual(J(g, '[j.cnt.strips,j.cnt.loose]'), [1, 8]);
  assert.ok(Math.abs(g.run('cutTime(j.drug,j.cnt)') - g.run('bestCut(j.drug,8).t')) < .001); assert.equal(g.run("picksOf(j.drug,j.cnt).join('').split('1').length-1"), 8);
  g.run('quickStrips(j,20)'); assert.deepEqual(J(g, '[j.cnt.strips,j.cnt.loose]'), [2, 0]); assert.equal(g.run('picksOf(j.drug,j.cnt).every(m=>!m.includes("1"))'), true);
  g.run('S.fatigue=EXHAUSTED'); assert.equal(g.run('handy()'), false); g.run('S.fatigue=0; c(false)'); assert.equal(g.run('handy()'), false);
});

test('空檔時剛做完的那一件還沒看完，時鐘不走，也不會被下一個人換掉', () => {
  const g = open(); g.run("S.speed=1; autoBg(); var a=pushJob({...EXTRA_CONSULTS[0],kind:'con'}); a.status='done'; a.doneAt=S.t; a.picked=0; S.sel=a.n");
  assert.equal(g.run('clockRate(.1)'), 0); g.run('S.sel=null'); assert.equal(g.run('clockRate(.1)'), g.run('FLOW.bg'));
});

test('人多的地點加開的處方、現場和車，不會跟上一班一樣', () => {
  const L = [1, 2, 3, 4].map(k => { const g = loadGame({ seed: `GAPS-${k}` }); g.run("setWho({from:'clinic',also:'no',place:'front'}); applyWho()");
    return J(g, "JOBS.filter(j=>(j.kind==='rx'&&!j.bag&&!j.stat)||j.kind==='crowd'||j.kind==='logi').map(j=>j.kind==='rx'?'rx|'+j.pid+j.d+j.dose:j.kind==='crowd'?'crowd|'+j.id:'logi|'+j.c.f)"); });
  const rate = k => { let n = 0, rep = 0; L.slice(1).forEach((now, i) => { const was = new Set(L[i]); now.filter(x => x.startsWith(k)).forEach(x => { n++; if (was.has(x)) rep++; }); }); return rep / n; };
  assert.ok(rate('crowd') <= .1, `現場 ${rate('crowd')}`); assert.ok(rate('logi') <= .1, `車 ${rate('logi')}`); assert.ok(rate('rx') < .2, `處方 ${rate('rx')}`);
});

/* ---------- 地圖與身分 ---------- */
const brief = (place, seed = 'K7QF2A-2') => { const g = loadGame({ seed }); g.run(`setWho({from:'second',also:'no',place:'${place}'}); openBrief()`); return g; };

test('地圖：四個站上都看得到地方，先照原本的計畫選好；換了地方，班表就跟著換，主亂數不動', () => {
  for (const p of ['rural', 'town', 'city', 'front']) { const g = brief(p), at = g.run('rng.at()');
    assert.deepEqual(J(g, 'S.go'), J(g, 'planned().map(j=>j.from.where)')); const W = J(g, 'scoutSpots()'); assert.ok(W.length >= 7 && new Set(W).size === W.length);
    const P = J(g, 'scoutSpots().map(scoutAt)'); assert.ok(P.every(a => a.x > 3 && a.x < 97 && a.y > 3 && a.y < 97 && a.min >= 60 && a.min < 480), JSON.stringify(P));
    assert.ok(P.every((a, i) => P.every((b, k) => k <= i || Math.hypot(a.x - b.x, a.y - b.y) > 6)), p + ' 兩個點疊在一起');
    g.run('S.go=[scoutSpots()[5],scoutSpots()[6]]; applyWho()'); assert.deepEqual(J(g, 'planned().map(j=>j.from.where).sort()'), [W[5], W[6]].sort());
    assert.ok(g.run('JOBS.every((j,i)=>!i||j.t>=JOBS[i-1].t)')); assert.equal(g.run('rng.at()'), at); }
});

test('地圖：一個都不派也可以；派了越遠越顯眼，也多帶一項', () => {
  const g = brief('town'); g.run('S.go=[]; applyWho()'); assert.equal(g.run('planned().length'), 0);
  const h = brief('town'); h.run("S.spots=SCAV_FROM.map(f=>f.where)");
  const L = J(h, "S.spots.map(w=>{ const a=scoutAt(w), b=scoutBox(w); return [a.far,a.expo,b.rows.filter(r=>r.ok==='in').length,JSON.stringify(b)===JSON.stringify(scoutBox(w))]; })"), avg = f => { const X = L.filter(x => x[0] === f); return X.reduce((n, x) => n + x[2], 0) / X.length; };
  assert.ok(L.every(x => x[1] === (x[0] ? 6 : 3) && x[3])); assert.ok(avg(true) > avg(false) + .5, `${avg(true)} ${avg(false)}`);
});

test('白天可以加派一趟，只有一次；頭頂上有東西、太晚就不行；存檔接得回來', () => {
  const g = brief('town'); g.run("applyWho(); S.started=true; S.autopause=false; closeModal(false); $('modal').hidden=true; S.t=100; var w=scoutSpots().find(x=>!S.sent.includes(x)), n=JOBS.length; S.stage=3; sendScout(w)");
  assert.equal(g.run('JOBS.length-n'), 0); g.run('S.stage=1; S.t=500; sendScout(w)'); assert.equal(g.run('JOBS.length-n'), 0);
  g.run('S.t=100; sendScout(w)'); assert.equal(g.run('JOBS.length-n'), 1); assert.ok(g.run('JOBS.every((j,i)=>!i||i<=S.nextJob||j.t>=JOBS[i-1].t)')); assert.match(g.run('scoutWhyNot()'), /加派過/);
  assert.equal(g.run('saveGame()'), true); const h = loadGame({ seed: 'K7QF2A-2', storage: Object.fromEntries(g.store) }); h.run("restoreSave(readSave()); closeModal(false); $('modal').hidden=true; openMap()");
  assert.deepEqual(J(h, 'S.sent'), J(g, 'S.sent')); assert.ok(h.run("$('sheet').innerHTML").includes(g.run('w'))); assert.ok(!/undefined|NaN/.test(h.run("$('sheet').innerHTML")));
});

test('身分拆細：社區、醫院分組列出；以前的兩個選項不再列出，舊存檔照樣能用', () => {
  const g = loadGame({ seed: 'ID', storage: { 'stillopen.who': JSON.stringify({ from: 'hosp', also: 'no', place: 'town' }) } });
  assert.equal(g.run('lastWho().from'), 'ward'); g.run('openOrigin()'); const h = g.run("$('sheet').innerHTML");
  for (const n of ['負責藥師', '第二藥師', '住院調劑藥師', '門診調劑藥師', '諮詢審單藥師', '急診藥師', '中藥藥局藥師', '化療藥局藥師', '臨床藥師']) assert.ok(h.includes(n), n);
  assert.ok(!/data-v="(shop|hosp)"/.test(h)); g.run("setWho({from:'shop',also:'no',place:'town'})"); assert.equal(g.run('me().from'), 'shop'); assert.equal(g.run('T.crowd'), 3);
});
