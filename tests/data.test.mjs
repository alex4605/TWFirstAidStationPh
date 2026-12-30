/* 題庫的結構檢查：欄位有沒有缺、代號有沒有打錯、每一題有沒有正解。
   這裡只管「資料有沒有寫壞」，內容對不對要由藥師審。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const g = loadGame({ until: 'js/data/cases-more.js' });       // 只載資料，還沒被 scenario.js 編排過
const get = expr => JSON.parse(g.run(`JSON.stringify(${expr})`));
const DRUG = get('Object.keys(drugById)'), PID = get('Object.keys(patById)').map(Number);
const DOCS = get('Object.keys(DOC)'), REASON = get('Object.keys(REASON_N)'), ZONE = get('ZONES.map(z=>z.id)');
const STAFF = [...DOCS, '李護理師', '周護理師'];            // 護理師可以轉抄醫囑，但不在開立者的錯誤率表裡
const label = x => (x.q || x.topic || x.title || x.dose || x.name || JSON.stringify(x)).slice(0, 40);
const RX = get(`[...JOBS.filter(j=>j.kind==='rx'), ...RX_CLEAN, ...RX_FLAGGED, ...PHASE_RX, ...WORLD_Q.filter(q=>q.kind==='rx'), ...Object.values(FOLLOWUP).filter(j=>j.kind==='rx')]`);

/** 收集全部違規再一次報出來，不要改一個跑一次 */
const every = (list, fn) => { const bad = []; list.forEach(x => { const m = fn(x); if (m) bad.push(`${label(x)} → ${m}`); }); assert.deepEqual(bad, []); };
const has = (set, v) => set.includes(v);

test('藥品：代號不重複、必要欄位齊全、針劑都有一支的規格', () => {
  const D = get('DRUGS'); assert.equal(new Set(D.map(d => d.id)).size, D.length, '有重複的藥品代號');
  every(D, d => (!d.n || !d.cat || !d.f || !(d.q > 0)) && '缺欄位' || !has(get('Object.keys(CATS)'), d.cat) && `沒有分類 ${d.cat}`
    || !has(['rt', 'cold', 'ctrl'], d.st) && `st=${d.st}` || ['針劑', '霧化', '輸液'].includes(d.f) && !d.vial && 'VIAL 沒有規格');
  every(get('[...Object.keys(BLISTER),...Object.keys(VIAL)]').map(id => ({ name: id })), x => !has(DRUG, x.name) && '藥品表裡沒有');
});

test('處方：病人、藥品、開立者、退回理由的代號都存在', () => every(RX, r =>
  !has(PID, r.pid) && `沒有病人 ${r.pid}` || !has(DRUG, r.d) && `沒有藥品 ${r.d}` || !r.dose && '沒有用法'
  || r.by && !has(STAFF, r.by) && `沒有開立者 ${r.by}` || r.preferBy && !has(DOCS, r.preferBy) && `沒有開立者 ${r.preferBy}`
  || r.flag && !has(REASON, r.flag) && `沒有退回理由 ${r.flag}` || r.altD && !has(DRUG, r.altD) && `沒有替代藥品 ${r.altD}`));

test('有問題的處方：都寫了為什麼、該怎麼改', () =>
  every(RX.filter(r => r.flag), r => !r.why && '缺 why' || !r.alt && '缺 alt'));

test('處方的顆數、支數都算得出來，而且在合理範圍', () => {
  const n = get(`[...JOBS.filter(j=>j.kind==='rx'),...RX_CLEAN,...RX_FLAGGED,...PHASE_RX,...WORLD_Q.filter(q=>q.kind==='rx')].map(r=>{ const j={...r,drug:drugById[r.d]}, v=vialOf(j);
    return {dose:drugById[r.d].n+' '+r.dose, n: v?v.need : drugById[r.d].f==='口服' ? sigOf(j).total : 1}; })`);
  every(n, x => !(Number.isInteger(x.n) && x.n >= 1 && x.n <= 120) && `算出 ${x.n}`);
});

test('單選題：恰好一個 good、每個選項都有回饋、沒有重複選項', () => {
  const Q = get(`[...JOBS,...PHASE_CON,...EXTRA_CONSULTS,...EXTRA_ASSISTS,...ASSISTS,...EMT_ASSIST,...Object.values(FOLLOWUP),...Object.values(WINDOW_Q).flat(),
    ...CBRNE.steps,...CBRNE_MORE.flatMap(c=>c.steps),...RUMOURS].filter(x=>x.opts)`);
  assert.ok(Q.length > 40);
  every(Q, q => q.opts.filter(o => o.v === 'good').length !== 1 && `good 有 ${q.opts.filter(o => o.v === 'good').length} 個`
    || q.opts.some(o => !['good', 'mid', 'bad'].includes(o.v)) && '選項的 v 寫錯' || q.opts.some(o => !o.t || !o.fb) && '選項缺文字或回饋'
    || new Set(q.opts.map(o => o.t)).size !== q.opts.length && '選項重複');
});

test('複選題：need 達得到、至少有一個錯的選項', () => {
  const Q = get('[...JOBS,...PHASE_CON,...PHASE_EDU,...PHASE_CROWD,...PHASE_ASS,...EXTRA_EDU,...LANG_CASES,...CROWD_CASES,...EVENING_CARTS].filter(x=>x.pts)');
  assert.ok(Q.length > 15);
  every(Q, q => !(q.need >= 1 && q.need <= q.pts.filter(p => p.ok).length) && `need=${q.need}，正解只有 ${q.pts.filter(p => p.ok).length} 個`
    || !q.pts.some(p => p.ok === false) && '沒有錯的選項' || q.pts.some(p => !p.t || typeof p.ok !== 'boolean') && '選項缺文字或 ok');
});

test('各題提到的病人與地點都存在', () => every(
  get('[...JOBS,...PHASE_CON,...PHASE_EDU,...PHASE_CROWD,...PHASE_ASS,...EXTRA_EDU,...EXTRA_CONSULTS,...LANG_CASES,...CROWD_CASES,...EMT_ASSIST,...ASSISTS,...EXTRA_ASSISTS]'),
  x => x.pid != null && !has(PID, x.pid) && `沒有病人 ${x.pid}` || x.zone && !has(ZONE, x.zone) && `沒有地點 ${x.zone}`));

test('窗口一問、補給清單、搜刮藥品對應得到藥品', () => {
  every(get('Object.keys(WINDOW_Q)').map(name => ({ name })), x => !has(DRUG, x.name) && '沒有這個藥品');
  every(get('ASK_ITEMS.map(x=>({name:x.id}))'), x => !x.name.startsWith('_') && !has(DRUG, x.name) && '沒有這個藥品');
  every(get('[...SCAV_IN,...SCAV_SEP,...SCAV_NO]'), x => ['like', 'target', 'd'].some(k => x[k] && !has(DRUG, x[k])) && '沒有這個藥品');
});

test('沒有寫到一半的內容', () => {
  const all = g.run(`JSON.stringify([DRUGS,PATIENTS,PRESCRIBERS,REASONS,JOBS,RX_CLEAN,RX_FLAGGED,PHASE_RX,PHASE_CON,PHASE_EDU,PHASE_CROWD,PHASE_ASS,EXTRA_CONSULTS,EXTRA_EDU,EXTRA_ASSISTS,
    ASSISTS,CBRNE,CBRNE_MORE,RUMOURS,EVENING_CARTS,FOLLOWUP,WINDOW_Q,LANG_CASES,CROWD_CASES,EMT_ASSIST,CONVOYS,SCAV_IN,SCAV_SEP,SCAV_NO])`);
  assert.deepEqual(all.match(/.{0,20}(TODO|FIXME|待補(?!給)|待確認|lorem|\$\{|undefined).{0,20}/gi) || [], []);
});
