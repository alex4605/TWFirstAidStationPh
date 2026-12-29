"use strict";
/* 還開著 STILL OPEN — 藥品架與值班紀錄 */

const shelfUI = {open:{}, q:'', lowOnly:false, collapsed:false};
Object.keys(CATS).forEach(k=>shelfUI.open[k]=true); shelfUI.open.odd=null;      // null：還沒動過，少就攤開、多就收起來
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
  if (!shelfUI.lowOnly){ const h=oddShelf(q); html=oddMany()?h+html:html+h; if (h) shown++; }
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
