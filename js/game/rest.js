"use strict";
/* 還開著 STILL OPEN — 有藥師來輪替的時候，留在站裡休息一兩天
   20:00 有人來輪替（farewell.js），可以不走，請他代班：那一晚和接下來的一兩天，調劑檯都由他顧。
   休息日沒有工作單、不評分，時間只在你做事的時候往前走；站裡隨便走，也可以上地面、可以離開。
   S.rest={left}：今天過完還有幾天。S.off：今天是休息日。S.restAt：要走去哪裡。資料在 data/rest-day.js。不抽主亂數。 */
const REST_MAX=2, REST_EASE=.03, FRESH=.8, REST_SEC=.9;               // 最多休幾天；休息日每分鐘退多少疲勞；休完那天累得比較慢；一件事幾秒演完
const REST_AT=['bed','pharm','obs','pub','ramp'];
const offDay=()=>!!S.off && !S.over;
/** 還可以休幾天：停火那一天一定是你自己值班 */
const restMax=()=>Math.max(0,Math.min(REST_MAX,warNow().left-1));
/** 說好了：今晚開始有人代班 */
function startRest(n){
  S.rest={left:Math.max(1,Math.min(restMax(),n))};
  log(`代班藥師留下來 ${S.rest.left} 天。今晚開始，調劑檯由他顧。`,'l-key'); dirty.top=dirty.detail=true;
}
/** 存檔裡的休息：舊檔沒有這一塊，壞掉的當作沒有 */
const restOf=c=>c&&c.rest&&Number.isInteger(c.rest.left)&&c.rest.left>=0&&c.rest.left<=REST_MAX?c.rest:null;
function applyRest(){
  const r=restOf(CARRY); if (!r) return;
  if (r.left>0 && !warLast()){ S.off=true; S.rest={left:r.left-1}; } else S.fresh=true;
}
/** 休息日開始：今天排好的事都由代班藥師處理，只留下天上的聲音 */
function restBegin(){
  JOBS.length=0; S.nextJob=0; S.pending=S.pending.filter(c=>c.boom||c.sky); S.restDid={}; S.restSaid={who:'',t:byDay(REST_MORNING)};
  S.started=true; S.running=true; S.sel=null; syncSpeed(); lastSave=S.t-SAVE_EVERY; if (MOBILE()) setTab('act');
  log('今天休息。調劑檯有代班藥師。','l-key'); dirty.top=dirty.q=dirty.detail=dirty.bg=true;
}
/** 休息日往前走一小段（loop.js 的 step 叫的） */
function stepOff(dt){ S.fatigue=Math.max(0,S.fatigue-dt*REST_EASE); tickGate(dt); dirty.top=true; if (S.t>=720) openEve(); }

/* ---------- 在站裡走 ---------- */
function restHere(){ const p=player.pos; if (Math.hypot(p[0]-EVE_BED[0],p[1]-EVE_BED[1])<1.9) return 'bed'; return ['pharm','obs','pub','ramp'].find(id=>inZone(p,id))||null; }
function restGo(id){
  if (!offDay() || S.task || !REST_AT.includes(id)) return;
  closeGate(); S.restAt={id, pts:navPath(player.pos,eveSpot(id))}; player.face=null; dirty.detail=true;
}
/** 每一幀：照路線走過去。自己按方向鍵就不再帶路 */
function tickRest(raw){
  if (!offDay()) return; const G=S.restAt, k=player.keys;
  if (G && ['w','a','s','d'].some(x=>k[x])) S.restAt=null;
  else if (G && stepPath(G.pts,3.4*raw)){ if (ARRIVE[G.id]!=null) player.yaw=ARRIVE[G.id]; S.restAt=null; dirty.detail=true; if (G.id==='ramp') prepSoon(); }
  const h=restHere(); if (h!==S.restHere){ if (S.restHere) S.restSaid=null; S.restHere=h; dirty.detail=true; }
}
/** 這裡現在可以做什麼 */
const restActs=at=>Object.keys(REST_DO).filter(k=>REST_DO[k].at===at).map(k=>{ const a=REST_DO[k], n=(S.restDid||{})[k]||0; return {id:k, n:a.n, why:n>=a.max?'今天做過了。':a.why, min:T[a.min], done:n>=a.max}; });
function restDo(id){
  const a=REST_DO[id]; if (!offDay() || S.task || S.restHere!==a.at || restActs(a.at).find(x=>x.id===id).done) return;
  S.restSaid=null; startWork(a.n,Math.min(T[a.min],720-S.t),()=>{ const D=S.restDid; D[id]=(D[id]||0)+1; S.fatigue=Math.max(0,S.fatigue-a.ease); S.restSaid={who:'',t:a.t[(DAY+D[id]-1)%a.t.length]}; dirty.top=dirty.detail=true; });
}
/** 什麼都不做，讓時間過去。night：一路到晚上 */
function restWait(night){
  if (!offDay() || S.task) return; closeGate();
  startWork(night?'今天就這樣過':'待著，什麼都不做',Math.min(night?720:T.restLong,720-S.t),()=>{ S.restSaid={who:'',t:byDay(['時間過得比平常慢。沒有人在等你，你還是看了好幾次鐘。','你坐在那裡，看人走過去，又走回來。','燈管有一支會閃。你數了數，大概每二十秒一次。'])}; dirty.detail=true; });
}

/* ---------- 有人代班的那一晚、休息日的結束 ---------- */
/** 躺下來就睡到早上：沒有人會叫你 */
function restNight(){
  eveDown(); if (S.off) restStock();
  const ev=[{t:'03:10',title:'有人起來了，不是你',ok:'ok',txt:byDay(REST_NIGHT)}];
  S.night={mode:'rest', wake:[], ev, fatigue:fatigueAfter('rest')};
  if (!S.off){ endGame(); return; }
  openRestEnd();
}
/** 代班藥師今天用掉的、補進來的：帳面都有記。照種子算，不抽主亂數 */
function restStock(){
  const L=DRUGS.filter(d=>d.st==='rt');
  L.forEach(d=>{ const r=keyedRand('restuse'+DAY+d.id); if (r>.6 || d.have<=0) return; const n=Math.min(d.have,Math.round(d.q*(.03+r*.12))); d.have-=n; d.book=Math.max(0,d.book-n); });
  L.slice().sort((a,b)=>a.have/a.q-b.have/b.q).slice(0,6).forEach(d=>{ const s=d.q>=100?10:1, n=Math.max(s,Math.round(d.q*.2/s)*s); d.have+=n; d.book+=n; });
  dirty.stock=true;
}
/** 日誌那一行 */
const restNote=()=>{ const L=Object.keys(S.restDid||{}).map(k=>REST_DO[k].d); return `休息一天。${L.length?L.slice(0,2).join('，')+'。':'哪裡都沒有去。'}`; };
function openRestEnd(){
  if (!S.settled){ S.settled=true; saveNextDay(); }
  $('btn-aar').textContent='休息日結束'; const L=Object.keys(S.restDid||{}).map(k=>REST_DO[k].d), more=S.rest.left, met=meetAar();
  openModal(`<h1>休息日結束</h1><p class="kicker">${dayName(DAY)}　·　${placeOf().n}急救站</p>
    <p class="mlede">${L.length?`今天你${L.join('、')}。`:'今天你什麼都沒有做，這樣也很好。'}</p>
    <div class="note">${S.night.ev[0].txt}</div>${met}
    <div class="note ok">隔日晨間疲勞：<b>${Math.round(S.night.fatigue)}／100</b>。${more?`代班藥師還會留 ${more} 天。`:'明天早上代班藥師去下一站，調劑檯交還給你。'}</div>
    <p class="sm">休息日不評分。</p>${debugHtml()}
    <div class="btnrow">${storeOK?`<button class="pbtn" id="nextday">接續${dayName(DAY+1)}</button>`:''}<button class="gbtn" id="tomenu">回主選單</button><button class="gbtn" id="rs-x">關閉</button></div>`,
    ()=>{ if ($('nextday')) $('nextday').onclick=goNextDay; $('tomenu').onclick=openMenu; $('rs-x').onclick=()=>closeModal(false); });
}
