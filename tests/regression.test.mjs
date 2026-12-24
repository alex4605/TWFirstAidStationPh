/* 每一個修過的 bug 一條測試。之後再修 bug，先在這裡寫一條會失敗的，再去改程式。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const open = (opt = {}) => {
  const g = loadGame({ seed: 'REG', ...opt });
  g.run(`$('modal').hidden=true; S.autopause=false; player.pos=[BENCH[0],BENCH[1]+2.5]; S.atBench=true;
    const finish=()=>{ while (S.task){ const f=S.task.then; S.task=(S.taskStack&&S.taskStack.pop())||null; if (f) f(); } };
    const rx=o=>pushJob({kind:'rx',pid:2,d:'pred',dose:'30 mg PO qd ×5 天份',by:'張醫師',flag:null,...o});`);
  return g;
};
const titles = g => g.html.filter(([id]) => id === 'sheet').map(([, h]) => /<h1>(.*?)<\/h1>/.exec(h)[1]);
/** 什麼都不做，讓時間自己走到 t */
const idle = (g, t, ms) => {
  g.run('setSpeed(8)');
  while (g.run('S.t') < t) {
    g.frame(ms);
    if (!g.dom.get('modal').hidden) g.run('S.modalQ.length=0; closeModal()');
    if (!g.run('S.running') && !g.run('S.over')) g.run('setSpeed(8)');
  }
};

test('沒有 WebGL：巡邏出現之後時間照走，20:00 會交班', () => {
  const g = open(); idle(g, 719.9, 100); g.run('setSpeed(8)');
  for (let i = 0; i < 10; i++) g.frame(100);
  assert.ok(g.run('S.patrolSeen.length') > 0, '這一場應該要有巡邏');
  assert.equal(g.run('S.over'), true);
});

test('處方寫幾天就算幾天；沒寫才用 3 天', () => {
  const g = open(), q = (d, dose) => g.run(`sigOf({drug:drugById.${d},dose:${JSON.stringify(dose)}}).total`);
  assert.equal(q('pred', '30 mg PO qd ×5 天份'), 30);
  assert.equal(q('ceph', '500 mg PO qid ×5 天份'), 40);
  assert.equal(q('acet', '500 mg PO q6h prn ×2 天份'), 8);
  assert.equal(q('acet', '500 mg PO q6h'), 12);
});

test('公克要換成毫克；複方錠以總量計', () => {
  const g = open(), per = (d, dose) => g.run(`sigOf({drug:drugById.${d},dose:${JSON.stringify(dose)}}).per`);
  assert.equal(per('acet', 'Paracetamol 1 g PO q4h prn'), 2);
  assert.equal(per('augm', '375 mg PO tid'), 1);
});

test('修正處方沒有寫劑量，不進數藥台也不考標籤', () => {
  const g = open();
  assert.equal(g.run(`{const j=rx({d:'acet',dose:'依你的建議修正',corrected:true}); needsCount(j)||labelApplies(j)}`), false);
});

test('冰箱門沒關緊：只跳自己的對話框，關掉後時間繼續', () => {
  const g = open(); g.html.length = 0;
  g.run(`S.running=true; fireEvent('fridged'); step(.05)`);
  assert.deepEqual(titles(g), ['冰箱門沒關緊']);
  g.run('closeModal()');
  assert.equal(g.run('S.running'), true);
});

test('同時發生的兩個事件：後到的排隊，不會蓋掉前一個', () => {
  const g = open(); g.html.length = 0;
  g.run(`S.running=true; fireEvent('water'); fireEvent('asking')`);
  assert.deepEqual(titles(g), ['停水']);
  g.run('closeModal()'); assert.deepEqual(titles(g), ['停水', '有人來要藥']);
  g.run('closeModal()'); assert.equal(g.run('S.running'), true);
});

test('停電時投入保冷袋：真的撐得住約 90 分鐘，用完才回溫', () => {
  const g = open();
  g.run(`openColdChoice=()=>{ if (!S.iced){ S.iced=true; S.iceMin+=90; } }; S.genOn=false;
    const hold=m=>{ for (let i=0;i<m*10;i++) tickCold(.1); }`);
  g.run('hold(110)'); assert.ok(g.run('S.fridge') < 8, `110 分鐘時 ${g.run('S.fridge')}℃`);
  assert.equal(g.run('drugById.ins.have'), 2);
  g.run('hold(120)'); assert.ok(g.run('S.fridge') > 8);
});

test('發電機燒完油，補了柴油會重新啟動；被打壞的不會', () => {
  const g = open(), refuel = () => g.run(`ASK_ITEMS.find(x=>x.id==='_fuel').sup(); S.genOn`);
  g.run('S.fuel=0; S.genOn=false'); assert.equal(refuel(), true);
  g.run('strike()'); assert.equal(refuel(), false);
});

test('換對了替代品項，不能列在「帶著問題流出藥局」，而且算進攔截率', () => {
  const g = open();
  g.run(`{const j=rx({pid:6,d:'ibu',dose:'400 mg PO tid',flag:'inter',altD:'acet',why:'測試'}); doSubstitute(j,'acet',true,''); finish();} endGame()`);
  const aar = g.dom.get('sheet').innerHTML;
  assert.match(aar, /沒有帶著問題流出藥局的處方/);
  assert.match(aar, /<b>100%<\/b>/);
});

test('照配了有問題的處方，AAR 要列出來——原樣送回的那一張也一樣', () => {
  const g = open();
  g.run(`{const j=rx({flag:'inter',why:'測試',reissued:true}); j.status='done'; j.doneAt=S.t;} endGame()`);
  assert.doesNotMatch(g.dom.get('sheet').innerHTML, /沒有帶著問題流出藥局的處方/);
});

test('重開 AAR 不會重複記分', () => {
  const g = open(); g.run('S.scope=1; endGame()');
  const once = g.run('JSON.stringify(S.comp)'); g.run('endGame(); endGame()');
  assert.equal(g.run('JSON.stringify(S.comp)'), once);
});

test('有前置條件的處方往後挪時，不會整張不見', () => {
  const g = open();
  g.run(`JOBS.length=0; JOBS.push({t:10,kind:'rx',pid:1,d:'acet',dose:'500 mg PO q6h',by:'何醫師',flag:'dup',dep:{pid:1,given:'acet'}},
    {t:300,kind:'evt',id:'none'}); S.nextJob=0; S.t=10; step(.01);`);
  assert.ok(g.run('JOBS[S.nextJob].dep'), '下一件應該就是剛剛往後挪的那張');
});

test('幾幀每秒都一樣：同一個種子不因幀率不同而抽到不同的亂數', () => {
  const after = ms => { const g = open(); g.run(`tickPatrol=()=>{}; tickChatter=()=>{};
    S.helpers.push({h:HELPERS[0],scope:['runner'],active:true,briefed:true,err:0,joinedAt:0,leaveAt:1e9,away:0,chats:0})`);
    idle(g, 60, ms); return g.run('rng()'); };
  assert.equal(after(16), after(100));
});

test('幫手帶著東西消失：手上的工作放回佇列，離站時間有記', () => {
  const g = open();
  g.run(`{const j=pushJob({kind:'edu',pid:1,topic:'測試',ask:'',need:1,pts:[{t:'a',ok:true}]});
    const r={h:HELPERS[0],scope:['edu'],active:true,briefed:false,err:0,joinedAt:0,leaveAt:1e9,away:0,chats:0,edu:{j,remain:5}};
    j.taken=r; S.helpers.push(r); doTheft(r); renderHelpers();}`);
  assert.equal(g.run('S.jobs.at(-1).taken'), null);
  assert.doesNotMatch(g.dom.get('helpers').innerHTML, /NaN/);
});

test('接續下一天：留下來的幫手跟今天新來的人不會撞編號', () => {
  const a = open(); a.run(`S.helpers.push({h:HELPERS[0],scope:['count'],active:true,briefed:true}); goNextDay()`);
  const b = loadGame({ seed: 'REG', day: 5, storage: Object.fromEntries(a.store) });
  assert.equal(b.run('S.helpers.length'), 1);
  assert.equal(b.run('HELPERS.some(h=>h.id===S.helpers[0].h.id)'), false);
});

test('退回理由寫到一半，面板重繪也不會不見', () => {
  const g = open(); g.run(`rx({}); S.sel=S.jobs.at(-1).n; renderDetail()`);
  const D = g.dom; D.click(D.get('detail').querySelector('[data-cmd="ret"]'), 'detail');
  D.get('rettxt').value = '改用 <b>'; D.get('rettxt').oninput();
  g.run('S.t+=5; renderDetail()');
  assert.equal(D.get('retbox').hidden, false);
  assert.match(D.get('detail').innerHTML, />改用 &lt;b&gt;<\/textarea>/);
});

test('搜尋框打的字不會變成 HTML', () => {
  const g = open(); g.run(`shelfUI.q='<img src=x>'; renderShelf()`);
  assert.doesNotMatch(g.dom.get('shelf').innerHTML, /<img/);
});

test('時間往前走：佇列不為了一個數字整塊重建，等待與剩餘的分鐘數照樣更新', () => {
  const g = open(), text = s => g.dom.get('joblist').querySelectorAll(s).map(e => e.textContent);
  const builds = () => g.html.filter(([id]) => id === 'joblist').length;
  g.run('rx({}); queueTempRound(); renderQueue()');
  const n = builds();
  assert.deepEqual([text('.age'), text('.chip')], [['等待 0 分', '等待 0 分'], ['剩 40 分']]);
  g.run('S.t+=30; renderQueue()');
  assert.equal(builds(), n, '玩家正要點的那顆按鈕被換掉，點擊就會不見');
  assert.deepEqual([text('.age'), text('.chip')], [['等待 30 分', '等待 30 分'], ['剩 10 分']]);
  assert.equal(g.dom.get('joblist').querySelectorAll('.late').length, 2);
  g.run('rx({}); renderQueue()');
  assert.equal(builds(), n + 1, '真的多了一件工作才重建');
});

test('按下去還沒放開之前，不換掉佇列與空檔工作列上的按鈕', () => {
  const g = open(), flush = 'uiClock=-1e9; flushUI();';
  const builds = () => ['joblist', 'bgbar'].map(k => g.html.filter(([id]) => id === k).length);
  g.frame(100); g.run(`rx({}); startBg('count'); ${flush}`);
  const n = builds();
  g.run(`holdAt=performance.now(); rx({}); S.bg.remain-=5; ${flush}`);
  assert.deepEqual(builds(), n);
  g.run(`holdAt=0; ${flush}`);                               // 放開之後補畫
  assert.deepEqual(builds(), n.map(x => x + 1));
});

/* 讓一位可以獨立調劑的幫手，把佇列裡的處方配到沒得配為止 */
const solo = (g, briefed = true) => g.run(`{ const h={...HELPERS[0],verify:'good',ok:['dispense'],risky:[]};
  S.helpers.push({h,scope:['dispense'],active:true,briefed:${briefed},err:0,joinedAt:0,leaveAt:1e9,away:0,chats:0,idle:99});
  for (let i=0;i<400;i++) tickHelperWork(.5); }`);
const stock = (g, id) => [...g.run(`[drugById.${id}.have, drugById.${id}.book]`)];

test('幫手獨立配藥：照處方的數量扣，架上與帳面都扣', () => {
  const cases = [['pred', '30 mg PO qd ×5 天份', 30], ['txa', '1 g IV over 10 min', 2], ['acetp', '10 mL PO q6h', 1]];
  for (const [d, dose, n] of cases) {
    const g = open();
    g.run(`Object.assign(drugById.${d},{have:90,book:95,counted:false}); rx({d:'${d}',dose:'${dose}'})`);
    solo(g);
    assert.equal(g.run('S.jobs.at(-1).status'), 'done', d);
    assert.deepEqual(stock(g, d), [90 - n, 95 - n], d);
  }
});

test('幫手沒看出問題照單配出去的那一張，一樣照數量扣', () => {
  const g = open();
  g.run(`Object.assign(drugById.pred,{have:90,book:95}); rx({flag:'inter',why:'測試'})`);
  solo(g, false);
  assert.equal(g.run('S.jobs[0].status'), 'done');
  assert.deepEqual(stock(g, 'pred'), [60, 65]);
});

test('架上不夠配一整張：幫手把處方還給你，帳面改成實際數字，接著配下一張', () => {
  for (const have of [12, 0]) {
    const g = open();
    g.run(`Object.assign(drugById.pred,{have:${have},book:40,counted:false}); Object.assign(drugById.acet,{have:90,book:90});
      rx({}); rx({d:'acet',dose:'500 mg PO q6h'})`);
    solo(g);
    assert.deepEqual([...g.run('S.jobs.map(j=>j.status)')], ['pending', 'done']);
    assert.deepEqual([...g.run('[S.jobs[0].short, S.jobs[0].taken, drugById.pred.counted]')], [30, null, true]);
    assert.deepEqual(stock(g, 'pred'), [have, have]);
    assert.equal(g.run(`S.comp.P4.ev.filter(e=>/帳面與實際不符/.test(e.txt)).length`), 1);
  }
});

test('幫手攔下還給你的處方不會再去拿：只攔一次、只記一次，接著配下一張', () => {
  const g = open();
  g.run(`Object.assign(drugById.acet,{have:90,book:90}); rx({flag:'inter',why:'測試'}); rx({d:'acet',dose:'500 mg PO q6h'})`);
  solo(g);
  assert.deepEqual([...g.run('S.jobs.map(j=>j.status)')], ['pending', 'done']);
  assert.deepEqual([...g.run('[S.jobs[0].raised, S.jobs[0].taken]')], [true, null]);
  assert.equal(g.run(`S.comp.P10.ev.filter(e=>/攔下/.test(e.txt)).length`), 1);
  assert.equal(g.run('S.comp.P7.good'), 1);
});

test('「只看低於三成」沒盤點過的品項只能照帳面篩，不能洩漏實際存量', () => {
  const g = open(), shown = () => ['pred', 'acet'].map(id => g.dom.get('shelf').innerHTML.includes(g.run(`drugById.${id}.n`)));
  g.run(`Object.assign(drugById.pred,{have:1,book:drugById.pred.q,counted:false});
    Object.assign(drugById.acet,{have:drugById.acet.q,book:1,counted:false}); shelfUI.lowOnly=true; renderShelf()`);
  assert.deepEqual(shown(), [false, true]);
  g.run('drugById.pred.counted=drugById.acet.counted=true; renderShelf()');
  assert.deepEqual(shown(), [true, false]);
});

test('「大量傷患前：預先抽藥」一定排在大量傷患之前，而且來得及做完', () => {
  let seen = 0;
  for (let i = 0; i < 60; i++) {
    const g = loadGame({ seed: 'DRAW' + i, until: 'js/scenario.js' });
    const lead = g.run(`(a=>a&&S_MCI.t-a.t)(JOBS.find(j=>j.kind==='ass'&&j.id==='a3'))`);
    if (lead == null) continue;
    seen++; assert.ok(lead >= 30, `DRAW${i} 只提前 ${lead} 分鐘`);
  }
  assert.ok(seen > 10);
});

test('急救藥有沒有先抽好，大量傷患時差別要看得到', () => {
  const run = prep => { const g = open();
    g.run(`JOBS.length=0; tickPatrol=tickChatter=()=>{}; ${prep}; fireEvent('mci'); closeModal(); S.t+=15; step(.01);`); return g; };
  const ask = `const a=pushJob({...ASSISTS.find(x=>x.id==='a3'),kind:'ass'}) || S.jobs.at(-1)`;
  const answer = ok => `${ask}; a.picked=a.pts.map((p,i)=>i).filter(i=>${ok}); answerAssist(a); finish()`;
  const task = g => g.run('S.task&&S.task.n'), bad = g => g.run(`S.comp.P12.ev.filter(e=>!e.good&&/大量傷患/.test(e.txt)&&/現場/.test(e.txt)).length`);
  const ready = run(answer('a.pts[i].ok'));
  assert.equal(task(ready), null); assert.equal(bad(ready), 0);
  assert.ok(ready.run(`S.log.some(l=>/預抽/.test(l.m)&&/拿走/.test(l.m))`));
  for (const prep of [ask, answer('true')]) {                 // 沒做／做錯
    const g = run(prep); assert.match(task(g), /現場抽/); assert.equal(bad(g), 1);
  }
  assert.equal(task(run('')), null, '站長沒開口的那一場，不能罰');
});
