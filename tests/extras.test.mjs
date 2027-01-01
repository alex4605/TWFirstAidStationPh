/* 非藥學專長（複選）、更早之前的經歷（複選，越早影響越小）、實習指導藥師改成資格 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const J = (g, code) => JSON.parse(g.run(`JSON.stringify(${code})`));
const who = (o, opt = {}) => { const g = loadGame({ seed: 'EXT', ...opt }); g.run(`setWho(${JSON.stringify({ from: 'second', also: 'no', place: 'town', ...o })})`); return g; };

test('更早之前做過的：上一個剩一半，再上一個又剩一半；好的壞的都打折', () => {
  const a = who({ from: 'none' }), base = J(a, 'T_BASE'), g = who({ from: 'second', past: ['ward', 'opd'] }), f = J(g, 'FROM');
  assert.deepEqual(J(g, '[0,1,2].map(pastShare)'), [.5, .25, .125]);
  assert.equal(g.run('T.pack'), base.pack + f.ward.t.pack / 2); assert.equal(g.run('T.wq'), base.wq + f.ward.t.wq / 2);      // 20−4、1＋1
  assert.ok(Math.abs(g.run('T.five') - base.five * f.second.x.five * (1 + (f.ward.x.five - 1) / 2) * (1 + (f.opd.x.five - 1) / 4)) < .003);
  const r = who({ past: ['opd', 'ward'] }); assert.equal(r.run('T.pack'), base.pack + f.ward.t.pack / 4, '順序不同，結果就不同');
  for (const [o, want] of [[{ past: ['second', 'er', 'er', '亂寫', 'none', 'tutor'] }, ['er']], [{ from: 'none', past: ['er'] }, undefined]]) assert.deepEqual(J(who(o), '[S.who.past]')[0], want === undefined ? null : want);
});

test('非藥學專長：可以複選，兩張 EMT 只算一張；每一項都有好處，也都有代價', () => {
  const g = who({ also: ['ja', 'emt1', 'emt2', 'ja', 'elec'] }); assert.deepEqual(J(g, 'S.who.also'), ['ja', 'emt2', 'elec']); assert.equal(g.run('cert()'), 'EMT-2'); assert.equal(g.run('T.aid'), .6);
  for (const k of J(g, 'Object.keys(ALSO)')) { if (k === 'no') continue; const fx = J(g, `effects(ALSO.${k},certOf({also:'${k}'})||'none')`); assert.ok(fx.some(x => x[0]) && fx.some(x => !x[0]), k); }
  assert.ok(J(g, 'Object.keys(ALSO).filter(k=>!ALSO[k].old)').length >= 25);
  for (const t of J(g, 'Object.values(ALSO).filter(a=>a.sp).map(a=>a.sp)')) assert.ok(g.run(`LANG_CASES.some(c=>c.tr.includes('${t}'))`), `${t} 在題目裡真的遇得到`);
  assert.ok(J(g, 'LANG_CASES.flatMap(c=>c.tr)').every(t => g.run(`Object.values(ALSO).some(a=>a.sp==='${t}')`)));
});

test('會講那種話，語言題時間減半；選項與判分不變', () => {
  const at = also => { const g = who({ also }); g.run("S.started=true; $('modal').hidden=true; var j=pushJob({...LANG_CASES.find(c=>c.id==='jp'),kind:'lang',t:0}); j.picked=j.pts.map((p,i)=>p.ok?i:-1).filter(i=>i>=0); answerLang(j)"); return [g.run('S.task.total'), g.run('j.pts.length')]; };
  assert.deepEqual(at(['ja']), [at('no')[0] / 2, at('no')[1]]); assert.deepEqual(at(['th']), at('no'));
});

test('有人來找你幫忙：每一項一次，手上有事會等，做完才算；接續的班不會再加一次油', () => {
  const g = who({ also: ['elec', 'kids', 'emt2'] }), r = g.run('rng.at()'), f = g.run('S.fuel'); g.run('applyWho()'); assert.equal(g.run('rng.at()'), r);
  assert.deepEqual(J(g, 'S.pending.filter(c=>c.favor).map(c=>c.favor).sort()'), ['elec', 'kids']); assert.ok(g.run('S.fuel') > f - 30);
  g.run("S.started=true; $('modal').hidden=true; S.pending.length=0; startWork('配藥',5,()=>{}); doFavor({favor:'elec'})"); assert.equal(g.run('S.task.n'), '配藥'); assert.equal(g.run('S.pending.length'), 1);
  g.run("S.task=null; S.pending.length=0; S.fuel=50; doFavor({favor:'elec'})"); assert.equal(g.run('S.task.total'), g.run('T.favor')); assert.equal(g.run('S.fuel'), 50); g.run('S.task.then()'); assert.equal(g.run('S.fuel'), 55);
});

test('以前的選擇接得上：實習指導藥師變成資格，通譯志工拆成語言；進行中的舊存檔照原本的樣子', () => {
  const last = w => J(loadGame({ seed: 'OLD', storage: { 'stillopen.who': JSON.stringify(w) } }), 'fullWho(lastWho())');
  const t = last({ from: 'tutor', also: 'talk', place: 'city' }); assert.equal(t.from, 'second'); assert.deepEqual(t.skills, ['tutor']); assert.deepEqual(t.also, ['en', 'ind']);
  assert.deepEqual(last({ from: 'mentor', also: 'no', place: 'city', skills: ['dm'] }).skills, ['dm', 'mentor']);
  const g = who({ from: 'tutor', also: 'talk' }); assert.equal(g.run('S.who.from+S.who.also'), 'tutortalk'); assert.equal(g.run('T.lang'), g.run('T_BASE.lang') - 2);
});

test('全部都選也跑得完一整班，存檔與隔天都還在', () => {
  const g = loadGame({ seed: 'EXTALL' }), all = J(g, "Object.keys(ALSO).filter(k=>!ALSO[k].old&&k!=='emt1')");
  const r = playShift(g, { seed: 2, who: { from: 'er', past: ['clinic', 'rep', 'chemo'], skills: ['tutor', 'mentor'], also: all, place: 'town' } }); assert.ok(!r.stuck); assert.equal(g.run('S.over'), true);
  assert.deepEqual(J(g, 'S.who.also'), all); assert.deepEqual(J(g, 'S.who.past'), ['clinic', 'rep', 'chemo']); assert.ok(J(g, 'Object.values(T)').every(v => v > 0)); assert.ok(!/undefined|NaN/.test(g.dom.get('sheet').innerHTML));
  g.run('goNextDay()'); const h = loadGame({ seed: 'EXTALL', day: 5, storage: Object.fromEntries(g.store) }); assert.deepEqual(J(h, 'S.who.past'), ['clinic', 'rep', 'chemo']); assert.deepEqual(J(h, 'S.who.also'), all);
});

test('街上的人：會那項專長才多一種回法，不會的人看到的跟以前一樣', () => {
  const g = who({ also: ['en', 'ja'] }), acts = (h, id) => JSON.parse(h.run(`S.meetAsk='${id}'; var L=[]; meetActs((a,n,why)=>L.push([a,why])); JSON.stringify(L)`)), no = who({});
  assert.deepEqual(acts(g, 'jp').map(x => x[0]), ['say0', 'say1', 'say2']); assert.match(acts(g, 'jp')[2][1], /日語/); assert.deepEqual(acts(no, 'jp').map(x => x[0]), ['say0', 'say1']); assert.deepEqual(acts(g, 'e-ally').map(x => x[0]), ['say2']); assert.deepEqual(acts(no, 'e-ally'), []);
  const said = J(g, "(S.meetAsk='e-ally',meetSay(2))"); assert.ok(said.who && said.t.length > 10); assert.deepEqual(J(g, 'S.metDid.at(-1)').slice(0, 2), ['e-ally', 2]); assert.equal(J(no, "[(S.meetAsk='jp',meetSay(2))]")[0], null);
  for (const [id, k] of Object.entries(J(g, 'STREET_KNOW'))) { assert.ok(g.run(`STREET_MEET.some(m=>m.id==='${id}')`), id); assert.ok(k[0].every(x => g.run(`'${x}' in ALSO`)), id); }
});

test('你會的事，在街上用得到：一天裡先讓用得上的人出現，只有一個，其他的照舊', () => {
  let hit = 0; for (let s = 0; s < 20; s++) { const g = loadGame({ seed: 'USE' + s }); g.run("setWho({from:'second',also:['ja','kids','elec'],place:'town'}); applyWho(); S.met=[]; nextMeet(false); nextMeet(false); nextMeet(false)");
    if (g.run('S.metToday.some(id=>knowOf(id))')) hit++; assert.equal(g.run('new Set(S.met).size'), 3); }
  assert.ok(hit >= 15, `二十趟裡有 ${hit} 趟遇到`);
  const g = loadGame({ seed: 'STILL' }); for (const t of [30, 300, 600]) { g.run(`S.t=${t}`); assert.ok(g.run('dayStill().length') > 8); assert.ok(!/undefined/.test(g.run('dayStill()'))); }
});

test('人在街上的時候，不會有人隔空來找你幫忙；回到地下室再來', () => {
  const g = loadGame({ seed: 'UPF' }); g.run("setWho({from:'second',also:['elec'],place:'town'}); applyWho(); S.started=true; S.gate={...gate(),up:true}; S.pending.length=0; doFavor({favor:'elec'})");
  assert.equal(g.run('!!S.task'), false); assert.deepEqual(J(g, 'S.pending.map(p=>p.favor)'), ['elec']); g.run("S.gate.up=false; doFavor(S.pending.pop())"); assert.ok(g.run('!!S.task'));
});
