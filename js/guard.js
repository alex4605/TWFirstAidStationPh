"use strict";
/* 還開著 STILL OPEN — 出錯的時候，不要整個停住
   遊戲的每一格分成幾段（時間、走動、畫面、面板），其中一段丟錯，其他的照常跑；同一段連續出錯才處理：
   ・畫面：關掉 3D，改成只有面板，跟沒有 WebGL 的裝置一樣玩
   ・時間、走動、面板：停下來，告訴玩家進度存到哪裡，可以從那裡接回去
   錯誤照樣寫進主控台，e2e 看得到；測試裡 TROUBLE.strict 會打開，錯誤直接往外丟，不會被這裡藏起來。 */
const TROUBLE={strict:false, run:{}, seen:[], told:false, stop:false};
const TROUBLE_MAX=8, TROUBLE_KEEP=12;      // 連續幾次才算真的壞了；最多記幾種
/** 記一筆。同樣的錯只記一次 */
function trouble(part,e){
  const txt=`${part}：${e&&e.message||e}`; if (TROUBLE.seen.includes(txt)) return;
  if (TROUBLE.seen.length<TROUBLE_KEEP) TROUBLE.seen.push(txt);
  console.error(e&&e.stack||txt);
}
/** 做這一段。做完回傳 true；丟錯就記下來回傳 false */
function safely(part,fn){
  try { fn(); TROUBLE.run[part]=0; return true; }
  catch(e){ if (TROUBLE.strict) throw e;
    trouble(part,e); if ((TROUBLE.run[part]=(TROUBLE.run[part]||0)+1)===TROUBLE_MAX) partDown(part); return false; }
}
/** 劇情那一段正在出錯：這時候不存檔，留著上一份好的 */
const troubled=()=>!!(TROUBLE.run['時間']||TROUBLE.run['走動']);
function partDown(part){
  if (part==='畫面'){ drop3D('3D 畫面出了問題，已經關掉。'); log('3D 畫面出了問題，先關掉。調劑、諮詢與所有決策不受影響，重新整理網頁可以再試一次。','l-warn'); return; }
  if (TROUBLE.stop) return; TROUBLE.stop=true; S.running=false;
  const s=readSave(), back=!!s && s.kind==='shift' && s.seed===SEED && s.day===DAY;
  openModal(`<h1>這裡出了問題</h1><p class="mlede">遊戲遇到一個沒有處理好的錯誤，先停在這裡。不是你按錯了什麼。</p>
    <div class="note">${back?`<b>進度存到 ${clock(s.t)}。</b>從那裡接回去，通常就好了。`:'這一班還沒有存檔。重新整理之後，可以用同一個種子再開一場。'}</div>
    <details class="ver"><summary>錯誤內容（回報問題時附上）</summary><div class="note">${TROUBLE.seen.map(esc).join('<br>')}<br>種子 ${SEED}　第 ${DAY} 天　${clock(S.t)}</div></details>
    <div class="btnrow">${back?'<button class="pbtn" id="tb-back">從存檔接回去</button>':''}<button class="gbtn" id="tb-go">先繼續看看</button></div>`,
    ()=>{ if ($('tb-back')) $('tb-back').onclick=()=>reloadTo(SEED,DAY,'resume');
      $('tb-go').onclick=()=>{ TROUBLE.stop=false; TROUBLE.run={}; closeModal(); }; });
}
/** 沒有 3D 的樣子：一開始就沒有，或玩到一半關掉 */
function drop3D(why){
  renderer=null; const st=$('stage'); st.classList.add('no3d'); document.documentElement.classList.add('no3d'); $('scene').hidden=true;
  st.insertAdjacentHTML('afterbegin',`<div class="no3d-note">${why}<br>調劑、諮詢與所有決策不受影響。</div>`);
}
/* 按鈕裡丟出來的錯不會讓遊戲停住，瀏覽器也會自己寫進主控台：這裡只記著，出現「這裡出了問題」那一頁時一起列出來 */
window.addEventListener('error',e=>{ if (e.message && TROUBLE.seen.length<TROUBLE_KEEP && !TROUBLE.seen.includes(e.message)) TROUBLE.seen.push(e.message); });
