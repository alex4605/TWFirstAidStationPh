"use strict";
/* 還開著 STILL OPEN — 夜裡走動時右邊的面板：你在哪裡、這裡能做什麼、還能去哪裡。狀態都在 S.eve */
const minTag=m=>m?`${m} 分鐘`:'不花時間';
function eveCarPane(c){
  return `<h2>夜間運補</h2><div class="sub">${c.who}　·　車道口　·　${c.lit?'開著一盞燈':'沒有開燈'}</div>
    <div class="note">${c.lit?`看得清楚，一箱 ${T.eveLit} 分鐘。這盞燈會算在明天早上的曝光裡。`:`要用手摸、湊近看，一箱 ${T.eveDark} 分鐘。`}沒有數的，帳面照單子寫。</div>
    <div class="everows">${c.rows.map((r,i)=>{ const d=drugById[r.id], u=d.u;
      return `<div class="everow"><div><b>${d.n}</b><small>單子寫 ${r.n} ${u}</small></div>${r.seen
        ?`<span class="${r.real===r.n?'same':'diff'}">實際 ${r.real} ${u}${r.real===r.n?'':r.real<r.n?`，少 ${r.n-r.real}`:`，多 ${r.real-r.n}`}</span>`
        :`<button class="gbtn" data-eve-row="${i}" aria-label="數 ${d.n}">數一數</button>`}</div>`; }).join('')}</div>
    <div class="btnrow"><button class="pbtn" data-eve-cmd="sign">${c.rows.every(r=>r.seen)?'照實際數量簽收':'簽收'}</button>${c.lit?'':'<button class="gbtn" data-eve-cmd="lamp">開一盞燈</button>'}</div>`;
}
function eveCtrlPane(X){
  const d=X.L[X.i], five='<i></i>'.repeat(5), n=d.have;
  return `<h2>清點管制藥品</h2><div class="sub">第 ${X.i+1} 樣，一共 ${X.L.length} 樣</div>
    <div class="note"><b>${d.n}</b><br>簿冊寫 <b>${ctrlBook(d)}</b> ${d.u}。數數看，櫃子裡是不是一樣。</div>
    <div class="evecab" role="img" aria-label="櫃子裡有 ${n} ${d.u}">${Array.from({length:Math.ceil(n/5)},(_,i)=>`<span>${i<Math.floor(n/5)?five:'<i></i>'.repeat(n%5)}</span>`).join('')}</div>
    ${X.miss?'<div class="note warn">再數一次。一組是五個。</div>':''}
    <div class="btnrow"><button class="pbtn" data-eve-same="1">一樣</button><button class="gbtn" data-eve-same="0">不一樣，更正簿冊</button></div>`;
}
function renderEve(){
  const E=S.eve, c=E.car, at=E.here, left=eveBase()-E.min, tired=Math.round(fatigueAfter('delegate'));
  if (E.open==='car'){ put('detail',`<div class="pane eve">${eveCarPane(c)}</div>`); return; }
  if (E.open==='ctrl'){ put('detail',`<div class="pane eve">${eveCtrlPane(E.ctrl)}</div>`); return; }
  const acts=at?eveActs(at):[], todo=id=>eveActs(id).filter(a=>!a.done&&!['look','climb','watch','say0','say1','say2'].includes(a.id)).length;
  const said=E.said&&(E.said.t?`<div class="note"><b>${E.said.who}</b><br>${E.said.t}</div>`:`<div class="note">${E.said}</div>`)||'';
  put('detail',`<div class="pane eve"><h2>${E.go?`走到${EVE_AT[E.go.id]}`:at?EVE_AT[at]:'夜裡的急救站'}</h2>
    <div class="sub">${eveClock()}　·　${left>0?`還撐得住 ${left} 分鐘`:'已經超過該睡的時間'}</div>
    ${left<=0?`<div class="note warn">再做下去，每 10 分鐘，明早的疲勞多 ${10*EVE_LATE}。現在去睡滿，明早大約 ${tired}。</div>`:''}${said}
    ${c&&c.st==='here'&&at!=='ramp'?'<div class="note warn">運補的車在車道口等。</div>':''}
    <div class="acts">${acts.map(a=>`<button class="act" data-eve-do="${a.id}" ${a.done?'disabled':''}><span class="an">${a.n}${a.why?`<span class="aw">${a.why}</span>`:''}</span><span class="ac">${a.shut?'今晚不行':a.done?'做好了':minTag(a.min)}</span></button>`).join('')}
    ${at==='bed'?`<button class="act" data-eve-cmd="bed"><span class="an">躺下來，結束這一天<span class="aw">${S.rest?'有人代班，今晚沒有人會叫你。':'先決定今晚怎麼過，什麼事要叫你。'}</span></span><span class="ac">去睡</span></button>`:''}</div>
    ${S.leave?'</div>':`<h3>${E.up?'回到地下室':'走去'}</h3><div class="evego">${Object.keys(EVE_AT).filter(id=>id!==at&&id!=='up').map(id=>{ const n=id==='bed'?0:todo(id);
      return `<button class="gbtn" data-eve-go="${id}">${EVE_AT[id]}${n?`<small>${n} 件事</small>`:id==='bed'?'<small>去睡</small>':''}</button>`; }).join('')}</div>
    ${E.up&&!S.peace?`<p class="sm">在上面每做 10 分鐘的事，明天早上的曝光多 ${10*UP_HEAT}。</p>`:''}<p class="sm">走路不花時間，也可以自己用方向鍵走。</p></div>`}`);
}
function bindEve(){
  $('detail').addEventListener('click',e=>{ if (!eveOn()) return; const b=e.target.closest('button'); if (!b || b.disabled) return; const d=b.dataset;
    if (d.eveGo) eveGo(d.eveGo); else if (d.eveDo) eveDo(d.eveDo); else if (d.eveRow) eveCount(+d.eveRow); else if (d.eveSame) eveCtrl(d.eveSame==='1');
    else if (d.eveCmd==='lamp') eveLamp(); else if (d.eveCmd==='sign') eveCarDone(); else if (d.eveCmd==='bed') openHandover(); else return;
    uiClock=-1e9; flushUI(); });
}
