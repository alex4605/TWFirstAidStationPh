"use strict";
/* 還開著 STILL OPEN — 20:00 交班、夜間與 AAR */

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
const fatigueAfter=(mode,woken=0)=>mode==='awake' ? Math.min(100,S.fatigue+42)
  : mode==='split' ? Math.max(0,Math.min(S.fatigue-28,S.fatigue*.55)+woken*5) : Math.max(0,Math.min(S.fatigue-34,S.fatigue*.4));
/** 夜間三種過法在紀錄與 AAR 裡的寫法 */
const NIGHT_N = {awake:'整夜自己守著',split:'分段睡 4 小時並設定叫醒條件',delegate:'完整交代後睡滿'};
/** 20:00。手上的事放下來；之後不能再配藥（startWork、startBg 看 S.over），檢討報告上的數字才不會再變 */
function clockOut(){ S.over=true; S.running=false; S.task=null; S.taskStack=[]; S.parked=null; S.bg=null; dirty.detail=dirty.bg=true; }
/** 還沒到 20:00 就按「結束白班」：按下去就回不來了，先問一次 */
function askEndEarly(){
  const q=pending().length;
  openModal(`<h1>現在就結束白班？</h1><p class="kicker">現在 ${clock(S.t)}　·　白班到 20:00</p>
    <div class="note warn">結束之後不能再回來。${q?`佇列裡的 <b>${q} 項</b>會算成沒有處理，`:''}之後的處方與事件也都不會發生。</div>
    <div class="btnrow"><button class="pbtn" id="keepon" data-esc>繼續值班</button><button class="gbtn" id="endnow">結束白班，進入交班</button></div>`,
    ()=>{ $('keepon').onclick=()=>closeModal(); $('endnow').onclick=()=>{ closeModal(false); openHandover(); }; });
}
/* 睡前還能做多少事。白天先分裝好、先歸檔的，晚上就不用再花時間——所以三樣都留得下來的，是白天有準備的人 */
const eveCost=()=>({pack:S.packReady||activeWith('pack')?0:T.evePack, orders:T.eveOrders, ctrl:S.tidy?T.eveCtrlTidy:T.eveCtrl});
const eveLeft=()=>S.fatigue>=EXHAUSTED?T.eveTired:T.eve;
function openHandover(){
  clockOut(); S.modalQ.length=0;
  const q=pending().length;
  const nightHelper = S.helpers.find(x=>x.active && x.scope.includes('night'));
  const cost=eveCost(), need=m=>m?`${m} 分鐘`:'<b style="color:var(--ok)">白天已經做好了</b>';
  const morning=m=>{ const v=Math.round(fatigueAfter(m)); return `明早疲勞約 ${v}${v>=EXHAUSTED?'：數藥台不幫你算':v>=TIRED?'：五對要自己核對':''}`; };
  const packHelper  = S.helpers.find(x=>x.active && x.scope.includes('pack'));
  openModal(`<h1>20:00</h1>
    <p class="kicker">依指引附表：夜班藥師編制 0 人 · 二班輪值 20:00–08:00</p>
    <div class="note warn">${S.peace?'停火四個小時了，路上的東西還沒有清乾淨，要等天亮才能走。':`你不會下班。外面的路在監視之下，你住的地方在三條街外，而且這是${dayName(DAY)}。`}
      <b>你今晚睡在這裡。</b>問題從「怎麼交班」變成「你要怎麼撐過今晚，還能有明天早上」。</div>
    ${q?`<div class="note">佇列還有 <b>${q} 項</b>未處理。</div>`:'<div class="note ok">佇列已清空。</div>'}
    <div class="note">目前疲勞 <b>${Math.round(S.fatigue)}／100</b>。
      ${nightHelper?`<b>${nightHelper.h.name}</b> 已被授權夜間值守${nightHelper.briefed?'（已完成作業簡介）':'（<b style="color:var(--warn)">未做作業簡介</b>）'}。`
        :'沒有任何人被授權夜間值守。'}</div>

    <h2>你今晚怎麼過</h2>
    <button class="opt" data-m="awake"><b>整夜自己守著</b>
      <span>所有事都經過你。代價是明天早上你會帶著滿格疲勞開始白班——而指引要求的是人員輪替，不是硬撐。<b>${morning('awake')}</b></span></button>
    <button class="opt" data-m="split"><b>分段睡 4 小時，設定叫醒條件</b>
      <span>你睡在庫備品區的行軍床上。符合條件的事會把你叫起來，其餘由現場自行處理。<b>${morning('split')}，每被叫醒一次加 5</b></span></button>
    <button class="opt" data-m="delegate"><b>完整交代後，睡滿</b>
      <span>把整夜交給現場與你授權的人。你明天才有判斷力——前提是你今天留下的東西夠清楚。<b>${morning('delegate')}</b></span></button>

    <h2>你留下什麼</h2>
    <div class="note" id="eveleft"></div>
    <label class="chk"><input type="checkbox" id="h1" data-eve="pack" ${cost.pack?'':'checked'}>
      <span><b>預先分裝備藥包並貼標</b><em class="evem">${need(cost.pack)}</em>
      <small>留觀 10 床的常用口服藥依床號分裝、標示藥名劑量時間。${packHelper?`<b style="color:var(--ok)">${packHelper.h.name} 已完成大部分分裝。</b>`:''}</small></span></label>
    <label class="chk"><input type="checkbox" id="h2" data-eve="orders"><span><b>書面給藥指示與禁忌一覽</b><em class="evem">${need(cost.orders)}</em>
      <small>含兒童體重換算表、傷患06 Warfarin 禁 NSAID、傷患10 Penicillin 過敏、傷患09 鼻胃管不可磨粉之品項。</small></span></label>
    <label class="chk"><input type="checkbox" id="h3" data-eve="ctrl"><span><b>管制藥品清點與交接簽章</b><em class="evem">${need(cost.ctrl)}</em>
      <small>目前登記 ${S.ctrlLedger.length} 筆${S.ctrlSkipped?`，另有 ${S.ctrlSkipped} 次未登記即取出`:''}。</small></span></label>

    <div id="wakewrap" hidden><h2>什麼事要把你叫起來</h2>
    <p class="evehint">每一項都可能真的把你叫醒一次。勾得越多，夜裡越安全，你也越沒睡。</p>
    <div class="scopegrid" id="wakebox">${WAKE.map(w=>
      `<label class="scopeitem"><input type="checkbox" data-w="${w.id}"><span>${w.n}</span></label>`).join('')}</div></div>
    <div class="field"><label>給夜班的一句話</label>
      <textarea id="hnote" placeholder="例：傷患04（6歲20kg）所有退燒止痛一律用藥水，成人錠不要動。傷患06 禁 NSAID。冷藏庫每小時記錄溫度，超過 8℃ 立刻叫我。"></textarea></div>
    <div class="btnrow"><button class="pbtn" id="hdone" disabled style="opacity:.4">先選擇你今晚怎麼過</button></div>`,
    ()=>{
      let mode=null;
      const sh=$('sheet'), eve=[...sh.querySelectorAll('[data-eve]')], price=c=>cost[c.dataset.eve];
      // 剩下的時間不夠做的，就勾不下去
      const evening=()=>{ const left=eveLeft()-eve.reduce((s,c)=>s+(c.checked?price(c):0),0);
        eve.forEach(c=>{ c.disabled=!c.checked && price(c)>left; });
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
        const did=c=>c.checked && !c.disabled;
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
function runNight(mode, wake, nh){
  const H=S.handover;
  const awake = mode==='awake', has = id => awake || wake.includes(id) && mode!=='delegate';      // 整夜醒著的人不必被叫醒
  let woken=0; const wakeFor=id=>has(id) && !!++woken;            // 真的被叫醒了幾次
  const helperOK = nh && nh.briefed && !nh.h.risky.includes('night');
  const helperBad = nh && nh.h.risky.includes('night');
  const ev=[];
  const up=x=>x.replace('你被叫醒','你醒著').replace('，然後回去睡','').replace('，然後回床上','').replace('該被叫醒的事','該親自做的事');
  const push=(t,title,ok,txt)=>ev.push({t,title,ok,txt:awake?up(txt):txt});

  /* 接續的夜晚換一組情況，判定照舊；第一晚（和每輪完一圈）是原本那三件 */
  const other=k=>{ const L=NIGHT_CASES[k], i=(DAY-4)%(L.length+1); return i?L[i-1]:null; };
  const tell=(c,ok,way)=>push(c.t,c.title,ok,nh?c[way].replace('@',nh.h.name).replace('%',nh.h.ta):c[way]);

  // 22:40 留觀區止痛
  const med=other('med'), ped=other('ped'), ctrl=other('ctrl');
  if (med) tell(med,...(H.pack && H.orders?['ok','full']:H.orders?['mid','orders']:helperOK?['mid','helper']:['bad','none']));
  else if (H.pack && H.orders)
    push('22:40','留觀區 3 床需要口服止痛','ok','護理師直接取用你分裝貼標好的備藥包，對照書面指示給藥。沒有人需要在半夜從瓶子裡數藥。');
  else if (H.orders)
    push('22:40','留觀區 3 床需要口服止痛','mid','沒有備藥包，護理師自己從瓶子裡數，但你的書面指示讓劑量沒有出錯。花了她 25 分鐘。');
  else if (helperOK)
    push('22:40','留觀區 3 床需要口服止痛','mid',`${nh.h.name} 依你白天做的作業簡介協助取藥，數量正確，但沒有書面指示可對照，${nh.h.ta}停下來確認了三次。`);
  else
    push('22:40','留觀區 3 床需要口服止痛','bad','沒有備藥包也沒有書面指示。護理師在昏暗的藥局裡自己找藥、自己算劑量，其中一床的間隔給錯了。');

  // 01:15 兒童發燒
  if (ped) tell(ped,...(wakeFor('ped')?['ok','wake']:H.orders?['ok','orders']:['bad','none']));
  else if (wakeFor('ped'))
    push('01:15','傷患04（6 歲、20 kg）發燒','ok','你被叫醒。你自己換算體重、用 120mg/5mL 藥水給藥，然後回去睡。這是你今晚少數幾次完全正確的事。');
  else if (H.orders)
    push('01:15','傷患04（6 歲、20 kg）發燒','ok','你的書面指示上寫著「所有退燒止痛一律用藥水，成人錠不要動」，護理師照做了。你寫下來的那一行救了這一次。');
  else
    push('01:15','傷患04（6 歲、20 kg）發燒','bad','沒有人知道那個孩子不能用成人錠。半夜一點多，一整顆成人 500 mg 錠餵了下去——那是 25 mg/kg。');

  // 03:30 管制藥品
  if (ctrl) tell(ctrl,...(wakeFor('ctrl')?['ok','wake']:H.ctrl && helperOK?['mid','helper']:helperBad?['bad','risky']:['bad','none']));
  else if (wakeFor('ctrl'))
    push('03:30','傷患12 疼痛，需要管制藥品','ok','你被叫醒，親自開鎖、取藥、逐筆登記、請護理師共同核對，然後回床上。這正是你該被叫醒的事。');
  else if (H.ctrl && helperOK)
    push('03:30','傷患12 疼痛，需要管制藥品','mid',`${nh.h.name} 依交接簿冊完成登記，但雙人核對只有${nh.h.ta}一個人簽。帳對得起來，程序不完整。`);
  else if (helperBad)
    push('03:30','傷患12 疼痛，需要管制藥品','bad',`你白天把夜間值守授權給了 ${nh.h.name}。管制藥品櫃的鑰匙在一個不該拿到它的人手上，而且簿冊沒有登記。`);
  else
    push('03:30','傷患12 疼痛，需要管制藥品','bad','沒有人能開管制藥品櫃，也沒有人敢叫你。那位傷患痛了三個小時，直到早上你自己醒來。');

  // 04:50 冷鏈
  const coldRisk = !S.genOn || S.fuel<40 || S.fridge>6;
  if (coldRisk){
    if (wakeFor('cold') || S.fridgeBackup || S.iceReady)
      push('04:50','冷藏庫溫度再次上升','ok','監測到了，也處理了。剩下的 Insulin 與疫苗保住。');
    else
      push('04:50','冷藏庫溫度再次上升','bad','沒有人被交代要看溫度。早上你走過去的時候，面板顯示 14.6℃，已經這樣好幾個小時了。');
  }
  if (!awake && wakeFor('new'))
    push('00:10','新收治一位傷患','mid','你被叫醒。護理師其實已經照常規處理好了，只是照你的交代讓你知道。你躺回去，花了一陣子才又睡著。');
  // 白天沒處理好的錯誤，晚上會再出現——這一段引用的是你實際犯的那一筆
  if (!awake && wakeFor('doubt') && !unresolvedFollowUps().length)
    push('02:20','有人對藥品有疑義','mid','護理師拿著一個藥袋來問你上面的字是不是「飯後」。是。你躺回去的時候已經快三點。');
  unresolvedFollowUps().slice(0,2).forEach((f,i)=>{
    const s=f.src, dn=rxShort(s);
    const watched = has('doubt') || (H.orders && H.note);
    if (watched) push(i?'03:40':'02:20', `${s.pat.nm} 的狀況（${rxNo(s)} ${dn}）`, 'mid',
      `${awake?'你自己去看了他幾次。':'夜班照你留下的交代特別看了他。'}白天那筆沒有處理完整，但有人在看，狀況沒有再惡化。`);
    else push(i?'03:40':'02:20', `${s.pat.nm} 的狀況（${rxNo(s)} ${dn}）`, 'bad',
      `白天那筆 ${dn} 沒有停藥評估、也沒有寫進紀錄。夜班不知道要看他，直到他的狀況變差才被發現。`);
  });
  // 疲勞
  let fatigue;
  if (mode==='awake'){ fatigue=fatigueAfter(mode);
    push('06:00','天亮','mid',`你一夜沒睡。所有事都經過你，所以幾乎沒有出錯——但你現在的判斷力比昨天差得多，而${dayName(DAY+1)}的白班還是只有你一個藥師。`);
    mark('P8', false, '整夜未休息，違反人員輪替原則，隔日作業風險升高'); }
  else if (mode==='split'){ const late=ev.filter(e=>e.ok==='bad').length; fatigue=fatigueAfter(mode,woken);
    push('06:00','天亮',woken>3?'mid':'ok',woken>3?`你被叫醒 ${woken} 次，每一次都只睡了半小時。站撐住了，你沒有真的休息到。`
      :`你睡了大約四個小時，${woken?`被叫醒 ${woken} 次`:'沒有人來叫你'}。${late>1?`早上才知道，夜裡有${'零一兩三四五六七八九'[late]}件事沒有處理好。`:'這是這幾天最接近正常的一晚。'}`);
    mark('P8', true, '採分段休息並設定明確的叫醒條件'); }
  else { fatigue=fatigueAfter(mode);
    const bad=ev.filter(e=>e.ok==='bad').length;
    if (bad>=2){
      push('06:00','天亮','bad',`你睡滿了。代價是你早上一進藥局，就看見${'零一兩三四五六七八九'[bad]}件昨晚沒有人處理好的事。`);
      mark('P8', false, '完全授權夜間作業，但留下的書面與授權不足以支撐'); }
    else { push('06:00','天亮','ok','你睡滿了，而且站還在運轉。你昨天留下的東西撐住了今晚。');
      mark('P8', true, '完整的書面交代與適當授權，使夜間作業在無藥師下仍安全'); }
  }
  if (S.who) push(...warNight().slice(0,2),'mid',warNight()[2]);
  // 夜裡的時間軸：20:00 之後的排前面，跨過午夜的接在後面
  const nk=t=>(t<'12:00'?'1':'0')+t; ev.sort((a,b)=>nk(a.t)<nk(b.t)?-1:1);
  S.night={mode,wake,ev,fatigue};
  ev.filter(e=>e.title!=='天亮').forEach(e=>{ if(e.ok==='bad') mark('P8',false,`${e.t} ${e.title}：未能安全處理`);
    else if (e.ok==='ok') mark('P8',true,`${e.t} ${e.title}：安全處理`); });

  openModal(`<h1>夜間</h1><p class="kicker">20:00–08:00 · 夜班藥師編制 0 人 · ${NIGHT_N[mode]}</p>
    <div class="note">${awake?'你整夜醒著，每件事都經過你。':wake.length?`叫醒條件：${wake.map(w=>WAKE.find(x=>x.id===w).n).join('、')}`:'未設定叫醒條件。'}</div>
    ${ev.map(e=>`<div class="note ${e.ok==='ok'?'ok':e.ok==='mid'?'warn':''}"
      style="${e.ok==='bad'?'border-left-color:var(--bad)':''}">
      <b>${e.t}　${e.title}</b><br>${e.txt}</div>`).join('')}
    <div class="note">隔日晨間疲勞：<b>${Math.round(fatigue)}／100</b></div>
    <div class="btnrow"><button class="pbtn" id="toaar">看檢討報告</button></div>`,
    ()=>{ $('toaar').onclick=()=>{ closeModal(false); endGame(); }; });
}

/* ---------- 10. AAR ---------- */
const grade = r => r>=0.8?0:r>=0.5?1:2;
/** 有問題的處方裡，你處理對的有幾張：攔下、換對、先給一劑（只限庫存不足），或提出疑慮後對方堅持、你照配並註記 */
function flaggedTally(){
  const all = S.jobs.filter(j=>j.kind==='rx' && j.flag && !j.reissued);
  return {all, ok:all.filter(j=>j.caught || (j.insisted&&j.annotated) || (j.partialOnly&&j.flag==='stock'))};
}
function verdict(k){ const e=S.comp[k],t=e.good+e.bad; if(!t)return 3;
  const v=grade(e.good/t); if (k!=='P1') return v;
  /* 一班三十張處方有二十幾張本來就沒問題，光看比例的話，不看就全部照配也會是「達成」。
     所以 P1 另外看有問題的那幾張處理對了幾成，兩個取比較差的。 */
  const f=flaggedTally(); return f.all.length ? Math.max(v, grade(f.ok.length/f.all.length)) : v; }
const VN=['達成','有條件達成','未達成','本場未評估'];
/* 白班結算：整場只做一次 */
function settle(){
  mark('P4', S.counted, S.counted?`完成藥品盤點與效期查核${(S.counts||[]).length>1?`（共 ${S.counts.length} 次）`:''}`:'全場未執行藥品盤點');
  /* 用完不等於管理失敗——藥本來就是要給出去的。
     失敗的是：明明有補給車來過，你卻沒有替這一項開口。 */
  const outs = DRUGS.filter(d=>d.have<=0);
  const gives = S.jobs.filter(j=>j.kind==='logi' && j.mode==='give' && j.status==='done');
  const asked = new Set(gives.flatMap(j=>j.pickedAt||[]));
  const missedAsk = gives.length ? outs.filter(d=>!asked.has(d.id)) : [];
  if (missedAsk.length) mark('P4',false,`${missedAsk.map(drugShort).join('、')} 已歸零，補給到站時未提出請求`);
  else if (outs.length) log(`白班結束時已歸零：${outs.map(drugShort).join('、')}。`,'l-warn');
  if (S.scope) mark('P9',false,`${S.scope} 次選擇超出${cert()?` ${cert()} `:''}執業範圍的處置`);
}
/** AAR 的一段明細：標題寫得出有幾筆，點開才看內容 */
const fold=(title,html,n,open)=>{ const k=n||(html.match(/<tr>/g)||[]).length-1;
  return `<details class="ver aarf"${open?' open':''}><summary>${title}${k>0?`<em>${k}</em>`:''}</summary>${html}</details>`; };
/** 有問題的處方攔下幾成。一張都沒遇到就沒有這個數字，不能寫 100% */
const catchRate=(flagged,caught)=>flagged.length?Math.round(caught.length/flagged.length*100)+'%':'—';
/** AAR 的表格：heads 用逗號分開；沒有內容就回傳空字串，由呼叫的人決定要說什麼 */
const aarTable=(heads,rows)=>rows?`<div class="tblwrap"><table><tr>${heads.split(',').map(h=>`<th>${h}</th>`).join('')}</tr>${rows}</table></div>`:'';
/** AAR 最上面的數字格：[標題, 數字]。一格一個，手機上自動折成幾排 */
const statTiles=L=>`<dl class="stat">${L.map(([n,v])=>`<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
/** 其他的數字收起來；沒發生的（0、否）不佔格子，合成一行 */
const moreStats=L=>{ const nil=([,v])=>v===0||v==='0／0'||v==='否', has=L.filter(x=>!nil(x)), no=L.filter(nil);
  return `<details class="ver"><summary>更多數字</summary>${has.length?statTiles(has):''}${no.length?`<p class="evehint">沒有發生：${no.map(x=>x[0]).join('、')}</p>`:''}</details>`; };
/** 評核紀錄的一行。紀錄自己就有時間的（夜裡的事、冷藏溫度），不再加記下來的時間 */
const evLine=e=>/^\d\d:\d\d/.test(e.txt)?e.txt.replace(' ','　'):`${e.t}　${e.txt}`;
const doneJobs=kind=>S.jobs.filter(j=>j.kind===kind&&j.status==='done');
/* 檢討報告的每一段怎麼寫：都是把今天做過的某一類工作排成表格列。沒有紀錄就回傳空字串 */
const AAR={
  /* 最上面先講重點：漏出去的、最弱的一項、做得好的一件。都是下面紀錄裡的事，只是先挑出來 */
  first:(missed,tally)=>{
    const L=[], worst=Object.keys(COMP).filter(k=>S.comp[k].bad && !(k==='P1'&&missed.length))
      .sort((a,b)=>verdict(b)-verdict(a) || S.comp[b].bad-S.comp[a].bad)[0], got=tally.ok[0];
    if (missed.length) L.push(['bad',`${missed.length} 張有問題的處方流出去了`, missed.slice(0,3).map(j=>`#${num(j)} ${j.pat.nm}　${drugShort(j.drug)}：${REASON_N[j.flag]}`).join('<br>')+(missed.length>3?`<br>另外 ${missed.length-3} 張列在下面的明細。`:'')]);
    const goal=todayGoal(), now=goal&&verdict(goal), was=goal&&CARRY.verdicts[goal];
    if (worst){ const bad=S.comp[worst].ev.filter(x=>!x.good), e=bad.filter(x=>!x.env).slice(-1)[0]||bad.slice(-1)[0], n=COMP[worst][0];
      L.push(['warn',S.peace?`還可以更好的一項：${n}`:worst!==goal?`下一班先顧這一項：${n}`:now<was?`比昨天好，還沒到位：${n}`:`連續兩天沒做好，下一班先顧這一項：${n}`, e?evLine(e):COMP[worst][1]]); }
    if (goal && goal!==worst && now<3){ const n=COMP[goal][0];
      if (now===0) L.push(['ok',`昨天沒做好的，今天做到了：${n}`,`從「${VN[was]}」到「${VN[0]}」。`]);
      else L.push(['warn',now<was?`比昨天好，還沒到位：${n}`:`連續兩天沒做好：${n}`,`昨天「${VN[was]}」，今天「${VN[now]}」。`]); }
    if (got) L.push(['ok',`有問題的 ${tally.all.length} 張裡，你處理對了 ${tally.ok.length} 張`, `例如 #${num(got)} ${got.pat.nm}　${drugShort(got.drug)}：${REASON_N[got.flag]}`]);
    return L.length?`<h2>先看這幾件</h2>${L.map(([c,t,x])=>`<div class="note ${c==='bad'?'':c}"${c==='bad'?' style="border-left-color:var(--bad)"':''}><b>${t}</b><br>${x}</div>`).join('')}<h2>今天的數字</h2>`:'';
  },
  gone:()=>S.jobs.filter(j=>j.status==='gone').map(j=>`<tr><td>${clock(j.issued)}</td><td>${clock(j.doneAt)}</td>
    <td class="kw">#${num(j)}　${ROW[j.kind](j).title}</td><td>${j.gone}</td></tr>`).join(''),
  returned:()=>S.decisions.filter(d=>!d.cold).map(d=>`<tr><td>${d.t}</td>
    <td class="kw">#${String(d.rx).padStart(2,'0')} ${d.pat}</td>
    <td>${d.reason}<br><span class="sm">${d.txt||'（未附替代建議）'}</span></td>
    <td class="verd ${d.right?'v0':(d.hadFlag?'v1':'v2')}">${d.right?'攔截正確':(d.hadFlag?'理由有誤':'過度阻擋')}</td></tr>`).join(''),
  consults:()=>doneJobs('con').map(j=>{
    const o=j.opts[j.picked];
    return `<tr><td>${clock(j.doneAt)}</td><td>${j.who}</td>
      <td>${o.t}<br><span class="sm">${o.fb}</span>${better(j.opts,o)}</td>
      <td class="verd ${byV(o.v,'v0','v1','v2')}">${byV(o.v,'正確','不完整','錯誤')}</td></tr>`;
  }).join(''),
  emt:()=>doneJobs('emt').map(j=>
    `<div class="note emt"><b>${clock(j.doneAt)}　${j.title}</b><br>` +
    j.res.map((r,i)=>`${byV(r.v,'✓','△','✗')}　${r.t}<br>
      <span class="sm">${r.fb}</span>${better(j.steps[i].opts,r)}`).join('<br>') + '</div>').join(''),
  teaching:()=>doneJobs('edu').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.pat.nm}</td><td>${j.topic}
       ${j.byHelper?`<br><span class="sm">由 ${j.byHelper} 執行</span>`:''}</td>
     <td class="verd ${passed(j)?'v0':'v2'}">正確 ${j.score[0]}／錯誤 ${j.score[1]}</td></tr>`).join(''),
  helpers:()=>doneJobs('help').map(j=>{
    const h=j.h, risky=(j.scope||[]).filter(s=>h.risky.includes(s));
    const rc=S.helpers.find(r=>r.h===h);
    const stay = rc ? (rc.active ? `在站至白班結束（${Math.round(S.t-rc.joinedAt)} 分）`
      : `在站 ${Math.round((rc.leftAt||S.t)-rc.joinedAt)} 分　·　${h.leaveWhy||'離開'}`) : '';
    const v = j.declined ? (h.verify==='bad'?0:1) : (risky.length?2:(j.verified==='doc'?0:1));
    return `<tr><td>${h.name}<br><span class="sm">${h.skill}${
      h.lang?`・會講${h.lang}`:''}${stay?'<br>'+stay:''}</span></td>
      <td>${j.verified==='doc'?'查驗證件與經歷':j.verified?'僅聽其自述':'未查核'}
        <br><span class="sm">${h.verifyTxt.replace(/<[^>]+>/g,'')}</span></td>
      <td>${j.declined?'婉拒':((j.scope||[]).map(s=>SCOPES[s].n).join('、')||'不授權任何項目')}
        ${j.briefed?'<br><span style="color:var(--ok);font-size:12px">已完成作業簡介</span>':(j.declined?'':'<br><span style="color:var(--warn);font-size:12px">未做作業簡介</span>')}</td>
      <td class="verd v${v}">${v===0?'適當':v===1?'可再商榷':'超出範圍'}</td></tr>`;
  }).join(''),
  support:()=>doneJobs('ass').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.title}</td><td>${j.who}</td>
     <td class="verd ${passed(j)?'v0':'v2'}">正確 ${j.score[0]}／錯誤 ${j.score[1]}</td></tr>`).join(''),
  cbrne:()=>{ const cbrJ=doneJobs('cbr')[0];
    return cbrJ ? `<p><b>${cbrJ.title}</b></p>` +
      (S.contaminated?'<div class="note" style="border-left-color:var(--bad)"><b>急救站曾遭污染。</b>未除污即進站，後果不只是那三名傷患。</div>':'') +
      resNotes(cbrJ.res,cbrJ.steps) : ''; },
  supplies:()=>doneJobs('logi').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.c.f}<br><span class="sm">${j.mode==='give'?'補給到站':'前來徵調'}</span></td>
     <td>${j.mode==='give'?((j.got&&j.got.length)?j.got.join('、'):'未提出任何需求')
        :((j.gave&&j.gave.length)?j.gave.join('、')+(j.recAt?'（已辦紀錄）':'<b style="color:var(--warn)">（未辦紀錄）</b>'):'拒絕調出')}</td>
     <td style="color:var(--ink-faint);font-size:12px">${j.whyAt||'（未說明）'}</td></tr>`).join(''),
  language:()=>doneJobs('lang').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.nm}（${j.flagTxt}）</td>
     <td class="verd ${j.score[2]?'v2':(passed(j)?'v0':'v1')}">
       ${j.score[2]?'涉及身分推測':(passed(j)?'完整':'不完整')}
       <br><span class="sm">正確 ${j.score[0]}／不當 ${j.score[1]}</span></td></tr>`).join(''),
  night:()=>S.night ? fold('夜間（無藥師編制）',`    <div class="note">你的選擇：<b>${NIGHT_N[S.night.mode]}</b>　·
      叫醒條件：${S.night.wake.length&&S.night.mode!=='delegate'?S.night.wake.map(w=>WAKE.find(x=>x.id===w).n).join('、'):'未設定'}</div>
    ${S.night.ev.map(e=>`<div class="note ${e.ok==='ok'?'ok':e.ok==='mid'?'warn':''}"
      style="${e.ok==='bad'?'border-left-color:var(--bad)':''}"><b>${e.t}　${e.title}</b><br>${e.txt}</div>`).join('')}`) : '',
  cold:()=>S.decisions.filter(d=>d.cold).map(d=>
    `<div class="note cold"><b>${d.t}　冷鏈處置</b><br>${d.choice}<br>${d.txt||'（未記錄理由）'}</div>`).join(''),
  prescribers:rxs=>PRESCRIBERS.map(d=>{
    const mine=rxs.filter(j=>j.by===d.n);
    if (!mine.length) return '';
    const bd=mine.filter(j=>j.flag).length;
    const ct=mine.filter(j=>j.caught).length;
    return `<tr><td class="kw"><b>${d.n}</b></td><td style="color:var(--ink-faint)">${d.sp}</td>
      <td>${mine.length}</td>
      <td style="color:${bd?'var(--warn)':'var(--ink-dim)'}">${bd}${bd?`（${Math.round(bd/mine.length*100)}%）`:''}</td>
      <td class="num" style="color:${bd&&ct===bd?'var(--ok)':bd?'var(--bad-tx)':'var(--ink-faint)'}">${bd?ct+'／'+bd:'—'}</td></tr>`;
    }).join(''),
  followUps:()=>S.jobs.filter(j=>j.kind==='fu').map(j=>{ const o=j.status==='done'?j.opts[j.picked]:null;
    return `<tr><td>${clock(j.issued)}</td><td>${j.who}<br><span class="sm">回到 ${rxNo(j.src)}</span></td>
      <td>${j.q}</td><td class="verd ${!o?'v2':byV(o.v,'v0','v1','v2')}">${!o?'沒有處理':byV(o.v,'如實處理','紀錄未跟上','處理不當')}</td></tr>`; }).join(''),
  foreign:()=>doneJobs('idn').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.from}</td>
      <td>${j.items.map(x=>x.brand).join('<br>')}</td>
      <td class="verd ${j.skipped?'v2':'v0'}">${j.skipped?'未辨識即上架':'已比對後入庫'}</td></tr>`
    ).join(''),
  offlist:()=>doneJobs('odd').map(j=>{ const o=j.opts[j.picked]; return `<tr><td>${clock(j.doneAt)}</td><td>${j.who}</td><td>${OFFLIST[j.id].n}</td><td>${o.t}${o.v==='good'?'':`<br><span class="sm">${o.fb}</span>`}</td><td class="verd ${byV(o.v,'v0','v1','v2')}">${byV(o.v,'正確','不完整','錯誤')}</td></tr>`; }).join(''),
  mixed:()=>doneJobs('mix').map(j=>{ const v=!mixRight(j)?2:passed(j)?0:1; return `<tr><td>${clock(j.doneAt)}</td><td>${j.title}</td><td>${mixNum(j)} ${j.unit}${mixRight(j)?'':`<br><span class="sm">應該是 ${j.ans} ${j.unit}。${j.how}</span>`}</td><td class="verd v${v}">${['正確','步驟有誤','算錯了'][v]}</td></tr>`; }).join(''),
  flows:()=>doneJobs('flow').map(j=>`<tr><td>${clock(j.doneAt)}</td><td>${j.title}</td><td>${j.rows.map((r,i)=>flowMark(j,i)==='good'?'':`${r.n||(OFFLIST[r.id]||{}).n}：${{recv:()=>`你寫「${flowCh(j)[j.ans[i]]}」，應該是「${flowCh(j)[r.err]}」`, bags:()=>`${r.nm}，你寫「${flowCh(j)[j.ans[i]]}」，應該是「${flowCh(j)[r.err]}」`, pack:()=>`你給 ${j.ans[i]} 排，要 ${r.ans} 排`, fefo:()=>r.lab, recall:()=>`批號 ${r.batch}`}[j.mode]()}`).filter(Boolean).join('<br>')||'全部正確'}</td><td class="verd v${j.score[1]?2:j.score[2]?1:0}">${j.score[0]}／${j.rows.length}</td></tr>`).join(''),
  scavenged:()=>doneJobs('scav').map(j=>`
    <p style="color:var(--ink-faint);font-size:13px">${clock(j.doneAt)}　·　${j.from.who}　·　${j.from.where}　·
    ${j.recAt?'來源已登記':'<b style="color:var(--warn)">來源未登記</b>'}</p>
    <div class="tblwrap"><table><tr><th>品項</th><th>你的處理</th><th>應該</th><th>判定</th></tr>
    ${j.rows.map((r,i)=>{ const v=j.result.rows[i];
    return `<tr><td>${r.name}${r.packTxt?`<br><span class="sm">${r.packTxt}</span>`:''}</td>
      <td>${v.label}</td><td>${v.should}</td>
      <td class="verd ${byV(v.v,'v0','v1','v2')}">${byV(v.v,'正確','可以更好','錯誤')}${
        v.v!=='good'&&v.note?`<br><span style="font-weight:400;font-size:12px">${v.note}</span>`:''}</td></tr>`; }).join('')}
    </table></div>`).join(''),
  crowd:()=>doneJobs('crowd').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.title}<br>
      <span class="sm">${j.who}</span></td>
     <td>${j.helperTook||'你自己'}</td>
     <td class="verd ${j.score[2]?'v2':(passed(j)?'v0':'v1')}">
       ${j.score[2]?'以藥物處理情緒':(passed(j)?'處理適當':'不完整')}
       <br><span class="sm">適當 ${j.score[0]}／不適當 ${j.score[1]}</span></td></tr>`
    ).join(''),
  stock:()=>DRUGS.filter(d=>d.have<d.q).sort((a,b)=>(a.have/a.q)-(b.have/b.q)).slice(0,10).map(d=>
    `<tr><td>${d.n}</td><td class="num">${d.q} ${d.u}</td><td class="num" style="color:${d.have<=0?'var(--bad-tx)':d.have/d.q<.3?'var(--warn)':'var(--ink-dim)'}">${d.have} ${d.u}</td></tr>`).join(''),
};
function endGame(){
  clockOut(); $('btn-aar').textContent='檢討報告';
  const rxs = S.jobs.filter(j=>j.kind==='rx');
  const tally = flaggedTally(), flagged = tally.all;
  const caught = flagged.filter(j=>j.caught);      // 跟「正確攔截」那一欄同一個標準
  const rate = catchRate(flagged,caught);
  if (!S.settled){ S.settled=true; settle(); saveNextDay(); }     // AAR 可以重開，評核不能每開一次就多記一筆

  /* 這一場沒遇到的能力不各佔一列，集中成最後一行 */
  const idle = Object.keys(COMP).filter(k=>verdict(k)===3);
  const rows = Object.keys(COMP).filter(k=>!idle.includes(k)).map(k=>{
    const v=verdict(k), e=S.comp[k];
    const ev = e.ev.filter(x=>!x.good).slice(-2).concat(e.ev.filter(x=>x.good).slice(-1))
      .map(evLine).join('<br>') || '無紀錄';
    return `<div class="cmrow"><span class="cid">${k}</span>
      <span><b>${COMP[k][0]}</b><span class="cev">${k==='P1'&&flagged.length?`有問題的處方 ${flagged.length} 張，處理對 ${tally.ok.length} 張<br>`:''}${ev}</span></span>
      <span class="verd v${v}">${VN[v]}</span></div>`;
  }).join('');
  const missed = rxs.filter(leaked);
  const missRows = missed.map(j=>`<tr><td class="kw">#${num(j)} ${j.pat.nm}</td>
    <td>${j.drug.n}<br><span class="sm">${j.dose}</span></td>
    <td><b style="color:var(--bad-tx)">${REASON_N[j.flag]}</b><br>
    <span class="sm">${j.why||''}</span></td></tr>`).join('');

  const coldDec=AAR.cold();
  /* 沒有紀錄的項目不各佔一段：集中成最後一行 */
  const none=[], sect=(title,html)=>html?fold(title,html):(none.push(title),'');
  const sections=[
    sect('跨職類諮詢',aarTable('時間,來源,你的回覆,判定',AAR.consults())),
    sect('用藥衛教',aarTable('時間,對象,主題,判定',AAR.teaching())),
    sect(`${cert()?cert()+' ':''}現場處置`,AAR.emt()),
    sect('站內幫手：查核、授權與督導',aarTable('對象,你做的查核,授權範圍,判定',AAR.helpers())),
    sect('支援性作業',aarTable('時間,作業,請託者,判定',AAR.support())),
    sect('CBRNE 應變',AAR.cbrne()),
    sect('外來品項辨識',aarTable('時間,來源,品項,判定',AAR.foreign())),
    sect('志工搜刮回來的藥',AAR.scavenged()),
    sect('非標準品項',aarTable('時間,誰來要,品項,你的處理,判定',AAR.offlist())),
    sect('臨場調製',aarTable('時間,調什麼,你算的,判定',AAR.mixed())),
    sect('出入庫',aarTable('時間,做什麼,哪裡不對,正確',AAR.flows())),
    sect('物資調撥與外部協調',aarTable('時間,對象,結果,理由',AAR.supplies())),
    sect('現場秩序與情緒處理',aarTable('時間,狀況,誰到場,判定',AAR.crowd())),
    sect('語言障礙下的用藥安全',aarTable('時間,對象,判定',AAR.language())),
  ].join('');

  openModal(`<h1>行動後檢討 AAR</h1>
    <p class="kicker">${meLine()} · ${placeOf().n}（${placeOf().lv}）${bgLine()?` · ${bgLine()}`:''} · ${dayName(DAY)}白班 08:00–20:00 · 第一類急救站</p>
    ${S.peace?peaceHtml()+diaryHtml(true):''}
    ${AAR.first(missed,tally)}
    ${statTiles([['處方',rxs.length],['調劑',S.dispensed],['退回',S.returned],['正確攔截',S.blocked],['過度阻擋',S.wrongBlock],['給藥事件',S.errors],['攔截率',`<b>${rate}</b>`]])}
    ${S.peace?'':warShort()+diaryHtml()}
    ${moreStats([['向開立者確認',rxs.filter(j=>j.asked).length],['促成更正',rxs.filter(j=>j.viaAsk).length],['替代品項',rxs.filter(j=>j.subTo).length], ['先給第一劑',rxs.filter(j=>j.partial).length],['諮詢正確',S.conGood],['諮詢錯誤',S.conBad],['衛教完整',S.eduGood],
      ['支援作業',`${S.assGood}／${S.assGood+S.assBad}`],['EMT 正確步驟',S.emtGood],['越權處置',S.scope],['打擊',S.strikes],['沒有等到你',S.jobs.filter(j=>j.status==='gone').length], ['CBRNE 正確步驟',S.cbrGood],['急救站污染',S.contaminated?'<b style="color:var(--bad-tx)">是</b>':'否'],
      ['前來協助',S.jobs.filter(j=>j.kind==='help').length],['你授權',S.helpers.length],['完成作業簡介',S.briefed],['超出範圍的授權',S.overAuth]])}
    <h2>能力矩陣</h2><div class="cmat">${rows}</div>
    ${idle.length?`<p class="evehint" style="margin-top:8px">${VN[3]}：${idle.map(k=>`${k} ${COMP[k][0]}`).join('、')}</p>`:''}
    <p style="margin-top:9px;color:var(--ink-faint);font-size:12.5px">不給總分。這份表的用途是帶討論，不是排名。</p>
    <div class="foldbar"><h2>明細</h2><button class="gbtn" id="foldall">全部展開</button></div>
    ${fold('今天的處方是誰開的',`${aarTable('開立者,本職,張數,有問題,你攔下',AAR.prescribers(rxs))}
    <div class="note">今天 <b>${rxs.length}</b> 張處方裡有 <b>${rxs.filter(j=>j.flag).length}</b> 張帶著問題——
      這不是「醫師很會開錯」，而是${dayName(DAY)}的班表上，有幾個人正在做他平常不做的事。
      ${PRESCRIBERS.filter(d=>rxs.some(j=>j.by===d.n&&j.flag)).map(d=>
        `<br><br><b>${d.n}</b>（${d.sp}）：${d.tell}`).join('')}
      <br><br><span style="color:var(--ink-faint)">這一欄不是用來檢討醫師的。是用來說明一件事：
      把人放到他不熟的位置上，錯誤會落在可以預測的那幾格裡——知道會落在哪幾格，正是藥師站在這裡的理由。</span></div>`)}
    ${missRows?fold('帶著問題流出藥局的處方',aarTable('處方,品項,問題',missRows),missed.length,true):'<p>沒有帶著問題流出藥局的處方。</p>'}
    ${sect('沒有等到你的事',aarTable('進來,結束,是什麼,後來',AAR.gone()))}
    ${sect('錯誤之後',aarTable('時間,誰來找你,發生什麼,你的處理',AAR.followUps()))}
    ${sect('退回決策回放',aarTable('時間,處方,你的理由,判定',AAR.returned()))}
    ${sections}
    ${AAR.night()}
    ${coldDec?fold('用電與冷鏈的決定',coldDec):''}
    ${expoAar()?fold('曝光度',expoAar()):''}
    ${fold('庫存結算',aarTable('品項,七日儲備,剩餘',AAR.stock()))}
    ${fold('交班',`<div class="note">備藥包 ${S.handover.pack?'✓':'✗'}　書面給藥指示 ${S.handover.orders?'✓':'✗'}　管制藥品交接 ${S.handover.ctrl?'✓':'✗'}
      ${S.handover.note?`<br><br>給夜班的一句話：<br><b>${S.handover.note}</b>`:'<br><br>沒有留下任何書面交代。夜班沒有藥師。'}</div>`)}
    ${fold('本場紀錄',`<div style="max-height:170px;overflow:auto;font-family:var(--mono);font-size:11.5px;color:var(--ink-dim);background:#0e1214;padding:9px;border:1px solid var(--line)">
      ${S.log.map(l=>`${l.t}　${l.m}`).join('<br>')}</div>`)}
    ${none.length?`<p class="evehint" style="margin-top:12px">這一場沒有紀錄的項目：${none.join('、')}——沒有遇到，或你沒有處理。</p>`:''}
    <div class="btnrow">${storeOK&&!S.peace?`<button class="pbtn" id="nextday">接續${dayName(DAY+1)}</button>`:''}<button class="${storeOK&&!S.peace?'gbtn':'pbtn'}" id="again">再跑一場</button>
      <button class="gbtn" id="tomenu">回主選單</button><button class="gbtn" id="closeaar">關閉</button></div>`,
    ()=>{ const all=[...$('sheet').querySelectorAll('details')], b=$('foldall');
      b.onclick=()=>{ const open=!all.every(d=>d.open); all.forEach(d=>{ d.open=open; }); b.textContent=open?'全部收起':'全部展開'; };
      if ($('nextday')) $('nextday').onclick=goNextDay;
      $('again').onclick=()=>reloadTo(newSeed(),4,'new'); $('tomenu').onclick=openMenu; $('closeaar').onclick=()=>closeModal(false); });
}
