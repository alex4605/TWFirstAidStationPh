"use strict";
/* 還開著 STILL OPEN — 完成支援、CBRNE、語言、領藥窗口現場與求援 */
function answerAssist(j){
  const good=j.picked.filter(i=>j.pts[i].ok).length, bad=j.picked.filter(i=>!j.pts[i].ok).length;
  const helper = activeWith('draw') || activeWith('pack');
  const mins = (j.id==='a3'?T.assLong:T.ass) * (helper?0.65:1);
  startWork(`${j.title}${helper?`（${helper.h.name}協助）`:''}`, mins, ()=>{
    j.status='done'; j.doneAt=S.t; j.score=[good,bad];
    if (passed(j)){ S.assGood++;
      mark('P12',true,`${j.title}：${good} 項做法皆正確`);
      if (j.id==='a3'){ S.drawnReady=true; log('急救注射藥已預先抽妥並完成標示。','l-ok'); }
      log(`完成支援作業：${j.title}`,'l-ok');
    } else { S.assBad++;
      mark('P12',false,`${j.title}：正確 ${good}／錯誤 ${bad}`);
      log(`${j.title} 完成，但做法有誤或不完整。`,'l-warn'); }
    if (helper) mark('P10',true,`授權 ${helper.h.name} 協助 ${j.title}`);
    dirty.q=dirty.detail=true;
  });
}
/* 大量傷患開始後，護理師來拿急救注射藥。站長先前請你備的那一盤，現在見真章：
   備好了，人家拿了就走；沒備或備錯，就得在最忙的時候放下手邊的事現場抽。站長沒開口的那一場，沒有這件事。 */
function fetchDrawn(){
  const a=S.jobs.find(j=>j.kind==='ass' && j.id==='a3'); if (!a) return;
  if (S.drawnReady){
    say('李護理師', '預抽的那一盤我拿走了。標示都在，不用再問你。', 4600);
    log('護理師把預抽好的急救注射藥拿走，你不用放下手邊的處方。','l-ok'); return;
  }
  const why = a.status==='done' ? '先前備的那一盤不能用' : '先前沒有備好';
  say('李護理師', '藥師，急救注射藥呢？外面在等。', 4600);
  mark('P12', false, `大量傷患時才現場抽急救注射藥（${why}）`);
  log(`急救注射藥${why}，只能放下手邊的事現場抽。`,'l-warn');
  startWork('現場抽急救注射藥', T.ass, ()=>log('急救注射藥抽好、標示完，護理師拿走了。','l-ok'));
}
/* CBRNE */
function answerCbrne(j,i){
  const st=j.steps[j.step], o=st.opts[i];
  j.res.push({q:st.q,t:o.t,v:o.v,fb:o.fb});
  if (o.v==='good'){ S.cbrGood++; mark('P11',true,`${j.title}／${st.q}：正確`); }
  else if (o.v==='mid'){ mark('P11',false,`${j.title}／${st.q}：不完整`); }
  else { mark('P11',false,`${j.title}／${st.q}：錯誤`);
    if (j.step===0){ S.contaminated=true;
      log('※ 未除污即進站。急救站已遭污染，所有接觸者需除污。','l-bad'); } }
  j.step++;
  if (j.step>=j.steps.length){
    j.status='done'; j.doneAt=S.t;
    const g=j.res.filter(r=>r.v==='good').length;
    log(`${j.title} 處置結束（${g}／${j.steps.length} 步驟正確）。`, g===j.steps.length?'l-ok':'l-warn');
    S.fatigue=Math.min(100,S.fatigue+18);
    if (!S.contaminated && j.atr!==0) takeStock(drugById.atr, ATR_USE);        // 解毒劑只有神經性毒劑那一題會用到
    dirty.stock=true;
    startWork(S.contaminated?'脫除防護裝備，刷洗被污染的走道':'脫除防護裝備與清潔消毒', T.doff+(S.contaminated?T.clean:0), ()=>{
      toBench(); if (S.contaminated) sealOff(); log('已完成脫除與清潔消毒，回到藥局。','l-ok'); });
  }
  dirty.q=dirty.detail=true;
  reveal('.step');
}
/* 語言不通的傷患：把用藥安全做完，並保持身分中立 */
function answerLang(j){
  const good=j.picked.filter(i=>j.pts[i].ok).length;
  const bad =j.picked.filter(i=>!j.pts[i].ok).length;
  const bias=j.picked.filter(i=>!j.pts[i].ok && /身分|敵方|用詞不一樣|底細|哪裡生活/.test(j.pts[i].t)).length;
  startWork(`用藥史確認與給藥指導（${j.flagTxt}）`, langMins(j)*shareOf('translate'), ()=>{
    j.status='done'; j.doneAt=S.t; j.score=[good,bad,bias];
    if (passed(j)){
      mark('P13', true, `${j.nm}：於語言障礙（${j.flagTxt}）下完成過敏史確認與書面指示`);
      mark('P6', true, `${j.nm}：完成給藥指導`);
      log(`完成 ${j.nm} 的用藥史確認與給藥指導。`,'l-ok');
    } else {
      mark('P13', false, `${j.nm}：正確做法 ${good} 項／不當做法 ${bad} 項`);
      log(`${j.nm} 的用藥史確認未完成或做法有誤。`,'l-warn');
    }
    if (bias){
      mark('P13', false, `${j.nm}：以身分推測影響了臨床處置或紀錄`);
      log('※ 依醫療需求施救、不因身分區別，是不可協商的原則。','l-bad');
    }
    dirty.q=dirty.detail=true;
  }, j);
}

/* 窗口前的人。這一題不評價他的情緒，評價你在情緒裡有沒有把該做的事做完。 */
function answerCrowd(j){
  const good=j.picked.filter(i=>j.pts[i].ok).length;
  const bad =j.picked.filter(i=>!j.pts[i].ok).length;
  // 用藥去解決情緒，是這一類題目最典型的錯
  const sed=j.picked.filter(i=>!j.pts[i].ok && /鎮定劑|一顆給他|拿一顆/.test(j.pts[i].t)).length;
  startWork(`處理現場：${j.title}`, T.crowd, ()=>{
    j.status='done'; j.doneAt=S.t; j.score=[good,bad,sed];
    if (passed(j)){
      mark('P15', true, `${j.title}：先處理人再處理事，${good} 項做法皆適當`);
      mark('P6', true, `${j.title}：把該講清楚的資訊講清楚了`);
      log(`${j.title} — 處理完了。${j.where?'大家散開了。':'窗口前安靜下來。'}`,'l-ok');
    } else {
      mark('P15', false, `${j.title}：適當 ${good} 項／不適當 ${bad} 項`);
      log(`${j.title} — 沒有處理好。`,'l-warn');
    }
    if (sed){
      mark('P15', false, `${j.title}：以藥物處理情緒（無醫囑、無適應症）`);
      mark('P3', false, `${j.title}：情緒安撫不是給藥的適應症`);
      log('※ 情緒不是用藥的適應症。這一筆會留在紀錄上。','l-bad');
    }
    if (j.helperTook) mark('P10', true, `${j.helperTook} 在授權範圍內處理了現場秩序`);
    dirty.q=dirty.detail=true;
  }, j);
}
function renderCrowd(j){
  renderChecklistJob(j, {
    title:j.title,
    sub:`${j.who}　·　${j.where||'領藥窗口'}　·　${clock(j.issued)}`, paper:'現場',
    rows:`<div class="prow"><span>狀況</span><b style="color:var(--ink-dim);font-weight:400">${j.intro}</b></div>`,
    pre:(j.helperTook?`<div class="note ok"><b>${j.helperTook}</b> 已經過去把秩序拉住了。
      你還是要決定跟藥有關的那一部分。</div>`:'')
      + (j.deleg&&!j.helperTook&&availHelper('window')?`<div class="note">
      站內有人被授權「領藥窗口秩序與叫號」——這一件他接得住。</div>`:''),
    hint:!fresh('crowd')?short(j):`先處理人，再處理事。<b>情緒不是用藥的適應症</b>，但把資訊講清楚、把空間讓出來、
      把該記的記下來，都是你的業務。<br>一次一個做法，你決定做不做（至少 ${j.need} 項）。`, say:['這樣做','先不要'],
    worst:'以藥物處理情緒', doneLabel:'適當的處理', badLabel:'不適當的處理', go:'開始處理',
    submit:answerCrowd});
}

/* 護理師的求援：一題一答，但你得離開藥局 */
function answerEmt2(j,i){
  const o=j.opts[i];
  const at=spotOf(j.zone);
  j.status='done'; j.doneAt=S.t; j.picked=i;
  if (o.v==='good'){ S.emtGood++; mark('P9',true,`${j.title}：處置正確`); mark('P6',true,`回應 ${j.who} 的求援`); }
  else if (o.v==='mid'){ mark('P9',false,`${j.title}：處置不完整`); }
  else { mark('P9',false,`${j.title}：處置錯誤`);
    if (o.pen){ S.scope++; mark(o.pen,false,`${j.title}：超出範圍或程序不符`); } }
  if (o.v==='bad' && /不行|我等下|回去配藥/.test(o.t)) mark('P6',false,`拒絕 ${j.who} 的求援`);
  const mins = rint(3,6)*T.aid;
  player.pos=[at[0],at[1]];
  startWork(`${j.title}（在${zoneById[j.zone].name}）`, mins, ()=>{
    S.fatigue=Math.min(100,S.fatigue+5);
    log(`${j.title} 完成，返回藥局。佇列 ${pending().length} 項。`, o.v==='good'?'l-ok':'l-warn');
    toBench();
  });
  dirty.q=dirty.detail=true;
}
