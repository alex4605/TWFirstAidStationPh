/* 白天的車道口與街上遇到的人：守門的人、曝光的代價、什麼時候被帶下來、遇到誰要跟當時對得上 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadGame } from './lib/game.mjs';

const J = (g, x) => JSON.parse(g.run(`JSON.stringify(${x})`));
const day = (seed = 'GATE', who = {}, opt = {}) => { const g = loadGame({ seed, ...opt }); g.run(`setWho(${JSON.stringify({ from: 'second', also: 'no', place: 'town', ...who })}); applyWho(); S.started=true; S.running=true; $('modal').hidden=true; S.nextJob=JOBS.length; S.pending=[]; S.t=100; player.pos=spotOf('ramp').slice(); openGate()`); return g; };
const go = (g, min) => g.run(`for (let i=0;i<${min * 4};i++){ S.t+=.25; step(.25); }`);
const act = (g, id) => { g.run(`gateDo('${id}')`); for (let i = 0; i < 80 && g.run('!!S.task'); i++) go(g, .25); };
const climb = g => { act(g, 'climb'); act(g, 'climb'); };

test('白天第一次要上去，會被擋下來告誡；堅持才上得去，在外面曝光上升得比較快', () => {
  const g = day(); act(g, 'climb'); assert.equal(g.run('S.gate.up'), false); assert.ok(g.run("GUARD_SAY.army.warn.join()+GUARD_SAY.police.warn.join()").includes(g.run('S.gate.said.t')));
  const in0 = g.run('heatNet()'); act(g, 'climb'); assert.equal(g.run('S.gate.up && upOn()'), true); assert.ok(Math.abs(g.run('heatNet()') - in0 - g.run('DAY_HEAT')) < .05);
  g.run('renderGate()'); assert.match(g.run("$('detail').innerHTML"), /地面層/); act(g, 'watch'); assert.equal(g.run('S.met.length'), 1); assert.ok(g.run('S.heat.up') > 2);
  const f = g.run('S.fatigue=50'); act(g, 'sun'); assert.ok(g.run('S.fatigue') < f); const k = g.run('S.fatigue'); act(g, 'sun'); assert.ok(g.run('S.fatigue') >= k, '一天只算一次'); act(g, 'down'); assert.ok(g.run('!S.gate.up && player.pos[1]>-20')); assert.match(g.run('expoAar()'), /走上地面/);
});

test('待太久、上面有東西、挨打、有別的事要做、下班：都會回到地下室', () => {
  let g = day('G1'); climb(g); go(g, g.run('DAY_OUT') + 1); assert.equal(g.run('S.gate.up'), false); assert.ok(g.run('player.pos[1]') > -20);
  g = day('G2'); climb(g); g.run('S.expo=70'); go(g, 1); assert.equal(g.run('S.gate.up'), false); g.run('openGate()'); act(g, 'climb'); assert.equal(g.run('S.gate.up'), false, '盤旋的時候誰都不能上去');
  for (const x of ['S.expo=90; tickThreat(.01)', "startWork('別的事',2,()=>{})", "goTo('pharm')", 'toBench()', 'clockOut()']) { g = day('G3'); climb(g); assert.equal(g.run('S.gate.up'), true); g.run(x); assert.equal(g.run('S.gate.up'), false, x); assert.ok(g.run('player.pos[1]') > -20, x); }
});

test('守門的人看地點：城市和前線是士兵，城郊是員警；停火以後沒有人擋，也沒有曝光', () => {
  const who = pl => day('G4', { place: pl }).run('guardOf()===GUARD_SAY.army'); assert.deepEqual([who('city'), who('front'), who('rural')], [true, true, false]);
  const g = day('G5'); g.run('S.peace=true'); act(g, 'climb'); assert.equal(g.run('S.gate.up'), true); assert.equal(g.run('heatParts().up'), 0);
});

test('街上遇到誰：白天夜裡、戰局、地點、第幾天都對得上；先不重複；盟軍兩種都遇得到但很少', () => {
  const g = loadGame({ seed: 'MEET' }), L = J(g, 'STREET_MEET'); assert.ok(L.length >= 55); assert.equal(new Set(L.map(m => m.id)).size, L.length); assert.equal(L.filter(m => m.rare).length, 2);
  for (const m of L) { assert.ok(g.run(`'${m.g}' in PASS_CAR||'${m.g}' in PASS_WALK`), m.id + ' 沒有畫面'); assert.equal(m.t.length, 2, m.id); if (m.ev) assert.ok(g.run(`WORLD_EVENTS.some(e=>e.id==='${m.ev}')`), m.ev); if (m.fx) assert.ok(Object.keys(m.fx).every(k => ['expo', 'tired'].includes(k))); }
  const hit = {}; let all = 0;
  for (let i = 0; i < 90; i++) { const since = ['d2', 'd7', 'd12'][i % 3], h = loadGame({ seed: 'MT' + i }); h.run(`setWho({from:'second',also:'no',place:'${['town', 'city', 'rural', 'front'][i % 4]}',since:'${since}'}); applyWho(); S.started=true`);
    const night = i % 2; h.run(`for(let k=0;k<4;k++) nextMeet(${!!night})`); const ids = J(h, 'S.met'); assert.equal(new Set(ids).size, 4);
    for (const id of ids) { all++; hit[id] = (hit[id] || 0) + 1; const m = L.find(x => x.id === id); assert.ok(!m.at || m.at === (night ? 'n' : 'd')); assert.ok(!m.st || m.st === h.run('warStage()')); assert.ok(!m.pl || m.pl.includes(h.run('me().place'))); assert.ok(!m.ev || h.run(`cameToday('${m.ev}')`)); assert.ok(!m.after); assert.ok(!m.from || h.run('warDay()') >= m.from); } }
  const rare = (hit.us || 0) + (hit.jp || 0); assert.ok(hit.us && hit.jp, JSON.stringify(hit)); assert.ok(rare / all < .06, rare / all); assert.ok(Object.keys(hit).length > 40);
});

test('街上的事只是看到的：沒有藥名、沒有劑量；每一種戰局的白天夜裡都有描述', () => {
  const g = loadGame({ seed: 'TXT' }), all = J(g, '[STREET_MEET,GUARD_SAY,GUARD_NEWS,STREET_LOOK]'), s = JSON.stringify(all); assert.doesNotMatch(s, /\d ?(mg|mL|mcg|錠|顆藥)/); for (const n of J(g, 'DRUGS.map(d=>d.n.split(" ")[0])')) if (/^[A-Z][a-z]{4,}/.test(n)) assert.ok(!s.includes(n), n);
  for (const k of ['d', 'n']) for (const m of ['move', 'hold', 'peace']) assert.ok(all[3][k][m]); assert.ok(fs.existsSync(new URL('../js/scene-pass.js', import.meta.url)));
});

test('遇過的人帶到隔天；舊存檔沒有這一格也接得起來；存檔讀回來人不會留在街上', () => {
  const g = day('CY'); g.run("S.met=['apc','walk2','沒有這個']"); const c = J(g, 'buildCarry()'), load = x => loadGame({ seed: 'CY', day: 5, storage: { [g.run('CARRY_KEY(DAY+1)')]: JSON.stringify(x) } });
  assert.deepEqual(J(load(c), 'S.met'), ['apc', 'walk2']); delete c.met; assert.ok(load(c).run('!!CARRY')); climb(g); g.run('gateLand()'); assert.ok(g.run('!S.gate.up && player.pos[1]>-20'));
});

test('一天的量：標準的地點排進來的不超過七十件，處方三十張上下；有問題的處方還是留著', () => {
  let n = 0, rx = 0; for (let i = 0; i < 12; i++) { const g = loadGame({ seed: 'LOAD' + i }); g.run("setWho({from:'second',also:'no',place:'town'}); applyWho()"); n += g.run('JOBS.length'); rx += g.run("JOBS.filter(j=>j.kind==='rx').length"); assert.ok(g.run("JOBS.filter(j=>j.kind==='rx'&&j.flag).length") >= 3); } assert.ok(n / 12 <= 70, n / 12); assert.ok(rx / 12 >= 25 && rx / 12 <= 32, rx / 12);
});

test('傳聞成真那一天，街上會先遇到那件事的人；平常的日子遇不到；地下室沒講完的旁白不會跟上來', () => {
  const g = day('EV'); g.run("worldMemo=[{e:WORLD_EVENTS.find(e=>e.id==='typhoon'),said:warDay()-1,due:warDay(),ok:true}]"); assert.equal(g.run('skyNow()'), 'rain'); assert.match(g.run('streetLook(false)'), /雨/); assert.ok(g.run('upHeat()<DAY_HEAT/2')); assert.doesNotMatch(g.run("gateActs().map(x=>JSON.stringify(x)).join()"), /太陽/);
  g.run("narrate('調劑檯很亮',9000); say('吳志工','等我',3000)"); climb(g); assert.ok(g.run("speech.q.every(x=>x.who)"));
  act(g, 'watch'); const m = J(g, "STREET_MEET.find(m=>m.id===S.met[0])"); assert.ok(m.ev === 'typhoon' || m.rare, m.id);
  const h = day('EV'); h.run('worldMemo=[]'); assert.equal(h.run('skyNow()'), ''); assert.ok(h.run("meetPool(false).every(m=>!m.ev)"));
});

test('沒有人在等的時候，站在車道口或街上，時間等你動作才走；檯面上的雜事也不會自己做完', () => {
  const g = day('STILL'); g.run("SET.clock='turn'; SET.auto='on'; S.sel=null; S.task=null"); assert.equal(g.run('clockRate(.1)'), 0, '車道口');
  climb(g); assert.equal(g.run('clockRate(.1)'), 0, '街上'); g.run('autoBg()'); assert.ok(g.run('!S.bg')); g.run("S.bg={id:'ice',name:'x',remain:5,total:10}"); go(g, 2); assert.equal(g.run('S.bg.remain'), 5);
  assert.ok(g.run("S.task={total:3,remain:3,name:'x'}; clockRate(.1)") > 0); g.run('S.task=null'); act(g, 'down'); g.run('closeGate()'); assert.ok(g.run('clockRate(.1)') > 0, '離開以後照常走');
});

test('街上跟你說話的人：白天夜裡都能回他，不花時間；走開就算了；那樣回過的人，過幾天才會再遇到，隔天存檔帶得過去', () => {
  const g = day('ASK'), ask = J(g, 'STREET_ASK'), all = J(g, 'STREET_MEET'); assert.ok(Object.keys(ask).length >= 15);
  for (const [id, L] of Object.entries(ask)) { assert.ok(all.some(m => m.id === id), id); assert.equal(L.length, 2); for (const a of L) { assert.ok(a[0].length <= 16 && a[1].length > 10, id); assert.ok(Object.keys(a[2] || {}).every(k => ['expo', 'tired'].includes(k))); } }
  for (const m of all.filter(m => m.after)) { const [id, i] = m.after.split(':'); assert.ok(ask[id] && ask[id][+i], m.after); }
  climb(g); g.run("S.meetAsk='walk8'"); const t = g.run('S.t'); act(g, 'say0'); assert.equal(g.run('S.t'), t); assert.match(g.run('S.gate.said.t'), /車/); assert.ok(g.run("!S.meetAsk && !gateActs().some(a=>a.id==='say0')")); g.run('renderGate()');
  assert.ok(g.run("!meetPool(false).some(m=>m.id==='b-cat')"), '同一天不會'); g.run("S.meetAsk='patrol'"); act(g, 'down'); assert.ok(g.run("!S.meetAsk && S.metDid.length===1"));
  const c = J(g, 'buildCarry()'), h = loadGame({ seed: 'ASK', day: 5, storage: { [g.run('CARRY_KEY(DAY+1)')]: JSON.stringify(c) } }); assert.deepEqual(J(h, 'S.metDid.map(x=>x[0])'), ['walk8']); assert.ok(h.run("meetPool(false).some(m=>m.id==='b-cat') && !meetPool(false).some(m=>m.id==='b-cat2')"));
  const n = day('ASKN'); n.run("clockOut(); startEve(); S.eve.here='ramp'; S.stage=1; eveDo('climb'); S.meetAsk='guitar'; renderEve()"); assert.match(n.run("$('detail').innerHTML"), /坐下來聽一首/); const mn = n.run('S.eve.min'); n.run("eveDo('say0'); renderEve()"); assert.equal(n.run('S.eve.min'), mn); assert.match(n.run("$('detail').innerHTML"), /很老的歌/);
});

test('守門的人：常上去的人、剛挨打、下雨，第一句話不一樣；上去過幾天會帶到隔天，一天只算一次', () => {
  const g = day('HI'), G = g.run('guardOf()===GUARD_SAY.army') ? 'army' : 'police', hi = () => g.run('guardHi(guardOf())'); assert.ok(J(g, `GUARD_SAY.${G}.hi`).includes(hi())); climb(g); act(g, 'down'); act(g, 'climb'); assert.equal(g.run('S.upDays'), 1);
  const c = J(g, 'buildCarry()'); c.upDays = 2; const h = loadGame({ seed: 'HI', day: 5, storage: { [g.run('CARRY_KEY(DAY+1)')]: JSON.stringify(c) } }); h.run('S.started=true; openGate(); S.strikes=0'); assert.ok(h.run('guardOf().know.includes(guardHi(guardOf()))')); h.run('S.strikes=1'); assert.ok(h.run('guardHi(guardOf())===guardOf().hit'));
  for (const k of ['army', 'police']) { const x = J(g, `GUARD_SAY.${k}`); for (const f of ['hi', 'warn', 'know']) assert.ok(x[f].length >= 3); for (const f of ['hit', 'rain', 'fog', 'shut', 'go', 'hurry', 'out', 'drone']) assert.ok(x[f].length > 8, k + f); }
});

test('自己經過的人車跟著戰局、地點、天氣換；盟軍不會自己出現；每一種都有模型', () => {
  const now = (place, since, x = '') => { const g = day('PN', { place, since }); g.run(x); return J(g, 'passNow()'); }, g = day('PN');
  for (const [k, L] of Object.entries(J(g, 'PASS_COMMON'))) for (const m of L) { assert.ok(g.run(`'${m}' in PASS_CAR||'${m}' in PASS_WALK`), k + m); assert.ok(!/ally/.test(m)); }
  const a = now('town', 'd2'), b = now('town', 'd12'), n = now('town', 'd2', 'S.over=true'), h = now('town', 'd2', 'S.strikes=1'), p = now('town', 'd12', 'S.peace=true'), f = now('front', 'd2');
  assert.ok(a.includes('carload') && !b.includes('carload') && b.includes('dogwalk')); assert.ok(!n.includes('kid') && !n.includes('bus')); assert.ok(h.includes('fire') && !a.includes('fire')); assert.ok(!p.includes('squad')); assert.ok(f.includes('apc') && !a.includes('apc'));
  assert.ok(!now('town', 'd12', "worldMemo=[{e:WORLD_EVENTS.find(e=>e.id==='typhoon'),said:warDay()-1,due:warDay(),ok:true}]").includes('dogwalk'));
});

test('路口擋著什麼看離前線多遠：後線檢查哨、靠近前線 HESCO 和陣地；反無人機的東西每一種距離都可能有；停火就撤掉', () => {
  const seen = { rural: new Set(), town: new Set(), city: new Set(), front: new Set() }, anti = { rural: 0, town: 0, city: 0, front: 0 };
  for (const seed of ['A', 'B', 'C', 'D', 'E', 'F']) for (const place of Object.keys(seen)) {
    const g = day('POST' + seed, { place });
    for (let d = 1; d <= 30; d += 2) { const p = J(g, `postNow(${d})`); seen[place].add(p.k); if (p.anti.length) anti[place]++; assert.equal(new Set(p.anti).size, p.anti.length); assert.ok(g.run(`'${p.k}' in STREET_LOOK.post||'${p.k}'==='plain'`)); assert.ok(p.anti.every(k => g.run(`'${k}' in STREET_LOOK.anti&&'${k}' in ANTI`)) && g.run(`'${p.k}' in POST`)); }
  }
  const only = (k, L) => [...seen[k]].forEach(x => assert.ok(L.includes(x), k + ' ' + x)); only('rural', ['plain', 'check', 'hard']); only('front', ['hesco', 'dug']);
  assert.ok(seen.rural.has('check') && seen.town.has('hard') && seen.front.has('dug')); assert.ok(seen.town.has('hesco') || seen.city.has('hesco'), '線推進來的那天，城裡也要堆起來');
  assert.ok(Object.values(anti).every(x => x > 0) && anti.front > anti.rural, JSON.stringify(anti));
  const g = day('POSTX', { place: 'front' }); assert.match(g.run('streetLook(false)'), /網子底下|鐵網箱/); assert.equal(g.run('JSON.stringify(postNow())'), g.run('JSON.stringify(postNow())')); g.run('S.peace=true'); assert.equal(g.run('postNow().k'), 'open'); assert.equal(g.run('postLook()'), '');
});

test('每一組經過的車都有對應的車身（實際蓋出來的檢查在 e2e）', () => {
  const g = day('CARS'); for (const [k, c] of Object.entries(J(g, 'PASS_CAR'))) assert.equal(g.run(`typeof VEH['${c.k || k}']`), 'function', k);
});
