"use strict";
/* 還開著 STILL OPEN — 工作佇列與手上的事：新工作進來、空檔工作、開始做、先放下 */

/* ---------- 6. 工作項目流程 ---------- */
function pending(){ return S.jobs.filter(j=>j.status==='pending'); }
/** 右欄正在看的那一件工作 */
function selJob(){ return S.jobs.find(j=>j.n===S.sel); }
/** 人回到調劑檯前面，面向藥架 */
function toBench(){ dayDown(); if (S.gate) S.gate.open=false; M.chase=true; player.pos=[BENCH[0],BENCH[1]+2.5]; player.yaw=Math.PI; player.face=null; }
/** 這張單子結束了。how：done 做完、returned 退回、gone 人走了、missed 錯過。狀態、時間、重畫一起改，別的檔案不直接寫 j.status */
function endJob(j, how='done'){
  if (j.doneAt!=null && TROUBLE.strict) throw new Error(`#${num(j)}（${j.kind}）已經 ${j.status}，又結束一次`);
  j.status=how; j.doneAt=S.t; dirty.q=dirty.detail=true;
}
/* 每一種工作進到佇列時要先準備什麼、怎麼通知你。沒有列在這裡的不用準備 */
const ON_ARRIVE={
  rx(j){
    j.drug = drugById[j.d]; j.pat = patById[j.pid];
    j.ctrl = j.ctrl || j.drug.st==='ctrl'; j.cold = j.drug.st==='cold';
    j.ledger=false; j.dual=false;
    log(`${j.by} 開立處方 #${num(j)}　${j.pat.nm}　${j.enName||j.drug.n}`, j.ctrl?'l-key':(j.stat?'l-warn':''));
  },
  con(j){
    log(`${j.who} 到領藥窗口找你諮詢。`, 'l-con');
  },
  edu(j){
    j.pat = patById[j.pid]; j.picked = [];
    log(`${j.pat.nm} 的用藥諮詢：${j.topic}`, 'l-con');
  },
  emt(j){
    j.step = 0; j.res = [];
    log(`※ ${j.title}　—　醫護都在別處，你是最近的人，而你持有 EMT-2。`, 'l-bad');
  },
  odd(j){
    log(`${j.who} 來問 ${OFFLIST[j.id].n} 能不能用。`, j.stat?'l-bad':'l-con');
  },
  wld(j){
    log(`${j.who} 來問你一件站外的事：${j.title}`, 'l-key');
  },
  mix(j){
    j.picked=[]; j.num='';
    log(`${j.who} 請你調一份：${j.title}`, 'l-con');
  },
  flow(j){
    openFlow(j); log(`${j.title}（${j.who}）`, 'l-key'); say(j.who, j.from.say, 5600);
  },
  ass(j){
    j.picked = [];
    log(`${j.who} 來請你幫忙：${j.title}`, 'l-con');
  },
  logi(j){
    j.picked=[]; j.why=''; j.rec=false; j.book=false;
    // 來調的人不一定帶了書面需求清單。沒有清單就調出去，帳與責任都會落在你這一端
    if (j.mode==='take'){ j.hasList=chance(.45); j.askedList=false;
      j.listItems=sample(ASK_ITEMS.filter(x=>!x.sup), rint(2,4)).map(x=>x.n); }
    log(`※ 車道口：${j.c.f} 到了。`, 'l-key');
    say(j.c.who, j.mode==='give'? j.c.give : j.c.take, 6800);
  },
  scav(j){
    j.ch=[]; j.cnt=[]; j.rec=false;
    log(`${j.from.who} 抱回來一箱藥（${j.from.where}），放在領藥窗口：${j.rows.length} 項待清點。`, 'l-key');
    say(j.from.who, j.from.say, 6400);
  },
  idn(j){
    j.picked=[];
    log(`待辨識區：${j.from} 送來的 ${j.items.length} 項品項需要比對後才能上架。`, 'l-warn');
  },
  crowd(j){
    j.picked=[]; j.pts=j.pts.slice();
    log(`※ ${j.where||'領藥窗口'}：${j.title}`, 'l-bad');
    const tx=j.intro.replace(/<[^>]+>/g,' '), first=t=>/^[^。？！]*[。？！]?/.exec(t)[0], q=/「([^「」]+)/.exec(tx);
    if (q) say(j.who, first(q[1]), 6400); else narrate(first(tx), 6400);      // 引號裡的才是當事人說的話
  },
  lang(j){
    j.picked=[];
    j.pts=j.pts.slice();
    log(`領藥窗口來了一位講${j.flagTxt}的人，溝通有困難。`, 'l-con');
  },
  emt2(j){
    log(`${j.who} 在${zoneById[j.zone].name}叫住你：${j.title}`, 'l-con');
  },
  cbr(j){
    j.step = 0; j.res = [];
    log(`※※ ${j.title}　—　人還在除污區外面。`, 'l-bad');
  },
  walk(j){
    log(j.sub==='bed' ? `${j.who}：「藥師，#${num(j.src)} 我要給了，你過來一起核對一下？」` : '該記錄冷藏溫度了（冷藏庫前的紀錄表）。', 'l-key');
  },
  wq(j){
    log(`${j.who} 在窗口多問了一句。`, 'l-con');
  },
  fu(j){
    log(`※ ${j.who} 回來找你：${rxNo(j.src)} ${j.src.pat.nm} 的事。`, 'l-bad');
  },
  help(j){
    j.stage='meet'; j.scope=[]; j.verified=null; j.briefed=false;
    log(`避難民眾 ${j.h.name} 走到領藥窗口：「${j.h.say.slice(0,18)}…」`, 'l-key');
  },
};
const STOP_FOR=['emt','emt2','cbr','help','logi','lang','con','wld','fu'];      // 這幾種進來會自動暫停（STAT 也會）
function pushJob(spec){
  endSkip(); S.bgOff=false; if (S.bg) S.bg.hold=true;  // 有人來了：手上的雜事先停，人處理完了再接下去
  if (S.off) return null;                            // 休息日：有人代班，不會有工作單送到你手上
  if (!canTake(spec)){ if (spec.kind==='emt') coverScene(spec); return null; }
  const j = {...spec, n:S.nextN++, issued:S.t, status:'pending'};
  // 打亂選項順序（每張工作單一份，不改到題庫本身）
  const key = (j.kind||'')+'|'+(j.title||j.topic||j.q||j.id||j.n);
  if (j.opts) j.opts = keyedShuffle(j.opts, key);
  if (j.pts)  j.pts  = keyedShuffle(j.pts,  key);
  if (j.steps) j.steps = j.steps.map((s,i)=>({...s, opts:keyedShuffle(s.opts, key+'|'+i)}));
  if (Object.hasOwn(ON_ARRIVE,j.kind)) ON_ARRIVE[j.kind](j);
  S.jobs.push(j); sfx(j.stat||j.kind==='emt'||j.kind==='cbr'?'stat':'call');
  if (S.sel==null || pending().length===1) S.sel = j.n;
  if (S.autopause && S.running && (j.stat || STOP_FOR.includes(j.kind))){
    if (!TURN()){ S.running = false; syncSpeed(); }
    if (MOBILE()) setTab('act');
  }
  dirty.q = dirty.detail = true;
  return j;
}
/* ---------- 空檔工作 ----------
   盤點、製冰、備藥包不必一口氣做完。你在等人、在等窗口、在等別人回話的時候做，
   一有工作進來就自動停下，之後從斷點繼續。攤開單子在看的時候只有三分之一的速度。 */
const BGJOBS = {
  count:{n:'藥品盤點與效期查核', s:'盤點', get min(){ return S.counted?T.recount:T.count; }, again:true, hint:'指引伍、三：由護理人員或藥師（或指定人員）清查一次庫存與效期',
    done:(by)=>doStocktake(by)},
  ice:{n:'預製冰塊與保冷袋', s:'製冰', get min(){ return T.iceBg; }, hint:'在冷鏈出事之前先準備，出事時可立即投入',
    done:(by)=>{ S.iceReady=true;
      log('保冷袋備妥。冷鏈若中斷可立即投入，多撐約 90 分鐘。','l-cold');
      mark('P5',true,'事前預製冰塊與保冷袋'); }},
  pack:{n:'預先分裝夜間備藥包', s:'分裝', get min(){ return T.pack; }, hint:'夜班沒有藥師。現在分裝貼標，晚上護理師就不必從瓶子裡數藥',
    done:(by)=>{ S.packReady=true;
      log('留觀十床的夜間備藥包已分裝貼標。','l-ok');
      narrate('十個小袋子按床號排好，每一個上面都寫著藥名、劑量、時間。你不會在場，但這些字會在。');
      mark('P8',true,'提前完成夜間備藥包分裝與貼標'); }},
  tidy:{n:'整理處方籃與紀錄歸檔', s:'歸檔', get min(){ return T.tidy; }, hint:'把已完成的紙本歸位，降低交接時找不到東西的機會',
    done:(by)=>{ S.tidy=true; log('處方籃與紀錄已歸檔。','l-ok');
      mark('P3',true,'紙本處方與紀錄完成歸檔'); }},
};
/** 這一項雜事今天做完了沒有 */
const bgDone = k => !!{count:S.counted, ice:S.iceReady, pack:S.packReady, tidy:S.tidy}[k];
/** 這件雜事正在哪個幫手手上 */
const bgBy = k => S.helpers.find(r=>r.active && r.chore && r.chore.id===k);
/** 盤點一天可以做很多次：東西一直在進出，帳面會再走鐘 */
const countNote = () => { const c=(S.counts||[]).slice(-1)[0]; return c ? `${(S.counts||[]).length>1?`盤過 ${S.counts.length} 次，`:''}上次 ${clock(c.t)}` : '盤過了'; };
/** 還可以開始做（或交出去）的雜事：沒做完（或可以再做）、沒有人正在做 */
const bgOpen = k => (!bgDone(k) || !!BGJOBS[k].again) && !bgBy(k) && !(S.bg && S.bg.id===k);
/** 設定成自動，而且玩家沒有自己放下 */
const AUTO=()=>SET.auto==='on';
/** 接下來該做哪一件：做到一半的先做完，再照早上要緊的順序；都做完了，隔三小時帳面會走鐘，再盤一次 */
const BG_ORDER=['count','ice','pack','tidy'], RECOUNT_EVERY=180;
function bgNext(){
  if (S.bgPaused && !bgDone(S.bgPaused.id) && bgOpen(S.bgPaused.id)) return S.bgPaused.id;
  const k=BG_ORDER.find(k=>!bgDone(k) && bgOpen(k)); if (k) return k;
  const c=(S.counts||[]).slice(-1)[0]; return c && S.t-c.t>=RECOUNT_EVERY && bgOpen('count') ? 'count' : null;
}
/** 沒有人在等、手上也沒有事：自動接著做空檔工作。剛做完的那一件還攤在面前時不搶，先讓人看完 */
function autoBg(){
  if (!AUTO() || S.off || S.bgOff || S.bg || S.task || S.skip || S.parked || S.over || gateOn() || !S.running || !$('modal').hidden || onYou()) return;
  const j=selJob(); if (j && j.status!=='pending') return;
  const k=bgNext(); if (k) startBg(k);
}
function startBg(id){
  if (S.over || S.off || !bgOpen(id)) return;
  if (S.bg) stopBg();
  const b=BGJOBS[id];
  let mult=1;
  const h=choreHelpers().find(r=>r.scope.includes(id==='pack'?'pack':'count'));      // 手上有事的人幫不了你
  if (h) mult = h.briefed?0.55:0.75;
  // 上次放下的時候做到哪裡，就從哪裡接著做
  const left=(S.bgLeft||{})[id]||1; if (S.bgPaused && S.bgPaused.id===id) S.bgPaused=null;
  S.bg={id, name:b.n, remain:b.min*mult*left, total:b.min*mult, helper:h?h.h.name:null};
  log(`${left<1?'繼續':'開始'}空檔工作：${b.n}${h?`（${h.h.name}一起）`:''}`);
  if (!S.over && $('modal').hidden && !S.running){ S.running=true; syncSpeed(); }
  dirty.bg=dirty.detail=true;
}
function stopBg(){ if(!S.bg) return; log(`暫停空檔工作：${S.bg.name}（已完成 ${Math.round((1-S.bg.remain/S.bg.total)*100)}%）`);
  (S.bgLeft=S.bgLeft||{})[S.bg.id]=S.bg.remain/S.bg.total; S.bgPaused=S.bg; S.bg=null; dirty.bg=dirty.detail=true; }
/** 單子攤在面前還沒處理：手上的雜事只能分一點心做。四件事不會不知不覺全部做完，先做哪一件才有差別 */
const BG_SPLIT=1/3;
const bgSplit=()=>{ if (TURN()) return false; const j=selJob(); return !!j && j.status==='pending'; };
function tickBg(dt){
  if (!S.bg) return;
  if (S.task || gateOn()) return;           // 手上有正事、或人在車道口，就先放著
  S.bg.remain -= dt*(bgSplit()?BG_SPLIT:1)*(S.genOn&&!S.dim?1:DIM_BG);
  if (S.bg.remain<=0){ const b=BGJOBS[S.bg.id]; const hw=S.bg.helper; if (S.bgLeft) delete S.bgLeft[S.bg.id]; S.bg=null; b.done(hw); dirty.detail=true; }
  dirty.bg=true;
}
const autoBtn=()=>`<button class="sbtn auto ${AUTO()?'on':''}" data-bg="auto" aria-pressed="${AUTO()}" title="沒有人在等的時候，空檔工作自己接著做">自動：${AUTO()?'開':'關'}</button>`;
function renderBg(){
  const el=$('bgbar');
  if (S.over || S.off){ put('bgbar',''); return; }              // 下班了：沒有空檔工作可以接
  if (!S.bg){
    const p=S.bgPaused && bgOpen(S.bgPaused.id) ? S.bgPaused : null;
    put('bgbar', `<span class="bgl">空檔工作</span>
      <span class="bgt">${p?`${p.name}　已完成 ${Math.round((1-p.remain/p.total)*100)}%，尚未繼續`:'目前沒有。等人、等窗口、等回話的時候可以做這些：'}</span>
      <span class="bgb">${choreHelpers().map(r=>
        `<button class="sbtn hb" data-chore="${r.h.id}" title="把雜事交給 ${r.h.name} 獨立完成">交給 ${r.h.name}</button>`).join('')}
        ${Object.keys(BGJOBS).map(k=>{
        const dn = bgDone(k), by = !dn && bgBy(k);
        return `<button class="sbtn" data-bg="${k}" ${bgOpen(k)?'':'disabled style="opacity:.35"'}
          title="${BGJOBS[k].hint}${dn&&BGJOBS[k].again?`（${countNote()}）`:''}">${dn?'✓ ':''}<i class="lg">${dn&&BGJOBS[k].again?`再盤一次（${countNote()}）`:BGJOBS[k].n}</i><i class="sm">${dn&&BGJOBS[k].again?'再盤':BGJOBS[k].s} ${BGJOBS[k].min} 分</i>${by?`（${by.h.name}在做）`:''}</button>`;}).join('')}${autoBtn()}</span>`);
    el.className=''; return;
  }
  const pct=Math.max(0,Math.min(100,(1-S.bg.remain/S.bg.total)*100));
  put('bgbar', `<span class="bgl">空檔工作</span>
    <span class="bgt">${S.bg.name}${S.bg.helper?`　·　${S.bg.helper} 一起做`:''}
      ${S.task?'<b class="hold">　—　手上有正事，已自動暫停</b>':`　·　剩 ${S.bg.remain.toFixed(0)} 分${bgSplit()?'（邊看單邊做，比較慢）':''}${TURN()&&S.bg.hold?onYou()?AUTO()?'　—　有人來了，處理完會自己接下去':'　—　有人來了，先停著':'　—　看完手上這一件，就接著做':''}`}</span>
    <span class="bgp"><i style="width:${pct.toFixed(0)}%"></i></span>
    <span class="bgb">${TURN()&&S.bg.hold&&!S.task?'<button class="sbtn hb" data-bg="go">繼續做</button>':''}<button class="sbtn" data-bg="stop">放下</button>${autoBtn()}</span>`);
  el.className = S.task?'held':'run';
}

/** j：這件事是在處理哪一張工作（幫手看了就不會同時去拿） */
function startWork(name, min, then, j){
  if (S.over) return;
  if (S.gate && S.gate.up && !S.gate.busy) dayDown();         // 手上有別的事了：先回地下室
  if (min<=0){ if (then) then(); dirty.detail=true; return; }   // 不佔時間的工作直接完成
  // 手上的事被突發事件打斷：先做插進來的，做完再回到原本那一件（不然原本那件的收尾——例如「回到藥局」——會消失）
  if (S.task){ (S.taskStack=S.taskStack||[]).push(S.task); log(`暫停「${S.task.n}」，先處理「${name}」。`); }
  S.task={n:name,remain:min,total:min,then,j}; dirty.detail=true;
  // 你一旦動手，時間就要走。否則「新事件自動暫停」會讓進度條停在原地不動。
  if (!S.over && $('modal').hidden && !S.running){ S.running=true; syncSpeed(); }
}

/* 先放下：手上是普通的事，又有 STAT 在等。放下的那件記得做到哪裡，STAT 都處理完自己接回來。
   不能放下的：走路、不在藥局做的事、已經快做完的（省不到時間）、疏散這一類不是工作單的事。 */
const statWaiting=()=>pending().some(j=>j.stat);
const canPark=()=>!!S.task && !S.task.walk && !!S.task.j && !S.task.j.stat && !S.parked && S.task.remain>=2 && atPlace('pharm') && statWaiting();
function parkTask(){
  if (!canPark()) return;
  S.parked=S.task; S.task=null; log(`先放下「${S.parked.n}」，去處理 STAT。`,'l-warn');
  S.sel=pending().slice().sort(byUrgency).find(j=>j.stat).n;
  dirty.q=dirty.detail=dirty.stock=dirty.bg=true;
}
function unpark(){
  if (!S.parked || S.task || S.over || !atPlace('pharm')) return;      // 放下的都是在藥局裡做的事
  S.task=S.parked; S.parked=null; log(`回到「${S.task.n}」。`); dirty.q=dirty.detail=true;
}
/** 玩家自己按「接回來」：不在藥局就先走回去 */
function resumeParked(){ if (S.parked && !S.task && !S.over) goTo('pharm', unpark); }
/** 你手上正在處理這一張：在配、在問、在數、在貼標籤 */
const yours=j=>!!(j.counting || j.labeling || (S.parked&&S.parked.j===j) || (S.task&&S.task.j===j) || (S.taskStack||[]).some(t=>t.j===j));
