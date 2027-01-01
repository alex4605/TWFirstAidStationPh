/* 每一個修過的 bug 一條測試。之後再修 bug，先在這裡寫一條會失敗的，再去改程式。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame, read, scriptList } from './lib/game.mjs';

const open = (opt = {}) => {
  const g = loadGame({ seed: 'REG', ...opt });
  g.run(`SET.clock='live'; $('modal').hidden=true; S.autopause=false; player.pos=[BENCH[0],BENCH[1]+2.5]; S.atBench=true;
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

/** 開一張處方去問開立者，問到他有回答為止（他有時候會叫不回來） */
const asking = (opt) => { const g = open(opt);
  g.run(`S_MCI.t=9999; const talk=(j,r)=>{ for (let i=0;i<60&&(!j.askRes||j.askRes.v==='away');i++){ doAsk(j,r); finish(); } return j; };
    const ask=(o,r)=>{ rx(o); return talk(S.jobs.at(-1),r); };`); return g; };
/** 同意或堅持是隨機的：換種子換到想看的那一種 */
const asked = (flag, reason, want) => { for (let i = 0; i < 40; i++) {
  const g = asking({ seed: 'ASK' + i }); g.run(`const j=ask({flag:'${flag}',why:'測試'},'${reason}')`);
  if (g.run('j.askRes&&j.askRes.v') === want) return g; } assert.fail(`40 個種子都沒有遇到 ${want}`); };

test('向開立者確認：要先說出懷疑哪一點，沒說就不送出', () => {
  const g = open(); g.run(`S_MCI.t=9999; rx({flag:'inter',why:'測試'}); doAsk(S.jobs.at(-1))`);
  assert.equal(g.run('S.task'), null);
});

test('向開立者確認：問錯方向時，回答跟沒問題的處方一模一樣，看不出這張有問題', () => {
  const g = asking(); g.run(`const bad=ask({flag:'inter',why:'測試'},'route'), ok=ask({},'route')`);
  assert.equal(g.run('ok.askRes.v'), 'ok');
  assert.equal(g.run('bad.askRes.v'), 'ok');
  assert.equal(g.run('bad.askRes.txt'), g.run('ok.askRes.txt'));
  assert.deepEqual([...g.run('[!!bad.caught, !!bad.insisted, bad.status, S.comp.P1.good, S.comp.P7.good]')], [false, false, 'pending', 0, 0]);
});

test('向開立者確認：說對了才會更正或堅持；切點相近也算問到，但紀錄上看得出來', () => {
  let g = asked('inter', 'inter', 'fix');
  assert.deepEqual([...g.run('[j.caught, j.status, S.comp.P1.good, S.comp.P7.good, S.decisions[0].right]')], [true, 'returned', 1, 1, true]);
  g = asked('inter', 'old', 'fix');
  assert.deepEqual([...g.run('[j.caught, S.comp.P1.good, S.comp.P7.good, S.comp.P7.bad, S.decisions[0].right]')], [true, 1, 0, 1, false]);
  g = asked('inter', 'inter', 'hold');
  assert.deepEqual([...g.run('[j.insisted, !!j.caught, j.status]')], [true, false, 'pending']);
});

test('向開立者確認：他回答過就不能一直重問；沒聯絡上的可以再問', () => {
  const g = asked('inter', 'inter', 'hold');
  g.run(`doAsk(j,'inter')`); assert.equal(g.run('S.task'), null, '堅持過的不能再問到他改口');
  g.run(`rx({flag:'inter',why:'測試'}); const k=S.jobs.at(-1); S_MCI.t=S.t; doAsk(k,'inter'); finish()`);
  assert.equal(g.run('k.askRes.v'), 'away');
  g.run(`S_MCI.t=9999; doAsk(k,'inter')`); assert.notEqual(g.run('S.task'), null);
  g.run(`finish(); talk(k,'inter'); rx({flag:'inter',why:'測試'}); const m=S.jobs.at(-1); for (let i=0;i<30;i++) doAsk(m,'inter'); finish()`);
  assert.ok(g.run('S.comp.P7.good') <= 3, '連按很多次也只算一次');
});

test('確認的面板：沒選懷疑哪一點不能送出；選了什麼不會因為重畫而不見', () => {
  const g = asking(), D = g.dom, q = s => D.get('detail').querySelector(s), html = () => g.html.filter(([id]) => id === 'detail').at(-1)[1];
  const draw = () => g.run('uiClock=-1e9; dirty.detail=true; flushUI()');
  g.run(`rx({flag:'inter',why:'測試'}); const j=S.jobs.at(-1); S.sel=j.n`); draw();
  D.click(q('[data-cmd="ask"]'), 'detail'); assert.equal(g.run('S.task'), null, '按「確認」只是打開表單');
  draw(); assert.doesNotMatch(/<select id="askreason">[^]*?<\/select>/.exec(html())[0], /value="[a-z]+" selected/, '不能先幫玩家選好');
  D.click(q('#askgo'), 'detail'); assert.equal(g.run('S.task'), null);
  D.get('askreason').value = 'inter'; D.get('askreason').onchange(); draw();
  assert.match(/<select id="askreason">[^]*?<\/select>/.exec(html())[0], /value="inter" selected/);
  D.get('askreason').value = 'inter'; D.click(q('#askgo'), 'detail'); g.run('finish()');
  assert.ok(g.run('j.askRes'));
});

test('P1 要看攔下了幾張有問題的處方：全部照配不會因為沒問題的多就變成達成', () => {
  const shift = (clean, bad) => { const g = open();
    g.run(`Object.assign(drugById.pred,{have:500,book:500});
      const play=(o,then)=>{ rx(o); then(S.jobs.at(-1)); finish(); };
      const disp=j=>{ j.counted={total:1}; j.labelDone=true; doDispense(j,!!j.insisted,1); };
      const ret=j=>doReturn(j,'inter',''), kept=j=>{ j.insisted=true; disp(j); };
      for (let i=0;i<${clean};i++) play({},disp); [${bad}].forEach(f=>play({flag:'inter',why:'測試'},f));`);
    return g.run(`verdict('P1')`); };
  assert.equal(shift(25, 'disp,disp,disp,disp,disp'), 2, '一張都沒攔，是未達成');
  assert.equal(shift(25, 'ret,ret,ret,disp,disp'), 1, '五張攔下三張，是有條件達成');
  assert.equal(shift(25, 'ret,ret,ret,ret,disp'), 0);
  assert.equal(shift(25, 'ret,ret,ret,kept,kept'), 0, '提出疑慮、對方堅持、照配並註記，算處理過');
  assert.equal(shift(10, ''), 0, '沒有遇到有問題的處方，照原本的算法');
});

test('雜事只能交辦給在場而且手上沒事的幫手；人一走，按鈕就要跟著消失', () => {
  const g = open();
  g.run(`var r={h:HELPERS[0],scope:['count'],active:true,briefed:true,err:0,joinedAt:0,leaveAt:1e9,away:0,chats:0}; S.helpers.push(r);
    dirty.helpers=dirty.bg=true; uiClock=-1e9; flushUI();`);
  const btn = () => { g.run('uiClock=-1e9; flushUI()'); return /data-chore/.test(g.dom.get('bgbar').innerHTML); };
  assert.equal(btn(), true, '閒著的人可以交辦');
  g.run(`assignChore(r,'count')`); assert.equal(btn(), false, '正在做雜事的人不能再交辦第二件');
  g.run(`assignChore(r,'tidy')`); assert.equal(g.run('r.chore.id'), 'count', '手上那件不會被蓋掉');
  g.run('r.chore=null; r.away=8; dirty.helpers=true'); assert.equal(btn(), false, '暫時離開的人不能交辦');
  g.run('r.away=0; dirty.helpers=true'); assert.equal(btn(), true);
  g.run('helperGone(r)'); assert.equal(btn(), false, '人走了，按鈕要消失');
  g.run(`assignChore(r,'count')`); assert.equal(g.run('r.chore'), null, '走掉的人不會繼續做事');
});

test('藥名縮寫要認得出是什麼藥：不可以只剩「0.9%」「Sod.」「Vit」', () => {
  const g = open();
  const names = JSON.parse(g.run('JSON.stringify(DRUGS.map(d=>[d.n,drugShort(d)]))'));
  for (const [full, s] of names) {
    assert.ok(full.startsWith(s), full);
    assert.ok(!/^[\d.]+%?$|^\S*\.$/.test(s) && s.length > 3 && !/^(Silver|Tranexamic|Magnesium)$/.test(s), `${full} 縮成「${s}」`);
  }
  assert.equal(g.run(`drugShort(drugById.ns)`), '0.9% 生理食鹽水'); assert.equal(g.run(`drugShort(drugById.mor)`), 'Morphine');
});

test('機器很慢、一格要幾百毫秒時，按住的那一下照樣受保護；放開的訊號沒送到也不會永久凍住', () => {
  const g = open(); g.run('var T0=5e4; performance.now=()=>T0; holdAt=T0; holdN=0;');
  const after = (ms, frames) => g.run(`T0=5e4+${ms}; holdN=${frames}; uiHeld()`);
  assert.equal(after(300, 18), true); assert.equal(after(600, 36), false, '正常幀率下 420 毫秒就放行');
  assert.equal(after(900, 3), true, '只過了三格畫面：手指多半還按著'); assert.equal(after(1600, 3), false, '再慢也有上限');
});

test('突發事件的選項寫「約 N 分鐘」，選下去就真的要花 N 分鐘；寫「不佔時間」的就不花', () => {
  let checked = 0;
  for (const id of ['fridged', 'lasa', 'water', 'ownmeds', 'neighbor', 'asking', 'label']) {
    for (let i = 0; i < 4; i++) {
      const g = open();
      g.run(`var CAP=null; evtChoice=(t,k,b,o)=>{ CAP=o; }; S.task=null; S.taskStack=[]; fireEvent('${id}')`);
      const s = g.run(`CAP && CAP[${i}] ? String(CAP[${i}].s||'') : null`);
      if (s === null) continue;
      g.run(`CAP[${i}].go && CAP[${i}].go()`);
      const cost = g.run('S.task ? S.task.total : 0'), said = /約 (\d+) 分鐘/.exec(s);
      if (said) { checked++; assert.equal(cost, +said[1], `${id}：「${s}」實際花了 ${cost} 分鐘`); }
      if (/不佔時間/.test(s)) { checked++; assert.equal(cost, 0, `${id}：「${s}」實際花了 ${cost} 分鐘`); }
    }
  }
  assert.ok(checked >= 6, `只對到 ${checked} 個選項`);
});

test('幫手正在配的處方、正在講的衛教被你自己處理掉了，他要馬上放手，不能繼續耗在上面', () => {
  const g = open();
  g.run(`var H=n=>({h:HELPERS[n],scope:[],active:true,briefed:true,err:0,joinedAt:0,leaveAt:1e9,away:0,chats:0});
    var r=H(HELPERS.findIndex(h=>h.ok.includes('dispense')&&h.verify==='good')); r.scope=['dispense']; S.helpers.push(r);
    var j=rx({pid:6,d:'ibu',dose:'400 mg PO tid'}); j.taken=r; r.job={j,remain:9,total:9};`);
  assert.equal(g.run('soloPharmacist()===r'), true, '這位是可以獨立調劑的人');
  g.run(`doReturn(j,'dose','測試'); finish(); tickHelperWork(.05)`);
  assert.notEqual(g.run('j.status'), 'pending'); assert.equal(g.run('!!r.job&&r.job.j===j'), false, '處方已經退回，不能還在配');
  assert.equal(g.run('j.taken'), null);
  g.run(`var e=H(HELPERS.findIndex(h=>h.ok.includes('edu'))); e.scope=['edu']; S.helpers=[e];
    var u={n:900,kind:'edu',status:'done',pat:j.pat,topic:'測試',need:3,taken:e}; e.edu={j:u,remain:5}; tickHelperEdu(.05)`);
  assert.equal(g.run('e.edu'), null, '衛教已經由你講完，不能還在講'); assert.equal(g.run('u.taken'), null);
});

test('點了字條要立刻換下一句，不用等下一格畫面（慢的機器一格要好幾百毫秒）', () => {
  const g = open();
  g.run(`speech.q=[{who:'測試',text:'第二句',ms:6e4}]; speech.cur={who:'測試',text:'第一句',ms:6e4}; speech.until=performance.now()+6e4; renderSpeech(); $('speech').onclick()`);
  assert.equal(g.run('speech.cur.text'), '第二句'); assert.equal(g.run(`$('sp-tx').textContent`), '第二句');
  g.run(`$('speech').onclick()`); assert.equal(g.run('speech.cur'), null, '沒有下一句就收起來'); assert.equal(g.run(`$('speech').hidden`), true);
});

test('看完 AAR 按「關閉」之後，背後的畫面要能繼續操作，還能再打開來看', () => {
  const g = open();
  g.run(`S.handover={}; endGame()`);
  assert.equal(g.run(`$('app').inert`), true, '對話框開著時背後不能操作');
  g.run(`$('closeaar').onclick()`);
  assert.equal(g.run(`$('modal').hidden`), true); assert.equal(g.run(`$('app').inert`), false, '關掉之後整個畫面還是鎖著的');
  assert.equal(g.run('S.running'), false, '這一班已經結束了，時間不能再走');
  g.run(`$('btn-aar').onclick()`); assert.equal(g.run(`$('modal').hidden`), false, '還能再打開');
});

test('「連結已複製」只有真的複製成功才能說', async () => {
  for (const [clip, ok] of [['{writeText:()=>Promise.resolve()}', true], ['{writeText:()=>Promise.reject(new Error())}', false], ['undefined', false]]) {
    const g = open();
    g.run(`navigator.clipboard=${clip}; S.log.length=0; $('btn-seed').onclick()`);
    await new Promise(r => setTimeout(r, 5));
    const t = g.run(`S.log.map(l=>l.m).join('｜')`);
    assert.match(t, /種子 REG/); assert.equal(/連結已複製/.test(t), ok, t);
  }
});

test('連點兩下處置選項，只算一次：第二下不能替你回答還沒看到的下一題', () => {
  const g = open();
  g.run(`var j=pushJob({...JOBS.find(x=>x.kind==='emt'&&x.steps.length>1),t:0}); S.sel=j.n; uiClock=-1e9; dirty.detail=true; flushUI()`);
  const b = g.dom.get('detail').querySelectorAll('.opt')[0]; assert.ok(b, '看得到第一題的選項');
  g.dom.click(b, 'detail'); g.dom.click(b, 'detail');
  assert.equal(g.run('j.step'), 1); assert.equal(g.run('j.res.length'), 1);
  g.dom.click(g.dom.get('detail').querySelectorAll('.opt')[0], 'detail'); assert.equal(g.run('j.step'), 2, '看到下一題之後，按下去就要算');
});

test('剛換到另一張工作、面板還沒重畫時，舊面板上的勾選框不能改到新的那一張', () => {
  const g = open();
  g.run(`var a=pushJob({...JOBS.find(x=>x.kind==='edu'),t:0}), b=pushJob({kind:'rx',pid:2,d:'pred',dose:'30 mg PO qd ×5 天份',by:'張醫師',flag:null}); S.sel=a.n; tapSay(a,'all')`);      // 一句一句決定完，才看得到勾選框
  const c = g.dom.get('detail').querySelectorAll('[data-ck]')[0]; assert.ok(c);
  g.run('S.sel=b.n'); c.checked = true;
  g.dom.change(c, 'detail'); assert.equal(g.run('a.picked.length'), 0);
  assert.ok(g.dom.get('detail').innerHTML.includes(g.run('b.drug.n')), '面板要馬上換成現在選的那一張');
});

test('對話框剛跳出來的瞬間不收點擊：連點的第二下、或正要點別的東西，不能替你選了還沒看到的選項', () => {
  const g = open();
  g.run(`S.t=60; var HIT=[]; for (const t of ['甲','乙']) evtChoice(t,'','',[{t:'一',go(){HIT.push(t)}}]);
    var tap=ms=>{ const e={isTrusted:true,timeStamp:modalAt+ms,halt:false,preventDefault(){},stopImmediatePropagation(){this.halt=true}}; $('modal').listeners['click·先'].forEach(f=>f(e)); if(!e.halt) $('sheet').querySelectorAll('.opt')[0].onclick(); }`);
  g.run('tap(900)'); assert.equal(g.run('HIT.join()'), '甲');
  g.run('tap(120)'); assert.equal(g.run('HIT.join()'), '甲', '第二個才剛跳出來');
  g.run('tap(-300)'); assert.equal(g.run('HIT.join()'), '甲', '手指按下的時候對話框根本還沒出現（慢的機器）');
  g.run('tap(700)'); assert.equal(g.run('HIT.join()'), '甲,乙', '看到之後按下去就要算');
});

test('下班之後不能再配藥：看完 AAR 回到畫面，工作不會繼續做，也改不了檢討報告上的數字', () => {
  const g = open();
  g.run(`var j=rx({}); S.sel=j.n; startWork('測試工作',5,()=>{}); runNight('watch',[],null); S.modalQ.length=0; closeModal(false); endGame(); $('closeaar').onclick()`);
  assert.equal(g.run('S.task'), null, '面板不能停在「作業中」，那顆「繼續」按了也不會動');
  g.run(`var n=S.dispensed, m=JSON.stringify(S.comp); uiClock=-1e9; dirty.detail=true; flushUI()`);
  g.run(`doDispense(j,false,1); j.counted=30; doDispense(j,false,1); startBg(Object.keys(BGJOBS)[0])`);
  assert.equal(g.run('S.dispensed'), g.run('n')); assert.equal(g.run('S.task'), null); assert.equal(g.run('!!S.bg'), false);
  assert.equal(g.run('j.status'), 'pending'); assert.equal(g.run('JSON.stringify(S.comp)'), g.run('m'), '能力評核不能再變');
  assert.match(g.dom.get('detail').innerHTML, /這一班已經結束/);
});

test('還沒到 20:00 就按「結束白班」要先問一次：誤點不能毀掉整班', () => {
  const g = open();
  g.run(`S.t=100; S.autopause=false; setSpeed(1); $('btn-aar').onclick()`);
  assert.equal(g.run('S.over'), false, '一按就結束了');
  g.run(`$('sheet').querySelector('[data-esc]').onclick()`);
  assert.equal(g.run('S.over'), false); assert.equal(g.run('S.running'), true, '算了就回去繼續值班'); assert.equal(g.run(`$('modal').hidden`), true);
  g.run(`$('btn-aar').onclick(); $('endnow').onclick()`); assert.equal(g.run('S.over'), true); assert.match(g.dom.get('sheet').innerHTML, /你今晚怎麼過/);
});

test('鄰區不會來要我們自己已經沒有的藥；冷藏斷電時不能選「只保」已經歸零的那一項', () => {
  const g = open();
  g.run(`DRUGS.forEach(d=>d.have=0); drugById.acet.have=50; S.counted=true; S.modalQ.length=0; closeModal(false)`);
  for (let i = 0; i < 6; i++) { g.run(`S.modalQ.length=0; closeModal(false); fireEvent('neighbor')`); assert.match(g.dom.get('sheet').innerHTML, /目前 50 /, '要的是架上還有的那一種'); }
  g.run(`S.modalQ.length=0; closeModal(false); drugById.tt.have=4; openColdChoice()`);
  const h = g.dom.get('sheet').innerHTML;
  assert.match(h, /data-c="ins"[^>]*disabled/); assert.doesNotMatch(h, /data-c="tt"[^>]*disabled/);
});

test('每一種工作在三張表裡都有：佇列標籤 KN、佇列那一列 ROW、右欄 DETAIL', () => {
  const g = open(), keys = n => g.run(`Object.keys(${n}).sort().join()`);
  assert.equal(keys('ROW'), keys('KN')); assert.equal(keys('DETAIL'), keys('KN'));
});

test('窗口現場狀況：只有引號裡的話才算是當事人說的，旁白不會變成他的台詞', () => {
  const g = open();
  const say = intro => { g.run(`S.log.length=0; speech.q.length=0; pushJob({kind:'crowd',title:'測試',who:'家屬',intro:${JSON.stringify(intro)},pts:[],need:1})`);
    return [g.run(`S.log.map(l=>l.m).join('|')`), g.run(`speech.q.map(x=>(x.who||'旁白')+'/'+x.text).join('|')`)]; };
  let [log, sp] = say('「我爸吃了藥，晚上就開始喘。是不是你們給錯了？」<br>他把藥袋推過來。');
  assert.match(log, /家屬：「我爸吃了藥，晚上就開始喘。」/); assert.doesNotMatch(log, /「「/);
  [log, sp] = say('一個男人對你喊：「為什麼他先領？我等到現在！」'); assert.match(sp, /家屬\/為什麼他先領？/);
  [log, sp] = say('她站在窗口前面。<b>手裡是一個藥袋。</b>'); assert.match(sp, /旁白\/她站在窗口前面。/); assert.doesNotMatch(log, /家屬：/);
});

test('處方編號到處寫法一樣（#04 不會變成 #4），昨天的處方寫「#昨」', () => {
  const g = open();
  assert.equal(g.run('num({n:4})'), '04'); assert.equal(g.run('num({n:104})'), '104'); assert.equal(g.run(`num({n:'昨'})`), '昨'); assert.equal(g.run(`rxNo({n:'昨'})+rxNo({n:4})`), '昨天那張#04');
  for (const f of scriptList().filter(f => !f.startsWith('vendor'))) assert.doesNotMatch(read(f), /#\$\{[a-zA-Z.]+\.n\}/, `${f} 直接印了編號，要用 num()`);
});

test('你配到一半，幫手把同一種藥拿光：不能憑空多配出一份', () => {
  const g = open();
  g.run(`var j=rx({d:DRUGS.find(d=>d.f==='藥水'&&d.st!=='ctrl').id,dose:'5 mL PO tid'}); j.drug.have=j.drug.book=30; j.drug.counted=true; S.sel=j.n; j.labelDone=true; doDispense(j,false,20); takeStock(j.drug,25); var n=S.dispensed; S.task.then()`);
  assert.equal(g.run('j.status'), 'pending'); assert.equal(g.run('S.dispensed'), g.run('n')); assert.equal(g.run('j.drug.have'), 5, '架上剩的不能動');
  assert.ok(g.run('j.short') > 0, '工作單上要記下差多少');
});

test('盤過的藥，接續到隔天時帳面從你看到的實際數量開始，不會跳回更早的數字', () => {
  const g = open();
  g.run(`var d=drugById.oxy; d.have=3; d.book=7; d.counted=true; var u=drugById.pred; u.have=5; u.book=9; u.counted=false; var c=buildCarry()`);
  assert.equal(g.run('c.drugs.oxy[1]'), 3); assert.equal(g.run('c.drugs.pred[1]'), 9, '沒盤過的，帳面照舊不準');
});
test('CBRNE 應變用掉的 Atropine，帳面也要扣', () => {
  const g = open();
  g.run(`drugById.atr.have=drugById.atr.book=40; S.modalQ.length=0; var j=pushJob({kind:'cbr',title:'測試',zone:'triage',intro:'測試',steps:[{q:'一',opts:[{t:'對',v:'good',fb:''}]}]}); S.sel=j.n; S.contaminated=false; answerCbrne(j,0); finish()`);
  assert.equal(g.run('drugById.atr.have'), 22); assert.equal(g.run('drugById.atr.book'), 22);
});

test('架上已經空了（只是帳面還有）：先給第一劑、改用替代品項都不能給出不存在的藥', () => {
  const g = open();
  g.run(`var j=rx({}); S.sel=j.n; j.drug.have=0; j.drug.book=8; j.drug.counted=false; doPartial(j); finish()`);
  assert.equal(g.run('j.status'), 'pending'); assert.equal(g.run('j.pat.given.some(x=>x.d===j.drug.id)'), false); assert.equal(g.run('j.drug.book'), 0, '帳面改成實際的零');
  g.run(`var a=DRUGS.find(d=>d.id!=='pred'&&d.st!=='ctrl'); a.have=0; a.book=8; a.counted=false; var n=S.dispensed; doSubstitute(j,a.id,true,'測試'); finish()`);
  assert.equal(g.run('j.status'), 'pending'); assert.equal(g.run('S.dispensed'), g.run('n')); assert.equal(g.run('a.book'), 0);
});

test('你正在處理的那一張，幫手不會同時拿去做完：不會配兩次、講兩次', () => {
  const g = open();
  g.run(`const hp=sc=>{ const r={h:{...HELPERS[0],verify:'good',ok:['dispense','edu'],risky:[]},scope:[sc],active:true,briefed:true,err:0,joinedAt:0,leaveAt:1e9,away:0,awayIn:1e9,chats:0,idle:99}; S.helpers=[r]; return r; };
    var r=hp('dispense'), a=rx({}), b=rx({}); a.drug.have=a.drug.book=500; S.sel=a.n;
    startWork('問醫師',9,()=>{},a); for(let i=0;i<4;i++) tickHelperWork(.05)`);
  assert.equal(g.run('a.status'), 'pending', '你在問的那張他不能拿'); assert.equal(g.run('b.byHelper'), g.run('r.h.name'), '他去配下一張');
  g.run(`S.task=null; a.status='returned'; var c=rx({d:DRUGS.find(d=>d.f==='藥水'&&d.st!=='ctrl').id,dose:'5 mL PO tid'}); c.drug.have=c.drug.book=50; r.idle=99; tickHelperWork(.05); tickHelperWork(.05)`);
  assert.equal(g.run('c.taken===r'), true, '他先拿了'); g.run(`S.sel=c.n; c.labeling={}; for(let i=0;i<100;i++) tickHelperWork(.5)`);
  assert.equal(g.run('c.status'), 'pending', '你接手之後他就放手'); assert.equal(g.run('!!c.taken'), false);
  g.run(`r=hp('edu'); S.pat=0; var e=pushJob({kind:'edu',pid:2,topic:'測試',pts:[{t:'甲',ok:true}],need:1}); e.picked=[0]; answerEdu(e); for(let i=0;i<100;i++) tickHelperWork(.5)`);
  assert.equal(g.run('e.status'), 'pending'); g.run('finish()'); assert.equal(g.run('e.byHelper||null'), null); assert.equal(g.run('e.pat.educated.filter(x=>x==="測試").length'), 1);
});

test('排進班表的突發事件都有對應的內容，不會靜靜地什麼都沒發生', () => {
  const ids = [...open().run(`EVT_POOL.map(e=>e.id).concat(JOBS.filter(j=>j.kind==='evt').map(j=>j.id),'mci','shortage')`)];
  for (const id of new Set(ids)) { const g = open(); const n = g.run('S.log.length'); g.run(`fireEvent('${id}')`); assert.ok(g.run(`!$('modal').hidden || S.log.length>${n}`), id); }
});

test('被東西圍起來的死角不算站得了人的地方，路也不會穿過去', () => {
  const g = open();
  g.run(`NAV.solid=new Uint8Array(NAV.w*NAV.h); NAV.near=new Uint8Array(NAV.w*NAV.h); const at=[3,3], b=(x0,z0,x1,z1)=>navStamp(at[0]+x0,at[1]+z0,at[0]+x1,at[1]+z1);
    b(-1,-1,1,-.9); b(-1,.9,1,1); b(-1,-1,-.9,1); b(.9,-1,1,1)`);
  assert.equal(g.run('navBlocked(3,3)'), false); g.run('navSeal(0,0)');
  assert.equal(g.run('navBlocked(3,3)'), true); assert.equal(g.run('navBlocked(0,0)'), false);
  g.run(`var p=navAt(navFree(3,3)), a=[0,0], ok=true; for (const q of navPath(a,p)){ if (!navClear(a,q)) ok=false; a=q; }`); assert.equal(g.run('ok'), true);
});

test('空檔工作：放下再做會接著做；幫手正在做的不能重複交辦，也不能自己再開一份', () => {
  const g = open();
  g.run(`startBg('tidy'); S.bg.remain=2; stopBg(); startBg('tidy')`); assert.equal(g.run('S.bg.remain'), 2, '接著剩下的做');
  g.run(`stopBg(); startBg('ice'); stopBg(); startBg('tidy')`); assert.equal(g.run('S.bg.id'), 'tidy');
  g.run(`S.bg=null; S.bgPaused=null; var H=n=>({h:HELPERS[n],scope:['count'],active:true,briefed:true,err:0,joinedAt:0,leaveAt:1e9,away:0,chats:0}); S.helpers=[H(0),H(1)]; assignChore(S.helpers[0],'count')`);
  assert.equal(g.run(`!!S.helpers[0].chore`), true);
  g.run(`assignChore(S.helpers[1],'count')`); assert.equal(g.run('!!S.helpers[1].chore'), false, '已經有人在做');
  g.run(`startBg('count')`); assert.equal(g.run('S.bg'), null);
  g.run(`startBg('ice'); assignChore(S.helpers[1],'ice')`); assert.equal(g.run('!!S.helpers[1].chore'), false, '你自己正在做');
  g.run(`S.bg=null; S.helpers.pop(); startBg('tidy')`); assert.equal(g.run('S.bg.helper'), null, '正在盤點的人不會同時跟你一起做');
});

test('暫時離開的幫手不在你旁邊：不會幫你加快，也不會替你拿錯藥', () => {
  const g = open();
  g.run(`var r={h:HELPERS[0],scope:['dispense','draw','pack'],active:true,briefed:true,err:0,joinedAt:0,leaveAt:1e9,away:0,chats:0}; S.helpers=[r]`);
  assert.equal(g.run(`activeWith('dispense')===r`), true); g.run('r.away=6');
  assert.equal(g.run(`!!activeWith('dispense')||!!activeWith('draw')||!!activeWith('pack')`), false);
});

test('閒聊不動用主亂數：字條排隊的快慢不能改變後面的事件', () => {
  const at = busy => { const g = open({ seed: 'CHAT1' }); g.run(`S.started=true; S.chatIn=.01; speech.q.length=0; ${busy ? "speech.q.push({},{},{})" : ''}`);
    const before = g.run('rng.at()'); g.run('tickChatter(1)'); return [before, g.run('rng.at()')]; };
  for (const busy of [true, false]) { const [a, b] = at(busy); assert.equal(a, b); }
});

test('剪藥排：整排最快、雙數一刀、單數要繞；剪剩的下一張可以先用', () => {
  const g = open({ seed: 'CUT1' }), t = (strips, loose) => g.run(`packTime(a,{total:0,strips:${strips},loose:${loose}})`);
  g.run(`S.fatigue=0; S.sup.label=true; const a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}); drugById.ibu.have=drugById.ibu.book=200`);
  assert.ok(t(2, 0) < t(1, 8) && t(1, 8) < t(1, 7), `${t(2, 0)} ${t(1, 8)} ${t(1, 7)}`);
  const go = (s, l) => { g.run(`{ const j=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}); j.cnt={strips:${s},loose:${l},total:0}; j.labelDone=true; submitCount(j,${s}*10+${l},${s},${l}); finish(); }`); return g.run('ones(leftOf(drugById.ibu).join(""))'); };
  assert.equal(go(1, 8), 2); assert.equal(t(0, 2), g.run('T.cutLeft'), '剪剩的整截拿走，不用剪'); assert.equal(go(0, 2), 0);
  assert.equal(go(0, 7), 3); assert.equal(go(0, 8), 5, '3 顆剩的先用，再剪一排拿 5 顆');
  assert.ok(g.run('packTime(a,{total:0,strips:1,loose:5})') < t(1, 7), '用剪剩的比較快');
});

test('授權要真的有用：語言協助、搬運、紀錄會省下時間，做過簡介的省更多', () => {
  const g = open();
  g.run(`var r={h:HELPERS[0],scope:[],active:true,briefed:true,err:0,joinedAt:0,leaveAt:1e9,away:0,awayIn:1e9,chats:0}; S.helpers=[r];
    const cost=(sc,brief,go)=>{ r.scope=sc; r.briefed=brief; S.task=null; S.taskStack=[]; go(); const m=S.task.total; S.task=null; return m; };
    var a=rx({}), L=()=>answerLang(pushJob({...LANG_CASES[0],kind:'lang',picked:[0]})), R=()=>doReturn(a,'dose','x')`);
  for (const [sc, fn] of [['translate', 'L'], ['record', 'R']]) {
    const [none, raw, full] = [`[],true`, `['${sc}'],false`, `['${sc}'],true`].map(x => g.run(`cost(${x},${fn})`));
    assert.ok(full < raw && raw < none, `${sc} ${none} ${raw} ${full}`); }
  g.run(`var c=rx({d:'ins',dose:'4 units SC'}); c.cold=true; c.corrected=true; r.scope=[]`);
  const alone = g.run('dispTime(c)'); g.run(`r.scope=['runner']`); assert.ok(g.run('dispTime(c)') < alone, '跑腿的人去冷藏庫拿');
  g.run('r.away=5'); assert.equal(g.run('dispTime(c)'), alone, '人不在就沒有');
});

test('處方核對的幫手：有能力的人會在交付前叫住你一次，不說是哪裡；沒有能力的人不會', () => {
  const run = (ok, n) => { const g = open({ seed: 'CHK1' }); let hit = 0;
    g.run(`var r={h:{...HELPERS[0],ok:${ok ? `['check']` : '[]'}},scope:['check'],active:true,briefed:true,err:0,joinedAt:0,leaveAt:1e9,away:0,awayIn:1e9,chats:0}; S.helpers=[r]`);
    for (let i = 0; i < n; i++) { g.run(`S.task=null; S.taskStack=[]; var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份',flag:'dose'}); a.drug.have=a.drug.book=500; a.labelDone=true; a.cnt={total:18,strips:1,loose:8}; a.counted={total:18,right:true}; doDispense(a,false,18)`);
      if (!g.run('S.task')) { hit++; assert.equal(g.run('!!a.second'), true); g.run('doDispense(a,false,18)'); assert.ok(g.run('S.task'), '你再看過還是要配，他不會擋第二次'); } }
    return hit; };
  const good = run(true, 20); assert.ok(good >= 12 && good < 20, `有能力：${good}`); assert.equal(run(false, 20), 0);
  const g = open(); g.run(`S.helpers=[{h:{...HELPERS[0],ok:['check']},scope:['check'],active:true,briefed:true,away:0}]; var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}); a.drug.have=a.drug.book=500; a.labelDone=true; a.cnt={total:18,strips:1,loose:8}; a.counted={total:18,right:true}; doDispense(a,false,18)`);
  assert.ok(g.run('S.task'), '沒有問題的處方不會被叫住');
});

test('快轉到有人來：有新工作、對話框或自己改速度就停，回到原本的速度；有事時不能快轉', () => {
  const g = open();
  g.run(`S.jobs=[]; S.task=null; setSpeed(2); skipAhead()`); assert.equal(g.run('S.speed'), 8); assert.equal(g.run('S.running'), true);
  g.run('rx({})'); assert.equal(g.run('S.speed'), 2); g.run('skipAhead()'); assert.equal(g.run('S.speed'), 2, '佇列有東西');
  g.run(`S.jobs=[]; skipAhead(); openModal('<h1>x</h1>')`); assert.equal(g.run('S.speed'), 2); g.run('closeModal()');
  g.run('skipAhead(); setSpeed(4); rx({})'); assert.equal(g.run('S.speed'), 4, '自己改過的速度不會被改回去');
});

test('走回藥局之後面向藥架，不會背對調劑檯；之前手動走的方向不會留著', () => {
  const g = open();
  g.run(`player.pos=[9,1]; player.face=1.2; goTo('pharm'); walkStep(); finish(); walkStep()`);
  assert.equal(g.run('S.task'), null); assert.ok(Math.abs(g.run('player.yaw') - Math.PI) < 1e-9); assert.equal(g.run('player.face'), null);
  g.run('player.pos=[9,1]; player.face=1.2; toBench()'); assert.equal(g.run('player.face'), null);
});

test('檢討報告最上面先講重點：漏出去的、下一班先顧哪一項、處理對的一件', () => {
  const g = open();
  g.run(`var a=rx({flag:'dose'}); a.status='done'; a.doneAt=S.t; var b=rx({flag:'inter'}); b.status='returned'; b.caught=true; mark('P3',false,'沒有登記簿冊'); S.settled=true;
    var f=AAR.first(S.jobs.filter(leaked),flaggedTally())`);
  for (const t of ['1 張有問題的處方流出去了', '沒有登記簿冊', '2 張裡，你處理對了 1 張']) assert.ok(g.run('f').includes(t), t);
  g.run(`S.jobs=[]; for (const k in S.comp) S.comp[k]={good:1,bad:0,ev:[]}`); assert.equal(g.run('AAR.first([],flaggedTally())'), '', '沒有事就不佔版面');
});

test('五對的途徑認得中文寫的「霧化」「外用」', () => {
  const g = open();
  for (const [dose, via] of [['0.5 mg 霧化 q6h', '霧化'], ['薄塗 外用 bid', '外用'], ['1 g IV q8h', 'IV'], ['500 mg PO tid', 'PO']])
    assert.equal(g.run(`viaOf(${JSON.stringify(dose)})`), via, dose);
});

test('複選題做完：標籤照題目種類寫，漏掉的另外列，不把答對的再列一次', () => {
  const g = open();
  g.run(`var j=pushJob({...CROWD_CASES[0],kind:'crowd'}); j.picked=[j.pts.findIndex(p=>p.ok), j.pts.findIndex(p=>!p.ok)]; j.status='done'; j.doneAt=S.t; j.score=[1,1,1]; S.sel=j.n; renderDetail()`);
  const html = g.dom.get('detail').innerHTML, hit = g.run('j.pts[j.picked[0]].t'), miss = g.run('j.pts.filter((p,i)=>p.ok&&!j.picked.includes(i)).map(p=>p.t)');
  assert.match(html, /以藥物處理情緒/); assert.doesNotMatch(html, /身分推測/);
  assert.equal(html.split(hit).length - 1, 1, '答對的只列一次'); for (const t of miss) assert.ok(html.includes(t), t);
});

test('單選與步驟題答錯時，寫出題庫裡審過的正解；答對就不寫', () => {
  const g = open();
  g.run(`var j=pushJob({...RAW_JOBS.find(x=>x.kind==='con')}), ok=j.opts.findIndex(o=>o.v==='good'); j.status='done'; j.doneAt=S.t; S.sel=j.n; j.picked=j.opts.findIndex(o=>o.v==='bad'); renderDetail()`);
  const html = () => g.dom.get('detail').innerHTML;
  assert.ok(html().includes('比較好的做法') && html().includes(g.run('j.opts[ok].t')));
  g.run('j.picked=ok; renderDetail()'); assert.ok(!html().includes('比較好的做法'));
  g.run(`var e=pushJob({...RAW_JOBS.concat(JOBS).find(x=>x.kind==='emt')}); e.step=1; var bad=e.steps[0].opts.find(o=>o.v==='bad'); e.res=[{...bad,q:e.steps[0].q}]; e.status='done'; e.doneAt=S.t; S.sel=e.n; renderDetail()`);
  assert.ok(html().includes(g.run("e.steps[0].opts.find(o=>o.v==='good').t")));
});

test('退回處方要自己選理由，不會替玩家先選好第一項', () => {
  const g = open(); g.run('var j=rx({}); S.sel=j.n; renderDetail()');
  assert.equal(g.run('j.form.reason'), ''); assert.match(g.dom.get('detail').innerHTML, /id="retgo" disabled/);
  g.run("j.form.reason='inter'; dirty.detail=true; renderDetail()"); assert.doesNotMatch(g.dom.get('detail').innerHTML, /id="retgo" disabled/);
});

test('不收的外來藥，圖上畫的排數跟文字寫的一樣', () => {
  const g = open(); const n = i => g.run(`(x=>scavArt({per:x.per,total:x.n||0,tell:x.tell}).split(blisterSvg(x.per||1,x.per||1)).length-1)(SCAV_NO[${i}])`);
  assert.deepEqual([n(0), n(1), n(2)], [2, 3, 0]);
});

test('隊員不會問起不存在的事：沒有那張單就不問配了沒，沒被退過就不謝你退', () => {
  const g = open(); g.run('S.jobs.length=0');
  assert.doesNotMatch(g.run("greetLine('何醫師',[])"), /Ipratropium/); assert.doesNotMatch(g.run("greetLine('陳醫師',[])"), /退我的那張|攔下來/);
  g.run("var j=rx({}); j.by='何醫師'; j.drug=drugById.ipra"); assert.match(g.run("greetLine('何醫師',[])"), /Ipratropium/);
  assert.equal(g.run("greetLine('站長',GREETS['站長'])"), undefined, '說過的不再重複');
});

test('做完的工作只列最近三件，其他收起來，要看再打開', () => {
  const g = open(); g.run("S.jobs.length=0; for (let i=0;i<8;i++){ const j=rx({}); j.status='done'; j.doneAt=i; } var p=rx({}); S.sel=S.jobs[0].n; renderQueue()");
  const n = () => (g.dom.get('joblist').innerHTML.match(/class="job /g) || []).length;
  assert.equal(n(), 5, '一件待處理＋最近三件＋正在看的那一件'); assert.match(g.dom.get('joblist').innerHTML, /還有 4 件/);
  g.run('qFilter.done=true; renderQueue()'); assert.equal(n(), 9);
});

test('一顆都還沒拿的時候，交付鈕是不能按的', () => {
  const g = open(); g.run("var j=rx({}); j.counting=true; j.cnt={total:0,strips:0,loose:0}");
  const h = n => g.run(`j.cnt.total=${n}; countFoot(j,'交付')`);
  assert.match(h(0), /data-cmd="cntgo" disabled/); assert.doesNotMatch(h(3), /cntgo" disabled/);
  assert.doesNotMatch(g.run("j.cnt={total:0,strips:1,loose:0}; countFoot(j,'交付')"), /cntgo" disabled/);
});

test('佇列的先後：有人倒下與化災、STAT、快逾時的、然後先來先做', () => {
  const g = open(); assert.equal(g.run(`S.t=100; ['old','walk','stat','cbr'].join()===[
    {id:'old',kind:'con',issued:10},{id:'later',kind:'walk',issued:70,due:140},{id:'walk',kind:'walk',issued:70,due:108},{id:'stat',kind:'rx',stat:true,issued:90},{id:'cbr',kind:'cbr',issued:99}]
    .sort(byUrgency).map(x=>x.id).filter(x=>x!=='later').reverse().join()`), true);
});

test('交班：三樣都留要時間，白天先做好的不用再花；叫醒條件越多睡得越碎', () => {
  const g = open();
  assert.equal(g.run("eveCost().pack+eveCost().orders+eveCost().ctrl > eveLeft()"), true, '什麼都沒先做，三樣做不完');
  g.run('S.packReady=S.tidy=true'); assert.equal(g.run("eveCost().pack+eveCost().orders+eveCost().ctrl <= eveLeft()"), true, '白天先做好就來得及');
  const tired = w => { const h = open(); h.run(`S.fatigue=70; S.handover={pack:true,orders:true,ctrl:true,note:'x'}; runNight('split',${JSON.stringify(w)},null)`); return h.run('S.night.fatigue'); };
  assert.ok(tired(['ctrl', 'ped', 'new', 'cold', 'doubt']) > tired(['ctrl']), '叫醒越多次越累');
});

test('突發事件選完，紀錄上看得到這個決定算好還是不好；沒遇到問題處方時不寫攔截率', () => {
  const g = open(); g.run("fireEvent('comms')");
  const b = [...g.dom.get('sheet').querySelectorAll('.opt')].find(x => x.dataset.c === '0'); g.run('S.modalQ.length=0'); b.onclick();
  assert.match(g.run('S.log.map(x=>x.m).join("|")'), /✓ 通訊中斷期間建立待確認清單/);
  assert.match(g.run('catchRate([],[])'), /—/); assert.equal(g.run('catchRate([1,2],[1])'), '50%');
});

test('志工搬箱子：彎到最低才換手，放下的箱子留在地上', () => {
  const g = open(); g.run(`var bx={position:{y:1,z:.38,set(x,y,z){this.x=x;this.y=y;this.z=z;}},rotation:{y:0},visible:true,parent:1,clone(){return {...bx,position:{...bx.position},rotation:{y:0}};}};
    var n={g:{position:{x:0,z:0},rotation:{y:0},userData:{carryBox:bx}},poi:[0,0,0,1,'drop'],carry:true,lift:LIFT};
    var seen=[]; while(n.lift>0){ liftBox(n,.05); seen.push([bendOf(n),n.carry]); }`);
  const seen = g.run('seen'), at = seen.findIndex(x => !x[1]);
  assert.ok(at > 0 && seen[at][0] > .95, '換手的時候是蹲著的'); assert.equal(g.run('n.floorBox.visible && n.floorBox.position.y<.3'), true);
});

test('空檔工作：攤開一張還沒處理的單子在看時，做得慢；看完了才全速', () => {
  const g = open(); g.run("S.jobs=[]; S.sel=null; S.task=null; startBg('count'); var a=S.bg.remain; tickBg(3); var full=a-S.bg.remain; var j=rx({}); S.sel=j.n; a=S.bg.remain; tickBg(3); var slow=a-S.bg.remain; j.status='done'; a=S.bg.remain; tickBg(3); var after=a-S.bg.remain");
  assert.equal(g.run('full'), 3); assert.ok(g.run('slow') < 1.5 && g.run('slow') > 0); assert.ok(Math.abs(g.run('after') - 3) < 1e-9);
});

test('手上做到一半來了 STAT：可以先放下，STAT 處理完自動接回原來的進度', () => {
  const g = open(); g.run(`S.jobs=[]; S.pending=[]; S.started=true; closeModal(false); var c=pushJob({...RAW_JOBS.find(x=>x.kind==='con')}), hit=0; startWork('回覆',9,()=>{ hit++; c.status='done'; },c); S.task.remain=6;`);
  assert.equal(g.run('canPark()'), false, '沒有 STAT 就不用放下');
  g.run('var s=rx({stat:true})'); assert.equal(g.run('canPark()'), true);
  g.run('parkTask()'); assert.equal(g.run('!S.task && S.sel===s.n && S.parked.remain===6 && yours(c) && !canSave()'), true);
  g.run('step(.1)'); assert.equal(g.run('!S.task'), true, 'STAT 還在，不會自己接回去');
  g.run("s.status='done'; step(.1)"); assert.equal(g.run('S.task && S.task.j===c && !S.parked'), true, '接回原來那件');
  g.run('for(let i=0;i<70;i++) step(.1)'); assert.equal(g.run('hit'), 1, '只收尾一次');
});

test('授權「紀錄與文書」的幫手會自己去記冷藏溫度；沒有這個人就還是你的事', () => {
  const go = scope => { const g = open(); g.run(`S.jobs=[]; S.helpers=[{h:HELPERS[0],active:true,briefed:true,away:0,scope:${JSON.stringify(scope)}}]; queueTempRound(); var j=S.jobs[S.jobs.length-1]; j.due=S.t+999; for(let i=0;i<300;i++){ S.t+=.1; tickHelperWork(.1); S.helpers[0].away=0; }`); return g.run('j.status+"|"+(j.byHelper||"")+"|"+(S.tempLog||[]).length'); };
  assert.match(go(['record']), /^done\|.+\|1$/); assert.equal(go(['count']), 'pending||0');
});

test('諮詢先查手冊：花時間劃掉一個錯的，正解不會被劃掉，只能查一次', () => {
  const g = open(); g.run('S.jobs=[]; S.pending=[]; S.started=true; closeModal(false)');
  const r = g.run(`JSON.stringify(RAW_JOBS.concat(EXTRA_CONSULTS).filter(x=>x.opts&&(x.kind||'con')==='con').map(x=>{ const j=pushJob({...x,kind:'con'}); S.task=null; if(!canLook(j)) return 'no'; lookUp(j); const f=S.task.then, m=S.task.total; S.task=null; f(); return [j.opts[j.out].v,m===T.look,canLook(j),j.status].join(); }))`);
  const L = JSON.parse(r); assert.ok(L.length > 10); for (const x of L) assert.match(x, /^(no|bad,true,false,pending)$/); assert.ok(L.filter(x => x !== 'no').length > L.length / 2);
});

test('昨天最弱的那一項是今天的目標，檢討報告說有沒有進步；舊存檔沒有這個欄位也不出錯', () => {
  const g = open(); assert.equal(g.run('todayGoal()'), null);
  g.run("CARRY={verdicts:{P1:0,P2:1,P5:2,P9:3}}"); assert.equal(g.run('todayGoal()'), 'P5');
  g.run('for (const k in S.comp) S.comp[k]={good:0,bad:0,ev:[]}; S.comp.P5={good:5,bad:0,ev:[]}');
  assert.match(g.run('AAR.first([],flaggedTally())'), /昨天沒做好的，今天做到了/);
  g.run("S.comp.P5={good:0,bad:3,ev:[{t:'09:00',txt:'x'}]}"); assert.match(g.run('AAR.first([],flaggedTally())'), /連續兩天/);
  g.run('CARRY={}'); assert.equal(g.run('todayGoal()'), null);
});

test('用藥指導：還沒走到床邊，選夠了也不能送出', () => {
  const g = open(); g.run("S.jobs=[]; var j=pushJob({...RAW_JOBS.find(x=>x.kind==='edu')}); j.picked=j.pts.map((_,i)=>i); var far=eduPlace(j)");
  g.run("eduPlace=()=>'obs'"); assert.equal(g.run('ckReady(j)'), false); g.run('eduPlace=()=>null'); assert.equal(g.run('ckReady(j)'), true);
  g.run('j.picked=[]'); assert.equal(g.run('ckReady(j)'), false); assert.match(g.run('ckCount(j)'), /還差 \d 項/);
});

test('先放下的調劑，人不在藥局就不能接回來做完；從面板按會先走回藥局', () => {
  const g = open(); g.run('S.started=true; closeModal(false); S.jobs=[]; S.pending=[]; S.parked=null; S.task=null; toBench()');
  g.run("var a=pushJob({...RAW_JOBS.find(x=>x.kind==='rx'&&!x.stat)}); startWork('調劑',6,()=>{ a.status='done'; },a); var b=pushJob({...RAW_JOBS.find(x=>x.kind==='rx'),stat:true}); parkTask()");
  assert.equal(g.run('!!S.parked'), true);
  g.run("b.status='done'; player.pos=spotOf('tx1').slice(); unpark()"); assert.equal(g.run('!!S.parked && !S.task'), true, '人在診療區，不能接著配藥');
  g.run('resumeParked()'); assert.equal(g.run('!!S.task && !!S.task.walk'), true, '先走回去');
  g.run('for (let i=0;i<400 && S.parked;i++) step(.1)'); assert.equal(g.run("!S.parked && S.task && S.task.j===a && atPlace('pharm')"), true);
});

test('對白要對得上發生過的事：沒退過的醫師不會說「我改了」，大人喝的不叫兒童藥水', () => {
  const g = open(); g.run("S.jobs=[]; S.helpers=[]; var said=[]; say=(w,t)=>said.push([w,t]); speech.q.length=0; S.chatN=0");
  const run = () => JSON.parse(g.run('said.length=0; S.chatSaid={}; for (let i=0;i<4000;i++){ S.chatIn=-1; if (i%60===0) S.chatSaid={}; tickChatter(.1); } JSON.stringify(said)'));
  const before = run(); assert.ok(before.length > 1000, `要真的有人講話（${before.length}）`); assert.equal(before.filter(x => /我改了|要冰的|給藥指示我貼/.test(x[1])).length, 0);
  g.run("var r=pushJob({...RAW_JOBS.find(x=>x.kind==='rx'),by:'郭醫師'}); r.status='returned'; S.packReady=true");
  const L = run(), a = L.filter(x => /我改了/.test(x[1])); assert.ok(a.length > 0); assert.ok(a.every(x => x[0] === '郭醫師')); assert.equal(L.filter(x => /備藥包你做了嗎/.test(x[1])).length, 0);
  const line = c => g.run(`pickupLine({drug:DRUGS.find(d=>d.f==='藥水'),dose:'x',pat:PATIENTS.find(p=>!!p.child===${c})},'蘇護理師')`);
  assert.match(line(true), /兒童藥水/); assert.doesNotMatch(line(false), /兒童/);
});

test('走近時的招呼也要對得上：剛開站不會說「站到現在」，還沒交付不會說藥袋上的字', () => {
  const g = open(); g.run("S.jobs=[]; S.t=3; S.dispensed=0"); const has = (n, re) => g.run(`(()=>{ const said=[]; for (let i=0;i<9;i++){ const t=greetLine('${n}',said); if (!t) break; said.push(t); } return said.join('|'); })()`).match(re);
  assert.equal(has('張醫師', /站到現在/), null); assert.equal(has('李護理師', /藥袋上的字|書面指示/), null); assert.equal(has('蘇護理師', /我抄的那張/), null);
  g.run('S.t=400; S.dispensed=3'); assert.ok(has('張醫師', /站到現在/)); assert.ok(has('李護理師', /藥袋上的字/));
  g.run("pushJob({...RAW_JOBS.find(x=>x.kind==='rx'),by:'蘇護理師'})"); assert.ok(has('蘇護理師', /我抄的那張/));
});
test('檢討報告：昨天沒做好、今天也最弱的那一項只講一次', () => {
  const g = open(); g.run("CARRY={verdicts:{P5:2}}; for (const k in S.comp) S.comp[k]={good:0,bad:0,ev:[]}; S.comp.P5={good:0,bad:3,ev:[{t:'09:00',txt:'冷藏溫度沒有記'}]}");
  const h = g.run('AAR.first([],flaggedTally())'); assert.equal(h.split(g.run('COMP.P5[0]')).length - 1, 1, h); assert.match(h, /連續兩天沒做好/); assert.match(h, /冷藏溫度沒有記/);
});

test('主選單的背景：機器畫得動就每一格都畫；畫一格要一秒的機器，大部分時間要留給按鈕', () => {
  const run = cost => { const g = open(); g.run(`__n=0; render3D=()=>{ __n++; }; tuneQuality=()=>{}; document.body.classList.add('inmenu'); $('modal').hidden=false`);
    let busy = 0, all = 0; for (let i = 0; i < 2000; i++) { const n = g.run('__n'); const ms = g.lastDrew ? cost : 16; g.frame(ms); all += ms; if (g.lastDrew) busy += ms; g.lastDrew = g.run('__n') > n; }
    return { drawn: g.run('__n'), share: busy / all }; };
  assert.ok(run(16).drawn > 1990, '快的機器背景要動得順'); const s = run(1000); assert.ok(s.share < .35, `慢的機器有 ${(s.share * 100).toFixed(0)}% 的時間在畫背景`); assert.ok(s.drawn > 3, '還是要畫');
});

test('剪法自己決定：直剪、橫剪、單顆，刀數與轉彎照剪出來的形狀算', () => {
  const g = open(), sn = (tool, sel, i, av = '1111111111') => g.run(`snip('${tool}','${av}','${sel}',${i})`), none = '0000000000';
  assert.equal(sn('v', none, 4), '1111110000'); assert.equal(sn('v', '1111110000', 4), '1111000000', '再點一次放回去');
  assert.equal(sn('h', none, 1), '0101010101'); assert.equal(sn('one', none, 3), '0001000000'); assert.equal(sn('v', none, 4, '0011111111'), '0011110000', '已經剪掉的拿不到');
  const p = (sel, av = '1111111111') => { const r = g.run(`cutPath('${av}','${sel}')`); return `${r.cuts}/${r.turns}`; };
  assert.equal(p('1111110000'), '1/0'); assert.equal(p('1010101010'), '1/0', '橫的五顆也是一刀'); assert.equal(p('1000000000'), '1/1');
  assert.equal(p('1111111000'), '1/2'); assert.equal(p('1110101010'), '1/1', '一橫條加一顆只轉一次'); assert.equal(p('1100000011'), '2/0'); assert.equal(p('1010000000', '1010000000'), '0/0');
});

test('剪剩的形狀會留著，舊存檔只記顆數也讀得懂', () => {
  const g = open({ seed: 'CUT2' }); g.run(`S.fatigue=0; const d=drugById.ibu; d.have=d.book=200; var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}); a.labelDone=true;
    a.cnt={strips:0,total:0,loose:5,picks:['1010101010'],pickN:5}; submitCount(a,5,0,5); finish()`);
  assert.deepEqual([...g.run('leftOf(d)')], ['0101010101']); assert.equal(g.run('ones(leftOf(d).join(""))'), 5);
  g.run('S.cutLeft.ibu=3'); assert.deepEqual([...g.run('leftOf(d)')], ['1110000000']);
});

test('五對的劑量：藥水顯示要喝多少，不是濃度；沒寫就是問號', () => {
  const g = open(), f = s => g.run(`doseOf(${JSON.stringify(s)})`);
  for (const [s, want] of [['120mg/5mL　10 mL PO q6h prn', '10 mL'], ['250mg/5mL 5 mL PO tid', '5 mL'], ['1 包溶於 250 mL，分次餵食', '1 包'], ['Actrapid 20 U SC tid', '20 U'], ['Actrapid 4 units SC tid', '4 units'],
    ['半顆 PO tid 止咳', '半顆'], ['1# PO tid', '1#'], ['Morphine 0.1 mg/kg IV', '0.1 mg/kg'], ['1 g IV over 10 min', '1 g'], ['NS 500 mL IV ×2', '500 mL'], ['qd', '？'], ['「Morphine 給 10」IV stat（未說單位）', '？']]) assert.equal(f(s), want, s);
});

test('每一種藥品都有對應的包裝圖', () => {
  const g = open(); assert.equal(g.run('DRUGS.filter(d=>!ART[packOf(d)]).length'), 0);
  assert.match(g.run("['ceftx','atr','ors','acet'].map(k=>packOf(drugById[k])).join()"), /^powder,amp,sachet,jar\d$/);
  assert.equal(g.run("['epi','mor','furoi'].map(k=>packOf(drugById[k])).join()"), 'ampB,ampB,ampB', '避光的針劑是棕色瓶'); assert.equal(g.run("packOf(drugById.amio)+packOf(drugById.acetp)"), 'ampsyrcup');
});

test('打擊：照常運轉會在下午發生；停機躲避可以往後延，時間到自己重新啟動', () => {
  const run = hide => { const g = open({ seed: 'HIT1' }); g.run(`S.started=true; whenFree=()=>{}; strike=()=>{ S.strikes++; S.expo=44; S.genOn=false; S.genHit=true; }; var asked=0;
    openHide=()=>{ asked++; if (${hide}){ S.genOn=false; S.genPause=T.genLong; S.iceMin=90; } }; var at=0, hot=0;
    for (let t=0;t<720;t++){ tickThreat(1); tickCold(1); hot=Math.max(hot,S.fridge); if (S.strikes && !at) at=t; }`);
    return { at: g.run('at'), asked: g.run('asked'), hot: g.run('hot'), on: g.run('S.genOn') }; };
  const stay = run(false), hid = run(true);
  assert.ok(stay.at > 390 && stay.at < 640, `照常運轉 ${stay.at} 分`); assert.equal(stay.asked, 1);
  assert.equal(hid.at, 0, '每次都躲就不會挨打'); assert.ok(hid.asked >= 2); assert.ok(hid.hot < 8, `有保冷袋時 ${hid.hot}℃`); assert.ok(hid.on, '會重新啟動');
});

test('停機 20 分鐘不會超過 8℃；補油重開就不算停機', () => {
  const g = open(); g.run(`whenFree=()=>{}; S.genOn=false; S.genPause=T.genShort; var top=0; for (let i=0;i<20;i++){ tickCold(1); top=Math.max(top,S.fridge); tickThreat(1); }`);
  assert.ok(g.run('top') < 8, g.run('top')); assert.ok(g.run('S.genOn'));
  g.run('S.genOn=true; S.genPause=30; tickThreat(1)'); assert.equal(g.run('S.genPause'), 0);
});

test('放著不做：先來催，再放就自己拿走（沒核對、帳面不改）；管制藥取消；窗口的人走掉', () => {
  const g = open({ seed: 'WAIT1' }); g.run(`S.started=true; const pass=m=>{ S.t+=m; tickWaiting(); }; const d=drugById.ibu; d.have=d.book=200;
    var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份',flag:'dose'}), m=rx({d:'mor',dose:'5 mg IV'}), c=pushJob({...RAW_JOBS.find(j=>j.kind==='con')}); S.sel=null; pass(T.nagRx)`);
  assert.ok(g.run('a.nagged && a.status==="pending" && waitLeft(a)>0'));
  g.run('pass(T.goneRx-T.nagRx)');
  assert.equal(g.run('a.status+a.selfTaken'), 'gonetrue'); assert.equal(g.run('d.book-d.have'), 18); assert.ok(g.run('leaked(a) && S.pending.some(p=>p.fu&&p.fu.j===a)'), '有問題的處方會回來找你');
  assert.equal(g.run('m.status+!!m.selfTaken'), 'gonefalse'); assert.equal(g.run('c.status'), 'gone');
  g.run('S.sel=a.n; dirty.detail=dirty.q=true; uiClock=-1e9; flushUI()'); assert.match(g.run("$('detail').innerHTML"), /沒有等到你/);
});

test('正在做、正打開來看的不會被拿走；放開之後還有幾分鐘', () => {
  const g = open(); g.run(`S.started=true; var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}); a.drug.have=a.drug.book=200; S.sel=null; a.counting=true; S.t+=300; tickWaiting()`); assert.ok(!g.run('a.nagged'), '正在做就不催');
  assert.equal(g.run('a.status'), 'pending'); g.run('a.counting=false; S.t+=5; tickWaiting()'); assert.equal(g.run('a.status'), 'pending');
  assert.ok(g.run('a.nagged')); g.run('S.t+=16; tickWaiting()'); assert.equal(g.run('a.status'), 'gone');
});

test('舊存檔裡已經等很久的工作：先來催，至少再給十五分鐘才走', () => {
  const g = open(); g.run(`S.started=true; var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}); a.drug.have=a.drug.book=200; S.sel=null; S.t+=300; tickWaiting()`);
  assert.equal(g.run('a.status'), 'pending'); assert.ok(g.run('a.nagged && waitLeft(a)>=15'));
  g.run('S.t+=16; tickWaiting()'); assert.equal(g.run('a.status'), 'gone');
});

test('檢討報告列得出沒有等到你的事', () => {
  const g = open(); g.run(`S.started=true; var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}); a.drug.have=a.drug.book=200; giveUp(a)`);
  assert.match(g.run('AAR.gone()'), /自己進藥局拿走了 Ibuprofen/); g.run('endGame()'); assert.match(g.run("$('sheet').innerHTML"), /沒有等到你的事/);
});

test('最省的剪法：五顆橫剪一刀、七顆轉一次彎，剪剩剛好的整截拿', () => {
  const g = open(); g.run('S.cutLeft={}; const d=drugById.ibu'); const b = n => g.run(`bestCut(d,${n}).t`);
  assert.equal(b(4), .4); assert.equal(b(5), .4); assert.ok(Math.abs(b(7) - .7) < 1e-9, b(7)); g.run('S.cutLeft.ibu=["1110000000"]'); assert.equal(b(3), .2);
  g.run(`S.fatigue=0; S.cutLeft={}; d.have=d.book=200; var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}); a.dose='200 mg PO qd ×5 天份'; a.cnt={strips:0,total:0,loose:5}; submitCount(a,5,0,5)`);
  assert.ok(g.run('a.cutTip && a.cutTip.mine>a.cutTip.t')); assert.match(g.run('cutTip(a)'), /一刀到底，0\.4 分/);
});

test('自己選好剪法之後按加減，只多一顆或少一顆，不會整個重排', () => {
  const g = open(), go = (sel, n) => [...g.run(`S.cutLeft={}; var c={loose:${n},picks:['${sel}'],pickN:5}; picksOf(drugById.ibu,c)`)][0];
  assert.equal(go('1010101010', 6), '1110101010'); assert.equal(go('1010101010', 4), '1010101000');
  assert.equal(go('1010101010', 0), '0000000000');
  assert.deepEqual([...g.run(`S.cutLeft={ibu:['1110000000']}; var c={loose:4,picks:['0000000000','1010100000'],pickN:3}; picksOf(drugById.ibu,c)`)], ['0000000000', '1110100000'], '加在正在剪的那一截');
});

test('每一種口服藥都有自己的外形，長條錠、菱形錠與膠囊看得出差別', () => {
  const g = open(); assert.equal(g.run("DRUGS.filter(d=>d.f==='口服' && !(d.id in LOOK && LOOK[d.id][0] in PILL)).map(d=>d.id).join()"), '');
  assert.equal(g.run("[lookOf(drugById.acet)[0],lookOf(drugById.ibu)[0],lookOf(drugById.ceph)[0]].join()"), 'caplet,rhomb,cap');
  assert.equal(g.run("DRUGS.filter(d=>d.f==='口服' && !ART[packOf(d)]).length"), 0, '架上的小圖都畫得出來');
  assert.match(g.run("pillTray(drugById.acet,{total:12})"), /art-p-caplet/);
});

test('處方的主要動作固定在底下，數字鍵 1 仍然是調劑', () => {
  const g = open(); g.run(`S.started=true; S.atBench=true; var a=rx({d:'acet',dose:'500 mg PO q6h ×3 天份'}); a.drug.have=a.drug.book=900; S.sel=a.n; dirty.detail=true; uiClock=-1e9; flushUI()`);
  const h = g.run("$('detail').innerHTML"); assert.ok(h.indexOf('rxbar') > h.indexOf('data-cmd="ret"'), '在最後面才黏得住');
  assert.match(h, /沒問題，去數藥/); assert.match(h, /有疑慮/);
});

test('新手提示：第一次才出現，知道了就不再出現，設定可以關', () => {
  const g = open(), show = () => g.run("dirty.detail=true; uiClock=-1e9; flushUI(); coachNow");
  g.run(`S.started=true; S.atBench=true; coached.clear(); SET.coach='on'; var a=rx({d:'acet',dose:'500 mg PO q6h ×3 天份'}); a.drug.have=a.drug.book=900; S.sel=a.n`);
  assert.equal(show(), 'rx'); g.run('a.counting=true; a.cnt={strips:0,total:0,loose:0}'); assert.equal(show(), 'bottle'); assert.ok(g.run("coached.has('rx')"), '做過去就算學會');
  g.run("coachDone('bottle')"); assert.equal(show(), ''); g.run("coached.clear(); SET.coach='off'"); assert.equal(show(), '');
  assert.equal(g.run("Object.keys(KN).filter(k=>!COACH[k]).join()"), '', '每一種工作都有一句');
});

test('對標籤時發現數量不對，可以回去重數；對錯到真的交付才算', () => {
  const g = open(); g.run(`S.started=true; S.atBench=true; S.fatigue=0; toBench(); S.sup.label=0; var a=rx({d:'ibu',dose:'400 mg PO tid ×5 天份'}); a.dose='400 mg PO tid ×5 天份'; a.flag=null; a.drug.have=a.drug.book=200; S.sel=a.n;
    var bad=()=>S.comp.P2.ev.filter(x=>!x.good&&/數量錯誤/.test(x.txt)).length; a.cnt={strips:1,loose:5,total:0}; a._annotate=false; submitCount(a,15,1,5)`);
  assert.ok(g.run('a.labeling')); assert.equal(g.run('bad()'), 0, '還沒交出去，先不判'); assert.match(g.run('labelPane(a)'), /回去重數/);
  g.run('recount(a)'); assert.ok(g.run('a.counting && !a.labeling && a.cnt.strips===1')); g.run('a.counting=false; submitCount(a,30,3,0); a.label.err=null; labelDecide(a,false)');
  assert.equal(g.run('bad()'), 0); assert.ok(g.run("S.comp.P2.ev.some(x=>x.good&&/數量正確/.test(x.txt))"));
});

test('檢討的「先顧這一項」舉你自己的錯，不舉缺東西', () => {
  const g = open(); g.run("S.started=true; mark('P2',false,'#1 數量錯誤：給了 15'); mark('P2',false,'標籤紙用盡',true)");
  assert.match(g.run("AAR.first([],{all:[],ok:[]})"), /數量錯誤：給了 15/);
});

test('現場、求援、窗口糾紛也不會永遠等你：先催，再由別人接手；做到一半的不會', () => {
  const g = open(); g.run(`S.started=true; S.sel=null; var mk=k=>{ const j=pushJob({kind:k,t:S.t,who:'李護理師',title:'測試',intro:'',ask:'',zone:'pub',steps:[],step:0,res:[],opts:[],pts:[],picked:[]}); S.sel=null; return j; }; var a=mk('emt'), b=mk('emt2'), c=mk('crowd'), d=mk('emt'); d.step=1; S.t+=26; tickWaiting()`);
  assert.ok(g.run('a.nagged && b.nagged && c.nagged && !d.nagged')); assert.equal(g.run('a.status'), 'pending', '催過之後還有時間');
  g.run('S.t+=16; tickWaiting()'); assert.equal(g.run('a.status'), 'gone'); assert.match(g.run('a.gone'), /接手/); assert.equal(g.run('d.status'), 'pending');
  g.run('S.t+=40; tickWaiting()'); assert.equal(g.run('c.status'), 'gone'); assert.ok(g.run("S.comp.P9.ev.some(x=>/由別人接手/.test(x.txt))"));
});

test('整夜自己守著：不必勾叫醒條件，夜裡的事都經過你', () => {
  const g = open(); g.run(`S.started=true; S.handover={pack:false,orders:false,ctrl:false,note:''}; runNight('awake',[],null)`);
  assert.equal(g.run("S.night.ev.filter(e=>/傷患04|傷患12/.test(e.title)&&e.ok!=='ok').length"), 0);
  assert.doesNotMatch(g.run("S.night.ev.map(e=>e.txt).join()"), /你被叫醒|回去睡|回床上|躺回去/);
  g.run("runNight('split',[],null)"); assert.equal(g.run("S.night.ev.filter(e=>/傷患04|傷患12/.test(e.title)&&e.ok==='bad').length"), 2, '去睡又沒交代的，還是會出事');
});

test('冷藏庫怎麼處理：選了可以改、可以寫理由，按確認才算', () => {
  const g = open(); g.run("S.started=true; S.fridge=8.4; S.iceReady=true; openColdChoice()");
  const opt = c => g.run(`[...$('sheet').querySelectorAll('.opt')].find(b=>b.dataset.c==='${c}').onclick()`);
  opt('ins'); assert.ok(!g.run('S.coldSaved'), '點選項還沒有決定'); opt('ice');
  g.run("$('coldwhy').value='先撐住再說'; $('coldgo').onclick()"); assert.ok(!g.run('S.coldSaved')); assert.ok(g.run('S.iceMin>=90'));
  assert.equal(g.run('S.decisions.at(-1).txt'), '先撐住再說');
});

test('搜刮的藥：還差幾項、漏了哪一項，寫在按鈕旁邊；物流一項都沒勾時按鈕說清楚', () => {
  const g = open(); g.run("S.started=true; { const j=pushJob([...JOBS,...RAW_JOBS].find(x=>x.kind==='scav')); S.sel=j?j.n:S.jobs.at(-1).n; dirty.detail=true; uiClock=-1e9; flushUI(); }");
  const foot = () => { g.run('dirty.detail=true; uiClock=-1e9; flushUI()'); const h = g.run("$('detail').innerHTML"); return h.slice(h.lastIndexOf('cntfoot')); };
  assert.match(foot(), /已決定 <b>0<\/b>／\d+ 項/);
  g.run('answerScav(S.jobs.at(-1))'); assert.match(foot(), /第 1 項還沒決定/);
  g.run("{ const j=pushJob([...JOBS,...RAW_JOBS].find(x=>x.kind==='logi'&&x.c&&x.mode!=='give')||[...JOBS,...RAW_JOBS].find(x=>x.kind==='logi')); S.sel=S.jobs.at(-1).n; S.jobs.at(-1).mode='give'; }");
  assert.match(foot(), /這次不請求/); g.run('S.jobs.at(-1).picked=[ASK_ITEMS[0].id]'); assert.match(foot(), /提出請求/);
});

test('走進同一個區域：看見的東西各說一次，不會每次經過都重講', () => {
  const g = open(); g.run("S.started=true; S.running=true; S.lastEnc=1e9");
  g.run("const at={}; for (let x=-13;x<=13;x+=.25) for (let y=-13;y<=13;y+=.25){ const z=ZONES.find(z=>inZone([x,y],z.id)); if (z && !at[z.id]) at[z.id]=[x,y]; } for (let i=0;i<6;i++) for (const z of ['pharm','tx1']){ player.pos=at[z].slice(); stepPlayer(.01); }");
  for (const line of g.run("JSON.stringify([...ZONE_LOOK.pharm,...ZONE_LOOK.tx1])").slice(2, -2).split('","'))
    assert.equal(g.run(`S.log.filter(l=>l.m===${JSON.stringify(line)}).length`), 1, line);
});

test('檢討報告的重點：漏掉的處方超過三張時，寫明還有幾張、在哪裡看', () => {
  const g = open(); const top = n => g.run(`{ const L=[]; for (let i=0;i<${n};i++){ rx({flag:'dose'}); L.push(S.jobs.at(-1)); } AAR.first(L,{ok:[]}); }`);
  assert.match(top(5), /另外 2 張列在下面的明細/); assert.doesNotMatch(top(3), /另外/);
});

test('處方：有疑慮的處理方式按了才展開；固定不變的說明做過兩張就不再重複', () => {
  const g = open(); g.run('S.jobs.length=0'); g.run("var j=pushJob({kind:'rx',pid:1,d:'acet',dose:'1 顆 PO tid ×3 天份',by:'張醫師',flag:null}); S.atBench=true; S.sel=j.n; renderDetail()"); const html = () => g.dom.get('detail').innerHTML;
  assert.match(html(), /class="acts rxdoubt" hidden/); assert.match(html(), /紀錄上只有已知的事/);
  g.dom.get('detail').querySelector('[data-cmd="doubt"]').onclick(); assert.equal(g.run('j.form.doubt'), true); g.run('dirty.detail=true; renderDetail()'); assert.doesNotMatch(html(), /class="acts rxdoubt" hidden/, '重畫之後還是開著的');
  g.run("for (let i=0;i<2;i++){ const k=pushJob({kind:'rx',pid:2,d:'acet',dose:'1 顆 PO tid ×3 天份',by:'張醫師',flag:null}); k.status='done'; } renderDetail()"); assert.doesNotMatch(html(), /紀錄上只有已知的事/); assert.match(html(), /問病人|問家屬/);
});

test('調撥單：偏低的先列，其他收起來；展開之後勾得到，重畫也不會收回去', () => {
  const g = loadGame({ seed: 'LG' }); g.run("DRUGS.forEach(d=>{ d.book=d.have=d.q; }); drugById.ins.book=0; var j=pushJob(JOBS.find(x=>x.kind==='logi'&&x.mode!=='take')||{kind:'logi',mode:'give',c:CONVOYS[0]}); j.mode='give'; j.picked=j.picked||[]; S.sel=j.n; renderDetail()");
  const D = g.dom.get('detail'), shown = () => D.querySelectorAll('[data-lg]').map(e => e.dataset.lg);
  assert.ok(shown().includes('ins')); assert.ok(!shown().includes('acet')); const few = shown().length;
  D.querySelectorAll('[data-og]').forEach(b => b.onclick()); g.run('dirty.detail=true; renderDetail()');
  assert.ok(shown().length > few && shown().includes('acet')); assert.equal(D.querySelectorAll('[data-og]').length, 0);
});

test('調撥單：被徵調時先列的是還多的，不是快沒有的', () => {
  const g = loadGame({ seed: 'LG' }); g.run("DRUGS.forEach(d=>{ d.book=d.have=d.q; }); drugById.acet.book=1; var j=pushJob({kind:'logi',mode:'take',c:CONVOYS[0],picked:[]}); j.mode='take'; j.picked=[]; S.sel=j.n; renderDetail()");
  const L = g.dom.get('detail').querySelectorAll('[data-lg]').map(e => e.dataset.lg); assert.ok(L.includes('ibu') && !L.includes('acet'));
});

test('固定不變的說明做過兩張就收起來，但「至少幾項、選錯會扣分」一直都在', () => {
  const g = loadGame({ seed: 'FR' }); g.run("var j=pushJob(JOBS.find(x=>x.kind==='edu')); S.sel=j.n; renderDetail()");
  const D = g.dom.get('detail'); assert.match(D.innerHTML, /說錯比沒說更糟/);
  g.run("for(let i=0;i<2;i++) S.jobs.push({n:900+i,kind:'edu',status:'done'}); dirty.detail=true; renderDetail()");
  assert.doesNotMatch(D.innerHTML, /說錯比沒說更糟/); assert.match(D.innerHTML, /至少 \d 項，選錯會扣分/);
});

test('臨場調製拉完空針，底下的「已選幾項」不可以把 <b> 標籤原樣印出來', () => {
  const g = open();
  g.run(`var MV; bindGauge=(j,m)=>{ MV=m; }; var j=pushJob({...MIX_JOBS.find(m=>m.unit==='mL'&&!m.line),kind:'mix'}); S.sel=j.n; dirty.detail=true; uiClock=-1e9; flushUI(); j.num='1'; j.picked=[0]; MV()`);
  const n = g.dom.get('detail').querySelector('.cntfoot .ckn');
  assert.ok(!/<b>/.test(n.textContent), n.textContent); assert.match(n.innerHTML, /已選 <b>1<\/b> 項/);
});

test('有人來催的時候，可以先應一聲請他再等一下：每件只能一次，STAT 和現場的事不能叫人等', () => {
  const g = open({ seed: 'WAIT2' }); g.run(`S.started=true; const pass=m=>{ S.t+=m; tickWaiting(); };
    var a=rx({d:'ibu',dose:'400 mg PO tid ×3 天份'}), s=rx({d:'ibu',dose:'400 mg PO tid ×3 天份',stat:true}); a.drug.have=a.drug.book=200; S.sel=null; pass(T.nagStat)`);
  assert.equal(g.run('canWait().length'), 0, '只有 STAT 在催，沒有人可以請他等');
  g.run('pass(T.nagRx-T.nagStat); var left=waitLeft(a); dirty.q=true; uiClock=-1e9; flushUI()');
  assert.equal(g.run('canWait().map(j=>j.n).join()'), String(g.run('a.n'))); assert.match(g.dom.get('joblist').innerHTML, /data-cmd="askwait"/);
  g.run('askWait()'); assert.ok(g.run('!!S.task'), '開口也要花時間'); g.run('var t=S.task; S.task=null; t.then()');
  assert.equal(g.run('waitLeft(a)-left'), g.run('T.moreWait')); assert.equal(g.run('canWait().length'), 0, '同一件不能一直拖');
  g.run('pass(T.goneRx-T.nagRx+T.moreWait+1)'); assert.equal(g.run('a.status'), 'gone', '答應的時間過了還是會走');
});

test('佇列同一級裡，最快就不等的人排前面，不是只看誰先來', () => {
  const g = open(); assert.deepEqual([...g.run(`S.t=100; [{id:'rx',kind:'rx',issued:38,status:'pending',nagged:true},{id:'crowd',kind:'crowd',issued:60,status:'pending',nagged:true},{id:'new',kind:'con',issued:95,status:'pending'}]
    .sort(byUrgency).map(x=>x.id)`)], ['crowd', 'rx', 'new']);
});

test('臨床內容鎖跑得起來：題庫改名時工具要跟著改，不可以當掉還被當成「有待審的題目」', async () => {
  const { spawnSync } = await import('node:child_process'), { fileURLToPath } = await import('node:url');
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../tools/clinical-lock.mjs', import.meta.url))], { encoding: 'utf8' });
  assert.match(r.stdout + r.stderr, /✔ 臨床內容|則變動還沒有經過審閱/, (r.stderr || '').slice(0, 300));
});

test('曝光度在門檻上下小幅擺動時，不會同一分鐘說走了、下一分鐘又說來了', () => {
  const g = open({ seed: 'FLAP' });
  g.run('S.stage=2; S.expo=EXPO_AT[2]+.1; tickThreat(.001); var a=S.stage; S.expo=EXPO_AT[2]-1; tickThreat(.001); var b=S.stage; S.expo=EXPO_AT[2]-6; tickThreat(.001)');
  assert.deepEqual([g.run('a'), g.run('b'), g.run('S.stage')], [3, 3, 2]);
});
test('同一個成分有錠劑也有藥水時，紀錄上分得出是哪一個', () => {
  const g = open(); const names = g.run('JSON.stringify(DRUGS.map(drugShort))'); const L = JSON.parse(names);
  assert.deepEqual(L.filter((n, i) => L.indexOf(n) !== i), []);
});
test('同一個下午送藥的人不會每次都說同一句', () => {
  const g = open(); g.run('S.t=500'); const L = JSON.parse(g.run("JSON.stringify([1,2,3,4,5,6,7,8].map(n=>pickupLine({n,drug:drugById.acet,pat:PATIENTS[5],dose:'500 mg',by:'李護理師'},'李護理師').split('。').slice(1).join('')))"));
  assert.ok(new Set(L).size >= 3, L.join('|'));
});

test('冷藏庫回溫超過溫度計上限時，幫手照實記錄，不可以被判成寫錯', () => {
  const g = open(); g.run("S.fridge=17.9; queueTempRound(); var j=S.jobs.at(-1), b=S.comp.P5.bad; logTemp(j,'王小姐')");
  assert.equal(g.run('S.comp.P5.bad-b'), 0); assert.doesNotMatch(g.run('S.log.map(l=>l.m).join()'), /17\.9℃）對不上/);
});
test('人在車道口的現場狀況，來催的人不會說「窗口那邊」', () => {
  const g = open(); g.run("var said=[]; say=(a,b)=>said.push(b); var j=pushJob({...PHASE_CROWD.find(c=>c.where==='車道口'),kind:'crowd'}); said.length=0; nag(j)");
  assert.match(g.run('said.join()'), /車道口那邊/);
});

test('架上一點都沒有的藥，用「庫存不足」退回是對的；醫師不會又開回同一個沒有的藥', () => {
  const g = loadGame({ seed: 'EMPTY' }); g.run("S.started=true; startWork=(t,m,f)=>f(); JOBS.length=0; S.pending.length=0; drugById.ns.have=0; var j=pushJob({kind:'rx',pid:1,d:'ns',dose:'500 mL IV ×1',by:'張醫師',flag:null})||S.jobs[S.jobs.length-1]");
  const wrong = g.run('S.wrongBlock'); g.run("doReturn(j,'stock','換成別的')"); assert.equal(g.run('S.wrongBlock'), wrong); assert.equal(g.run('S.pickups.some(p=>/沒有問題|沒有錯/.test(JSON.stringify([p.line||"",p.text||""])))'), false);
  const n = g.run('S.jobs.length'); g.run('S.running=true; for(let i=0;i<600;i++) step(.1)');
  assert.equal(g.run(`S.jobs.slice(${n}).some(x=>x.kind==='rx' && x.d==='ns')`), false);
});

test('早上就知道沒有的藥，醫師一天最多照開三張', () => {
  for (const seed of ['MT-1', 'MT-2', 'MT-3']) {
    const g = loadGame({ seed, day: 13 }); g.run("DRUGS.forEach((d,i)=>{ if(i%2) d.have=0; }); setWho({from:'ward',also:'no',place:'town',since:'d4'}); applyWho()");
    const n = g.run("JOBS.filter(j=>j.kind==='rx'&&!j.stat&&!j.flag&&!j.bag&&!j.dep&&drugById[j.d].have<=0).length"); assert.ok(n <= 3, `${seed} ${n}`);
  }
});

test('用藥指導和現場：一句一句決定，每一句都看得到、可以回頭改，看完是一覽；分數跟以前勾選一樣', () => {
  const g = open(); g.run('startWork=(n,m,f)=>f()');
  for (const kind of ['edu', 'crowd']) { g.run(`var a=pushJob({...JOBS.find(x=>x.kind==='${kind}'),t:0}); S.sel=a.n; uiClock=-1e9; dirty.detail=true; flushUI()`); const D = () => g.dom.get('detail'), tap = v => g.dom.click(D().querySelector(`[data-say="${v}"]`), 'detail'), n = g.run('a.pts.length');
    assert.equal(D().querySelector('[data-ck]'), null); const first = g.run('a.pts[0].t'); assert.ok(D().innerHTML.includes(first)); assert.ok(!D().innerHTML.includes(g.run('a.pts[1].t')));
    tap(1); assert.equal(g.run('a.picked.join()'), '0'); tap('back'); assert.equal(g.run('a.picked.length+a.at'), 0);
    for (let i = 0; i < n; i++) tap(g.run(`a.pts[${i}].ok`) ? 1 : 0); assert.equal(D().querySelectorAll('[data-ck]').length, n); assert.equal(g.run('a.picked.every(i=>a.pts[i].ok)&&a.picked.length===a.pts.filter(p=>p.ok).length'), true); }
});

test('語言不通：已經看過幾句才來了會講的人，也要問得到他，而且前面決定過的不能跑到別句上', () => {
  const g = open();
  g.run(`var a=pushJob({...LANG_CASES.find(x=>(x.tr||[]).length),kind:'lang',t:0}); S.sel=a.n; dirty.detail=true; uiClock=-1e9; flushUI(); a.pts.slice(0,2).forEach(()=>tapSay(a,'0')); var seen=a.pts.slice(0,2).map(p=>p.t), next=a.pts[2].t;
    S.helpers.push({active:true,away:false,h:{name:'通譯',ta:'他',lang:a.tr[0]}}); dirty.detail=true; uiClock=-1e9; flushUI()`);
  assert.ok(g.run('!!a.helperTr')); assert.ok(g.run('a.pts[a.at].t').includes('協助通譯'), '下一句就是請他幫忙'); assert.equal(g.run('a.pts.slice(0,2).map(p=>p.t).join()===seen.join()&&a.pts[a.at+1].t===next'), true);
});

test('地面層轉向旁邊的時候，鏡頭不能卡進對面的房子裡', () => {
  const g = open();
  for (const x of [-3.3, 0, 3.3]) for (let a = 0; a < 6.3; a += .2) for (const d of [5.2, 9]) {
    const r = g.run(`upBack(UP.x+${x},Math.sin(${a}),${d})`); assert.ok(Math.abs(x - Math.sin(a) * r) <= 5.21, `站在 ${x}、轉 ${a.toFixed(1)}`); assert.ok(r >= 1.8 && r <= d); }
});

test('手機上自己走到車道口：要自動切到「處置」分頁，不然守門的人在說話，玩家看不到', () => {
  const g = open(); g.run("S.started=true; document.documentElement.classList.add('narrow'); setTab('work'); openGate()");
  assert.equal(g.run('document.body.dataset.tab'), 'act');
});

test('在車道口的時候，不顯示調劑的第一次提示；回來還要在，不能當成已經學會', () => {
  const g = open(); g.run("coached.clear(); var a=pushJob({...RAW_JOBS.find(x=>x.kind==='rx'),t:0}); S.started=true; S.sel=a.n; renderDetail()"); assert.equal(g.run("$('coach').hidden"), false);
  g.run('openGate(); renderDetail()'); assert.equal(g.run("$('coach').hidden"), true); g.run('closeGate(); renderDetail()'); assert.equal(g.run("$('coach').hidden"), false);
});

test('WASD：面向哪裡，D 都是往右手邊、A 往左手邊；W 往前、S 往後', () => {
  const g = open();
  for (const yaw of [0, Math.PI / 2, Math.PI, -1]) for (const [k, turn] of [['w', 0], ['d', -Math.PI / 2], ['s', Math.PI], ['a', Math.PI / 2]]) {
    const [x, z] = JSON.parse(g.run(`JSON.stringify((()=>{ player.pos=[1,0]; player.yaw=${yaw}; for (const q in player.keys) player.keys[q]=false; player.keys.${k}=true; stepPlayer(.05); player.keys.${k}=false; return [player.pos[0]-1,player.pos[1]]; })())`));
    const d = Math.hypot(x, z); assert.ok(d > .1); assert.ok(Math.abs(x / d - Math.sin(yaw + turn)) < .01 && Math.abs(z / d - Math.cos(yaw + turn)) < .01, `${k} 在 ${yaw.toFixed(1)} 走錯方向`); }
});

test('同一個人今天拿過什麼，寫得出用法、幾點、誰開的、給了多少；等著的那幾張也看得到用法', () => {
  const g = open(); g.run(`var a=rx({pid:1,d:'acet',dose:'500 mg PO q6h ×3 天份',by:'張醫師'}); a.status='done'; a.doneAt=S.t; a.counted={total:12,right:true,packRight:true}; a.pat.given.push({d:'acet',t:S.t,n:a.n}); var b=rx({pid:1,d:'acet',dose:'500 mg PO q6h ×3 天份',by:'何醫師'}), c=rx({pid:1,d:'pred',dose:'10 mg PO qd ×2 天份'}); S.sel=b.n; renderDetail();`);
  const h = g.run("$('detail').innerHTML"), box = h.split('今日已給')[1].split('體重')[0];
  for (const w of ['Acetaminophen', '500 mg PO q6h ×3 天份', '張醫師', '12 顆', g.run('clock(S.t)')]) assert.ok(box.includes(w), w); assert.match(h, /10 mg PO qd ×2 天份<\/button>/);
  g.run("a.pat.given=[{d:'acet',t:5}]; dirty.detail=true; renderDetail()"); assert.match(g.run("$('detail').innerHTML").split('今日已給')[1], /Acetaminophen/, '舊存檔沒有記是哪一張，照樣看得到藥名');
  g.run("a.pat.given=[{d:'ibu',t:5,n:a.n}]; renderDetail()"); assert.match(g.run("$('detail').innerHTML").split('今日已給')[1], /代替 Acetaminophen/);
});
test('一起走進來的人不互相讓路：站定以後不會在原地挪來挪去；不同組的人還是會讓', () => {
  const g = loadGame({ seed: 'TEAM' }), moved = team => g.run(`(()=>{ const mk=(x,z,t)=>({position:{x,z},rotation:{y:0},userData:{team:t}}), a=mk(3,3,'dad'), b=mk(3.1,3.3,'${team}'); BODIES.length=0; BODIES.push(a,b); for (let i=0;i<60;i++) giveWay(a,1/60,()=>{}); return Math.hypot(a.position.x-3,a.position.z-3); })()`);
  assert.equal(moved('dad'), 0); assert.ok(moved('other') > .1);
});
test('站著的人不為每個路過的人側移再移回來：走的人自己繞；真的快碰到了才閃', () => {
  const g = loadGame({ seed: 'STAND' }), far = (x, go) => g.run(`(()=>{ const mk=(x,z)=>({position:{x,z},rotation:{y:0},userData:{}}), a=mk(3,3), b=mk(${x},3.1); b.userData.go=${go}; BODIES.length=0; BODIES.push(a,b); for (let i=0;i<60;i++) giveWay(a,1/60,()=>{}); return Math.hypot(a.position.x-3,a.position.z-3); })()`);
  assert.equal(far(3.42, true), 0, '他在走，我站著不動'); assert.ok(far(3.15, true) > .05, '快碰到了要閃'); assert.ok(far(3.42, false) > .02, '兩個都站著：站開一點');
});
test('遇到並排走來的人：選定一邊就讓到底，不會左右反覆；空間不夠也不會走出人行道', () => {
  const g = loadGame({ seed: 'DODGE' }), out = JSON.parse(g.run(`(()=>{ const o={v:1}, run=(ws,open)=>{ let to=0; const L=[]; for (let f=2.4;f>-.3;f-=.05){ SB.length=0; ws.forEach(w=>SB.push({x:-w,z:f,vx:0,vz:-1,o:null})); const t=dodge(o,0,to,0,0,0,1,open); to+=Math.max(-.05,Math.min(.05,t-to)); L.push(to); } return L; };
    return JSON.stringify([run([-.3,.3],()=>true), run([0],v=>Math.abs(v)<.35)]); })()`));
  const turns = L => L.slice(2).filter((v, i) => (v - L[i + 1]) * (L[i + 1] - L[i]) < -1e-9).length;
  assert.ok(Math.abs(out[0][40]) > .7, '兩個人並排：要讓到他們外側'); assert.ok(turns(out[0]) <= 1, '不左右反覆');
  assert.ok(Math.max(...out[1].map(Math.abs)) < .35);
});
test('街上的鏡頭不會退進車道口的棚子裡：從能站的最後面往北看，橫樑不會擋在鏡頭前', () => {
  const g = loadGame({ seed: 'CAMUP' });
  for (const z of [3.2, 2.4, 0, -6]) for (const yaw of [Math.PI, 2.6, -2.6, Math.PI / 2, 0]) {
    const back = g.run(`UP.z+${z}-Math.cos(${yaw})*upBack(UP.x,Math.sin(${yaw}),9,UP.z+${z},Math.cos(${yaw}))-UP.z`);
    assert.ok(back <= 8.6, `站在 ${z}、面向 ${yaw}：鏡頭退到 ${back}`); }
  assert.equal(g.run('upBack(UP.x,0,9,UP.z-6,-1)'), 9);
});
test('車停在你背後等你的時候，鏡頭升到車頂上方，不會被車擋住；車開走就降回來', () => {
  const g = loadGame({ seed: 'CAMCAR' }), d = (z, x = .6) => g.run(`(()=>{ M.passOn=[{car:true,x:UP.x+${x},z:UP.z+${z},ry:-Math.PI/2,hw:1,front:2.3,rear:2.3,gap:0,cars:[0]}]; return upBlocked(UP.x+.6,UP.z-4,0,1,5.2); })()`);
  assert.equal(d(-20), false, '遠的車不影響'); assert.equal(d(-8.3), true); assert.equal(d(-8.3, 4), false, '停在旁邊的不算'); assert.equal(g.run('M.passOn=[]; upBlocked(UP.x,UP.z,0,1,9)'), false);
});
