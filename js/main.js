"use strict";
/* 還開著 STILL OPEN — 對話框、版面、事件繫結與啟動 */

/* ---------- 14. 對話框與繫結 ---------- */
/** look：這個對話框長什麼樣（menu、pause、set、review；一般的不給） */
function openModal(html,mount,look){
  const first=$('modal').hidden;
  $('sheet').className='sheet'; $('modal').className='modal '+(look||'');
  $('sheet').innerHTML=html; $('modal').hidden=false; modalAt=performance.now();
  endSkip();
  if (first){ S.wasRunning=S.running; S.running=false; syncSpeed(); }      // 從一個對話框換到另一個（選單→設定）：記得的是最前面那一次
  stageOnly(!S.started);
  if (mount) mount();
  // 背後的畫面在對話框開著時不能被 Tab 走到；關掉之後焦點回到原本的地方
  const sh=$('sheet'), h=sh.querySelector('h1');
  if (!$('app').inert){ modalFrom=document.activeElement; $('app').inert=true; }
  if (h) sh.setAttribute('aria-label',h.textContent);
  sh.scrollTop=0; sh.focus({preventScroll:true});
}
/** 還沒開始值班：整個畫面都是站內場景，面板先不出現 */
function stageOnly(on){
  if (document.body.classList.contains('inmenu')===on) return;
  document.body.classList.toggle('inmenu',on);
  onResize();
}
let modalFrom=null, modalAt=-1e9;
/** 對話框會自己跳出來，也會一個接一個。剛出現的 0.4 秒內不收點擊：那一下是要點別的東西，或是連點的第二下。
    看的是手指按下的時間，不是程式處理到的時間，慢的機器才不會漏掉 */
function tooSoon(e){ if (S.t>0 && e.isTrusted && e.timeStamp-modalAt<400){ e.preventDefault(); e.stopImmediatePropagation(); } }
function closeModal(resume){
  $('modal').hidden=true; $('app').inert=false; stageOnly(!S.started);
  if (modalFrom && modalFrom.isConnected) modalFrom.focus({preventScroll:true});
  if (resume!==false && S.wasRunning && !S.over) S.running=true;
  syncSpeed();
  if (S.modalQ.length) S.modalQ.shift()();      // 還有人在排隊
}
function syncSpeed(){
  const map={sp0:0,sp1:1,sp2:2,sp4:4,sp8:8};
  for (const id in map) $(id).setAttribute('aria-pressed',
    (S.running?(S.speed===map[id]&&map[id]!==0):id==='sp0')?'true':'false');
}
/** 沒事的時候快轉到有人來。S.skip 記著原本的速度；一有工作、對話框，或玩家自己改了速度，就停 */
function skipAhead(){ if (S.over || S.off || S.task || (pending().length && !TURN())) return; const was=S.speed||1; setSpeed(8); S.skip=was; S.skipTo=pending().length?S.t+T.waitUp:0; dirty.detail=true; }
function endSkip(){ if (!S.skip) return; S.speed=S.skip; S.skip=null; S.skipTo=0; syncSpeed(); dirty.detail=true; }
function setSpeed(v){ S.skip=null; S.skipTo=0; if(v===0) S.running=false; else { S.speed=v; if(!S.over) S.running=true; } syncSpeed(); }
/* 版面斷點：由 layoutClass() 實際量出來，不靠 media query——
   宿主給的版面視窗寬度可能跟螢幕差好幾倍，media query 會整個不成立。 */
const MOBILE = ()=>document.documentElement.classList.contains('narrow');
function layoutClass(){
  const de=document.documentElement;
  const vw = de.clientWidth || window.innerWidth || 0;
  const sw = (window.screen && window.screen.width) || 0;
  const coarse = (window.matchMedia && (matchMedia('(hover:none)').matches
    || matchMedia('(pointer:coarse)').matches)) || ('ontouchstart' in window);
  // 版面視窗比實際螢幕寬 1.6 倍以上，表示宿主沒有套 viewport——以螢幕寬度為準
  let w = vw;
  if (coarse && sw>0 && vw>0 && vw/sw>=1.6) w = sw;
  if (!w) w = 1200;
  const narrow = w<=960;
  const was = de.className;
  de.classList.toggle('narrow', narrow);
  de.classList.toggle('tiny', narrow && w<=430);
  de.classList.toggle('land', narrow && (de.clientHeight||0) < vw);
  // 手機橫著拿：高度放不下上下兩塊，改成左右並排。直拿時鍵盤彈出來也會變矮，所以要夠寬才算
  de.classList.toggle('short', narrow && w>=560 && (de.clientHeight||0)<520);
  de.classList.toggle('low', narrow && (de.clientHeight||0)<740);
  // 筆電寬度（1280–1560）：頂列會擠成兩行，把次要的字收起來
  de.classList.toggle('compact', !narrow && w<1560);
  // 平板橫放：藥品架先收起來，要看的時候再打開（剛變窄的那一次才收，不跟使用者搶）
  const tight = !narrow && w<1180;
  if (tight && !/\btight\b/.test(was)) setShelf(true);
  de.classList.toggle('tight', tight);
  return de.className!==was;
}
function setShelf(closed){
  shelfUI.collapsed=closed;
  $('stock').classList.toggle('closed',closed);
  $('stock-rail').setAttribute('aria-expanded',closed?'false':'true');
}
function setTab(t){
  document.body.dataset.tab=t;
  document.querySelectorAll('#tabs button').forEach(b=>
    b.setAttribute('aria-pressed', b.dataset.tab===t?'true':'false'));
  if (t==='log') $('log').scrollTop=1e9;      // 橫拿時紀錄平常收著，打開要停在最新的一筆
  onResize();
}
function renderTabs(){
  const p=pending().length;
  const w=$('tb-work'); if (w) w.textContent=p||'';
  const st=$('tb-stock');
  if (st){ const out=DRUGS.filter(d=>seenQty(d)<=0).length;
    st.textContent=out?out:''; st.style.color=out?'var(--bad-tx)':''; }
  document.body.classList.toggle('busy', !!S.task);
}
/** 頂列的按鈕 */
function bindTopbar(){
  document.body.dataset.tab='work';
  $('tabs').addEventListener('click',e=>{
    const t=e.target.closest('[data-tab]'); if(!t) return; setTab(t.dataset.tab); });
  $('btn-more').onclick=()=>{
    const on=!document.body.classList.contains('more');
    document.body.classList.toggle('more',on);
    $('btn-more').setAttribute('aria-pressed',on?'true':'false'); };
  document.addEventListener('click',e=>{           // 點空白處收起「⋯」
    if (!e.target.closest('#moreset') && !e.target.closest('#btn-more'))
      document.body.classList.remove('more'); }, true);
  [['sp0',0],['sp1',1],['sp2',2],['sp4',4],['sp8',8]].forEach(([id,v])=>$(id).onclick=()=>setSpeed(v));
  $('seedv').textContent=SEED;
  $('btn-seed').onclick=()=>{
    const url=location.href.split('#')[0]+'#seed='+SEED;   // file:// 的 origin 是 "null"，不能拿來拼網址
    const tell=ok=>log(`本場種子 ${SEED}。同一個種子會生出同一批幫手與同一組事件——${ok?'連結已複製':`這個瀏覽器不讓網頁複製，請自己在網址後面加上 #seed=${SEED}`}，可讓整班跑同一場。`,'l-key');
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(()=>tell(true),()=>tell(false)); else tell(false);
    narrate(`種子 ${SEED}。這一場的人與事，換一個種子就不一樣了。`);
  };
  $('btn-menu').onclick=openPause;
  $('btn-aar').onclick=()=>{ if (eveOn()) openHandover(); else if (S.left) openLeft(); else if(S.over) endGame(); else askEndEarly(); };
  $('btn-expo').onclick=()=>{ if ($('modal').hidden) openPower(); };
  $('btn-bench').onclick=()=>{ player.wide=false;
    if (S.over){ eveGo('pharm'); return; }
    if (!S.task && !atPlace('pharm')){ goTo('pharm'); return; }   // 走回去要時間
    if (S.task && !atPlace('pharm')) return;
    toBench();
    log('回到調劑檯。'); };
}
/** 藥品架側欄 */
function bindShelf(){
  $('stock-rail').onclick=()=>{ setShelf(!shelfUI.collapsed); onResize(); };
  $('stock-find').oninput=e=>{ shelfUI.q=e.target.value; dirty.stock=true; };
  $('stock-all').onclick=()=>{ Object.keys(CATS).forEach(k=>shelfUI.open[k]=true); shelfUI.open.odd=true; dirty.stock=true; };
  $('stock-none').onclick=()=>{ Object.keys(CATS).forEach(k=>shelfUI.open[k]=false); shelfUI.open.odd=false; dirty.stock=true; };
  $('stock-lowonly').onchange=e=>{ shelfUI.lowOnly=e.target.checked; dirty.stock=true; };
  $('shelf').addEventListener('click',e=>{
    const g=e.target.closest('[data-grp]'); if(!g) return;
    const k=g.dataset.grp; shelfUI.open[k]=!(k==='odd'?oddOpen():shelfUI.open[k]); dirty.stock=true; uiClock=0; flushUI(); });
}
/** 右欄的處置面板與對話框 */
function bindDetail(){
  // 右欄的勾選框統一由這一個委派處理。面板重繪不會影響它，
  // 也就不會再發生「重繪把剛勾好的狀態吃掉」這種事。
  $('modal').addEventListener('click',tooSoon,true);
  ['click','change'].forEach(t=>$('detail').addEventListener(t,dropStale,true));   // 過期的面板：先擋下來
  $('detail').addEventListener('change', e=>{
    const t=e.target, j=selJob(); if (!j) return;
    const mark=(el,on)=>{ const l=el.closest('.chk')||el.closest('.scopeitem'); if(l) l.classList.toggle('on',on); };
    if (t.dataset.lg!=null){
      const id=t.dataset.lg, k=j.picked.indexOf(id);
      if (t.checked&&k<0){ if (j.mode==='give'&&j.picked.length>=ASK_MAX){ t.checked=false; return; } j.picked.push(id); }
      else if (!t.checked&&k>=0) j.picked.splice(k,1);
      mark(t,t.checked); dirty.detail=true; return;
    }
    if (t.id==='lg-rec'){ j.rec=t.checked; mark(t,t.checked); return; }
    if (t.id==='lg-book'){ j.book=t.checked; mark(t,t.checked); return; }
    if (t.dataset.ck!=null){
      const i=+t.dataset.ck, k=j.picked.indexOf(i);
      if (t.checked&&k<0) j.picked.push(i); else if(!t.checked&&k>=0) j.picked.splice(k,1);
      mark(t,t.checked);
      const g=$('detail').querySelector('[data-cmd="ckgo"]');
      if (g){ g.disabled=!ckReady(j); g.parentNode.querySelector('.ckn').innerHTML=ckCount(j); }
      return;
    }
    if (t.dataset.sc!=null){
      const sc=t.dataset.sc, k=j.scope.indexOf(sc);
      if (t.checked&&k<0) j.scope.push(sc); else if(!t.checked&&k>=0) j.scope.splice(k,1);
      mark(t,t.checked); return;
    }
    if (t.id==='cl-led'){ j.ledger=t.checked; mark(t,t.checked); return; }
    if (t.id==='cl-dual'){
      if (t.checked && mciBusy()){
        log('現場找不到第二位可核對的人員。','l-warn'); t.checked=false; return; }
      j.dual=t.checked; mark(t,t.checked); return;
    }
  });
}
/** 數藥台的加減鈕按住會連續撥。每撥一次面板就重畫、按鈕換成新的，所以認的是「哪一顆」，不是那個元素 */
function bindHold(){
  let timer=0, held=-1e9, heap=null;
  const stop=()=>{ if (timer) clearTimeout(timer); timer=0; };
  $('detail').addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-st]'); if (!b || b.disabled || e.button>0) return;
    const sel=`[data-st="${b.dataset.st}"][data-v="${b.dataset.v}"]`, of=S.sel; stop(); heap=b.classList.contains('pheap')?{x:e.clientX,at:performance.now()}:null;
    const again=()=>{ const x=$('detail').querySelector(sel); if (!x || x.disabled || S.sel!==of || !$('modal').hidden){ stop(); return; }
      held=performance.now(); x.click(); timer=setTimeout(again,110); };
    timer=setTimeout(again,420); });
  ['pointerup','pointercancel','blur'].forEach(t=>window.addEventListener(t,stop));
  window.addEventListener('pointermove',e=>{ if (heap && Math.abs(e.clientX-heap.x)>10) stop(); });      // 在拖了，就不是按住
  // 數藥盤：從藥堆往右拖，放開時撥 5 顆（按太久的已經自動撥過了）
  window.addEventListener('pointerup',e=>{ const h=heap; heap=null; if (!h || e.clientX-h.x<30 || held>h.at) return;
    const b=$('detail').querySelector('.pheap'); if (b && $('modal').hidden){ held=performance.now(); b.click(); } });
  // 放開的那一下不要再多算一次
  $('detail').addEventListener('click',e=>{ if (e.isTrusted && e.target.closest('[data-st]') && performance.now()-held<250){ e.preventDefault(); e.stopPropagation(); } },true);
}
/** 面板剛換成別件的那一瞬間不收鍵盤：那一下是對著上一件按的 */
const settled=(at=performance.now())=>at-panelAt>=350;
/** 數字鍵：選第幾個選項（畫面上有標號碼） */
function pickNth(n,at){
  if (!$('modal').hidden){ const b=[...$('sheet').querySelectorAll('.opt')][n-1]; if (b && !b.disabled && at-modalAt>=400) b.click(); return; }
  const el=[...$('detail').querySelectorAll('.rxbar .pbtn,.acts>.opt,.acts>.act,.acts>.chk')].sort((a,b)=>!!b.closest('.rxbar')-!!a.closest('.rxbar'))[n-1];      // 處方：1 是調劑
  if (el && !el.disabled && !S.task && settled(at)) el.click();
}
/** 換到下一件：急的在前，按一次換一件 */
function nextJob(){
  const L=pending().slice().sort(byUrgency); if (!L.length) return;
  closeGate(); S.sel=L[(L.findIndex(j=>j.n===S.sel)+1)%L.length].n; dirty.q=dirty.detail=dirty.stock=true;
}
/** 佇列、篩選與站內走動 */
function bindQueue(){
  $('joblist').addEventListener('click',e=>{ if (!e.target.closest('[data-qf="__done"]')) return; qFilter.done=!qFilter.done; dirty.q=true; uiClock=0; flushUI(); });
  $('qfilter').addEventListener('click',e=>{
    const f=e.target.closest('[data-qf]'); if(!f) return;
    if (f.dataset.qf==='__pend') qFilter.pendOnly=!qFilter.pendOnly;
    else qFilter.kind=f.dataset.qf;
    dirty.q=true; uiClock=0; flushUI();
  });
  document.addEventListener('click',e=>{
    const jb=e.target.closest('[data-j]');
    if (jb){ closeGate(); S.sel=+jb.dataset.j; dirty.q=dirty.detail=dirty.stock=true;
      if (MOBILE()) setTab('act');                 // 手機：點了工作就直接帶你到處置面板
      return; }
    const wk=e.target.closest('[data-walk]');
    if (wk){ goTo(wk.dataset.walk); return; }
    const c=e.target.closest('[data-cmd]'); if (!c) return;
    const cmd=c.dataset.cmd;
    if (cmd==='bgstart') startBg(c.dataset.bgid);
    if (cmd==='skip') skipAhead();
    if (cmd==='askwait') askWait();
    if (cmd==='park') parkTask();
    if (cmd==='look') lookUp(selJob());
    if (cmd==='unpark'){ resumeParked(); if (!S.running) setSpeed(S.speed||1); }
    if (cmd==='power') openPower();
    if (cmd==='gate'){ goTo('ramp',openGate); if (MOBILE()) setTab('act'); }
    if (cmd==='map') openMap();
    if (cmd==='next'){ S.sel=null; S.bgOff=false; dirty.q=dirty.detail=dirty.stock=true; if (!S.bg && !bgNext()) skipAhead(); }      // 看完結果：空檔工作自己接著做；沒有可以做的就等下一個人
    if (cmd==='desk'){ S.sel=null; dirty.q=dirty.detail=dirty.stock=true; }
    if (cmd==='rest') startWork('短暫休息',T.rest,()=>{ S.fatigue=Math.max(0,S.fatigue-restGain());
      log('短暫休息結束。','l-ok'); narrate('你坐了一會兒。腰還是痠，但視野清楚了一點。'); });
  });
}
/** 空檔工作列與交辦給幫手 */
function bindChores(){
  $('bgbar').addEventListener('click',e=>{
    if (e.target.closest('[data-bg="go"]')){ if (S.bg) S.bg.hold=false; if (!S.running) setSpeed(S.speed||1); dirty.bg=true; return; }
    const ch=e.target.closest('[data-chore]');
    if (ch){
      const rec=S.helpers.find(r=>r.h.id===ch.dataset.chore); if(!rec) return;
      const avail=Object.keys(BGJOBS).filter(bgOpen);
      openModal(`<h1>交辦給 ${rec.h.name}</h1>
        <p class="kicker">${rec.h.skill}　·　授權範圍：${rec.scope.map(x=>SCOPES[x].n).join('、')||'無'}
          ${rec.briefed?'　·　已完成作業簡介':'　·　<b>未做作業簡介</b>'}</p>
        <div class="note">交出去的雜事${rec.h.ta}會自己做完，不佔用你的時間。
          但<b>${rec.h.ta}做出來的結果你不會在旁邊看著</b>——尤其是盤點，數字錯了比沒數更危險。</div>
        ${avail.length?avail.map(k=>{
          const fit=rec.h.ok.includes(k==='pack'?'pack':'count');
          return `<button class="opt ${fit?'':'bad'}" data-give="${k}">
            <b>${BGJOBS[k].n}</b><span>${BGJOBS[k].hint}　·　
            ${fit?'在能力範圍內':'<b style="color:var(--bad-tx)">這不是對方熟的事</b>'}</span></button>`;}).join('')
          :'<p>目前沒有待辦的雜事。</p>'}
        <div class="btnrow"><button class="gbtn" id="gcancel" data-esc>算了，我自己來</button></div>`,
        ()=>{ $('sheet').querySelectorAll('[data-give]').forEach(x=>x.onclick=()=>{
              assignChore(rec, x.dataset.give); closeModal(); });
          $('gcancel').onclick=()=>closeModal(); });
      return;
    }
    const b=e.target.closest('[data-bg]'); if(!b||b.disabled) return;
    if (b.dataset.bg==='auto') setOption('auto',SET.auto==='on'?'off':'on');
    else if (b.dataset.bg==='stop'){ stopBg(); S.bgOff=true; }          // 自己放下的：這一段空檔就不再自動拿起來
    else { closeGate(); S.bgOff=false; startBg(b.dataset.bg); }
    dirty.bg=true; uiClock=0; flushUI();
  });
}
/** 鍵盤、方向鈕與離開頁面 */
function bindKeys(){
  const MOVE_KEYS=['w','a','s','d','q','e'];
  const typing=el=>!!el && (el.tagName==='INPUT'||el.tagName==='TEXTAREA'||el.tagName==='SELECT'||el.isContentEditable);
  let numIn=null;                                // 正在哪一張單上打數字。點了別的地方、按了別的鍵，才算打完（不看時間：慢的機器兩個字可以隔好幾秒）
  window.addEventListener('pointerdown',()=>{ numIn=null; },true);
  const kd=(e,v)=>{ const k=(e.key||'').toLowerCase();
    // 放開按鍵一律要收到，否則人會一直走；按下則要先確認不是在打字、不是瀏覽器快捷鍵
    if (!v){ if (MOVE_KEYS.includes(k)) player.keys[k]=false; return; }
    const cq=selJob(), more=numIn!=null && numIn===S.sel; numIn=/^\d$/.test(k) && cq && cq.counting ? S.sel : null;
    if (e.ctrlKey||e.metaKey||e.altKey||e.isComposing||typing(e.target)) return;
    const modalOpen=!$('modal').hidden;
    if (MOVE_KEYS.includes(k)){ if (!modalOpen){ player.keys[k]=true; e.preventDefault(); } return; }
    if (modalOpen && k==='escape'){ const x=$('sheet').querySelector('[data-esc]'); if (x) x.click(); return; }   // 只有「算了／關閉」那種可以用 Esc
    if (modalOpen && (k==='arrowdown'||k==='arrowup')){           // 選單可以用上下鍵走
      const L=[...$('sheet').querySelectorAll('.mnav button:not(:disabled)')]; if (!L.length) return;
      const i=L.indexOf(document.activeElement), d=k==='arrowdown'?1:-1;
      L[i<0?(d>0?0:L.length-1):(i+d+L.length)%L.length].focus(); e.preventDefault(); return; }
    if (modalOpen && /^[1-9]$/.test(k)){ pickNth(+k,e.timeStamp); return; }
    if (modalOpen) return;                       // 對話框開著時，空白鍵不能讓背後的時間偷跑
    if (k==='escape' && S.started){ openPause(); return; }
    if (k==='n'){ nextJob(); return; }
    // 數藥時直接打數字：游標跳進「幾顆」那一格，這個字就打進去
    const cj=selJob(), cntIn=cj&&cj.counting&&!S.task&&/^\d$/.test(k)&&($('detail').querySelector('#knack-n')||$('detail').querySelector('[data-set="total"]'));
    if (cntIn){ cntIn.focus(); if (more){ cntIn.value=''; cntIn.value=cj.cnt.total||''; } else cntIn.select(); return; }      // 剛打過一個字、畫面在中間重畫了：接在後面，不要蓋掉
    if (/^[1-9]$/.test(k)){ pickNth(+k,e.timeStamp); return; }
    if (k==='enter' && e.repeat){ e.preventDefault(); return; }      // 按住不放不能一路送出去，下一步要重新按
    if (k==='enter' && !/^(BUTTON|A|SUMMARY)$/.test(e.target.tagName)){ const b=[...$('detail').querySelectorAll('.pbtn:not(:disabled)')].find(x=>!x.closest('[hidden],.rxbar'));      // 收起來的表單、還沒核對的處方都不能用 Enter 送出
      const nx=!$('nextbar').hidden && $('nextbar').querySelector('.pbtn:not(:disabled)'), go=b||nx;      // 這一件看完了：Enter 直接往下
      if (go && !S.task && settled(e.timeStamp)) go.click(); return; }
    if (k==='v'){ player.wide=!player.wide; e.preventDefault(); }
    if (k===' ' && e.target.tagName!=='BUTTON'){ setSpeed(S.running?0:(S.speed||1)); e.preventDefault(); } };
  window.addEventListener('keydown',e=>kd(e,true));
  window.addEventListener('keyup',e=>kd(e,false));
  // 離開前先存。存不了（手上的事做到一半、瀏覽器不給存）又離上次存檔太遠時，讓瀏覽器先問一次
  window.addEventListener('beforeunload',e=>{ if (S.leaving || S.over || S.t<=1 || saveGame() || S.t-lastSave<8) return;
    e.preventDefault(); e.returnValue=''; });
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) saveGame(); });      // 手機切走之後可能就被收掉了
  // 視窗失焦時收不到 keyup：把按住的方向鍵全部放開
  window.addEventListener('blur',()=>{ for (const k in player.keys) player.keys[k]=false; });
  // 對話框點一下就換下一句（給讀得快的人；讀得慢的人就讓它自己走）
  $('speech').onclick=()=>{ nextSpeech(); renderSpeech(); dirty.speech=false; };
  // 按住右鍵拖曳：左右轉視角，上下抬頭低頭。放開就停在那裡
  const st=$('stage'); let drag=null;
  st.addEventListener('contextmenu',e=>e.preventDefault());
  st.addEventListener('pointerdown',e=>{ if (e.button!==2 || e.pointerType==='touch' || !$('modal').hidden) return; drag={id:e.pointerId,x:e.clientX,y:e.clientY}; if (st.setPointerCapture) st.setPointerCapture(e.pointerId); st.classList.add('look'); M.look=true; });
  st.addEventListener('pointermove',e=>{ if (!drag || e.pointerId!==drag.id) return; player.yaw-=(e.clientX-drag.x)*.0055; player.tilt=Math.max(-1,Math.min(1,player.tilt+(e.clientY-drag.y)*.005)); drag.x=e.clientX; drag.y=e.clientY; });
  const drop=e=>{ if (drag && (!e.pointerId || e.pointerId===drag.id)){ drag=null; M.look=false; st.classList.remove('look'); } };
  ['pointerup','pointercancel','lostpointercapture'].forEach(n=>st.addEventListener(n,drop)); window.addEventListener('blur',drop);
  document.querySelectorAll('#dpad button').forEach(b=>{
    const d=b.dataset.d;
    const on=ev=>{ev.preventDefault();player.keys[d]=true;}, off=ev=>{ev.preventDefault();player.keys[d]=false;};
    b.addEventListener('pointerdown',on); b.addEventListener('pointerup',off);
    b.addEventListener('pointerleave',off); b.addEventListener('pointercancel',off);
  });
}
function bind(){ bindTopbar(); bindShelf(); bindDetail(); bindHold(); bindQueue(); bindChores(); bindEve(); bindGate(); bindRest(); bindKeys(); }
/** 視窗或宿主容器變動時重算斷點；斷點一變版面就換，3D 也要重新量一次。
    不能寫在 3D 的初始化裡：沒有 WebGL 的手機轉向時一樣要換版面 */
function watchLayout(){
  const relayout=()=>{ const changed=layoutClass(); onResize(); if (changed) dirty.detail=dirty.q=true; };
  window.addEventListener('resize',relayout);
  window.addEventListener('orientationchange',()=>setTimeout(relayout,180));
  [120,400,1200].forEach(ms=>setTimeout(relayout,ms));   // 宿主容器晚一點才定尺寸也接得住
  if (window.ResizeObserver){ new ResizeObserver(relayout).observe(document.documentElement);
    new ResizeObserver(()=>{ if (renderer) M.resize=true; else onResize(); }).observe($('stage')); }      // 收合藥品架時視窗沒變、舞台變了；留到下一格開頭才改尺寸，畫面不會閃一下空白
}
/** 開站：先把昨天的狀態接過來，再蓋 3D（一段一段，載入畫面有進度），最後才接上按鈕、打開選單 */
function start(){
  BOOT.on=true; layoutClass();
  // 第四天了，耗材不是只有藥會少。哪幾樣短缺由種子決定；接續的日子則帶著昨天的狀態開站
  const carried = applyCarry();
  if (CARRY) setWho(CARRY.who);
  if (!carried) ['sharp','label','oral','book'].forEach(k=>{ if (chance(.34)) S.sup[k]=false; });
  $('dayname').textContent = dayName(DAY);
  init3D(()=>booting(ready));      // 沒有 WebGL（舊裝置、省電模式、three.js 沒載到）時，站內平面圖看不到，但值班照常進行
}
function ready(){
  watchLayout();
  bind(); syncSpeed();
  log('急救站設置參考指引（114 年衛部醫字第 1141669299 號）第一類急救站。');
  morningAfter();
  Object.keys(SUP_SHORT).forEach(k=>{ if (!S.sup[k]) log('※ '+SUP_SHORT[k],'l-warn'); });
  renderTop(); renderQueue(); renderHelpers(); renderShelf(); renderDetail(); renderLog();
  applySettings();
  const go=takeGo(), save=go==='resume' && readSave();
  if (save) resumeSave(save); else if (go==='new'){ if (CARRY) openBrief(); else openOrigin(); } else openMenu();
  if (!renderer){ bootEnd(); requestAnimationFrame(loop); return; }
  // 第一格 3D 要編譯所有材質，慢的機器要好幾秒：在載入畫面底下先畫好，選單出來時就是順的
  bootSet(.96,'擦亮窗口'); setTimeout(()=>{ safely('畫面',()=>render3D(.016)); bootEnd(); requestAnimationFrame(loop); },30);
}
/** 開站時出錯：昨天的紀錄讓今天開不了站的話，收到旁邊，換一場開得起來的。不然每次重新整理都一樣打不開 */
function booting(fn){
  try { fn(); }
  catch(e){
    bootFail('開站時出了問題。重新整理再試一次。');
    if (CARRY){ try { const k=CARRY_KEY(DAY), x=localStorage.getItem(k); localStorage.removeItem(k); localStorage.setItem(k+'.bad',x); reloadTo(SEED,4,'menu'); } catch(x){ /* 動不了存檔就算了 */ } }
    throw e;
  }
}
booting(start);
