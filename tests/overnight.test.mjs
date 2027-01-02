/* 跨系統、跨一夜的線：這邊寫下的事，另一邊真的用得到 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadGame } from './lib/game.mjs';

const on = (seed, opt = {}) => { const g = loadGame({ seed, ...opt }); g.run("setWho(me()); S.who=me(); S.duty='full'; S.autopause=false; applyWho(); S.started=true; closeModal(false); S.running=true"); return g; };
/** 下班、存檔、載入明天。night：昨晚的結果 */
const next = (g, seed, night = '{mode:"split",ev:[],fatigue:30}', day = 5) => { const c = g.run(`S.night=${night}; JSON.stringify(buildCarry())`); return { c: JSON.parse(c), g: on(seed, { day, storage: { [`stillopen.carry.${seed}.${day}`]: c } }) }; };

test('寫了就要有人用：S、藥、病人身上的每一格，不能只有寫沒有讀', () => {
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.js') ? [d + '/' + e.name] : []);
  const src = walk('js').map(f => readFileSync(f, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, ''), W = new Set(), R = new Set();
  for (const m of src.matchAll(/(?<![\w.$])S\.([A-Za-z_]\w*)(\s*(?:[-+*/]?=(?!=)))?/g)) (m[2] ? W : R).add(m[1]);
  assert.deepEqual([...W].filter(k => !R.has(k)), [], '只有寫、沒有人讀');
  const carry = readFileSync('js/game/carry.js', 'utf8') + readFileSync('js/game/overnight.js', 'utf8'), LIVE = JSON.parse(loadGame({ seed: 'OA' }).run('JSON.stringify(LIVE)'));
  for (const k of [...LIVE.DRUGS, ...LIVE.PATIENTS]) { if (k === 'given') continue;      // 今天給過的藥：隔天用 gave 記到第幾天
    assert.match(carry, new RegExp(`\\.${k}\\b`), `${k} 沒有帶到隔天`); }
});

test('冰箱失溫一夜：早上是熱的、藥先隔離；判斷完，能用的才回到架上；沒判斷的，後天還在', () => {
  const g = on('OB1'); g.run('drugById.ins.have=drugById.ins.book=2; drugById.tt.have=drugById.tt.book=90; drugById.oxy.have=drugById.oxy.book=0');
  const { g: h } = next(g, 'OB1', '{mode:"split",ev:[],fatigue:30,cold:true}');
  assert.ok(h.run('S.fridge>14')); assert.deepEqual(JSON.parse(h.run('JSON.stringify([S.coldHold,drugById.ins.have,drugById.tt.have])')), [{ ins: 2, tt: 90 }, 0, 0]);
  assert.match(h.run('carryBriefHtml()'), /先隔離/); assert.doesNotMatch(h.run('carryBriefHtml()'), /已經歸零[^<]*<b>[^<]*Insulin/);
  const again = next(h, 'OB1', undefined, 6).g; assert.equal(again.run('S.coldHold.tt'), 90, '沒有判斷，明天還在');
  h.run("S.j=pushJob(JOBS.find(j=>j.mode==='cold')); S.sel=S.j.n"); assert.equal(h.run('S.j.rows.reduce((a,r)=>a+r.q,0)'), 92);
  const html = h.run("uiClock=-1e9; dirty.detail=true; flushUI(); $('detail').innerHTML"); assert.match(html, /溫度卡/); assert.doesNotMatch(html, /undefined|NaN/);
  const ok = h.run("S.j.rows.filter(r=>r.to==='ok').reduce((a,r)=>a+r.q,0)"); assert.ok(ok > 0 && ok < 92);
  h.run("S.j.ans=S.j.rows.map(r=>r.to); coldBack(S.j,S.j.ans)"); assert.equal(h.run('drugById.ins.have+drugById.tt.have'), ok); assert.equal(h.run('coldHeld()'), false); assert.ok(h.run('!drugById.tt.spoiled'));
  const sane = next(on('OB2'), 'OB2').g; assert.equal(sane.run('coldHeld()'), false); assert.equal(sane.run('S.fridge'), 4);
});

test('夜裡溫度失守的那一段報告，真的會寫進「冰箱壞了」', () => {
  const g = on('OC1'); g.run("S.over=true; S.t=720; S.fridge=9; S.iceReady=false; S.handover={}; runNight('delegate',[],null)");
  assert.equal(g.run('S.night.cold'), true); assert.match(g.run('JSON.stringify(S.night.ev)'), /14\.6/); assert.equal(g.run('COLD_NIGHT'), 14.6);
  const h = on('OC1'); h.run("S.over=true; S.t=720; S.fridge=9; S.iceReady=false; S.handover={}; runNight('split',['cold'],null)"); assert.equal(h.run('S.night.cold'), false);
});

test('夜裡用掉的藥：寫了哪幾樣，架上就少哪幾樣，帳面沒動；舊存檔照以前的方式', () => {
  const g = on('OD1'), { c, g: h } = next(g, 'OD1'); const ids = Object.keys(c.took); assert.ok(ids.length >= 10);
  const off = h.run(`JSON.stringify(DRUGS.filter(d=>d.have!==CARRY.drugs[d.id][0]&&!(S.nightAid||[]).includes(d.id)).map(d=>[d.id,CARRY.drugs[d.id][0]-d.have,d.counted,d.book===CARRY.drugs[d.id][1]]))`);
  for (const [id, n, counted, book] of JSON.parse(off)) { assert.equal(n, c.took[id]); assert.equal(counted, false); assert.ok(book); }
  assert.match(h.run('carryBriefHtml()'), /夜裡有人來拿過/);
  delete c.took; delete c.wrong; delete c.taught; delete c.hot; delete c.hold; delete c.cold;
  const old = on('OD1', { day: 5, storage: { 'stillopen.carry.OD1.5': JSON.stringify(c) } }); assert.ok(old.run('!!CARRY')); assert.ok(old.run('DRUGS.filter(d=>d.have<CARRY.drugs[d.id][0]).length') > 20);
  const bad = on('OD1', { day: 5, storage: { 'stillopen.carry.OD1.5': JSON.stringify({ ...c, took: [1], wrong: { acet: 'x', nope: [1, 1] }, taught: { 1: 'a' }, hot: 'x', hold: { ins: -3 }, cold: 'yes', met: 7 }) } });
  assert.equal(bad.run('coldHeld()'), false); assert.ok(bad.run('DRUGS.every(d=>d.have>=0&&Number.isFinite(d.have))'));
});

test('上錯架的藥：跟到隔天，數藥時出現；挑掉就離開，沒挑就回來找你', () => {
  for (const [id, field, kind] of [['acet', 'mixed', 'mixed'], ['acet', 'spoiled', 'wet']]) for (const pickOut of [true, false]) {
    const g = on('OE1'); g.run(`Object.assign(drugById.${id},{have:900,book:900,${field}:200})`); const { g: h } = next(g, 'OE1'); assert.equal(h.run(`drugById.${id}.${field}`), 200);
    h.run(`JOBS.length=0; S.nextJob=0; S.pending=[]; S.j=pushJob({kind:'rx',pid:1,d:'${id}',dose:'500 mg PO tid ×3 天份',by:PRESCRIBERS[0].n,flag:null}); S.j.cnt=newCnt(S.j); S.j.counting=true; S.sel=S.j.n`);
    assert.equal(h.run('S.j.cnt.odd.kind'), kind); const html = h.run("uiClock=-1e9; dirty.detail=true; flushUI(); $('detail').innerHTML"); assert.match(html, /先看一眼/); assert.doesNotMatch(html, /undefined|NaN/);
    if (pickOut) h.run('S.j.cnt.odd.out=S.j.cnt.odd.at.slice()'); const was = h.run(`drugById.${id}.have`); h.run('oddSettle(S.j,9)');
    assert.ok(h.run(`drugById.${id}.${field}`) < 200); assert.equal(h.run(`drugById.${id}.have`) < was, pickOut); assert.equal(h.run('S.errors'), pickOut ? 0 : 1);
    if (!pickOut) { h.run('spawnFollowUp(S.pending.find(c=>c.fu).fu)'); assert.match(h.run("S.jobs.find(j=>j.kind==='fu').q"), /拿著藥袋回來/); }
  }
  const g = on('OE2'); assert.equal(g.run("newCnt({n:1,drug:drugById.acet,dose:'500 mg tid'}).odd"), undefined, '架上沒有混到東西就不會出現');
});

test('病人記得：被傷過的隔天先問一句（只有第一次），教過的主題不再排', () => {
  const g = on('OF1'); g.run("patById[1].harm=1; PATIENTS.forEach(p=>{ p.educated=RAW_JOBS.concat(EXTRA_EDU).filter(j=>j.topic&&j.pid===p.id).slice(0,1).map(j=>j.topic); })");
  const { g: h } = next(g, 'OF1'); assert.equal(h.run('patById[1].hurt'), true); assert.ok(h.run("JOBS.filter(j=>j.kind==='edu'&&!j.forYou).every(j=>!patById[j.pid].educated.includes(j.topic))"));
  h.run("S.j={n:1,pat:patById[1],drug:drugById.acet,dose:'500 mg tid'}"); const slow = h.run('dispTime(S.j)'); h.run('askAgain(S.j)'); assert.ok(h.run('dispTime(S.j)') < slow); assert.deepEqual([...h.run('[patById[1].hurt,patById[1].harm]')], [false, 0]);
  const third = next(h, 'OF1', undefined, 6).g; assert.equal(third.run('patById[1].hurt'), false);
});

test('昨天用得最兇的：站長會提；同事一定會來，附近的站收掉了只是換個說法', () => {
  const g = on('OG1'); g.run('S.used={}; DRUGS.filter(d=>d.st==="rt").slice(0,3).forEach((d,i)=>{ S.used[d.id]=d.q*(i+1)/4; })'); const { c, g: h } = next(g, 'OG1'); assert.equal(c.hot.length, 3); assert.equal(c.hot[0], g.run('DRUGS.filter(d=>d.st==="rt")[2].id'));
  const w = h.run("SCAV_FROM.find(f=>f.gets).where"); h.run(`S.hot=[scoutFrom('${w}').gets.split(' ')[0]]`); assert.match(h.run(`chiefWhy('${w}')`), /用得最兇/);
  for (const day of [5, 9, 14, 18]) { const x = loadGame({ seed: 'OG2', day }); x.run('setWho(me()); S.who=me(); S.duty="half"'); const html = x.run('dutyHtml()'), gone = x.run('mateGone()'); assert.doesNotMatch(html, /@|undefined/); if (gone) assert.match(html, new RegExp(gone + '收掉了')); }
});

test('站裡被污染：刷洗要花時間，封起來的時候配藥繞路，過了就恢復', () => {
  const g = on('OH1'); g.run("S.j={n:1,pat:patById[1],drug:drugById.acet,dose:'500 mg tid'}"); const was = g.run('dispTime(S.j)'); g.run('sealOff()'); assert.equal(g.run('dispTime(S.j)'), was + g.run('T.detour')); g.run('S.t+=T.sealed+1'); assert.equal(g.run('dispTime(S.j)'), was);
});
