"use strict";
/* 還開著 STILL OPEN — 20:00 之後，你可以在站裡走動
   白班結束到躺下去之間的這一段。走路不花時間，做事才花；前 45 分鐘（累壞的人 35）是撐得住的，再晚就算在明天的疲勞裡。
   睡前先做掉的事，夜裡就不用把你叫起來：做什麼、留什麼給夜班，是你選的。
   狀態都在 S.eve。這裡不抽主亂數。躺下去之後的事在 ending.js。 */

const EVE_BED=[-9.2,.3];                                    // 行軍床旁邊站的位置（庫備品區）
const EVE_AT={bed:'行軍床', pharm:'調劑檯', fridge:'冷藏庫', obs:'留觀區', pub:'公共空間', ramp:'車道口', up:'地面層'};
const EVE_LATE=.4, EVE_EASE=3, EVE_LIGHT=14;                  // 超過的每一分鐘、坐下來說過話、開燈點收，各算多少
const eveOn=()=>!!S.eve && !S.night;                          // 正在走動（還沒躺下去）
const eveBase=()=>S.fatigue>=EXHAUSTED?T.eveTired:T.eve;
const eveClock=()=>clock(720+(S.eve?S.eve.min:0));
/** 比起準時去睡，明早多累（或少累）多少 */
const eveTired=()=>S.eve ? Math.max(0,S.eve.min-eveBase())*EVE_LATE-(S.eve.did.talk?EVE_EASE:0)-(S.eve.did.sky?EVE_EASE:0) : 0;

/* ---------- 夜間運補 ---------- */
/** 今晚的車：照種子決定來不來、幾點到、載什麼。載的是架上最少的常溫品，箱子裡的數字不一定跟單子一樣 */
function eveCar(){
  if (!S.who || S.rest || S.peace || S.stage>=3 || keyedRand('evecar'+DAY)>=(placeOf().convoy<0?.35:.55)) return null;
  const L=DRUGS.filter(d=>d.st==='rt').map(d=>({d,k:d.have/d.q+keyedRand('evek'+DAY+d.id)*.25})).sort((a,b)=>a.k-b.k).slice(0,4);
  return {at:12+Math.floor(keyedRand('evet'+DAY)*16), st:'wait', lit:false,
    who:['補給士','物流組長','隔壁站的司機'][Math.floor(keyedRand('evew'+DAY)*3)],
    rows:L.map(({d})=>{ const step=d.q>=100?10:1, n=Math.max(2*step,Math.round(d.q*.12/step)*step), r=keyedRand('evex'+DAY+d.id);
      return {id:d.id, n, real:r<.3?n-step:r>.92?n+step:n, seen:false}; })};
}
/** 簽收：數過的照實際入帳，沒數的照單子入帳。沒有人去接，護理師照單子簽 */
function eveSign(by){
  const c=S.eve&&S.eve.car; if (!c || c.st==='done') return;
  c.st='done'; c.by=by;
  c.rows.forEach(r=>{ const d=drugById[r.id]; if (d.counted) d.book=d.have;
    d.have+=r.real; d.book+=r.seen?r.real:r.n; if (!r.seen) d.counted=false; });
  const left=c.rows.filter(r=>!r.seen).length;
  if (by==='me') mark('P4',!left,left?`夜間運補有 ${left} 箱沒有點，直接照單子入帳`:'夜間運補逐箱點收，照實際數量入帳');
  log(`夜間運補 ${c.rows.length} 箱入庫：${c.rows.map(r=>drugShort(drugById[r.id])).join('、')}。${left?`有 ${left} 箱沒有數，帳面照單子寫。`:'每一箱都數過。'}`,left?'l-warn':'l-ok');
  dirty.stock=true;
}

/* ---------- 走動 ---------- */
function startEve(){
  S.eve={min:0, did:{}, car:eveCar(), here:null, go:null, open:null, said:null, expo:0};
  S.sel=null; $('btn-aar').textContent='去睡';
  if (MOBILE()) setTab('act');
  speech.q.length=0;                                          // 白天排著還沒說的話，不要拖到夜裡才說
  narrate('燈關掉一半。白天排隊的地方，現在躺著人。');
  dirty.top=dirty.q=dirty.detail=dirty.bg=true;
}
/** 20:00：先問要不要走走。不想走的人，直接安排今晚 */
function openEve(){
  clockOut(); S.modalQ.length=0;
  if (!S.endAsked){ S.endAsked=true; const k=farewellNow(); if (k){ askFarewell(k,openEve); return; } }      // 有時候會有人來找你談
  const q=pending().length, car=eveCar();
  openModal(`<h1>20:00</h1><p class="kicker">${S.off?'休息日的晚上':'白班結束'}　·　${dayName(DAY)}　·　${S.rest?'今晚有代班藥師':'夜班沒有藥師'}</p>
    <p class="mlede">${S.peace?'停火四個小時了。路上還沒有清乾淨，要天亮才能走，你今晚還是睡在這裡。':`天黑以後外面不好走，你今晚睡在這裡。${S.rest?'燈關掉一半，調劑檯那邊有人在，你可以到處走走。':'燈關掉一半，還有幾件事可以在睡前做完。'}`}</p>
    ${q?`<div class="note">佇列還有 <b>${q} 項</b>沒有處理，${S.rest?'代班藥師':'夜班'}會接手。</div>`:''}
    ${car?`<div class="note">站長說，<b>${clock(720+car.at)} 前後會有一台車進來</b>，車燈會關著。</div>`:''}
    <div class="btnrow"><button class="pbtn" id="eve-walk">在站裡走走</button><button class="gbtn" id="eve-bed">${S.rest?'去睡':'直接安排今晚'}</button></div>`,
    ()=>{ $('eve-walk').onclick=()=>{ closeModal(false); startEve(); };
      $('eve-bed').onclick=()=>{ closeModal(false); openHandover(); }; });
}
const eveSpot=id=>id==='bed'?EVE_BED:spotOf(id==='up'?'ramp':id);
function eveHere(){
  const p=player.pos; if (S.eve.up) return 'up'; if (Math.hypot(p[0]-EVE_BED[0],p[1]-EVE_BED[1])<1.9) return 'bed';
  return atPlace('fridge') ? 'fridge' : ['pharm','obs','pub','ramp'].find(id=>inZone(p,id))||null;
}
function eveGo(id){
  if (!eveOn() || !(id in EVE_AT) || id==='up') return;      // 地面層要從車道口上去
  eveDown();
  S.eve.open=null; S.eve.go={id, pts:navPath(player.pos,eveSpot(id))}; player.face=null; dirty.detail=true;
  if (id==='ramp') prepSoon();
}
/** 夜裡走近還醒著的同事：每句一晚只聽得到一次 */
function nightGreet(){ const E=S.eve, n=NIGHT_GREET.length; if (!eveOn() || (E.met=(E.met||0)+1)>n) return ''; return NIGHT_GREET[(DAY*3+E.met)%n]; }
/** 沿著路線走 left 公尺。走到了就回傳 true */
function stepPath(L,left){
  const p=player.pos;
  while (L.length && left>0){ const dx=L[0][0]-p[0], dz=L[0][1]-p[1], d=Math.hypot(dx,dz);
    if (d<=left){ const q=L.shift(); p[0]=q[0]; p[1]=q[1]; left-=d; }
    else { p[0]+=dx/d*left; p[1]+=dz/d*left; player.yaw=Math.atan2(dx,dz); left=0; } }
  return !L.length;
}
/** 每一幀：照路線走過去。玩家自己按方向鍵就不再帶路 */
function tickEve(raw){
  if (!eveOn()) return;
  const E=S.eve, k=player.keys;
  if (E.go && ['w','a','s','d'].some(x=>k[x])) E.go=null;
  if (E.go && stepPath(E.go.pts,3.4*raw)){ if (ARRIVE[E.go.id]!=null) player.yaw=ARRIVE[E.go.id]; E.go=null; dirty.detail=true; }
  const h=eveHere(); if (h!==E.here){ E.here=h; E.open=null; E.said=null; dirty.detail=true; }
}

/* ---------- 在每個地方能做的事 ---------- */
/** 這裡現在做得了什麼：[代號, 名稱, 說明, 幾分鐘, 做過了嗎] */
function eveActs(at){
  const E=S.eve, D=E.did, cost=eveCost(), c=E.car, out=[];
  const add=(id,n,why,min,done)=>out.push({id,n,why,min,done:!!(done??D[id]), shut:id==='climb'&&!!done});
  if (at==='pharm' && S.rest) add('mate','跟代班藥師說兩句','明天的事，他會處理。',T.eveTalk);
  if (at==='pharm' && !S.rest){
    add('pack','分裝備藥包並貼標',cost.pack?'留觀 10 床的常用口服藥，依床號分好。夜班不用從瓶子裡數。':'白天已經做好了，放到護理站就可以。',cost.pack);
    add('orders','寫書面給藥指示','今晚誰不能用什麼、孩子用多少，寫成一張貼在藥局門上。',cost.orders);
    add('ctrl','清點管制藥品','開櫃子，一樣一樣跟簿冊對，鎖好再簽名。',cost.ctrl); }
  if (at==='fridge' && !S.rest) add('cold','看溫度，排好夜裡誰來看',`現在 ${S.fridge.toFixed(1)}℃。請夜班每小時看一次，你就不用為了這件事起來。`,T.eveCold);
  if (at==='obs') add('see','走一圈，看看今天的人','把你擔心的人指給夜班看，跟他們說要注意什麼。',T.eveSee);
  if (at==='pub') add('talk','坐下來，跟還沒睡的人說話','說完話，會比較好睡。',T.eveTalk);
  if (at==='ramp'){
    if (c && c.st==='wait') add('wait','關著燈等車',`${clock(720+c.at)} 前後會到。`,Math.max(1,c.at-E.min));
    if (c && c.st==='here') add('car','點收這台車的東西',`${c.rows.length} 箱。沒有點就簽，帳面會照單子寫。`,0);
    add('look','站在門邊，往外面看一下','燈都關著。外面看不到你，你看得到外面。',T.eveLook);
    add('climb','走上地面',canClimb()?'上面是一條街。待越久，明天早上的曝光越高。':'上面還在盤旋，站長今晚不讓人上去。',T.eveUp,!canClimb()); }
  if (at==='up') upActs(add);
  return out;
}
/** 時間往前走。車到了就說一聲；沒有人去接，過一陣子夜班會照單子簽 */
function evePass(m){
  const E=S.eve, c=E.car; E.min+=m; if (E.up && !S.peace) E.expo+=m*UP_HEAT;
  if (c && c.st==='wait' && E.min>=c.at){ c.st='here'; c.came=Math.max(c.at,E.min-m);
    if (E.here!=='ramp') say('吳志工','車到了，在車道口。燈沒有開，你走過去小心一點。',5600); }
  else if (c && c.st==='here' && E.here!=='ramp' && E.min-c.came>=T.eveGone){ eveSign('nurse'); say('周護理師','車子不能等，我先照單子簽了。東西放在庫備區。',5600); }
  dirty.top=dirty.detail=true;
}
function eveDo(id){
  if (!eveOn()) return;
  const E=S.eve, a=eveActs(E.here).find(x=>x.id===id); if (!a || a.done) return;
  if (id==='leave'){ askLeave(); return; } if (id==='turn'){ leaveBack(); return; }
  if (id==='car'){ E.open='car'; E.said=null; dirty.detail=true; return; }
  if (id==='ctrl'){ const L=ctrlToCount(); if (L.length){ E.open='ctrl'; E.ctrl={L, i:0, miss:false}; E.said=null; evePass(a.min); return; } }
  if (!id.startsWith('say')) S.meetAsk=null;
  if (!['wait','climb','watch','say0','say1','say2'].includes(id)) E.did[id]=true;
  if (id==='cover') E.expo-=UP_COVER;
  if (id==='climb'){ eveClimb(); E.here='up'; }
  evePass(a.min); sfx('done'); E.said=EVE_SAID[id]();
}
const EVE_SAID={
  pack:()=>'十個藥包排在護理站的籃子裡，床號朝外。夜班的護理師拿起一包看了看，點點頭。',
  orders:()=>'你把紙貼在藥局門上，退後一步看，再把最重要的那一行描粗。',
  ctrl:()=>'櫃子裡沒有需要數的。你鎖好，在簿冊上簽了名字和時間。',
  mate:()=>byDay(['他把明天要用的先排好了，問你要不要看。你說不用，你相信他。','「你平常都幾點睡？」他問。你想了一下，說不知道。','他在研究你寫的那本筆記。「這裡畫的是什麼？」你看了看，是一隻貓。']),
  cold:()=>'溫度計旁邊貼了一張表，一小時一格，今晚的名字都填好了。',
  wait:()=>'車子沒有開燈，輪胎壓過門檻的時候，你才知道它到了。',
  see:()=>{ const L=[...new Set(unresolvedFollowUps().map(f=>f.src.pat.nm))].slice(0,2);
    return L.length ? `${L.join('和')}還醒著。你跟夜班說了白天發生什麼事，今晚要多看幾次。` : '大部分的人睡了。你幫一個人把掉下來的毯子拉好，他沒有醒。'; },
  talk:()=>{ const f=S.who&&NIGHT_FAMILY[me().family], [who,t]=f&&DAY%3===0?f:byDay(NIGHT_TALK[warMood()]); return {who,t}; },
  look:()=>{ const n=S.who&&warDay()>1?netNow():null, c=S.eve.car;
    return `${byDay(NIGHT_SKY[warMood()])}${n?`點名的時候，附近 ${n.all} 間站有 ${n.open} 間回答${n.gone.length?`。${n.gone[0]}那個方向是黑的`:'，今晚都還在'}。`:''}${c&&c.st==='wait'?'車還沒有來。':''}`; },
};

/* ---------- 清點管制藥品：架上有幾支，自己數，跟簿冊比 ---------- */
const ctrlBook=d=>d.counted?d.have:d.book;
const ctrlToCount=()=>keyedShuffle(DRUGS.filter(d=>d.st==='ctrl'&&d.have>0&&d.have<=40),'evectrl'+DAY).slice(0,4);
function eveCtrl(same){
  const E=S.eve, X=E.ctrl; if (!eveOn() || E.open!=='ctrl' || !X) return;
  const d=X.L[X.i], ok=(d.have===ctrlBook(d))===same;
  if (!ok){ X.miss=true; dirty.detail=true; return; }
  if (!same){ log(`${drugShort(d)} 簿冊寫 ${ctrlBook(d)}，櫃子裡是 ${d.have}，已經照實更正並註明。`,'l-warn'); d.book=d.have; dirty.stock=true; }
  X.miss=false; X.i++;
  if (X.i>=X.L.length){ E.open=null; E.ctrl=null; E.did.ctrl=true; sfx('done'); E.said='都對過了。你把櫃子鎖好，在簿冊上簽了名字和時間。'; }
  dirty.detail=true;
}
/* ---------- 點收 ---------- */
const eveRowMin=()=>S.eve.car.lit?T.eveLit:T.eveDark;
function eveCount(i){
  const E=S.eve, r=E.open==='car'&&E.car.rows[i]; if (!eveOn() || !r || r.seen) return;
  r.seen=true; evePass(eveRowMin()); sfx('ui');
}
function eveLamp(){
  const c=S.eve&&S.eve.car; if (!eveOn() || !c || c.lit) return;
  c.lit=true; S.eve.expo+=EVE_LIGHT; log('車道口開了一盞燈。從外面看，這裡很亮。','l-warn'); dirty.detail=true;
}
function eveCarDone(){
  if (!eveOn() || S.eve.open!=='car') return;
  eveSign('me'); S.eve.open=null; S.eve.did.car=true;
  const off=S.eve.car.rows.filter(r=>r.seen&&r.real!==r.n).length;
  S.eve.said=`${S.eve.car.who}把單子收好，${off?`看了一眼你改過的 ${off} 個數字，沒有說什麼`:'跟你點了個頭'}。車子倒出去，一樣沒有開燈。`;
  dirty.detail=true;
}
