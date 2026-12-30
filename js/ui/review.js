"use strict";
/* 還開著 STILL OPEN — 審題與題目細節
   題庫裡每一題的題目、選項、正解與解說，攤開來給審題的人看。內容直接從題庫讀，不另外抄一份，所以一定跟遊戲裡的一樣。
   可以標「有疑問」、寫意見，再一次複製出來；意見只存在這台瀏覽器裡，不會改到題目。 */
const REVIEW_KEY='stillopen.review';
/** 不屬於哪一題的感想，寫在這裡 */
const PLAY_ASK=[
  ['fun','好不好玩','哪一段最想再玩一次？哪一段在等？'],
  ['mix','配藥跟回答問題的比例','配藥太多還是太少？哪一種工作不想再看到？'],
  ['hard','難度','忙不過來的是幾點？哪一種題目太簡單？'],
  ['world','外面的世界','戰線、傳聞、站外的決定，哪一件你記得？哪一件看不出影響？'],
  ['text','文字','哪一句看不懂、太長、或不像人會講的話？'],
  ['ui','畫面與操作','哪個按鈕找不到？手機上哪裡不好按？'],
  ['bug','怪怪的地方','發生什麼事？附上畫面上方的種子（例如 R96T3X-1），就能重跑同一班。'],
  ['more','想加的東西','想看到什麼處方、事件、地點、工作？'],
];
const REVIEW=(()=>{
  const opts=L=>L.map(o=>({v:o.v, t:o.t, fb:o.fb})), pts=L=>L.map(p=>({v:p.ok?'good':'bad', t:p.t}));
  const steps=L=>L.map(s=>({h:s.q, ans:opts(s.opts)}));
  const who=pid=>{ const p=patById[pid]; return p?`${p.nm}　${p.age} 歲 ${p.sex}　${p.wt} kg　${p.dx}${p.allergy?`　過敏：${p.allergy}`:''}${p.hx.length?`　長期用藥：${p.hx.join('、')}`:''}`:''; };
  const raw=k=>RAW_JOBS.filter(j=>j.kind===k), worldQ=k=>WORLD_Q.filter(j=>j.kind===k);
  const rx=r=>{ const d=drugById[r.d], j={...r,drug:d}, v=vialOf(j), s=!v&&d.f==='口服'&&d.pk?sigOf(j):null;
    return {id:`rx|${r.pid}|${r.d}|${r.dose}`, t:`${patById[r.pid].nm}　${drugShort(d)}　${r.dose}`, bad:!!r.flag,
      tag:r.flag?REASON_N[r.flag]:'可以配', q:[who(r.pid), `品項：${d.n}`, v?`取量：${v.need} ${v.unit}`:s?`顆數：${s.per} 顆 × ${s.perDay} 次 × ${s.stat?'單次':s.days+' 日'} ＝ ${s.total} 顆`:'', patById[r.pid].ask.length?`問了才知道：${patById[r.pid].ask.join('；')}`:''],
      note:[r.why, r.alt?`建議：${r.alt}`:'', r.fx?`配錯的後果：${r.fx}`:'']}; };
  const stockArt=d=>`<span style="--tint:${tintOf(d)};${pillVars(d)}">${pic(packOf(d))}${d.f==='口服'?pill(d):''}</span>`;
  const need=n=>`複選，要選到 ${n} 項對的、不能選到錯的`;
  return {
    rx: {n:'處方', L:()=>[...raw('rx'),...RX_CLEAN,...RX_FLAGGED,...RX_BAGS.flatMap(b=>b.items.map(it=>({...it,pid:b.pid}))),...PHASE_RX,...worldQ('rx')].map(rx)},
    con:{n:'跨職類諮詢', L:()=>[...raw('con'),...EXTRA_CONSULTS,...RUMOURS,...PHASE_CON,...worldQ('con')].map(j=>({t:j.q, tag:j.role, q:[`${j.who}（${j.role}）`, j.ctx], ans:opts(j.opts)}))},
    edu:{n:'用藥指導', L:()=>[...raw('edu'),...EXTRA_EDU,...PHASE_EDU,...worldQ('edu')].map(j=>({t:j.topic, q:[who(j.pid), j.ask, need(j.need)], ans:pts(j.pts)}))},
    wq: {n:'窗口一問', L:()=>Object.entries(WINDOW_Q).flatMap(([id,L])=>[].concat(L).map(w=>({t:w.q, tag:drugById[id]?drugShort(drugById[id]):'', q:[w.who||''], ans:opts(w.opts)})))},
    emt:{n:'EMT-2 現場', L:()=>[...raw('emt').map(j=>({t:j.title, q:[j.intro], steps:steps(j.steps)})), ...EMT_ASSIST.map(j=>({t:j.title, tag:j.who, q:[j.ask], ans:opts(j.opts)}))]},
    ass:{n:'支援作業', L:()=>[...ASSISTS,...EXTRA_ASSISTS,...PHASE_ASS,...worldQ('ass'),...EVENING_CARTS].map(j=>({t:j.title, tag:j.who, q:[j.ask, need(j.need)], ans:pts(j.pts)}))},
    lang:{n:'語言不通', L:()=>LANG_CASES.map(j=>({t:`${j.flagTxt}　${j.who}`, q:[j.intro, need(j.need)], ans:pts(j.pts), note:[j.coda]}))},
    crowd:{n:'現場秩序', L:()=>[...CROWD_CASES,...PHASE_CROWD,...worldQ('crowd')].map(j=>({t:j.title, tag:j.who, q:[j.intro, need(j.need)], ans:pts(j.pts), note:[j.coda]}))},
    cbr:{n:'化學災害', L:()=>[CBRNE,...CBRNE_MORE].map(c=>({t:c.title, q:[c.intro], steps:steps(c.steps)}))},
    night:{n:'接續的夜晚', L:()=>Object.values(NIGHT_CASES).flat().map(c=>({t:c.title, tag:c.t, ans:[['good',c.full||c.wake],['good',c.wake&&c.orders],['mid',c.full&&c.orders],['mid',c.helper],['bad',c.risky],['bad',c.none]]
      .filter(x=>x[1]).map(([v,t])=>({v, t:t.replace('@','值夜的幫手').replace('%','他')}))}))},
    sud:{n:'外面的突發事件', L:()=>WORLD_EVT.map(e=>({id:e.id, t:e.title, tag:e.from, q:[e.body], ans:opts(e.opts)}))},
    odd:{n:'非標準品項', L:()=>Object.entries(OFF_CASES).map(([id,c])=>({t:OFFLIST[id].n, tag:OFFLIST[id].src, q:[OFFLIST[id].tell, `${c.who}：「${c.q}」`, c.ctx], ans:opts(c.opts)}))},
    mix:{n:'臨場調製', L:()=>MIX_JOBS.map(m=>({t:m.title, tag:m.who, q:[m.ask, m.calc, `答案：${m.ans} ${m.unit}${m.lo===m.hi?'':`（${m.lo}～${m.hi} 都算對）`}。${m.how}`, need(m.need)], ans:pts(m.pts)}))},
    demo:{n:'用法示範', L:()=>DEMOS.map(d=>({t:d.n, tag:SCAV_FORMS.filter(x=>d.of.includes(x.k)).map(x=>x.n).join('、'), q:d.steps.map((x,i)=>`${i+1}. ${x}`), note:[d.why]}))},
    play:{n:'試玩回饋', L:()=>PLAY_ASK.map(([id,t,q])=>({id:'play|'+id, t, q:[q]}))},
    /* ---- 以下是藥品品項：東西本身長什麼樣子、怎麼包裝、放在哪一類 ---- */
    stock:{g:'drug', n:'本站清單', L:()=>DRUGS.map(d=>{ const used=[...raw('rx'),...RX_CLEAN,...RX_FLAGGED].filter(r=>r.d===d.id).length, v=VIAL[d.id];
      return {id:`stock|${d.id}`, t:d.n, tag:`${CATS[d.cat].n}・${d.f}`, art:stockArt(d), q:[`七日儲備：${d.q} ${d.u}`, `保存：${({rt:'室溫',cold:'冷藏 2–8℃',ctrl:'管制藥品櫃，上鎖'})[d.st]}`,
        d.pk?`包裝：${d.pk.type==='blister'?`排裝，${stripTxt(d.pk.per)}`:'罐裝'}`:v?'包裝：依針劑規格計算支數':'', `目前有 ${used} 張處方用到`], note:[d.note]}; })},
    chron:{g:'drug', n:'社區常見藥品', L:()=>SCAV_CHRONIC.flatMap(x=>x.mg.map(mg=>{ const id=chronicId(x,mg);
      return {id:`chron|${id}`, t:`${x.n} ${mg}`, tag:(x.otc?'成藥・':'')+x.use, art:oddArt(id), q:[`劑型：${x.f}`, `包裝：${chronicPack(x,mg)}`, '搜刮回來時：另外標示存放', x.like?`最容易併錯的品項：${drugById[x.like].n}`:'', OFF_CASES[id]?'有人會來要這一項，題目在「非標準品項」':'目前沒有對應的題目'], note:[x.why]}; }))},
    pens:{g:'drug', n:'筆針與針頭', L:()=>SCAV_PENS.map(x=>({id:`pens|${x.id}`, t:x.n, tag:x.use, art:oddArt(x.id),
      q:[`保存：${x.box?'室溫':'冷藏 2–8℃，一支只給一個人用'}`, '搜刮回來時：另外標示存放', x.like?`最容易併錯的品項：${drugById[x.like].n}`:'', OFF_CASES[x.id]?'有人會來要這一項，題目在「非標準品項」':'目前沒有對應的題目'], note:[x.why]}))},
    shelf:{g:'drug', n:'其他非標準品項', L:()=>Object.entries(OFFLIST).filter(([id])=>!SCAV_PENS.some(x=>x.id===id) && !SCAV_CHRONIC.some(x=>x.mg.some(m=>chronicId(x,m)===id))).map(([id,o])=>({id:`shelf|${id}`, t:o.n, tag:o.src, art:oddArt(id),
      q:[o.tell, `數量：${o.q} ${o.u}`, `開站時可能出現：${o.at.length?o.at.map(p=>PLACE[p].n).join('、'):'不會，要搜刮時另外存放才有'}`]}))},
    scav:{g:'drug', n:'搜刮箱的判斷', L:()=>[...SCAV_IN.map(x=>({t:x.name, tag:'併入庫存', q:[`包裝：每排 ${x.per.join(' 或 ')} ${x.unit||'錠'}`]})),
      ...SCAV_SEP.map(x=>({t:x.name, tag:'另外存放', bad:true, note:[x.why]})), ...SCAV_NO.map(x=>({t:x.name, tag:'不收', bad:true, q:[x.tell], note:[x.why]})),
      ...FOREIGN_TAGS.map(x=>({t:x.b, tag:'包裝辨識', note:[x.note]}))]},
  };
})();
/* 兩大類：題目與處方（考什麼、對不對）、藥品品項（東西本身的資料） */
const RV_GROUP={quiz:'題目處方維護', drug:'藥品品項維護'}, groupOf=k=>REVIEW[k].g||'quiz', catsOf=g=>Object.keys(REVIEW).filter(k=>groupOf(k)===g);
const reviewUI={cat:'rx', q:'', only:'all', at:null};
let reviewNotes=(()=>{ try { const x=JSON.parse(localStorage.getItem(REVIEW_KEY)||'{}'); return x&&typeof x==='object'?x:{}; } catch(e){ return {}; } })();
const plain=s=>String(s||'').replace(/<[^>]+>/g,'');
/** 這一類的每一題，補上代號（意見靠它找回同一題）。兩題同名時，後面的加上編號 */
function reviewItems(cat){
  const seen={};
  return REVIEW[cat].L().map(x=>{ const id=x.id||`${cat}|${plain(x.t).slice(0,60)}`, n=seen[id]=(seen[id]||0)+1;
    return {...x, id:n>1?`${id}|${n}`:id}; });
}
const reviewText=x=>plain([x.t,x.tag,...(x.q||[]),...(x.note||[]),...(x.ans||[]).flatMap(a=>[a.t,a.fb]),...(x.steps||[]).flatMap(s=>[s.h,...s.ans.map(a=>a.t)])].join(' ')).toLowerCase();
function reviewList(g=groupOf(reviewUI.cat)){
  const q=reviewUI.q.trim().toLowerCase();
  const cats=q?catsOf(g):g===groupOf(reviewUI.cat)?[reviewUI.cat]:catsOf(g);                  // 搜尋的時候，找這一大類的全部
  return cats.flatMap(reviewItems).filter(x=>(!q||reviewText(x).includes(q))
    && (reviewUI.only==='all' || (reviewUI.only==='noted' ? !!reviewNotes[x.id] : !!x.bad)));
}
const VMARK={good:['對','v0'],mid:['可以，但不完整','v1'],bad:['錯','v2']};
const ansHtml=L=>`<ul class="rvans">${L.map(a=>`<li><span class="verd ${VMARK[a.v][1]}">${VMARK[a.v][0]}</span><div><b>${a.t}</b>${a.fb?`<p>${a.fb}</p>`:''}</div></li>`).join('')}</ul>`;
function reviewCard(x){
  const n=reviewNotes[x.id];
  return `<h2>${x.t}</h2>
    ${x.tag?`<p class="rvtag ${x.bad?'bad':''}">${x.tag}</p>`:''}
    ${x.art?`<div class="rvart">${x.art}</div>`:''}
    ${(x.q||[]).filter(Boolean).map(p=>`<p>${p}</p>`).join('')}
    ${x.ans?ansHtml(x.ans):''}${(x.steps||[]).map(s=>`<h3>${s.h}</h3>${ansHtml(s.ans)}`).join('')}
    ${(x.note||[]).filter(Boolean).map(p=>`<div class="note">${p}</div>`).join('')}
    <div class="field"><label for="rvnote">你的意見（只存在這台瀏覽器，不會改到遊戲）</label>
      <textarea id="rvnote" placeholder="哪裡有疑問、建議怎麼改、依據是什麼">${esc(n||'')}</textarea></div>`;
}
function saveReviewNotes(){ try { localStorage.setItem(REVIEW_KEY,JSON.stringify(reviewNotes)); } catch(e){ /* 存不了：關掉頁面就沒了 */ } }
function reviewExport(){
  return Object.keys(REVIEW).flatMap(c=>reviewItems(c).filter(x=>reviewNotes[x.id]).map(x=>`【${REVIEW[c].n}】${plain(x.t)}\n意見：${reviewNotes[x.id]}\n代號：${x.id}`)).join('\n\n');
}
/** 存成檔案：檔名有時間，放進 GitHub 的「回饋」資料夾不會互相蓋掉 */
const REVIEW_UP='https://github.com/alex4605/TWFirstAidStationPh/upload/main/'+encodeURI('回饋/審題');
function reviewFile(now=new Date()){
  const t=reviewExport(); if (!t) return null;
  const p=n=>String(n).padStart(2,'0'), d=`${now.getFullYear()}${p(now.getMonth()+1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}`;
  return {name:`review-${d}.md`, text:`# 還開著 STILL OPEN 審題意見\n\n存檔時間：${d}　共 ${Object.keys(reviewNotes).length} 則\n\n${t}\n`};
}
/** 把存成檔案的意見讀回來。同一題兩邊寫得不一樣，就兩句都留著 */
function reviewImport(text){
  const known=new Set(Object.keys(REVIEW).flatMap(c=>reviewItems(c).map(x=>x.id))); let n=0, lost=0;
  for (const m of String(text).replace(/\r/g,'').matchAll(/^意見：([\s\S]*?)\n代號：(.+)$/gm)){
    const v=m[1].trim(), id=m[2].trim(); if (!v) continue; if (!known.has(id)){ lost++; continue; }
    const old=reviewNotes[id]; reviewNotes[id]=!old||old.includes(v)?old||v:v.includes(old)?v:`${old}\n${v}`; n++; }
  saveReviewNotes(); return {n, lost};
}
function openReview(back){
  openModal(`<div class="rvtop"><h1>審題與題目細節</h1>
      <p>這裡有全部的正解。還沒玩過的人，先去玩一場再回來看。</p>
      <div class="rvbar"><input type="text" id="rvq" placeholder="搜尋藥名、傷患、關鍵字" value="${esc(reviewUI.q)}" autocomplete="off">
        <span class="seg" id="rvonly" role="group" aria-label="篩選">${[['all','全部'],['bad','有問題的'],['noted','我寫過意見的']].map(([k,n])=>`<button data-only="${k}">${n}</button>`).join('')}</span></div>
      <div class="rvgrps" id="rvgrps" role="group" aria-label="大類"></div>
      <div class="rvcats" id="rvcats"></div></div>
    <div class="rvmain"><div id="rvlist"></div><div id="rvbody" tabindex="-1"></div></div>
    <div class="btnrow"><button class="pbtn" id="rvback" data-esc>回上一頁</button><button class="gbtn" id="rvcopy">複製我的意見</button><button class="gbtn" id="rvsave">存成檔案</button><button class="gbtn" id="rvload">讀回檔案</button><input type="file" id="rvfile" accept=".md,.txt" hidden>
      <a class="rvup" href="${REVIEW_UP}" target="_blank" rel="noopener">上傳到 GitHub 的回饋資料夾</a></div>`,
  ()=>{
    let L=[];
    const body=()=>{ const x=L.find(i=>i.id===reviewUI.at);
      $('rvbody').innerHTML=x?reviewCard(x):'<p class="rvnone">從清單選一項。</p>'; $('rvbody').scrollTop=0;
      if (x) $('rvnote').oninput=e=>{ const v=e.target.value.trim(); if (v) reviewNotes[x.id]=v; else delete reviewNotes[x.id]; saveReviewNotes();
        const b=$('rvlist').querySelector('[aria-pressed="true"]'); if (b) b.classList.toggle('noted',!!v); }; };
    const list=()=>{ L=reviewList();
      if (!L.some(x=>x.id===reviewUI.at)) reviewUI.at=MOBILE()||!L.length?null:L[0].id;
      $('rvlist').innerHTML=L.map((x,i)=>`<button data-rv="${i}" class="${x.bad?'bad':''} ${reviewNotes[x.id]?'noted':''}" aria-pressed="${x.id===reviewUI.at}"><b>${x.t}</b>${x.tag?`<span>${x.tag}</span>`:''}</button>`).join('')
        ||`<p class="rvnone">${reviewUI.only==='noted'?'還沒有寫過意見。':'這一大類沒有符合的。'}</p>`;
      const g=groupOf(reviewUI.cat), hits=reviewUI.q.trim();
      $('rvgrps').innerHTML=Object.entries(RV_GROUP).map(([k,n])=>`<button data-grp2="${k}" aria-pressed="${k===g}">${n} <b>${hits?`找到 ${reviewList(k).length}`:catsOf(k).reduce((a,c)=>a+REVIEW[c].L().length,0)}</b></button>`).join('');
      $('rvcats').innerHTML=catsOf(g).map(k=>[k,REVIEW[k]]).map(([k,c])=>`<button data-cat="${k}" aria-pressed="${!reviewUI.q&&k===reviewUI.cat}">${c.n} <b>${c.L().length}</b></button>`).join('');
      $('rvonly').querySelectorAll('[data-only]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.only===reviewUI.only)));
      $('sheet').classList.toggle('reading',!!reviewUI.at); body(); };
    $('rvq').oninput=e=>{ reviewUI.q=e.target.value; reviewUI.at=null; list(); };
    $('rvonly').onclick=e=>{ const b=e.target.closest('[data-only]'); if (b){ reviewUI.only=b.dataset.only; list(); } };
    $('rvgrps').onclick=e=>{ const b=e.target.closest('[data-grp2]'); if (b){ reviewUI.cat=catsOf(b.dataset.grp2)[0]; reviewUI.at=null; list(); } };
    $('rvcats').onclick=e=>{ const b=e.target.closest('[data-cat]'); if (b){ reviewUI.cat=b.dataset.cat; reviewUI.q=$('rvq').value=''; reviewUI.at=null; list(); } };
    $('rvlist').onclick=e=>{ const b=e.target.closest('[data-rv]'); if (!b) return; reviewUI.at=L[+b.dataset.rv].id;
      $('rvlist').querySelectorAll('[data-rv]').forEach(x=>x.setAttribute('aria-pressed',String(x===b))); $('sheet').classList.add('reading'); body(); };
    $('rvback').onclick=()=>{ if (MOBILE() && reviewUI.at){ reviewUI.at=null; list(); } else back(); };      // 手機一次只看一邊：先回清單
    $('rvcopy').onclick=()=>{ const t=reviewExport(), b=$('rvcopy'), tell=m=>{ b.textContent=m; };
      if (!t) tell('還沒有意見可以複製'); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(()=>tell('已複製'),()=>tell('瀏覽器不讓網頁複製')); else tell('瀏覽器不讓網頁複製'); };
    $('rvsave').onclick=()=>{ const f=reviewFile(), b=$('rvsave'); if (!f){ b.textContent='還沒有意見'; return; }
      const a=document.createElement('a'), u=URL.createObjectURL(new Blob([f.text],{type:'text/markdown'})); a.href=u; a.download=f.name; a.click(); setTimeout(()=>URL.revokeObjectURL(u),4000); b.textContent='已存檔'; };
    $('rvload').onclick=()=>$('rvfile').click();
    $('rvfile').onchange=()=>{ const f=$('rvfile').files[0]; if (f) f.text().then(t=>{ const r=reviewImport(t); $('rvload').textContent=r.n?`讀回 ${r.n} 則${r.lost?`，${r.lost} 則找不到題目`:''}`:'檔案裡沒有意見'; list(); }); };
    list();
  },'review');
}
