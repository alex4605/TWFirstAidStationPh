/* 操作流程回歸測試：從打開網頁開始，照玩家的順序按真的按鈕，一路走到隔天、再隔天。
   其他測試各測一段；這裡測的是段跟段之間接不接得起來。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const LEAK = /undefined|NaN|\$\{|\[object |Infinity/;
/** 一個瀏覽器分頁：遊戲要換場、換天的時候會重新載入，這裡照網址和存檔重開一次 */
function tab(seed) {
  const T = { g: loadGame({ seed }) };
  T.sheet = () => T.g.dom.get('sheet').innerHTML;
  T.press = id => { const b = T.g.dom.get(id); assert.ok(b && !b.disabled && b.onclick, `按得到「${id}」，畫面上是：${T.sheet().slice(0, 80)}`); b.onclick();
    if (T.g.run('!!S.leaving')) { const h = T.g.run('location.hash'); T.g = loadGame({ seed: /seed=([\w-]+)/.exec(h)[1], day: +(/day=(\d+)/.exec(h) || [])[1] || undefined, storage: Object.fromEntries(T.g.store) }); }
    assert.doesNotMatch(T.sheet(), LEAK); return T; };
  T.see = re => { assert.match(T.sheet(), re); return T; };
  T.pick = duty => { T.g.dom.get('sheet').querySelector(`[data-duty="${duty}"]`).onclick(); return T; };
  T.play = opt => { const r = playShift(T.g, { seed: 11, skill: .8, ...opt }); assert.ok(!r.stuck, `卡住了，停在 ${T.g.run('clock(S.t)')}`); assert.deepEqual([...T.g.run('selfCheck()')], []); assert.doesNotMatch(T.sheet(), LEAK); return T; };
  return T;
}

test('從主選單走到第七天：新的一場、中途離開再回來、三種值班方式、接續、蓋掉重來', () => {
  const T = tab('JRNY1'); T.see(/開始遊戲/).see(/還沒有存檔/);
  // 第四天：一個人做，十點多離開，再從主選單接回來
  T.press('m-new').see(/id="o-go"/).press('o-go').see(/今天要做多少/).pick('full').press('start');
  T.play({ until: 'S.t>150 && !S.task && $("modal").hidden && canSave()' });
  T.g.run('openPause()'); T.see(/進度已經存好了/); const at = T.g.run('S.t'), n = T.g.run('S.jobs.length');
  T.press('p-menu').see(/件在等/).press('m-cont').see(/繼續值班/); assert.equal(T.g.run('S.t'), at); assert.equal(T.g.run('S.jobs.length'), n); T.press('p-go');
  T.play({}).see(/行動後檢討/).see(/今天用掉的藥/); assert.ok(!T.g.run('!!S.mate'), '一個人做的時候沒有同事');
  const left = JSON.parse(T.g.run('JSON.stringify(DRUGS.map(d=>[d.id,d.have]))'));
  // 第五天：兩個人分
  T.press('nextday'); assert.equal(T.g.run('DAY'), 5); T.see(/昨天留下來的/);
  for (const [id, q] of left) assert.ok(T.g.run(`drugById['${id}'].have`) <= q || T.g.run(`S.nightAid.includes('${id}')`), `${id} 過了一夜不會自己變多`);
  T.pick('half').press('start'); assert.ok(T.g.run('JOBS.some(j=>j.mate)'));
  T.play({}).see(/行動後檢討/).see(/<th>同事<\/th>/); assert.ok(T.g.run('S.mate.rx') > 5);
  // 第六天：記得昨天選的；做到中午交棒
  T.press('nextday'); assert.equal(T.g.run('S.duty'), 'half'); T.pick('full').press('start'); T.play({ handAt: 240 }).see(/行動後檢討/).see(/之後同事接手到 20:00/); assert.ok(T.g.run('S.handAt') < 300);
  // 回主選單，繼續的是第七天；不繼續也可以蓋掉重來
  const seed = T.g.run('SEED'); T.press('tomenu').see(/早上，接著昨天留下的樣子/).press('m-cont'); assert.equal(T.g.run('DAY'), 7); assert.equal(T.g.run('SEED'), seed);
  T.press('start'); T.g.run('openPause()'); T.press('p-menu').press('m-new').see(/開始新的一場/).press('ow-no').press('m-new').press('ow-go');
  assert.equal(T.g.run('DAY'), 4); assert.notEqual(T.g.run('SEED'), seed); T.see(/id="o-go"/);
});

test('每一種工作：從進佇列、打開、動手到做完，按鈕都走得通', () => {
  const g0 = loadGame({ seed: 'KINDS' }), kinds = JSON.parse(g0.run('JSON.stringify(Object.keys(KN))')), missed = [];
  /* 一種工作一份題目。排在班表裡的直接拿；跟著別的事來的（窗口一問、床邊核對……），照遊戲裡的方式叫出來 */
  const RX = "{...JOBS.find(j=>j.kind==='rx'&&!j.flag&&!j.dep&&!j.stat)}";
  const SPAWN = {
    wq: `(()=>{ pushJob(${RX}); const j=S.jobs[0]; j.status='done'; j.doneAt=0; j.drug=drugById[Object.keys(WINDOW_Q)[0]]; spawnWindowQ({j}); })()`,
    fu: `(()=>{ pushJob({...RX_FLAGGED.find(j=>j.flag==='allergy'||j.flag==='inter'),by:PRESCRIBERS[0].n}); const j=S.jobs[0]; j.status='done'; j.doneAt=0; spawnFollowUp({j,cause:'rx'}); })()`,
    walk: 'queueTempRound()', idn: "pushJob({kind:'idn',from:'友軍',who:'隊長',intl:true,items:[{id:'acet',n:20,brand:'X',note:'外文標示',name:drugById.acet.n}]})",
    odd: "(()=>{ const id=Object.keys(OFF_CASES).find(k=>OFF_CASES[k].q); addOdd(id,OFFLIST[id].q); spawnOdd({odd:id}); })()", emt: "pushJob({...RAW_JOBS.find(j=>j.kind==='emt')})",
  };
  const BANK = { lang: 'LANG_CASES', crowd: 'CROWD_CASES', emt2: 'EMT_ASSIST', cbr: '[CBRNE]', mix: 'MIX_JOBS', ass: 'EXTRA_ASSISTS' };
  for (const k of kinds) {
    const g = loadGame({ seed: 'KINDS' }); g.run("setWho(me()); S.who=me(); S.autopause=false; applyWho(); S.started=true; closeModal(false); S.running=true");
    g.run(`globalThis.__all=JOBS.slice(); ${SPAWN[k] ? '' : `globalThis.__one=JOBS.find(j=>j.kind==='${k}')${BANK[k] ? `||{...${BANK[k]}[0],kind:'${k}'}` : ''};`}`);
    g.run(SPAWN[k] || 'pushJob(__one)'); g.run('JOBS.length=0; S.nextJob=0; S.pending=[]; S.jobs=S.jobs.slice(-1); S.sel=S.jobs[0].n');
    assert.equal(g.run('S.jobs[0].kind'), k); const n = g.run('S.jobs[0].n');
    const r = playShift(g, { seed: 3, skill: 1, maxFrames: 6000, until: `S.jobs.find(j=>j.n===${n}).status!=='pending'` }), st = g.run(`S.jobs.find(j=>j.n===${n}).status`);
    if (!r.stopped || !['done', 'returned'].includes(st)) missed.push(`${k}：${st}，${g.run('clock(S.t)')}`);
    g.run('uiClock=-1e9; dirty.detail=dirty.q=true; S.sel=' + n + '; flushUI()'); assert.doesNotMatch(g.dom.get('detail').innerHTML, LEAK, k);
  }
  assert.deepEqual(missed, []);
});

test('處方的六條路，用按鈕各走一遍：單子的結果、庫存、紀錄都對', () => {
  const setup = (bad, seed = 'ROUTE') => { const g = loadGame({ seed });
    g.run(`setWho(me()); S.who=me(); S.autopause=false; applyWho(); S.started=true; closeModal(false);
      const spec=JOBS.find(j=>j.kind==='rx'&&!j.stat&&!j.dep&&!j.bag&&!!j.flag===${bad}&&drugById[j.d].st==='rt'&&drugById[j.d].have>40&&(!${bad}||j.altD));
      JOBS.length=0; S.nextJob=0; S.pending=[]; toBench(); pushJob({...spec}); S.sel=S.jobs[0].n; S.running=true; var J=S.jobs[0], had=J.drug.have`); return g; };
  const draw = g => g.run('uiClock=-1e9; dirty.detail=true; flushUI()');
  const hit = (g, sel) => { draw(g); const b = g.dom.get('detail').querySelector(sel); assert.ok(b && !b.disabled, `按得到 ${sel}`); g.dom.click(b, 'detail'); };
  const wait = g => { for (let i = 0; i < 400 && g.run('!!S.task'); i++) g.frame(100); assert.ok(!g.run('!!S.task')); };
  /** 數藥台、標籤、第二眼：照對的做，直到交出去 */
  const hand = g => { for (let i = 0; i < 12 && g.run("J.status==='pending'"); i++) { draw(g);
    if (g.run('!!J.labeling')) hit(g, g.run('!!J.label.err') ? '[data-cmd="lbfix"]' : '[data-cmd="lbok"]');
    else if (g.run('J.counting')) { g.run("(()=>{ const v=vialOf(J), n=v?v.need:sigOf(J).total; if (v) return submitVial(J,n,v); const per=J.drug.pk.type==='blister'?J.drug.pk.per:0; J.cnt.strips=per?Math.floor(n/per):0; J.cnt.loose=per?n%per:0; submitCount(J,n,J.cnt.strips,J.cnt.loose); })()"); }
    else if (g.run('!$("modal").hidden')) g.dom.get('sheet').querySelectorAll('button')[0].onclick(); wait(g); } };
  const open = (g, cmd) => { hit(g, '[data-cmd="doubt"]'); hit(g, `[data-cmd="${cmd}"]`); };
  const choose = (g, id, v) => { const s = g.dom.get(id); s.value = v; if (s.onchange) s.onchange(); };

  let g = setup(false); const want = g.run('unitsOf(J)'); hit(g, '[data-cmd="disp"]'); hand(g);      // 一、沒問題，直接配
  assert.deepEqual(JSON.parse(g.run('JSON.stringify([J.status,had-J.drug.have,S.dispensed,S.errors,S.used[J.drug.id]])')), ['done', want, 1, 0, want]);
  g = setup(true); open(g, 'ann'); hand(g); assert.deepEqual(JSON.parse(g.run('JSON.stringify([J.status,J.annotated])')), ['done', true]);      // 二、配並註記
  g = setup(true); open(g, 'ask'); assert.ok(g.dom.get('askgo').disabled, '說不出懷疑哪一點，問不出去'); choose(g, 'askreason', g.run('J.flag')); g.dom.get('askgo').onclick(); wait(g); assert.ok(g.run('J.asked')); assert.ok(g.run('had===J.drug.have'));      // 三、先問
  g = setup(true); open(g, 'subs'); choose(g, 'subsel', g.run('J.altD')); g.dom.get('sub-vo').checked = true; const alt = g.run('drugById[J.altD].have'); g.dom.get('subgo').onclick(); wait(g);      // 四、換一個
  assert.ok(g.run('J.subOk&&J.subTo===drugById[J.altD].n')); assert.equal(g.run('J.status'), 'done'); assert.equal(g.run('drugById[J.altD].have'), alt - 1); assert.ok(g.run('had===J.drug.have'));
  g = setup(false); open(g, 'part'); wait(g); assert.ok(g.run('J.partial')); assert.equal(g.run('had-J.drug.have'), 1);      // 五、先給第一劑
  g = setup(true); open(g, 'ret'); assert.ok(g.dom.get('retgo').disabled, '不說理由退不回去'); choose(g, 'retreason', g.run('J.flag')); g.dom.get('retgo').onclick(); wait(g);      // 六、退回
  assert.deepEqual(JSON.parse(g.run('JSON.stringify([J.status,J.caught,S.blocked,S.decisions.length])')), ['returned', true, 1, 1]); assert.ok(g.run('had===J.drug.have'));
  draw(g); g.dom.click(g.dom.get('nextbar').querySelector('[data-cmd="next"]'), 'nextbar'); for (let i = 0; i < 3000 && g.run('S.jobs.length<2'); i++) g.frame(100); assert.ok(g.run('S.jobs[1].corrected'), '退回以後，修正過的那一張會回來');
});
