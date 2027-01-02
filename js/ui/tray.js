"use strict";
/* 還開著 STILL OPEN — 數藥台：數藥盤、剪藥排、取針劑。包裝的圖在 package-art.js */
/* ---------- 數藥台 ----------
   罐裝的倒在數藥盤上，用刮刀五顆五顆撥進旁邊的槽；排裝一排一排躺著，另外那排點到哪裡就剪到哪裡；
   針劑、輸液從藥盒裡一支一支拿出來。數字照樣可以直接打。畫的只是「幾個、怎麼裝」，不是藥品真正的樣子。 */
const times=(n,f)=>Array.from({length:Math.min(n,120)},(_,i)=>f(i)).join('');
const packHint=j=>{ const m=dispTime(j); return m<.05?'':`<span class="packt">裝好${m<1?"不到 1":"約 "+m.toFixed(m%1<.05?0:1)} 分</span>`; };
const isNew=(c,k,i)=>c.fresh===k&&i>=c.from?'new':'';
const more=n=>n>120?`<p class="tray-none">……還有 ${n-120} 個沒畫出來</p>`:'';
const calcRow=(L,raw,pkg)=>S.fatigue>=EXHAUSTED
  ? `<div class="counttop raw"><div class="pkg"><span>處方</span><b>${raw}</b></div><div class="pkg"><span>品項</span><b>${pkg}</b></div></div>`
  : `<div class="counttop">${L.map(([n,v,u])=>`<div><span>${n}</span><b>${v}</b>${u||''}</div>`).join('')}<div class="pkg"><span>品項</span><b>${pkg}</b></div></div>`;
const countFoot=(j,go)=>`<div class="btnrow cntfoot stick"><button class="pbtn" data-cmd="cntgo" ${j.cnt&&(j.cnt.total||j.cnt.strips||j.cnt.loose)?'':'disabled style="opacity:.4"'}>${go}</button>
  <button class="gbtn" data-cmd="cntno">取消</button>${packHint(j)}</div>`;
/** 數藥台：針劑／霧化／輸液數的是支數。最容易出事的不是算錯，是伸手就拿一支 */
function vialPane(j,vl){
  const d=j.drug, c=j.cnt, art=packOf(d), box=Math.max(0,Math.min(10,seenQty(d)-c.total));
  return `<div class="note"><b>取藥。</b>處方寫的是<b>劑量</b>，不是${vl.unit}數，一${vl.unit}裝多少，要你自己看。</div>
    ${calcRow([['處方一次',vl.amt,vl.u],[`一${vl.unit}裝`,vl.per,vl.u],['次數',vl.days>0?`${vl.perDay}次 × ${vl.days}日`:(vl.doses>1?`${vl.doses} 次`:'單次')]], j.dose, d.n)}
    <div class="tray pick ${art}" style="--tint:${tintOf(d)}">
      <div class="pbox"><span>架上</span><div>${times(10,i=>i<box?`<button data-st="total" data-v="1" tabindex="-1" aria-label="拿 1 ${vl.unit}">${pic(art)}</button>`:`<i class="slot">${pic(art)}</i>`)}</div></div>
      <div class="pout"><span>拿出來的</span><div>${times(c.total,i=>`<button data-st="total" data-v="-1" tabindex="-1" class="${isNew(c,'total',i)}" aria-label="放回 1 ${vl.unit}">${pic(art)}</button>`)}${c.total?'':`<p class="tray-none">點左邊的，一${vl.unit}一${vl.unit}拿。</p>`}</div></div>
      ${more(c.total)}
      <div class="tray-act"><button data-st="total" data-v="1">拿 1 ${vl.unit}</button><button data-st="total" data-v="-1" ${c.total?'':'disabled'}>放回 1 ${vl.unit}</button></div></div>
    <div class="cntrow">${stepper('total',c.total,true,true)}<span class="cu">${vl.unit}</span>
      ${c.total>0&&S.fatigue<TIRED?`<span class="cnttotal">＝ <b>${Math.round(c.total*vl.per*1000)/1000}</b> ${vl.u}</span>`:''}</div>
    ${d.st==='ctrl'?`<div class="note ctrl">管制藥品：取出的支數必須與簿冊登記一致，空瓶（安瓿）要留存。</div>`:''}
    ${countFoot(j,'取好了，交付')}`;
}
/** 數藥盤：左邊是倒出來的一堆，刮刀一次撥五顆，右邊的槽十顆一列 */
function pillTray(d,c){
  const heap=times(34,i=>{ const a=i*2.4, w=Math.sqrt((i+.5)/34), q=k=>(keyedRand(k+d.id+i*7)-.5);      // 黃金角攤開再抖一點、每顆歪的方向不同：像倒出來的一堆
    return pill(d,'',`left:${(48+Math.cos(a)*w*35+q('x')*5).toFixed(1)}%;top:${(56+Math.sin(a)*w*33+q('y')*5).toFixed(1)}%;transform:translate(-50%,-50%) rotate(${Math.round(q('r')*340)}deg)`); });
  const rows=times(Math.ceil(Math.min(c.total,120)/10),r=>`<div class="prow10">${times(Math.min(10,c.total-r*10),i=>pill(d,isNew(c,'total',r*10+i)))}${c.total>=r*10+10?`<b>${r*10+10}</b>`:''}</div>`);
  return `<p class="plabel"><b>${d.n}</b>罐裝，倒在數藥盤上數</p><div class="ptray"><button class="pheap" data-st="total" data-v="5" tabindex="-1" aria-label="用刮刀撥 5 顆">${pic(packOf(d),'pjar')}${heap}${pic('spatula',c.fresh==='total'?'pspat go':'pspat')}</button>
      <div class="ptrough">${rows||'<p class="tray-none">點左邊那一堆，或往右拖過來，刮刀一次撥 5 顆。按住會一直撥。</p>'}</div></div>${more(c.total)}`;
}
/** 一排幾顆。單數的排，鋁箔上有一格本來就是空的 */
const stripTxt=per=>`${per} 顆／排${per%2&&per>8?`（${Math.ceil(per/2)}×2 格，有一格沒有藥）`:''}`;
/** 剪藥排：先選怎麼下剪刀，再點藥片。虛線是剪刀會走的地方 */
const SNIP={v:['直剪','剪到點的那一行'], h:['橫剪','剪下一整條'], one:['單顆','一顆一顆挑']};
const cutWords=({cuts,turns})=>!cuts?'整截拿走，不用剪':cuts>1||turns?`剪 ${cuts} 刀${turns?`、轉 ${turns} 次彎`:''}`:'一刀到底';
function cutStrip(d,c){
  const per=d.pk.per, n=Math.ceil(per/2), L=leftOf(d), P=picksOf(d,c), tool=c.tool||'v';
  const strip=(sel,s)=>{ const av=L[s]||'1'.repeat(per), cut=(i,s2)=>{ const k=pillAt(s2,per); return av[i]==='1'&&av[k]==='1'&&sel[i]!==sel[k]; };
    const cell=(col,row)=>{ const at=col*2+row, i=pillAt(at,per), gone=av[i]!=='1'; if (i<0||i>=per) return '<i class="nil" title="這一格本來就沒有藥"></i>';
      return `<button data-cut="${s}:${i}" class="${sel[i]==='1'?'on':''} ${gone?'gone':''} ${cut(i,at+2)?'cr':''} ${row===0&&cut(i,at+1)?'cb':''}" ${gone?'disabled':''} aria-label="第 ${col+1} 直行${row?'下':'上'}排" aria-pressed="${sel[i]==='1'}">${pill(d)}</button>`; };
    const p=cutPath(av,sel), k=ones(sel);
    return `<div class="cutone"><p>${L[s]?`剪剩的 ${ones(av)} 顆`:'新的一排'}　<b>${k?`拿 ${k} 顆：${cutWords(p)}`:''}</b></p><div class="cutstrip" style="grid-template-columns:repeat(${n},1fr)">${times(2,row=>times(n,col=>cell(col,row)))}</div></div>`; };
  return `<div class="cutbox"><div class="snips" role="group" aria-label="怎麼剪">${Object.entries(SNIP).map(([k,[nm]])=>`<button data-snip="${k}" aria-pressed="${k===tool}" class="${k===tool?'on':''}">${nm}</button>`).join('')}<p>${SNIP[tool][1]}</p></div>
    <div class="cutones">${P.map(strip).join('')}</div></div>`;
}
/** 做完之後：有更省的剪法就畫出來 */
const cutTip=j=>{ const b=j.cutTip; if (!b) return ''; const n=Math.ceil(b.av.length/2);
  return `<div class="note cuttip" style="--tint:${tintOf(j.drug)}"><div class="cutstrip" style="grid-template-columns:repeat(${n},1fr)">${times(2,r=>times(n,c=>{ const i=pillAt(c*2+r,b.av.length); return i<0||i>=b.av.length ? '<i class="nil"></i>' : `<b class="${b.sel[i]==='1'?'on':''} ${b.av[i]!=='1'?'gone':''}">${pill(j.drug)}</b>`; }))}</div>
    <p><b>同樣 ${b.n} 顆，這樣剪比較快。</b><br>${cutWords(cutPath(b.av,b.sel))}，${b.t.toFixed(1)} 分；你剛才剪了 ${b.mine.toFixed(1)} 分。</p></div>`; };
/** 架上混著不對的：先看一眼這一把，把不一樣的點出來 */
const ODD_LOOK={mixed:d=>[lookOf(d)[0]==='round'?'oval':'round','#d8b15c'], wet:d=>[lookOf(d)[0],'#a8946a','#8d7a55']};
function oddRow(d,c,bl){
  const o=c.odd; if (!o) return ''; const odd=ODD_LOOK[o.kind](d);
  return `<div class="oddrow"><p><b>先看一眼。</b>${bl?'拿出來的這幾排':'倒出來的這一把'}，好像有幾${bl?'排':'顆'}不一樣。點一下挑出來。</p><div class="oddcells${bl?' strips':''}">${times(ODD_CELLS,i=>{ const bad=o.at.includes(i), look=bad?odd:lookOf(d), out=o.out.includes(i);
    return `<button data-oddp="${i}" aria-pressed="${out}" class="${bad?o.kind:''}" aria-label="第 ${i+1} ${bl?'排':'顆'}${bad?o.kind==='wet'?'，顏色變深、有斑點':'，形狀和顏色跟別的不一樣':''}">${bl?blisterSvg(d.pk.per,d.pk.per,{pill:look}):pillOf(look)}</button>`; })}</div></div>`;
}
/** 數藥台：口服藥數的是顆數。排裝看幾排、另取幾顆；罐裝五顆五顆撥 */
function pillPane(j,bl){
  const d=j.drug, c=j.cnt, sig=sigOf(j), per=d.pk.per;
  const tray = bl ? `<div class="wholes"><div class="tray-strips">${times(c.strips,i=>`<span class="blister ${c.fresh==='strips'&&i>=c.from?'new':''}" style="grid-template-columns:repeat(${Math.ceil(per/2)},1fr)">${times(per,i=>(per%2&&per>8&&i===per-1?'<i class="nil"></i>':'')+pill(d))}</span>`)}${c.strips?'':'<p class="tray-none">整排的還沒拿</p>'}</div>
      <div class="tray-act"><button data-st="strips" data-v="1">拿一整排（${per} 顆）</button><button data-st="strips" data-v="-1" ${c.strips?'':'disabled'}>放回一排</button></div></div>
      ${cutStrip(d,c)}`
    : `${pillTray(d,c)}
      <div class="tray-act"><button data-st="total" data-v="5">撥 5 顆</button><button data-st="total" data-v="1">撥 1 顆</button>
        <button data-st="total" data-v="-1" ${c.total?'':'disabled'}>退 1 顆</button><button data-st="total" data-v="-5" ${c.total?'':'disabled'}>退 5 顆</button></div>`;
  return `<div class="note"><b>數藥。</b>處方寫的是用法，不是數量，數量要你自己算。</div>
    ${calcRow([['每次',sig.per,'顆'],['每日',sig.perDay,'次'],['天數',sig.stat?'單次':sig.days+' 日']], j.dose, `${d.n}　${bl?`排裝 ${stripTxt(per)}`:'罐裝'}`)}
    ${bl&&handy()?`<div class="cntrow knack"><label for="knack-n">順手了：總共幾顆</label><input type="number" inputmode="numeric" min="1" id="knack-n" value="${c.strips*per+c.loose||''}"><button class="sbtn hb" data-cmd="knack">照這個數拿好</button></div>`:''}
    ${oddRow(d,c,bl)}<div class="tray" style="--tint:${tintOf(d)}">${tray}</div>
    ${bl?`<div class="cntrow">${stepper('strips',c.strips,false,true)}<span class="cu">排</span>${stepper('loose',c.loose,false,true)}<span class="cu">顆</span>
      ${S.fatigue<TIRED?`<span class="cnttotal">＝ <b>${c.strips*per+c.loose}</b> 顆</span>`:''}</div>`
    :`<div class="cntrow">${stepper('total',c.total,true)}<span class="cu">顆</span></div>`}
    ${countFoot(j,'數好了，交付')}`;
}
/** 數藥台的按鈕：加減、點藥片、直接輸入、交付、取消。total() 算出目前拿了多少，submit(n) 交出去 */
function bindCount(j,total,submit){
  const box=$('detail'), c=j.cnt, q=k=>box.querySelector(`[data-cmd="${k}"]`), v=vialOf(j);
  const set=(k,n)=>{ n=Math.max(0,n); const was=c[k]||0; if (n===was) return;
    c[k]=n; c.fresh=n>was?k:''; c.from=was;
    sfx(n<was?'back':k==='loose'?'cut':k==='strips'?'strip':!v?'pill':j.drug.f==='輸液'?'bag':'vial');
    dirty.detail=true; uiClock=0; flushUI();
    setTimeout(()=>{ if (c.fresh){ c.fresh=''; dirty.detail=true; } },260); };      // 只有剛放上去的那一下會動，之後重畫不再動
  const bindSt=el=>el.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>set(b.dataset.st,(c[b.dataset.st]||0)+ +b.dataset.v)); bindSt(box);
  box.querySelectorAll('[data-oddp]').forEach(b=>b.onclick=()=>{ const o=c.odd.out, i=+b.dataset.oddp, at=o.indexOf(i); if (at<0) o.push(i); else o.splice(at,1); sfx(at<0?'back':'pill'); dirty.detail=true; uiClock=0; flushUI(); });
  box.querySelectorAll('[data-snip]').forEach(b=>b.onclick=()=>{ c.tool=b.dataset.snip; dirty.detail=true; uiClock=0; flushUI(); });
  const at=b=>b.dataset.cut.split(':').map(Number), next=(s,i)=>snip(c.tool||'v', leftOf(j.drug)[s]||'1'.repeat(j.drug.pk.per), picksOf(j.drug,c)[s], i);
  const cells=[...box.querySelectorAll('[data-cut]')], show=(s,want)=>cells.forEach(x=>{ const [t,k]=at(x), now=t===s&&picksOf(j.drug,c)[s][k]==='1', will=t===s&&want&&want[k]==='1';
    x.classList.toggle('pre',!!will&&!now); x.classList.toggle('unpre',!!want&&now&&!will); });
  cells.forEach(b=>{ const [s,i]=at(b); b.onpointerenter=e=>{ if (e.pointerType==='mouse') show(s,next(s,i)); }; b.onpointerleave=()=>show(s,null); });
  cells.forEach(b=>b.onclick=()=>{ const d=j.drug, [s,i]=at(b);
    const P=[...picksOf(d,c)]; P[s]=next(s,i);
    const was=c.loose, n=P.reduce((a,m)=>a+ones(m),0); c.picks=P; c.pickN=c.loose=n; c.fresh='';
    sfx(n<was?'back':'cut'); dirty.detail=true; uiClock=0; flushUI(); });
  box.querySelectorAll('[data-set]').forEach(inp=>{
    inp.oninput=()=>{ c[inp.dataset.set]=Math.max(0,parseInt(inp.value||'0',10)||0);
      const ok=c.total||c.strips||c.loose, b=q('cntgo'); b.disabled=!ok; b.style.opacity=ok?'1':'.4';
      if (inp.dataset.set!=='total') return;                                      // 罐裝與針劑：邊打，檯面上邊出現（只換檯面，不動到游標）
      const t=document.createElement('div'); t.innerHTML=v?vialPane(j,v):pillPane(j,false); const now=t.querySelector('.tray'), old=box.querySelector('.tray'); if (now&&old){ old.replaceWith(now); bindSt(now); } };
    inp.onkeydown=e=>{ if (e.key!=='Enter' || e.isComposing || e.repeat) return; e.preventDefault(); inp.oninput(); q('cntgo').click(); };      // 打完數字按 Enter 就交付
    inp.onchange=()=>{ dirty.detail=true; }; });                                     // 打完才重畫檯面，打到一半不搶游標
  const kn=box.querySelector('#knack-n'), kb=q('knack');
  if (kb){ const take=()=>{ const n=Math.min(300,parseInt(kn.value,10)||0); if (n<1) return false; quickStrips(j,n); kn.blur(); uiClock=0; flushUI(); return true; };
    kb.onclick=take; kn.onkeydown=e=>{ if (e.key==='Enter' && !e.isComposing && !e.repeat){ e.preventDefault(); take(); } }; }
  q('cntgo').onclick=()=>{ const n=total(); if (n<=0) return; j.counting=false; submit(n); dirty.detail=true; uiClock=0; flushUI(); };      // 交出去就換畫面，不等下一格：機器慢的時候，按了要看得到反應
  q('cntno').onclick=()=>{ j.counting=false; j.cnt=null; dirty.detail=true; };
}
/** 作業中：東西一個一個裝進藥袋 */
function packing(j,pct){
  if (!j || j.kind!=='rx' || !j.drug || j.status!=='pending') return '';
  const d=j.drug, art=packOf(d), k=j.counted, c=j.cnt||{}, jar=/^jar/.test(art);
  const n=Math.min(jar?30:12, !k?1:art.startsWith('strip')?c.strips+(c.loose?1:0):k.total), done=Math.floor(n*pct/100);
  return `<div class="packing" style="--tint:${tintOf(d)}">${times(n,i=>{ const cls=i<done?'in':''; return jar?pill(d,cls):pic(art,cls); })}<p>${drugShort(d)}，裝進藥袋</p></div>`;
}
