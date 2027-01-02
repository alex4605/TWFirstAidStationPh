"use strict";
/* 還開著 STILL OPEN — 自我檢查，和每天結束那一頁最底下的 Debug Report
   selfCheck 是「隨時都該成立的事」。遊戲進行中每隔一段時間查一次，不對就記下來、不打斷玩家；測試裡直接當成錯誤。
   Debug Report 只在這台裝置上，不會送出去；玩家要回報問題時自己複製。 */
const JOB_STATUS=['pending','done','returned','gone','missed'];
function selfCheck(){
  const bad=[], ok=(c,t)=>{ if (!c) bad.push(t); }, fin=Number.isFinite, ns=S.jobs.map(j=>j.n), has=new Set(ns);
  ok(has.size===ns.length,'工作編號重複');
  S.jobs.forEach(j=>{ ok(JOB_STATUS.includes(j.status),`${num(j)} 狀態「${j.status}」`); ok(j.kind in DETAIL && j.kind in KN,`${num(j)} 沒有面板「${j.kind}」`); ok(j.kind!=='rx'||j.pat&&j.drug,`${num(j)} 沒有病人或藥`); });
  ok(S.sel==null||has.has(S.sel),`選到不存在的工作 ${S.sel}`);
  ok(fin(S.t)&&S.t>=0&&S.t<=721,`時間 ${S.t}`); ok(fin(S.fatigue)&&S.fatigue>=0&&S.fatigue<=100,`疲勞 ${S.fatigue}`);
  ok(fin(S.fuel)&&S.fuel>=0,`油 ${S.fuel}`); ok(fin(S.fridge),`冰箱 ${S.fridge}`); ok(fin(S.expo),`曝光 ${S.expo}`);
  DRUGS.forEach(d=>ok(Number.isInteger(d.have)&&d.have>=0&&fin(d.book),`${d.id} 庫存 ${d.have}／帳面 ${d.book}`));
  DRUGS.forEach(d=>ok(!d.counted||d.book===d.have,`${d.id} 標已核對，帳面 ${d.book} 架上 ${d.have}`)); ok(S.jobs.every(j=>j.status==='pending'||fin(j.doneAt)),'做完的工作沒有時間');
  ok(S.pending.every(c=>Object.keys(c).some(k=>Object.hasOwn(LATER,k))),'認不得的待辦'); ok(!S.genOn||S.fuel>0,'沒有油，發電機還開著');
  for (let i=S.nextJob+1;i<JOBS.length;i++) if (JOBS[i].t<JOBS[i-1].t){ ok(false,`排程順序 ${i}`); break; }
  ok(!S.task||fin(S.task.remain)&&S.task.remain<=S.task.total+1e-6,'作業時間'); ok(player.pos.every(fin),'人不見了'); ok(!(S.peace&&S.left),'停火又離開');
  PATIENTS.forEach(p=>ok(p.given.every(g=>drugById[g.d]),`${p.nm} 拿過不存在的藥`));
  return bad;
}
const CHECK_EVERY=10;                                 // 遊戲裡幾分鐘查一次
let checkedAt=-1e9;
function selfWatch(){
  if (Math.abs(S.t-checkedAt)<CHECK_EVERY) return; checkedAt=S.t;
  const bad=selfCheck(); if (!bad.length) return;
  if (TROUBLE.strict) throw new Error('自我檢查：'+bad.slice(0,5).join('；'));
  bad.slice(0,3).forEach(x=>trouble('自我檢查',x));
}
/** 每一項 [名稱, 內容]：回報問題時用得到的，沒有玩家自己打的字 */
function debugRows(){
  const n=s=>S.jobs.filter(j=>j.status===s).length, bad=selfCheck(), fps=perf.fps?perf.fps.toFixed(0)+' fps':'沒有量到', c=renderer&&$('scene');
  return [['版本','v1.11'],['種子',`${SEED}　第 ${DAY} 天（顯示 ${dayName(DAY)}）`],['身分',`${me().from||'—'}／${me().place}／${[].concat(me().also||[]).join('+')}`],
    ['時間',`${clock(S.t)}${S.duty==='half'?'　兩個人':''}${S.handAt!=null?`　${clock(S.handAt)} 交棒`:''}${S.off?'　休息日':''}${S.left?'　離開':''}${S.peace?'　停火':''}`],
    ['工作',`${S.jobs.length} 件：${JOB_STATUS.map(s=>s+' '+n(s)).join('、')}；排程 ${S.nextJob}/${JOBS.length}`],
    ['數值',`疲勞 ${Math.round(S.fatigue)}　油 ${Math.round(S.fuel)}　冰箱 ${S.fridge.toFixed(1)}　曝光 ${Math.round(S.expo)}　錯誤 ${S.errors}`],
    ['畫面',c?`3D 開　${c.width}×${c.height}　畫質 ${SET.quality}（${perf.level}）　${fps}`:'3D 關'],['載入',BOOT.ms?`${(BOOT.ms/1000).toFixed(1)} 秒`:'—'],
    ['視窗',`${innerWidth}×${innerHeight}　@${devicePixelRatio}　${MOBILE()?'窄版':'寬版'}　存檔 ${storeOK?'可以':'不行'}`],['瀏覽器',navigator.userAgent],
    ['自我檢查',bad.length?bad.slice(0,8).join('；'):'都正常'],['錯誤',TROUBLE.seen.length?TROUBLE.seen.join('；'):'沒有']];
}
const debugText=()=>debugRows().map(([k,v])=>`${k}：${v}`).join('\n');
const debugHtml=()=>`<details class="dbg"><summary>Debug Report</summary><pre id="dbg-tx">${esc(debugText())}</pre><button class="sbtn" id="dbg-copy">複製</button><small>只在這台裝置上，不會送出去。</small></details>`;
document.addEventListener('click',e=>{ const b=e.target&&e.target.id==='dbg-copy'&&e.target; if (!b) return;
  const no=()=>{ b.textContent='請自己選取上面的字'; }; if (navigator.clipboard) navigator.clipboard.writeText($('dbg-tx').textContent).then(()=>{ b.textContent='已複製'; },no); else no(); });
