/* 出入庫（點收、備出庫、排效期、找批號）與搜刮地點 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const J = (g, code) => JSON.parse(g.run(`JSON.stringify(${code})`));
const open = (g, mode, k) => g.run(`S.jobs.length=0; S.task=null; var j=pushJob({kind:'flow',mode:'${mode}',k:${k}}); S.sel=j.n; j.mode`);
const finish = g => g.run('answerFlow(j); { const t=S.task; S.task=null; t.then(); }');
const RIGHT = `({bags:()=>{j.ans=j.rows.map(r=>r.err)}, recv:()=>{j.ans=j.rows.map(r=>r.err)}, pack:()=>{j.ans=j.rows.map(r=>r.ans)}, fefo:()=>{j.seq=fefoWant(j);j.out=j.rows.map((r,i)=>i).filter(i=>expired(j.rows[i].e))}, recall:()=>{j.out=j.rows.map((r,i)=>i).filter(i=>j.rows[i].hit)}, write:()=>{j.ans=j.rows.map(r=>({w:r.when,q:r.q}))}, match:()=>{j.rows.forEach(r=>flowTap(j,'give',r.bag))}, put:()=>{j.rows.forEach(r=>flowTap(j,'bin',0,r.to))}, tally:()=>{j.ans=j.rows.map(r=>{ const f=Math.floor(r.q/r.per); return [Math.floor(f/10),f%10,r.q%r.per]; })}, par:()=>{j.ans=j.rows.map(r=>r.ans)}, route:()=>{j.best.forEach(i=>flowTap(j,'go',i))}, roll:()=>{j.rows.forEach(r=>flowTap(j,'give',r.from))}, share:()=>{j.ans=j.rows.map(r=>r.ans)}, evac:()=>{j.ans=j.rows.map(r=>r.best?1:0)}})[j.mode]()`;

test('每一種檯面工作都有解：照對的做，每一列都是對的', () => {
  const g = loadGame({ seed: 'FLOW1' });
  for (const mode of ['recv', 'pack', 'bags', 'fefo', 'recall', 'write', 'match', 'put', 'tally', 'par', 'share', 'evac', 'roll', 'route']) for (let k = 0; k < 30; k++) {
    open(g, mode, k); g.run(RIGHT);
    assert.ok(g.run('j.rows.length>=2 && flowReady(j) && j.rows.every((r,i)=>flowMark(j,i)==="good")'), `${mode} ${k}`);
  }
});
test('點收：每一列標的錯，跟單子和箱子的差別是同一件事', () => {
  const g = loadGame({ seed: 'FLOW2' }), n = {};
  for (let k = 0; k < 80; k++) { open(g, 'recv', k);
    for (const r of J(g, 'j.rows')) { n[r.err] = (n[r.err] || 0) + 1;
      const now = g.run(`expired({y:${+r.got.exp.slice(0, 4)},m:${+r.got.exp.slice(5)}})`);
      const seen = r.got.n !== r.n ? 'item' : r.got.q !== r.q ? 'qty' : now ? 'exp' : r.got.warm ? 'cold' : 'ok';
      assert.equal(seen, r.err, JSON.stringify(r)); assert.ok(r.got.q > 0); } }
  assert.ok(['ok', 'item', 'qty', 'exp', 'cold'].every(x => n[x] > 3), JSON.stringify(n)); assert.ok(n.ok > n.item + n.qty + n.exp + n.cold, '大部分是對的');
});
test('覆核藥袋：標的錯跟看得到的差別一致；代號都是架上真的有的', () => {
  const g = loadGame({ seed: 'FLOW7' }), n = {};
  assert.deepEqual(J(g, 'FLOW_BAGS.filter(b=>!OFFLIST[b[0]]).map(b=>b[0])'), []); assert.ok(g.run('FLOW_NAMES.length===16'));
  for (let k = 0; k < 80; k++) { open(g, 'bags', k);
    for (const r of J(g, 'j.rows')) { n[r.err] = (n[r.err] || 0) + 1; assert.equal(r.q, r.per * r.day * r.days);
      const d = [r.got.n !== r.n && 'item', r.got.q !== r.q && 'qty', r.got.nm !== r.nm && 'who', r.got.day !== r.day && 'use'].filter(Boolean);
      assert.deepEqual(d, r.err === 'ok' ? [] : [r.err], JSON.stringify(r)); } }
  assert.ok(['ok', 'item', 'qty', 'who', 'use'].every(x => n[x] > 3), JSON.stringify(n));
});
test('效期與批號：不會有兩盒同一個月，也不會有「不是那一批」卻長得一模一樣的', () => {
  const g = loadGame({ seed: 'FLOW3' });
  for (let k = 0; k < 80; k++) {
    open(g, 'fefo', k); const e = J(g, 'j.rows.map(r=>ymN(r.e))'); assert.equal(new Set(e).size, e.length);
    assert.ok(J(g, 'j.rows').every(r => !/undefined|NaN/.test(r.lab)));
    open(g, 'recall', k); const R = J(g, 'j.rows'), h = R.find(r => r.hit); assert.ok(R.every(r => !!r.hit === (r.id === h.id && r.batch === h.batch)));
  }
});
test('點收進來的東西真的上架，而且有人會來問；退回去的不會', () => {
  const g = loadGame({ seed: 'FLOW4' }); let kept = 0, sent = 0;
  for (let k = 0; k < 20; k++) { g.run('S.odd=[]; S.pending=[]; S.oddSeen=[]'); open(g, 'recv', k); const R = J(g, 'j.rows'), have = J(g, 'j.rows.map(r=>r.own?drugById[r.id].have:0)'); g.run(RIGHT); finish(g);
    R.forEach((r, i) => { const on = r.own ? g.run(`drugById['${r.id}'].have`) - have[i] : g.run(`(oddOf('${r.id}')||{q:0}).q`);
      const want = r.err === 'ok' || r.err === 'qty' ? r.got.q : 0; assert.equal(on, want, `${r.n} ${r.err}`); if (!r.own) want ? kept++ : sent++; });
    assert.ok(J(g, 'S.pending.filter(c=>c.odd).length') >= R.filter(r => !r.own && (r.err === 'ok' || r.err === 'qty')).length); }
  assert.ok(kept && sent);
});
test('備出庫：帶走多少，架上就少多少', () => {
  const g = loadGame({ seed: 'FLOW5' }); open(g, 'pack', 1);
  const was = J(g, 'j.rows.map(r=>drugById[r.id].have)'); g.run(RIGHT); finish(g);
  J(g, 'j.rows').forEach((r, i) => assert.equal(was[i] - g.run(`drugById['${r.id}'].have`), r.ans * r.per));
});
test('動手的五種：題目看得出答案，做錯的判得出來，做完真的有影響', () => {
  const g = loadGame({ seed: 'HAND1' }), n = {}, hit = k => { n[k] = (n[k] || 0) + 1; };
  for (let k = 0; k < 40; k++) {
    open(g, 'write', k); for (const r of J(g, 'j.rows')) { assert.equal(r.q, r.per * r.day * r.days); assert.ok(g.run(`SIG_WORD['${r.when}']`) && r.sig.includes(g.run(`SIG_WORD['${r.when}']`)) && r.q <= 99); } assert.equal(new Set(J(g, 'j.rows.map(r=>r.nm)')).size, 3);
    open(g, 'match', k); const B = J(g, 'j.bagsOn'), P = J(g, 'j.rows'); assert.equal(B.length, 5); assert.equal(P.filter(p => p.bag < 0).length, 1);
    P.forEach(p => { const same = B.filter(b => b.nm === p.nm && b.born === p.born); assert.equal(same.length, p.bag < 0 ? 0 : 1); if (p.bag >= 0) assert.equal(B[p.bag].nm + B[p.bag].born, p.nm + p.born); });
    open(g, 'put', k); for (const r of J(g, 'j.rows')) { hit('to-' + r.to); assert.equal(r.to === 'no', !!r.why); if (!r.why) assert.equal(r.to, g.run(`binOf(drugById['${r.id}'])`)); if (/窗台/.test(r.why)) assert.equal(g.run(`drugById['${r.id}'].st`), 'cold'); }
    open(g, 'par', k); for (const r of J(g, 'j.rows')) { assert.equal(r.ans, r.par - r.has + r.bad); assert.ok(r.ans >= 0 && r.ans <= 9); hit(r.bad ? 'bad' : 'fine'); }
    open(g, 'tally', k); assert.ok(J(g, 'j.rows').every(r => r.q / r.per < 40)); }
  assert.ok(['to-oral', 'to-inj', 'to-cold', 'to-ctrl', 'to-no', 'bad'].every(x => n[x] > 5), JSON.stringify(n));
  open(g, 'tally', 1); const id = J(g, 'j.rows[0].id'); g.run(`drugById['${id}'].counted=false; drugById['${id}'].book+=30`); g.run(RIGHT); finish(g); assert.equal(g.run(`drugById['${id}'].counted && drugById['${id}'].book===drugById['${id}'].have`), true);
  open(g, 'par', 2); const was = J(g, 'j.rows.map(r=>drugById[r.id].have)'); g.run(RIGHT); finish(g); J(g, 'j.rows').forEach((r, i) => assert.equal(was[i] - g.run(`drugById['${r.id}'].have`), r.ans));
  open(g, 'put', 3); g.run("S.pending=[]; j.rows.forEach(()=>flowTap(j,'bin',0,'oral')); flowTap(j,'undo',0); flowTap(j,'bin',0,'oral')"); assert.equal(g.run("j.rows.every((r,i)=>flowMark(j,i)===(r.to==='oral'?'good':['ctrl','cold','no'].includes(r.to)?'bad':'mid'))"), true); finish(g); assert.equal(g.run('S.pending.filter(p=>p.note).length'), 1);
});
test('每一天都有檯面工作，同一個種子排出來一樣', () => {
  const run = () => { const g = loadGame({ seed: 'FLOW6' }); g.run('startFlow()'); return J(g, "JOBS.filter(j=>j.kind==='flow').map(j=>[j.mode,j.t])"); };
  const a = run(); assert.ok(a.length >= 5); assert.ok(a.filter(x => x[0] === 'recv').length >= 2); assert.deepEqual(a, run());
});
test('搜刮的地點：代號都對得上，箱子裡真的多是那個地方會有的東西', () => {
  const g = loadGame({ seed: 'SCAV1' });
  assert.deepEqual(J(g, "SCAV_FROM.flatMap(f=>(f.has||'').split(' ').filter(k=>k&&!SCAV_CHRONIC.some(x=>x.k===k)))"), []);
  assert.deepEqual(J(g, "SCAV_FROM.flatMap(f=>(f.gets||'').split(' ').filter(k=>k&&!SCAV_IN.some(x=>x.target===k)))"), []);
  assert.deepEqual(J(g, "SCAV_FROM.filter(f=>f.odd&&!SCAV_NO.some(x=>x.only===f.odd)).map(f=>f.where)"), []);
  assert.deepEqual(J(g, "SCAV_NO.filter(x=>x.only&&!SCAV_FROM.some(f=>f.odd===x.only)).map(x=>x.name)"), []);
  assert.ok(g.run('new Set(SCAV_FROM.map(f=>f.where)).size===SCAV_FROM.length && SCAV_FROM.length>=20'));
  const eye = J(g, "Array.from({length:20},()=>makeScav(SCAV_FROM.find(f=>/眼科/.test(f.where))).rows.filter(r=>SCAV_CHRONIC.some(x=>r.name.startsWith(x.n+' ')&&r.name.endsWith(x.f)&&SCAV_FROM.find(f=>/眼科/.test(f.where)).has.split(' ').includes(x.k))).length)"); assert.ok(eye.every(n => n >= 2), eye.join());
});
test('膠囊不可以寫成「錠」', () => {
  const g = loadGame({ seed: 'SCAV2' });
  assert.deepEqual(J(g, "Array.from({length:80},()=>makeScav().rows).flat().filter(r=>/膠囊/.test(r.name)&&/錠/.test(r.packTxt)).map(r=>r.name+r.packTxt)"), []);
});
test('查手冊排除掉的選項要寫出原因，不能只有一條刪除線', () => {
  const g = loadGame({ seed: 'LOOK1' });
  g.run("var j=pushJob({kind:'odd',id:'losa25',...OFF_CASES.losa25}); j.id='losa25'; j.out=1; S.sel=j.n; dirty.detail=true; renderDetail()");
  const B = g.dom.get('detail').querySelectorAll('[data-choice]'); assert.equal(B.length, 4);
  assert.match(g.dom.get('detail').innerHTML, /disabled[^>]*><b>[^<]+<\/b><span>查過手冊/);
});

test('分給附近的站：只有一種分法讓三間撐到同一天，分好了附近就多撐住一間；裝背包：不能超重，最好的那一種真的最多人有藥', () => {
  const g = loadGame({ seed: 'SHARE' });
  for (let k = 0; k < 40; k++) {
    open(g, 'share', k); const R = J(g, 'j.rows'), D = g.run('j.days'); assert.equal(new Set(R.map(r => r.n)).size, 3); for (const r of R) assert.ok((r.left + r.ans) / r.use === D && r.ans > 0);
    g.run("for (let n=0;n<99;n++) flowTap(j,'n',0,1)"); assert.equal(g.run('HANDS.share.rest(j)'), 0); assert.equal(g.run('flowReady(j)'), true); assert.ok(g.run("j.rows.some((r,i)=>flowMark(j,i)==='bad')"), String(k));
    open(g, 'evac', k); const E = J(g, 'j.rows'), max = g.run('j.max'); g.run('j.ans=j.rows.map(()=>1)'); assert.equal(g.run('flowReady(j)'), false); g.run(RIGHT); assert.ok(g.run('HANDS.evac.kg(j)') <= max); assert.equal(g.run('HANDS.evac.who(j)'), g.run('j.top')); assert.equal(E.length, 6);
    g.run("j.ans=j.rows.map(r=>r.best?0:1)"); assert.ok(g.run("j.rows.some((r,i)=>flowMark(j,i)==='bad')")); }
  open(g, 'share', 1); const was = g.run('netHelp()'); g.run(RIGHT); finish(g); assert.equal(g.run('netHelp()') - was, 1); assert.doesNotMatch(g.run('askSum()'), /undefined/);
  open(g, 'share', 2); g.run(RIGHT); finish(g); assert.equal(g.run('netHelp()') - was, 1);
});

test('點名換藥：四間配得起來，剩下那一間只有同藥不同含量的；配完附近多撐住一間', () => {
  const g = loadGame({ seed: 'ROLL' });
  for (let k = 0; k < 40; k++) { open(g, 'roll', k); const R = J(g, 'j.rows'), H = J(g, 'j.have'); assert.equal(new Set(R.map(r => r.n)).size, 5); assert.equal(R.filter(r => r.from < 0).length, 1);
    for (const r of R) { const same = H.filter(h => h.n === r.want); assert.equal(same.length, r.from < 0 ? 0 : 1, `${k}`); if (r.from >= 0) { assert.equal(H[r.from].n, r.want); assert.notEqual(H[r.from].at, r.n); } else assert.equal(H.filter(h => h.n.replace(/[\d.].*/, '') === r.want.replace(/[\d.].*/, '')).length, 1, r.want); } }
  open(g, 'roll', 1); const was = g.run('netHelp()'); g.run(RIGHT); finish(g); assert.equal(g.run('netHelp()') - was, 1); assert.doesNotMatch(g.run('askSum()'), /undefined/);
});

test('送藥路線：一定走得完；斷掉的路點了沒有反應；冷藏的晚到、油不夠都看得出來', () => {
  const g = loadGame({ seed: 'ROUTE' });
  for (let k = 0; k < 60; k++) { open(g, 'route', k); assert.equal(g.run('routeOpen(j,j.best)&&routeTimes(j,j.best)[j.best.indexOf(0)]<=j.lim&&j.top<=j.max'), true, k); const [a, b] = J(g, 'j.cut');
    g.run(`flowTap(j,'go',${a}); flowTap(j,'go',${b})`); assert.equal(g.run('j.seq.length'), 1); assert.equal(g.run('flowReady(j)'), false); g.run("flowTap(j,'undo',0)"); assert.equal(g.run('j.seq.length'), 0);
    g.run(RIGHT); assert.deepEqual(J(g, 'j.rows.map((r,i)=>flowMark(j,i))'), Array(5).fill('good'));
    g.run('var late=routePerm(5).filter(s=>routeOpen(j,s)&&routeTimes(j,s)[s.indexOf(0)]>j.lim)[0]; if (late) j.seq=late'); if (g.run('!!late')) assert.equal(g.run('flowMark(j,0)'), 'bad'); }
  open(g, 'route', 3); const was = g.run('netHelp()'); g.run(RIGHT); finish(g); assert.equal(g.run('netHelp()') - was, 1); assert.doesNotMatch(g.run('askSum()'), /undefined/);
});
