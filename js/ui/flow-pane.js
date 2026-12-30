"use strict";
/* 還開著 STILL OPEN — 出入庫的面板：點收、備出庫、排效期、找批號
   內容與判定在 js/game/flow.js。這裡只畫，點了什麼交給 flowTap 記在 j 上。 */
/** 這一項的圖：本站的照本站的包裝，外面送來的照它自己的包裝 */
const flowArt=id=>{ const d=!OFFLIST[id]&&drugById[id]; return d ? `<span class="obj" style="--tint:${tintOf(d)};${pillVars(d)}">${pic(packOf(d))}</span>` : oddArt(id); };
const flowV=(j,i)=>{ const v=flowMark(j,i); return `<span class="verd ${byV(v,'v0','v1','v2')}">${byV(v,'對','不夠準','錯')}</span>`; };
const FLOW_HINT={
  recv:'左邊是送貨單，右邊是箱子裡的東西。一項一項對：<b>品名含量、數量、效期，冷藏的還要看有沒有保冷。</b>',
  bags:'左邊是處方，右邊是裝好的藥袋。<b>名字、藥名含量、顆數、一天吃幾次，四樣都要對。</b>顆數自己算：每次 × 次數 × 天數。',
  pack:'單子寫的是人數和天數。<b>算出要幾顆，再換成幾排。</b>不拆排，不夠一排就給整排。',
  fefo:'點盒子排順序，<b>最快到期的排第一</b>。過期的不排，按「挑出來」。寫到月份的，算到那個月的最後一天。',
  recall:'把通報的那一批找出來隔離。<b>品名和批號都一樣才算</b>，差一個字就不是。',
};
const FLOW_TODAY=x=>`<p class="flow-day">今天是 <b>${FLOW_NOW.y} 年 ${FLOW_NOW.m} 月</b>（民國 ${FLOW_NOW.y-1911} 年）${x?`　·　${x}`:''}</p>`;
/** 逐項核對的那一排按鈕；做完之後是你選的跟應該選的 */
function flowChoice(j,i,done){
  const C=flowCh(j), r=j.rows[i], a=j.ans[i];
  if (done) return `<p>${flowV(j,i)}你：${C[a]}${a===r.err?'':`　應該：${C[r.err]}`}</p>`;
  return `<div class="flow-ch">${Object.entries(C).filter(([k])=>k!=='cold'||r.chill).map(([k,n])=>`<button data-fl="ans" data-i="${i}" data-v="${k}" aria-pressed="${a===k}">${n}</button>`).join('')}</div>`;
}
const FLOW_BODY={
  recv(j,done){ return FLOW_TODAY()+j.rows.map((r,i)=>{ const g=r.got, cold=r.chill?`<br>${g.warm?'冰寶全化了，溫度片變成紅色':'冰寶還是硬的，溫度片是綠色'}`:'';
    return `<div class="flow-r${done?' '+flowMark(j,i):''}"><div class="flow-two"><div class="flow-slip"><small>送貨單</small><b>${r.n}</b><span>${r.q} ${r.u}　效期 ${r.exp}${r.chill?'<br>冷藏 2–8℃':''}</span></div>
      <div class="flow-box"><small>箱子裡</small><span class="flow-art">${flowArt(g.id)}</span><b>${g.n}</b><span>${g.q} ${r.u}　效期 ${g.exp}${cold}</span></div></div>
      ${flowChoice(j,i,done)}</div>`; }).join(''); },
  bags(j,done){ return j.rows.map((r,i)=>{ const g=r.got;
    return `<div class="flow-r${done?' '+flowMark(j,i):''}"><div class="flow-two"><div class="flow-slip"><small>處方</small><b>${r.nm}</b><b>${r.n}</b><span>每次 ${r.per} 顆，一天 ${r.day} 次<br>${r.when}　${r.days} 天</span></div>
      <div class="flow-box"><small>藥袋</small><b>${g.nm}</b><span class="flow-art">${flowArt(g.id)}</span><b>${g.n}</b><span>每次 ${r.per} 顆，一天 ${g.day} 次<br>${g.when}　裡面 ${g.q} 顆</span></div></div>${flowChoice(j,i,done)}</div>`; }).join(''); },
  pack(j,done){ return j.rows.map((r,i)=>`<div class="flow-r${done?' '+flowMark(j,i):''}"><div class="flow-line"><span class="flow-art">${blisterSvg(r.per,r.per,{pill:lookOf(drugById[r.id])})}</span>
      <div><b>${r.n}</b><span>每排 ${r.per} 顆　架上 ${seenQty(drugById[r.id])} 顆</span><span>${r.men} 個人，每次 ${r.dose} 顆，一天 ${r.day} 次，帶 ${r.days} 天</span></div>
      ${done?`<b class="flow-n">${j.ans[i]} 排</b>`:`<span class="stp"><button data-fl="ans" data-i="${i}" data-v="-1" aria-label="${r.n} 少一排" ${j.ans[i]?'':'disabled'}>−</button><b>${j.ans[i]}</b><button data-fl="ans" data-i="${i}" data-v="1" aria-label="${r.n} 多一排">＋</button></span>`}</div>
      ${done?`<p>${flowV(j,i)}${r.men} × ${r.dose} × ${r.day} × ${r.days} ＝ ${r.need} 顆，要 ${r.ans} 排（${r.ans*r.per} 顆）</p>`:''}</div>`).join(''); },
  fefo(j,done){ const want=fefoWant(j);
    return `${FLOW_TODAY(OFFLIST[j.rows[0].id].n)}<div class="flow-boxes">${j.rows.map((r,i)=>{ const at=j.seq.indexOf(i), out=j.out.includes(i);
      return `<div class="flow-c${out?' out':''}${done?' '+flowMark(j,i):''}"><button ${done?'disabled':''} data-fl="seq" data-i="${i}" aria-label="${r.lab}，${at>=0?`排第 ${at+1}`:out?'挑出來了':'還沒排'}"><span class="flow-no">${out?'✕':at>=0?at+1:''}</span><span class="flow-art">${flowArt(r.id)}</span><b>${r.lab}</b><small>批號 ${r.batch}</small></button>
        ${done?`<p>${flowV(j,i)}${expired(r.e)?'過期，要挑出來':`到 ${ymTxt(r.e)}，第 ${want.indexOf(i)+1}`}</p>`:`<button class="flow-x" data-fl="out" data-i="${i}" aria-pressed="${out}">${out?'放回去':'挑出來'}</button>`}</div>`; }).join('')}</div>`; },
  recall(j,done){ return `<p class="flow-day">停用通報：<b>${OFFLIST[j.hit.id].n}</b><br>批號 <b class="flow-lot">${j.hit.batch}</b></p><div class="flow-boxes">${j.rows.map((r,i)=>{ const out=j.out.includes(i);
      return `<div class="flow-c${out?' out':''}${done?' '+flowMark(j,i):''}"><button ${done?'disabled':''} data-fl="out" data-i="${i}" aria-pressed="${out}"><span class="flow-no">${out?'✕':''}</span><span class="flow-art">${flowArt(r.id)}</span><small>${OFFLIST[r.id].n}</small><b class="flow-lot">${r.batch}</b></button>
        ${done?`<p>${flowV(j,i)}${r.hit?'是這一批':r.batch===j.hit.batch?'批號一樣，藥不一樣':'批號不一樣'}</p>`:''}</div>`; }).join('')}</div>`; },
};
const FLOW_GO={recv:'點收完成', bags:'覆核完成', pack:'備好了，交給對方', fefo:'照這個順序上架', recall:'隔離這幾盒'};
function flowLeft(j){
  if (j.mode==='recv'||j.mode==='bags') return `已對 ${j.rows.filter((r,i)=>j.ans[i]).length}／${j.rows.length} 項`;
  if (HANDS[j.mode]) return HANDS[j.mode].left(j);
  if (j.mode==='pack') return `共 ${j.ans.reduce((a,b)=>a+b,0)} 排`;
  return j.mode==='fefo'?`已處理 ${j.seq.length+j.out.length}／${j.rows.length} 盒`:`挑了 ${j.out.length} 盒`;
}
function renderFlow(j){
  const done=j.status==='done', sign=FLOW_SIGN.includes(j.mode);
  let h=`<div class="pane"><h2>${j.title}</h2><div class="sub">檯面工作　·　${j.who}　·　${clock(j.issued)}</div>
    <div class="paper" data-t="${FLOW_NAME[j.mode]}"><div class="prow"><span>${j.who}</span><b style="color:var(--ink-dim);font-weight:400">「${j.from.say}」</b></div></div>`;
  if (done) h+=`<div class="note ${j.score[1]?'':j.score[2]?'warn':'ok'}" style="${j.score[1]?'border-left-color:var(--bad)':''}">對了 <b>${j.score[0]}</b>／${j.rows.length}。${sign?j.rec?'雙方都簽了名。':'<b style="color:var(--warn)">沒有人簽名。</b>之後數字對不上，說不清楚是誰的。':''}</div>`;
  else h+=`<div class="note">${FLOW_HINT[j.mode]}</div>`;
  h+=FLOW_BODY[j.mode](j,done);
  if (done){ put('detail',h+'</div>'); return; }
  if (sign) h+=`<label class="chk ${j.rec?'on':''}" style="margin-top:8px"><input type="checkbox" id="flow-rec" ${j.rec?'checked':''}><span><b>${j.mode==='recv'?'差異寫在單子上，雙方簽收':'開出庫單，雙方簽收'}</b></span></label>`;
  h+=`<div class="btnrow cntfoot stick"><button class="pbtn" data-cmd="flowgo" ${flowReady(j)?'':'disabled'}>${FLOW_GO[j.mode]}（${FLOW_MIN(j)} 分鐘）</button><span class="ckn">${flowLeft(j)}</span></div></div>`;
  if (put('detail',h)){
    const D=$('detail'), rec=$('flow-rec');
    D.querySelectorAll('[data-fl]').forEach(b=>b.onclick=()=>{ const v=b.dataset.v; flowTap(j,b.dataset.fl,+b.dataset.i,j.mode==='pack'?+v:v); uiClock=-1e9; flushUI(); });
    if (rec) rec.onchange=()=>{ j.rec=rec.checked; dirty.detail=true; };
    D.querySelector('[data-cmd="flowgo"]').onclick=()=>answerFlow(j);
  }
}
