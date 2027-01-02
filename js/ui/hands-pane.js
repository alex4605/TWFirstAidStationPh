"use strict";
/* 還開著 STILL OPEN — 檯面工作裡要自己動手的八種，畫面在這裡；怎麼算、對不對，在 js/game/hands.js */
const stp=(i,fl,n,name,lo=0,hi=99)=>`<span class="stp"><button data-fl="${fl}" data-i="${i}" data-v="-1" aria-label="${name} 少一" ${n<=lo?'disabled':''}>−</button><b>${n}</b><button data-fl="${fl}" data-i="${i}" data-v="1" aria-label="${name} 多一" ${n>=hi?'disabled':''}>＋</button></span>`;
const undoBtn=j=>j.ans.some(a=>a!==null)?'<button class="sbtn" data-fl="undo" data-i="0">拿回上一個</button>':'';
const handDone=(j,i)=>`<p>${flowV(j,i)}${flowMark(j,i)==='good'?'':HANDS[j.mode].miss(j,i)}</p>`;
/** 一捆十排：疊起來畫，上面綁一條橡皮筋 */
const tieSvg=n=>Array.from({length:n},()=>`<svg class="tie" viewBox="0 0 34 40" aria-hidden="true">${Array.from({length:10},(_,i)=>`<rect x="${2+(i%2)}" y="${3+i*3.4}" width="29" height="2.7" rx=".8"/>`).join('')}<path d="M17 1V39"/></svg>`).join('');

Object.assign(FLOW_HINT,{
  cold:'冰箱昨晚失溫。看每一批放在哪裡、溫度卡寫什麼。<b>能照常用的才放回去，其他的不能留在架上。</b>',
  write:'處方寫的是縮寫，藥袋要寫成看得懂的話。<b>選什麼時候吃，再算總共幾顆。</b>',
  match:'一次來一位。<b>名字和生日都一樣，才是他的。</b>籃子裡沒有的，就說沒有。',
  put:'一次一樣，點它該去的地方。<b>管制和冷藏的不能放錯；壞掉的先隔離，不要放回架上。</b>',
  tally:'照架上看到的點。<b>一捆是十排</b>，再加散的整排，最後是剪剩的那幾顆。',
  par:'卡片寫的是定量，箱子裡剩多少自己數。<b>不能用的不算，要換掉。</b>',
  share:'加減每一站的排數，下面會算出撐幾天。<b>全部分完，三間撐到同一天。</b>',
  roll:'一次問一間：他缺的，誰剛好多？<b>同一個藥，含量也要一樣。</b>沒有一樣的，就說沒有。',
  evac:'點一下放進背包，再點一下拿出來。<b>不能超重，讓最多人有藥。</b>',
});
Object.assign(FLOW_GO,{cold:'照這樣處理，貼標籤', write:'寫好了，裝袋', match:'都發完了', put:'都放好了', tally:'報這個數字', par:'補好，貼封條', share:'照這樣送', evac:'拉上拉鍊', roll:'就這樣換'});
Object.assign(FLOW_BODY,{
  cold(j,done){ return j.rows.map((r,i)=>`<div class="flow-r${done?' '+flowMark(j,i):''}"><div class="flow-line"><span class="flow-art">${flowArt(r.id)}</span><div><b>${r.n}</b><span>${r.q} ${r.u}　${r.at}</span><span>${r.card}</span></div></div>
      ${done?handDone(j,i):`<div class="flow-ch">${Object.entries(COLD_CH).map(([k,n])=>`<button data-fl="ans" data-i="${i}" data-v="${k}" aria-pressed="${j.ans[i]===k}">${n}</button>`).join('')}</div>`}</div>`).join(''); },
  write(j,done){ return j.rows.map((r,i)=>{ const a=j.ans[i];
    return `<div class="flow-r${done?' '+flowMark(j,i):''}"><div class="flow-two"><div class="flow-slip"><small>處方</small><b>${r.nm}</b><b>${r.n}</b><span class="sigline">${r.sig}</span></div>
      <div class="flow-slip wbag"><small>藥袋</small><b>${r.nm}</b><span class="flow-art">${flowArt(r.id)}</span><b class="wline">${a.w||'＿＿＿'}　每次 ${r.per} 顆</b><b class="wline">${r.days} 天，共 ${a.q||'＿'} 顆</b></div></div>
      ${done?handDone(j,i):`<div class="flow-ch six">${Object.keys(SIG_WORD).map(w=>`<button data-fl="w" data-i="${i}" data-v="${w}" aria-pressed="${a.w===w}">${w}</button>`).join('')}</div>
      <div class="wqty"><span>總共幾顆</span><button class="sbtn" data-fl="q" data-i="${i}" data-v="-10">−10</button>${stp(i,'q',a.q,'總顆數')}<button class="sbtn" data-fl="q" data-i="${i}" data-v="10">＋10</button></div>`}</div>`; }).join(''); },

  match(j,done){
    const at=HANDS.match.at(j), r=j.rows[at];
    if (done) return j.rows.map((r,i)=>`<div class="flow-r ${flowMark(j,i)}"><b>${r.nm}</b>　${r.born}生${handDone(j,i)}</div>`).join('');
    return `<div class="caller">${r?`<small>第 ${at+1} 位</small><b>「我是${r.nm}，${r.born}生。」</b>`:'<b>沒有人在等了。</b>'}</div>
      <div class="flow-boxes">${j.bagsOn.map((b,i)=>{ const gone=j.ans.includes(i); return `<div class="flow-c mbag${gone?' gone':''}"><button data-fl="give" data-i="${i}" ${gone||!r?'disabled':''} aria-label="${b.nm}，${b.born}生"><small>領藥</small><b>${b.nm}</b><small>${b.born}生</small><span class="flow-art">${flowArt(b.id)}</span></button></div>`; }).join('')}</div>
      <div class="btnrow"><button class="gbtn" data-fl="give" data-i="-1" ${r?'':'disabled'}>籃子裡沒有他的</button>${undoBtn(j)}</div>`; },

  put(j,done){
    if (done) return `<div class="flow-boxes">${j.rows.map((r,i)=>`<div class="flow-c ${flowMark(j,i)}"><div class="putone"><span class="flow-art">${flowArt(r.id)}</span><b>${r.n}</b></div>${handDone(j,i)}</div>`).join('')}</div>`;
    const at=HANDS.put.at(j), r=j.rows[at];
    return `<div class="caller put">${r?`<span class="flow-art">${flowArt(r.id)}</span><div><b>${r.n}</b>${r.why?`<span class="putbad">${r.why}</span>`:'<span>外盒完整，效期還很久</span>'}</div>`:'<b>籃子空了。</b>'}</div>
      <div class="bins">${Object.entries(BINS).map(([k,n])=>{ const c=j.ans.filter(a=>a===k).length; return `<button data-fl="bin" data-i="0" data-v="${k}" class="bin b-${k}" ${r?'':'disabled'}><b>${n}</b><small>${c?`放了 ${c} 樣`:'　'}</small></button>`; }).join('')}</div>${undoBtn(j)}`; },

  tally(j,done){ return j.rows.map((r,i)=>{ const f=Math.floor(r.q/r.per), a=j.ans[i], pill=lookOf(drugById[r.id]), t=HANDS.tally.total(j,i);
    return `<div class="flow-r${done?' '+flowMark(j,i):''}"><b>${r.n}</b><span class="tper">一排 ${r.per} 顆</span>
      <div class="tshelf">${tieSvg(Math.floor(f/TIE))}${Array.from({length:f%TIE},()=>blisterSvg(r.per,r.per,{pill})).join('')}${r.q%r.per?blisterSvg(r.per,r.q%r.per,{pill}):''}</div>
      ${done?handDone(j,i):`<div class="tcount">${['捆','排','顆'].map((u,p)=>!p&&f<TIE?'':`<label>${u}${stp(i,p,a[p],`${r.n} ${u}`,0,[9,9,r.per-1][p])}</label>`).join('')}<b class="flow-n">＝ ${S.fatigue>=EXHAUSTED?'？':t} 顆</b></div>`}</div>`; }).join(''); },

  par(j,done){ return j.rows.map((r,i)=>{ const d=drugById[r.id];
    return `<div class="flow-r${done?' '+flowMark(j,i):''}"><div class="parline"><div><b>${r.n}</b><span>定量 <b>${r.par}</b> ${r.u}</span></div>
      <div class="parbox">${r.has?Array.from({length:r.has},(_,k)=>`<span class="flow-art${k<r.bad?' badone':''}">${flowArt(d.id)}${k<r.bad?`<em>${r.why}</em>`:''}</span>`).join(''):'<i>空的</i>'}</div>
      ${done?`<b class="flow-n">補 ${j.ans[i]}</b>`:stp(i,'n',j.ans[i],r.n,0,9)}</div>${done?handDone(j,i):''}</div>`; }).join(''); },

  share(j,done){ const d=drugById[j.d], hide=S.fatigue>=EXHAUSTED;
    return `<div class="caller put"><span class="flow-art">${flowArt(j.d)}</span><div><b>${d.n}</b><span>一共 ${HANDS.share.total(j)} 排，還沒分的 ${HANDS.share.rest(j)} 排</span></div></div>${j.rows.map((r,i)=>{ const n=(r.left+j.ans[i])/r.use;
      return `<div class="flow-r${done?' '+flowMark(j,i):''}"><div class="shline"><div><b>${r.n}</b><span>還剩 ${r.left} 排，一天用 ${r.use} 排</span></div>${done?`<b class="flow-n">給 ${j.ans[i]} 排</b>`:stp(i,'n',j.ans[i],r.n,0,j.ans[i]+HANDS.share.rest(j))}
        <div class="shbar" aria-label="撐 ${dayTxt(n)}">${Array.from({length:Math.min(12,Math.ceil(n))},(_,q)=>`<i style="width:${Math.min(1,n-q)*22}px"></i>`).join('')}<b>${hide&&!done?'？':dayTxt(n)}</b></div></div>${done?handDone(j,i):''}</div>`; }).join('')}`; },

  roll(j,done){
    if (done) return j.rows.map((r,i)=>`<div class="flow-r ${flowMark(j,i)}"><b>${r.n}</b>　缺 ${r.want}${handDone(j,i)}</div>`).join('');
    const at=HANDS.roll.at(j), r=j.rows[at];
    return `<div class="caller">${r?`<small>第 ${at+1} 站</small><b>${r.n==='這一站'?'輪到我們：':`「這裡是${r.n}。」`}缺 ${r.want}</b>`:'<b>五間都問過了。</b>'}</div>
      <div class="flow-boxes">${j.have.map((b,i)=>{ const gone=j.ans.includes(i); return `<div class="flow-c mbag${gone?' gone':''}"><button data-fl="give" data-i="${i}" ${gone||!r||b.at===r.n?'disabled':''} aria-label="${b.at} 多 ${b.n}"><small>${b.at}　多</small><b>${b.n}</b><span class="flow-art">${flowArt(b.id)}</span></button></div>`; }).join('')}</div>
      <div class="btnrow"><button class="gbtn" data-fl="give" data-i="-1" ${r?'':'disabled'}>沒有一樣的</button>${undoBtn(j)}</div>`; },

  evac(j,done){ const kg=HANDS.evac.kg(j), over=kg>j.max;
    return `<div class="packbar${over?' over':''}"><i style="width:${Math.min(100,kg/j.max*100)}%"></i><b>${kg}／${j.max} 公斤${over?'　太重了，背不起來':''}</b></div>
      <div class="flow-boxes">${j.rows.map((r,i)=>{ const on=!!j.ans[i], body=`<b>${r.n}</b><span class="flow-art">${flowArt(r.id)}</span><small><b>${r.who} 個人</b>靠它　${r.kg} 公斤</small>`;
        return done?`<div class="flow-c ${flowMark(j,i)}"><div class="putone">${body}<small>${on?'帶走了':'留下來'}</small></div>${flowMark(j,i)==='good'?'':handDone(j,i)}</div>`:`<div class="flow-c mbag${on?' packed':''}"><button data-fl="in" data-i="${i}" aria-pressed="${on}">${body}<small>${on?'在背包裡':'　'}</small></button></div>`; }).join('')}</div>`; },
});
