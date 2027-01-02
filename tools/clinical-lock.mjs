/* 臨床內容鎖。
   藥品、處方、正解與解說這些內容，要由藥師看過才能改。這裡把每一則內容各算一個指紋存起來；
   內容變了而沒有人核可，檢查就不會過，並且會列出是哪幾則變了。
   比對的是「內容」不是「檔案」：改註解、改排版、改程式碼都不會觸發。

   node tools/clinical-lock.mjs                              檢查
   node tools/clinical-lock.mjs --approve --by "審閱者"      審閱過了，記下新的指紋
   AI 不可以自行執行 --approve，要使用者看過變更清單並同意之後才可以。 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { loadGame, ROOT } from '../tests/lib/game.mjs';
import { SCENES, SCENES_UNTIL } from './clinical-scenes.mjs';

const LOCK = path.join(ROOT, 'docs/clinical-lock.json');
const g = loadGame({ until: 'js/data/cases-more.js' });
/* 函式也算內容（少數題目的後果寫成函式）；開場隨機抽出來的庫存數字不算 */
const late = loadGame({ until: SCENES_UNTIL });   // 排班那一支會把 JOBS 搬走重排，所以另外開一份
late.run(SCENES);
const morning = loadGame({ until: 'js/game/overnight.js' });
const get = (expr, from = g) => JSON.parse(from.run(`JSON.stringify(${expr}, (k,v)=>typeof v==='function'?String(v):v)`));
const RX = '(r=>{ const d=drugById[r.d], j={...r,drug:d}, v=d&&vialOf(j); return {...r, 換算數量: v?v.need+v.unit : d&&d.f==="口服"?sigOf(j).total+"顆":null}; })';

const BANKS = {
  藥品: ['DRUGS.map(({have,book,counted,...d})=>d)', d => d.n],
  病人: ['PATIENTS.map(({given,harm,educated,asked,...p})=>p)', p => p.nm],
  開立者: ['PRESCRIBERS', p => p.n], 退回理由: ['REASONS', r => r.n],
  固定處方: [`JOBS.filter(j=>j.kind==='rx').map${RX}`, r => `傷患${r.pid} ${r.d} ${r.dose}`],
  固定工作: [`JOBS.filter(j=>j.kind!=='rx')`, j => j.topic || j.title || j.q || j.id],
  處方題庫: [`[...RX_CLEAN,...RX_FLAGGED,...PHASE_RX].map${RX}`, r => `傷患${r.pid} ${r.d} ${r.dose}`],
  諮詢: ['[...EXTRA_CONSULTS,...RUMOURS,...PHASE_CON]', q => q.q], 衛教: ['[...EXTRA_EDU,...PHASE_EDU]', q => q.topic], 支援作業: ['[...ASSISTS,...PHASE_ASS,...EXTRA_ASSISTS]', q => q.title],
  化學事件: ['[CBRNE,...CBRNE_MORE]', q => q.title], 錯誤後續: ['Object.entries(FOLLOWUP).map(([id,x])=>({id,...x}))', q => q.id],
  語言不通: ['LANG_CASES', q => q.title || q.id], 現場秩序: ['[...CROWD_CASES,...PHASE_CROWD]', q => q.title], EMT協助: ['EMT_ASSIST', q => q.title],
  窗口一問: ['Object.entries(WINDOW_Q).flatMap(([id,L])=>[].concat(L).map(x=>({id,...x})))', q => `${q.id} ${q.q}`],
  物流: ['CONVOYS', q => q.f || q.title], 補給清單: ['ASK_ITEMS', q => q.n || q.id], 外來標示: ['FOREIGN_TAGS', q => q.b],
  搜刮藥品: ['[...SCAV_IN,...SCAV_SEP,...SCAV_NO]', q => q.name || JSON.stringify(q)],
  藥袋寫法: ['FLOW_BAGS', q => q[0]], 備出庫用量: ['FLOW_PACK', q => q.id],
  社區處方藥: ['SCAV_CHRONIC', q => q.n], 筆針與針頭: ['SCAV_PENS', q => q.n],
  非標準品項: ['Object.entries(OFFLIST).filter(([id])=>OFF_CASES[id]).map(([id,x])=>({id,...x,at:undefined,...OFF_CASES[id]}))', q => q.n],
  臨場調製: ['MIX_JOBS', q => q.title], 用法示範: ['DEMOS', q => q.n],
  幫手原型: ['ARCHETYPES', q => q.skill || q.id], 授權範圍: ['Object.entries(SCOPES).map(([id,x])=>({id,x}))', q => q.id],
  用藥頻率: ['[FREQ]', () => '每日次數'],
  慢性病藥袋: [`RX_BAGS.flatMap(({items,...b})=>items.map(it=>({...b,...it}))).map${RX}`, r => `傷患${r.pid} ${r.d} ${r.dose}`, late],
  接續的夜晚: ['Object.values(NIGHT_CASES).flat()', q => q.title],
  世局處方: [`WORLD_Q.filter(q=>q.kind==='rx').map${RX}`, r => `傷患${r.pid} ${r.d} ${r.dose}`], 世局題目: [`WORLD_Q.filter(q=>q.kind!=='rx')`, q => q.q || q.topic || q.title],
  世局突發: ['WORLD_EVT', q => q.title],
  世局事件: ['[...WORLD_EVENTS,...WORLD_ASK]', q => q.say || q.title], 世局箱子: ['Object.values(WORLD_BOX)', q => q.where],
  冷藏判定: ['Object.entries(COLD_SPOT).flatMap(([to,L])=>L.map(x=>({to,做法:COLD_CH[to],理由:COLD_WHY[to],...x})))', q => q.at, morning],
  夜班交接: ['EVENING_CARTS', q => q.title, late],
  碘片諮詢: ['JOBS.filter(j=>j.kind==="con"&&/碘/.test(j.q)).map(({who,role,q,ctx,opts})=>({who,role,q,ctx,opts}))', q => q.q, late],
  突發事件: ['SCENES.events', q => q.title, late], 用藥出事之後: ['SCENES.after', q => q.id, late],
};

const now = {};
for (const [bank, [expr, label, from]] of Object.entries(BANKS)) for (const x of get(expr, from)) {
  const base = `${bank}｜${String(label(x) ?? '').replace(/<[^>]+>/g, '').slice(0, 36)}`;
  let k = base; for (let i = 2; k in now; i++) k = `${base}（${i}）`;
  now[k] = createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 12);
}
const lock = fs.existsSync(LOCK) ? JSON.parse(fs.readFileSync(LOCK, 'utf8')) : { approvals: [], items: {} };
const diff = [
  ...Object.keys(now).filter(k => !(k in lock.items)).map(k => `＋新增　${k}`),
  ...Object.keys(now).filter(k => k in lock.items && lock.items[k] !== now[k]).map(k => `～修改　${k}`),
  ...Object.keys(lock.items).filter(k => !(k in now)).map(k => `－刪除　${k}`)];

const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
if (process.argv.includes('--approve')) {
  const by = arg('--by');
  if (!by) { console.error('請註明是誰審閱的：--by "審閱者"'); process.exit(2); }
  if (!diff.length) { console.log('內容沒有變動，不需要核可。'); process.exit(0); }
  lock.items = now;
  lock.approvals = [{ date: new Date().toISOString().slice(0, 10), by, changes: diff.length > 60 ? [`共 ${diff.length} 則`] : diff }, ...lock.approvals];
  fs.writeFileSync(LOCK, JSON.stringify(lock, null, 1) + '\n');
  console.log(`已記錄：${by} 核可 ${diff.length} 則變動。`);
} else if (diff.length) {
  console.error(`✖ 臨床內容有 ${diff.length} 則變動還沒有經過審閱：\n${diff.map(d => '  ' + d).join('\n')}
  請把這幾則的前後差異給使用者看。使用者確認藥師審過之後，才能執行：npm run clinical:approve -- --by "審閱者"`);
  process.exit(1);
} else console.log(`✔ 臨床內容（${Object.keys(now).length} 則，最近一次核可：${lock.approvals[0]?.by ?? '無'}）`);
