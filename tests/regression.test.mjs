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

/* ---------- 復原（Ctrl+Z）與重畫 ---------- */
const CTRL = { ctrlKey: true };
/** 開一張工作、選起來、畫出來 */
const sel = (g, code) => g.run(`{ const j=${code}; S.sel=j.n; renderDetail(); }`);
const cur = (g, expr) => g.run(`(j=>${expr})(S.jobs.find(x=>x.n===S.sel))`);
const inDetail = (g, s) => g.dom.get('detail').querySelector(s);
const redraw = g => g.run('S.t+=5; delete cache.detail; renderDetail()');

test('Ctrl+Z：退回理由打錯了，面板重畫過也能復原與重做', () => {
  const g = open(), D = g.dom; sel(g, 'rx({})');
  D.click(inDetail(g, '[data-cmd="ret"]'), 'detail');
  D.input(D.get('rettxt'), 'detail', '建議改用');
  redraw(g); g.frame(2000);
  D.input(D.get('rettxt'), 'detail', '建議改用錯的');
  redraw(g);
  assert.equal(g.key('z', CTRL).defaultPrevented, true);
  assert.equal(cur(g, 'j.form.retTxt'), '建議改用');
  assert.match(D.get('detail').innerHTML, />建議改用<\/textarea>/);
  assert.equal(D.get('retbox').hidden, false, '復原之後，那一格還要看得到');
  g.key('z', CTRL); assert.equal(cur(g, 'j.form.retTxt'), '');
  g.key('y', CTRL); g.key('Z', { ...CTRL, shiftKey: true });
  assert.equal(cur(g, 'j.form.retTxt'), '建議改用錯的');
});

test('Ctrl+Z：連續打的字算一步；中間停過、或改成刪字，就分開算', () => {
  const g = open(), D = g.dom; sel(g, 'rx({})');
  const type = (v, t) => { g.frame(100); D.input(D.get('rettxt'), 'detail', v, t); };
  type('甲'); type('甲乙'); type('甲乙丙'); type('甲乙', 'deleteContentBackward');
  g.key('z', CTRL); assert.equal(cur(g, 'j.form.retTxt'), '甲乙丙');
  g.key('z', CTRL); assert.equal(cur(g, 'j.form.retTxt'), '');
});

test('Ctrl+Z：數藥台按錯 ± 可以一下一下退回來', () => {
  const g = open(), D = g.dom; sel(g, "rx({d:'acet',dose:'500 mg PO q6h ×2 天份'})");
  D.click(inDetail(g, '[data-cmd="disp"]'), 'detail'); g.run('renderDetail()');
  const plus = v => { D.click(inDetail(g, `[data-v="${v}"]`), 'detail'); g.frame(300); };
  plus(10); plus(1); assert.equal(cur(g, 'j.cnt.total'), 11);
  g.key('z', CTRL); assert.equal(cur(g, 'j.cnt.total'), 10);
  assert.equal(inDetail(g, '[data-set="total"]').value, '10');
  g.key('z', CTRL); g.key('z', CTRL); assert.equal(cur(g, 'j.cnt.total'), 0);
});

test('Ctrl+Z：每一種可以勾的面板都復原得了', () => {
  const g = open(), D = g.dom;
  for (const [code, box, val, before] of [
    ["pushJob({...JOBS.find(j=>j.kind==='edu')})", '[data-ck="0"]', 'j.picked.length', 0],
    ["pushJob({...JOBS.find(j=>j.kind==='logi')})", '[data-lg="ins"]', 'j.picked.length', 0],
    ["pushJob({kind:'help',h:HELPERS[0]}); j.stage='scope'", '[data-sc="count"]', 'j.scope.length', 0],
    ["rx({d:'mor',dose:'5 mg IV stat'})", '#cl-led', 'j.ledger', false]]) {
    sel(g, code); const c = inDetail(g, box);
    c.checked = true; D.change(c, 'detail'); assert.notEqual(cur(g, val), before, box);
    g.key('z', CTRL); assert.equal(cur(g, val), before, box);
    assert.equal(inDetail(g, box).checked, false, box);
    g.key('y', CTRL); assert.notEqual(cur(g, val), before, box);
  }
});

test('Ctrl+Z：送出去的決定、作業中、別的步驟，都退不回去', () => {
  const g = open(), D = g.dom; sel(g, "rx({d:'acet',dose:'500 mg PO q6h ×2 天份'})");
  const c = () => g.run('JSON.stringify([S.jobs.at(-1).cnt,S.jobs.at(-1).status,S.jobs.at(-1).counted])');
  D.click(inDetail(g, '[data-cmd="disp"]'), 'detail'); g.run('renderDetail()');
  D.click(inDetail(g, '[data-v="10"]'), 'detail'); g.run('renderDetail()');
  g.run('labelApplies=()=>true'); D.click(inDetail(g, '[data-cmd="cntgo"]'), 'detail'); g.run('renderDetail()');
  let was = c(); g.key('z', CTRL); assert.equal(c(), was, '標籤核對時，數好的數量不能被改掉');
  g.run('S.task={n:"x",remain:5,total:5}'); g.key('z', CTRL); assert.equal(c(), was);
  g.run('S.task=null; S.jobs.at(-1).status="done"; renderDetail()'); was = c(); g.key('z', CTRL); assert.equal(c(), was);
});

test('Ctrl+Z：打字組字中、對話框開著、游標在搜尋框時，交還給瀏覽器', () => {
  const g = open(), D = g.dom; sel(g, 'rx({})');
  D.input(D.get('rettxt'), 'detail', '甲');
  assert.equal(g.key('z', { ...CTRL, isComposing: true }).defaultPrevented, false);
  assert.equal(g.key('z', { ...CTRL, target: D.get('stock-find') }).defaultPrevented, false);
  g.run(`$('modal').hidden=false`); assert.equal(g.key('z', CTRL).defaultPrevented, false);
  assert.equal(cur(g, 'j.form.retTxt'), '甲');
});

test('Ctrl+Z：會講那種語言的幫手中途出現、題目多一項之後，舊的勾選紀錄不能套用到別項', () => {
  const g = open(), D = g.dom;
  sel(g, "pushJob({kind:'lang',nm:'甲',who:'乙',flagTxt:'日語',tr:['日語'],age:30,sex:'男',wt:60,dx:'',intro:'',need:1,pts:[{t:'一',ok:true},{t:'二'}]})");
  const c = inDetail(g, '[data-ck="0"]'); c.checked = true; D.change(c, 'detail'); g.key('z', CTRL);
  g.run("S.helpers.push({h:{...HELPERS[0],lang:'日語'},scope:[],active:true,away:0}); renderDetail()");
  assert.equal(cur(g, 'j.pts.length'), 3);
  g.key('y', CTRL); assert.equal(cur(g, 'j.picked.length'), 0);
});

test('物流的理由寫到一半，勾選品項不會讓它不見', () => {
  const g = open(), D = g.dom; sel(g, "pushJob({...JOBS.find(j=>j.kind==='logi')})");
  D.input(D.get('lg-why'), 'detail', '只剩 <2 支');
  const c = inDetail(g, '[data-lg="ins"]'); c.checked = true; D.change(c, 'detail'); g.run('renderDetail()');
  assert.match(D.get('detail').innerHTML, />只剩 &lt;2 支<\/textarea>/);
  D.click(inDetail(g, '[data-cmd="lggo"]'), 'detail'); assert.equal(cur(g, 'j.whyAt'), '只剩 &lt;2 支');
});

test('數藥台：框裡打了 1 再按 −，畫面上的數字要跟實際記錄一樣', () => {
  const g = open(), D = g.dom; sel(g, "rx({d:'acet',dose:'500 mg PO q6h ×2 天份'})");
  D.click(inDetail(g, '[data-cmd="disp"]'), 'detail'); g.run('renderDetail()');
  D.input(inDetail(g, '[data-set="total"]'), 'detail', '1');
  D.click(inDetail(g, '[data-v="-1"]'), 'detail'); g.run('dirty.detail=true; uiClock=-1e9; flushUI()');
  assert.equal(cur(g, 'j.cnt.total'), 0);
  assert.equal(inDetail(g, '[data-set="total"]').value, '0');
});

test('等待時間跳一分鐘，不會把整個佇列砍掉重建（點下去會沒反應）', () => {
  const g = open(); g.run('rx({}); renderQueue()'); g.html.length = 0;
  g.run('S.t+=30; renderQueue()');
  assert.equal(g.html.filter(([id]) => id === 'joblist').length, 0);
  const age = g.dom.get('joblist').querySelector('.age');
  assert.equal(age.textContent, '等待 30 分'); assert.ok(age.classList.contains('late'));
});

test('手指還按著的時候，佇列與空檔工作列都先不重畫', () => {
  const g = open(); g.frame(300); g.html.length = 0;
  g.fire('pointerdown'); g.run(`rx({}); startBg('count')`); g.frame(250);
  assert.deepEqual(g.html.filter(([id]) => id === 'joblist' || id === 'bgbar').map(([id]) => id), []);
  g.fire('pointerup'); g.frame(250);
  assert.ok(g.html.some(([id]) => id === 'joblist') && g.html.some(([id]) => id === 'bgbar'));
});
