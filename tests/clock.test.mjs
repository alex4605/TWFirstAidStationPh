/* 「動手才走」的時鐘：看單不花時間，做決定才花掉按鈕上寫的分鐘數 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const open = () => { const g = loadGame({ seed: 'TURN' });
  g.run(`S.started=true; closeModal(false); JOBS.length=0; S.pending.length=0; S.patrolIn=1e9; player.pos=[BENCH[0],BENCH[1]+2.5]; S.atBench=true; setSpeed(1);
    const con=()=>pushJob({...RAW_JOBS.find(x=>x.kind==='con')});`); g.frame(100); return g; };
const go = (g, n, ms = 100) => { for (let i = 0; i < n; i++) g.frame(ms); return g.run('S.t'); };

test('有單子在等：看多久時鐘都不動；沒有人在等：時間自己流', () => {
  const g = open(), t0 = go(g, 10); assert.ok(t0 > 1, '沒有人在等的時候會走');
  g.run('var j=con()'); const t = g.run('S.t'); assert.equal(go(g, 600), t, '看一分鐘也不花時間');
  assert.equal(g.run("$('readtag').hidden"), false); assert.equal(g.run("$('readtag').textContent"), '不計時');
  assert.equal(g.run('S.running'), true, '不是暫停');
});

test('做一件事：花掉的剛好是寫的分鐘數，而且一秒多就演完；做完停下來讓人看結果', () => {
  const g = open(); g.run('var j=con(), hit=0; S.sel=j.n; var t0=S.t; startWork("回覆",7,()=>{ hit++; j.picked=0; j.status="done"; j.doneAt=S.t; },j)');
  go(g, 12); assert.equal(g.run('hit'), 1); assert.ok(Math.abs(g.run('S.t-t0') - 7) < 1e-6, String(g.run('S.t-t0')));
  const t = g.run('S.t'); assert.equal(go(g, 100), t, '結果還攤在面前，時間不走');
  g.run('skipAhead()'); assert.ok(go(g, 5) > t, '自己說要等下一個，才走');
});

test('自己決定先等一下：最多等固定的分鐘數；有人來就停', () => {
  const g = open(); g.run('con(); var t0=S.t; skipAhead()'); go(g, 40);
  assert.ok(Math.abs(g.run('S.t-t0-T.waitUp')) < .3); assert.equal(g.run('S.skip'), null);
  g.run('t0=S.t; skipAhead()'); go(g, 2); g.run('con()'); const t = g.run('S.t'); assert.equal(go(g, 50), t);
});

test('空檔工作：有人來就停著，按「繼續做」才接著做', () => {
  const g = open(); g.run("startBg('tidy')"); go(g, 3); const left = g.run('S.bg.remain'); assert.ok(left < 8 && left > 0);
  g.run('con()'); go(g, 50); assert.equal(g.run('S.bg.remain'), left); g.run('dirty.bg=true; uiClock=-1e9; flushUI()'); assert.match(g.dom.get('bgbar').innerHTML, /繼續做/);
  g.run('S.bg.hold=false'); go(g, 30); assert.equal(g.run('S.tidy'), true);
});

test('幾幀每秒都一樣：做同樣的事，時間與亂數停在同一個地方', () => {
  const at = ms => { const g = open(); g.run('var j=con(); startWork("x",11,()=>{ j.picked=0; j.status="done"; j.doneAt=S.t; S.sel=null; con(); },j)'); go(g, 4000 / ms, ms); return [g.run('S.t.toFixed(6)*1>0'), g.run('rng.at()')]; };
  assert.deepEqual(at(16), at(100));
});

test('量取：量具裝得下答案、刻度停得到對的那一格；要拉到對的範圍才算對', () => {
  const g = loadGame(), bad = JSON.parse(g.run("JSON.stringify(MIX_JOBS.filter(m=>m.unit==='mL').filter(m=>{ const k=gaugeOf(m), v=snapTo(k,m.ans); return k.max<m.hi || v<m.lo || v>m.hi; }).map(m=>m.id))"));
  assert.deepEqual(bad, []); assert.equal(g.run("snapTo(GAUGES[1],8.13)"), 8.2);
});

test('溫度計：讀數寫錯會記成錯的；差半格以內算對', () => {
  const g = open(); g.run("S.fridge=4.3; player.pos=spotOf('fridge').slice(); queueTempRound(); var j=S.jobs.at(-1); S.sel=j.n; renderDetail()");
  assert.match(g.dom.get('detail').innerHTML, /液柱停在哪裡/); assert.match(g.dom.get('detail').innerHTML, /data-cmd="tempgo" disabled/);
  g.run("var b=S.comp.P5.bad, k=S.comp.P5.good; j.wrote=4.5; logTemp(j)"); assert.equal(g.run('S.comp.P5.good-k'), 1);
  g.run("queueTempRound(); j=S.jobs.at(-1); j.wrote=7; logTemp(j); S.sel=j.n; renderDetail()"); assert.equal(g.run('S.comp.P5.bad-b'), 1); assert.match(g.dom.get('detail').innerHTML, /你寫 7.0℃，溫度計上是 4.3℃/);
});

test('床邊核對：不一樣的那一行真的不一樣；看出來、沒看出來、看錯，分得清楚', () => {
  const g = open(); let bad = 0;
  g.run("var s=pushJob({kind:'rx',pid:2,d:'d50',dose:'50 mL IV push',by:'張醫師',flag:null}); s.status='done'; s.doneAt=S.t; const mk=()=>{ queueBedside(s); return S.jobs.at(-1); }");
  for (let i = 0; i < 40; i++) { const c = JSON.parse(g.run('var j=mk(); JSON.stringify(bedCheck(j))')), diff = Object.keys(c.bag).filter(k => c.bag[k] !== c.row[k][1]);
    assert.deepEqual(diff, c.bad ? [c.bad] : []); if (c.bad) bad++; }
  assert.ok(bad > 5 && bad < 25, String(bad));
  g.run("var a=S.comp.P2.good, b=S.comp.P2.bad; j.chk.bad='dose'; j.chk.bag.dose='x'; doBedCheck(j,'dose')"); for (let i = 0; i < 12; i++) g.frame(100); assert.equal(g.run('S.comp.P2.good-a'), 1);
  g.run("j=mk(); j.chk={row:bedCheck(j).row,bag:j.chk.bag,bad:null}; doBedCheck(j,'who')"); for (let i = 0; i < 12; i++) g.frame(100); assert.equal(g.run('S.comp.P2.bad-b'), 1);
});

test('研缽：沒放藥、沒磨細都不能開始；改了顆數要重新磨', () => {
  const g = open(); g.run("var j=pushJob({...MIX_JOBS.find(m=>m.id==='pow'),kind:'mix',t:S.t}); S.sel=j.n; drugById.acet.have=50; j.picked=[0,1,2]; renderDetail()"); const html = () => g.dom.get('detail').innerHTML;
  assert.match(html(), /class="mortar"/); assert.equal(g.run('mixReady(j)+mixTodo(j)'), 'false還沒放藥');
  g.run("j.num='6'"); assert.equal(g.run('mixReady(j)+mixTodo(j)'), 'false還有顆粒，再磨一下'); g.run('j.grind=100'); assert.ok(g.run('mixReady(j)&&mixRight(j)'));
  g.run('dirty.detail=true; renderDetail()'); g.dom.get('detail').querySelector('[data-mt="1"]').onclick(); assert.deepEqual(JSON.parse(g.run('JSON.stringify([j.num,j.grind])')), ['7', 0]);
});

test('餐包：總數對、放錯格也算錯；做完寫得出哪一格', () => {
  const g = open(); g.run("var j=pushJob({...MIX_JOBS.find(m=>m.id==='pack'),kind:'mix',t:S.t}); S.sel=j.n; j.picked=[0,1,2]; renderDetail()");
  assert.equal(g.run('j.bags.items.flatMap(x=>x.at).reduce((a,x)=>a+x,0)*j.bags.days'), g.run('j.ans'), '每一格加起來要等於答案');
  g.run("j.fill=[[1,1],[1,0],[1,1]]; j.num='15'"); assert.equal(g.run('mixRight(j)'), false); assert.ok(g.run('mixReady(j)'));
  g.run("j.status='done'; j.score=[3,0]; renderDetail()"); assert.match(g.dom.get('detail').innerHTML, /分錯了：你放的是 早上 Losartan 25 mg 1 顆.*應該是 早上 Losartan 25 mg 2 顆/);
  g.run('j.fill=[[2,0],[1,0],[1,1]]'); assert.ok(g.run('mixRight(j)'));
  assert.ok(g.run("(k=>{ delete k.bags; delete k.tool; k.num='15'; return mixRight(k)&&/id=\"mix-n\"/.test((S.sel=k.n,k.status='pending',renderDetail(),$('detail').innerHTML)); })(j)"), '上一版存檔裡的這張單還是用填的');
});

test('罐裝的在裝袋時畫的是藥片，不是一堆罐子', () => {
  const g = open(); assert.ok(g.run("['acet','pred','metf'].every(k=>{ const j=pushJob({kind:'rx',pid:1,d:k,dose:'1 顆 PO tid ×3 天份',by:'張醫師',flag:null}); j.counted={total:9}; return (packing(j,50).match(/class=\"pill/g)||[]).length===9; })"));
});

test('泡乾粉懸液：沒泡好不能開始；一次加到線，搖完會退，要再補；加過頭就是太淡', () => {
  const open1 = () => { const g = open(); g.run("var j=pushJob({...MIX_JOBS.find(m=>m.id==='amox'),kind:'mix',t:S.t}); S.sel=j.n; drugById.amoxp.have=5; j.num='8'; j.picked=[0,1,2]; renderDetail()"); return g; };
  const press = (g, L) => L.forEach(k => { g.run('dirty.detail=true; renderDetail()'); g.dom.get('detail').querySelector(`[data-sp="${k}"]`).onclick(); });
  let g = open1(); assert.equal(g.run('mixReady(j)+mixTodo(j)'), 'false藥水還沒泡好');
  press(g, ['tap', '50', 'shake']); assert.deepEqual(JSON.parse(g.run('JSON.stringify([j.bot.w,j.bot.clump])')), [40, 0], '敲鬆、半瓶水，搖一次就開');
  press(g, ['50', '10', 'shake']); assert.ok(g.run('mixReady(j)&&mixRight(j)'));
  g = open1(); press(g, ['50', '50', 'shake', 'shake', 'shake', 'shake']); assert.equal(g.run('suspSays(j)'), '搖勻了。泡泡退掉，水位還沒到線。'); assert.equal(g.run('mixRight(j)'), false);
  press(g, ['10', '10', 'shake']); assert.equal(g.run('j.bot.w'), 110); assert.equal(g.run('mixReady(j)+","+mixRight(j)'), 'true,false');
  g.run("j.status='done'; j.score=[3,0]; renderDetail()"); assert.match(g.dom.get('detail').innerHTML, /水加太多，藥太淡了：你量了 8 mL，量是對的，但瓶子裡的濃度不對/);
  assert.ok(g.run("(k=>{ delete k.line; delete k.bot; return mixRight(k); })(j)"), '上一版存檔裡的這張單不用泡');
});

test('調滴速：滾輪沒轉不能開始；每一張都調得到；算對但調不準也不算過，會說是滴速', () => {
  const g = open(); assert.deepEqual(JSON.parse(g.run(`JSON.stringify(MIX_JOBS.filter(m=>m.roll).filter(m=>{ for (let n=1;n<40;n++){ let ok=0; for (let r=1;r<=DRIP.max;r++) if (dripRight({...m,n,roller:r})) ok++; if (!ok) return true; } return false; }).map(m=>m.id))`)), []);
  g.run("var j=pushJob({...MIX_JOBS.find(m=>m.id==='lrrun'),kind:'mix',t:S.t}); S.sel=j.n; j.num='83'; j.picked=[0,1,2]; renderDetail()");
  assert.match(g.dom.get('detail').innerHTML, /dripbox/); assert.equal(g.run('mixReady(j)+mixTodo(j)'), 'false滴速還沒調');
  g.run('j.roller=5'); assert.ok(g.run('mixReady(j)&&!mixRight(j)&&dripOff(j)')); g.run("j.status='done'; j.score=[3,0]; renderDetail()"); assert.match(g.dom.get('detail').innerHTML, /算對了，滴速沒調準/);
  g.run('while(!dripRight(j)) j.roller++'); assert.ok(g.run('mixRight(j)'));
  assert.equal(g.run('var k={}; [0,750,1500,2250,3000].forEach(t=>dripTap(k,t)); tapRate(tapsOf.get(k))'), 80); assert.equal(g.run('dripTap(k,9000); tapsOf.get(k).length'), 1, '停太久就重新數');
  assert.ok(g.run("(()=>{ const o={...MIX_JOBS.find(m=>m.id==='drip'),num:'67',picked:[]}; delete o.roll; return mixRight(o); })()"), '上一版存檔裡的這張單不用轉滾輪');
});

test('敲氣泡：抽上來會有氣泡，沒敲掉就少了一點；敲完推掉，再拉回刻度才算對', () => {
  const g = open(), html = () => g.dom.get('detail').innerHTML;
  assert.ok(g.run("MIX_JOBS.filter(m=>m.air).length>=3 && MIX_JOBS.filter(m=>m.air).every(m=>m.unit==='mL'&&gaugeOf(m).k==='syr')"));
  g.run("var j=pushJob({...MIX_JOBS.find(m=>m.id==='d10'),kind:'mix',t:S.t}); S.sel=j.n; renderDetail()"); assert.doesNotMatch(html(), /class="bub/, '還沒抽，沒有氣泡');
  g.run("j.num='20'; j.picked=[0,1,2]; renderDetail()"); assert.match(html(), /class="bub/); assert.ok(g.run('mixReady(j)&&!mixRight(j)&&airOff(j)'), '看得到氣泡，但不會幫你擋下來');
  g.run('airPush(j)'); assert.ok(g.run('airLeft(j)'), '氣泡還沒浮上去，推了也沒用');
  g.run('while(airTap(j));airPush(j)'); assert.equal(g.run('airLeft(j)'), false); assert.ok(g.run('mixNum(j)<20'), '空氣推掉，刻度也跟著少了');
  g.run("j.num='20'"); assert.ok(g.run('mixRight(j)')); g.run('renderDetail()'); assert.doesNotMatch(html(), /class="bub/);
  g.run("j.gone=0; delete j.air; delete j.purged"); assert.ok(g.run('mixRight(j)'), '上一版存檔裡的這張單不用敲');
});

test('問每小時幾毫升的，是填數字，不是拉空針', () => {
  assert.deepEqual([...open().run("MIX_JOBS.filter(m=>/每小時幾毫升|每分鐘幾滴/.test(m.calc)&&m.unit==='mL').map(m=>m.id)")], []);
});

test('電子秤：先放空盒再歸零，挖到目標重量；忘了歸零會少給，會說是忘了歸零', () => {
  const g = open(), html = () => g.dom.get('detail').innerHTML, ids = [...g.run("MIX_JOBS.filter(m=>m.tool==='scale').map(m=>m.id)")];
  assert.ok(ids.length >= 2);
  for (const id of ids) {
    g.run(`var j=pushJob({...MIX_JOBS.find(m=>m.id==='${id}'),kind:'mix',t:S.t}); S.sel=j.n; j.picked=[0,1,2]; renderDetail()`);
    assert.match(html(), /scalebox/); assert.equal(g.run('mixReady(j)+mixTodo(j)'), 'false還沒放空盒');
    g.run("scaleDo(j,'jar'); scaleDo(j,'tare')"); assert.equal(g.run('scaleShows(j)'), 0); assert.equal(g.run('mixReady(j)+mixTodo(j)'), 'false盒子還是空的');
    const fill = `for (let i=0;i<200 && Math.abs(scaleShows(j)-j.ans)>(j.hi-j.lo)/2;i++){ const d=j.ans-scaleShows(j), s=SCOOP(j); scaleDo(j,(d>0?'+':'-')+(Math.abs(d)>s[0]?0:Math.abs(d)>s[1]?1:2)); }`;
    g.run(fill); assert.ok(g.run('mixReady(j)&&mixRight(j)'), id+' 挖得到目標重量');
    g.run(`j.scale=null; j.num=''; scaleDo(j,'jar'); ${fill}`); assert.ok(g.run('!mixRight(j)&&tareOff(j)'), id+' 沒歸零，看起來到了，其實少一個盒子的重量');
    g.run("j.status='done'; j.score=[3,0]; renderDetail()"); assert.match(html(), /忘了歸零/);
  }
});
