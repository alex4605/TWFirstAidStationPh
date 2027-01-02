"use strict";
/* 還開著 STILL OPEN — 班中自動存檔
   手上沒有正在做的事、也沒有對話框的時候，每隔幾分鐘把整場的狀態寫進這台瀏覽器。
   不在「事情做到一半」存：那時候的狀態帶著還沒執行的收尾，存不下來。所以繼續遊戲會回到最近的一個空檔。
   只留一份。存的是資料，不是畫面；畫面載入後照資料重畫。 */
const SAVE_KEY='stillopen.save', SAVE_V=1, SAVE_EVERY=2, SAVE_GAP=2500;      // 每 2 遊戲分鐘；8 倍速時兩分鐘不到一秒，真實時間至少隔 2.5 秒
const GO_KEY='stillopen.go';                                  // 重新載入之後要直接做什麼（不經過選單）
let lastSave=-1e9, savedAt=-1e9;
const saveRoots=()=>({S,JOBS,DRUGS,PATIENTS,RX_STAT,S_MCI,CARRY,pos:player.pos,yaw:player.yaw});

/* 審過的內容（藥名、規格、過敏史、診斷……）永遠用目前這一版的，不跟著存檔走：
   題庫更正過以後，舊存檔不可以把更正前的寫法帶回來。存檔裡只有這些欄位算數 */
const LIVE={DRUGS:['have','book','counted','unverified','mixed','spoiled'], PATIENTS:['given','harm','educated','asked','events','hurt']};
/** 題目的指紋。已經派出去的工作單沒辦法半路換題，指紋不同時要告訴玩家 */
const BANK=(()=>{ let h=0; const mul=Math.imul, s=JSON.stringify([DRUGS,PATIENTS,RAW_JOBS,RX_CLEAN,RX_FLAGGED,RX_BAGS,EXTRA_CONSULTS,EXTRA_EDU,WINDOW_Q,
  OFF_CASES,MIX_JOBS,EMT_ASSIST,ASSISTS,EXTRA_ASSISTS,LANG_CASES,CROWD_CASES,[CBRNE,...CBRNE_MORE,...RUMOURS,...EVENING_CARTS],PHASE_RX,PHASE_CON,PHASE_EDU,PHASE_CROWD,PHASE_ASS,WORLD_Q].map(x=>x===DRUGS||x===PATIENTS ? x.map(o=>staticOf(o,x===DRUGS?'DRUGS':'PATIENTS')) : x));
  for (let i=0;i<s.length;i++){ const c=s.charCodeAt(i); if (c<0xDC00 || c>0xDFFF) h=mul(h,31)+c|0; }      // 題庫有幾十萬字，開網頁就要算一次：用最省的迴圈
  return h; })();
function staticOf(o,k){ return Object.fromEntries(Object.entries(o).filter(([f])=>!LIVE[k].includes(f))); }

/* 狀態之間互相指來指去（工作單指向病人、幫手指向他正在配的那張），直接轉 JSON 會變成好幾份不同的東西。
   這裡把每個物件編號，欄位裡只記編號；同一個物件讀回來還是同一個。 */
function packState(roots){
  const ids=new Map(), nodes=[], isArr=Array.isArray, keys=Object.keys, finite=Number.isFinite;      // 上萬個物件都要問一次，先抓成區域變數
  const val=v=>{
    switch (typeof v){
      case 'object': return v ? {r:ref(v)} : v;
      case 'number': return finite(v) ? v : {n:String(v)};
      case 'undefined': return {u:1};
      case 'function': throw new Error('存檔裡不能有函式'); }
    return v; };
  const ref=o=>{
    const was=ids.get(o); if (was!==undefined) return was;
    const i=nodes.length; ids.set(o,i); nodes.push(null);
    let n;                                                   // 一場有上萬個物件，每兩分鐘存一次：用迴圈，不另外生中間的陣列
    if (isArr(o)){ n=[]; for (let k=0;k<o.length;k++) n.push(val(o[k])); nodes[i]=n; }
    else { n={}; const K=keys(o); for (let k=0;k<K.length;k++) n[K[k]]=val(o[K[k]]); nodes[i]={o:n}; }
    return i; };
  ref(roots);
  return nodes;
}
/** known：編號 → 遊戲裡本來就有的那個物件。讀回來的欄位寫進它，不另外生一個 */
function unpackState(nodes, known){
  const made=nodes.map((n,i)=>known.get(i)||(Array.isArray(n)?[]:{}));
  const val=v=>v && typeof v==='object' ? ('r' in v ? made[v.r] : 'n' in v ? Number(v.n) : undefined) : v;
  nodes.forEach((n,i)=>{ const o=made[i];
    if (Array.isArray(n)){ o.length=0; n.forEach(v=>o.push(val(v))); return; }
    for (const k in o) if (!(k in n.o)) delete o[k];
    for (const k in n.o) o[k]=val(n.o[k]); });
  return made[0];
}
const canSave=()=>storeOK && !S.leave && S.started && !S.over && !S.task && !S.parked && !(S.taskStack||[]).length && !S.modalQ.length && $('modal').hidden;
function saveGame(){
  if (!canSave()) return false;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({v:SAVE_V, kind:'shift', seed:SEED, day:DAY, shift:DAY_SHIFT, t:S.t, at:Date.now(),
      bank:BANK, left:pending().length, rng:rng.at(), nodes:packState(saveRoots())}));
  } catch(e){ return false; }                        // 存不下（空間滿了）：不影響這一場
  lastSave=S.t; savedAt=Date.now(); return true;
}
function autoSave(){ if (S.t-lastSave>=SAVE_EVERY && (lastSave<0 || Math.abs(Date.now()-savedAt)>=SAVE_GAP)) saveGame(); }      // 切走、關掉網頁的時候另外會存（main.js），不受這個間隔限制
/** 白班結束：接下來可以繼續的是「明天早上」 */
function saveNextDay(){
  if (!storeOK) return;
  if (S.peace||S.left){ try { localStorage.removeItem(SAVE_KEY); } catch(e){ /* 沒有存檔可以刪 */ } return; }      // 停火了、離開了：沒有下一班
  try { localStorage.setItem(CARRY_KEY(DAY+1), JSON.stringify(buildCarry()));
    localStorage.setItem(SAVE_KEY, JSON.stringify({v:SAVE_V, kind:'next', seed:SEED, day:DAY+1, shift:DAY_SHIFT, t:0, at:Date.now()})); } catch(e){ /* 存不了就只能重來 */ }
}
function readSave(){
  let s=null; try { s=JSON.parse(localStorage.getItem(SAVE_KEY)||'null'); } catch(e){ return null; }
  const ok=s && s.v===SAVE_V && /^[A-Za-z0-9_-]{1,16}$/.test(s.seed) && Number.isInteger(s.day) && s.day>=4 && s.day<=30
    && (s.kind==='next' || (s.kind==='shift' && Number.isFinite(s.t) && Number.isInteger(s.rng) && Array.isArray(s.nodes) && s.nodes.length>9));
  return ok ? s : null;
}
/** 換一場：帶著種子與天數重新載入。go：載入後直接做什麼 */
function reloadTo(seed, day, go){
  try { sessionStorage.setItem(GO_KEY,go); } catch(e){ /* 記不住就停在選單 */ }
  S.leaving=true;
  const h=`#seed=${seed}${day>4?'&day='+day:''}`;
  if (location.hash===h) location.reload(); else location.hash=h;      // 網址變了，core.js 會重新載入
}
function takeGo(){ try { const g=sessionStorage.getItem(GO_KEY); sessionStorage.removeItem(GO_KEY); return g; } catch(e){ return null; } }
/** 把存檔裡的那一場放回來。種子與天數要跟現在載入的一樣（不一樣時由選單先重新載入） */
function restoreSave(s){
  const keep=['DRUGS','PATIENTS'].map(k=>{ const L=saveRoots()[k]; return {k, L, all:L.slice(), was:L.map(o=>staticOf(o,k))}; });
  const R=saveRoots(), top=s.nodes[0].o, known=new Map([[0,R]]), at=(i,o)=>{ if (o) known.set(i,o); };
  for (const k of ['S','JOBS','DRUGS','PATIENTS','RX_STAT','S_MCI','pos']) at(top[k].r,R[k]);
  // 藥與病人是用代號查的（drugById），所以要寫回原本那一個物件
  for (const k of ['DRUGS','PATIENTS']) s.nodes[top[k].r].forEach(v=>{
    at(v.r, R[k].find(x=>x.id===s.nodes[v.r].o.id)); });
  unpackState(s.nodes, known);
  for (const {k,L,all,was} of keep){                                    // 內容換回目前這一版；清單也以目前這一版為準
    all.forEach((o,i)=>{ for (const f in o) if (!LIVE[k].includes(f) && !(f in was[i])) delete o[f]; Object.assign(o,was[i]); });
    L.length=0; L.push(...all); }
  DRUGS.forEach(d=>stockSet(d,d.have,d.book,d.counted));                // 上一版的存檔可能標了已核對、數字卻不一樣
  oddRenew();
  setWho(S.who);                                                        // 時間表跟著身分走；舊存檔沒有身分，就是原本那一套
  gateLand(); player.yaw=R.yaw; CARRY=R.CARRY; rng.at(s.rng); lastSave=S.t;
  S.autopause=SET.autopause==='on'; S.running=false;
  if (renderer){ M.lastStrikes=S.strikes; M.fresh=true; }               // 存檔之前的打擊不要再震一次
  SND.last.strikes=S.strikes;
  Object.keys(dirty).forEach(k=>dirty[k]=true); uiClock=-1e9; flushUI(); syncSpeed();
}
