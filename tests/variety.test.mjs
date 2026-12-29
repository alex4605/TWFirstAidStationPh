/* 題目不重複、空檔工作自己接著做、曝光度看得懂也管得到 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { playShift } from './lib/bot.mjs';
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

test('第幾天進站：越晚本站的藥越少、搜刮來的越多；管制藥品的帳永遠對得上；標準那一天什麼都不變', () => {
  const at = since => { const g = loadGame({ seed: 'SINCE-1' }), r = g.run('rng.at()'), was = J(g, 'DRUGS.map(d=>[d.have,d.book])'); g.run(`setWho({from:'second',also:'no',place:'town',since:'${since}'}); applyWho()`); assert.equal(g.run('rng.at()'), r);
    return { g, was, now: J(g, 'DRUGS.map(d=>[d.have,d.book])'), sum: g.run('DRUGS.reduce((a,d)=>a+d.have/d.q,0)/DRUGS.length'), odd: g.run('(S.odd||[]).length'), asks: g.run('S.pending.filter(c=>c.odd).length'), fuel: g.run('S.fuel'), name: g.run('dayName(DAY)'), ctrl: g.run("DRUGS.filter(d=>d.st==='ctrl').every(d=>d.have===d.book&&d.counted)") }; };
  const [a, b, c, d] = ['d2', 'd4', 'd7', 'd12'].map(at); assert.deepEqual(b.was, b.now);
  assert.ok(a.sum > .7 && a.sum > b.sum && b.sum > c.sum && c.sum > d.sum && d.sum > .03, [a, b, c, d].map(x => x.sum).join()); assert.ok(a.odd <= 1 && b.odd < c.odd && c.odd < d.odd && d.odd >= 24);
  assert.ok(d.asks <= b.asks + 3, `${d.asks} ${b.asks}`); assert.ok(a.fuel > b.fuel && b.fuel > d.fuel); assert.deepEqual([a, b, c, d].map(x => x.name), ['第二天', '第四天', '第七天', '第十二天']); assert.ok([a, b, c, d].every(x => x.ctrl));
  assert.ok(d.g.run("DRUGS.every(d=>d.have>=0&&d.book>=0&&Number.isInteger(d.have)&&Number.isInteger(d.book))"));
  for (const x of [a, c, d]) assert.ok(!x.g.run("JOBS.some(j=>['con','ass'].includes(j.kind)&&JSON.stringify(j).includes('第四天'))"));
});

test('第幾天進站：存檔、隔天都接得上，日子接著往下數，庫存不會再套一次', () => {
  const g = loadGame({ seed: 'SINCE-1' }); g.run("setWho({from:'second',also:'no',place:'town',since:'d12'}); applyWho(); S.started=true; closeModal(false); $('modal').hidden=true"); assert.equal(g.run('saveGame()'), true);
  const h = loadGame({ seed: 'SINCE-1', storage: Object.fromEntries(g.store) }); h.run('openMenu()'); assert.match(h.run("$('sheet').innerHTML"), /第十二天 08:00/);
  h.run('restoreSave(readSave())'); assert.equal(h.run('dayName(DAY)'), '第十二天'); assert.deepEqual(J(h, 'DRUGS.map(d=>d.have)'), J(g, 'DRUGS.map(d=>d.have)'));
  g.run('goNextDay()'); const n = loadGame({ seed: 'SINCE-1', day: 5, storage: Object.fromEntries(g.store) }); assert.equal(n.run('dayName(DAY)'), '第十三天');
  const have = J(n, 'DRUGS.map(d=>d.have)'); n.run('applyWho()'); assert.deepEqual(J(n, 'DRUGS.map(d=>d.have)'), have); assert.ok(n.run('S.odd.filter(x=>x.old).length') >= 20); assert.ok(n.run('S.pending.filter(c=>c.odd).length') <= 8);
});

test('開局畫面：除了拆細前的兩個，每一個選項都看得到、點得到', () => {
  const g = loadGame({ seed: 'SHOWN' }); g.run('openOrigin()'); const h = g.run("$('sheet').innerHTML");
  for (const k of J(g, 'Object.keys(ME0)')) for (const v of J(g, `Object.keys(WHO_OF.${k})`)) assert.equal(h.includes(`data-who="${k}" data-v="${v}"`), !['shop', 'hosp', 'res'].includes(v), k + v);
});

test('背景故事：每一種選擇都接得成一段話，抽一個人不會動到日子和地點，也不動主亂數', () => {
  const g = loadGame({ seed: 'STORY' }), K = J(g, 'Object.keys(ME0)'), base = J(g, "({...ME0,from:'er'})"), full = w => J(g, `storyOf(${JSON.stringify(w)})`), was = full(base).join('');
  for (const k of K) for (const v of J(g, `Object.keys(WHO_OF.${k})`)) { const L = full({ ...base, [k]: v }), t = L.join(''); assert.equal(L.length, 3); assert.ok(!/undefined|NaN|。。|function|=>/.test(t), k + v + t);
    if (v !== base[k] && !(k === 'also' && v === 'no') && !(k === 'bag' && v === 'no') && !(k === 'duty' && v === 'no') && !['half', 'been', 'ok', 'now'].includes(v)) assert.notEqual(t, was, k + v); }
  const at = g.run('rng.at()'); for (let i = 0; i < 40; i++) { const w = J(g, "randomWho({...ME0,since:'d7',place:'front'})"); assert.ok(g.run(`usableWho(${JSON.stringify(w)})`)); assert.equal(w.since + w.place, 'd7front'); assert.ok(!['shop', 'hosp'].includes(w.from)); full(w); }
  assert.equal(g.run('rng.at()'), at);
  g.run("setWho({from:'er',also:'no',place:'town',why:'ruin'}); applyWho()"); assert.equal(g.run("S.odd.filter(x=>x.src==='你自己帶來的').length"), 3); assert.equal(g.run('S.fatigue'), 14);
});

test('藥品架：清單以外的東西少就攤開；一多就排到最上面、先收起來，點一下就開', () => {
  const look = since => { const g = loadGame({ seed: 'SHELF' }); g.run(`setWho({from:'second',also:'no',place:'town',since:'${since}'}); applyWho(); renderShelf()`); return g; }, h = g => g.run("$('shelf').innerHTML");
  const a = look('d4'), b = look('d12'); assert.match(h(a), /oddrow/); assert.ok(h(a).indexOf('data-grp="odd"') > 500); assert.ok(h(b).trim().startsWith('<button class="dgrp" data-grp="odd"')); assert.ok(!/oddrow/.test(h(b)));
  b.run('shelfUI.open.odd=!oddOpen(); renderShelf()'); assert.match(h(b), /oddrow/);
});

test('第二專業：可以複選，專長的題目時間減半、別的題目不變，每一項多一個人來問；存檔與隔天都還在', () => {
  const at = skills => { const g = loadGame({ seed: 'SKILL-1' }); g.run(`setWho({from:'second',also:'no',place:'town',skills:${JSON.stringify(skills)}}); S.at0=rng.at(); applyWho()`); assert.equal(g.run('rng.at()===S.at0'), true); return g; };
  const n = g => g.run("JOBS.filter(j=>['con','edu'].includes(j.kind)).length+S.pending.filter(p=>p.odd).length"), a = at([]), K = J(a, 'Object.keys(SKILL)');
  assert.equal(a.run('skillsOf(me()).length'), 0); assert.equal(a.run("'skills' in S.who"), false); assert.equal(K.length, 10);
  for (const k of K) assert.equal(n(at([k])), n(a) + 1, k); assert.equal(n(at(K)), n(a) + 10);
  const g = at(['air', 'dm', 'dm', '亂寫']); assert.deepEqual(J(g, 'S.who.skills'), ['air', 'dm']);
  const c = "{kind:'edu',topic:'吸入器：先示範一次給我看',ask:''}", x = "{kind:'edu',topic:'燙傷的傷口怎麼顧',ask:''}";
  assert.equal(g.run(`skilled(${c},6)`), 3); assert.equal(g.run(`skilled(${x},6)`), 6); assert.equal(a.run(`skilled(${c},6)`), 6); assert.equal(g.run(`skilled(${c},1)`), 1); assert.match(g.run(`skillNote(${c})`), /氣喘衛教師/);
  g.run("S.started=true; closeModal(false); $('modal').hidden=true; goNextDay()"); const h = loadGame({ seed: 'SKILL-1', day: 5, storage: Object.fromEntries(g.store) }); assert.deepEqual(J(h, 'S.who.skills'), ['air', 'dm']);
});

test('選項底下寫的差別：不會列出改了等於沒改的（1→1 分）', () => {
  const g = loadGame({ seed: 'FX' }), L = J(g, 'Object.values(WHO_OF).flatMap(o=>Object.values(o)).flatMap(o=>effects(o).map(e=>e[1]))'); assert.ok(L.length > 60);
  for (const t of L) { const m = t.match(/(\d+)→(\d+) 分/); assert.ok(!/undefined|NaN/.test(t) && (!m || m[1] !== m[2]), t); }
});

test('役別與性別：獨立一題、只能選一種；女性與免役不加不減；以前的「EMT-1＋替代役備役」效果照舊', () => {
  const g = loadGame({ seed: 'DUTY' }), w = d => `{from:'second',also:'no',place:'town',duty:'${d}'}`; assert.equal(J(g, "Object.keys(DUTY).filter(k=>!DUTY[k].old)").length, 9);
  g.run(`setWho(${w('no')})`); const T0 = J(g, 'T'), s0 = g.run('stamina()'); for (const d of ['f', 'exempt']) { g.run(`setWho(${w(d)})`); assert.deepEqual(J(g, 'T'), T0); assert.equal(g.run('stamina()'), s0); }
  g.run(`setWho(${w('army')})`); assert.ok(g.run('stamina()') < s0);
  g.run("setWho({from:'second',also:'emt1',place:'town'})"); assert.equal(g.run('stamina()'), .85 * s0); assert.equal(g.run('me().duty'), 'res'); g.run("setWho({from:'second',also:'emt1',place:'town',duty:'no'})"); assert.equal(g.run('stamina()'), s0);
  for (let i = 0; i < 60; i++) { const r = J(g, 'randomWho({...ME0})'); assert.ok(r.body !== 'preg' || r.duty === 'f'); assert.notEqual(r.duty, 'res'); }
});

test('懷孕只有女性選得到：換成別的就取消；以前選過懷孕的存檔照樣算數', () => {
  const g = loadGame({ seed: 'PREG' }), f = o => J(g, `fullWho({from:'second',also:'no',place:'town',body:'preg',...${JSON.stringify(o)}})`);
  assert.deepEqual([f({ duty: 'army' }).body, f({ duty: 'no' }).body, f({ duty: 'f' }).body], ['ok', 'ok', 'preg']); assert.deepEqual([f({}).duty, f({}).body], ['f', 'preg']);
  g.run(`setWho({from:'second',also:'no',place:'town',duty:'f',body:'preg'})`); assert.equal(g.run('lookKey()'), 'fp'); g.run(`setWho({from:'second',also:'no',place:'town',duty:'army'})`); assert.equal(g.run('lookKey()'), 'm');
});

test('每個急救站都有自己的背景：選地點時看得到，簡報也換成那一站', () => {
  const g = loadGame({ seed: 'BG' }), P = J(g, 'PLACE'), all = Object.values(P).map(p => p.bg); assert.equal(new Set(all).size, 4); assert.ok(all.every(t => t.length >= 50 && t.length <= 130));
  for (const k in P) { g.run(`setWho({from:'second',also:'no',place:'${k}'}); openOrigin()`); assert.ok(g.run("$('sheet').innerHTML").includes(P[k].bg), k); g.run('openBrief()'); assert.ok(g.run("$('sheet').innerHTML").includes(P[k].bg), k); }
});

test('日子不同，來的事不同：前三天多外傷、後面多斷藥與感染；專屬題只在自己的日子出現；第四到第六天不變', () => {
  const at = (since, seed) => { const g = loadGame({ seed }); g.run("S.r0=rng.at()"); g.run(`setWho({from:'second',also:'no',place:'town',since:'${since}'}); applyWho()`); assert.equal(g.run('rng.at()===S.r0'), true); return g; };
  const share = (g, w) => g.run(`(L=>L.filter(j=>fits('${w}',j)||j.day).length/L.length)(JOBS.filter(j=>j.kind==='rx'&&!j.stat))`), N = {};
  for (const s of ['d2', 'd4', 'd7', 'd12']) for (let i = 1; i <= 4; i++) { const g = at(s, 'PH-' + i), d = g.run('warDay()');
    assert.ok(g.run('JOBS.every(j=>inDays(j))'), s); const own = g.run('JOBS.filter(j=>j.day||j.stage).length'); assert.ok(s === 'd4' ? own === 0 : own >= 4, `${s} ${own}`);
    (N[s] ??= []).push([share(g, 'early'), share(g, 'late'), g.run("JOBS.filter(j=>j.kind==='rx').length"), g.run('Object.values(RX_STAT.by).reduce((a,b)=>a+b.ok+b.bad,0)===RX_STAT.total')]);
    const keys = J(g, "JOBS.filter(j=>['con','edu','ass','crowd'].includes(j.kind)).map(j=>j.kind+(j.q||j.topic||j.title))"); assert.equal(new Set(keys).size, keys.length, s + d); }
  const avg = (s, k) => N[s].reduce((a, r) => a + r[k], 0) / N[s].length; assert.ok(avg('d2', 0) > avg('d4', 0) + .1, JSON.stringify(N)); assert.ok(avg('d12', 1) > avg('d4', 1) + .1, JSON.stringify(N));
  assert.ok(Object.values(N).flat().every(r => r[3])); assert.equal(avg('d12', 2), avg('d4', 2));
});

test('停火日：每一輪都落在合理的範圍、會隨消息變動、最後兩天定案，估計越來越準', () => {
  const ends = [], moves = new Set();
  for (let i = 1; i <= 40; i++) { const g = loadGame({ seed: 'WAR-' + i }), W = J(g, 'Array.from({length:28},(_,i)=>warAt(i+1))'), k = W.findIndex(w => w.left <= 0) + 1;
    assert.ok(k >= 14 && k <= 28, `${i} ${k}`); assert.equal(W[k - 2].end, k); assert.equal(W[k - 2].left, 1); ends.push(k); W.slice(1, k - 2).forEach(w => { moves.add(w.moved); assert.ok(w.news); }); }
  assert.ok(new Set(ends).size >= 6, ends.join()); assert.ok(moves.has(1) && moves.has(-1) && moves.has(2)); const avg = ends.reduce((a, b) => a + b) / 40; assert.ok(avg > 15 && avg < 24, avg);
});

test('停火日當天：下午四點生效，天上安靜、沒有下一天；最後一頁照開局的背景收尾', () => {
  let day = 0, seed = 'PEACE-1'; { const g = loadGame({ seed }); day = g.run('(()=>{ let d=1; while(warAt(d).left>0) d++; return d; })()'); }
  const g = loadGame({ seed, day }), who = { from: 'er', also: 'no', place: 'front', family: 'lost', mind: 'promise', why: 'stuck' };
  g.run(`setWho(${JSON.stringify(who)}); openBrief()`); assert.match(g.run("$('sheet').innerHTML"), /今天下午四點停火/);
  playShift(g, { seed: 3, skill: .9, who }); assert.equal(g.run('S.peace'), true); assert.equal(g.run("S.jobs.filter(j=>j.stage==='peace').length"), 3); assert.equal(g.run('heatRate()'), 0);
  const h = g.run("$('sheet').innerHTML"); assert.match(h, /這一站開到了最後一天/); assert.match(h, /借別人的電話/); assert.ok(!/id="nextday"/.test(h)); assert.ok(!/undefined|NaN/.test(h));
  g.run('saveNextDay()'); assert.equal(g.run('readSave()'), null); assert.match(h, /你交出去/); assert.equal(g.run('soFar().days'), 1);
  g.run('CARRY={sum:{days:3,rx:100,stop:5,err:0,ask:9}}'); assert.equal(g.run('soFar().rx-S.dispensed'), 100); assert.equal(g.run('soFar().days'), 4); g.run('CARRY={}'); assert.equal(g.run('soFar().stop===S.blocked'), true);
  const b = loadGame({ seed, day: day - 1 }); b.run(`setWho(${JSON.stringify(who)}); openBrief()`); assert.match(b.run("$('sheet').innerHTML"), /明天下午四點生效/); b.run('S.t=700; stepWar()'); assert.ok(!b.run('S.peace'));
});

test('一天接一天：隔天不會又是同一批題目；搜刮品夜裡會用掉；油見底的早上會有人先送一桶', () => {
  let same = 0, all = 0;
  for (const seed of ['NX-1', 'NX-5', '自己取的種子']) { let prev = new Set(); for (let day = 4; day <= 11; day++) { const g = loadGame({ seed, day });
    g.run("setWho({from:'ward',also:'no',place:'town',since:'d7'}); DAY_SHIFT=3; applyWho()");
    const k = J(g, "JOBS.filter(j=>['rx','con','edu','ass','crowd'].includes(j.kind)).map(j=>j.kind+(j.kind==='rx'?j.pid+j.d+j.dose:(j.q||j.topic||j.title)))");
    if (prev.size) { same += k.filter(x => prev.has(x)).length; all += k.length; } prev = new Set(k); } }
  assert.ok(same / all < .15, `${same}/${all}`);
  const a = loadGame({ seed: 'NX-1' }); playShift(a, { seed: 2, skill: .9 }); a.run("Object.keys(OFFLIST).slice(0,60).forEach(id=>addOdd(id,10)); S.fuel=5; goNextDay()");
  const had = a.run('S.odd.length'), b = loadGame({ seed: 'NX-1', day: 5, storage: Object.fromEntries(a.store) }), left = b.run('S.odd.length');
  assert.ok(left < had * .95 && left > had * .55, `${had}→${left}`); assert.equal(b.run('S.oddUsed'), had - left);
  assert.ok(b.run('S.fuel') >= 45, b.run('S.fuel')); assert.equal(b.run('S.genOn'), true); b.run('openBrief()'); assert.match(b.run("$('sheet').innerHTML"), /夜裡用掉或讓人帶走/);
});

test('戰局：先運動戰、後僵持；空襲每天都有、只有密度和種類不同；非傳統武器只在僵持以後；停火以後天上沒有東西', () => {
  const c = { move: { jet: 0, drone: 0, n: 0 }, hold: { jet: 0, drone: 0, n: 0 } }, cbr = new Set();
  for (let i = 1; i <= 12; i++) for (const since of ['d2', 'd4', 'd7', 'd12']) { const g = loadGame({ seed: 'SKY-' + i }); g.run('S.r0=rng.at()'); g.run(`setWho({from:'ward',also:'no',place:'town',since:'${since}'}); applyWho()`);
    const st = g.run('warStage()'), sky = J(g, 'S.pending.filter(p=>p.sky).map(p=>p.sky)'); assert.equal(g.run('rng.at()===S.r0'), true); assert.ok(sky.length >= 3, since); sky.forEach(k => c[st][k]++); c[st].n++;
    const h = g.run('HOLD_FROM()'); assert.ok(h >= 6 && h <= 9); assert.equal(st, g.run('warDay()') < h ? 'move' : 'hold'); if (since === 'd2') assert.equal(st, 'move'); if (since === 'd12') assert.equal(st, 'hold');
    J(g, "JOBS.filter(j=>j.kind==='cbr').map(j=>j.id)").forEach(id => { if (st === 'move') assert.equal(id, 'cbr2'); else cbr.add(id); });
    g.run('S.expo=10; [0,1,2,3].forEach(i=>{ skyPass({sky:"jet",i}); skyPass({sky:"drone",i}); })'); assert.equal(g.run('S.expo'), 16); }
  assert.ok(c.move.jet > c.move.drone, JSON.stringify(c)); assert.ok(c.hold.drone > c.hold.jet * 2); assert.ok((c.hold.jet + c.hold.drone) / c.hold.n > (c.move.jet + c.move.drone) / c.move.n + 1); assert.ok(cbr.size >= 2, [...cbr].join());
});

test('戰局不同，站裡的人說的話不同；每一句只說一次，說完回到平常那幾句；沒選過身分的不受影響', () => {
  const g = loadGame({ seed: 'TALK-1' }); assert.equal(g.run("greetLine('周護理師',[])===GREETS['周護理師'][0]"), true); assert.equal(g.run("warLook('ramp')"), undefined);
  g.run("setWho({from:'ward',also:'no',place:'town',since:'d12'})"); const a = g.run("greetLine('周護理師',[])"); assert.match(a, /上面會停一台/); assert.equal(g.run(`greetLine('周護理師',[${JSON.stringify(a)}])===GREETS['周護理師'][0]`), true);
  g.run('S.peace=true'); assert.match(g.run("greetLine('站長',[])"), /明天照常開/); assert.match(g.run('warNight().join()'), /很安靜/);
  assert.equal(g.run("Object.values(WAR_SAY).every(o=>Object.keys(o).every(k=>k in GREETS))&&Object.values(WAR_LOOK).every(o=>Object.keys(o).every(k=>k in ZONE_LOOK))"), true);
  const L = J(g, 'Object.values(WAR_SAY).flatMap(o=>Object.values(o).flat())'); assert.equal(new Set(L).size, L.length);
});

test('昨晚怎麼睡，今天真的有差：累到封頂的人睡滿，早上不會還是六七十分', () => {
  const night = (mode, f) => { const g = loadGame({ seed: 'SLEEP' }); playShift(g, { seed: 1, skill: .9 }); g.run(`S.fatigue=${f}; S.handover={pack:true,orders:true,ctrl:true,note:'x'}; runNight('${mode}',[],null)`); return g.run('S.night.fatigue'); };
  const full = night('delegate', 100), part = night('split', 100), none = night('awake', 100); assert.ok(full <= 45 && full < part && part <= 60 && none === 100, [full, part, none].join());
  assert.ok(night('delegate', 50) <= 16);
});

test('交班時每種過夜方式都先寫出明早的疲勞，而且跟真的算出來的一樣', () => {
  const g = loadGame({ seed: 'NIGHTNUM' }); playShift(g, { seed: 2, skill: .9 }); g.run('S.fatigue=90; S.night=null; openHandover()');
  const html = g.run("$('sheet').innerHTML"); g.run("S.handover={pack:true,orders:true,ctrl:true,note:'x'}; runNight('delegate',[],null)");
  assert.ok(html.includes('明早疲勞約 ' + Math.round(g.run('S.night.fatigue'))), html.slice(900, 1800)); assert.match(html, /明早疲勞約 100：數藥台不幫你算/);
});

test('一路打到停火：早上的消息、夜裡的事、每個人的開場白，不會連兩天都一樣', () => {
  for (let i = 0; i < 25; i++) {
    const g = loadGame({ seed: 'SAY' + i + '-1' }); const L = JSON.parse(g.run('(()=>{ const o=[]; for(let d=2;warAt(d).left>1&&d<29;d++) o.push(warAt(d).news); return JSON.stringify(o); })()'));
    L.forEach((n, k) => assert.ok(k === 0 || n !== L[k - 1], `SAY${i} 第 ${k + 2} 天：${n}`)); assert.ok(new Set(L).size >= L.length * .7, L.join('|'));
  }
  const g = loadGame({ seed: 'SAYX' }); g.run('S.who={}'); const day = d => { g.run('DAY_SHIFT=' + d); return g.run("warNight()[1]+warLine1('張醫師',[])"); };
  assert.notEqual(day(0), day(1)); assert.notEqual(day(8), day(9));
});

test('第四天照原本的樣子；接續到第五、六天，開始混進跟戰局有關的幾題，件數不變', () => {
  const g = loadGame({ seed: 'MID-1' }); g.run("setWho({from:'ward',also:'no',place:'town',since:'d4'}); DAY_SHIFT=0; applyWho()");
  const own = 'JOBS.filter(j=>j.stage||j.day).length'; assert.equal(g.run(own), 0);
  const h = loadGame({ seed: 'MID-1' }); h.run('S.who=null; DAY_SHIFT=1; var n=JOBS.length; phaseJobs()'); assert.ok(h.run(own) >= 2, String(h.run(own))); assert.equal(h.run('JOBS.length'), h.run('n'));
  assert.equal(h.run("JOBS.filter(j=>j.stage).every(j=>j.stage==='move')"), true);
});

test('值班日誌：一天一行接續下去，舊存檔與壞掉的資料不會出錯，寫進畫面前跳脫', () => {
  const g = loadGame({ seed: 'DIARY-1' }); playShift(g, { seed: 1, skill: .9 }); assert.equal(g.run('diaryAll().length'), 1); assert.equal(g.run('diaryHtml()'), ''); g.run('goNextDay()');
  const h = loadGame({ seed: 'DIARY-1', day: 5, storage: Object.fromEntries(g.store) }); playShift(h, { seed: 2, skill: .9 });
  assert.equal(h.run('diaryAll().length'), 2); assert.equal(h.run('diaryAll()[0].rx'), g.run('S.dispensed')); assert.match(h.run("$('sheet').innerHTML"), /值班日誌（2 天）/);
  h.run("CARRY.diary=[{d:3,note:'<img src=x>',rx:'x'},{d:99,note:'a'},null,{note:1}]"); assert.equal(h.run('diaryAll().length'), 2); assert.doesNotMatch(h.run('diaryHtml()'), /<img|NaN|undefined/);
  h.run('delete CARRY.diary'); assert.equal(h.run('diaryAll().length'), 1);
});
