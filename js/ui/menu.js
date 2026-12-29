"use strict";
/* 還開著 STILL OPEN — 主選單、班中選單與設定
   主選單疊在真的站內場景上：你還沒上班，站已經開著了。 */
function openMenu(){
  // 上一版的玩家只有「隔天的交接資料」，沒有這一版的存檔：一樣接得上
  const s=readSave() || (DAY>4 && CARRY ? {kind:'next',seed:SEED,day:DAY} : null);
  const cont = !s ? '這台瀏覽器裡還沒有存檔' : s.kind==='next' ? `${dayName(s.day,s.shift||0)}早上，接著昨天留下的樣子`
    : `${dayName(s.day,s.shift||0)} ${clock(s.t)}，還有 ${s.left} 件在等`;
  openModal(`<h1>還開著</h1><p class="mlede">急救站藥師值班模擬。外面的路斷了，藥還有七天份，而你是唯一的藥師。</p>
    <nav class="mnav">
      <button id="m-new"><b>開始遊戲</b><span>選你是誰、第幾天進站、去哪一站。一班大約半小時</span></button>
      <button id="m-cont" ${s?'class="on"':'disabled'}><b>繼續遊戲</b><span>${cont}</span></button>
      <button id="m-review"><b>審題與題目細節</b><span>每一題的正解與解說，可以寫意見</span></button>
      <button id="m-set"><b>設定與音效</b><span>音量、時間流速、文字大小、畫質</span></button>
    </nav>
    <div class="mfoot"><button id="m-doc">設計文件</button>
      <label>場次種子 <input id="m-seed" maxlength="16" value="${SEED}" spellcheck="false" autocomplete="off" title="同一個種子會是同一場。整班要跑同一場時，輸入同一個種子"></label></div>`,
  ()=>{
    const fresh=()=>{ const want=($('m-seed').value||'').replace(/[^A-Za-z0-9_-]/g,'').slice(0,16)||SEED;
      // 沒有另外指定種子時：剛玩過的那一場不要再來一次
      const seed = want!==SEED ? want : (DAY>4 || (s && s.seed===SEED)) ? newSeed() : SEED;
      if (seed===SEED && DAY===4) openOrigin(); else reloadTo(seed,4,'new'); };
    $('m-new').onclick=()=>{ if (s) askOverwrite(cont,fresh); else fresh(); };
    $('m-cont').onclick=()=>{ if (!s) return;
      if (s.kind==='next') reloadTo(s.seed,s.day,'new');
      else if (s.seed===SEED && s.day===DAY) resumeSave(s); else reloadTo(s.seed,s.day,'resume'); };
    $('m-review').onclick=()=>openReview(openMenu);
    $('m-set').onclick=()=>openSettings(openMenu);
    $('m-doc').onclick=()=>openDoc(openMenu);
    $('m-seed').onkeydown=e=>{ if (e.key==='Enter') $('m-new').click(); };
  },'menu');
}
function askOverwrite(cont,go){
  const seed=$('m-seed').value;
  openModal(`<h1>開始新的一場？</h1><p>目前的進度會被新的一場蓋掉：${cont}。</p>
    <div class="btnrow"><button class="pbtn" id="ow-go">開始新的一場</button><button class="gbtn" id="ow-no" data-esc>回選單</button></div>
    <input type="hidden" id="m-seed" value="${esc(seed)}">`,
  ()=>{ $('ow-go').onclick=go; $('ow-no').onclick=openMenu; });
}
/** 接著存檔玩 */
function resumeSave(s){
  try { restoreSave(s); }
  catch(e){                                          // 存檔壞了：狀態可能只放回一半，不能硬著頭皮開站
    console.error(e); try { localStorage.removeItem(SAVE_KEY); } catch(x){}
    reloadTo(newSeed(),4,'menu'); return; }
  closeModal(false);
  log(`接續 ${clock(S.t)} 的進度。`,'l-key');
  openResume(s.bank!==BANK);
}
/** 接回現場：隔了一段時間才回來，先想起來誰在等。按下去時間才開始走 */
function openResume(old){
  const L=pending().slice().sort(byUrgency), top=L.slice(0,3);
  openModal(`<h1>${dayName(DAY)} ${clock(S.t)}</h1>
    <p class="mlede">${S.over?'白班已經結束。':L.length?`還有 ${L.length} 件在等。`:'佇列是空的，沒有人在等你。'}</p>
    ${top.length?`<ul class="waitlist">${top.map(j=>`<li><b>${KN[j.kind][0]}</b><span>${ROW[j.kind](j).title}</span><em>${Math.max(0,Math.round(S.t-j.issued))} 分</em></li>`).join('')}${L.length>3?`<li><b></b><span>另外 ${L.length-3} 件</span></li>`:''}</ul>`:''}
    ${old?'<div class="note">你離開之後，題目更新過。已經派給你的工作單還是更新前的內容，新的一場才會全部換新。</div>':''}
    <div class="btnrow"><button class="pbtn" id="p-go" data-esc>${S.over?'回到站內':'繼續值班'}</button></div>`,
  ()=>{ $('p-go').onclick=()=>{ closeModal(); if (!S.over && $('modal').hidden) S.running=true; syncSpeed(); }; });
}
/** 值班中的選單：時間停著 */
function openPause(){
  if (!S.started) return;
  const saved=saveGame(), n=pending().length;
  openModal(`<h1>${S.over?'白班結束了':'先停一下'}</h1>
    <p class="mlede">${dayName(DAY)} ${clock(S.t)}${S.over?'':`，${n?`還有 ${n} 件在等`:'佇列是空的'}`}</p>
    <nav class="mnav">
      <button id="p-go" data-esc><b>${S.over?'回到站內':'繼續值班'}</b></button>
      <button id="p-set"><b>設定與音效</b></button>
      <button id="p-review"><b>審題與題目細節</b></button>
      <button id="p-doc"><b>設計文件</b></button>
      <button id="p-menu"><b>回主選單</b><span>${S.over?'檢討報告看過就不會留著':saved?'進度已經存好了':lastSave>0?`手上的事還沒做完，會回到 ${clock(lastSave)} 的進度`:'手上的事還沒做完，這一場還沒有存檔'}</span></button>
    </nav>`,
  ()=>{
    $('p-go').onclick=()=>closeModal();
    $('p-set').onclick=()=>openSettings(openPause);
    $('p-review').onclick=()=>openReview(openPause);
    $('p-doc').onclick=()=>openDoc(openPause);
    $('p-menu').onclick=()=>reloadTo(SEED,DAY,'menu');
  },'pause');
}
function openSettings(back){
  const row=([k,x])=>`<div class="setrow"><div><b id="sl-${k}">${x.n}</b>${x.hint?`<span>${x.hint}</span>`:''}</div>
    ${x.range?`<div class="setv"><input type="range" min="0" max="100" step="5" value="${SET[k]}" data-range="${k}" aria-labelledby="sl-${k}"><output id="so-${k}">${SET[k]}</output></div>`
    :`<div class="seg" role="group" aria-labelledby="sl-${k}">${Object.entries(x.of).map(([v,n])=>`<button data-set="${k}" data-v="${v}" aria-pressed="${SET[k]===v}">${n}</button>`).join('')}</div>`}</div>`;
  const of=ks=>ks.map(k=>row([k,SETTINGS[k]])).join('');
  openModal(`<h1>設定與音效</h1>
    <h2>聲音</h2><div class="setrow"><div><b id="sl-snd">聲音</b><span>值班時按 M 也可以開關</span></div>
      <div class="seg" role="group" aria-labelledby="sl-snd"><button data-snd="1" aria-pressed="${SND.on}">開</button><button data-snd="0" aria-pressed="${!SND.on}">關</button></div></div>${of(['vol','amb','sfx'])}
    <h2>步調</h2>${of(SET.clock==='turn'?['clock','speech']:['clock','pace','read','autopause','speech'])}
    <h2>畫面</h2>${of(['text','quality','calm'])}
    <p class="setfoot">這些只影響看起來、聽起來怎樣，以及時鐘走多快。同一個種子在任何設定下，發生的事都一樣。</p>
    <div class="btnrow"><button class="pbtn" id="setback" data-esc>完成</button></div>`,
  ()=>{
    $('setback').onclick=back;
    const press=(b,sel)=>$('sheet').querySelectorAll(sel).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    $('sheet').querySelectorAll('[data-set]').forEach(b=>b.onclick=()=>{ setOption(b.dataset.set,b.dataset.v); press(b,`[data-set="${b.dataset.set}"]`); sfx('ui'); });
    $('sheet').querySelectorAll('[data-range]').forEach(r=>{ r.oninput=()=>{ setOption(r.dataset.range,+r.value); $('so-'+r.dataset.range).textContent=r.value; }; r.onchange=()=>sfx('pill'); });
    $('sheet').querySelectorAll('[data-snd]').forEach(b=>b.onclick=()=>{ sndSet(b.dataset.snd==='1'); press(b,'[data-snd]'); sfx('ui'); });
  },'set');
}
