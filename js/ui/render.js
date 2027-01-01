"use strict";
/* 還開著 STILL OPEN — 面板的骨架：什麼時候重畫、頂列、幫手、工作佇列，以及右欄現在該畫哪一種工作 */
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
  const paint=(k,fn)=>{ safely('面板 '+k,fn); dirty[k]=false; };      // 一塊畫壞了，其他的還是會畫（js/guard.js）
  if (dirty.top) paint('top',renderTop);
  if (dirty.q&&!held) paint('q',renderQueue);
  if (dirty.stock&&!held) paint('stock',()=>{ renderShelf(); stockShelf(); });
  if (dirty.helpers){ paint('helpers',renderHelpers); dirty.bg=true; }    // 「交給 ○○」的按鈕要跟著人走
  const ae=document.activeElement;
  // 只擋住「正在輸入」的元素；勾選框與單選鈕必須讓它重繪，否則按鈕不會解鎖、後續欄位不會出現。
  // 但面板已經該換到下一步（交付了、換了一件、開始作業）時，就不等游標離開，否則會停在舊的畫面。
  const busy=held||(drawnAs===stageKey()&&ae&&(ae.tagName==='SELECT'||ae.tagName==='TEXTAREA'
    ||(ae.tagName==='INPUT'&&ae.type!=='checkbox'&&ae.type!=='radio'))&&$('detail').contains(ae));
  if (dirty.detail&&!busy) paint('detail',renderDetail);
  if (dirty.log) paint('log',renderLog);
  if (dirty.speech) paint('speech',renderSpeech);
  if ((dirty.bg||S.bg)&&!held) paint('bg',renderBg);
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
  $('clock').textContent=S.eve?eveClock():clock(S.t);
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
  { const v=S.over?0:heatNet(), el=$('g-expo'); el.textContent=S.genHit?'':v>.02?'▲':v<-.02?'▼':'＝';      // 正在上升、正在退、大約停住
    el.className=S.stage>=3?'crit':S.stage===2?'hot':''; }
  const hf=$('hud-fridge').querySelector('b');
  hf.textContent=S.fridge.toFixed(1)+'℃';
  hf.className=S.fridge>12?'crit':S.fridge>8?'hot':'';
  $('fridge-sub').textContent = MOBILE()
    ? `${S.genOn?'油 ':''}${fuelTxt()} · Ins ${drugById.ins.have} · TT ${drugById.tt.have}`
    : `Insulin ${drugById.ins.have} · TT ${drugById.tt.have} · Oxytocin ${drugById.oxy.have}`;
}
const qFilter={kind:'all', pendOnly:false, done:false};
const KN={wq:['窗口','wq'],walk:['巡視','walk'],fu:['後續','fu'],rx:['RX','rx'],con:['CON','con'],edu:['EDU','edu'],emt:['EMT','emt'],emt2:['EMT','emt'],logi:['物流','logi'],lang:['語言','lang'],
  ass:['ASS','ass'],cbr:['CBRNE','cbr'],help:['幫手','help'],crowd:['現場','crowd'],idn:['辨識','idn'],scav:['物資','scav'],odd:['非標','odd'],mix:['調製','mix'],flow:['檯面','flow'],wld:['站外','wld']};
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
  flow:j=>({title:j.title, sub:'檯面工作', who:j.who, pat:`「${cut(j.from.say,34)}」`, chips:j.status==='done'?chip(j.score[1]?'err':j.score[2]?'ret':'done',`正確 ${j.score[0]}／${j.rows.length}`):''}),
  wld:j=>({title:j.title, sub:'站外的事　·　由你決定', who:j.who, pat:cut(j.q,38), chips:j.status==='done'?chip('done','決定了'):''}),
  idn:j=>({title:`${j.items.length} 項不熟悉的包裝`, sub:`待辨識區　·　${j.from}`, who:j.who, pat:cut(j.items.map(x=>x.brand.split('（')[0]).join('、'),34),
    chips:j.status==='done'?(j.skipped?chip('err','未辨識即上架'):chip('done','已辨識上架')):''}),
  crowd:j=>({title:j.title, sub:`${j.where||'領藥窗口'}　·　現場狀況`, who:j.who, pat:cut(j.intro.replace(/<[^>]+>/g,' '),34),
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
/** 佇列的順序：有人倒下與化災、STAT 與求援、來催過或十分鐘內就要逾時的；同一級裡，最快就不等的人先做 */
const urgency=j=>j.kind==='emt'||j.kind==='cbr' ? 3 : j.stat||j.kind==='emt2' ? 2 : j.nagged || (j.due!=null && j.due-S.t<10) ? 1 : 0;
const untilGone=j=>Math.min(waitLeft(j)??999, j.due!=null?j.due-S.t:999);
const byUrgency=(a,b)=>urgency(b)-urgency(a) || untilGone(a)-untilGone(b) || a.issued-b.issued;
/** 手上這一件做完了：直接接下一件，不必回佇列找。佇列空了就快轉，或回去做空檔工作 */
function renderNext(){
  const j=selJob(), on=!!j && j.status!=='pending' && !S.task && !S.over, bar=$('nextbar'); bar.hidden=!on; if (!on) return;
  const n=pending().sort(byUrgency)[0];
  put('nextbar', n ? `<button class="pbtn" data-j="${n.n}">接下一件</button><span><b>${KN[n.kind][0]} #${num(n)}</b> ${ROW[n.kind](n).title}</span>`
    : AUTO() ? `<button class="pbtn" data-cmd="next">看完了</button><span>${S.bg||bgNext()?`沒有人在等，接著做「${S.bg?S.bg.name:BGJOBS[bgNext()].n}」`:'沒有人在等，等下一個人來'}</span>`
    : `<button class="pbtn" data-cmd="skip" ${S.skip?'disabled':''}>${S.skip?'等待中':TURN()?'等下一個人來':'快轉到有人來'}</button><button class="gbtn" data-cmd="desk">做空檔工作</button>`);
}
function renderQueue(){
  // 過濾列：工作變多之後，你需要能只看某一類
  const counts={}; let pend=0;
  S.jobs.forEach(j=>{ const k=j.kind==='emt2'?'emt':j.kind;
    counts[k]=counts[k]||{all:0,p:0}; counts[k].all++;
    if (j.status==='pending'){ counts[k].p++; pend++; } });
  const FK=[['all','全部'],['wq','窗口'],['walk','巡視'],['fu','後續'],['rx','處方'],['con','諮詢'],['edu','衛教'],['emt','EMT'],
    ['ass','支援'],['logi','物流'],['scav','物資'],['odd','非標'],['mix','調製'],['flow','檯面'],['wld','站外'],['idn','辨識'],['lang','語言'],['crowd','現場'],['cbr','CBRNE'],['help','幫手']];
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
  const wait=S.task?0:canWait().length;
  const rebuilt=put('joblist', (wait?`<button class="qask" data-cmd="askwait"><b>有 ${wait} 個人在催：先應一聲</b><span>${T.askWait} 分鐘・請他們再等 ${T.moreWait} 分鐘，每件只能一次</span></button>`:'')+list.map(j=>{
    const k=KN[j.kind], {title,sub,who,chips,pat}=ROW[j.kind](j);
    const kd=`<span class="kind ${k[1]}">${k[0]}</span>`;
    return `<button class="job k-${j.kind} ${j.status!=='pending'?'done':j.nagged?'nag':''}"
      data-j="${j.n}" aria-selected="${S.sel===j.n}">
      <span class="j-h"><b>${kd}#${num(j)}${j.kind==='rx'?'　'+j.pat.nm:''}</b><span>${who}</span></span>
      <span class="j-t">${title}${chips}${j.status==='gone'?chip('err',j.selfTaken?'沒核對就拿走':'沒有等到你'):j.nagged&&j.status==='pending'?chip('hot',j.asked?'答應再等一下':'來催過了'):''}</span><span class="j-s">${sub}</span>
      <span class="j-p">${pat}</span>
      ${j.status==='pending'?`<span class="age" data-age="${j.n}"></span>`:''}
    </button>`;
  }).join('') + (done.length>3?`<button class="qmore" data-qf="__done">${qFilter.done?'只看最近做完的三件':`還有 ${hide.length} 件做完的，打開來看`}</button>`:'') || `<div style="padding:14px;color:var(--ink-faint)">${
    S.over?'白班結束了。沒有人會再送單子來。':S.off?'今天休息。單子都送到代班藥師那裡。':qFilter.kind==='all'&&!qFilter.pendOnly?`還沒有人送單子來。${AUTO()?'空檔工作會自己接著做，想先做哪一件，從畫面下方挑。':Object.keys(BGJOBS).some(bgOpen)?'先從畫面下方挑一件空檔工作做，有單子進來會自動放下。':''}`:'這個篩選下沒有項目。'}</div>`);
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
/* 每一種工作由誰畫。新增一種 kind 時，這裡、ROW（佇列那一列）、KN（佇列標籤）與 pushJob 都要加 */
const DETAIL = {rx:renderRx, con:renderCon, edu:renderEdu, emt:renderEmt, cbr:renderEmt, ass:renderAss, emt2:renderEmt2,
  logi:renderLogi, lang:renderLang, crowd:renderCrowd, idn:renderIdn, scav:renderScav, help:renderHelp,
  fu:renderFu, walk:renderWalk, wq:renderWq, odd:renderOdd, mix:renderMix, flow:renderFlow, wld:renderWld};
/* 面板隔 0.2 秒才重畫一次。這段空檔裡，畫面上的按鈕還是上一件工作、上一題的：
   連點兩下會替你回答還沒看到的下一題。所以記住「現在畫著的是哪一件的哪一步」，對不上就不收。 */
const panelKey=()=>{ if (eveOn()) return `夜|${S.eve.here}|${S.eve.open}`; if (S.task) return 'task'; if (gateOn()) return `門|${S.gate.up}|${S.gate.min|0}`; if (S.off) return `休|${S.restHere}|${S.restAt?1:0}`; const j=selJob(); return j?`${j.n}|${j.step||0}|${j.status}`:''; };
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
  document.body.classList.toggle('reading', !S.over && !gateOn() && !!j && j.kind!=='walk' && j.status==='pending');      // 看工作單時，直拿的手機也是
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
  if (eveOn()){ renderEve(); return; }
  if (S.left){ put('detail',`<div class="pane"><h2>這一輪結束了</h2><div class="sub">${clock(S.left.t)}　·　${dayName(DAY)}</div><div class="note">按上方的「最後一頁」可以再看一次，或從那裡再跑一場。</div></div>`); return; }
  if (S.over&&S.off){ put('detail',`<div class="pane"><h2>休息日結束了</h2><div class="sub">${dayName(DAY)}</div><div class="note">按上方的「休息日結束」可以再打開最後那一頁，從那裡接到下一天。</div></div>`); return; }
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
  if (gateOn()){ renderGate(); return; }
  if (S.off){ renderRest(); return; }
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
      ${S.genHit?'':`<button class="act" data-cmd="power"><span class="an">用電與曝光
        <span class="aw">曝光度 ${Math.round(S.expo)}，第 ${S.stage} 級「${EXPO_N[S.stage]}」。現在${{full:'全開',dim:'省電',off:'停機'}[powerNow()]}</span></span><span class="ac">看看</span></button>`}
      <button class="act" data-cmd="map"><span class="an">地圖
        <span class="aw">志工去了哪裡、幾點回來。${scoutWhyNot()||'今天還可以請他們再跑一趟'}</span></span><span class="ac">打開</span></button>
      <button class="act" data-cmd="rest"><span class="an">短暫休息
        <span class="aw">${T.rest} 分鐘・疲勞 ${Math.round(S.fatigue)}／100。${TIRED} 以上五對要自己核對，${EXHAUSTED} 以上數藥台不幫你算</span></span><span class="ac">執行</span></button></div>
    ${TURN()?'<div class="note" style="margin-top:10px"><b>時鐘只在你動手的時候走。</b>看單、想、數藥都不花時間；每件事要花幾分鐘，寫在按鈕上。</div>':''}
    <div class="note" style="margin-top:10px">${AUTO()?'沒有人在等的時候，空檔工作會自己接著做；一有人來就放下，處理完再接回去。想先做哪一件，點它就換。不要自動，按畫面下方的「自動：開」。':'空檔工作不必一口氣做完。一有工作進來就自動放下，之後從斷點接回去——畫面下方那一列就是它。'}</div>
    <div class="note" style="margin-top:12px"><b>五對</b>　對病人・對藥品・對劑量・對途徑・對時間<br>
      <span style="color:var(--ink-faint)">你不決定誰先救。你決定的是這張處方能不能配得出來、配得對不對，以及配得出來多久。</span></div></div>`;
}
