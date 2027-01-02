"use strict";
/* 還開著 STILL OPEN — 20:00 交班與夜間。檢討報告在 aar.js */

/* ---------- 9. 20:00：你走不了 ---------- */
const WAKE = [
  {id:'ctrl', n:'任何管制藥品的領用'},
  {id:'cold', n:'冷藏庫溫度異常'},
  {id:'ped',  n:'兒童的任何給藥'},
  {id:'new',  n:'新的醫囑或新收治的傷患'},
  {id:'doubt',n:'任何人對藥品有疑義'},
  {id:'none', n:'不要叫我，除非有人快死了'},
];
/** 這樣過一夜，明早的疲勞。累到封頂的人睡一覺退得比較多：不然接續第二天起，整天都是 100 */
const fatigueAfter=(mode,woken=0)=>Math.max(0,Math.min(100,eveTired()+(mode==='awake' ? S.fatigue+42
  : mode==='split' ? Math.max(0,Math.min(S.fatigue-28,S.fatigue*.55)+woken*5) : Math.max(0,Math.min(S.fatigue-34,S.fatigue*.4)))));
/** 夜間三種過法在紀錄與 AAR 裡的寫法 */
const NIGHT_N = {rest:'有代班藥師，你睡滿',awake:'整夜自己守著',split:'分段睡 4 小時並設定叫醒條件',delegate:'完整交代後睡滿'};
/** 20:00。手上的事放下來；之後不能再配藥（startWork、startBg 看 S.over），檢討報告上的數字才不會再變 */
function clockOut(){ dayDown(); S.over=true; S.running=false; S.task=null; S.taskStack=[]; S.parked=null; S.bg=null; dirty.detail=dirty.bg=true; }
/** 還沒到 20:00 就按「結束白班」：按下去就回不來了，先問一次 */
function askEndEarly(){
  if (offDay()){ if (!S.task) askRestEnd(); return; }
  const q=pending().length;
  openModal(`<h1>現在就結束白班？</h1><p class="kicker">現在 ${clock(S.t)}　·　白班到 20:00</p>
    <div class="note warn">結束之後不能再回來。沒有人接手的話，${q?`佇列裡的 <b>${q} 項</b>會算成沒有處理，`:''}之後的處方與事件也都不會發生。</div>
    ${canHand()?`<div class="note ok"><b>累了可以交棒。</b>${mateName()}接到 20:00：佇列裡的和之後的處方由他配，架上的藥照樣用掉一整天的量。他做的不列入你的評核，你去躺下，明天比較不累。</div>`:''}
    <div class="btnrow"><button class="pbtn" id="keepon" data-esc>繼續值班</button>${canHand()?'<button class="gbtn" id="handon">請同事接手到 20:00</button>':''}<button class="gbtn" id="endnow">${canHand()?'沒有人接手，直接結束':'結束白班，進入交班'}</button></div>`,
    ()=>{ $('keepon').onclick=()=>closeModal(); if ($('handon')) $('handon').onclick=()=>{ closeModal(false); mateFinish(); }; $('endnow').onclick=()=>{ closeModal(false); openHandover(); }; });
}
/* 睡前還能做多少事。白天先分裝好、先歸檔的，晚上就不用再花時間——所以三樣都留得下來的，是白天有準備的人 */
const eveCost=()=>({pack:S.packReady||activeWith('pack')?0:T.evePack, orders:T.eveOrders, ctrl:S.tidy?T.eveCtrlTidy:T.eveCtrl});
const eveLeft=()=>Math.max(0,eveBase()-(S.eve?S.eve.min:0));
function openHandover(){
  if (S.leave) eveDown(); clockOut(); S.modalQ.length=0;
  if (S.rest){ restNight(); return; }                         // 有人代班：躺下來就是早上
  const q=pending().length;
  const nightHelper = S.helpers.find(x=>x.active && x.scope.includes('night'));
  const cost=eveCost(), D=S.eve?S.eve.did:{}, walked=k=>D[k]?'checked disabled data-done="1"':'', need=(m,k)=>D[k]?'<b style="color:var(--ok)">睡前已經做好了</b>':m?`${m} 分鐘`:'<b style="color:var(--ok)">白天已經做好了</b>';
  const morning=m=>{ const v=Math.round(fatigueAfter(m)); return `明早疲勞約 ${v}${v>=EXHAUSTED?'：數藥台不幫你算':v>=TIRED?'：五對要自己核對':''}`; };
  const packHelper  = S.helpers.find(x=>x.active && x.scope.includes('pack'));
  openModal(`<h1>${eveClock()}</h1>
    <p class="kicker">依指引附表：夜班藥師編制 0 人 · 二班輪值 20:00–08:00</p>
    <div class="note warn">${S.peace?'停火四個小時了，路上的東西還沒有清乾淨，要等天亮才能走。':`你不會下班。外面的路在監視之下，你住的地方在三條街外，而且這是${dayName(DAY)}。`}
      <b>你今晚睡在這裡。</b>問題從「怎麼交班」變成「你要怎麼撐過今晚，還能有明天早上」。</div>
    ${q?`<div class="note">佇列還有 <b>${q} 項</b>未處理。</div>`:'<div class="note ok">佇列已清空。</div>'}
    <div class="note">目前疲勞 <b>${Math.round(S.fatigue)}／100</b>。
      ${nightHelper?`<b>${nightHelper.h.name}</b> 已被授權夜間值守${nightHelper.briefed?'（已完成作業簡介）':'（<b style="color:var(--warn)">未做作業簡介</b>）'}。`
        :'沒有任何人被授權夜間值守。'}</div>

    <h2>你今晚怎麼過</h2>
    <button class="opt" data-m="awake"><b>整夜自己守著</b>
      <span>所有事都經過你。代價是明天早上你會帶著滿格疲勞開始白班，而指引要求的是人員輪替，不是硬撐。<b>${morning('awake')}</b></span></button>
    <button class="opt" data-m="split"><b>分段睡 4 小時，設定叫醒條件</b>
      <span>你睡在庫備品區的行軍床上。符合條件的事會把你叫起來，其餘由現場自行處理。<b>${morning('split')}，每被叫醒一次加 5</b></span></button>
    <button class="opt" data-m="delegate"><b>完整交代後，睡滿</b>
      <span>把整夜交給現場與你授權的人。你明天才有判斷力，前提是你今天留下的東西夠清楚。<b>${morning('delegate')}</b></span></button>

    <h2>你留下什麼</h2>
    <div class="note" id="eveleft"></div>
    <label class="chk"><input type="checkbox" id="h1" data-eve="pack" ${walked('pack')||(cost.pack?'':'checked')}>
      <span><b>預先分裝備藥包並貼標</b><em class="evem">${need(cost.pack,'pack')}</em>
      <small>留觀 10 床的常用口服藥依床號分裝、標示藥名劑量時間。${packHelper?`<b style="color:var(--ok)">${packHelper.h.name} 已完成大部分分裝。</b>`:''}</small></span></label>
    <label class="chk"><input type="checkbox" id="h2" data-eve="orders" ${walked('orders')}><span><b>書面給藥指示與禁忌一覽</b><em class="evem">${need(cost.orders,'orders')}</em>
      <small>含兒童體重換算表、傷患06 Warfarin 禁 NSAID、傷患10 Penicillin 過敏、傷患09 鼻胃管不可磨粉之品項。</small></span></label>
    <label class="chk"><input type="checkbox" id="h3" data-eve="ctrl" ${walked('ctrl')}><span><b>管制藥品清點與交接簽章</b><em class="evem">${need(cost.ctrl,'ctrl')}</em>
      <small>目前登記 ${S.ctrlLedger.length} 筆${S.ctrlSkipped?`，另有 ${S.ctrlSkipped} 次未登記即取出`:''}。</small></span></label>

    <div id="wakewrap" hidden><h2>什麼事要把你叫起來</h2>
    <p class="evehint">每一項都可能真的把你叫醒一次。勾得越多，夜裡越安全，你也越沒睡。</p>
    <div class="scopegrid" id="wakebox">${WAKE.map(w=>
      `<label class="scopeitem"><input type="checkbox" data-w="${w.id}"><span>${w.n}</span></label>`).join('')}</div></div>
    <div class="field"><label>給夜班的一句話</label>
      <textarea id="hnote" placeholder="例：傷患04（6歲20kg）所有退燒止痛一律用藥水，成人錠不要動。傷患06 禁 NSAID。冷藏庫每小時記錄溫度，超過 8℃ 立刻叫我。"></textarea></div>
    <div class="btnrow"><button class="pbtn" id="hdone" disabled style="opacity:.4">先選擇你今晚怎麼過</button><button class="gbtn" id="hback" data-esc>${eveOn()?'再走走':'先在站裡走走'}</button></div>`,
    ()=>{
      $('hback').onclick=()=>{ closeModal(false); if (!eveOn()) startEve(); };
      let mode=null;
      const sh=$('sheet'), eve=[...sh.querySelectorAll('[data-eve]')], price=c=>c.dataset.done?0:cost[c.dataset.eve];
      // 剩下的時間不夠做的，就勾不下去
      const evening=()=>{ const left=eveLeft()-eve.reduce((s,c)=>s+(c.checked?price(c):0),0);
        eve.forEach(c=>{ c.disabled=!!c.dataset.done || !c.checked && price(c)>left; });
        $('eveleft').innerHTML=`睡前你大概還撐得住 <b>${eveLeft()} 分鐘</b>，還剩 <b>${left} 分鐘</b>。做不完的，今晚就沒有。`; };
      sh.querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
        mode=b.dataset.m;
        sh.querySelectorAll('.opt').forEach(x=>x.classList.remove('good'));
        b.classList.add('good');
        $('wakewrap').hidden = mode!=='split';
        const d=$('hdone'); d.disabled=false; d.style.opacity='1'; d.textContent='就這樣過今晚';
      });
      sh.querySelectorAll('.chk').forEach(l=>{ const cb=l.querySelector('input');
        l.classList.toggle('on',cb.checked);
        cb.onchange=()=>{ l.classList.toggle('on',cb.checked); evening(); }; });
      const wakes=[...sh.querySelectorAll('.scopeitem')].map(l=>({l,cb:l.querySelector('input')}));
      wakes.forEach(({cb})=>{ cb.onchange=()=>{                    // 「不要叫我」跟其他條件不能同時成立
        if (cb.checked) wakes.forEach(o=>{ if ((o.cb.dataset.w==='none')!==(cb.dataset.w==='none')) o.cb.checked=false; });
        wakes.forEach(o=>o.l.classList.toggle('on',o.cb.checked)); }; });
      evening();
      $('hdone').onclick=()=>{
        if (!mode) return;
        const wake=[...sh.querySelectorAll('[data-w]')].filter(c=>mode==='split'&&c.checked).map(c=>c.dataset.w);
        const did=c=>c.checked && (!!c.dataset.done || !c.disabled);
        S.handover={pack:did($('h1')),orders:did($('h2')),ctrl:did($('h3')),note:esc($('hnote').value.trim())};
        const n=[S.handover.pack,S.handover.orders,S.handover.ctrl].filter(Boolean).length;
        mark('P8', n>=2, `夜間準備完成 ${n}/3 項`);
        if (S.handover.note) mark('P8',true,'留下具體的夜間注意事項');
        else mark('P8',false,'未留下任何書面交代，而夜班沒有藥師');
        if (q>0) mark('P1',false,`進入夜間時仍有 ${q} 項工作未處理`);
        closeModal(false); runNight(mode, wake, nightHelper);
      };
    });
}
/* ---------- 夜裡發生的事 ----------
   照順序一格一格跑，一格一件。N 是今晚的條件（誰醒著、你留下了什麼）；push 記下一件，結果用格子的名字找（N.out），不用標題找。 */
const NIGHT_DO={
  /* 22:40 留觀區止痛 */
  med({H,helperOK,nh,other,tell,push}){
    if (other) tell(other,...(H.pack && H.orders?['ok','full']:H.orders?['mid','orders']:helperOK?['mid','helper']:['bad','none']));
    else if (H.pack && H.orders)
      push('22:40','留觀區 3 床需要口服止痛','ok','護理師直接取用你分裝貼標好的備藥包，對照書面指示給藥。沒有人需要在半夜從瓶子裡數藥。');
    else if (H.orders)
      push('22:40','留觀區 3 床需要口服止痛','mid','沒有備藥包，護理師自己從瓶子裡數，但你的書面指示讓劑量沒有出錯。花了她 25 分鐘。');
    else if (helperOK)
      push('22:40','留觀區 3 床需要口服止痛','mid',`${nh.h.name} 依你白天做的作業簡介協助取藥，數量正確，但沒有書面指示可對照，${nh.h.ta}停下來確認了三次。`);
    else
      push('22:40','留觀區 3 床需要口服止痛','bad','沒有備藥包也沒有書面指示。護理師在昏暗的藥局裡自己找藥、自己算劑量，其中一床的間隔給錯了。');
  },
  /* 01:15 兒童發燒 */
  ped({H,wakeFor,other,tell,push}){
    if (other) tell(other,...(wakeFor('ped')?['ok','wake']:H.orders?['ok','orders']:['bad','none']));
    else if (wakeFor('ped'))
      push('01:15','傷患04（6 歲、20 kg）發燒','ok','你被叫醒。你自己換算體重、用 120mg/5mL 藥水給藥，然後回去睡。這是你今晚少數幾次完全正確的事。');
    else if (H.orders)
      push('01:15','傷患04（6 歲、20 kg）發燒','ok','你的書面指示上寫著「所有退燒止痛一律用藥水，成人錠不要動」，護理師照做了。你寫下來的那一行救了這一次。');
    else
      push('01:15','傷患04（6 歲、20 kg）發燒','bad','沒有人知道那個孩子不能用成人錠。半夜一點多，一整顆成人 500 mg 錠餵了下去，那是 25 mg/kg。');
  },
  /* 03:30 管制藥品 */
  ctrl({H,wakeFor,helperOK,helperBad,nh,other,tell,push}){
    if (other) tell(other,...(wakeFor('ctrl')?['ok','wake']:H.ctrl && helperOK?['mid','helper']:helperBad?['bad','risky']:['bad','none']));
    else if (wakeFor('ctrl'))
      push('03:30','傷患12 疼痛，需要管制藥品','ok','你被叫醒，親自開鎖、取藥、逐筆登記、請護理師共同核對，然後回床上。這正是你該被叫醒的事。');
    else if (H.ctrl && helperOK)
      push('03:30','傷患12 疼痛，需要管制藥品','mid',`${nh.h.name} 依交接簿冊完成登記，但雙人核對只有${nh.h.ta}一個人簽。帳對得起來，程序不完整。`);
    else if (helperBad)
      push('03:30','傷患12 疼痛，需要管制藥品','bad',`你白天把夜間值守授權給了 ${nh.h.name}。管制藥品櫃的鑰匙在一個不該拿到它的人手上，而且簿冊沒有登記。`);
    else
      push('03:30','傷患12 疼痛，需要管制藥品','bad','沒有人能開管制藥品櫃，也沒有人敢叫你。那位傷患痛了三個小時，直到早上你自己醒來。');
  },
  /* 04:50 冷鏈 */
  cold(N){ const {E,wakeFor,push}=N;
    if (!S.genOn || S.fuel<40 || S.fridge>6){
      N.coldBad = !(E.cold || wakeFor('cold') || S.fridgeBackup || S.iceReady);
      if (!N.coldBad)
        push('04:50','冷藏庫溫度再次上升','ok','監測到了，也處理了。剩下的 Insulin 與疫苗保住。');
      else push('04:50','冷藏庫溫度再次上升','bad','沒有人被交代要看溫度。早上你走過去的時候，面板顯示 14.6℃，已經這樣好幾個小時了。');
    }
  },
  fresh({awake,wakeFor,push}){
    if (!awake && wakeFor('new'))
      push('00:10','新收治一位傷患','mid','你被叫醒。護理師其實已經照常規處理好了，只是照你的交代讓你知道。你躺回去，花了一陣子才又睡著。');
  },
  doubt({awake,wakeFor,push}){
    if (!awake && wakeFor('doubt') && !unresolvedFollowUps().length)
      push('02:20','有人對藥品有疑義','mid','護理師拿著一個藥袋來問你上面的字是不是「飯後」。是。你躺回去的時候已經快三點。');
  },
  /* 白天沒處理好的錯誤，晚上會再出現——這一段引用的是你實際犯的那一筆 */
  slips({H,E,awake,has,push}){
    unresolvedFollowUps().slice(0,2).forEach((f,i)=>{
      const s=f.src, dn=rxShort(s);
      const watched = E.see || has('doubt') || (H.orders && H.note);
      if (watched) push(i?'03:40':'02:20', `${s.pat.nm} 的狀況（${rxNo(s)} ${dn}）`, 'mid',
        `${awake?'你自己去看了他幾次。':E.see?'你睡前帶夜班去看過他，他們知道要注意什麼。':'夜班照你留下的交代特別看了他。'}白天那筆沒有處理完整，但有人在看，狀況沒有再惡化。`);
      else push(i?'03:40':'02:20', `${s.pat.nm} 的狀況（${rxNo(s)} ${dn}）`, 'bad',
        `白天那筆 ${dn} 沒有停藥評估、也沒有寫進紀錄。夜班不知道要看他，直到他的狀況變差才被發現。`);
    });
  },
  /* 夜間運補：沒有去接的，夜班照單子簽 */
  car({push}){ const car=S.eve&&S.eve.car;
    if (car){ eveSign('nurse'); const n=car.rows.filter(r=>r.seen).length, all=car.rows.length;
      push(clock(720+car.at),'夜間運補',n===all?'ok':'mid',n===all?`你在車道口逐箱點過，${car.lit?'開了一盞燈，很快就點完':'沒有開燈'}。帳面跟架上一樣。`
        :`${n?`你點了 ${n} 箱，其他 ${all-n} 箱`:`${all} 箱都`}照單子簽收。箱子裡到底有多少，明天盤點才知道。`); }
  },
  dawn(N){ const {mode,ev,push}=N;
    if (mode==='awake'){ N.fatigue=fatigueAfter(mode);
      push('06:00','天亮','mid',`你一夜沒睡。所有事都經過你，所以幾乎沒有出錯，但你現在的判斷力比昨天差得多，而${dayName(DAY+1)}的白班還是只有你一個藥師。`);
      mark('P8', false, '整夜未休息，違反人員輪替原則，隔日作業風險升高'); }
    else if (mode==='split'){ const late=ev.filter(e=>e.ok==='bad').length; N.fatigue=fatigueAfter(mode,N.woken);
      push('06:00','天亮',N.woken>3?'mid':'ok',N.woken>3?`你被叫醒 ${N.woken} 次，每一次都只睡了半小時。站撐住了，你沒有真的休息到。`
        :`你睡了大約四個小時，${N.woken?`被叫醒 ${N.woken} 次`:'沒有人來叫你'}。${late>1?`早上才知道，夜裡有${'零一兩三四五六七八九'[late]}件事沒有處理好。`:'這是這幾天最接近正常的一晚。'}`);
      mark('P8', true, '採分段休息並設定明確的叫醒條件'); }
    else { N.fatigue=fatigueAfter(mode);
      const bad=ev.filter(e=>e.ok==='bad').length;
      if (bad>=2){
        push('06:00','天亮','bad',`你睡滿了。代價是你早上一進藥局，就看見${'零一兩三四五六七八九'[bad]}件昨晚沒有人處理好的事。`);
        mark('P8', false, '完全授權夜間作業，但留下的書面與授權不足以支撐'); }
      else { push('06:00','天亮','ok','你睡滿了，而且站還在運轉。你昨天留下的東西撐住了今晚。');
        mark('P8', true, '完整的書面交代與適當授權，使夜間作業在無藥師下仍安全'); }
    }
  },
  war({push}){ if (S.who) push(...warNight().slice(0,2),'mid',warNight()[2]); },
};
/* 醒著的那一夜，同一句話換個說法 */
const upText=x=>x.replace('你被叫醒','你醒著').replace('，然後回去睡','').replace('，然後回床上','').replace('該被叫醒的事','該親自做的事');
/** 今晚的條件，和記一件事的方法 */
function nightOf(mode, wake, nh){
  const awake=mode==='awake', ev=[], has=id=>awake || wake.includes(id) && mode!=='delegate';      // 整夜醒著的人不必被叫醒
  const N={mode, wake, nh, ev, awake, has, H:S.handover, E:S.eve?S.eve.did:{}, out:{}, woken:0, coldBad:false, fatigue:0, other:null,
    helperOK: nh && nh.briefed && !nh.h.risky.includes('night'), helperBad: nh && nh.h.risky.includes('night'),
    wakeFor:id=>has(id) && !!++N.woken,            // 真的被叫醒了幾次
    push(t,title,ok,txt){ N.out[N.at]=ok; ev.push({t,title,ok,txt:awake?upText(txt):txt}); },
    tell:(c,ok,way)=>N.push(c.t,c.title,ok,nh?c[way].replace('@',nh.h.name).replace('%',nh.h.ta):c[way])};
  return N;
}
/** 接續的夜晚換一組情況，判定照舊；第一晚（和每輪完一圈）是原本那三件 */
const nightCase=k=>{ const L=NIGHT_CASES[k]; if (!L) return null; const i=(DAY-4)%(L.length+1); return i?L[i-1]:null; };
function runNight(mode, wake, nh){
  eveDown();
  const N=nightOf(mode, wake, nh), {ev,out}=N;
  for (N.at of Object.keys(NIGHT_DO)){ N.other=nightCase(N.at); NIGHT_DO[N.at](N); }
  // 夜裡的時間軸：20:00 之後的排前面，跨過午夜的接在後面
  const nk=t=>(t<'12:00'?'1':'0')+t; ev.sort((a,b)=>nk(a.t)<nk(b.t)?-1:1);
  const pain=nightCase('ctrl');
  const took=nightDoses({med:out.med, ped:{ok:out.ped,fever:!nightCase('ped')}, ctrl:{ok:out.ctrl,t:pain?pain.t:'03:30',pain:!pain||!/Diazepam/.test(pain.title)}}, !N.has('ctrl')&&N.helperBad);
  S.night={mode,wake,ev,fatigue:N.fatigue,cold:N.coldBad,took};
  ev.filter(e=>e.title!=='天亮').forEach(e=>{ if(e.ok==='bad') mark('P8',false,`${e.t} ${e.title}：未能安全處理`);
    else if (e.ok==='ok') mark('P8',true,`${e.t} ${e.title}：安全處理`); });

  openModal(`<h1>夜間</h1><p class="kicker">20:00–08:00 · 夜班藥師編制 0 人 · ${NIGHT_N[mode]}</p>
    <div class="note">${N.awake?'你整夜醒著，每件事都經過你。':wake.length?`叫醒條件：${wake.map(w=>WAKE.find(x=>x.id===w).n).join('、')}`:'未設定叫醒條件。'}</div>
    ${ev.map(e=>`<div class="note ${e.ok==='ok'?'ok':e.ok==='mid'?'warn':''}"
      style="${e.ok==='bad'?'border-left-color:var(--bad)':''}">
      <b>${e.t}　${e.title}</b><br>${e.txt}</div>`).join('')}
    <div class="note">隔日晨間疲勞：<b>${Math.round(N.fatigue)}／100</b></div>
    <div class="btnrow"><button class="pbtn" id="toaar">看檢討報告</button></div>`,
    ()=>{ $('toaar').onclick=()=>{ closeModal(false); endGame(); }; });
}
