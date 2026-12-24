"use strict";
/* 還開著 STILL OPEN — 復原與重做（Ctrl+Z／Ctrl+Y）
   面板隨時會整塊重畫，瀏覽器自己的復原紀錄跟著舊的輸入框一起消失；勾選與 ± 按鈕它也管不到。
   所以自己記：還沒送出的填寫都在工作物件 j 上，每改一次，就把改之前的樣子留在 j.edits。
   只管還沒送出的。送出去的決定花了時間、也影響了別人，不能當作沒發生過。 */

/* 每一種工作有哪些欄位是玩家正在填的。新增的工作如果有東西可以勾或填，要加在這裡 */
const EDITS = {rx:['form','cnt','ledger','dual'], edu:['picked'], ass:['picked'], lang:['picked'], crowd:['picked'],
  logi:['picked','rec','book','whyTxt'], scav:['ch','cnt','rec'], help:['scope']};
const EDIT_MAX = 100, EDIT_GAP = 1000;        // 最多退幾步；連續打字停超過這麼久（毫秒）就算下一步
// 展開哪一格（form.open）不算填寫，只有它變了不佔一步
const editSnap = j => JSON.stringify(EDITS[j.kind].map(k=>j[k]), (k,v)=>k==='open'?undefined:v);
const editStage = j => [j.status, j.stage, !!j.counting, !!j.labeling].join();

/** 這張工作的填寫紀錄；沒有東西可以復原的工作回傳 null。換了步驟（數完、授權完）就重新開始 */
function editsOf(j){
  if (!j || !EDITS[j.kind] || j.status!=='pending') return null;
  const stage=editStage(j);
  if (!j.edits || j.edits.stage!==stage) j.edits={stage, now:editSnap(j), past:[], next:[], run:'', t:0};
  return j.edits;
}
/** 這個元素重畫之後要怎麼再找到它（± 按鈕算在它旁邊的數字框上） */
function editAt(el){
  if (!el || !el.dataset) return '';
  if (el.id) return '#'+el.id;
  const k=['set','st','ck','lg','sc','scv','scvn'].find(x=>el.dataset[x]!=null);
  return k ? `[data-${k==='st'?'set':k}="${el.dataset[k]}"]` : '';
}
/* 掛在 #detail 上：元素自己的處理先跑完，這裡再比對 j 有沒有變 */
function noteEdit(e){
  if (e.type==='input') delete cache.detail;   // 框裡的字已經跟上次畫的不一樣，下次重畫不能因為「內容沒變」而略過
  if (e.isComposing) return;                   // 注音、倉頡組字到一半的不記，等選好字
  const j=S.jobs.find(x=>x.n===S.sel), h=editsOf(j);
  if (!h) return;
  const s=editSnap(j);
  if (s===h.now) return;
  // 同一格連續打的字算一步；改成刪字、貼上、或停了一下再打，就是下一步
  const at=editAt(e.target), it=e.inputType||'', t=performance.now();
  const run = e.type==='compositionend' || it==='insertText' || it==='insertCompositionText' ? at+'+'
    : /^delete/.test(it) ? at+'-' : '';
  if (!run || run!==h.run || t-h.t>EDIT_GAP){
    h.past.push({s:h.now, at, open:j.form&&j.form.open});
    if (h.past.length>EDIT_MAX) h.past.shift();
  }
  h.now=s; h.next.length=0; h.run=run; h.t=t;
}
function stepEdit(j, back){
  const h=j.edits, e=(back?h.past:h.next).pop();
  if (!e) return;
  (back?h.next:h.past).push({...e, s:h.now});
  const open=j.form&&j.form.open;
  JSON.parse(e.s).forEach((v,i)=>{ j[EDITS[j.kind][i]] = v===null?undefined:v; });
  if (j.form) j.form.open=e.open||open;         // 改的是哪一格，就讓那一格開著
  h.now=e.s; h.run='';
  const D=$('detail'), was=D.contains(document.activeElement)?editAt(document.activeElement):'';
  delete cache.detail; renderDetail();
  const el=was&&D.querySelector(was), to=e.at&&D.querySelector(e.at);
  if (el){ el.focus({preventScroll:true});
    if (el.tagName==='TEXTAREA'||el.type==='text') el.setSelectionRange(el.value.length, el.value.length); }
  if (to) to.scrollIntoView({block:'nearest'});
}
/** 按下的是不是復原／重做。是，而且由我們處理，就回傳 true；其餘（搜尋框、對話框）交還給瀏覽器 */
function undoKey(e, typing){
  if (!(e.ctrlKey||e.metaKey) || e.altKey || e.isComposing) return false;
  const k = /^[a-z]$/i.test(e.key||'') ? e.key.toLowerCase() : {KeyZ:'z',KeyY:'y'}[e.code];   // 注音鍵盤的 key 可能是「ㄈ」
  const redo = k==='z' ? e.shiftKey : k==='y' && e.ctrlKey;                                    // ⌘Y 是瀏覽器的歷史紀錄
  if (k!=='z' && !redo) return false;
  if (!$('modal').hidden || S.task) return false;
  const inside = $('detail').contains(e.target);
  if (typing && !inside) return false;
  const j=S.jobs.find(x=>x.n===S.sel), h=editsOf(j);
  if (!h || !(inside || (redo?h.next:h.past).length)) return false;
  stepEdit(j, !redo);
  return true;
}
