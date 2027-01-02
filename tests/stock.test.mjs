/* 庫存與疲勞這類很多地方都會動到的數字：不管誰動的，都不能互相矛盾 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const odd = g => JSON.parse(g.run("JSON.stringify(DRUGS.filter(d=>d.counted&&d.book!==d.have||d.have<0||d.book<0).map(d=>[d.n,d.have,d.book]))"));
const open = seed => { const g = loadGame({ seed }); g.run('S.started=true; doStocktake()'); return g; };

test('冷鏈中斷報廢之後，帳面跟著減：不會寫「已核對」卻是舊的數字', () => {
  const g = open('ST1'); g.run("drugById.tt.have=drugById.tt.book=98; S.genOn=false; S.fridge=12; S.coldWarned=true; S.coldBreach=71; tickCold(.1)");
  assert.ok(g.run('drugById.tt.have') < 98); assert.deepEqual(odd(g), []);
});
test('空襲時管制藥品櫃沒鎖，少了的那一樣不再算核對過', () => {
  const g = open('ST2'); g.run('JOBS.length=0; S.pending.length=0; S.pending.push({at:S.t, raidLoss:true}); step(.01)');
  assert.ok(g.run("DRUGS.some(d=>d.st==='ctrl'&&d.have!==d.book)")); assert.deepEqual(odd(g), []);
});
test('點收寫的數量跟箱子裡不一樣，那一樣就要重新核對', () => {
  const g = open('ST3'); g.run("FLOW_AFTER.recv({k:'x',who:'蘇護理師',from:{where:'車'},ans:['ok'],rows:[{own:true,id:'acet',n:'x',q:50,err:'qty',got:{id:'acet',q:30}}]},['bad'])");
  assert.equal(g.run('drugById.acet.book-drugById.acet.have'), 20); assert.deepEqual(odd(g), []);
});
for (const [seed, skill] of [['INV2', .2], ['INV6', 1], ['INV10', .6]]) test(`玩完一整天（${seed}）：核對過的就真的一樣，疲勞、曝光、油都在範圍內，沒油不會有電`, () => {
  const g = loadGame({ seed }); g.run(`var WRONG=''; { const o=step; step=dt=>{ o(dt); if (WRONG) return;
    const d=DRUGS.find(d=>d.counted&&d.book!==d.have||!(d.have>=0)||!(d.book>=0)||d.have%1||d.book%1);
    if (d) WRONG=[Math.round(S.t),d.n,d.have,d.book].join(' '); else if (!(S.fatigue>=0&&S.fatigue<=100&&S.expo>=0&&S.expo<=100&&S.fuel>=0)||S.genOn&&!S.fuel) WRONG=[S.t,S.fatigue,S.expo,S.fuel,S.genOn].join(' '); }; }`);
  playShift(g, { seed, skill }); assert.equal(g.run('WRONG'), '');
});
test('排進待辦的每一種都有人接；認不得的直接報錯，不會被當成處方', () => {
  const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.js') ? [d + '/' + e.name] : []);
  const g = open('LT'), have = new Set(JSON.parse(g.run('JSON.stringify(Object.keys(LATER))'))); let n = 0;
  for (const f of walk('js')) for (const [, x] of readFileSync(f, 'utf8').matchAll(/S\.pending\.push\(\{((?!\.\.\.c).*)/g)) { n++;
    assert.ok([...x.matchAll(/(?:^|[,\s])(\w+)(?=\s*[:,}])/g)].some(m => have.has(m[1])), `${f}：${x.slice(0, 60)}`); }
  assert.ok(n > 30, `只找到 ${n} 處`);
  g.run('JOBS.length=0; S.pending.length=0; S.pending.push({at:0, nope:1})'); assert.throws(() => g.run('step(.01)'), /不認得的待辦/); assert.equal(g.run('S.pending.length'), 0);
});
test('夜裡的事照格子名字找，不照標題找：標題改字，夜裡用掉的藥不會算錯', () => {
  const run = (day, edit = '') => { const g = loadGame({ seed: 'NT', day }); g.run(`S.started=true; S.t=720; S.handover={orders:true}; ${edit} runNight('split',['ctrl'],null)`); return g.run('JSON.stringify([S.night.took,S.ctrlLedger.length])'); };
  for (const day of [5, 6]) assert.equal(run(day, "for (const k of ['med','ped']) NIGHT_CASES[k].forEach(c=>{ c.title='改過的標題'; });"), run(day));
  const g = open('NT2'); assert.equal(g.run("NIGHT_CASES.ctrl.filter(c=>/Diazepam/.test(c.title)).length"), 1, '不是止痛的那一題，標題裡有 Diazepam（nightDoses 靠它分辨）');
});
test('疲勞怎麼加都在 0～100；油用完發電機就停', () => {
  const g = open('TB'); g.run('tire(500)'); assert.equal(g.run('S.fatigue'), 100); g.run('tire(-500)'); assert.equal(g.run('S.fatigue'), 0);
  g.run('S.genOn=true; S.fuel=3; burn(5)'); assert.deepEqual([g.run('S.fuel'), g.run('S.genOn')], [0, false]);
});
test('庫存、疲勞、油一改，對應的畫面就會重畫，不必每個地方自己記得', () => {
  const g = open('DR'), on = (k, code) => g.run(`dirty.${k}=false; ${code}; dirty.${k}`);
  for (const c of ['stockIn(DRUGS[0],3)', 'stockOut(DRUGS[0],1)', 'stockLeak(DRUGS[0],1)', 'stockFix(DRUGS[0])', 'stockSet(DRUGS[0],5,5,true)']) assert.equal(on('stock', c), true, c);
  for (const c of ['tire(1)', 'burn(1)']) assert.equal(on('top', c), true, c);
});
test('遊戲邏輯不靠畫面檔也載得起來：狀態、重畫旗標、你站的位置都在 state.js', () => {
  const g = loadGame({ seed: 'UI0', until: 'js/game/stock.js' });
  assert.equal(g.run("stockIn(drugById.acet,5); tire(3); typeof dirty+typeof player+(typeof render3D)+(typeof openModal)"), 'objectobjectundefinedundefined');
});
test('管制藥不管怎麼拿都要登記：先給第一劑、改用替代品也一樣', () => {
  const rx = () => { const g = open('CT'); g.run("JOBS.length=0; pushJob({kind:'rx',pid:12,d:'mor',dose:'5 mg IV ×1',by:'張醫師',alt:'x',altD:'fent'}); var j=S.jobs.at(-1); S.sel=j.n; var until=()=>{ for(let i=0;i<4000&&S.task;i++) step(.05); }"); return g; };
  for (const act of ['doPartial(j)', "doSubstitute(j,'fent',true,'')"]) {
    let g = rx(); g.run(act + '; until()'); assert.equal(g.run('S.ctrlSkipped'), 1, act + '：沒登記要算'); assert.equal(g.run('S.ctrlLedger.length'), 0);
    g = rx(); g.run('j.ledger=true; ' + act + '; until()'); assert.equal(g.run('S.ctrlSkipped'), 0); assert.equal(g.run('S.ctrlLedger.length'), 1, act + '：登記了要在簿冊上');
    assert.equal(g.run('S.ctrlLedger[0].d'), g.run(`drugById['${act.includes('Sub') ? 'fent' : 'mor'}'].n`));
  }
});
test('期限到的時候你正在做：做完算做完，不會先記沒做、再記做了', () => {
  const g = open('DU'); g.run("JOBS.length=0; S.pending.length=0; S.nextTemp=9999; tickCold=()=>{}; S.fridge=5; queueTempRound(); var j=S.jobs.at(-1); j.wrote=5; j.due=S.t+1; S.sel=j.n");
  g.run("startWork('記錄冷藏溫度', T.temp, ()=>logTemp(j), j); for (let i=0;i<400&&S.task;i++) step(.05)");
  assert.equal(g.run('j.status'), 'done'); assert.deepEqual([g.run('S.comp.P5.good'), g.run('S.comp.P5.bad')], [1, 0]);
  g.run("queueTempRound(); var k=S.jobs.at(-1); k.due=S.t; tickRounds()"); assert.equal(g.run('k.status'), 'missed', '沒有人在做的照樣算錯過');
});
test('你和幫手同時去記冷藏溫度：先記完的算，不會算兩次', () => {
  const g = open('TW2'); g.run("JOBS.length=0; S.pending.length=0; S.nextTemp=9999; tickCold=()=>{}; S.fridge=5; queueTempRound(); var j=S.jobs.at(-1); j.wrote=5; S.sel=j.n; const P=player.pos; P[0]=-11.2; P[1]=-6.1; recordTemp(j); logTemp(j,'林小姐')");
  g.run('for (let i=0;i<400&&S.task;i++) step(.05)'); assert.deepEqual([g.run('S.comp.P5.good'), g.run('S.comp.P5.bad')], [1, 0]); assert.equal(g.run('S.tempLog.length'), 1);
});
test('上一版存檔裡標了已核對、數字卻不一樣的：讀回來要重新核對；自我檢查看得到', () => {
  const g = open('OLDV'); g.run('S.over=false; closeModal(false); S.t=60; drugById.tt.have=3; drugById.tt.book=90'); assert.match(g.run("selfCheck().join()"), /tt 標已核對/);
  g.run("S.task=null; if (!saveGame()) throw new Error('沒存到'); restoreSave(readSave())"); assert.equal(g.run('drugById.tt.counted'), false); assert.equal(g.run("selfCheck().join()"), '');
});
