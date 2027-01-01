"use strict";
/* 還開著 STILL OPEN — 右欄的工作面板：諮詢、求援、衛教、支援、語言、物資調撥、幫手報到、重大現場 */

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
    `<button class="opt" data-choice="${i}" ${i===j.out?'disabled':''}><b>${o.t}</b>${i===j.out?'<span>查過手冊，這個先排除。</span>':''}</button>`).join('')}</div>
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
      ?'你今天已完成盤點，可以給出清單。':'你今天還沒盤點，沒有盤點的人只能給印象，不能給清單。'}</div>`:'',
    doneLabel:'你的回覆', foot:`回覆需要 ${askMins(j)} 分鐘。${skillNote(j)}${fresh('con')?'這段時間佇列不會停。':''}`,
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

/** 站外的事：沒有對錯，選了就寫出當下發生什麼 */
function renderWld(j){
  const o=j.status==='done'&&j.opts[j.picked];
  let h=`<div class="pane"><h2>${j.title}</h2><div class="sub">${j.who}　·　${clock(j.issued)}　·　${o?'已經決定':'等你一句話'}</div>
    <div class="paper" data-t="站外"><div class="prow"><span>${j.who}</span><b class="big" style="font-size:13.5px;line-height:1.6">${j.q}</b></div>
      <div class="prow"><span>你知道的</span><b style="color:var(--ink-dim)">${j.ctx}</b></div></div>`;
  h+= o ? `<div class="note"><b>${o.t}</b><br><br>${o.fb}</div>${fxHtml(o.now)}</div>`
    : `<div class="acts">${j.opts.map((x,i)=>`<button class="opt" data-choice="${i}"><b>${x.t}</b></button>`).join('')}</div>
      <div class="note">談這件事要 ${T.wld} 分鐘。沒有標準答案，不計分。</div></div>`;
  if (put('detail',h) && !o) $('detail').querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>answerWld(j,+b.dataset.choice));
}

/** 複選題可不可以送出：選夠了，而且（用藥指導）人在病人旁邊 */
const ckReady=j=>j.picked.length>=j.need && (j.kind!=='edu' || !eduPlace(j) || atPlace(eduPlace(j)));
const ckCount=j=>`已選 <b>${j.picked.length}</b> 項${j.picked.length<j.need?`，還差 ${j.need-j.picked.length} 項`:''}`;
const short=j=>`至少 ${j.need} 項，選錯會扣分。`;      // 做過兩張之後，說明只剩這一句
/** 一句一句決定：像在跟人講話，一次只看一句。全部看過以後才是一覽，還可以改 */
const onCard=(j,cfg)=>!!cfg.say && (j.at||0)<j.pts.length;
function sayCard(j, cfg){
  const at=j.at||0, said=j.picked.filter(i=>i<at);
  return `${said.length?`<div class="said">${said.map(i=>`<p>${j.pts[i].t}</p>`).join('')}</div>`:''}
    <div class="saycard"><small>${at+1}／${j.pts.length}</small><b>${j.pts[at].t}</b></div>
    <div class="acts say2"><button class="opt" data-say="1">${cfg.say[0]}</button><button class="opt" data-say="0">${cfg.say[1]}</button></div>
    <div class="btnrow">${at?'<button class="sbtn" data-say="back">回上一句</button>':''}<button class="sbtn" data-say="all">全部一起看</button><span class="ckn">${ckCount(j)}</span></div>`;
}
function tapSay(j,v){
  const at=j.at||0;
  if (v==='all') j.at=j.pts.length;
  else if (v==='back'){ j.at=Math.max(0,at-1); j.picked=j.picked.filter(i=>i!==j.at); }
  else { j.picked=j.picked.filter(i=>i!==at); if (v==='1') j.picked.push(at); j.at=at+1; }
  sfx('pill'); dirty.detail=true; uiClock=-1e9; flushUI();
}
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
  if (onCard(j,cfg)){
    h+=(j.at?'':`<div class="note">${cfg.hint}</div>`)+sayCard(j,cfg)+'</div>';
    if (put('detail',h)) $('detail').querySelectorAll('[data-say]').forEach(b=>b.onclick=()=>{ if (S.sel===j.n) tapSay(j,b.dataset.say); });
    return;
  }
  h+=`<div class="note">${cfg.say?`${j.picked.length<j.need?`還差 ${j.need-j.picked.length} 項，再看一次。`:'看過一遍了。'}要改就點，沒問題就送出。`:cfg.hint}</div>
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
    hint:fresh('edu')?`一次一句，你決定要不要跟他說。至少要說 ${j.need} 句。<b>說錯比沒說更糟。</b>`:short(j), say:['跟他說','這句不說'],
    gate: eduPlace(j),
    doneLabel:'正確重點', badLabel:'錯誤內容', go:'完成用藥指導', submit:answerEdu});
}
function renderAss(j){
  const helper=activeWith('draw')||activeWith('pack');
  renderChecklistJob(j, {
    title:j.title, sub:`支援性作業　·　${j.who} 請託　·　${clock(j.issued)}`, paper:'支援',
    rows:`<div class="prow"><span>情境</span><b style="color:var(--ink-dim);font-weight:400">${j.ask}</b></div>`,
    pre: helper?`<div class="note ok">${helper.h.name} 來幫忙，會快一點。</div>`:'',
    hint:fresh('ass')?`一次一項，你決定做不做。至少要做 ${j.need} 項。<b>幫錯比不幫更麻煩。</b>`:short(j), say:['做','不做'],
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
  const at=j.at||0;       // 看過幾句了，就接在下一句
  j.pts = [...j.pts.slice(0,at), {t:`請站內的 ${tr.h.name}（會講${tr.h.lang}）協助通譯，並請通譯者與病人各複誦一次`,ok:true}, ...j.pts.slice(at)];
  log(`${tr.h.name} 會講${tr.h.lang}，${tr.h.ta}可以幫這一位。`,'l-key');
  dirty.detail=true;
}
function renderLang(j){
  if (j.status==='pending') tryTranslator(j);
  renderChecklistJob(j, {
    title:`${j.nm}　<span style="font-size:12px;color:var(--ink-faint)">${j.flagTxt}</span>`,
    sub:`${j.who}　·　${j.age}歲${j.sex}　${j.wt} kg　·　領藥窗口　·　${clock(j.issued)}`, paper:'領藥窗口',
    rows:`<div class="prow"><span>情況</span><b style="color:var(--ink-dim);font-weight:400">${j.intro}</b></div>
      <div class="prow"><span>診斷</span><b>${j.dx}</b></div>`,
    pre: (speaks(j)?`<div class="note ok"><b>你會講${speaks(j).n}。</b>話講得通，這一題的時間減半。吃過什麼、對什麼過敏，還是要一項一項問清楚。</div>`:'')
      + (j.helperTr?`<div class="note ok"><b>${j.helperTr}</b> 會講${j.trLang}。
      人就在站內，這一題你不必自己猜。</div>`:'')
      + (j.intro2?`<div class="note warn">有人在問他是哪邊的人。<b>依醫療需求施救、不因身分區別，是不可協商的原則。</b>
      你的紀錄會被看見，也會被引用。</div>`:''),
    hint:`這一題從頭到尾都在你的桌子上。語言不通不會改變你要回答的三個問題：
      <b>對方吃過什麼、對什麼過敏、你能不能安全地給出下一劑。</b><br>
      一次一個做法，你決定做不做（至少 ${j.need} 項）。`, say:['這樣做','先不要'],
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
    ? '你今天盤點過，說得出每一項的實際數量，這是你在這張桌子上唯一的籌碼。'
    : '<b>你今天還沒盤點。</b>說不出缺多少，對方就只能照標準包給。被徵調的時候，也不知道讓出去的是不是最後一批。'}</div>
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
             <span style="color:var(--ink-faint)">有清單，才知道他們真的要什麼，也才說得出為什麼要留一些。</span>`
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
        mark('P14', true, `${j.c.f} 徵調：先請對方寫下要什麼、要多少，再調撥`);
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
      ${h.lang?`<div class="prow"><span>順帶一提</span><b style="color:var(--cold);font-weight:400">${h.ta}會講${h.lang}，今天可能用得上。</b></div>`:''}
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
      <div class="note">勾選你要授權的項目。<b>給了他做不來、或沒有資格做的事，會記在檢討裡</b>，而且${h.ta}真的會去做。</div>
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

/** 這一種工作還不熟（這一班做完不到兩件）：固定不變的說明只在這時候出現，之後每張都一樣的字就不再重複 */
const fresh = kind => S.jobs.filter(x=>x.kind===kind && x.status==='done').length<2;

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
