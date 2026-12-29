/* 日子與戰局：依第幾天換題、停火日、空襲、夜裡怎麼過、值班日誌 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { playShift } from './lib/bot.mjs';
import { loadGame } from './lib/game.mjs';

const J = (g, x) => JSON.parse(g.run(`JSON.stringify(${x})`));

test('日子不同，來的事不同：前三天多外傷、後面多斷藥與感染；專屬題只在自己的日子出現；第四天不變', () => {
  const at = (since, seed) => { const g = loadGame({ seed }); g.run("S.r0=rng.at()"); g.run(`setWho({from:'second',also:'no',place:'town',since:'${since}'}); applyWho()`); assert.equal(g.run('rng.at()===S.r0'), true); return g; };
  const share = (g, w) => g.run(`(L=>L.filter(j=>fits('${w}',j)||j.day).length/L.length)(JOBS.filter(j=>j.kind==='rx'&&!j.stat))`), N = {};
  for (const s of ['d2', 'd4', 'd7', 'd12']) for (let i = 1; i <= 4; i++) { const g = at(s, 'PH-' + i), d = g.run('warDay()');
    assert.ok(g.run('JOBS.every(j=>inDays(j))'), s); const own = g.run('JOBS.filter(j=>j.day||j.stage).length'); assert.ok(s === 'd4' ? own === 0 : own >= 4, `${s} ${own}`);
    (N[s] ??= []).push([share(g, 'early'), share(g, 'late'), g.run("JOBS.filter(j=>j.kind==='rx').length"), g.run('Object.values(RX_STAT.by).reduce((a,b)=>a+b.ok+b.bad,0)===RX_STAT.total')]);
    const keys = J(g, "JOBS.filter(j=>['con','edu','ass','crowd'].includes(j.kind)).map(j=>j.kind+(j.q||j.topic||j.title))"); assert.equal(new Set(keys).size, keys.length, s + d); }
  const avg = (s, k) => N[s].reduce((a, r) => a + r[k], 0) / N[s].length; assert.ok(avg('d2', 0) > avg('d4', 0) + .1, JSON.stringify(N)); assert.ok(avg('d12', 1) > avg('d4', 1) + .1, JSON.stringify(N));
  assert.ok(Object.values(N).flat().every(r => r[3])); assert.equal(avg('d12', 2), avg('d4', 2));
});

test('停火日：每一輪都落在合理的範圍、會隨消息變動、最後兩天定案，估計越來越準', () => {
  const ends = [], moves = new Set();
  for (let i = 1; i <= 40; i++) { const g = loadGame({ seed: 'WAR-' + i }), W = J(g, 'Array.from({length:28},(_,i)=>warAt(i+1))'), k = W.findIndex(w => w.left <= 0) + 1;
    assert.ok(k >= 14 && k <= 28, `${i} ${k}`); assert.equal(W[k - 2].end, k); assert.equal(W[k - 2].left, 1); ends.push(k); W.slice(1, k - 2).forEach(w => { moves.add(w.moved); assert.ok(w.news); }); }
  assert.ok(new Set(ends).size >= 6, ends.join()); assert.ok(moves.has(1) && moves.has(-1) && moves.has(2)); const avg = ends.reduce((a, b) => a + b) / 40; assert.ok(avg > 15 && avg < 24, avg);
});

test('停火日當天：下午四點生效，天上安靜、沒有下一天；最後一頁照開局的背景收尾', () => {
  let day = 0, seed = 'PEACE-1'; { const g = loadGame({ seed }); day = g.run('(()=>{ let d=1; while(warAt(d).left>0) d++; return d; })()'); }
  const g = loadGame({ seed, day }), who = { from: 'er', also: 'no', place: 'front', family: 'lost', mind: 'promise', why: 'stuck' };
  g.run(`setWho(${JSON.stringify(who)}); openBrief()`); assert.match(g.run("$('sheet').innerHTML"), /今天下午四點停火/);
  playShift(g, { seed: 3, skill: .9, who }); assert.equal(g.run('S.peace'), true); assert.equal(g.run("S.jobs.filter(j=>j.stage==='peace').length"), 3); assert.equal(g.run('heatRate()'), 0);
  const h = g.run("$('sheet').innerHTML"); assert.match(h, /這一站開到了最後一天/); assert.match(h, /借別人的電話/); assert.ok(!/id="nextday"/.test(h)); assert.ok(!/undefined|NaN/.test(h));
  g.run('saveNextDay()'); assert.equal(g.run('readSave()'), null); assert.match(h, /你交出去/); assert.equal(g.run('soFar().days'), 1);
  g.run('CARRY={sum:{days:3,rx:100,stop:5,err:0,ask:9}}'); assert.equal(g.run('soFar().rx-S.dispensed'), 100); assert.equal(g.run('soFar().days'), 4); g.run('CARRY={}'); assert.equal(g.run('soFar().stop===S.blocked'), true);
  const b = loadGame({ seed, day: day - 1 }); b.run(`setWho(${JSON.stringify(who)}); openBrief()`); assert.match(b.run("$('sheet').innerHTML"), /明天下午四點生效/); b.run('S.t=700; stepWar()'); assert.ok(!b.run('S.peace'));
});

test('一天接一天：隔天不會又是同一批題目；搜刮品夜裡會用掉；油見底的早上會有人先送一桶', () => {
  let same = 0, all = 0;
  for (const seed of ['NX-1', 'NX-5', '自己取的種子']) { let prev = new Set(); for (let day = 4; day <= 11; day++) { const g = loadGame({ seed, day });
    g.run("setWho({from:'ward',also:'no',place:'town',since:'d7'}); DAY_SHIFT=3; applyWho()");
    const k = J(g, "JOBS.filter(j=>['rx','con','edu','ass','crowd'].includes(j.kind)).map(j=>j.kind+(j.kind==='rx'?j.pid+j.d+j.dose:(j.q||j.topic||j.title)))");
    if (prev.size) { same += k.filter(x => prev.has(x)).length; all += k.length; } prev = new Set(k); } }
  assert.ok(same / all < .15, `${same}/${all}`);
  const a = loadGame({ seed: 'NX-1' }); playShift(a, { seed: 2, skill: .9 }); a.run("Object.keys(OFFLIST).slice(0,60).forEach(id=>addOdd(id,10)); S.fuel=5; goNextDay()");
  const had = a.run('S.odd.length'), b = loadGame({ seed: 'NX-1', day: 5, storage: Object.fromEntries(a.store) }), left = b.run('S.odd.length');
  assert.ok(left < had * .95 && left > had * .55, `${had}→${left}`); assert.equal(b.run('S.oddUsed'), had - left);
  assert.ok(b.run('S.fuel') >= 45, b.run('S.fuel')); assert.equal(b.run('S.genOn'), true); b.run('openBrief()'); assert.match(b.run("$('sheet').innerHTML"), /夜裡用掉或讓人帶走/);
});

test('戰局：先運動戰、後僵持；空襲每天都有、只有密度和種類不同；非傳統武器只在僵持以後；停火以後天上沒有東西', () => {
  const c = { move: { jet: 0, drone: 0, n: 0 }, hold: { jet: 0, drone: 0, n: 0 } }, cbr = new Set();
  for (let i = 1; i <= 12; i++) for (const since of ['d2', 'd4', 'd7', 'd12']) { const g = loadGame({ seed: 'SKY-' + i }); g.run('S.r0=rng.at()'); g.run(`setWho({from:'ward',also:'no',place:'town',since:'${since}'}); applyWho()`);
    const st = g.run('warStage()'), sky = J(g, 'S.pending.filter(p=>p.sky).map(p=>p.sky)'); assert.equal(g.run('rng.at()===S.r0'), true); assert.ok(sky.length >= 3, since); sky.forEach(k => c[st][k]++); c[st].n++;
    const h = g.run('HOLD_FROM()'); assert.ok(h >= 6 && h <= 9); assert.equal(st, g.run('warDay()') < h ? 'move' : 'hold'); if (since === 'd2') assert.equal(st, 'move'); if (since === 'd12') assert.equal(st, 'hold');
    J(g, "JOBS.filter(j=>j.kind==='cbr').map(j=>j.id)").forEach(id => { if (st === 'move') assert.equal(id, 'cbr2'); else cbr.add(id); });
    g.run('S.expo=10; [0,1,2,3].forEach(i=>{ skyPass({sky:"jet",i}); skyPass({sky:"drone",i}); })'); assert.equal(g.run('S.expo'), 16); }
  assert.ok(c.move.jet > c.move.drone, JSON.stringify(c)); assert.ok(c.hold.drone > c.hold.jet * 2); assert.ok((c.hold.jet + c.hold.drone) / c.hold.n > (c.move.jet + c.move.drone) / c.move.n + 1); assert.ok(cbr.size >= 2, [...cbr].join());
});

test('戰局不同，站裡的人說的話不同；每一句只說一次，說完回到平常那幾句；沒選過身分的不受影響', () => {
  const g = loadGame({ seed: 'TALK-1' }); assert.equal(g.run("greetLine('周護理師',[])===GREETS['周護理師'][0]"), true); assert.equal(g.run("warLook('ramp')"), undefined);
  g.run("setWho({from:'ward',also:'no',place:'town',since:'d12'})"); const a = g.run("greetLine('周護理師',[])"); assert.match(a, /上面會停一台/); assert.equal(g.run(`greetLine('周護理師',[${JSON.stringify(a)}])===GREETS['周護理師'][0]`), true);
  g.run('S.peace=true'); assert.match(g.run("greetLine('站長',[])"), /明天照常開/); assert.match(g.run('warNight().join()'), /很安靜/);
  assert.equal(g.run("Object.values(WAR_SAY).every(o=>Object.keys(o).every(k=>k in GREETS))&&Object.values(WAR_LOOK).every(o=>Object.keys(o).every(k=>k in ZONE_LOOK))"), true);
  const L = J(g, 'Object.values(WAR_SAY).flatMap(o=>Object.values(o).flat())'); assert.equal(new Set(L).size, L.length);
});

test('昨晚怎麼睡，今天真的有差：累到封頂的人睡滿，早上不會還是六七十分', () => {
  const night = (mode, f) => { const g = loadGame({ seed: 'SLEEP' }); g.run('S.started=true; S.t=720; clockOut()'); g.run(`S.fatigue=${f}; S.handover={pack:true,orders:true,ctrl:true,note:'x'}; runNight('${mode}',[],null)`); return g.run('S.night.fatigue'); };
  const full = night('delegate', 100), part = night('split', 100), none = night('awake', 100); assert.ok(full <= 45 && full < part && part <= 60 && none === 100, [full, part, none].join());
  assert.ok(night('delegate', 50) <= 16);
});

test('交班時每種過夜方式都先寫出明早的疲勞，而且跟真的算出來的一樣', () => {
  const g = loadGame({ seed: 'NIGHTNUM' }); playShift(g, { seed: 2, skill: .9 }); g.run('S.fatigue=90; S.night=null; openHandover()');
  const html = g.run("$('sheet').innerHTML"); g.run("S.handover={pack:true,orders:true,ctrl:true,note:'x'}; runNight('delegate',[],null)");
  assert.ok(html.includes('明早疲勞約 ' + Math.round(g.run('S.night.fatigue'))), html.slice(900, 1800)); assert.match(html, /明早疲勞約 100：數藥台不幫你算/);
});

test('一路打到停火：早上的消息、夜裡的事、每個人的開場白，不會連兩天都一樣', () => {
  for (let i = 0; i < 25; i++) {
    const g = loadGame({ seed: 'SAY' + i + '-1' }); const L = JSON.parse(g.run('(()=>{ const o=[]; for(let d=2;warAt(d).left>1&&d<29;d++) o.push(warAt(d).news); return JSON.stringify(o); })()'));
    L.forEach((n, k) => assert.ok(k === 0 || n !== L[k - 1], `SAY${i} 第 ${k + 2} 天：${n}`)); assert.ok(new Set(L).size >= L.length * .7, L.join('|'));
  }
  const g = loadGame({ seed: 'SAYX' }); g.run('S.who={}'); const day = d => { g.run('DAY_SHIFT=' + d); return g.run("warNight()[1]+warLine1('張醫師',[])"); };
  assert.notEqual(day(0), day(1)); assert.notEqual(day(8), day(9));
});

test('第四天照原本的樣子；接續到第五、六天，開始混進跟戰局有關的幾題，件數不變', () => {
  const g = loadGame({ seed: 'MID-1' }); g.run("setWho({from:'ward',also:'no',place:'town',since:'d4'}); DAY_SHIFT=0; applyWho()");
  const own = 'JOBS.filter(j=>j.stage||j.day).length'; assert.equal(g.run(own), 0);
  const h = loadGame({ seed: 'MID-1' }); h.run('S.who=null; DAY_SHIFT=1; var n=JOBS.length; phaseJobs()'); assert.ok(h.run(own) >= 2, String(h.run(own))); assert.equal(h.run('JOBS.length'), h.run('n'));
  assert.equal(h.run("JOBS.filter(j=>j.stage).every(j=>j.stage==='move')"), true);
});

test('值班日誌：一天一行接續下去，舊存檔與壞掉的資料不會出錯，寫進畫面前跳脫', () => {
  const g = loadGame({ seed: 'DIARY-1' }); playShift(g, { seed: 1, skill: .9 }); assert.equal(g.run('diaryAll().length'), 1); assert.equal(g.run('diaryHtml()'), ''); g.run('goNextDay()');
  const h = loadGame({ seed: 'DIARY-1', day: 5, storage: Object.fromEntries(g.store) }); playShift(h, { seed: 2, skill: .9 });
  assert.equal(h.run('diaryAll().length'), 2); assert.equal(h.run('diaryAll()[0].rx'), g.run('S.dispensed')); assert.match(h.run("$('sheet').innerHTML"), /值班日誌（2 天）/);
  h.run("CARRY.diary=[{d:3,note:'<img src=x>',rx:'x'},{d:99,note:'a'},null,{note:1}]"); assert.equal(h.run('diaryAll().length'), 2); assert.doesNotMatch(h.run('diaryHtml()'), /<img|NaN|undefined/);
  h.run('delete CARRY.diary'); assert.equal(h.run('diaryAll().length'), 1);
});

test('接續的夜晚換情況：連續四晚不重複，判定跟第一晚一樣，沒有漏換的記號', () => {
  const seen = new Set();
  for (const day of [4, 5, 6, 7]) for (const [H, wake, mode] of [['pack:true,orders:true,ctrl:true', '["ctrl","ped"]', 'split'], ['pack:false,orders:false,ctrl:false', '[]', 'delegate'], ['pack:false,orders:false,ctrl:false', '[]', 'awake']]) {
    const g = loadGame({ seed: 'NC', day }); g.run(`S.started=true; S.t=720; clockOut(); S.genOn=true; S.fuel=200; S.fridge=4; S.handover={${H},note:''}; runNight('${mode}',${wake},null)`);
    const ev = J(g, 'S.night.ev'), txt = ev.map(e => e.title + e.txt).join(); assert.doesNotMatch(txt, /[@%]|undefined/);
    const bad = ev.filter(e => e.ok === 'bad').length; if (mode === 'split') assert.equal(bad, 0, txt); if (mode === 'delegate') { assert.ok(bad >= 3, txt); ev.slice(0, 3).forEach(e => seen.add(e.title)); }
    if (mode === 'awake') assert.doesNotMatch(txt, /被叫醒|回去睡|回床上/);
  }
  assert.ok(seen.size >= 10, [...seen].join());
  const g = loadGame({ seed: 'NC', day: 5 }); g.run("S.started=true; clockOut(); S.handover={pack:false,orders:false,ctrl:true,note:''}; var h={name:'小林',ta:'她',risky:[]}; runNight('delegate',[],{h,briefed:true})");
  assert.doesNotMatch(g.run('S.night.ev.map(e=>e.txt).join()'), /[@%]/); assert.ok(g.run('S.night.ev.some(e=>e.txt.includes(h.name))'));
});

test('來問事情的是站裡的人，催的時候不會說排隊民眾的話', () => {
  const g = loadGame({ seed: 'NAGS' }); g.run("S.started=true; $('modal').hidden=true; S.t=60"); g.run(`globalThis.OUTS=[]; say=(n,t)=>OUTS.push([n,t]);
    [...RAW_JOBS.filter(j=>j.kind==='con'),...EXTRA_CONSULTS,...PHASE_CON].slice(0,60).forEach(q=>{ const j=pushJob({...q,kind:'con'}); if (j) nag(j); });`);
  const out = J(g, 'OUTS'), staff = out.filter(([n]) => /師$|站長|^吳志工$|急救站/.test(n)), civ = out.filter(([n]) => /^一位/.test(n));
  assert.ok(staff.length > 20 && civ.length > 2, `${staff.length} ${civ.length}`);
  assert.deepEqual(staff.filter(([, t]) => /排錯地方|我媽|過號/.test(t)), []);
});

test('昨天沒處理好的事，隔天來問一次就好：再隔一天不會還說「昨天那張」', () => {
  const g = loadGame({ seed: 'K7QF2A-2', day: 5 }); g.run(`S.started=true; $('modal').hidden=true; S.t=30;
    CARRY={night:null,helpers:[],unresolved:[{pid:7,drug:'X'}]}; morningAfter(); S.pending.filter(x=>x.fu&&x.fu.j.prevDay).forEach(x=>spawnFollowUp(x.fu))`);
  assert.equal(g.run("S.jobs.filter(j=>j.kind==='fu').length"), 1);
  assert.equal(g.run('buildCarry().unresolved.length'), 0);
});

test('昨天領了七天份，今天不會又來領同一張；件數、開立者的帳都不變', () => {
  const start = store => { const g = loadGame({ seed: 'K7QF2A-2', day: 5, storage: store }); return g; };
  const first = loadGame({ seed: 'K7QF2A-2' }); first.run("setWho({from:'second',also:'no',place:'city',since:'d7'}); applyWho(); S.started=true");
  const probe = start({ ...Object.fromEntries(first.store) }); probe.run("setWho({from:'second',also:'no',place:'city',since:'d7'}); applyWho()");
  const due = J(probe, "JOBS.filter(j=>j.kind==='rx'&&!j.flag&&!j.stat&&!j.bag&&/×7 天份/.test(j.dose)).map(j=>[j.pid,j.d])"); assert.ok(due.length > 3, String(due.length));
  // 假裝昨天把這幾張都配掉了
  first.run(`${JSON.stringify(due)}.forEach(([p,d])=>{ const q=RAW_JOBS.filter(j=>j.kind==='rx').concat(RX_CLEAN,PHASE_RX).find(j=>j.pid===p&&j.d===d&&!j.flag); const j=pushJob({...q,by:'張醫師'}); j.status='done'; }); goNextDay()`);
  const g = start(Object.fromEntries(first.store)); g.run('applyWho()');
  const now = J(g, "JOBS.filter(j=>j.kind==='rx'&&!j.flag&&!j.stat&&!j.bag).map(j=>j.pid+'|'+j.d)"), key = new Set(due.map(([p, d]) => p + '|' + d));
  assert.deepEqual(now.filter(k => key.has(k)), []);
  first.run("{ const j=pushJob({...RX_CLEAN.concat(RAW_JOBS).find(j=>j.pid===35&&j.d==='tt'),by:'張醫師'}); j.status='done'; }"); assert.ok(first.run("gaveNow()['35|tt']>30"));
  assert.equal(g.run("JOBS.filter(j=>j.kind==='rx').length"), probe.run("JOBS.filter(j=>j.kind==='rx').length"));
  assert.equal(g.run('Object.values(RX_STAT.by).reduce((a,b)=>a+b.ok+b.bad,0)===RX_STAT.total'), true);
});

test('早上的簡圖跟說的一樣：登陸場的數目對得上，僵持以後線就不動了', () => {
  for (let i = 0; i < 8; i++) {
    const g = loadGame({ seed: 'MAP-' + i }), n = g.run('LANDINGS()'), html = since => { g.run(`setWho({from:'second',also:'no',place:'town',since:'${since}'})`); return g.run('warHtml()'); };
    const a = html('d2'), b = html('d12'); assert.equal((a.match(/<circle class="front/g) || []).length, n + 1); assert.match(a, n === 2 ? /兩個/ : /一個，/);
    assert.doesNotMatch(a, /front hold/); assert.match(b, /front hold/); assert.doesNotMatch(a + b, /NaN|undefined/);
    assert.equal(g.run('JSON.stringify([warMap(),(DAY_SHIFT++,warMap())])').includes('front hold'), true); assert.equal(g.run('(DAY_SHIFT++,warMap())'), g.run('(DAY_SHIFT++,warMap())'));
  }
});

test('接續以後走進同一個地方，看到的跟第一天、跟昨天都不一樣', () => {
  const look = day => { const g = loadGame({ seed: 'LK', day }); return J(g, "Object.fromEntries(Object.keys(ZONE_LOOK).map(z=>[z,zoneLook(z)]))"); };
  const [a, b, c] = [4, 5, 6].map(look); assert.deepEqual(a, J(loadGame({ seed: 'LK' }), 'ZONE_LOOK'));
  for (const z of ['pharm', 'tx1', 'obs', 'admin']) { assert.notDeepEqual(a[z], b[z]); assert.notDeepEqual(b[z], c[z]); assert.equal(b[z].length, 2); }
  assert.equal(loadGame({ seed: 'LK' }).run('Object.keys(DAY_LOOK).every(z=>z in ZONE_LOOK)'), true);
});

test('隔天同一個人打招呼，不會又從第一句開始', () => {
  const say = day => { const g = loadGame({ seed: 'GR', day }); g.run('S.started=true'); return ['周護理師', '吳志工', '郭醫師'].map(n => g.run(`greetLine('${n}',[])`)); };
  const [a, b, c] = [4, 5, 6].map(say); a.forEach((t, i) => { assert.ok(t && b[i] && c[i]); assert.notEqual(t, b[i]); assert.notEqual(b[i], c[i]); });
});

test('志工去的地方不會落在登陸場那一側，也不會疊在一起', () => {
  for (const place of ['rural', 'town', 'city', 'front']) for (let i = 0; i < 25; i++) {
    const g = loadGame({ seed: 'SP' + i }); g.run(`S.who={...(S.who||{}),place:'${place}'}`);
    const P = J(g, 'scoutSpots().map(scoutAt)');
    assert.ok(P.every(a => a.x <= 86), place + JSON.stringify(P));
    P.forEach((a, x) => P.slice(x + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 5, place + JSON.stringify([a, b]))));
  }
});

test('檢討報告不寫「天亮：未能安全處理」；早上說的件數跟真的一樣', () => {
  const g = loadGame({ seed: 'DAWN' }); g.run("S.started=true; runNight('delegate',[],null)");
  assert.ok(!/天亮：/.test(g.run('JSON.stringify(S.comp.P8)')));
  const ev = J(g, 'S.night.ev'), n = ev.filter(e => e.ok === 'bad' && e.title !== '天亮').length;
  assert.ok(n >= 2); assert.ok(ev.find(e => e.title === '天亮').txt.includes(`看見${'零一兩三四五六'[n]}件`), ev.find(e => e.title === '天亮').txt);
});

test('化災不會連兩天都來；僵持以後同一種至少隔五天才再遇到', () => {
  for (let i = 1; i <= 6; i++) {
    const at = []; for (let day = 4; day <= 20; day++) { const g = loadGame({ seed: `CB${i}QZR-1`, day }); g.run("setWho({from:'ward',also:'no',place:'town',since:'d4'}); applyWho(); drugById.atr.have=30; planSky()");
      const id = g.run("JOBS.filter(j=>j.kind==='cbr').map(j=>j.id).join()"); if (id) at.push([day, id, g.run('warStage()')]); }
    assert.ok(at.length >= 6, JSON.stringify(at));
    at.forEach((x, k) => { if (k) assert.ok(x[0] - at[k - 1][0] >= 2, JSON.stringify(at)); const b = at.slice(0, k).filter(y => y[1] === x[1] && y[2] === 'hold').pop(); if (b) assert.ok(x[0] - b[0] >= 5, JSON.stringify(at)); });
  }
});

test('接續以後，走動時遇到的事三天內不重複，第一天跟原本一樣', () => {
  const at = day => J(loadGame({ seed: 'EN', day }), "Object.keys(ZONE_LOOK).flatMap(z=>encPool(z).map(e=>e.t))");
  assert.equal(at(4).length, loadGame({ seed: 'EN' }).run('ENCOUNTERS.length'));
  const L = [5, 6, 7].map(at), all = L.flat(); assert.equal(new Set(all).size, all.length); L.forEach(x => assert.ok(x.length >= 10));
  assert.equal(loadGame({ seed: 'EN' }).run("DAY_ENC.every(e=>e.z in ZONE_LOOK && (!e.who || e.who==='家屬' || e.who in GREETS))"), true);
});

test('沒查證但最後婉拒的人，不會被記「未查驗即接受」；真的授權才記', () => {
  for (const [end, want] of [['helperDecline(j)', false], ["j.scope=['runner'];helperAuthorize(j)", true]]) {
    const g = loadGame({ seed: 'HV' }); g.run("S.started=true; var j={n:9,kind:'help',status:'new',stage:'verify',scope:[],h:{name:'王先生',skill:'志工',verify:'good',risky:[],ok:['runner'],stayMin:60}}; S.jobs.push(j); startWork=(t,m,f)=>f(); helperVerify(j,'fast')");
    g.run(end); assert.equal(/未查驗即接受/.test(g.run('JSON.stringify(S.comp.P10)')), want, end);
  }
});

test('分段睡：夜裡好幾件沒處理好，早上不會說「最接近正常的一晚」', () => {
  const g = loadGame({ seed: 'SPL' }); g.run("S.started=true; runNight('split',[],null)");
  const ev = J(g, 'S.night.ev'), n = ev.filter(e => e.ok === 'bad').length, t = ev.find(e => e.title === '天亮').txt;
  assert.ok(n > 1); assert.match(t, new RegExp(`夜裡有${'零一兩三四五六'[n]}件事沒有處理好`)); assert.doesNotMatch(t, /最接近正常/);
});

test('架上的 Atropine 不夠一次用的時候，不排神經性毒劑那一題', () => {
  let met = 0;
  for (let i = 0; i < 12; i++) for (const n of [0, 25]) {
    const g = loadGame({ seed: 'AT' + i, day: 13 }); g.run("setWho({from:'ward',also:'no',place:'town',since:'d4'}); applyWho()");
    g.run(`drugById.atr.have=${n}; planSky()`); const id = g.run("JOBS.filter(j=>j.kind==='cbr').map(j=>j.id).join()");
    if (n) met += id === 'cbr1'; else assert.notEqual(id, 'cbr1');
  }
  assert.ok(met > 0);
});

test('接續時，昨天歸零的藥夜裡會有人送來一點：最多四樣、量不多、帳面一樣，不含管制和冷藏', () => {
  const a = loadGame({ seed: 'AID' }); playShift(a, { seed: 1, skill: .9 }); a.run("DRUGS.forEach((d,i)=>{ if(i%2) d.have=d.book=0; }); goNextDay()");
  const b = loadGame({ seed: 'AID', day: 5, storage: Object.fromEntries(a.store) }), got = JSON.parse(b.run("JSON.stringify(S.nightAid.map(id=>{ const d=drugById[id]; return [d.st,d.have,d.book,d.q]; }))"));
  assert.equal(got.length, 4); got.forEach(([st, have, book, q]) => { assert.ok(st === 'rt'); assert.ok(have > 0 && have <= q * .15 + 10); assert.equal(have, book); });
  b.run('openBrief()'); assert.match(b.run("$('sheet').innerHTML"), /夜裡鄰站分過來一點/);
});
