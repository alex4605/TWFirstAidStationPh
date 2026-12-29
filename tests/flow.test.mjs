/* 出入庫（點收、備出庫、排效期、找批號）與搜刮地點 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const J = (g, code) => JSON.parse(g.run(`JSON.stringify(${code})`));
const open = (g, mode, k) => g.run(`S.jobs.length=0; S.task=null; var j=pushJob({kind:'flow',mode:'${mode}',k:${k}}); S.sel=j.n; j.mode`);
const finish = g => g.run('answerFlow(j); { const t=S.task; S.task=null; t.then(); }');
const RIGHT = `({bags:()=>{j.ans=j.rows.map(r=>r.err)}, recv:()=>{j.ans=j.rows.map(r=>r.err)}, pack:()=>{j.ans=j.rows.map(r=>r.ans)}, fefo:()=>{j.seq=fefoWant(j);j.out=j.rows.map((r,i)=>i).filter(i=>expired(j.rows[i].e))}, recall:()=>{j.out=j.rows.map((r,i)=>i).filter(i=>j.rows[i].hit)}})[j.mode]()`;

test('五種出入庫都有解：照對的做，每一列都是對的', () => {
  const g = loadGame({ seed: 'FLOW1' });
  for (const mode of ['recv', 'pack', 'bags', 'fefo', 'recall']) for (let k = 0; k < 30; k++) {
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
test('每一天都有出入庫，同一個種子排出來一樣', () => {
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
