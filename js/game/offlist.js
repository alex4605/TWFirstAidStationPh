"use strict";
/* 還開著 STILL OPEN — 非標準品項與臨場調製
   清單以外的東西放在 S.odd：開站就在的、搜刮來「另外標示存放」的、自己調出來的。它們不進庫存，也不會跟標準品項混在一起算。
   有東西在架上，就會有人來要；當初丟掉了，來的人就拿不到。調好的東西，過一陣子會有人來拿，寫錯、算錯在那時候才看得出來。
   全部用固定亂數，不動主亂數。 */
const oddOf = id => (S.odd||[]).find(x=>x.id===id);
function addOdd(id, q, src){
  id=ODD_WAS[id]||id; const o=OFFLIST[id]; if (!o || !(q>0)) return;
  const x=oddOf(id); if (x) x.q+=q; else (S.odd=S.odd||[]).push({id, n:o.n, q, u:o.u, src:src||o.src, tell:o.tell, t:S.t});
  dirty.stock=true;
}
/** 用掉幾個（'all' 整批）。用完就從架上拿掉 */
function useOdd(id, n){
  const x=oddOf(id); if (!x || !n) return;
  x.q = n==='all' ? 0 : Math.max(0,x.q-n);
  if (!x.q) S.odd=S.odd.filter(y=>y!==x);
  dirty.stock=true;
}
/** 這個東西過一陣子會有人來要。gone：當初沒有留下來 */
const queueOdd = (id, at, gone) => { if (!(S.oddSeen||[]).includes(id)) S.pending.push({at, odd:id, gone:!!gone}); };

/* ---------- 開站 ----------
   第一天照地點放三樣；之後每天早上多一樣，昨天剩下的還在。 */
const ODD_DAY=7;
function startOdd(){
  const fresh=DAY<=4 || !CARRY, pool=Object.keys(OFFLIST).filter(id=>OFFLIST[id].at.includes(me().place) && !oddOf(id) && !(S.oddSeen||[]).includes(id));
  const mix=DECK?dealKeyed(Object.keys(OFFLIST).filter(id=>OFFLIST[id].at.includes(me().place)),1e4,'odd',4).filter(id=>pool.includes(id)):keyedShuffle(pool,'odd'), show=fresh||DAY%2 ? mix.find(canShow) : null;      // 開站那天和單數天，保證有一樣要示範用法的
  const add=(show?[show,...mix.filter(id=>id!==show)]:mix).slice(0, !fresh?1:sinceOf().shift<0?1:placeOf().odd);
  add.forEach(id=>addOdd(id, OFFLIST[id].q));
  const old=keyedShuffle((S.odd||[]).filter(x=>x.old && OFF_CASES[x.id]),'oldask').slice(0,sinceOf().ask||1);      // 早就在架上的很多，一天只有一兩樣會有人來要
  (S.odd||[]).filter(x=>OFF_CASES[x.id] && (!x.old || old.includes(x))).forEach(x=>queueOdd(x.id, freeTime('odd'+x.id,35,600)));
  dealKeyed(MIX_JOBS, placeOf().mix, 'mix').forEach((m,i,L)=>JOBS.push({...m, kind:'mix', t:freeTime('mix'+m.id, 50+i*560/L.length, 50+(i+1)*560/L.length)}));
}
/** 搜刮箱裡的一項處理完了：留下來的以後派得上用場，丟掉的就沒有了 */
function oddFromScav(name, total, kept){
  const id=Object.keys(OFFLIST).find(k=>OFFLIST[k].scav===name); if (!id) return;
  const at=S.t+35+keyedRand('oddsc'+id)*70;
  // 一天只有幾個人會來要清單以外的東西；今天排滿了，留下來的就放在架上，過幾天才有人來要
  const today=S.jobs.filter(j=>j.kind==='odd').length+S.pending.filter(c=>c.odd).length;
  const max=S.duty==='half'?ODD_MINE:ODD_DAY;
  if (kept){ addOdd(id, total); if (today<max) queueOdd(id, at); }
  else if (OFF_CASES[id].use && today<max) queueOdd(id, at, true);
}

/** 舊存檔裡的品項改用現在的代號與寫法；已經在問的那一題也換成更正過的 */
function oddRenew(){
  const now=id=>ODD_WAS[id]||id;
  if (S.odd) S.odd=S.odd.reduce((L,x)=>{ const id=now(x.id), o=OFFLIST[id], had=L.find(y=>y.id===id);
    if (had) had.q+=x.q; else L.push(id===x.id||!o?x:{...x, id, n:o.n, tell:o.tell}); return L; }, []);
  if (S.oddSeen) S.oddSeen=[...new Set(S.oddSeen.map(now))];
  S.pending.forEach(c=>{ if (c.odd) c.odd=now(c.odd); });
  S.jobs.forEach(j=>{ if (j.kind==='odd' && ODD_WAS[j.id]){ j.id=now(j.id); const {q,ctx,opts}=OFF_CASES[j.id]||j; Object.assign(j,{q,ctx,opts}); } });
}

/* ---------- 有人來要 ---------- */
function spawnOdd(c){
  const id=c.odd, q=OFF_CASES[id]; if (!q || (S.oddSeen||[]).includes(id) || S.t>695) return;
  if (!oddOf(id) && !c.gone) return;
  (S.oddSeen=S.oddSeen||[]).push(id);
  if (!oddOf(id)){
    say(q.who, /^[^。？！]*[。？！]?/.exec(q.q)[0], 4600);
    log(`${q.who} 要的是 ${OFFLIST[id].n}。早上那箱裡有，你沒有留。只能請對方去等醫師。`,'l-warn'); return;
  }
  pushJob({kind:'odd', id, t:S.t, who:q.who, role:q.role, q:q.q, ctx:q.ctx, opts:q.opts, stat:q.stat});
}
/* ---------- 交出去之前貼用法標籤 ----------
   錠劑以外的東西長得很像：眼藥水和耳滴、藥膏和牙膏、栓劑和膠囊。貼哪一張，看架上那一瓶寫什麼。 */
const WAYS={eye:'點眼睛',ear:'滴耳朵',nose:'噴鼻子',lung:'吸進肺裡',skin:'擦在皮膚',patch:'貼在皮膚',rect:'塞肛門',vag:'放陰道',mouth:'用在嘴巴裡，不要吞',inj:'打針',oral:'用喝的',wound:'塞進傷口',water:'泡在水裡',tool:'拿來用的，不能吃',food:'當食物吃'};
const WAY_ART={carp:'inj',udrop:'eye',eyetube:'eye',nasal:'nose',patch:'patch',supp:'rect',enema:'rect',vtab:'vag',ring:'vag',syr:'inj',kit:'inj',amp:'inj',ampB:'inj',vial:'inj',pen:'inj',autoinj:'inj',mdi:'lung',dpi:'lung',disk:'lung',neb:'lung',tube:'skin',tub:'skin',tin:'skin',syrup:'oral',syrcup:'oral',syrW:'oral',jarS:'oral',strip:'eye',gauze:'wound',syrS:'oral',syrT:'oral',infus:'inj',sachet:'oral'};
const WAY_WORD=[[/器材|清潔用/,'tool'],[/食品）|奶粉|管灌/,'food'],[/止血紗布/,'wound'],[/飲水消毒/,'water'],[/耳(?!後)/,'ear'],[/鼻/,'nose'],[/(?<!雞)眼/,'eye'],[/漱口|口內|口腔|舌下|喉/,'mouth'],[/灌腸|直腸|肛門|栓劑/,'rect'],[/陰道/,'vag'],[/吸入|霧化/,'lung'],[/貼片|貼布/,'patch'],[/注射|長效針|預充/,'inj'],[/乳膏|軟膏|(?<!口服)凝膠|外用|藥膏|乳液|洗劑|酒精/,'skin'],[/口服|糖漿|懸液|喝/,'oral']];
const wayOf=x=>{ const w=WAY_WORD.find(([re])=>re.test(x.f)); return w?w[1]:WAY_ART[x.art]; };
const formOf=id=>SCAV_FORMS.find(x=>x.mg.some(m=>chronicId(x,m)===id));
const tagWay=j=>{ const x=j.status==='done'&&j.opts[j.picked].v==='good'&&OFF_CASES[j.id].use&&formOf(j.id); return x?wayOf(x):null; };
const tagOpts=(j,w)=>keyedShuffle([w,...keyedShuffle(Object.keys(WAYS).filter(k=>k!==w),'way'+j.id).slice(0,3)],'wayo'+j.id);
function tagHtml(j){
  const w=tagWay(j); if (!w) return '';
  return `<div class="note${j.tag?j.tag===w?' ok':' warn':''}"><b>${j.tag?`標籤：${WAYS[j.tag]}`:'交出去之前，貼一張用法標籤'}</b>
    ${j.tag ? `<br>${j.tag===w?'貼對了。拿到的人不用再猜。':`${j.who}看了一眼：「不是${WAYS[w]}嗎？」你把它撕掉重貼。`}`
      : `<div class="tagopts">${tagOpts(j,w).map(k=>`<button class="tagbtn" data-way="${k}">${WAYS[k]}</button>`).join('')}</div>`}</div>`;
}
function stickTag(j,k){
  const w=tagWay(j); if (!w||j.tag) return;
  j.tag=k; mark('P2', k===w, `${OFFLIST[j.id].n} 的用法標籤：${k===w?'貼對了':`貼成「${WAYS[k]}」，應該是「${WAYS[w]}」`}`);
  dirty.detail=true;
}
/* ---------- 教他怎麼用 ----------
   標籤貼好之後，自己要用的人會請你示範一次。照順序按四個步驟；按錯了對方會照著做錯，你就要重講那一步。 */
const demoFor=id=>{ const x=OFF_CASES[id]&&OFF_CASES[id].use&&OFF_CASES[id].role!=='護理師'&&formOf(id); return x?DEMOS.find(d=>d.of.includes(x.k)):null; };
const canShow=id=>!!demoFor(id);
const demoOf=j=>tagWay(j)&&j.tag ? demoFor(j.id) : null;
function demoHtml(j){
  const d=demoOf(j); if (!d) return '';
  const s=j.show||{at:0,miss:0}, end=s.at>=d.steps.length;
  if (end) return `<div class="note ${s.miss?'warn':'ok'}"><b>${d.n}：${d.now?'做完了':'示範完了'}${s.miss?`，中間講錯 ${s.miss} 次`:d.now?'，每一步都講對':'，他自己做了一遍，都對'}</b><ol class="demodone">${d.steps.map(x=>`<li>${x}</li>`).join('')}</ol>${d.why}</div>`;
  return `<div class="note"><b>「${d.now?'我來做，你一步一步講！':'可以做一次給我看嗎？'}」</b><br>${d.n}：照順序按，第 ${s.at+1} 步是哪一個？
    <div class="demo">${keyedShuffle(d.steps.map((x,i)=>i),'demo'+j.id).map(i=>`<button class="gbtn" data-step="${i}" ${i<s.at?'disabled':''}>${i<s.at?`<b>${i+1}</b>`:''}${d.steps[i]}</button>`).join('')}</div>
    ${s.bad!=null?`<span class="demobad">等一下，還沒到「${d.steps[s.bad]}」。</span>`:''}</div>`;
}
function showStep(j,i){
  const d=demoOf(j), s=j.show=j.show||{at:0,miss:0}; if (!d||s.at>=d.steps.length||i<s.at) return;
  if (i===s.at){ s.at++; s.bad=null; } else { s.miss++; s.bad=i; }
  if (s.at===d.steps.length) mark('P7', !s.miss, `示範${d.n}：${s.miss?`順序講錯 ${s.miss} 次`:'順序都對'}`);
  dirty.detail=true;
}
function renderOdd(j){
  const o=OFFLIST[j.id];
  renderChoiceJob(j, {
    title:`非標準品項 #${num(j)}`,
    sub:`${j.who}（${j.role}）· ${clock(j.issued)}${j.status==='done'?'　·　已處理':'　·　在領藥窗口等你'}`, paper:'清單以外',
    rows:`<div class="prow"><span>${j.who}</span><b class="big" style="font-size:13.5px;line-height:1.5">「${j.q}」</b></div>
      <div class="prow"><span>架上的東西</span><b><span class="oddart">${oddArt(j.id)}</span>${o.n}<br><small style="font-weight:400;color:var(--ink-dim)">${o.src}。${o.tell}。</small></b></div>
      <div class="prow"><span>你手上的資訊</span><b style="color:var(--ink-dim)">${j.ctx}</b></div>`,
    doneLabel:'你的處理', foot:`處理需要 ${askMins(j)} 分鐘。${skillNote(j)}這一項不在儲備清單上，能不能用要你來判斷。`, submit:answerOdd, tail:tagHtml(j)+demoHtml(j)});
  $('detail').querySelectorAll('[data-way]').forEach(b=>b.onclick=()=>stickTag(j,b.dataset.way));
  $('detail').querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>showStep(j,+b.dataset.step));
}
function answerOdd(j, i){
  const o=j.opts[i], c=OFF_CASES[j.id], n=OFFLIST[j.id].n;
  startWork(`處理非標準品項：${n}`, askMins(j), ()=>{
    j.status='done'; j.doneAt=S.t; j.picked=i;
    if (o.v==='good') useOdd(j.id, c.use);
    mark(c.k, o.v==='good', `非標準品項 ${n}：${o.v==='good'?'判斷正確':o.v==='mid'?'處理不完整':'判斷錯誤'}`);
    log(`${n}：${o.v==='good'?'處理好了。':o.v==='mid'?'方向對，但不完整。':'這樣處理是錯的。'}`, o.v==='good'?'l-ok':o.v==='mid'?'l-warn':'l-bad');
    dirty.q=dirty.detail=true;
  }, j);
}

/* ---------- 臨場調製 ----------
   先算一個數字，再勾要做的事。調的時候不告訴你對不對；拿去用的人會發現。 */
const mixNum = j => /^\d+(\.\d+)?$/.test(String(j.num||'').trim()) ? +j.num : null;
const mixRight = j => { const n=mixNum(j); return n!=null && n>=j.lo && n<=j.hi && (!j.bags||bagsRight(j)) && (!j.line||suspRight(j)) && (!j.roll||dripRight(j)) && !airLeft(j); };
/** 數字算對了，可是滾輪沒有調到那個速度 */
const dripOff = j => { const n=mixNum(j); return !!j.roll && n>=j.lo && n<=j.hi && !dripRight(j); };
/** 刻度拉對了，可是裡面有氣泡，藥其實少了 */
const airOff = j => { const n=mixNum(j); return airLeft(j) && n>=j.lo && n<=j.hi; };
const mixReady = j => mixNum(j)!=null && (j.tool!=='mortar'||(j.grind||0)>=100) && (j.tool!=='scale'||!scaleTodo(j)) && (!j.line||suspReady(j)) && (!j.roll||dripReady(j)) && j.picked.length>=j.need;
/** 還差哪一步 */
const mixTodo = j => j.tool==='scale'&&scaleTodo(j) ? scaleTodo(j) : j.line&&!suspReady(j) ? '藥水還沒泡好' : mixNum(j)==null ? j.unit==='mL'?'還沒量':j.tool?'還沒放藥':'還沒填數量' : j.tool==='mortar'&&(j.grind||0)<100 ? '還有顆粒，再磨一下' : j.roll&&!dripReady(j) ? '滴速還沒調' : '';
const mixShort = j => !!j.drug && drugById[j.drug].have<j.dn;
function renderMix(j){
  const done=j.status==='done';
  let h=`<div class="pane"><h2>${j.title}</h2><div class="sub">臨場調製　·　${j.who} 請託　·　${clock(j.issued)}</div>
    <div class="paper" data-t="調製"><div class="prow"><span>情境</span><b style="color:var(--ink-dim);font-weight:400">${j.ask}</b></div></div>`;
  if (done){
    const good=j.pts.filter((p,i)=>p.ok&&j.picked.includes(i)).length, miss=j.pts.filter((p,i)=>p.ok&&!j.picked.includes(i));
    h+=`<div class="note ${mixRight(j)?'ok':''}" style="${mixRight(j)?'':'border-left-color:var(--bad)'}"><b>${j.bags?`${mixRight(j)?'分對了':'分錯了'}：你放的是 ${bagsText(j.bags,j.fill)}${mixRight(j)?'':`；應該是 ${bagsText(j.bags)}`}`:`${mixRight(j)?'算對了':j.line&&!suspRight(j)?`水加${j.bot.w>j.line?'太多，藥太淡':'太少，藥太濃'}了`:dripOff(j)?'算對了，滴速沒調準':airOff(j)?'刻度對，裡面有氣泡':j.tool==='scale'&&tareOff(j)?'忘了歸零':j.tool==='scale'?'重量不對':'算錯了'}：你${j.unit==='mL'?'量了':j.tool==='mortar'?'磨了':j.tool==='scale'?'裝了':'填'} ${mixNum(j)} ${j.unit}${mixRight(j)?'':j.line&&mixNum(j)===j.ans?'，量是對的，但瓶子裡的濃度不對':dripOff(j)?`，可是滾輪那邊每分鐘大約滴 ${dripRate(j)} 滴`:airOff(j)?'，可是氣泡占掉一些，藥其實不到這個量':j.tool==='scale'&&tareOff(j)?`。螢幕上的數字把空盒也算進去了，應該是 ${j.ans} ${j.unit}`:`，應該是 ${j.ans} ${j.unit}`}`}</b><br>${j.how}</div>
      <div class="note ${passed(j)?'ok':'warn'}">該做的 <b>${good}</b>　不該做的 <b>${j.score[1]}</b><br>${j.picked.map(i=>`${j.pts[i].ok?'✓':'✗'} ${j.pts[i].t}`).join('<br>')}</div>
      ${miss.length?`<div class="note">你沒有做：<br>${miss.map(p=>'・'+p.t).join('<br>')}</div>`:''}</div>`;
    put('detail',h); return;
  }
  const pour=j.unit==='mL', hand=pour||!!j.tool;           // 液體用量具量，磨粉用研缽，餐包一格一格放；其他才用填的
  if (j.line) h+=`<div class="field mixnum"><label>先把這一瓶泡好：水位最後要停在線上。</label></div>${suspHtml(j)}`;
  h+=hand ? `<div class="field mixnum"><label>${j.calc}</label></div>${pour?gaugeHtml(j):j.tool==='mortar'?mortarHtml(j):j.tool==='scale'?scaleHtml(j):bagsHtml(j)}`
    : `<div class="field mixnum"><label for="mix-n">${j.calc}</label><span><input type="text" inputmode="decimal" autocomplete="off" id="mix-n" value="${esc(j.num||'')}" placeholder="算好再填"> ${j.unit}</span></div>`;
  if (j.roll) h+=`<div class="field mixnum"><label>再把滾輪調到你算出來的滴速。</label></div>${dripHtml(j)}`;
  h+=`<div class="note">再選出你要做的事（至少 ${j.need} 項）。<b>選到不該做的會扣分。</b></div>
    <div class="acts">${j.pts.map((p,i)=>`<label class="chk ${j.picked.includes(i)?'on':''}"><input type="checkbox" data-ck="${i}" ${j.picked.includes(i)?'checked':''}><span>${p.t}</span></label>`).join('')}</div>
    <div class="btnrow cntfoot stick"><button class="pbtn" data-cmd="mixgo" ${mixReady(j)&&!mixShort(j)?'':'disabled'}>開始調製（${T.mix} 分鐘）</button>
      <span class="ckn">${mixShort(j)?`${drugShort(drugById[j.drug])} 不夠，調不出來`:mixTodo(j)||ckCount(j)}</span>${mixShort(j)?'<button class="gbtn" data-cmd="mixno">告訴對方沒辦法調</button>':''}</div></div>`;
  if (put('detail',h)){
    const D=$('detail'), go=D.querySelector('[data-cmd="mixgo"]'), no=D.querySelector('[data-cmd="mixno"]'), n=$('mix-n');
    const ready=()=>{ go.disabled=!(mixReady(j)&&!mixShort(j)); };      // 打字、拉空針的時候不重畫，不然會中斷
    const moved=()=>{ ready(); D.querySelector('.cntfoot .ckn').innerHTML=mixTodo(j)||ckCount(j); };
    if (j.line) bindSusp(j); if (j.roll) bindDrip(j, moved);
    if (pour) bindGauge(j, moved); else if (j.tool==='mortar') bindMortar(j, moved); else if (j.tool==='scale') bindScale(j); else if (j.tool==='bags') bindBags(j);
    else n.oninput=()=>{ j.num=n.value; moved(); };
    if (n) n.onchange=()=>{ dirty.detail=true; };
    go.onclick=()=>{ if (mixReady(j)&&!mixShort(j)) answerMix(j); };
    if (no) no.onclick=()=>{ j.status='gone'; j.doneAt=S.t; j.gone=`材料不夠，沒有調成。${j.who} 去想別的辦法了。`; mark('P4',true,`${j.title}：材料不足，如實告知`,1); log(`${j.title}：材料不夠，如實告訴 ${j.who}。`,'l-warn'); dirty.q=dirty.detail=true; };
  }
}
function answerMix(j){
  startWork(j.title, T.mix, ()=>{
    j.status='done'; j.doneAt=S.t;
    j.score=[j.picked.filter(i=>j.pts[i].ok).length, j.picked.filter(i=>!j.pts[i].ok).length];
    if (j.drug){ const d=drugById[j.drug]; d.have=Math.max(0,d.have-j.dn); d.book=Math.max(0,d.book-j.dn); }
    const ok=mixRight(j) && passed(j);
    mark('P12', ok, `臨場調製「${j.title}」：${ok?'濃度與標示正確':!mixRight(j)?'算錯了':'步驟不完整或有誤'}`);
    if (j.ctrl){ S.ctrlLedger.push({t:clock(S.t),d:drugById[j.drug].n,p:'稀釋備用',dual:passed(j)}); mark('P3', passed(j), `稀釋 ${drugShort(drugById[j.drug])}${passed(j)?'已登記並雙人核對':'的登記或核對不完整'}`); }
    if (ok) S.mixGood=(S.mixGood||0)+1;
    (S.odd=S.odd||[]).push({id:'mix'+j.n, n:j.out.n, q:j.out.q, u:j.out.u, src:'你剛剛調的', tell:j.out.tell, t:S.t});
    S.pending.push({at:S.t+8+keyedRand('mixp'+j.id)*14, mixed:j});
    log(`${j.out.n} 調好了，放在非標準品項那一格。`); dirty.q=dirty.detail=dirty.stock=true;
  }, j);
}
/** 有人來拿調好的東西 */
function pickMixed(j){
  S.odd=(S.odd||[]).filter(x=>x.id!=='mix'+j.n); dirty.stock=true;
  if (dripOff(j)){ say(j.who,'我站在旁邊數了一分鐘，滴的速度跟袋子上寫的不一樣。我重新調過了。',5200); log(`※ ${j.out.n} 標示正確，但滴速沒有調準：應該每分鐘 ${j.ans} 滴。`,'l-bad'); return; }
  if (airOff(j)){ say(j.who,'針筒裡還有氣泡，實際的量不夠。我敲掉重抽了一次。',5200); log(`※ ${j.out.n} 的針筒裡有氣泡，藥量不足，重抽。`,'l-bad'); return; }
  if (j.tool==='scale'&&tareOff(j)){ say(j.who,'我拿去再秤了一次，少了差不多一個空盒的重量。是不是忘了歸零？',5200); log(`※ ${j.out.n} 沒有歸零，把空盒的重量也算進去了，重新裝。`,'l-bad'); return; }
  if (!mixRight(j)){ say(j.who,`藥師，我照你寫的再算了一次，濃度不對。這一份我不敢用。`,5200); log(`※ ${j.out.n} 濃度不對，整份作廢。${j.how}`,'l-bad'); return; }
  if (!passed(j)){ say(j.who,'數字是對的，可是有些地方沒處理好。這一份要重來。',5200); log(`${j.out.n} 濃度正確，但標示或做法有問題，沒有人敢用，作廢。`,'l-warn'); return; }
  say(j.who,pick2(['標示很清楚，我直接拿走了。謝謝。','濃度、時間都有寫，好。我拿走了。','這瓶我放在推車最上面，大家都看得到字。'],j),4200); log(`${j.who} 拿走了 ${j.out.n}。`,'l-ok');
}

/* ---------- 藥品架上的那一格 ---------- */
/** 架上清單以外的東西一多（後期進站），就排到最上面、先收起來 */
const oddMany=()=>(S.odd||[]).length>8, oddOpen=()=>shelfUI.open.odd==null ? !oddMany() : shelfUI.open.odd;
function oddShelf(q){
  const L=(S.odd||[]).filter(x=>!q || (x.n+' '+x.src+' 非標準品項').toLowerCase().includes(q)); if (!L.length) return '';
  return `<button class="dgrp" data-grp="odd" aria-expanded="${q?true:oddOpen()}"><i style="background:var(--k-odd)"></i><span class="gn">${oddMany()?'清單以外（多半是搜刮來的）':'非標準品項'}</span><span class="gc">${L.length}</span><span class="gx">${q||oddOpen()?'▾':'▸'}</span></button>`
    + (q||oddOpen() ? L.map(x=>`<div class="drow oddrow" title="${x.n}｜${x.src}｜${x.tell}"><i style="background:var(--k-odd)"></i><span class="dp">${oddIcon(x.id)}</span><span class="dn">${x.n}<small>${x.src}・${x.tell}</small></span><span class="dq"><b>${x.q}</b> ${x.u}</span></div>`).join('') : '');
}
