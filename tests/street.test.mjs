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

test('離前線越近，路上的戰車和履帶車越多、民車越少；後面才有沒架槍的悍馬、救災的車；線推進來傷兵多，退出去往前送的車多', () => {
  const now = (t, x = '') => { const g = day('NR', { place: 'town', since: 'd2' }); g.run(`postNow=()=>({t:${t},k:'check',anti:[]}); ${x}`); return J(g, 'passNow()'); };
  const part = (L, re) => L.filter(k => re.test(k)).length / L.length, arm = /^(tank|ifv|apc|hmvg)/, civ = /^(hatch|suv|mpv|pickup|car|taxi|scooter|bus|van|couple|dogwalk|students|farmer|shop)/;
  const A = [0, 1, 2, 3].map(t => part(now(t), arm)), C = [0, 1, 2, 3].map(t => part(now(t), civ));
  assert.equal(A[0], 0); for (let i = 1; i < 4; i++) { assert.ok(A[i] > A[i - 1], `武裝 ${A}`); assert.ok(C[i] < C[i - 1], `民車 ${C}`); }
  assert.ok(['hmv', 'hamb', 'crane', 'amb', 'mother'].every(k => now(0).includes(k))); assert.ok(['mule', 'pickmed', 'walkw3', 'blanket', 'uavteam'].every(k => now(3).includes(k) && !now(0).includes(k)));
  assert.ok(!now(3).includes('amb'), '最前面看不到有標誌的救護車');
  const go = d => now(2, `frontMove=()=>(${d === 'in' ? '{n:9,s:9}' : '{n:-9,s:-9}'}); warAt=(f=>x=>({...f(x),left:9}))(warAt); S.who=S.who||{}`); assert.ok(part(go('in'), /^(walkw|limp2)/) > part(now(2), /^(walkw|limp2)/)); assert.ok(part(go('out'), /^(tank|ifv|truck2|hmv2)/) > part(now(2), /^(tank|ifv|truck2|hmv2)/));
  const g = day('NR'); for (const k of J(g, '[...PASS_NEAR.flat(),...PASS_GO.in,...PASS_GO.out,...STREET_MEET.map(m=>m.g),...COME_IN.map(a=>a.g)]')) assert.ok(g.run(`'${k}' in PASS_CAR||'${k}' in PASS_WALK`), k);
  for (const k of J(g, 'Object.values(PASS_WALK).flatMap(w=>w.m.map(m=>m[0]))')) assert.ok(g.run(`'${k}' in PASS_MAN`), k); for (const k of J(g, 'Object.values(PASS_WALK).map(w=>w.tool).filter(Boolean)')) assert.ok(g.run(`'${k}' in TOOL`), k);
});

test('街上的相遇看離前線多遠：後面遇不到戰車，前面遇不到放學的學生', () => {
  const at = t => { const g = day('NM'); g.run(`postNow=()=>({t:${t},k:'check',anti:[]})`); return J(g, 'meetPool(false).map(m=>m.id)'); };
  assert.ok(at(0).includes('v-students') && !at(0).includes('v-tank') && !at(1).includes('v-tank')); assert.ok(at(3).includes('v-tankn') && at(3).includes('v-mule') && !at(3).includes('v-students'));
});

test('走進站裡的人：看離前線多遠；不抽主亂數；每一段字都沒有用藥內容', () => {
  const ids = t => { const g = day('AR'); g.run(`postNow=()=>({t:${t},k:'check',anti:[]})`); return J(g, 'arrivePool().map(a=>a.id)'); };
  assert.ok(ids(0).includes('gurney') && !ids(0).includes('blanket')); assert.ok(ids(3).includes('blanket') && !ids(3).includes('gurney') && !ids(3).includes('wheel')); for (const t of [0, 1, 2, 3]) assert.ok(ids(t).length >= 5, String(t));
  const g = day('AR'), at = g.run('rng.at()'), seen = J(g, '(()=>{ const L=[]; for (let i=0;i<4000;i++){ tickArrive(.25); const n=S.arrive.now; if (n && L[L.length-1]!==n) L.push(n); } return L; })()'); assert.equal(g.run('rng.at()'), at); assert.ok(seen.length >= 10 && new Set(seen).size >= 6, String(seen));
  const s = JSON.stringify(J(g, 'COME_IN')); assert.doesNotMatch(s, /\d ?(mg|mL|mcg|錠)/); for (const a of J(g, 'COME_IN')) assert.ok(g.run(`'${a.to}' in ARRIVE_AT`));
  g.run('S.peace=true'); assert.equal(g.run('arrivePool().length'), 0);
});

test('可以走出去不回來：先問一次、走到路口之前可以回頭；離開了不打分數、沒有下一天', () => {
  const g = day('LV'); climb(g); assert.ok(J(g, 'gateActs().map(a=>a.id)').includes('leave')); act(g, 'leave'); assert.match(g.run("$('sheet').innerHTML"), /沒有人會怪你/);
  g.run("$('lv-go').onclick()"); assert.ok(g.run('!!S.leave')); assert.deepEqual(J(g, 'gateActs().map(a=>a.id)'), ['turn']); g.run('tickLeave(1)'); act(g, 'turn'); assert.ok(g.run('!S.leave&&S.gate.up&&!S.over'));
  g.run('startLeave(); for (let i=0;i<400&&S.leave;i++) tickLeave(.1)'); assert.ok(g.run('S.over&&!!S.left')); const t = g.run("$('sheet').innerHTML"); assert.match(t, /你離開了/); assert.doesNotMatch(t, /undefined|NaN|nextday/); assert.equal(g.run('readSave()'), null); assert.ok(!g.run('S.settled')); assert.doesNotMatch(t, /fw-aar/);
  for (const f of ['here', 'far', 'lost']) for (const far of [0, 1, 2, 3]) assert.doesNotMatch(g.run(`S.who.family='${f}'; S.left.far=${far}; leftText().join('')`), /undefined|NaN/);
});

test('夜裡也可以走出去不回來：先問、可以回頭，去別的地方或去睡就不走了；最後一頁寫的是晚上的事', () => {
  const up = () => { const g = day('LN'); g.run("clockOut(); S.stage=1; startEve(); S.eve.here='ramp'; eveDo('climb')"); return g; }, ids = g => J(g, "eveActs('up').map(a=>a.id)");
  const g = up(), m = g.run('S.eve.min'); assert.ok(ids(g).includes('leave')); g.run("eveDo('leave')"); assert.match(g.run("$('sheet').innerHTML"), /沒有人會怪你/); assert.ok(g.run("$('sheet').innerHTML.includes(eveClock())")); g.run("$('lv-stay').onclick()"); assert.ok(!g.run('S.leave'));
  g.run("eveDo('leave'); $('lv-go').onclick(); tickLeave(1); renderEve()"); assert.deepEqual(ids(g), ['turn']); assert.doesNotMatch(g.run("$('detail').innerHTML"), /data-eve-go=/); g.run("eveDo('turn')"); assert.ok(g.run('!S.leave&&S.eve.up&&!S.left')); assert.equal(g.run('S.eve.min'), m, '走出去和回頭不花時間');
  g.run("startLeave(); eveGo('bed')"); assert.ok(!g.run('S.leave||S.eve.up')); const b = up(); b.run('startLeave(); openHandover()'); assert.ok(!b.run('S.leave||S.eve.up'));
  const h = up(); h.run('startLeave(); for (let i=0;i<400&&S.leave;i++) tickLeave(.1)'); assert.ok(h.run('!!S.left&&!eveOn()&&!S.night')); const t = h.run("$('sheet').innerHTML"); assert.match(t, /你離開了/); assert.doesNotMatch(t, /undefined|NaN|nextday/); assert.ok(h.run('S.left.t') >= 720); assert.equal(h.run('readSave()'), null);
  for (const f of ['here', 'far', 'lost', '']) for (const far of [0, 1, 2, 3]) { const x = h.run(`S.who.family='${f}'; S.left.far=${far}; leftText().join('')`); assert.doesNotMatch(x, /undefined|NaN|再坐一下/); }
  const p = up(); p.run('S.peace=true'); assert.ok(!ids(p).includes('leave'), '停火了就不用逃');
});

test('結束方式：20:00 有人來找你談；答應就到這裡，不答應照常過夜、三天內不再問；舊存檔照樣讀得進來', () => {
  const want = { evac: "postNow=()=>({t:3,k:'dug',anti:[]})", rest: 'S.fatigue=95', family: "S.who.family='lost'", relief: '', move: "netNow=()=>({all:10,gone:['中正站'],kept:[]})" };
  for (const [k, set] of Object.entries(want)) { const g = day('FW' + k, {}, { day: 7 }); g.run(`${set}; for (const q in FAREWELL) FAREWELL[q].p=q==='${k}'?1:0`);
    assert.equal(g.run('farewellNow()'), k, k); g.run('openEve()'); assert.ok(g.run("$('sheet').innerHTML").includes(g.run(`FAREWELL.${k}.yes`))); const f = g.run('S.fatigue');
    g.run("$('fw-stay').onclick()"); g.run("$('fw-on').onclick()"); assert.match(g.run("$('sheet').innerHTML"), /eve-walk/); assert.ok(g.run('S.fatigue') <= f && !g.run('S.left')); assert.equal(g.run('farewellNow()'), null); g.run(`S.endNo[0][1]-=3; ${set}`); assert.equal(g.run('farewellNow()'), k);
    g.run(`endRun('${k}')`); const t = g.run("$('sheet').innerHTML"); assert.doesNotMatch(t, /undefined|NaN/); assert.match(t, /fw-aar/); assert.equal(g.run('readSave()'), null); g.run("$('fw-aar').onclick()"); assert.doesNotMatch(g.run("$('sheet').innerHTML"), /undefined|NaN|id="nextday"/); }
  const g = day('FW'); g.run('S.fatigue=99'); assert.equal(g.run('farewellNow()'), null, '第一天沒有人來問'); const p = day('FW', {}, { day: 9 }); p.run('S.fatigue=99; S.peace=true'); assert.equal(p.run('farewellNow()'), null);
});

/* ---------- 街上的人走哪裡、車怎麼讓 ---------- */
const road = (blocks = '[]') => { const g = loadGame({ seed: 'ROAD' }); g.run(`swBuild({line:[],guards:[{children:[]}],g:{userData:{}},dress:{userData:{blocks:${blocks}.map(([a,b,c,d])=>[UP.x+a,UP.z+b,UP.x+c,UP.z+d])}}})`); return g; };
const walked = (g, a, b) => J(g, `(()=>{ const R=swRoute([UP.x+${a[0]},UP.z+${a[1]}],[UP.x+${b[0]},UP.z+${b[1]}]), L=[]; for (let s=0;s<=R.len;s+=.1){ const [x,z]=swAt(R,s); L.push([x-UP.x,z-UP.z]); } return L; })()`);
test('街上的人走人行道：過馬路走斑馬線，不斜斜地穿過車道；擋路的東西會繞過去', () => {
  const g = road(), L = walked(g, [-14, -19.05], [4.6, -4]), on = L.filter(([, z]) => z < -12.8 && z > -18.2); assert.ok(on.length > 20); assert.ok(on.every(([x]) => Math.abs(x) > 3.2 && Math.abs(x) < 5.7), '過橫的那條路要走斑馬線');
  assert.ok(walked(g, [4.6, -36], [4.7, 8]).every(([x]) => x > 3.2), '沿著人行道走'); const far = walked(g, [4.6, 7], [-4.6, -6]).filter(([x, z]) => Math.abs(x) < 2.9 && z < -1.2); assert.ok(far.every(([, z]) => z < -9), '過直的那條也是');
  const h = road('[[4.1,-8,4.6,-7]]'), M = walked(h, [4.4, -11], [4.4, -3]); assert.ok(M.every(([x, z]) => x < 4.1 || x > 4.6 || z < -8 || z > -7)); assert.ok(M.every(([x]) => x > 3.2));
});
const car = (x, v = 5) => `{k:'car',car:true,x:UP.x+${x},z:UP.z-14,ry:Math.PI,sp:${v},v:${v},hw:1,front:2.2,rear:2.2,gap:0,len:0,cars:[0],pts:[[0,0],[0,0]],i:1}`;
test('車看到有人要過就停下來等，過完才走；守路口的人、在路邊等的人不會讓車一直停著', () => {
  const g = road(), want = (who, x = 8) => g.run(`(()=>{ SB.length=0; SB.push(${who}); const c=${car(x)}; return carWant(c,5,[c]); })()`), man = (x, z, vz, o = '{}') => `{x:UP.x+${x},z:UP.z+${z},vx:0,vz:${vz},o:${o}}`;
  assert.equal(want(man(4.4, -14, -1)), 0, '人在車道上'); assert.equal(want(man(4.4, -12, -1)), 0, '正要走下來'); assert.equal(want(man(4.4, -11.8, 1)), 5, '已經過完了'); assert.ok(want(man(-4.4, -14, -1)) > 3, '還遠');
  assert.equal(want(man(4.4, -12, 0, '{wait:1}')), 5); assert.equal(want(`{...${man(4.4, -14, 0)},post:true}`), 5);
});
test('人在路邊先看車：車近到停不下來就等，車還遠、或已經停下來讓，就走', () => {
  const g = road(), stay = (x, v) => g.run(`swTraffic({R:swRoute([UP.x+4.4,UP.z-8],[UP.x+4.4,UP.z-24]),s:3.9},[${car(x, v)}])`);
  assert.equal(stay(9, 5), true); assert.equal(stay(25, 5), false); assert.equal(stay(9, 0), false); assert.equal(stay(0, 5), false, '已經開過去了');
});
test('兩台車跟著走不會撞上；互相擋住的時候有一台會先走', () => {
  const g = road(); assert.equal(g.run(`(()=>{ SB.length=0; const a=${car(8)}, b={...${car(2, 0)}}; return carWant(a,5,[a,b]); })()`), 0);
  assert.equal(g.run(`(()=>{ SB.length=0; const a=${car(8)}, b={...${car(2, 0)},for:a}; b.for=a; return carWant(a,5,[a,b]); })()`), 5);
});
test('有車要倒出來：後面的車在外面等；後面排了一串也不會變成互相等', () => {
  const g = road(), pts = '[0,0,0,0,0,0,0].map(()=>[UP.x,UP.z-11]).concat([[UP.x+3.6,UP.z-14],[0,0]])', set = `SB.length=0; const c={...${car(.6, 0)},z:UP.z-11.8,ry:Math.PI/2,gate:true,i:6,pts:${pts}}, a=${car(8.5)}, b=${car(15, 0)}`;
  assert.equal(g.run(`(()=>{ ${set}; return carWant(a,5,[c,a]); })()`), 0, '停在它掃得到的範圍外面'); assert.equal(g.run(`(()=>{ ${set}; c.i=3; return carWant(a,5,[c,a]); })()`) > 0, true);
  const clear = far => g.run(`(()=>{ ${set}; a.sp=0; a.x=UP.x+7; b.x=UP.x+12; a.for=${far}; b.for=a; return carClear(c,[c,a,b]); })()`); assert.equal(clear('c'), true, '兩台都在等我'); assert.equal(clear('{men:[]}'), false);
  assert.ok(g.run(`(()=>{ ${set}; a.jam=19; return carWant(a,5,[c,a]); })()`) > 0, '等太久就不再等');
});
test('車正要從站口倒出來：要過那一條斑馬線的人先在路邊等；另一邊的照走', () => {
  const g = road(), stay = (side, i) => g.run(`(()=>{ const c={...${car(.6, 0)},z:UP.z-11.8,ry:Math.PI/2,gate:true,i:${i},pts:[0,0,0,0,0,0,0].map(()=>[UP.x,UP.z-11]).concat([[UP.x+3.6,UP.z-14],[0,0]])}; return swTraffic({R:swRoute([UP.x+${side}*4.4,UP.z-8],[UP.x+${side}*4.4,UP.z-24]),s:3.9},[c]); })()`);
  assert.equal(stay(1, 6), true); assert.equal(stay(-1, 6), false); assert.equal(stay(1, 3), false, '還沒要倒');
});
