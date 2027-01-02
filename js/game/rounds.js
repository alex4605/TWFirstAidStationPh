"use strict";
/* 還開著 STILL OPEN — 問病人、走出藥局
   藥局紀錄上只有已知的事；其餘要開口問。
   有些事一定要走出去做：高警訊藥品的床邊核對、冷藏溫度的定時紀錄、留觀床邊的用藥指導。
   走路要時間，而你不在調劑檯前的時候，佇列會在背後長高。 */

/* ---------- 問病人 ---------- */
function askPatient(p){
  startWork(`詢問${p.child?'家屬':'病人'}：${p.nm}`, T.askPt, ()=>{
    p.asked=true;
    if (p.ask.length) p.ask.forEach(t=>log(`${p.nm}：${t}`,'l-key'));
    else log(`${p.nm}：沒有其他在吃的藥，也沒有特別要說的。`);
    dirty.detail=true;
  });
}

/* ---------- 走路 ---------- */
// 地下室裡走一趟：繞過擔架、柱子與排隊的人。約 7 個單位一分鐘，最少一分鐘
const SPOT = {
  pharm:[BENCH[0],BENCH[1]+2.5], fridge:[FRIDGE[0]+1.2,FRIDGE[1]],
  // 這幾區的正中央是床、柱子或桌子：站在旁邊
  admin:[-9.3,-5.3], tx1:[-6.9,-.6], tx2:[-6.0,3.2], pub:[2.4,-.2], iso:[5.5,-5.4],
};
const spotOf = id => SPOT[id] || zc(zoneById[id]);
const placeName = id => id==='fridge' ? '冷藏庫' : id==='pharm' ? '調劑檯' : zoneById[id].name;
function walkMins(to){ const d=Math.hypot(to[0]-player.pos[0], to[1]-player.pos[1]); return Math.max(1, Math.round(d/T.pace)); }
const atPlace = id => id==='fridge'
  ? Math.hypot(player.pos[0]-SPOT.fridge[0], player.pos[1]-SPOT.fridge[1])<3.2
  : inZone(player.pos, id);
const ARRIVE={pharm:Math.PI, fridge:-Math.PI/2, bed:-Math.PI/2};       // 到了要面向哪裡：藥架、冷藏庫的溫度計
function goTo(id, then){
  if (S.over){ eveGo(id); return; }                    // 下班以後走路不算工作
  if (offDay()){ restGo(id==='fridge'?'pharm':id); return; }      // 休息日：走路不花時間
  dayDown();
  if (atPlace(id)){ if (then) then(); return; }
  const to=spotOf(id), from=player.pos.slice(), m=walkMins(to);
  player.face=null;                                    // 手動走的方向不要留著
  startWork(`走到${placeName(id)}`, m, ()=>{ player.pos=to.slice(); if (ARRIVE[id]!=null) player.yaw=ARRIVE[id]; dirty.detail=true; if (then) then(); });
  S.task.walk={from, to};
}
/* 3D：走路的那幾分鐘，人真的在走 */
function walkStep(){
  const w=S.task && S.task.walk; if (!w) return;
  const k=Math.max(0,Math.min(1,1-S.task.remain/S.task.total));
  player.pos=[w.from[0]+(w.to[0]-w.from[0])*k, w.from[1]+(w.to[1]-w.from[1])*k];
  player.yaw=Math.atan2(w.to[0]-w.from[0], w.to[1]-w.from[1]);
}
const walkBtn = (id, label) => `<button class="act" data-walk="${id}"><span class="an">${label||'走到'+placeName(id)}
  <span class="aw">約 ${walkMins(spotOf(id))} 分鐘・離開調劑檯，這段時間不能調劑</span></span><span class="ac">前往</span></button>`;

/* ---------- 床邊核對 ---------- */
// 高警訊藥品：配出去之後，在床邊和護理師一起再核對一次（也是管制藥品的雙人核對）
const HIGH_ALERT = ['ins','cacl','mgso4','amio','nabic','d50','mor','fent','mida','diaz','prop'];
function needsBedside(j){ return HIGH_ALERT.includes(j.drug.id) && zoneOfPat(j.pat)!=='pub' && !(j.ctrl && j.dual); }
function queueBedside(j){
  const z=zoneOfPat(j.pat);
  pushJob({kind:'walk', sub:'bed', t:S.t, src:j, zone:z, due:S.t+25,
    title:`床邊核對：${j.pat.nm} ${drugShort(j.drug)}`, who:pick(NURSES)});
}
/* ---------- 冷藏溫度 ---------- */
// 每兩小時要有人到冷藏庫前看溫度計、寫進紀錄表。面板上的數字是電子讀數；紀錄表是你的責任
function queueTempRound(){
  pushJob({kind:'walk', sub:'temp', t:S.t, zone:'fridge', due:S.t+40,
    title:'冷藏溫度記錄', who:'冷藏溫度紀錄表'});
}
function tickRounds(){
  if (S.t >= (S.nextTemp||120)){ S.nextTemp=(S.nextTemp||120)+120; if (S.t<700){ if (mateTemp()) log('同事去冷藏庫記了溫度。'); else queueTempRound(); } }
  for (const j of S.jobs){
    if (j.kind!=='walk' || j.status!=='pending' || S.t<j.due || beingDone(j)) continue;      // 正在做的，等做完再算
    endJob(j,'missed');
    if (j.sub==='bed'){
      const s=j.src;
      mark(s.ctrl?'P3':'P2', false, `#${num(s)} ${drugShort(s.drug)}：給藥前沒有床邊核對${s.ctrl?'（雙人核對缺一人）':''}`);
      log(`${j.who} 沒等到你，自己給了 #${num(s)} ${drugShort(s.drug)}。床邊沒有第二個人核對。`,'l-warn');
    } else {
      mark('P5', false, `${clock(j.issued)} 那一次冷藏溫度沒有記錄`);
      log('冷藏溫度紀錄表空了一格。','l-warn');
    }
    dirty.q=dirty.detail=true;
  }
}
/** 自己去記。幫手可能也正在記，先寫完的算 */
function recordTemp(j){
  if (j.wrote==null) return;
  startWork('記錄冷藏溫度', T.temp, ()=>{ if (j.status==='pending') logTemp(j); else log(`${j.byHelper||'有人'}已經記過了，這一格不用再寫。`); }, j);
}
/** 冷藏溫度寫進紀錄表。by：幫手代記時是誰；自己記的，寫的是你從溫度計上讀到的 */
function logTemp(j, by){
  const v=by||j.wrote==null?S.fridge:j.wrote, ok=!!by||thermoRight(v,S.fridge);      // 幫手照溫度計寫，不會寫錯；溫度計只到 14℃，不能拿它來判
  endJob(j); j.real=S.fridge; if (by) j.byHelper=by; (S.tempLog=S.tempLog||[]).push({t:clock(S.t), v});
  if (ok) mark('P5', true, `${clock(S.t)} 記錄冷藏溫度 ${v.toFixed(1)}℃${by?`（${by}代記）`:''}`);
  else mark('P5', false, `${clock(S.t)} 冷藏溫度寫成 ${v.toFixed(1)}℃，溫度計上是 ${S.fridge.toFixed(1)}℃`);
  log(`${by?by+'：':''}冷藏庫 ${v.toFixed(1)}℃，已寫進紀錄表。${ok?'':`跟溫度計（${S.fridge.toFixed(1)}℃）對不上。`}${S.fridge>8?'超出 2–8℃！':''}`, !ok||S.fridge>8?'l-bad':'l-cold');
  dirty.q=dirty.detail=true;
}
/** 床邊核對。say：你說哪一行對不上（ok 是都對） */
function doBedCheck(j, say){
  const c=bedCheck(j), s=j.src, k=s.ctrl?'P3':'P2', it=`#${num(s)} ${drugShort(s.drug)}`;
  startWork(`床邊核對：${s.pat.nm}`, T.bed, ()=>{
    endJob(j); j.said=say;
    if (s.ctrl){ s.dual=true; const e=S.ctrlLedger.find(x=>x.p===s.pat.nm && x.d===s.drug.n && !x.dual); if (e) e.dual=true; }
    if (say===(c.bad||'ok')){ mark(k, true, `${it}：${s.ctrl?'床邊雙人核對':'高警訊藥品床邊核對'}${c.bad?`，攔下${c.row[c.bad][0]}對不上的藥袋`:''}`);
      log(c.bad?`※ 床邊核對攔下一袋：#${num(s)} 的${c.row[c.bad][0]}對不上。換回正確的那一袋，再給。`:`和 ${j.who} 在床邊核對 #${num(s)}：病人、藥名、劑量、途徑、時間。`,'l-ok'); }
    else if (c.bad){ mark(k, false, `${it}：床邊核對沒有看出${c.row[c.bad][0]}對不上`); log(`※ #${num(s)} 的${c.row[c.bad][0]}對不上，你沒有看出來。${j.who} 給藥前又看了一眼，擋了下來。`,'l-bad'); }
    else { mark(k, false, `${it}：藥袋是對的，床邊核對時看錯，耽誤了給藥`); log(`#${num(s)} 的藥袋其實是對的。重看了一次才給。`,'l-warn'); }
  }, j);
}
function renderWalk(j){
  const here=atPlace(j.zone), left=Math.max(0,Math.round(j.due-S.t));
  const s=j.src;
  let h=`<div class="pane"><h2>${j.title}</h2>
    <div class="sub">${placeName(j.zone)}　·　${clock(j.issued)}${j.status==='pending'?`　·　還有 ${left} 分鐘`:''}</div>`;
  const bed=j.sub==='bed';
  if (bed) h+=`<div class="note">高警訊藥品配出去之後，要在床邊和給藥的護理師一起再核對一次${s.ctrl?'——這也是管制藥品的<b>雙人核對</b>':''}。
      ${j.who} 會等你 ${left} 分鐘；等不到，就會自己給。</div>`;
  else h+=`${!fresh('walk')?'':`<div class="note cold">冷藏溫度要每兩小時有人到冷藏庫前看溫度計、寫進紀錄表。
      面板上的數字是電子讀數；紀錄表上的那一格，是之後所有人判斷這批藥能不能用的依據。</div>`}
    ${S.tempLog&&S.tempLog.length?`<div class="note">已記錄：${S.tempLog.map(x=>x.t+' '+x.v.toFixed(1)+'℃').join('、')}</div>`:''}
    ${j.status==='pending'&&!here&&!S.helpers.some(r=>r.active&&r.scope.includes('record'))?'<div class="note">走不開的話，授權「紀錄與文書」的幫手會替你去看。</div>':''}`;
  if (j.status!=='pending'){
    const c=j.chk, off=j.said&&j.said!==(c.bad||'ok'), wrong=!bed&&j.wrote!=null&&!thermoRight(j.wrote,j.real);
    h+=`<div class="note ${j.status==='done'&&!off&&!wrong?'ok':'warn'}">${j.status!=='done'?'沒有做到——時間過了。':j.byHelper?j.byHelper+' 已經記好了。'
      :wrong?`你寫 ${j.wrote.toFixed(1)}℃，溫度計上是 ${j.real.toFixed(1)}℃。寫錯的紀錄，之後的人會照著它判斷這批藥。`
      :!j.said?'已完成。':!c.bad?(off?'三樣其實都對得上。看錯了，多花了一次時間。':'三樣都對得上，藥給了。')
      :`${off?'你沒有看出來':'攔下來了'}：${c.row[c.bad][0]}應該是「${c.row[c.bad][1]}」，藥袋上是「${c.bag[c.bad]}」。`}</div></div>`;
    put('detail',h); return;
  }
  if (here) h+=bed?bedHtml(j):thermoHtml(j);
  h+=`<div class="acts">${!here?walkBtn(j.zone):bed?'':`<button class="act" data-cmd="tempgo" ${j.wrote==null?'disabled':''}><span class="an">${j.wrote==null?'先讀溫度計':`把 ${j.wrote.toFixed(1)}℃ 寫進紀錄表`}
        <span class="aw">${T.temp} 分鐘</span></span><span class="ac">簽名</span></button>`}
    ${here?walkBtn('pharm','走回調劑檯'):''}</div></div>`;
  if (put('detail',h)){
    if (!here) return;
    if (bed) $('detail').querySelectorAll('[data-bed]').forEach(b=>b.onclick=()=>doBedCheck(j,b.dataset.bed));
    else { bindThermo(j); $('detail').querySelector('[data-cmd="tempgo"]').onclick=()=>{ recordTemp(j); }; }
  }
}
/* 留觀與診療區的病人：用藥指導要走到床邊做 */
function eduPlace(j){ const z=zoneOfPat(j.pat); return z==='pub' ? null : z; }
