"use strict";
/* 還開著 STILL OPEN — 休息日的畫面：早上那一頁，和右邊的面板。狀態在 S.off、S.restHere、S.restSaid（game/rest.js） */
function openRestDay(){
  openModal(`<h1>${dayName(DAY)}，你休息</h1><p class="kicker">${placeOf().n}急救站　·　代班藥師在調劑檯</p>
    <p class="mlede">${byDay(REST_MORNING)}</p>
    <h2>外面的消息</h2>${warHtml()}${worldHtml()}
    <div class="note">今天沒有工作單，也不評分。站裡可以隨便走：睡覺、吃飯、跟人說話，或上去看看。<b>時間只在你做事的時候往前走</b>，想早點結束這一天也可以。</div>
    <p class="sm">今早疲勞 ${Math.round(S.fatigue)}／100。${S.rest.left?`明天也是休息日。`:'明天早上，調劑檯交還給你。'}</p>
    <div class="btnrow"><button class="pbtn" id="start">開始這一天</button></div>`,
    ()=>{ $('start').onclick=()=>{ applyWho(); S.started=true; closeModal(false); restBegin(); }; });
}
/** 這一天還沒到 20:00 就想結束 */
function askRestEnd(){
  openModal(`<h1>今天就這樣過？</h1><p class="kicker">現在 ${clock(S.t)}　·　休息日</p>
    <p class="mlede">剩下的時間你會待在站裡，什麼都不做，一直到晚上。</p>
    <div class="btnrow"><button class="pbtn" id="keepon" data-esc>再走走</button><button class="gbtn" id="endnow">直接到晚上</button></div>`,
    ()=>{ $('keepon').onclick=()=>closeModal(); $('endnow').onclick=()=>{ closeModal(); restWait(true); }; });
}
function renderRest(){
  $('btn-aar').textContent='直接到晚上'; const at=S.restHere, G=S.restAt, s=S.restSaid, left=id=>restActs(id).filter(a=>!a.done).length;
  const row=a=>`<button class="act" data-rest="${a.id}" ${a.done?'disabled':''}><span class="an">${a.n}<span class="aw">${a.why}</span></span><span class="ac">${a.done?'做過了':minTag(a.min)}</span></button>`;
  put('detail',`<div class="pane eve"><h2>${G?`走到${EVE_AT[G.id]}`:at?EVE_AT[at]:'休息日'}</h2>
    <div class="sub">${clock(S.t)}　·　今天休息　·　疲勞 ${Math.round(S.fatigue)}</div>${s?`<div class="note">${s.t}</div>`:''}
    <div class="acts">${at?restActs(at).map(row).join(''):''}
      ${at==='ramp'?`<button class="act" data-rest-cmd="gate"><span class="an">跟守門的人說話<span class="aw">問問外面的事，或上去看看。</span></span><span class="ac">過去</span></button>`:''}
      <button class="act" data-rest-cmd="wait"><span class="an">待著，什麼都不做<span class="aw">讓時間過去。</span></span><span class="ac">${minTag(Math.min(T.restLong,Math.ceil(720-S.t)))}</span></button></div>
    <h3>走去</h3><div class="evego">${REST_AT.filter(id=>id!==at).map(id=>`<button class="gbtn" data-rest-go="${id}">${EVE_AT[id]}${left(id)?`<small>${left(id)} 件事</small>`:''}</button>`).join('')}</div>
    <p class="sm">走路不花時間，也可以自己用方向鍵走。時間只在你做事的時候往前走。</p>
    <div class="btnrow"><button class="gbtn" data-rest-cmd="end">今天就這樣過，直接到晚上</button></div></div>`);
}
function bindRest(){
  $('detail').addEventListener('click',e=>{ if (!offDay()) return; const b=e.target.closest('button'); if (!b || b.disabled) return; const d=b.dataset;
    if (d.restGo) restGo(d.restGo); else if (d.rest) restDo(d.rest); else if (d.restCmd==='gate') openGate(); else if (d.restCmd==='wait') restWait(false); else if (d.restCmd==='end') askRestEnd(); else return;
    uiClock=-1e9; flushUI(); });
}
