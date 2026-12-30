/* 外面的世界：戰線、傳聞與結果、要你決定的事、附近的設施、角色頁的加成總覽 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const J = (g, e) => JSON.parse(g.run(`JSON.stringify(${e})`));
const go = (seed, who = '', opt = {}) => { const g = loadGame({ seed, ...opt }); g.run(`setWho({from:'second',also:'no',place:'town'${who}})`); return g; };

test('戰局會來回切換：前期多半是運動戰，後期多半僵持，但線還會再動；每次最多兩天', () => {
  let em = 0, en = 0, hm = 0, hn = 0, lull = 0;
  for (let i = 0; i < 40; i++) { const g = loadGame({ seed: 'STG' + i, until: 'js/game/front.js' }), h = g.run('HOLD_FROM()'), L = J(g, "Array.from({length:28},(_,i)=>stageOn(i+1))");
    assert.ok(h >= 6 && h <= 9); const a = L.slice(0, h - 1), b = L.slice(h - 1), m = x => x.filter(s => s === 'move').length;
    em += m(a); en += a.length; hm += m(b); hn += b.length; lull += m(a) < a.length; assert.deepEqual(a.slice(0, 4), Array(4).fill('move')); assert.equal(b[0], 'hold'); assert.ok(m(b) >= 2, L.join()); assert.doesNotMatch(b.join(), /move,move,move/); }
  assert.ok(em / en > .85, `${em / en}`); assert.ok(hm / hn > .1 && hm / hn < .4, `${hm / hn}`); assert.ok(lull > 3);
});

test('戰線：運動戰的日子會動，僵持的日子幾乎不動，看圖的人看得到昨天的線；不會靠到急救站', () => {
  let moved = 0, days = 0;
  for (let i = 0; i < 12; i++) { const g = go('FRT' + i);
    for (let d = 2; d < 28 && g.run(`warAt(${d}).left`) > 1; d++) { const a = J(g, `frontAt(${d - 1})`), b = J(g, `frontAt(${d})`), df = Math.max(...a.map((x, k) => Math.abs(b[k].r - x.r)));
      if (g.run(`stageOn(${d})`) === 'move') { days++; moved += df > .2; } else assert.ok(df < .5, `第 ${d} 天 ${df}`);
      b.slice(1).forEach(f => assert.ok(Math.hypot(f.x - 36, f.y - 126) > f.r * 1.2 + 4, JSON.stringify(f))); }
    assert.match(g.run('warMap()'), /class="was"/); }
  assert.ok(moved / days > .9, `${moved}/${days}`);
});

test('找藥的地圖：紅線跟著南部登陸場進退，收回了就沒有線；不會蓋到志工去的地方', () => {
  let moved = 0; for (let i = 0; i < 12; i++) { const g = go('LNE' + i, ",place:'front'"); let last = null;
    for (let d = 2; d < 28 && g.run(`warAt(${d}).left`) > 0; d++) { g.run(`DAY_SHIFT=${d}-DAY`); const x = g.run(`frontShift(${d})`), r = Math.max(...J(g, `frontAt(${d})`).slice(1).map(f => f.r)), h = g.run('mapBox("","")');
      assert.equal(x === null, r <= 1); assert.equal(/#c0584a/.test(h), x !== null); assert.equal(/已經收回/.test(h), x === null); assert.doesNotMatch(h, /NaN|undefined/); if (x !== null) { assert.ok(x >= -4 && x <= 8); moved += last !== null && x !== last; } last = x; } }
  assert.ok(moved > 30, String(moved)); assert.match(loadGame({ seed: 'LNE' }).run('mapBox("","")'), /translate\(0\.0 0\)/);
});

test('靠近紅線的地方：線推進來那天更顯眼，退出去就好走；離得遠的不受影響', () => {
  const n = {}; for (let i = 0; i < 24; i++) { const g = go('LNX' + i, ",place:'front',since:'d4'"), dir = ['in', 'out'].find(x => g.run(`frontGo('${x}')`)), want = { in: 2, out: -1 }[dir] || 0; n[dir] = (n[dir] || 0) + 1;
    J(g, 'scoutSpots().map(scoutAt)').forEach(a => assert.equal(a.line, a.x >= g.run('LINE_X') ? want : 0)); if (want) assert.match(g.run("scoutSpots().map(w=>spotLine(w,'')).join()"), want > 0 ? /靠近這裡/ : /比較好走/); }
  assert.ok(n.in && n.out, JSON.stringify(n));
});

test('戰線圖的消息來源：十種以上、北部南部都有人說、連兩天不全是同一批；說的方向對得上，除了常常講錯的那一個', () => {
  const g0 = loadGame({ seed: 'SRC' }), SRC = J(g0, 'FRONT_SRC'), used = new Set(); let right = 0, wrong = 0, same = 0, days = 0; assert.ok(Object.keys(SRC).length >= 12);
  for (const [k, s] of Object.entries(SRC)) { assert.ok(['n', 's'].includes(s.at) && s.n && s.note, k); for (const d of ['in', 'out', 'still']) assert.ok(s[d].length >= 4 && new Set(s[d]).size === s[d].length, k + d); }
  for (let i = 0; i < 10; i++) { const g = go('SRC' + i); let last = [];
    for (let d = 2; d < 20 && g.run(`warAt(${d}).left`) > 1; d++) { const L = J(g, `frontSays(${d})`), m = J(g, `frontMove(${d})`), o = J(g, `frontMove(${d - 1})`), dir = v => v > .7 ? 'in' : v < -.7 ? 'out' : 'still'; days++; if (last.length && L.every(x => last.includes(x.id))) same++; last = L.map(x => x.id);
      assert.equal(new Set(L.map(x => SRC[x.id].at)).size, 2); assert.ok(!SRC[L[0].id].wild);
      for (const x of L) { used.add(x.id); const s = SRC[x.id], ok = s[dir((s.late ? o : m)[s.at])].includes(x.t); assert.ok(d >= (s.from || 1)); if (s.wild) ok ? right++ : wrong++; else assert.ok(ok, x.id + d); } } }
  assert.equal(used.size, Object.keys(SRC).length); assert.ok(right && wrong); assert.ok(same / days < .15, `${same}/${days}`);
});

test('結局：多半收復或只剩一小塊，少數停在原線，沒有失守；停火那天的圖和話對得上', () => {
  const n = {}; for (let i = 0; i < 60; i++) { const g = loadGame({ seed: 'OUT' + i, until: 'js/game/front.js' }), o = g.run('outcome().n'); n[o] = (n[o] || 0) + 1;
    const end = J(g, '(()=>{ let d=1; while(warAt(d).left>0) d++; return frontAt(d).map(f=>f.r); })()'), want = J(g, 'outcome().left'); end.forEach((r, k) => assert.equal(r, want[k ? 1 : 0])); }
  const L = Object.values(n); assert.equal(L.length, 3); assert.ok(n['線停在原來的地方'] < 60 * .35 && n['灘頭全部收回來了'] > 60 * .25, JSON.stringify(n));
});

test('傳聞：同一件不重複、都有結果、說「明天」的隔天就到；影響真的套進那一天', () => {
  for (let i = 0; i < 15; i++) { const g = go('WLD' + i), P = J(g, 'worldPlan().map(x=>[x.e.id,x.said,x.due,x.ok,x.e.lag])');
    assert.ok(P.length >= 20); assert.equal(new Set(P.map(x => x[0])).size, P.length); P.forEach(([id, a, b, , lag]) => assert.ok(b > a && (lag[1] > 1 || b === a + 1), id)); }
  let car = 0, box = 0;
  for (let i = 0; i < 25; i++) for (const since of ['d4', 'd7', 'd12']) { const g = go('ARR' + i, `,since:'${since}'`); g.run('applyWho()'); const fx = J(g, 'todayFx()');
    for (const f of fx) { if (f.box) { box++; assert.ok(g.run(`JOBS.some(j=>j.kind==='scav'&&j.from===WORLD_BOX.${f.box})`), f.box); } if (f.car) { car++; assert.ok(g.run(`JOBS.some(j=>j.kind==='logi'&&j.c.f==='${f.car}'&&j.mode==='give')`), f.car); } if (f.take) assert.ok(g.run(`JOBS.some(j=>j.kind==='logi'&&j.c.f==='${f.take}'&&j.mode==='take')`), f.take); }
    assert.equal(g.run('Object.values(RX_STAT.by).reduce((a,b)=>a+b.ok+b.bad,0)===RX_STAT.total && RX_STAT.total===JOBS.filter(j=>j.kind==="rx").length'), true); assert.equal(g.run("JOBS.filter(j=>j.kind==='wld').length"), 2); assert.ok(g.run('JOBS.every((j,i)=>!i||j.t>=JOBS[i-1].t)')); }
  assert.ok(car > 3 && box > 3, `${car} ${box}`);
});

test('戰線進退影響站裡：寫在早上的那幾項，真的套進今天', () => {
  const n = {}; for (let i = 0; i < 20; i++) for (const since of ['d2', 'd4', 'd7']) { const g = go('FX' + i, `,since:'${since}'`); g.run("Object.values(FACILITY).forEach(f=>{ f.fx={}; }); WORLD_EVENTS.length=0; worldMemo=null; WORLD_ASK.length=0; WORLD_Q.length=0; netFx=()=>({})"); const f = J(g, 'frontFx()'), m = J(g, 'frontMove()');
    if (f.rx) assert.ok(m.s > 2); if (f.heat) assert.ok(m.s < -2); if (f.fuel) assert.ok(m.n > 4); if (f.tired) assert.ok(m.n < -4); for (const k in f) n[k] = (n[k] || 0) + 1;
    g.run('S.a=JOBS.length; S.b=S.fuel; S.c=S.fatigue=20; startWorld()'); assert.equal(g.run('S.fuel-S.b'), f.fuel || 0); assert.equal(g.run('S.fatigue-S.c'), f.tired || 0); assert.equal(g.run('S.worldHeat||1'), f.heat || 1); assert.equal(g.run('JOBS.length-S.a') > 0, !!f.rx);
    if (f.rx || f.fuel) assert.equal(g.run("frontGo('in')"), true); if (f.heat || f.tired) assert.equal(g.run("frontGo('out')"), true); }
  assert.ok(n.rx && n.heat && n.fuel && n.tired, JSON.stringify(n));
});

test('站裡的人先說今天真的發生的事，說過就回到平常；白板寫得下今天的兩件傳聞', () => {
  const g = go('SAYW'); g.run("WORLD_EVENTS.splice(0,99,{id:'dog',b:'搜救犬在附近',d:1,src:'吳志工',say:'x',lag:[1,1],ok:'狗。',fx:{tired:-5}}); worldMemo=null; DAY_SHIFT=2-DAY");
  const a = g.run("greetLine('周護理師',[])"); assert.match(a, /阿福/); assert.doesNotMatch(g.run(`greetLine('周護理師',[${JSON.stringify(a)}])`), /阿福/); assert.doesNotMatch(g.run("greetLine('站長',[])"), /阿福/);
  const h = loadGame({ seed: 'SAYW' }); assert.equal(h.run("WORLD_EVENTS.every(e=>e.b && e.b.length<=8)"), true); assert.deepEqual(J(h, "Object.keys(WORLD_SAY).filter(k=>!WORLD_EVENTS.some(e=>e.id===k)||!(GREETS[WORLD_SAY[k][0]]))"), []);
  assert.deepEqual(J(h, "Object.values(FRONT_SAY).flatMap(o=>Object.keys(o)).filter(n=>!GREETS[n])"), []); const f = {};
  for (let i = 0; i < 14; i++) { const w = go('SAYF' + i, ",since:'d7'"); w.run('WORLD_EVENTS.length=0; worldMemo=null'); const dir = ['in', 'out'].find(x => w.run(`frontGo('${x}')`)), t = w.run("greetLine('吳志工',[])"); f[dir] = (f[dir] || 0) + 1; assert.equal(J(w, "Object.values(FRONT_SAY).flatMap(o=>o['吳志工'])").includes(t), !!dir); assert.ok(!dir || J(w, `FRONT_SAY.${dir}['吳志工']`).includes(t)); }
  assert.ok(f.in && f.out, JSON.stringify(f));
});

test('你的決定留得住：跟著存檔走，畫面看得到，停火那天列在最後一頁', () => {
  const g = go('KEEP'); g.run("S.started=true; applyWho(); startWork=(n,m,f)=>f(); S.t=100; var j=pushJob({...WORLD_ASK.find(x=>x.id==='sandbag'),kind:'wld'}); answerWld(j,j.opts.findIndex(o=>o.t.startsWith('封一半')))");
  assert.equal(g.run("chose('sandbag',0)"), true); assert.equal(g.run("chose('sandbag',1,2)"), false); g.run('goNextDay()');
  const h = loadGame({ seed: 'KEEP', day: 5, storage: Object.fromEntries(g.store) }); assert.equal(h.run("chose('sandbag',0)"), true); assert.match(h.run('peaceHtml()'), /封一半，箱子我們自己搬/);
  h.run("CARRY.wld.did=[['沒有這件',0],['sandbag',9],3]"); assert.equal(h.run('askSum()'), '');
});

test('外面的事只看種子：換身分、換地點，傳聞和停火都一樣；主亂數不動', () => {
  const a = go('SAME'), b = go('SAME', ",place:'front',since:'d12'"); assert.equal(a.run('JSON.stringify(worldPlan().map(x=>[x.e.id,x.due,x.ok]))'), b.run('JSON.stringify(worldPlan().map(x=>[x.e.id,x.due,x.ok]))'));
  const at = b.run('rng.at()'); b.run('openBrief(); applyWho()'); assert.equal(b.run('rng.at()'), at);
});

test('站外的事：選了馬上有當天的影響，幾天後的跟著存檔走，那天早上寫得出來；遇過的不再來', () => {
  const g = go('ASKD'); g.run("S.started=true; applyWho(); startWork=(n,m,f)=>f(); S.t=100; S.at0=S.fuel; var j=pushJob({...WORLD_ASK.find(x=>x.id==='charge'),kind:'wld'}); S.sel=j.n; uiClock=-1e9; dirty.detail=true; flushUI()");
  assert.match(g.run("$('detail').innerHTML"), /沒有標準答案/); const pick = g.run("j.opts.findIndex(o=>o.later)");
  g.run(`answerWld(j,${pick})`); assert.equal(g.run('S.at0-S.fuel'), 15); assert.equal(g.run('S.wldDue.length'), 1); assert.equal(g.run('JSON.stringify(S.comp).includes("充電")'), false);
  g.run('goNextDay()'); const h = loadGame({ seed: 'ASKD', day: 5, storage: Object.fromEntries(g.store) }); h.run('openBrief()'); assert.match(h.run("$('sheet').innerHTML"), /昨天借插座的人/);
  const seen = h.run('CARRY.wld.seen[0]'); h.run('applyWho()'); assert.notEqual(h.run("JOBS.find(j=>j.kind==='wld').id"), seen);
  const old = J(h, 'CARRY'); delete old.wld; assert.equal(h.run(`usableCarry(${JSON.stringify(old)})`), true); h.run('delete CARRY.wld; openBrief()'); h.run('CARRY.wld={due:"x",seen:3}; openBrief()');
  h.run('CARRY.wld={due:[{day:warDay(),txt:"<img src=x>",fx:{}}]}; openBrief()'); assert.doesNotMatch(h.run("$('sheet').innerHTML"), /<img src=x>/);
});

test('站外的事有來由：接著之前的決定、跟著消息和戰線、附近真的有那個地方；條件都對得上存在的東西', () => {
  const g0 = loadGame({ seed: 'ASKN' }), A = J(g0, 'WORLD_ASK'), ids = new Set(J(g0, 'WORLD_EVENTS.map(e=>e.id)')), fac = new Set(J(g0, 'Object.keys(FACILITY)')), sp = s => (s || '').split(' ').filter(Boolean), cars = new Set(J(g0, 'CONVOYS.map(c=>c.f)')), box = new Set(J(g0, 'Object.keys(WORLD_BOX)'));
  assert.equal(new Set(A.map(a => a.id)).size, A.length); assert.ok(A.length >= 55);
  for (const a of A) { if (a.need) { const f = A.find(x => x.id === a.need[0]); assert.ok(f && a.need.slice(1).every(i => f.opts[i]), a.id); } sp(a.ev).forEach(e => assert.ok(ids.has(e), a.id + e)); sp(a.fac).forEach(e => assert.ok(fac.has(e), a.id + e)); assert.ok(!a.dir || ['in', 'out'].includes(a.dir));
    assert.ok(a.opts.length >= 2 && a.opts.every(o => o.t && o.fb), a.id); }
  for (const f of [...J(g0, 'WORLD_EVENTS.map(e=>e.fx)'), ...J(g0, 'Object.values(FACILITY).map(f=>f.fx||{})'), ...A.flatMap(a => a.opts.flatMap(o => [o.now || {}, o.later ? o.later.fx : {}]))]) { assert.ok(!f.car || cars.has(f.car), f.car); assert.ok(!f.take || cars.has(f.take)); assert.ok(!f.box || box.has(f.box)); }
  let why = 0, all = 0, follow = 0;
  for (let i = 0; i < 24; i++) { const g = go('WHY' + i, ",since:'d5'"); g.run("CARRY={wld:{seen:['refugee','charge'],did:[['refugee',0],['charge',0]],due:[],quiz:[]}}; applyWho()"); const a = J(g, "JOBS.filter(j=>j.kind==='wld')[0]"); if (!a) continue; all++; assert.equal(g.run(`askFits(WORLD_ASK.find(x=>x.id==='${a.id}'))`), true); if (a.need) follow++; if (a.need || a.ev || a.dir || a.fac) why++; }
  assert.ok(why / all > .5, `${why}/${all}`); assert.ok(follow > 3, String(follow));
});

test('附近的急救站：只看種子和你做過的決定；幫過的留得住，關的多就有人走過來', () => {
  const H = new Set(); for (let i = 0; i < 24; i++) { const g = go('NET' + i, ",since:'d9'"), shut = J(g, 'netShut()'), at = g.run('rng.at()'); H.add(shut.length); assert.ok(shut.length <= 8 && new Set(shut).size === shut.length); assert.deepEqual(J(go('NET' + i, ",since:'d9',place:'front'"), 'netShut()'), shut); assert.equal(g.run('rng.at()'), at);
    g.run("CARRY={wld:{did:[['silent',0]]}}"); const n = J(g, 'netNow()'); assert.equal(n.kept.length, Math.min(2, Math.ceil(shut.length / 2))); assert.equal(n.open, 10 - shut.length + n.kept.length); assert.doesNotMatch(g.run('netHtml()+netSum()'), /undefined|NaN/); }
  assert.ok(H.size >= 4); const g = go('NETX'); g.run('netShut=()=>NET_ST.slice(0,7)'); assert.equal(g.run('netFx().rx'), 2); g.run('netShut=()=>[]'); assert.ok(g.run('netFx().tired') < 0);
});

test('站外的事沒有人理會：對方自己決定，不記任何一項職能', () => {
  const g = go('GONE'); g.run("S.started=true; S.t=100; var j=pushJob({...WORLD_ASK[1],kind:'wld'}); S.sel=null; S.at0=JSON.stringify(S.comp); S.t+=400; tickWaiting(); S.t+=60; tickWaiting()");
  assert.equal(g.run('j.status'), 'gone'); assert.equal(g.run('JSON.stringify(S.comp)===S.at0'), true);
});

test('附近的設施：每一輪、每一站不同，三個不重複；影響套得進去，也標得到地圖上', () => {
  const all = new Set(); for (let i = 0; i < 12; i++) for (const place of ['rural', 'town', 'city', 'front']) { const g = go('NR' + i, `,place:'${place}'`), L = J(g, 'nearby().map(f=>f.id)'); assert.equal(new Set(L).size, 3); L.forEach(x => all.add(x));
    const P = J(g, 'nearSpots(scoutSpots().map(w=>{ const a=scoutAt(w); return [a.x,a.y]; }))'), S0 = J(g, 'scoutSpots().map(scoutAt)'); P.forEach(p => S0.forEach(a => assert.ok(Math.hypot(a.x - p.x, a.y - p.y) > 4, place + i))); }
  assert.ok(all.size >= 18, String(all.size));
  const fuel = id => { const g = go('GAS'); g.run(`Object.keys(FACILITY).filter(k=>k!=='${id}').forEach(k=>delete FACILITY[k]); WORLD_EVENTS.length=0; applyWho()`); return g.run('S.fuel'); }; assert.equal(fuel('gas') - fuel('river'), 30);
  assert.equal(go('X').run("nearby().every(f=>nearText(f).length>0) && Object.keys(FACILITY).every(id=>nearText({...FACILITY[id]}).length>0)"), true);
});

test('遠的地點每一輪位置不同；找藥的地方超過三十種', () => {
  const at = s => J(loadGame({ seed: s }), 'FAR.map(farAt)'); assert.notDeepEqual(at('P1'), at('P2')); assert.equal(new Set(at('P1').map(String)).size, at('P1').length);
  const g = loadGame({ seed: 'P1' }); assert.ok(g.run('SCAV_FROM.length') >= 30); assert.equal(g.run('FAR.length===FAR_AT.length && FAR.every(w=>SCAV_FROM.some(f=>f.where===w))'), true);
});

test('外面不能走的日子，志工不出去；當天的影響說得出來', () => {
  const g = go('STAY'); g.run("WORLD_EVENTS.splice(0,99,{id:'t',d:1,src:'收音機',say:'x',lag:[1,1],ok:'路不通。',fx:{scout:1,heat:.5}},...Array.from({length:4},(_,i)=>({id:'u'+i,d:3,src:'站長',say:'y',lag:[1,1],ok:'z。',fx:{scout:1,heat:.5}}))); worldMemo=null");
  assert.equal(g.run('worldStay()'), true); g.run('openBrief()'); assert.match(g.run("$('sheet').innerHTML"), /志工都留在站裡/); g.run('applyWho()'); assert.equal(g.run('planned().length'), 0); assert.match(g.run('scoutWhyNot()'), /不能走/); assert.ok(g.run('S.worldHeat') < .6);
});

test('跟外面有關的題目：結構完整，提到的人、藥、事件都存在；接續八天不會遇到同一題', () => {
  const g = loadGame({ seed: 'WQ' }), Q = J(g, 'WORLD_Q'), ids = new Set(J(g, 'WORLD_EVENTS.map(e=>e.id)'));
  assert.equal(new Set(Q.map(q => q.id)).size, Q.length);
  for (const q of Q) { assert.ok(!q.dir || ['in', 'out'].includes(q.dir), q.id); (q.ev || '').split(' ').filter(Boolean).forEach(e => assert.ok(ids.has(e), q.id + e));
    if (q.opts) { assert.deepEqual(q.opts.map(o => o.v).sort().filter(v => v === 'good').length, 1, q.id); assert.ok(q.opts.length === 3 && q.opts.every(o => o.t && o.fb), q.id); }
    if (q.pts) assert.ok(q.pts.filter(p => p.ok).length >= q.need && q.pts.some(p => !p.ok), q.id);
    if (q.pid) assert.ok(g.run(`!!patById[${q.pid}]`), q.id); if (q.kind === 'rx') assert.ok(g.run(`(()=>{ const r=WORLD_Q.find(x=>x.id==='${q.id}'), j={...r,drug:drugById[r.d]}, v=vialOf(j); return (v?v.need:sigOf(j).total)>0 && (!r.flag||(!!r.alt&&r.flag in REASON_N&&r.altD in drugById)); })()`), q.id); }
  const con = Q.filter(q => q.opts), longest = con.filter(q => { const m = Math.max(...q.opts.map(o => o.t.length)); return q.opts.find(o => o.v === 'good').t.length === m; }).length; assert.ok(longest / con.length < .4, `${longest}/${con.length}`);
  for (let s = 0; s < 3; s++) { let store = {}; const all = []; for (let day = 4; day <= 11; day++) { const h = loadGame({ seed: 'WQ' + s, day, storage: store }); if (day === 4) h.run("setWho({from:'second',also:'no',place:'town'})");
    h.run('S.started=true; applyWho()'); const L = J(h, 'JOBS.filter(j=>WORLD_Q.some(q=>q.id===j.id)).map(j=>j.id)'); if (h.run('warNow().left') > 0) assert.ok(L.length >= 1, String(day)); all.push(...L); h.run('goNextDay()'); store = Object.fromEntries(h.store); if (h.run('warNow().left') <= 1) break; }
    assert.equal(new Set(all).size, all.length, all.join()); }
});

test('角色頁最下面的總覽：跟實際套用的時間一樣，寫得出是哪一項加的；換選項會跟著變', () => {
  const g = loadGame({ seed: 'SUM' }); g.run("openOrigin()"); const html = () => g.run("$('o-sum').innerHTML");
  for (let i = 0; i < 25; i++) { g.run(`var w=randomWho(fullWho({from:'er',also:'prep',place:'front',since:['d2','d4','d7','d12'][${i % 4}],skills:['icu','pgy']})), f=totalFx(w), t=timesFor(w)`);
    assert.equal(g.run("Object.keys(T_NAME).every(k=>t[k]===T_BASE[k]?!f.mins.some(m=>m.n===T_NAME[k]):f.mins.some(m=>m.n===T_NAME[k]&&m.now===t[k]&&m.by.length>0))"), true); assert.doesNotMatch(J(g, 'f.other').join(), /NaN|undefined/); assert.ok(J(g, 'f.other').length); }
  const a = html(); assert.match(a, /<b>/); g.dom.click(g.dom.get('sheet').querySelector('[data-who="from"][data-v="er"]')); assert.notEqual(html(), a);
  assert.equal(g.run("$('sheet').innerHTML.indexOf('o-sum')>$('sheet').innerHTML.indexOf('o-story')"), true);
});

test('接續四天、每天都碰到外面的事：跑得完，處理得到，沒有寫壞的字', () => {
  let store = {}; for (let day = 4; day <= 7; day++) { const g = loadGame({ seed: 'WLONG', day, storage: store }), r = playShift(g, { seed: day, skill: .8, who: day === 4 ? { from: 'second', place: 'city' } : undefined });
    assert.ok(!r.stuck, '卡在第 ' + day); assert.ok(r.seen.has('wld') || g.run("S.jobs.some(j=>j.kind==='wld')"), '沒有站外的事 ' + day);
    const bad = g.html.filter(([, h]) => /undefined|NaN|\$\{|\[object/.test(h)); assert.deepEqual(bad.slice(0, 1).map(x => x[1].slice(0, 200)), []); g.run('goNextDay()'); store = Object.fromEntries(g.store); }
});

test('跟外面有關的突發事件：來得有根據、一天最多一件、接續不重複；選下去花的時間跟寫的一樣', () => {
  const g = loadGame({ seed: 'EV' }), E = J(g, 'WORLD_EVT'), ids = new Set(J(g, 'WORLD_EVENTS.map(e=>e.id)')), fac = new Set(J(g, 'Object.keys(FACILITY)')), N = f => (f || '').split(' ').filter(Boolean);
  assert.equal(new Set(E.map(e => e.id)).size, E.length);
  for (const e of E) { assert.ok(N(e.ev).every(x => ids.has(x)) && N(e.fac).every(x => fac.has(x)) && [e.ev, e.dir, e.fac].filter(Boolean).length === 1, e.id); assert.equal(e.opts.map(o => o.v).sort().join(), 'bad,good,mid', e.id);
    e.opts.forEach((o, i) => { assert.ok(o.t && o.fb && (o.v === 'mid' ? !o.m : o.m && g.run(`'${o.k}' in COMP`)), e.id);
      const h = go('EV'); h.run(`var CAP; evtChoice=(t,k,b,L)=>{ CAP=L; }; S.t=100; S.task=null; S.taskStack=[]; S.at0=S.comp${'.' + (o.k || 'P1')}.good; worldEvt('${e.id}'); CAP[${i}].go()`);
      assert.equal(h.run('S.task?S.task.total:0'), o.min || 0); assert.equal(h.run(`CAP[${i}].s`), o.min ? `約 ${o.min} 分鐘。` : '不佔時間。'); if (o.v === 'good') assert.equal(h.run(`S.comp.${o.k}.good-S.at0`), 1); }); }
  assert.ok(E.filter(e => e.opts.find(o => o.v === 'good').t.length === Math.max(...e.opts.map(o => o.t.length))).length / E.length < .45);
  assert.equal(g.run("worldEvt('raid')"), false); let n = 0; const seen = new Set();
  for (let s = 0; s < 5; s++) { let store = {}; const all = []; for (let day = 4; day <= 9; day++) { const h = loadGame({ seed: 'EV' + s, day, storage: store }); if (day === 4) h.run("setWho({from:'second',also:'no',place:'town'})"); if (h.run('warNow().left') <= 1) break;
    h.run('S.started=true; applyWho()'); const L = J(h, "JOBS.filter(j=>j.kind==='evt'&&WORLD_EVT.some(e=>e.id===j.id)).map(j=>j.id)"); assert.ok(L.length <= 1); assert.equal(h.run("JOBS.filter(j=>j.kind==='evt'&&j.id==='mci').length"), 1); all.push(...L); L.forEach(x => seen.add(x)); n++; h.run('goNextDay()'); store = Object.fromEntries(h.store); }
    assert.equal(new Set(all).size, all.length, all.join()); }
  assert.ok(seen.size >= 8, `${seen.size}/${n}`);
});

test('外面怎麼說你們：做過的事隔天傳回來，一天一則、不重複；舊存檔沒有這一欄也開得起來', () => {
  const g = loadGame({ seed: 'ECHO', day: 6 }), ids = J(g, 'ECHO.map(e=>[e.id,e.i])');
  for (const [id, i] of ids) { const o = J(g, `(WORLD_ASK.find(a=>a.id==='${id}')||{opts:[]}).opts.length`); assert.ok(o || ['share', 'roll', 'route'].includes(id), id); if (i) assert.ok(i.every(x => x < o), id); }
  assert.equal(new Set(ids.map(x => x[0])).size, ids.length); assert.equal(g.run('echoNow()'), null);
  g.run("CARRY={wld:{did:[['cook',2],['kids',0],['bell',1]],seen:[],quiz:[],due:[]}}"); assert.equal(g.run('echoNow().id'), 'bell');
  g.run("CARRY.wld.echo=['bell']"); assert.equal(g.run('echoNow().id'), 'kids'); g.run("CARRY.wld.echo=['bell','kids']"); assert.equal(g.run('echoNow()'), null, '選了別的做法就不會有人這樣說');
});
