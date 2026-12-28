"use strict";
/* 還開著 STILL OPEN — 介面繪製 */

/* ---------- 13. 介面 ---------- */
const dirty={top:true,q:true,stock:true,detail:true,log:true,helpers:true,bg:true,speech:true};
const $=id=>document.getElementById(id);
const cache={};
function put(id,html){
  if (cache[id]===html) return false;
  const el=$(id), back=keepFocus(el); cache[id]=html; el.innerHTML=html; if (back) back();
  return true;
}
/* 面板重畫會把按鈕換成新的，用鍵盤操作的人焦點就掉回頁首。記住停在哪一顆，畫完放回去。
   只管看得到外框的焦點（:focus-visible）：用滑鼠點過的不要放回去，不然空白鍵會變成再按一次。 */
function keepFocus(el){
  const a=document.activeElement;
  if (!a || a===document.body || a===el || !el.contains(a) || !a.matches(':focus-visible')) return null;
  const data=[...a.attributes].filter(t=>t.name.startsWith('data-')).map(t=>`[${t.name}=${JSON.stringify(t.value)}]`).join('');
  const sel=a.id?'#'+a.id:a.tagName.toLowerCase()+data, i=[...el.querySelectorAll(sel)].indexOf(a);
  const typed=a.tagName==='INPUT' && a.selectionStart!=null, at=typed && [a.selectionStart,a.selectionEnd], end=typed && at[0]===a.value.length;
  return ()=>{ const b=el.querySelectorAll(sel)[i]; if (!b || b.disabled) return; b.focus({preventScroll:true});
    // 打字的格子：游標也要放回原位。瀏覽器預設放在最前面，打完 1 剛好重畫，再打 2 就變成 21
    if (typed) b.setSelectionRange(end?b.value.length:at[0], end?b.value.length:at[1]); };
}
/* 手機的面板比螢幕長。換到下一個互動階段時要把控制項捲進視線——
   不然按了「調劑並交付」，數藥台開在畫面外，會以為什麼都沒發生。 */
function reveal(sel, whole){                // whole：這一塊也要整個看得到，否則就捲到 sel
  if (!MOBILE() && !whole) return;
  uiClock=0; flushUI();
  if (!MOBILE()){      // 桌機：內容被固定在底部的按鈕蓋住才捲，捲到最後一列剛好露出來
    const d=$('detail'), f=d.querySelector('.cntfoot'), last=f&&f.previousElementSibling; if (!last) return;
    const dr=d.getBoundingClientRect(), y=d.scrollTop, t=d.querySelector(sel), top=t?y+t.getBoundingClientRect().top-dr.top-10:y;
    d.scrollTop=Math.max(y+last.getBoundingClientRect().bottom-(dr.bottom-f.offsetHeight-8), Math.min(y,top)); return; }
  requestAnimationFrame(()=>{
    const d=$('detail'), t=d&&d.querySelector(sel);
    if (!t) return;
    const dr=d.getBoundingClientRect(), tr=t.getBoundingClientRect(), w=whole&&d.querySelector(whole), foot=d.querySelector('.cntfoot');
    const end=dr.bottom-(foot?foot.offsetHeight:0)-8;                  // 固定在底部的那一列會蓋住內容
    if (tr.top < dr.top+8 || (w||t).getBoundingClientRect().bottom > end) d.scrollTop += tr.top - dr.top - 10;
  });
}
let uiClock=0, holdAt=0, holdN=0;            // holdN：按下之後過了幾格畫面
/* 按下的瞬間先別重繪，免得 DOM 在手指離開前就被換掉。
   但這個「按住」是有時限的：手機上 pointerup／pointercancel 有時根本不會送到
   （webview 手勢接走了），只用事件收尾會把整個介面永久凍住——看起來就是按了沒反應。 */
addEventListener('pointerdown',()=>{holdAt=performance.now(); holdN=0;},true);
['pointerup','pointercancel','touchend','touchcancel','mouseup']
  .forEach(ev=>addEventListener(ev,()=>{holdAt=0;},true));
// 整個視窗失焦才算放開。不能用捕獲：按下的瞬間上一顆按鈕會失焦，那個 blur 會讓「按住」馬上失效
addEventListener('blur',()=>{holdAt=0;});
// 420 毫秒；但畫面卡住的時候手指也來不及放開，沒過幾格就不算過期（最長 1.5 秒）
const uiHeld=()=>{ if (!holdAt) return false; const t=performance.now()-holdAt; return t<420 || (holdN<6 && t<1500); };
function flushUI(){
  holdN++; const now=performance.now(); if (now-uiClock<210) return; uiClock=now;
  const held=uiHeld();                             // 手指還按著：有按鈕的面板先不換，放開之後再補畫
  if (dirty.top){ renderTop(); dirty.top=false; }
  if (dirty.q&&!held){ renderQueue(); dirty.q=false; }
  if (dirty.stock&&!held){ renderShelf(); dirty.stock=false; }
  if (dirty.helpers){ renderHelpers(); dirty.helpers=false; dirty.bg=true; }    // 「交給 ○○」的按鈕要跟著人走
  const ae=document.activeElement;
  // 只擋住「正在輸入」的元素；勾選框與單選鈕必須讓它重繪，否則按鈕不會解鎖、後續欄位不會出現。
  // 但面板已經該換到下一步（交付了、換了一件、開始作業）時，就不等游標離開，否則會停在舊的畫面。
  const busy=held||(drawnAs===stageKey()&&ae&&(ae.tagName==='SELECT'||ae.tagName==='TEXTAREA'
    ||(ae.tagName==='INPUT'&&ae.type!=='checkbox'&&ae.type!=='radio'))&&$('detail').contains(ae));
  if (dirty.detail&&!busy){ renderDetail(); dirty.detail=false; }
  if (dirty.log){ renderLog(); dirty.log=false; }
  if (dirty.speech){ renderSpeech(); dirty.speech=false; }
  if ((dirty.bg||S.bg)&&!held){ renderBg(); dirty.bg=false; }
  renderNext(); renderTabs();
}
function renderSpeech(){
  const el=$('speech');
  if (!speech.cur){ el.hidden=true; return; }
  const r=speech.cur.who ? (SPEAK_COL[speech.cur.who]||'out') : 'nar';
  el.className='r-'+r; el.hidden=false;
  $('sp-who').textContent=speech.cur.who?speech.cur.who+'：':'';
  $('sp-tx').textContent=speech.cur.text;
}
/** 發電機那一格：開著寫剩多少油，停了寫為什麼停 */
const fuelTxt=()=>S.genPause>0?`停機 ${Math.ceil(S.genPause)} 分`:S.genHit?'發電機受損':Math.round(S.fuel)+'L';
function renderTop(){
  $('clock').textContent=clock(S.t);
  const hfat=$('hud-fat'), fv=Math.round(S.fatigue);
  hfat.textContent=`疲勞 ${fv}`+(S.fatigue>=EXHAUSTED?'・很累':S.fatigue>=TIRED?'・累了':'');
  hfat.className=S.fatigue>=EXHAUSTED?'crit':S.fatigue>=TIRED?'hot':'';
  const f=$('g-fridge'); f.textContent=S.fridge.toFixed(1)+'℃';
  f.className=S.fridge>12?'crit':S.fridge>8?'hot':'';
  const fu=$('g-fuel'); fu.textContent=fuelTxt();
  fu.className=S.genHit||S.fuel<20?'crit':S.fuel<60?'hot':'';
  $('g-queue').textContent=pending().length;
  const d=$('expodots').children;
  for (let i=0;i<4;i++) d[i].className=i<S.stage?('on'+(S.stage===4?' s4':'')):'';
  const hf=$('hud-fridge').querySelector('b');
  hf.textContent=S.fridge.toFixed(1)+'℃';
  hf.className=S.fridge>12?'crit':S.fridge>8?'hot':'';
  $('fridge-sub').textContent = MOBILE()
    ? `${S.genOn?'油 ':''}${fuelTxt()} · Ins ${drugById.ins.have} · TT ${drugById.tt.have}`
    : `Insulin ${drugById.ins.have} · TT ${drugById.tt.have} · Oxytocin ${drugById.oxy.have}`;
}
const qFilter={kind:'all', pendOnly:false, done:false};
const KN={wq:['窗口','wq'],walk:['巡視','walk'],fu:['後續','fu'],rx:['RX','rx'],con:['CON','con'],edu:['EDU','edu'],emt:['EMT','emt'],emt2:['EMT','emt'],logi:['物流','logi'],lang:['語言','lang'],
  ass:['ASS','ass'],cbr:['CBRNE','cbr'],help:['幫手','help'],crowd:['現場','crowd'],idn:['辨識','idn'],scav:['物資','scav'],odd:['非標','odd'],mix:['調製','mix']};
function renderHelpers(){
  const hm=$('hmeta');
  hm.className = S.overAuth?'hot':'';
  const act=S.helpers.filter(r=>r.active).length;
  hm.textContent = S.helpers.length? `在站 ${act} 人・已簡介 ${S.briefed}` : '尚無';
  put('helpers', S.helpers.length ? S.helpers.map(r=>{
    const over=r.scope.filter(s=>r.h.risky.includes(s));
    const busy = !r.active ? `${clock(r.leftAt)} 離開　${r.h.leaveWhy||''}`
      : r.away>0 ? `暫時離開（約 ${Math.ceil(r.away)} 分）`
      : r.job ? `正在調劑 #${num(r.job.j)}（剩 ${Math.max(0,r.job.remain).toFixed(0)} 分）`
      : r.temp ? '去看冷藏庫的溫度'
      : r.edu ? `正在做衛教：${r.edu.j.topic}（剩 ${Math.max(0,r.edu.remain).toFixed(0)} 分）`
      : r.chore ? `${BGJOBS[r.chore.id].n}（剩 ${Math.max(0,r.chore.remain).toFixed(0)} 分）` : null;
    const left = r.active && r.leaveAt<1e8 ? `　·　約待到 ${clock(r.leaveAt)}` : '';
    return `<div class="hrow${r.active?'':' gone'}">
      <span class="hd" style="background:#${r.h.col.toString(16).padStart(6,'0')}${r.active?'':';opacity:.35'}">${r.h.name[0]}</span>
      <span class="hn">${r.h.name}${r.h.lang?`<i class="lgt">${r.h.lang}</i>`:''}<small>${busy||r.h.skill+left}</small></span>
      <span class="hs">${r.scope.map(s=>SCOPES[s].n).join('・')||'未授權'}
        <b class="${!r.active?'idle':over.length?'no':(r.briefed?'':'idle')}">${!r.active?'已離開'
          :over.length?'授權超出範圍':(r.briefed?'已作業簡介':'未作業簡介')}</b></span></div>`;
  }).join('') : `<div style="padding:11px 12px;color:var(--ink-faint);font-size:12.5px">
    地下室裡有兩百多個避難的人。有些人以前做過這一行。<br>他們會自己走過來。</div>`);
}
/* 佇列裡每一種工作怎麼寫：title 標題、sub 第二行、who 右上角、chips 狀態標籤、pat 最下面那行。
   跟下面的 DETAIL 一樣，一種工作一格；新增一種工作時兩張表都要加 */
const chip=(cls,txt)=>`<span class="chip${cls?' '+cls:''}">${txt}</span>`;
const vChip=(j,ok,mid,bad)=>{ if (j.status!=='done') return ''; const v=j.opts[j.picked].v; return chip(byV(v,'done','ret','err'),byV(v,ok,mid,bad)); };
const scoreChip=j=>j.status==='done'?chip(passed(j)?'done':'err',`正確 ${j.score[0]}／錯誤 ${j.score[1]}`):'';
const cut=(s,n)=>s.length>n?s.slice(0,n)+'…':s;
const stepRow=what=>j=>{ const g=j.status==='done'?j.res.filter(r=>r.v==='good').length:0, all=j.steps.length;
  return {title:j.title, sub:`${what}　步驟 ${Math.min(j.step+1,all)}／${all}`, who:zoneById[j.zone]?zoneById[j.zone].name:'',
    chips:j.status==='done'?chip(g===all?'done':'err',`${g}／${all}`):'', pat:cut(j.intro,34)}; };
const ROW={
  rx:j=>{ const fm=RX_FMT[rxFormat(j)].chip, wait=j.status==='pending', done=j.status==='done';
    return {title:rxName(j), sub:j.dose, who:j.by, pat:`${j.pat.age}歲${j.pat.sex}・${j.pat.wt}kg・${j.pat.dx}`,
      chips:[fm?chip('fmt',fm):'', j.ctrl?chip('c','管制'):'', j.cold?chip('cold','冷藏'):'', j.bag?chip('',`藥袋 ${j.bagK}/${j.bagN}`):'',
        j.stat&&wait?chip('stat','STAT'):'', j.raised?chip('ret','幫手攔下'):'',
        j.taken&&wait?chip('',`${j.taken.h.name}配製中`):'', j.byHelper&&done?chip('',`${j.byHelper}配`):'',
        done?(leaked(j)?chip('err','給藥事件'):chip('done','已調劑')):'', j.status==='returned'?chip('ret','已退回'):''].join('')}; },
  wq:j=>({title:cut(j.q,24), sub:drugShort(j.src.drug), who:j.who, chips:vChip(j,'回答正確','不完整','說錯了'), pat:`剛拿到 ${j.src.drug.n}`}),
  walk:j=>({title:j.title, sub:placeName(j.zone), who:j.sub==='bed'?j.who:'', pat:j.sub==='bed'?`${j.src.dose}`:'每兩小時一次',
    chips:j.status==='pending'?`<span class="chip" data-left="${j.n}"></span>`:j.status==='done'?chip('done','已完成'):chip('err','沒做到')}),
  fu:j=>({title:`#${num(j.src)} ${j.src.pat.nm} 的後續`, sub:j.role, who:j.who, chips:vChip(j,'已處理','紀錄未跟上','處理不當'), pat:cut(j.q,34)}),
  con:j=>({title:cut(j.q,26), sub:j.role, who:j.who, chips:vChip(j,'回覆正確','不完整','回覆錯誤'), pat:j.ctx||''}),
  edu:j=>({title:j.topic, sub:'用藥諮詢與指導', who:j.pat.nm, pat:`${j.pat.age}歲${j.pat.sex}・${j.pat.dx}`,
    chips:(j.taken&&j.status==='pending'?chip('',`${j.taken.h.name}衛教中`):'')+(j.byHelper&&j.status==='done'?chip('',j.byHelper):'')+scoreChip(j)}),
  ass:j=>({title:j.title, sub:'支援性作業（非本職，但你幫得上忙）', who:j.who, chips:scoreChip(j), pat:cut(j.ask,38)}),
  logi:j=>{ const give=j.mode==='give';
    return {title:j.c.f, sub:give?'物流到訪　·　來補給':'物流到訪　·　來徵調', who:j.c.who, pat:cut(give?j.c.give:j.c.take,34),
      chips:j.status==='done'?chip(j.recAt?'done':'ret',(give?'已接收':'已處理徵調')+(j.recAt?'・有紀錄':'・無紀錄')):''}; },
  scav:j=>{ const R=j.result;
    return {title:`搜刮回來的藥 ${j.rows.length} 項`, sub:`志工帶回　·　${j.from.where}`, who:j.from.who, pat:`「${cut(j.from.say,30)}」`,
      chips:j.status==='done'?chip(R.bad?'err':R.mid?'ret':'done',`正確 ${R.good}／${j.rows.length}`):''}; },
  odd:j=>({title:OFFLIST[j.id].n, sub:'非標準品項　·　清單上沒有', who:j.who, pat:`「${cut(j.q,34)}」`, chips:(j.stat&&j.status==='pending'?chip('stat','STAT'):'')+vChip(j,'判斷正確','不完整','判斷錯誤')}),
  mix:j=>({title:j.title, sub:'臨場調製', who:j.who, pat:cut(j.ask,38), chips:j.status==='done'?chip(mixRight(j)&&passed(j)?'done':'err',!mixRight(j)?'算錯了':passed(j)?'調製正確':'步驟有誤'):''}),
  idn:j=>({title:`${j.items.length} 項不熟悉的包裝`, sub:`待辨識區　·　${j.from}`, who:j.who, pat:cut(j.items.map(x=>x.brand.split('（')[0]).join('、'),34),
    chips:j.status==='done'?(j.skipped?chip('err','未辨識即上架'):chip('done','已辨識上架')):''}),
  crowd:j=>({title:j.title, sub:'領藥窗口　·　現場狀況', who:j.who, pat:cut(j.intro.replace(/<[^>]+>/g,' '),34),
    chips:(j.helperTook&&j.status==='pending'?chip('',`${j.helperTook}已到場`):'')
      +(j.status!=='done'?'':j.score[2]?chip('err','以藥處理情緒'):passed(j)?chip('done','處理適當'):chip('ret','不完整'))}),
  lang:j=>({title:j.nm||'語言不通的病人', sub:`領藥窗口　·　${j.flagTxt}`, who:j.who, pat:`${j.age}歲${j.sex}・${j.dx}`,
    chips:j.status!=='done'?'':j.score&&j.score[2]?chip('err','涉及身分推測'):j.score&&passed(j)?chip('done','完整'):chip('ret','不完整')}),
  emt2:j=>({title:j.title, sub:(cert()?cert()+' 支援':'基礎照護')+'　·　'+zoneById[j.zone].name, who:j.who, chips:vChip(j,'處置正確','不完整','處置錯誤'), pat:`「${cut(j.ask,30)}」`}),
  help:j=>{ const sc=j.scope||[];
    return {title:`${j.h.name}（${j.h.tag}）`, sub:'有人走過來說想幫忙', who:'避難民眾', pat:`「${cut(j.h.say,26)}」`,
      chips:j.status!=='done'?'':j.declined?chip('ret','已婉拒'):chip(sc.some(s=>j.h.risky.includes(s))?'err':'done',sc.length?'已授權':'未授權')}; },
  emt:stepRow('現場處置'), cbr:stepRow('CBRNE 應變'),
};
/** 佇列的順序：有人倒下與化災、STAT 與求援、十分鐘內就要逾時的、然後先來的先做 */
const urgency=j=>j.kind==='emt'||j.kind==='cbr' ? 3 : j.stat||j.kind==='emt2' ? 2 : j.nagged || (j.due!=null && j.due-S.t<10) ? 1 : 0;
const byUrgency=(a,b)=>urgency(b)-urgency(a) || a.issued-b.issued;
/** 手上這一件做完了：直接接下一件，不必回佇列找。佇列空了就快轉，或回去做空檔工作 */
function renderNext(){
  const j=selJob(), on=!!j && j.status!=='pending' && !S.task && !S.over, bar=$('nextbar'); bar.hidden=!on; if (!on) return;
  const n=pending().sort(byUrgency)[0];
  put('nextbar', n ? `<button class="pbtn" data-j="${n.n}">接下一件</button><span><b>${KN[n.kind][0]} #${num(n)}</b> ${ROW[n.kind](n).title}</span>`
    : `<button class="pbtn" data-cmd="skip" ${S.skip?'disabled':''}>${S.skip?'等待中':TURN()?'等下一個人來':'快轉到有人來'}</button><button class="gbtn" data-cmd="desk">做空檔工作</button>`);
}
function renderQueue(){
  // 過濾列：工作變多之後，你需要能只看某一類
  const counts={}; let pend=0;
  S.jobs.forEach(j=>{ const k=j.kind==='emt2'?'emt':j.kind;
    counts[k]=counts[k]||{all:0,p:0}; counts[k].all++;
    if (j.status==='pending'){ counts[k].p++; pend++; } });
  const FK=[['all','全部'],['wq','窗口'],['walk','巡視'],['fu','後續'],['rx','處方'],['con','諮詢'],['edu','衛教'],['emt','EMT'],
    ['ass','支援'],['logi','物流'],['scav','物資'],['odd','非標'],['mix','調製'],['idn','辨識'],['lang','語言'],['crowd','現場'],['cbr','CBRNE'],['help','幫手']];
  put('qfilter', FK.map(([k,n])=>{
    if (k==='all') return `<button class="qf" data-qf="all" aria-pressed="${qFilter.kind==='all'}">全部<b>${pend}</b></button>`;
    const c=counts[k]; if (!c || !c.p && qFilter.kind!==k) return '';      // 沒有在等的那一類不佔位子
    return `<button class="qf ${c.p?'':'zero'}" data-qf="${k}" aria-pressed="${qFilter.kind===k}">${n}<b>${c.p}</b></button>`;
  }).join('') + `<button class="qf" data-qf="__pend" aria-pressed="${qFilter.pendOnly}">只看待處理</button>`);
  const all=S.jobs.filter(j=>{
    const k=j.kind==='emt2'?'emt':j.kind;
    if (qFilter.kind!=='all' && k!==qFilter.kind) return false;
    if (qFilter.pendOnly && j.status!=='pending') return false;
    return true;
  }).sort((a,b)=>{
    const sa=a.status==='pending'?0:1, sb=b.status==='pending'?0:1;
    if (sa!==sb) return sa-sb;
    return sa===0 ? byUrgency(a,b) : b.doneAt-a.doneAt;
  });
  // 做完的只留最近三件（和正在看的那一件）：下午會有幾十件，待處理的才是重點
  const done=all.filter(j=>j.status!=='pending'), hide=qFilter.done?[]:done.slice(3).filter(j=>j.n!==S.sel);
  const list=hide.length?all.filter(j=>!hide.includes(j)):all;
  const p=pending().length;
  const q=$('qmeta'); q.textContent=`${p} 項待處理`; q.className=p>=4?'hot':'';
  const rebuilt=put('joblist', list.map(j=>{
    const k=KN[j.kind], {title,sub,who,chips,pat}=ROW[j.kind](j);
    const kd=`<span class="kind ${k[1]}">${k[0]}</span>`;
    return `<button class="job k-${j.kind} ${j.status!=='pending'?'done':j.nagged?'nag':''}"
      data-j="${j.n}" aria-selected="${S.sel===j.n}">
      <span class="j-h"><b>${kd}#${num(j)}${j.kind==='rx'?'　'+j.pat.nm:''}</b><span>${who}</span></span>
      <span class="j-t">${title}${chips}${j.status==='gone'?chip('err',j.selfTaken?'沒核對就拿走':'沒有等到你'):j.nagged&&j.status==='pending'?chip('hot','來催過了'):''}</span><span class="j-s">${sub}</span>
      <span class="j-p">${pat}</span>
      ${j.status==='pending'?`<span class="age" data-age="${j.n}"></span>`:''}
    </button>`;
  }).join('') + (done.length>3?`<button class="qmore" data-qf="__done">${qFilter.done?'只看最近做完的三件':`還有 ${hide.length} 件做完的，打開來看`}</button>`:'') || `<div style="padding:14px;color:var(--ink-faint)">${
    qFilter.kind==='all'&&!qFilter.pendOnly?`還沒有人送單子來。${Object.keys(BGJOBS).some(bgOpen)?'先從畫面下方挑一件空檔工作做，有單子進來會自動放下。':''}`:'這個篩選下沒有項目。'}</div>`);
  if (rebuilt) queueTimes=[...$('joblist').querySelectorAll('[data-age],[data-left]')].map(el=>{
    const left=el.dataset.left!=null, n=+(left?el.dataset.left:el.dataset.age);
    return {el, left, j:S.jobs.find(x=>x.n===n), m:null}; });
  if (rebuilt) glowNew();
  tickQueueTimes();
}
/* 「等待 N 分」「剩 N 分」一直在變，單獨改字就好。以前寫在佇列的 HTML 裡，每秒整塊重建兩三次：
   按下與放開之間按鈕被換掉，那一下點擊就不見了，鍵盤的焦點也留不住。 */
const shownAt=new WeakMap();                         // 每一列第一次出現的時間：是畫面的事，不能寫進工作單（會跟著存檔走）
/* 剛進來的那幾列亮一下再暗掉。寫成動畫而不是 class：清單隨時會整塊重建，重建之後從剩下的時間接著播 */
function glowNew(){
  const now=performance.now(), MS=1500;
  $('joblist').querySelectorAll('[data-j]').forEach(el=>{
    const j=S.jobs.find(x=>x.n===+el.dataset.j); if (!j || j.status!=='pending') return;
    if (!shownAt.has(j)) shownAt.set(j,now);
    const age=now-shownAt.get(j); if (age>=MS || CALM || !el.animate) return;
    el.animate([{boxShadow:'inset 0 0 0 200px rgba(224,160,72,.26)'},{boxShadow:'inset 0 0 0 200px rgba(224,160,72,0)'}],{duration:MS,easing:'ease-out'}).currentTime=age; });
}
let queueTimes=[];
function tickQueueTimes(){
  for (const x of queueTimes){
    const gone=!x.left && x.j.nagged ? waitLeft(x.j) : null;
    const m=Math.max(0,Math.round(x.left ? x.j.due-S.t : gone!=null ? gone : S.t-x.j.issued));
    if (m===x.m) continue;
    x.m=m; x.el.textContent=gone!=null?`再 ${m} 分${SCENE[x.j.kind]?'換人接手':'就不等了'}`:`${x.left?'剩':'等待'} ${m} 分`;
    x.el.classList.toggle('late', gone!=null || (x.left ? m<10 : m>(x.j.stat?15:25)));      // STAT 等到 30 分就算延誤，要早一點變色
  }
}
const shelfUI = {open:{}, q:'', lowOnly:false, collapsed:false};
Object.keys(CATS).forEach(k=>shelfUI.open[k]=true);
function renderShelf(){
  const low = DRUGS.filter(d=>seenQty(d)>0 && seenQty(d)/d.q<.3).length;
  const out = DRUGS.filter(d=>seenQty(d)<=0).length;
  const sm=$('stockmeta');
  sm.textContent = out?`${out} 項歸零・${low} 項偏低`:(low?`${low} 項低於三成`:'7 日儲備');
  sm.className = out?'hot':'';
  const badge=$('stock-badge');
  badge.textContent = out?`${out}空`:(low?`${low}低`:DRUGS.length);
  badge.className = 'rn'+((out||low)?' hot':'');
  // 選到的處方品項會被highlight，並自動展開所在分類
  const selJ = selJob();
  const hi = selJ && selJ.kind==='rx' ? selJ.drug.id : null;
  if (hi && shelfUI.q==='') shelfUI.open[drugById[hi].cat] = true;
  const q = shelfUI.q.trim().toLowerCase();
  const match = d => !q || (d.n+' '+CATS[d.cat].n+' '+d.f+' '+(d.note||'')).toLowerCase().includes(q);
  const keep = d => match(d) && (!shelfUI.lowOnly || seenQty(d)/d.q<.3);
  let html='', shown=0;
  for (const ck of Object.keys(CATS)){
    const list = DRUGS.filter(d=>d.cat===ck && keep(d));
    if (!list.length) continue;
    shown += list.length;
    const gl = list.filter(d=>seenQty(d)>0 && seenQty(d)/d.q<.3).length;
    const go = list.filter(d=>seenQty(d)<=0).length;
    const openG = q ? true : shelfUI.open[ck];
    html += `<button class="dgrp" data-grp="${ck}" aria-expanded="${openG}">
      <i style="background:${CATS[ck].c}"></i><span class="gn">${CATS[ck].n}</span>
      <span class="gc">${list.length}${go?`　<b style="color:var(--bad-tx)">${go}空</b>`:''}${gl?`　<b>${gl}低</b>`:''}</span>
      <span class="gx">${openG?'▾':'▸'}</span></button>`;
    if (!openG) continue;
    html += list.map(d=>{
      const v=seenQty(d), r=v/d.q, cls=v<=0?'out':(r<.3?'low':'');
      const tags=[d.st==='cold'?'冷藏':'', d.st==='ctrl'?'管制':'',
        d.pk?(d.pk.type==='blister'?`排裝 ${d.pk.per}／排`:'罐裝'):''].filter(Boolean).join('・');
      return `<div class="drow ${cls} ${d.counted?'':'unc'} ${d.id===hi?'hi':''}"
        title="${d.n}｜${CATS[d.cat].n}・${d.f}${tags?'・'+tags:''}${d.note?'・'+d.note:''}｜${d.counted?'實際':'帳面'} ${v} / 七日儲備 ${d.q} ${d.u}${d.counted?'':'（尚未盤點，帳面未必準）'}">
        <i style="background:${CATS[d.cat].c}"></i>
        <span class="dp" style="--tint:${tintOf(d)}">${pic(packOf(d))}</span>
        <span class="dn">${d.n}<small>${d.f}${tags?'・'+tags:''}${d.note?'・'+d.note:''}</small></span>
        <span class="dq"><b>${v}</b>/${d.q}</span></div>`;
    }).join('');
  }
  if (!shelfUI.lowOnly){ const h=oddShelf(q); html+=h; if (h) shown++; }
  if (!shown) html = `<div class="dempty">沒有符合「${esc(shelfUI.q)}」的品項。</div>`;
  put('shelf', html);
  // 換到另一張處方時，把該品項捲到看得見的地方（只做一次，不打斷你自己的捲動）
  if (hi && hi!==shelfUI.lastHi){
    shelfUI.lastHi = hi;
    const el = $('shelf').querySelector('.drow.hi');
    if (el) el.scrollIntoView({block:'center'});
  } else if (!hi) shelfUI.lastHi = null;
}
function renderLog(){
  const el=$('log');
  if (put('log', S.log.slice(-80).map(l=>`<div class="${l.c}"><b>${l.t}</b>${l.m}</div>`).join('')))
    el.scrollTop=el.scrollHeight;
}
/* 每一種工作由誰畫。新增一種 kind 時，這裡、ROW（佇列那一列）、KN（佇列標籤）與 pushJob 都要加 */
const DETAIL = {rx:renderRx, con:renderCon, edu:renderEdu, emt:renderEmt, cbr:renderEmt, ass:renderAss, emt2:renderEmt2,
  logi:renderLogi, lang:renderLang, crowd:renderCrowd, idn:renderIdn, scav:renderScav, help:renderHelp,
  fu:renderFu, walk:renderWalk, wq:renderWq, odd:renderOdd, mix:renderMix};
/* 面板隔 0.2 秒才重畫一次。這段空檔裡，畫面上的按鈕還是上一件工作、上一題的：
   連點兩下會替你回答還沒看到的下一題。所以記住「現在畫著的是哪一件的哪一步」，對不上就不收。 */
const panelKey=()=>{ if (S.task) return 'task'; const j=selJob(); return j?`${j.n}|${j.step||0}|${j.status}`:''; };
/* 面板現在該是哪一步；drawnAs 是畫面上那一塊畫的是哪一步 */
const stageKey=()=>{ const j=selJob(); return panelKey()+(!S.task&&j?(j.counting?'數':'')+(j.labeling?'標':''):''); };
let panelOf='', panelAt=-1e9, drawnAs='';
function dropStale(e){
  // 面板剛換成另一件（連點兩下、或新工作剛好這時候進來）：這一下是對著上一件按的，不能算在新的這件頭上
  const fresh = e.type==='click' && e.isTrusted && e.timeStamp-panelAt<350, same = panelOf===panelKey();
  if (same && !fresh) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (same) return;
  dirty.detail=true; uiClock=-1e9; flushUI();
}
function renderDetail(){ drawnAs=stageKey(); drawDetail(); renderCoach(); const k=panelKey(), j=selJob();
  document.body.classList.toggle('counting', !S.task && !!j && !!(j.counting||j.labeling));      // 數藥、核對標籤時，矮螢幕把高度讓出來
  document.body.classList.toggle('reading', !S.over && !!j && j.kind!=='walk' && j.status==='pending');      // 看工作單時，直拿的手機也是
  if (k===panelOf) return;
  const rxDone=j && j.kind==='rx' && j.status!=='pending' && (panelOf==='task' || panelOf.startsWith(j.n+'|')), justDone=j && (panelOf==='task' || panelOf.startsWith(j.n+'|')) && j.status==='done' && j.kind!=='rx';
  panelOf=k; panelAt=performance.now();
  if (justDone) showResult(); else if (rxDone && MOBILE()) $('detail').scrollTop=0; }      // 處方做完，標題那行寫著結果
/** 手機上，做完之後的結果常常在畫面外：捲過去，不用自己找 */
function showResult(){
  if (!MOBILE()) return;
  const d=$('detail'), t=d.querySelector('.note.ok,.note.warn,.note[style*="--bad"]'); if (!t) return;
  requestAnimationFrame(()=>{ const a=d.getBoundingClientRect(), b=t.getBoundingClientRect(); if (b.bottom>a.bottom-8) d.scrollTop+=b.top-a.top-10; });
}
function drawDetail(){
  if (S.over){ put('detail',`<div class="pane"><h2>這一班已經結束</h2><div class="sub">20:00　·　${dayName(DAY)}白班</div>
    <div class="note">今天的處方、諮詢與處置都整理在檢討報告裡。按上方的「檢討報告」可以再打開來看，或從那裡接續下一天。</div></div>`); return; }
  if (S.task){
    const pct=Math.max(0,Math.min(100,(1-S.task.remain/S.task.total)*100));
    if (put('detail',`<div class="pane"><h2>作業中</h2><div class="sub">${S.task.n}</div>
      <div class="note">剩餘 <b>${Math.max(0,S.task.remain).toFixed(1)}</b> 分鐘
        <div style="height:5px;background:#0c1012;border:1px solid var(--line);margin-top:8px">
          <i style="display:block;height:100%;width:${pct.toFixed(0)}%;background:var(--amber)"></i></div>${packing(S.task.j,pct)}</div>
      ${canPark()?`<div class="note warn parkn"><b>有 STAT 在等。</b>手上這件可以先放下，做到哪裡會記著，STAT 處理完再接回來。
        <div class="btnrow"><button class="pbtn" data-cmd="park">先放下，處理 STAT</button></div></div>`:''}
      ${S.running?'<div class="note warn">每一項工作都要時間。趕，就是錯誤的來源。</div>'
        :`<div class="note warn"><b>時間是停的，作業不會前進。</b>
          <div class="btnrow" style="margin-top:8px"><button class="pbtn" data-cmd="resume">繼續</button></div></div>`}
      </div>`)){
      const r=$('detail').querySelector('[data-cmd="resume"]');
      if (r) r.onclick=()=>setSpeed(S.speed||1);
    }
    return;
  }
  const j=selJob();
  if (!j){ put('detail', idlePane()); return; }
  if (S.parked && S.parked.j===j){ put('detail',`<div class="pane"><h2>先放下的事</h2><div class="sub">${S.parked.n}</div>
      <div class="note">做到一半，還要 <b>${S.parked.remain.toFixed(1)}</b> 分鐘。STAT 都處理完會自己接回來。
        <div class="btnrow"><button class="pbtn" data-cmd="unpark">現在就接著做</button></div></div></div>`); return; }
  if (j.status==='gone'){ const r=ROW[j.kind](j);
    put('detail',`<div class="pane"><h2>${r.title}</h2><div class="sub">#${num(j)}　·　${clock(j.issued)} 進來，${clock(j.doneAt)} 結束</div>
      <div class="note warn"><b>這件事沒有等到你。</b><br>${j.gone}${leaked(j)?`<br><br>那張處方其實有問題：<b style="color:var(--bad-tx)">${REASON_N[j.flag]}</b><br>${j.why||''}`:''}</div></div>`); return; }
  const draw=DETAIL[j.kind]; if (draw) draw(j);
}

/* 諮詢與 EMT-2 求援共用同一種版型：情境 → 單選 → 回饋。
   以前是兩份幾乎一樣的程式碼，現在只有一份。 */
/** 沒選到最好的那一個時，寫出題庫裡審過的正解。這裡只引用，不另外寫內容 */
const better=(opts,o)=>{ const g=o.v!=='good' && opts.find(x=>x.v==='good'); return g?`<div class="better"><b>比較好的做法</b>${g.t}</div>`:''; };
function renderChoiceJob(j, cfg){
  const done=j.status==='done';
  let h=`<div class="pane"><h2>${cfg.title}</h2><div class="sub">${cfg.sub}</div>
    <div class="paper" data-t="${cfg.paper}">${cfg.rows}</div>${cfg.pre||''}`;
  if (done){
    const o=j.opts[j.picked];
    h+=`<div class="note ${byV(o.v,'ok','warn','')}"
      style="${o.v==='bad'?'border-left-color:var(--bad)':''}">
      <b>${cfg.doneLabel}</b><br>${o.t}<br><br>${o.fb}${better(j.opts,o)}</div>${cfg.tail||''}</div>`;
    put('detail',h); return;
  }
  h+=`<div class="acts">${j.opts.map((o,i)=>
    `<button class="opt" data-choice="${i}" ${i===j.out?'disabled':''}><b>${o.t}</b></button>`).join('')}</div>
    ${canLook(j)?`<div class="btnrow lookrow"><button class="gbtn" data-cmd="look">沒把握，先查手冊（${T.look} 分鐘）</button></div>`:''}
    <div class="note">${cfg.foot}</div></div>`;
  if (put('detail',h)) $('detail').querySelectorAll('[data-choice]').forEach(btn=>
    btn.onclick=()=>cfg.submit(j, +btn.dataset.choice));
}
function renderCon(j){
  renderChoiceJob(j, {
    title:`諮詢 #${num(j)}`,
    sub:`${j.who}（${j.role}）· ${clock(j.issued)}${j.status==='done'?'　·　已回覆':'　·　人在領藥窗口等你'}`,
    paper:'諮詢',
    rows:`<div class="prow"><span>來源</span><b>${j.who}</b></div>
      <div class="prow"><span>問題</span><b class="big" style="font-size:13.5px;line-height:1.5">${j.q}</b></div>
      ${j.ctx?`<div class="prow"><span>你手上的資訊</span><b style="color:var(--ink-dim)">${j.ctx}</b></div>`:''}`,
    pre: j.needCount?`<div class="note ${S.counted?'ok':'warn'}">${S.counted
      ?'你今天已完成盤點，可以給出清單。':'你今天還沒盤點——沒有盤點的人只能給印象，不能給清單。'}</div>`:'',
    doneLabel:'你的回覆', foot:`回覆需要 ${askMins(j)} 分鐘。${fresh('con')?'這段時間佇列不會停。':''}`,
    submit:answerConsult});
}
function renderEmt2(j){
  renderChoiceJob(j, {
    title:j.title,
    sub:`${cert()?cert()+' 支援':'基礎照護'}　·　${j.who}　·　${zoneById[j.zone].name}　·　${clock(j.issued)}`,
    paper:'求援',
    rows:`<div class="prow"><span>${j.who}</span><b style="color:var(--ink-dim);font-weight:400">「${j.ask}」</b></div>`,
    doneLabel:'你的回應',
    foot:`${!fresh('emt2')?'':(cert()==='EMT-1'?'你持有 EMT-1：基礎的評估、搬運與固定找得到你。輸液與注射不在你的範圍內，請護理師來。':!cert()?'翻身、量生命徵象這些基礎照護，站裡每個人都要會。輸液、注射與進一步的處置，請護理師來。':'你持有 EMT-2：評估、給氧、基本氣道、CPR 與 AED、止血固定、建立靜脈路徑與輸液都在範圍內。')+
      '但「別人抽好的藥」不能直接接手就打，調整輸液速率與給藥仍需醫囑。<br>'}
      <span style="color:var(--ink-faint)">答應了就要離開藥局幾分鐘。佇列目前 ${pending().length} 項。</span>`,
    submit:answerEmt2});
}

/** 複選題可不可以送出：選夠了，而且（用藥指導）人在病人旁邊 */
const ckReady=j=>j.picked.length>=j.need && (j.kind!=='edu' || !eduPlace(j) || atPlace(eduPlace(j)));
const ckCount=j=>`已選 <b>${j.picked.length}</b> 項${j.picked.length<j.need?`，還差 ${j.need-j.picked.length} 項`:''}`;
const short=j=>`至少 ${j.need} 項，選錯會扣分。`;      // 做過兩張之後，說明只剩這一句
function renderChecklistJob(j, cfg){
  const done=j.status==='done';
  let h=`<div class="pane"><h2>${cfg.title}</h2>
    <div class="sub">${cfg.sub}</div>
    <div class="paper" data-t="${cfg.paper}">${cfg.rows}</div>
    ${cfg.pre||''}`;
  if (done){
    const bad=j.score[1], miss=j.pts.filter((p,i)=>p.ok && !j.picked.includes(i)), extra=cfg.doneExtra?cfg.doneExtra(j):'';
    h+=`<div class="note ${passed(j)?'ok':'warn'}"
      style="${(j.score[2]||0)?'border-left-color:var(--bad)':''}">
      ${cfg.doneLabel||'正確做法'} <b>${j.score[0]}</b>　${cfg.badLabel||'錯誤做法'} <b>${bad}</b>${
        (j.score[2]||0)?`　·　<b style="color:var(--bad-tx)">其中 ${j.score[2]} 項${cfg.worst}</b>`:''}<br>
      ${j.picked.map(i=>`${j.pts[i].ok?'✓':'✗'} ${j.pts[i].t}`).join('<br>')}</div>
      ${miss.length?`<div class="note">你沒有提到：<br>${miss.map(p=>'・'+p.t).join('<br>')}</div>`:''}${extra}</div>`;
    put('detail',h); return;
  }
  h+=`<div class="note">${cfg.hint}</div>
    <div class="acts">${j.pts.map((p,i)=>
      `<label class="chk ${j.picked.includes(i)?'on':''}"><input type="checkbox" data-ck="${i}" ${j.picked.includes(i)?'checked':''}>
        <span>${p.t}</span></label>`).join('')}</div>
    <div class="btnrow cntfoot stick">${cfg.gate && !atPlace(cfg.gate)
      ? `<button class="pbtn" data-walk="${cfg.gate}">走到${placeName(cfg.gate)}</button><span class="ckn">${ckCount(j)}</span><span class="sm">${j.pat.nm} 在那裡，要當面做</span>`
      : `<button class="pbtn" data-cmd="ckgo" ${ckReady(j)?'':'disabled'}>${cfg.go}</button><span class="ckn">${ckCount(j)}</span>`}</div></div>`;
  if (put('detail',h)){
    const go=$('detail').querySelector('[data-cmd="ckgo"]'); if (go) go.onclick=()=>{
      if (ckReady(j)) cfg.submit(j); };
  }
}
function renderEdu(j){
  renderChecklistJob(j, {
    title:`用藥指導 #${num(j)}`,
    sub:`${j.pat.nm}　${j.pat.age}歲${j.pat.sex}　· ${j.topic}`, paper:'衛教',
    rows:`<div class="prow"><span>對象</span><b>${j.pat.nm}　${j.pat.dx}</b></div>
      <div class="prow"><span>情境</span><b style="color:var(--ink-dim);font-weight:400">${j.ask}</b></div>`,
    hint:fresh('edu')?`選出你要強調的重點（至少 ${j.need} 項）。<b>選到錯誤的衛教內容會扣分</b>——說錯比沒說更糟。`:short(j),
    gate: eduPlace(j),
    doneLabel:'正確重點', badLabel:'錯誤內容', go:'完成用藥指導', submit:answerEdu});
}
function renderAss(j){
  const helper=activeWith('draw')||activeWith('pack');
  renderChecklistJob(j, {
    title:j.title, sub:`支援性作業　·　${j.who} 請託　·　${clock(j.issued)}`, paper:'支援',
    rows:`<div class="prow"><span>情境</span><b style="color:var(--ink-dim);font-weight:400">${j.ask}</b></div>`,
    pre: helper?`<div class="note ok">${helper.h.name} 可以協助，作業時間縮短。</div>`:'',
    hint:fresh('ass')?`選出你要做的項目（至少 ${j.need} 項）。<b>做錯的項目會扣分</b>——幫忙幫錯比不幫更麻煩。`:short(j),
    doneLabel:'正確做法', badLabel:'錯誤做法', go:'開始作業', submit:answerAssist});
}
/* 站內剛好有人的語言對得上的時候，那是今天最實在的一件事。
   幫手是陸續到的，所以每次打開這張單子都重新看一次現場有誰。
   只有在你還沒開始勾選之前會加進清單，加進去之後就固定住。 */
function tryTranslator(j){
  if (j.helperTr || (j.picked&&j.picked.length)) return;
  const want = j.tr||[];
  const tr = S.helpers.find(x=>x.active && !x.away && x.h.lang && want.includes(x.h.lang));
  if (!tr) return;
  j.helperTr = tr.h.name; j.trLang = tr.h.lang;
  j.pts = [{t:`請站內的 ${tr.h.name}（會講${tr.h.lang}）協助通譯，並請通譯者與病人各複誦一次`,ok:true}]
    .concat(j.pts);
  log(`${tr.h.name} 會講${tr.h.lang}——${tr.h.ta}可以幫這一位。`,'l-key');
  dirty.detail=true;
}
function renderLang(j){
  if (j.status==='pending') tryTranslator(j);
  renderChecklistJob(j, {
    title:`${j.nm}　<span style="font-size:12px;color:var(--ink-faint)">${j.flagTxt}</span>`,
    sub:`${j.who}　·　${j.age}歲${j.sex}　${j.wt} kg　·　領藥窗口　·　${clock(j.issued)}`, paper:'領藥窗口',
    rows:`<div class="prow"><span>情況</span><b style="color:var(--ink-dim);font-weight:400">${j.intro}</b></div>
      <div class="prow"><span>診斷</span><b>${j.dx}</b></div>`,
    pre: (j.helperTr?`<div class="note ok"><b>${j.helperTr}</b> 會講${j.trLang}。
      人就在站內——這一題你不必自己猜。</div>`:'')
      + (j.intro2?`<div class="note warn">有人在問他是哪邊的人。<b>依醫療需求施救、不因身分區別，是不可協商的原則。</b>
      你的紀錄會被看見，也會被引用。</div>`:''),
    hint:`這一題從頭到尾都在你的桌子上。語言不通不會改變你要回答的三個問題：
      <b>對方吃過什麼、對什麼過敏、你能不能安全地給出下一劑。</b><br>
      選出你要採取的做法（至少 ${j.need} 項）。`,
    doneLabel:'正確做法', badLabel:'不當做法', worst:'涉及身分推測', go:'開始',
    doneExtra:jj=>jj.coda?`<div class="note" style="border-left-color:var(--amber)">${jj.coda}</div>`:'',
    submit:answerLang});
}

function renderLogi(j){
  const c=j.c, give=j.mode==='give', done=j.status==='done';
  let h=`<div class="pane"><h2>${c.f}</h2>
    <div class="sub">${c.who}　·　車道口　·　${clock(j.issued)}　·　${give?'補給到站':'前來徵調'}</div>
    <div class="paper" data-t="${give?'補給':'徵調'}"><div class="prow"><span>${c.who}</span>
      <b style="color:var(--ink-dim);font-weight:400">「${give?c.give:c.take}」</b></div></div>`;
  if (done){
    h+=`<div class="note ${give?(j.credible?'ok':'warn'):''}">
      ${give ? (j.got&&j.got.length?`收到：<b>${j.got.join('、')}</b>${j.credible?'':'<br>因為沒有盤點，只能領到標準包，數量明顯偏低。'}`:'你沒有提出任何品項。車走了。')
             : (j.gave&&j.gave.length?`調出：<b>${j.gave.join('、')}</b>
                 ${j.listAt?'<br>依對方的書面需求清單辦理。':'<br><b style="color:var(--warn)">沒有需求清單。</b>'}
                 ${j.recAt?'<br>已完成移轉紀錄與雙方簽收。':'<br><b style="color:var(--warn)">未辦理移轉紀錄。</b>'}
                 ${j.picked&&j.picked.some(id=>drugById[id]&&drugById[id].st==='ctrl')
                   ? (j.bookAt?'<br>管制藥品已逐筆登記於簿冊。':'<br><b style="color:var(--bad-tx)">管制藥品未登記簿冊。</b>'):''}`
               :'你拒絕了這次徵調。')}
      ${j.whyAt?`<br><br>你的理由：${j.whyAt}`:''}</div></div>`;
    put('detail',h); return;
  }
  h+=`<div class="note ${S.counted?'ok':'warn'}">${S.counted
    ? '你今天盤點過，說得出每一項的實際數量——這是你在這張桌子上唯一的籌碼。'
    : '<b>你今天還沒盤點。</b>你講不出數量，對方只能照標準包給你；被徵調時你也不知道自己讓出去的是不是最後一批。'}</div>
    <div class="note">${give?`勾選你要請求的品項（最多 ${ASK_MAX} 項）。說得出理由與數量的人，拿到的比較多。`
      :'勾選你<b>同意調出</b>的品項。全部不勾＝拒絕，但拒絕也要給理由。耗材類不在徵調範圍。'}
      <br><span style="color:var(--ink-faint)">已勾 <b>${j.picked.length}</b>${give?` / ${ASK_MAX}`:''} 項</span></div>
    ${ASK_GROUPS.map(g=>{
      const items=ASK_ITEMS.filter(it=>it.g===g && (give || !it.sup));
      if (!items.length) return '';
      // 先列用得到的：補給看偏低的、徵調看還多的，加上已勾的與對方清單上的；其他收起來，按了才展開
      const need=it=>{ const d=drugById[it.id], sk=SUP_KEY[it.id]; return j.picked.includes(it.id) || (!d?!!sk&&!S.sup[sk]:give?seenQty(d)/d.q<.3:seenQty(d)/d.q>=.6) || ((j.hasList||j.askedList)&&(j.listItems||[]).includes(it.n)); };
      const open=(j.openG||[]).includes(g), show=open?items:items.filter(need), rest=items.length-show.length;
      return `<div class="askg">${g}${rest?`<button class="gbtn" data-og="${g}">${show.length?'其他':'展開'} ${rest} 項${give?'，還夠':'，不多了'}</button>`:''}</div><div class="acts">${show.map(it=>{
        const d=drugById[it.id], v=d?seenQty(d):null;
        const sk=SUP_KEY[it.id], short=sk&&!S.sup[sk];
        const on=j.picked.includes(it.id);
        const full=!on && give && j.picked.length>=ASK_MAX;
        return `<label class="chk ${on?'on':''}${full?' dim':''}">
          <input type="checkbox" data-lg="${it.id}" ${on?'checked':''} ${full?'disabled':''}>
          <span><b>${it.n}</b>${it.ctrl?' <span class="chip c">管制</span>':''}${it.sup?' <span class="chip">耗材</span>':''}
          <small>${it.why}${d?`　·　目前${d.counted?'實際':'帳面'} ${v} ${it.u}${v<=0?'　<b style="color:var(--bad-tx)">已歸零</b>':(v/d.q<.3?'　<b style="color:var(--warn)">低於三成</b>':'')}`
            :(sk?(short?'　·　<b style="color:var(--bad-tx)">目前不足</b>':'　·　目前夠用'):'')}</small></span></label>`;
      }).join('')}</div>`;}).join('')}
    ${!give?`
      <div class="note ${(j.hasList||j.askedList)?'ok':'warn'}">
        <b>對方的書面需求清單</b><br>${(j.hasList||j.askedList)
          ? `已取得。上面寫的是：${(j.listItems||[]).join('、')}。<br>
             <span style="color:var(--ink-faint)">有清單，你才知道自己讓出去的是不是他們真正需要的，也才有依據保留本站的量。</span>`
          : `${j.who||c.who} 沒有帶，只說「上面交代的」「你就給一點」。<br>
             <span style="color:var(--ink-faint)">沒有清單的調撥，日後對不上的時候，說不清楚的是你。</span>`}
        ${(j.hasList||j.askedList)?'':`<div class="btnrow" style="margin-top:8px">
          <button class="gbtn" data-cmd="lglist">要求對方補一張需求清單（${T.reqList} 分鐘）</button></div>`}
      </div>
      <label class="chk ${j.rec?'on':''}" style="margin-top:6px"><input type="checkbox" id="lg-rec" ${j.rec?'checked':''}>
        <span><b>辦理移轉紀錄與雙方簽收</b><small>調撥沒有這一步，帳就永遠對不起來</small></span></label>
      ${j.picked.some(id=>drugById[id]&&drugById[id].st==='ctrl')?`
      <label class="chk ${j.book?'on':''}"><input type="checkbox" id="lg-book" ${j.book?'checked':''}>
        <span><b>於管制藥品簿冊逐筆登記移轉</b><small>品項、數量、批號、去向單位、雙方姓名與時間${
          S.sup.book?'':'　<b style="color:var(--warn)">（簿冊只剩最後幾頁）</b>'}</small></span></label>`:''}`:''}
    <div class="field"><label>${give?'你的請求理由與數量依據':'同意或拒絕的理由'}</label>
      <textarea id="lg-why" placeholder="${give?'例：Insulin 全站剩 2 支，站內有 2 名胰島素依賴者與 1 名高血鉀，請求補 10 支。'
        :'例：TXA 可調出三分之一；Morphine 為本站最主要的強效止痛，且今日已有 1 名重傷，無法調出。'}">${j.why||''}</textarea></div>
    <div class="btnrow cntfoot stick"><button class="pbtn" data-cmd="lggo">${!give?'回覆對方':j.picked.length?'提出請求':'這次不請求'}</button><span class="sm">已勾 ${j.picked.length} 項${j.why?'':'　·　還沒寫理由'}</span></div></div>`;
  if (put('detail',h)){
    // j 是單一真相來源：勾選狀態由 onchange 維護，送出時不要再從 DOM 回讀覆蓋
    $('detail').querySelectorAll('[data-og]').forEach(b=>b.onclick=()=>{ (j.openG=j.openG||[]).push(b.dataset.og); dirty.detail=true; uiClock=-1e9; flushUI(); });
    $('detail').querySelector('[data-cmd="lggo"]').onclick=()=>{
      const w=$('lg-why'); if (w) j.why=esc((w.value||'').trim());
      answerLogi(j); };
    $('lg-why').oninput=e=>{ j.why=esc(e.target.value); }; $('lg-why').onchange=()=>{ dirty.detail=true; };       // 邊打邊存：勾品項會整塊重畫
    const lb=$('detail').querySelector('[data-cmd="lglist"]');
    if (lb) lb.onclick=()=>{
      const w=$('lg-why'); if (w) j.why=esc((w.value||'').trim());
      startWork(`要求 ${j.c.f} 補一張書面需求清單`, T.reqList, ()=>{
        j.askedList=true;
        mark('P14', true, `${j.c.f} 徵調：要求對方提出書面需求清單後才進行調撥`);
        log(`${j.c.f} 補了一張需求清單過來。`,'l-ok');
        say(j.c.who, '好，我寫給你。上面缺的就是這幾樣。', 5200);
        dirty.detail=true; }); };
  }
}
function renderHelp(j){
  const h=j.h;
  let head=`<div class="pane"><h2>${h.name}　<span style="font-size:12px;color:var(--ink-faint)">${h.age} 歲</span></h2>
    <div class="sub">${h.tag}　·　${clock(j.issued)}　·　領藥窗口</div>
    <div class="paper" data-t="自述"><div class="prow"><span>${h.ta}說</span>
      <b style="color:var(--ink-dim);font-weight:400">「${h.say}」</b></div>
      <div class="prow"><span>你注意到</span><b style="color:var(--ink-faint);font-weight:400">${h.quirk||'—'}</b></div>
      ${h.lang?`<div class="prow"><span>順帶一提</span><b style="color:var(--cold);font-weight:400">${h.ta}會講${h.lang}——今天可能用得上。</b></div>`:''}
      <div class="prow"><span>能待多久</span><b style="color:var(--ink-faint);font-weight:400">${
        h.stayMin>=999?'說可以待到白班結束。':`說大概 ${Math.round(h.stayMin/60*10)/10} 小時。「${h.leaveWhy}」`}</b></div></div>`;
  if (j.status==='done'){
    head += j.declined
      ? `<div class="note">你婉拒了${h.ta}的協助。<br><br>${h.verifyTxt}</div></div>`
      : `<div class="note ${(j.scope||[]).some(s=>h.risky.includes(s))?'':'ok'}"
           style="${(j.scope||[]).some(s=>h.risky.includes(s))?'border-left-color:var(--bad)':''}">
          <b>查核</b>　${j.verified==='doc'?'已查驗證件與經歷':'僅聽其自述'}<br>${h.verifyTxt}<br><br>
          <b>授權範圍</b>　${(j.scope||[]).map(s=>SCOPES[s].n).join('、')||'不授權任何項目'}<br>
          <b>作業簡介</b>　${j.briefed?'已完成':'未做'}</div></div>`;
    put('detail',head); return;
  }
  if (j.stage==='meet'){
    head+=`${!fresh('help')?'':`<div class="note">指引伍、一與行政區說明要求：<b>確認新進醫事人員之職業類別與有效執照，以及作業簡介</b>。
      口說無憑不是懷疑人，是流程。</div>`}
      <div class="acts">
        <button class="opt" data-hv="doc"><b>請${h.ta}出示證件，並追問經歷細節</b><span>${T.verify} 分鐘。你會知道${h.ta}到底是誰。</span></button>
        <button class="opt" data-hv="trust"><b>人手不夠，先讓${h.ta}上工再說</b><span>${T.verifyFast} 分鐘。省下的時間，可能要用別的東西付。</span></button>
        <button class="opt" data-hv="no"><b>婉拒</b><span>你不需要為任何人的好意負責，但你少了一雙手。</span></button>
      </div></div>`;
    if (put('detail',head)) $('detail').querySelectorAll('[data-hv]').forEach(b=>b.onclick=()=>{
      if (b.dataset.hv==='no') helperDecline(j); else helperVerify(j,b.dataset.hv); });
    return;
  }
  if (j.stage==='scope'){
    head+=`<div class="note ${j.verified==='doc'?(h.verify==='good'?'ok':'warn'):'warn'}"
      style="${j.verified==='doc'&&h.verify==='bad'?'border-left-color:var(--bad)':''}">
      <b>查核結果</b><br>${j.verified==='doc'?h.verifyTxt:'你沒有查核。你只知道對方自稱是什麼。'}</div>
      <div class="note">勾選你要授權的項目。<b>授權超出對方資格或能力的項目會記在檢討裡</b>，而且${h.ta}真的會去做。</div>
      <div class="scopegrid">${Object.keys(SCOPES).map(s=>{
        const risky=h.risky.includes(s);
        return `<label class="scopeitem ${risky?'risky':''} ${j.scope.includes(s)?'on':''}">
          <input type="checkbox" data-sc="${s}" ${j.scope.includes(s)?'checked':''}>
          <span><b>${SCOPES[s].n}</b><small>${SCOPES[s].d}</small></span></label>`;}).join('')}</div>
      <div class="btnrow cntfoot stick"><button class="pbtn" id="scgo">確認授權範圍</button>
        <button class="gbtn" id="scno">還是婉拒</button></div></div>`;
    if (put('detail',head)){
      $('scgo').onclick=()=>helperAuthorize(j);
      $('scno').onclick=()=>helperDecline(j);
    }
    return;
  }
  // brief
  head+=`<div class="note ok"><b>${h.name} 已加入。</b>授權範圍：${j.scope.map(s=>SCOPES[s].n).join('、')||'無'}</div>
    <div class="note">指引要求的最後一步是<b>作業簡介與共識討論</b>：動線、品項在哪一層架上、標示規則、
      以及最重要的那一句——<b>遇到不確定就停下來問我</b>。${h.needBrief?`<br><br>${h.ta}對本站的品項與流程還不熟。這 ${T.brief} 分鐘不是客套。`:''}</div>
    <div class="acts">
      <button class="opt" data-hb="1"><b>做作業簡介（${T.brief} 分鐘）</b><span>花掉的時間，會從${h.ta}之後幫你省下的時間裡拿回來。</span></button>
      <button class="opt" data-hb="0"><b>先讓${h.ta}上工，邊做邊教</b><span>佇列還在長高。你現在沒有 ${T.brief} 分鐘。</span></button>
    </div></div>`;
  if (put('detail',head)) $('detail').querySelectorAll('[data-hb]').forEach(b=>b.onclick=()=>
    helperBrief(j, b.dataset.hb==='1'));
}
function stepper(key, val, wide, slim){
  return `<span class="stp">${slim?'':`<button data-st="${key}" data-v="-10">−10</button>`}
    <button data-st="${key}" data-v="-1">−</button>
    <input type="text" inputmode="numeric" data-set="${key}" value="${val}" class="${wide?'w':''}">
    <button data-st="${key}" data-v="1">＋</button>
    ${slim?'':`<button data-st="${key}" data-v="10">＋10</button>`}</span>`;
}
/** 用法裡的給藥途徑。中文前後沒有 \b 那種字界，要分開認 */
const viaOf=dose=>(dose.match(/\b(?:PO|IV|IM|SC|NG|neb)\b|霧化|外用/i)||['—'])[0];
/** 五對的「劑量」：這一次要給多少。藥水的「120mg/5mL」是濃度，不是劑量，要跳過；沒寫就是「？」，讓人去問 */
const doseOf=dose=>{ const t=dose.replace(/[\d.]+\s*mg\s*\/\s*[\d.]+\s*mL/gi,' ');
  return (t.match(/半顆|\d+\s*包|\d+\s*#|[\d.]+\s*(?:mg|µg|IU|units?|U|g|mL)(?:\/kg)?(?![A-Za-z])/i)||['？'])[0]; };
/** 這一種工作還不熟（這一班做完不到兩件）：固定不變的說明只在這時候出現，之後每張都一樣的字就不再重複 */
const fresh = kind => S.jobs.filter(x=>x.kind===kind && x.status==='done').length<2;
function renderRx(j){
  const p=j.pat, age=Math.round(S.t-j.issued);
  const stock=seenQty(j.drug), sure=j.drug.counted;
  const given=p.given.filter(g=>g.d===j.drug.id).length, pend=j.status==='pending';
  const five=[['對病人',p.nm],['對藥品',rxShort(j)],
    ['對劑量',doseOf(j.dose)],
    ['對途徑',viaOf(j.dose)],
    ['對時間',(j.dose.match(/\b(qd|bid|tid|qid|q\d+h|stat|hs|prn)\b/i)||['—'])[0]]];
  let h=`<div class="pane"><h2>處方 #${num(j)}</h2>
    <div class="sub">${j.by} 開立於 ${clock(j.issued)}${pend?`　·　已等待 ${age} 分鐘`:`　·　${j.status==='done'?'已調劑':'已退回'}`}</div>
`;
  // 做完的：先說這張做得如何，再看處方
  if (!pend) h+=
    `<div class="note rxres ${j.status!=='done'?'':leaked(j)||j.labelBad||(j.counted&&!(j.counted.right&&j.counted.packRight))?'warn':'ok'}">${j.status==='done'
      ? (leaked(j)?`此處方帶著問題流出藥局：<b style="color:var(--bad-tx)">${REASON_N[j.flag]}</b><br>${j.why||''}`
          :j.subTo?`已改用替代品項：<b>${j.subTo}</b>。`:'已完成調劑與給藥指導。')
        + (j.counted?`<br><br>${j.counted.vial?'取量':'數藥'}：給了 <b>${j.counted.total}</b> ${j.counted.unit||'顆'}${
            j.counted.right&&j.counted.packRight
            ?'（正確）':`，<b style="color:var(--bad-tx)">應為 ${j.counted.want} ${j.counted.unit||'顆'}</b>`}`:'')
        + (j.labelBad?`<br><b style="color:var(--bad-tx)">標籤的${LABEL_ERR[j.label.err]}寫錯了</b>，沒有在交付前發現`:'')
      : `已退回，理由：<b>${REASON_N[j.reason]}</b>${j.txt?'<br>'+j.txt:''}`}</div>${j.status==='done'?cutTip(j):''}`;
  // 別人剛跟你說的話放最上面：回到這張單時，第一眼要看到的就是它
  if (!(pend && j.labeling)) h+=`
    ${j.second&&pend?`<div class="note warn"><b>${j.second} 叫住了你。</b>處方、數量、標籤，從頭再對一次。對過了還是要交付，就再按一次調劑。</div>`:''}
    ${j.raised?`<div class="note warn"><b>${j.raisedBy} 把這張攔下來了。</b><br>
      理由是：「${j.why?j.why.split('。')[0]+'。':'我覺得有問題，我不敢配。'}」<br>
      這是作業簡介換來的——對方知道遇到不確定就停下來問你。最後要怎麼處理，還是你的決定。</div>`:''}
    ${j.askRes?`<div class="note ${j.askRes.v==='fix'?'ok':j.askRes.v==='ok'?'':'warn'}">
      <b>你問過了。</b>　${clock(j.askAt)}<br>${j.askRes.txt}</div>`:''}
  `;
  // 核對標籤：標籤跟處方箋擺在一起，其他的先收起來
  h+=pend && j.labeling ? labelPane(j) : `${rxPaper(j)}
    ${pend && samePatientPending(j).length ? `<div class="note">同一位病人還有 ${samePatientPending(j).map(x=>`<button class="sbtn" data-j="${x.n}">#${num(x)} ${rxShort(x)}</button>`).join(' ')} 在等。
      一起配、一起交付，第二張起每張省 1 分鐘——也一起看它們有沒有互相打架。</div>` : ''}
    ${S.fatigue>=TIRED ? `<div class="note warn tired"><b>你累了。</b>五對不會自己跳出來——對著處方箋和病人紀錄，自己一格一格核對。${S.fatigue>=EXHAUSTED?'<br>數藥台也不會幫你算了。':''}</div>`
      : `<div class="five">${five.map(f=>`<div><span>${f[0]}</span><b>${f[1]}</b></div>`).join('')}</div>`}
`;
  // 數藥的時候，檯面緊接在處方箋下面；病人紀錄與庫存往下移，不必來回捲
  if (pend && j.counting && !j.labeling){
    const v=vialOf(j), bl=!v&&j.drug.pk.type==='blister'; j.cnt=j.cnt||{total:0,strips:0,loose:0};
    h+=v?vialPane(j,v):pillPane(j,bl); }
  h+=`<div class="pcard"><div class="ph"><b>藥局病人紀錄</b><span class="tagbox t${p.tag}">T${p.tag}</span></div>
      <div class="kv"><span>體重</span><b>${p.wt} kg${p.child?'（兒童）':''}</b></div>
      <div class="kv"><span>過敏史</span><b class="${p.allergy?'alert':''}">${p.allergy||'無紀錄'}</b></div>
      <div class="kv"><span>長期用藥</span><b>${p.hx.length?p.hx.join('、'):'無紀錄'}</b></div>${
        p.asked ? `<div class="kv"><span>${p.child?'家屬說':'病人說'}</span><b class="${p.ask.length?'told':''}">${p.ask.length?p.ask.join('<br>'):'沒有其他在吃的藥，也沒有特別要說的'}</b></div>`
        : j.status!=='pending' ? '' : `<div class="kv"><span>詢問</span><b><button class="sbtn" data-cmd="askpt">問${p.child?'家屬':'病人'}（${T.askPt} 分鐘）</button>
            ${fresh('rx')?'<small style="display:block;color:var(--ink-faint)">紀錄上只有已知的事。在吃什麼、上次幾點吃、有沒有在餵母奶——沒問過的不會寫在這裡。</small>':''}</b></div>`}
      <div class="kv"><span>本站已給</span><b>${p.given.length?p.given.map(g=>drugShort(drugById[g.d])+' '+clock(g.t)).join('、'):'尚未給藥'}</b></div>
      <div class="kv"><span>已衛教</span><b>${p.educated.length?p.educated.join('、'):'無'}</b></div>${
        (p.events||[]).length?`<div class="kv"><span>事件</span><b class="alert">${p.events.map(e=>e.t+' '+e.txt).join('、')}</b></div>`:''}</div>
    <div class="note stockline ${stock<=0?'warn':''}" style="--tint:${tintOf(j.drug)}">${pic(packOf(j.drug))}<div>
      ${sure?'實際庫存':'<b style="color:var(--warn)">帳面</b>庫存'}　<b>${stock} / 七日儲備 ${j.drug.q} ${j.drug.u}</b>${j.drug.note?'　·　'+j.drug.note:''}
      ${sure||!fresh('rx')?'':`<br><span style="color:var(--ink-faint)">${dayName(DAY)}了，這個數字還沒有人核對過。架上不一定有這麼多。</span>`}
      ${j.drug.pk?`<br>包裝：${j.drug.pk.type==='blister'?`排裝，${stripTxt(j.drug.pk.per)}`:'罐裝，散裝計數'}`:''}
      ${given?`<br>此病人今日已給同品項 <b>${given}</b> 次`:''}</div></div>
    ${j.cold?`<div class="note cold">冷藏品項。冷藏庫目前 <b>${S.fridge.toFixed(1)}℃</b>${S.fridge>8?'　—　已脫離 2–8℃，效價存疑。':'　—　冷鏈正常。'}</div>`:''}
    ${j.ctrl?`<div class="note ctrl">管制藥品。須上鎖存放、逐筆登記、雙人核對。目前登記 ${S.ctrlLedger.length} 筆。</div>`:''}
    ${j.taken&&j.status==='pending'?`<div class="note">${j.taken.h.name} 正在配這一張。你也可以自己接手。</div>`:''}
    ${j.byHelper?`<div class="note">這張是 <b>${j.byHelper}</b> 獨立完成的。</div>`:''}
    ${j.partial?`<div class="note warn"><b>已先給第一劑。</b>其餘暫緩，等確認。</div>`:''}`;
  if (!pend){ h+='</div>';
    put('detail',h); return;
  }
  // 交付前的標籤核對
  if (j.labeling){
    if (put('detail',h+'</div>')){ const q=c=>$('detail').querySelector(`[data-cmd="${c}"]`);
      q('lbok').onclick=()=>labelDecide(j,false); q('lbfix').onclick=()=>labelDecide(j,true); if (q('recount')) q('recount').onclick=()=>recount(j); }
    return;
  }
  if (j.counting){
    const vl=vialOf(j), bl=!vl&&j.drug.pk.type==='blister', c=j.cnt;
    if (put('detail',h+'</div>'))
      bindCount(j, ()=>bl?c.strips*j.drug.pk.per+c.loose:c.total, n=>{ if (vl) return submitVial(j,n,vl); const per=bl?j.drug.pk.per:1, k=bl&&picksOf(j.drug,c).reduce((a,m)=>a+ones(m),0)===c.loose?Math.floor(c.loose/per):0;      // 剪剩的加新的湊滿一排，也是一排
        submitCount(j,n,c.strips+k,c.loose-k*per); });
    return;
  }
  renderRxActions(j,h,stock);
}
/** 還沒處理的處方：能做的事（調劑、確認、替代、先給一劑、退回），以及展開的那一格表單 */
function renderRxActions(j,h,stock){
  const can=S.atBench&&stock>0;
  // 試過一次才知道整張配不出來：這時只剩先給一劑、替代、或以庫存不足退回
  const shortNow = j.short && j.drug.have < j.short;
  if (shortNow) h+=`<div class="note warn"><b>架上只有 ${j.drug.have} ${j.drug.u}，這張需要 ${j.short} ${j.drug.u}。</b>
    整張配不出來。可以先給第一劑、改用替代品項，或以「庫存不足」退回並附上建議。</div>`;
  // 展開哪一格、寫到一半的字都記在 j 上：面板隨時可能重繪，不能讓寫好的退回理由不見
  const F=j.form=j.form||{open:'', ask:'', reason:'', sub:'', vo:false, retTxt:'', subTxt:''};
  h+=`<div class="acts">
    ${j.ctrl?`<label class="chk ${j.ledger?'on':''}"><input type="checkbox" id="cl-led" ${j.ledger?'checked':''}>
      <span><b>逐筆登記於管制藥品簿冊</b><small>${S.sup.book?'品項、數量、病人、時間、簽章'
        :'<b style="color:var(--warn)">簿冊只剩最後幾頁</b>——再寫下去就得寫在便條紙上，那不算登記'}</small></span></label>
      <label class="chk ${j.dual?'on':''}"><input type="checkbox" id="cl-dual" ${j.dual?'checked':''}>
      <span><b>雙人核對</b><small>${mciBusy()?'此刻護理師均在處置中，找不到第二人。':'請一名護理師到場共同核對。'}</small></span></label>`:''}
  </div>
    <div class="dhead" id="doubts" ${F.doubt||F.open||shortNow?'':'hidden'}><b>有疑慮的時候</b>先想清楚是哪一格不對，再選怎麼處理</div><div class="acts rxdoubt" ${F.doubt||F.open||shortNow?'':'hidden'}>
    <button class="act warnb" data-cmd="ann" ${can&&!shortNow?'':'disabled'}><span class="an">調劑並註記疑慮
      <span class="aw">配出去，但把疑慮寫下來</span></span><span class="ac">執行</span></button>
    <button class="act" data-cmd="ask" ${S.commsDown>S.t||answered(j)?'disabled':''}><span class="an">向 ${j.by} 確認
      <span class="aw">${answered(j)?'你問過了，他的回答在上面':S.commsDown>S.t?'無線電中斷中，聯絡不上':T.ask+' 分鐘・不退回，先問清楚・需說出你懷疑哪一點'}</span></span><span class="ac">詢問</span></button>
    <button class="act" data-cmd="subs"><span class="an">改用替代品項並取得口頭醫囑
      <span class="aw">${T.sub} 分鐘・需自行選品項，並請開立者 24 小時內補簽</span></span><span class="ac">替代</span></button>
    <button class="act" data-cmd="part" ${can?'':'disabled'}><span class="an">先給第一劑，其餘暫緩待確認
      <span class="aw">折衷做法。用對地方是穩住病人，用錯地方是把問題延後</span></span><span class="ac">折衷</span></button>
    <button class="act" data-cmd="ret"><span class="an">退回並向開立者說明
      <span class="aw">${+(T.ret*shareOf('record')).toFixed(1)} 分鐘・需選擇理由</span></span><span class="ac">退回</span></button></div>
    <div class="field" id="askbox" ${F.open==='ask'?'':'hidden'}><label>你懷疑哪一點</label>
      <select id="askreason"><option value="">先選一項——只問「這張對嗎」，忙的人只會說對</option>${
        REASONS.map(x=>`<option value="${x.id}" ${F.ask===x.id?'selected':''}>${x.n}　—　${x.d}</option>`).join('')}</select>
      <div class="btnrow" style="margin-top:9px"><button class="pbtn" id="askgo" ${F.ask?'':'disabled style="opacity:.4"'}>問 ${j.by}</button>
        <button class="gbtn" id="askno">取消</button></div></div>
    <div class="field" id="subbox" ${F.open==='sub'?'':'hidden'}><label>改用哪一個品項</label>
      <select id="subsel">${subList(j)
          .map(x=>`<option value="${x.id}" ${F.sub===x.id?'selected':''}>${x.n}　·　${x.f}　·　餘 ${seenQty(x)} ${x.u}</option>`).join('')
          || '<option value="">目前沒有可用的替代品項</option>'}</select>
      <label class="chk" style="margin-top:9px"><input type="checkbox" id="sub-vo" ${F.vo?'checked':''}>
        <span><b>已取得口頭醫囑並記錄</b><small>品項、劑量、時間、雙方姓名，並請開立者 24 小時內補簽</small></span></label>
      <label style="margin-top:9px">給開立者與護理端的說明</label>
      <textarea id="subtxt" placeholder="例：原品項缺貨，已與開立者確認改用同類替代並換算劑量，請於病歷補簽。">${esc(F.subTxt)}</textarea>
      <div class="btnrow" style="margin-top:9px"><button class="pbtn" id="subgo">確認替代</button>
        <button class="gbtn" id="subno">取消</button></div></div>
    <div class="field" id="retbox" ${F.open==='ret'?'':'hidden'}><label>退回理由</label>
      <select id="retreason"><option value="">先選一項——哪裡有問題</option>${REASONS.map(x=>`<option value="${x.id}" ${F.reason===x.id?'selected':''}>${x.n}　—　${x.d}</option>`).join('')}</select>
      <label style="margin-top:9px">替代建議</label>
      <textarea id="rettxt" placeholder="例：建議改用 Acetaminophen 120mg/5mL 兒童藥水，20kg 依 10–15 mg/kg 給 8–12 mL。">${esc(F.retTxt)}</textarea>
      <div class="btnrow" style="margin-top:9px"><button class="pbtn" id="retgo" ${F.reason?'':'disabled style="opacity:.4"'}>確認退回</button>
        <button class="gbtn" id="retno">取消</button></div></div>
    <div class="btnrow cntfoot stick rxbar" id="rxbar" ${F.open?'hidden':''}>${S.atBench?`<button class="pbtn" data-cmd="disp" ${can&&!shortNow?'':'disabled'}>${needsCount(j)?(j.drug.f==='口服'?'沒問題，去數藥':'沒問題，去取藥'):'沒問題，調劑'}</button>`
      :`<button class="pbtn" data-walk="pharm">走回調劑檯</button>`}
      <button class="gbtn" data-cmd="doubt">有疑慮</button>
      <span class="packt">${shortNow?'庫存不夠整張':stock<=0?'庫存為 0':needsCount(j)||!S.atBench?'':`${dispTime(j).toFixed(0)} 分鐘${j.pat.child?'・含磨粉分裝':''}`}</span></div></div>`;
  if (put('detail',h)){
    const q=c=>$('detail').querySelector(`[data-cmd="${c}"]`);
    q('askpt')&&(q('askpt').onclick=()=>askPatient(j.pat));
    q('disp')&&(q('disp').onclick=()=>doDispense(j,false));
    q('doubt').onclick=()=>{ F.doubt=true; $('doubts').hidden=false; $('detail').querySelector('.rxdoubt').hidden=false; if (MOBILE()) reveal('#doubts','.rxdoubt'); else $('doubts').scrollIntoView({block:'start',behavior:CALM?'auto':'smooth'}); };
    q('ann')&&(q('ann').onclick=()=>doDispense(j,true));
    q('part')&&(q('part').onclick=()=>doPartial(j));
    const show=w=>{ F.open=w; ['ask','sub','ret'].forEach(b=>{ $(b+'box').hidden=w!==b; }); $('rxbar').hidden=!!w;
      if (!w) return; const id=w+'box'; if (MOBILE()) reveal('#'+id); else $(id).scrollIntoView({block:'nearest'}); };
    q('ask').onclick=()=>show('ask');  $('askno').onclick=()=>show('');
    q('subs').onclick=()=>show('sub'); $('subno').onclick=()=>show('');
    q('ret').onclick=()=>show('ret');  $('retno').onclick=()=>show('');
    const keep=(id,k,ev)=>{ $(id)[ev]=()=>{ F[k]=$(id).type==='checkbox'?$(id).checked:$(id).value; }; };
    const need=(sel,k,go)=>{ $(sel).onchange=()=>{ F[k]=$(sel).value; const b=$(go); b.disabled=!F[k]; b.style.opacity=F[k]?'1':'.4'; }; };      // 說不出哪裡有問題，就送不出去
    need('askreason','ask','askgo'); need('retreason','reason','retgo');
    keep('subsel','sub','onchange'); keep('sub-vo','vo','onchange'); keep('subtxt','subTxt','oninput');
    keep('rettxt','retTxt','oninput');
    $('askgo').onclick=()=>{ const r=$('askreason').value; if (!r) return; F.open=''; doAsk(j, r); };
    $('subgo').onclick=()=>doSubstitute(j, $('subsel').value, $('sub-vo').checked, esc($('subtxt').value.trim()));
    $('retgo').onclick=()=>$('retreason').value && doReturn(j, $('retreason').value, esc($('rettxt').value.trim()));
  }
}
/** 逐步處置（EMT-2、CBRNE）每一步選了什麼、為什麼；AAR 也用同一份 */
const resNotes = (res,steps) => res.map((r,i)=>`<div class="note ${byV(r.v,'ok','warn','')}"
      style="${r.v==='bad'?'border-left-color:var(--bad)':''}"><b>${r.q}</b><br>
      ${byV(r.v,'✓','△','✗')} ${r.t}<br><br>${r.fb}${better(steps[i].opts,r)}</div>`).join('');
function renderEmt(j){
  const done=j.status==='done';
  const isCbr = j.kind==='cbr';
  let h=`<div class="pane"><h2>${j.title}</h2>
    <div class="sub">${isCbr?'CBRNE 應變':'EMT-2 現場處置'}　·　${zoneById[j.zone]?zoneById[j.zone].name:''}　·　${clock(j.issued)}</div>
    <div class="note emt" ${isCbr?'style="border-left-color:var(--k-cbr)"':''}>${j.intro}</div>
    <div class="step">${j.steps.map((_,i)=>`<i class="${j.res[i]?byV(j.res[i].v,'on good','on','on bad'):''}"></i>`).join('')}
      <span>步驟 ${Math.min(j.step+1,j.steps.length)} ／ ${j.steps.length}</span></div>`;
  if (done){
    h+=resNotes(j.res,j.steps)+'</div>';
    put('detail',h); return;
  }
  const st=j.steps[j.step];
  const prev=j.res.length?`<div class="note ${j.res[j.res.length-1].v==='good'?'ok':'warn'}"
    style="${j.res[j.res.length-1].v==='bad'?'border-left-color:var(--bad)':''}">${j.res[j.res.length-1].fb}${better(j.steps[j.res.length-1].opts,j.res[j.res.length-1])}</div>`:'';
  h+=prev+`<p class="stepq">${st.q}</p>
    <div class="acts">${st.opts.map((o,i)=>`<button class="opt" data-emt="${i}"><b>${o.t}</b></button>`).join('')}</div>
    ${isCbr
      ? `<div class="note" style="border-left-color:var(--k-cbr)">你手上有的：Atropine 1mg/1ml <b>${drugById.atr.have}</b> 支、
          Diazepam <b>${drugById.diaz.have}</b> 支（管制）、Midazolam <b>${drugById.mida.have}</b> 支（管制）。
          <b>本站庫備清單沒有 Pralidoxime（2-PAM），也沒有碘化鉀。</b></div>`
      : `<div class="note">你持有 EMT-2：可執行評估、給氧、基本氣道、CPR 與 AED、止血固定、<b>建立靜脈路徑與輸液</b>。
          進階氣道與未經醫囑或線上醫療指導的藥物給予不在範圍內。</div>`}</div>`;
  if (put('detail',h)) $('detail').querySelectorAll('[data-emt]').forEach(b=>
    b.onclick=()=>isCbr?answerCbrne(j,+b.dataset.emt):answerEmt(j,+b.dataset.emt));
}
function idlePane(){
  const p=pending().length;
  return `<div class="pane"><h2 style="font-family:var(--serif);font-weight:600">調劑檯</h2>
    <div class="sub">藥局・4 坪・獨立作業空間・白班藥師 1 人（${meLine()}）</div>
    <div class="note">${p?`佇列有 <b>${p}</b> 項工作。${MOBILE()?'到「工作」分頁':'從左側'}選一件開始。`:'目前沒有待處理的工作。可以趁現在盤點。'}</div>
    <div class="acts">
      ${Object.keys(BGJOBS).map(k=>{
        const dn=bgDone(k);
        return `<button class="act" data-cmd="bgstart" data-bgid="${k}" ${bgOpen(k)?'':'disabled'}>
          <span class="an">${dn?'✓ ':''}${dn&&BGJOBS[k].again?'再盤點一次':BGJOBS[k].n}
          <span class="aw">${BGJOBS[k].min} 分鐘・${dn&&BGJOBS[k].again?`${countNote()}。之後有沒登記的進出，再盤才對得回來`:'空檔工作，有事會自動放下'}</span></span>
          <span class="ac">${dn&&!BGJOBS[k].again?'已完成':bgOpen(k)?((S.bgLeft||{})[k]<1?'繼續':'開始'):bgBy(k)?`${bgBy(k).h.name}在做`:'進行中'}</span></button>`;}).join('')}
      ${S.over||(p&&!TURN())?'':`<button class="act" data-cmd="skip" ${S.skip?'disabled':''}><span class="an">${TURN()?(p?'先等一下':'等下一個人來'):'快轉到有人來'}
        <span class="aw">${TURN()?(p?`讓時間過去，最多 ${T.waitUp} 分鐘。有人來、有人催就停`:'空檔工作會繼續做'):'空檔工作會繼續做。一有新工作或突發事件，就回到原本的速度'}</span></span><span class="ac">${S.skip?'等待中':TURN()?'等':'快轉'}</span></button>`}
      <button class="act" data-cmd="rest"><span class="an">短暫休息
        <span class="aw">${T.rest} 分鐘・疲勞 ${Math.round(S.fatigue)}／100。${TIRED} 以上五對要自己核對，${EXHAUSTED} 以上數藥台不幫你算</span></span><span class="ac">執行</span></button></div>
    ${TURN()?'<div class="note" style="margin-top:10px"><b>時鐘只在你動手的時候走。</b>看單、想、數藥都不花時間；每件事要花幾分鐘，寫在按鈕上。</div>':''}
    <div class="note" style="margin-top:10px">空檔工作不必一口氣做完。你在等人、等窗口、等別人回話的時候它會繼續，
      一有工作進來就自動放下，之後從斷點接回去——畫面下方那一列就是它。</div>
    <div class="note" style="margin-top:12px"><b>五對</b>　對病人・對藥品・對劑量・對途徑・對時間<br>
      <span style="color:var(--ink-faint)">你不決定誰先救。你決定的是這張處方能不能配得出來、配得對不對，以及配得出來多久。</span></div></div>`;
}
