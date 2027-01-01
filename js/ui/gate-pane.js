"use strict";
/* 還開著 STILL OPEN — 白天在車道口、在街上時右邊的面板。狀態在 S.gate */
function renderGate(){
  const D=gate(), G=guardOf(), up=D.up, s=D.said||(S.peace?{who:'',t:'守門的椅子還在，上面沒有人。'}:{who:G.n,t:gateShut()?G.shut:guardHi(G)});
  put('detail',`<div class="pane eve"><h2>${up?'地面層':'車道口'}</h2>
    <div class="sub">${clock(S.t)}　·　${up?`在外面 ${Math.round(D.min)} 分鐘　·　曝光 ${Math.round(S.expo)}`:S.peace?'沒有管制':`白天管制，${G.n}在這裡`}</div>
    <div class="note">${s.who?`<b>${s.who}</b><br>`:''}${s.t}</div>${up&&D.look&&s.t!==D.look?`<div class="note">${D.look}</div>`:''}
    ${up&&!S.peace&&!S.leave&&D.min>=DAY_CALL?'<div class="note warn">已經待很久了。再不下去，他們會上來帶你。</div>':''}
    <div class="acts">${gateActs().map(a=>`<button class="act" data-gate="${a.id}" ${a.off?'disabled':''}><span class="an">${a.n}${a.why?`<span class="aw">${a.why}</span>`:''}</span><span class="ac">${a.off?(a.id==='climb'?'現在不行':'做過了'):a.min===null?({leave:'離開',turn:'走回去'}[a.id]||'走回去'):minTag(a.min)}</span></button>`).join('')}</div>
    ${pending().length?`<p class="sm">佇列有 ${pending().length} 件在等。點一件工作，就會${up?'下來':'回去'}處理。</p>`:''}</div>`);
}
function bindGate(){
  $('detail').addEventListener('click',e=>{ const b=e.target.closest('[data-gate]'); if (!b || b.disabled) return; gateDo(b.dataset.gate); uiClock=-1e9; flushUI(); });
}
