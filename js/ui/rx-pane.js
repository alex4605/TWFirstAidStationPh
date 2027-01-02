"use strict";
/* 還開著 STILL OPEN — 處方的工作面板：處方箋、病人紀錄、五對、數藥台的進出、退回與替代 */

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

/** 這個人今天在本站拿過的藥，一筆一列：藥名、原處方的用法、幾點、誰開的、給了多少。要看得出有沒有跟手上這張重疊；判斷留給玩家 */
function givenRows(p){
  return p.given.slice().reverse().map(g=>{ const j=S.jobs.find(x=>x.n===g.n), d=drugById[g.d], c=j&&j.counted, swap=j&&j.drug.id!==g.d, he=!j&&g.dose;
    return `<div class="gv"><b>${d.n}</b>${j?`<span class="gd">${swap?`代替 ${rxShort(j)} ${j.dose}`:j.dose}</span>`:he?`<span class="gd">${g.dose}</span>`:''}<small>${clock(g.t)}${j?`　${j.by}開立`:''}${c&&!swap?`　給了 ${c.total} ${c.unit||'顆'}`:''}${j?`　#${num(j)}`:he?`　${g.by}開立　同事配了 ${g.q} ${d.u}`:''}</small></div>`; }).join('');
}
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
    `<div class="note ${j.status!=='done'?'':leaked(j)||j.labelBad||(j.counted&&!(j.counted.right&&j.counted.packRight))?'warn':'ok'}">${j.status==='done'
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
      這是作業簡介換來的，對方知道遇到不確定就停下來問你。最後要怎麼處理，還是你的決定。</div>`:''}
    ${j.askRes?`<div class="note ${j.askRes.v==='fix'?'ok':j.askRes.v==='ok'?'':'warn'}">
      <b>你問過了。</b>　${clock(j.askAt)}<br>${j.askRes.txt}</div>`:''}
  `;
  // 核對標籤：標籤跟處方箋擺在一起，其他的先收起來
  h+=pend && j.labeling ? labelPane(j) : `${rxPaper(j)}
    ${pend && samePatientPending(j).length ? `<div class="note">同一位病人還有 ${samePatientPending(j).map(x=>`<button class="sbtn" data-j="${x.n}">#${num(x)} ${rxShort(x)}　${x.dose}</button>`).join(' ')} 在等。
      一起配、一起交付，第二張起每張省 1 分鐘，也一起看它們有沒有互相打架。</div>` : ''}
    ${S.fatigue>=TIRED ? `<div class="note warn"><b>你累了。</b>五對不會自己跳出來，對著處方箋和病人紀錄，自己一格一格核對。${S.fatigue>=EXHAUSTED?'<br>數藥台也不會幫你算了。':''}</div>`
      : `<div class="five">${five.map(f=>`<div><span>${f[0]}</span><b>${f[1]}</b></div>`).join('')}</div>`}
`;
  // 數藥的時候，檯面緊接在處方箋下面；病人紀錄與庫存往下移，不必來回捲
  if (pend && j.counting && !j.labeling){
    const v=vialOf(j), bl=!v&&j.drug.pk.type==='blister'; j.cnt=j.cnt||newCnt(j);
    h+=v?vialPane(j,v):pillPane(j,bl); }
  h+=`<div class="pcard"><div class="ph"><b>藥局病人紀錄</b><span class="tagbox t${p.tag}">T${p.tag}</span></div>
      <div class="kv gvs"><span>今日已給</span><div>${p.given.length?givenRows(p):'<b>尚未給藥</b>'}</div></div>
      <div class="kv"><span>體重</span><b>${p.wt} kg${p.child?'（兒童）':''}</b></div>
      <div class="kv"><span>過敏史</span><b class="${p.allergy?'alert':''}">${p.allergy||'無紀錄'}</b></div>
      <div class="kv"><span>長期用藥</span><b>${p.hx.length?p.hx.join('、'):'無紀錄'}</b></div>${
        p.asked ? `<div class="kv"><span>${p.child?'家屬說':'病人說'}</span><b class="${p.ask.length?'told':''}">${p.ask.length?p.ask.join('<br>'):'沒有其他在吃的藥，也沒有特別要說的'}</b></div>`
        : j.status!=='pending' ? '' : `<div class="kv"><span>詢問</span><b><button class="sbtn" data-cmd="askpt">問${p.child?'家屬':'病人'}（${T.askPt} 分鐘）</button>
            ${fresh('rx')?'<small style="display:block;color:var(--ink-faint)">紀錄上只有已知的事。在吃什麼、上次幾點吃、有沒有在餵母奶，沒問過的不會寫在這裡。</small>':''}</b></div>`}
      <div class="kv"><span>已衛教</span><b>${p.educated.length?p.educated.join('、'):'無'}</b></div>${
        p.hurt?'<div class="kv"><span>昨天</span><b class="alert">你的藥傷到過他。今天第一次領藥，他會多問一句。</b></div>':''}${(p.events||[]).length?`<div class="kv"><span>事件</span><b class="alert">${p.events.map(e=>e.t+' '+e.txt).join('、')}</b></div>`:''}</div>
    <div class="note stockline ${stock<=0?'warn':''}" style="--tint:${tintOf(j.drug)}">${pic(packOf(j.drug))}<div>
      ${sure?'實際庫存':'<b style="color:var(--warn)">帳面</b>庫存'}　<b>${stock} / 七日儲備 ${j.drug.q} ${j.drug.u}</b>${j.drug.note?'　·　'+j.drug.note:''}
      ${stock<=0?(pend?'<br>架上沒有了。按「有疑慮」：改用別的，或用「庫存不足」退回。':''):sure||!fresh('rx')?'':`<br><span style="color:var(--ink-faint)">${dayName(DAY)}了，這個數字還沒有人核對過。架上不一定有這麼多。</span>`}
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
        :'<b style="color:var(--warn)">簿冊只剩最後幾頁</b>，再寫下去就得寫在便條紙上，那不算登記'}</small></span></label>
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
          .map(x=>`<option value="${x.id}" ${F.sub===x.id?'selected':''}>餘 ${seenQty(x)} ${x.u}　${x.n}（${x.f}）</option>`).join('')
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
      <button class="${stock<=0&&S.atBench?'pbtn':'gbtn'}" data-cmd="doubt">有疑慮</button>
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
