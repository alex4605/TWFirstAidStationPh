/* 兩個人分著做、做到一半交棒：你做得少，但是今天排好的處方一張都沒有少 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const start = (seed, duty, opt = {}) => { const g = loadGame({ seed, ...opt }); g.run(`setWho(me()); S.who=me(); S.duty='${duty}'; S.autopause=false; applyWho(); S.started=true; closeModal(false); S.running=true`); return g; };
/** 今天的處方全部照對的配，每一種藥要用掉多少 */
const need = g => JSON.parse(g.run(`JSON.stringify(JOBS.filter(j=>j.kind==='rx'&&(!j.flag||j.altD)).reduce((o,j)=>{ const d=drugById[j.flag?j.altD:j.d]; o[d.id]=(o[d.id]||0)+unitsOf({...j,drug:d,corrected:!!j.flag}); return o; },{}))`));

test('分著做：排程跟一個人做的時候一模一樣，只是一半以上標成同事的；手上有問題的處方比例沒有變', () => {
  const plan = g => g.run("JSON.stringify(JOBS.map(j=>[j.t,j.kind,j.d,j.pid,j.by,j.title,j.id]))");
  for (const seed of ['MA1', 'MA2', 'MA3', 'MA4']) {
    const a = start(seed, 'full'), b = start(seed, 'half'); assert.equal(plan(a), plan(b)); assert.equal(a.run('rng.at()'), b.run('rng.at()'), '不動主亂數');
    assert.equal(a.run('JOBS.filter(j=>j.mate).length'), 0);
    const [all, mine, rx, bad] = b.run("[JOBS.length,JOBS.filter(j=>!j.mate).length,JOBS.filter(j=>!j.mate&&j.kind==='rx').length,JOBS.filter(j=>!j.mate&&j.kind==='rx'&&j.flag).length]");
    assert.ok(mine >= 24 && mine <= 36, `${all} 件裡你做 ${mine} 件`); assert.ok(rx >= 9 && bad >= 1 && bad / rx <= .4, `處方 ${rx} 張，有問題 ${bad} 張`);
    assert.ok(b.run("JOBS.filter(j=>j.bag).every(j=>!!j.mate===!!JOBS.find(x=>x.bag===j.bag).mate)"), '同一袋的不拆開'); assert.ok(b.run("JOBS.filter(j=>j.mate).every(j=>!j.forYou&&!['evt','wld','cbr'].includes(j.kind))"));
  }
});

test('開站就交棒：架上用掉的，剛好是今天處方該用的量；帳面一起扣；不列入評核；人比較不累', () => {
  for (const seed of ['MB1', 'MB2']) {
    const g = start(seed, 'full'); g.run('DRUGS.forEach(d=>{ d.have=d.book=d.q*50; d.counted=true; }); S.fatigue=60'); const want = need(g), dep = g.run("JOBS.some(j=>j.kind==='rx'&&j.dep)");
    g.run('mateFinish()'); assert.equal(g.run('S.t'), 720); assert.ok(g.run('S.over')); assert.match(g.run("$('sheet').innerHTML"), /白班結束/);
    const got = JSON.parse(g.run('JSON.stringify(S.mate.use)')); if (!dep) assert.deepEqual(got, want); else for (const k in got) assert.ok(got[k] <= want[k], k);
    assert.ok(g.run('DRUGS.every(d=>d.have===d.book)')); assert.equal(g.run('Object.values(S.comp).reduce((a,c)=>a+c.good+c.bad,0)'), 0); assert.ok(g.run('S.fatigue<60&&S.fuel<180+60')); assert.deepEqual([...g.run('selfCheck()')], []);
    assert.ok(g.run('S.mate.back>0'), '有問題的先退回去');
    assert.equal(g.run('PATIENTS.reduce((n,p)=>n+p.given.length,0)'), g.run('S.mate.rx'));
  }
});

test('架上不夠：有多少拿多少，帳面改成實際的；管制藥品有登記；病人紀錄看得到同事配過什麼', () => {
  const g = start('MC1', 'full'); g.run("drugById.acet.have=3; drugById.acet.book=40; JOBS.length=0; S.nextJob=0; mateTakes({kind:'rx',pid:1,d:'acet',dose:'500 mg tid',by:PRESCRIBERS[0].n})");
  assert.deepEqual([...g.run('[drugById.acet.have,drugById.acet.book,S.mate.use.acet]')], [0, 0, 3]);
  const html = g.run('givenRows(patById[1])'); assert.match(html, /500 mg tid/); assert.match(html, /同事配了 3/); assert.doesNotMatch(html, /undefined|NaN/);
  g.run("mateTakes({kind:'rx',pid:12,d:'mor',dose:'10 mg stat',by:PRESCRIBERS[0].n})"); assert.equal(g.run('S.ctrlLedger.length'), 1); assert.ok(g.run('drugById.mor.have===drugById.mor.book'));
  g.run("mateTakes({kind:'rx',pid:1,d:'acet',dose:'500 mg tid',by:PRESCRIBERS[0].n})"); assert.equal(g.run('S.mate.rx'), 2, '一顆都沒有就配不出來');
});

test('有問題、又沒有別的可以換的處方（例如重複用藥）：同事退回去就結束，不會照配', () => {
  const g = start('MF1', 'full'); g.run("globalThis.q=RX_FLAGGED.concat(RAW_JOBS).filter(j=>j.kind==='rx'&&j.flag&&!j.altD); DRUGS.forEach(d=>{ d.have=d.book=999; })"); assert.ok(g.run('q.length') > 0);
  g.run("q.forEach(j=>mateTakes({...j,by:PRESCRIBERS[0].n}))"); assert.equal(g.run('S.mate.rx'), 0); assert.equal(g.run('S.mate.back'), g.run('q.length')); assert.ok(g.run('DRUGS.every(d=>d.have===999)'));
});

test('交棒的按鈕：停火那一天、休息日沒有；你配錯的那一張，還是有人來問你', () => {
  const g = start('MD1', 'full'); g.run('askEndEarly()'); assert.ok(g.run("!!$('handon')&&/請同事接手/.test($('sheet').innerHTML)")); g.run("$('keepon').onclick()"); assert.ok(g.run('!S.over'));
  g.run("S.jobs.push({kind:'fu',n:S.nextN++,status:'pending',issued:0,src:{},who:'x'}); mateFinish()"); assert.equal(g.run("S.jobs.filter(j=>j.status==='pending').map(j=>j.kind).join()"), 'fu');
  const h = start('MD2', 'full', { day: 18 }); assert.ok(h.run('warLast()'), '這個種子的停火日是 18'); h.run('askEndEarly()'); assert.doesNotMatch(h.run("$('sheet').innerHTML"), /handon/); h.run('closeModal(false); mateFinish()'); assert.ok(!h.run('S.over'));
});

test('記得上次選的；舊存檔沒有這一格，就是一個人做', () => {
  const g = loadGame({ seed: 'ME1', storage: { 'stillopen.duty': 'half' } }); g.run('openBrief()'); assert.equal(g.run('S.duty'), 'half'); assert.match(g.run("$('sheet').innerHTML"), /data-duty="half"/);
  for (const v of ['', 'x', 'toString']) { const h = loadGame({ seed: 'ME1', storage: { 'stillopen.duty': v } }); assert.equal(h.run('dutySaved()'), 'full', v); }
  const s = start('ME2', 'full'); s.run('delete S.duty; delete S.used; takeStock(drugById.acet,2)'); assert.equal(s.run('S.used.acet'), 2); assert.ok(!s.run('!!mateTemp()')); assert.match(s.run('usedRows()'), /Acetaminophen|acet/i);
});
