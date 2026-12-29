"use strict";
/* 還開著 STILL OPEN — 值班日誌
   每天下班記一行，跟著存檔接到下一天：哪一天、交出去幾份、那天發生什麼。
   只有接續過的人看得到（第一天只有一行，沒有什麼好翻的）；停火那天整份攤開。 */
const DIARY_MAX=40;
/** 今天值得記的事，最多兩件：先記大的 */
function dayNote(){
  const L=[], done=k=>S.jobs.filter(j=>j.kind===k && j.status==='done'), cbr=done('cbr')[0], scav=done('scav')[0];
  const hit=S.jobs.filter(j=>j.kind==='rx' && j.caught && j.pat);
  if (S.peace) L.push('下午四點停火。');
  if (S.strikes) L.push('配電室被打到，發電機停了。');
  if (cbr) L.push(`處理了${cbr.title}。`);
  if (S.turned) L.push(`有 ${S.turned} 趟車等不到天上安靜，沒有進來。`);
  if (hit.length){ const j=keyedPick(hit,'diary'); L.push(`攔下 ${j.pat.nm} 的 ${rxShort(j)}：${REASON_N[j.flag]}。`); }
  if (scav) L.push(`${scav.from.who}從${scav.from.where}帶回 ${scav.rows.length} 樣藥。`);
  return L.slice(0,2).join('')||'沒有發生什麼特別的事。';
}
const dayLine = () => ({d:warDay(), rx:S.dispensed, stop:S.blocked, err:S.errors, note:dayNote()});
/** 到今天為止的每一行。存檔可能是舊版的（沒有這一塊）或壞的：認得的才留 */
const diaryAll = () => (CARRY && Array.isArray(CARRY.diary) ? CARRY.diary : [])
  .filter(x=>x && Number.isFinite(x.d) && x.d<warDay() && typeof x.note==='string').concat(dayLine()).slice(-DIARY_MAX);
function diaryHtml(open){
  const L=diaryAll(); if (L.length<2) return '';
  const n=v=>Number.isFinite(v)?v:0;
  return `<details class="ver diary"${open?' open':''}><summary>值班日誌（${L.length} 天）</summary><ol>${L.map(x=>`<li><b>${dayName(x.d-DAY_SHIFT)}</b><span>${esc(x.note)}</span>
    <small>交出去 ${n(x.rx)} 份　攔下 ${n(x.stop)} 張${n(x.err)?`　<i>出錯 ${n(x.err)} 次</i>`:''}</small></li>`).join('')}</ol></details>`;
}
