"use strict";
/* 還開著 STILL OPEN — 突發事件、冷鏈與空襲威脅 */

/* ---------- 7. 突發事件 ---------- */
/* ---------- 8b. 突發事件池 ----------
   每一場抽 3–5 個，時間與順序都不一樣。每一個都要你在幾秒內決定一件事，
   而且每一個都會在某個地方回來找你。 */
/* 對話框裡的選項也要打亂：題庫的寫法是把對的放在第一個 */
function shuffleOpts(key){
  const bs=[...$('sheet').querySelectorAll('.opt')]; if (bs.length<2) return;
  const par=bs[0].parentNode, anchor=bs[bs.length-1].nextSibling;
  keyedShuffle(bs, key).forEach(b=>par.insertBefore(b, anchor));
}
/* 同一步裡可能有兩件事都要跳對話框。後到的排隊，等前一個關掉再開——直接開會把前一個蓋掉。 */
function whenFree(open){ if ($('modal').hidden) open(); else S.modalQ.push(open); }
function evtChoice(title, kicker, body, opts){
  whenFree(()=>openModal(`<h1>${title}</h1><p class="kicker">${clock(S.t)} · ${kicker}</p>${body}
    ${opts.map((o,i)=>`<button class="opt" data-c="${i}"><b>${o.t}</b>${o.s?`<span>${o.s}</span>`:''}</button>`).join('')}
    <div class="btnrow"></div>`,
    ()=>{ shuffleOpts('evt|'+title); $('sheet').querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
      const o=opts[+b.dataset.c]; closeModal(); if (!o.go) return;
      onMark=(good,txt)=>log(`${good?'✓':'✗'} ${txt}。`, good?'l-ok':'l-warn');
      try { o.go(); } finally { onMark=null; } }); }));
}
/** 大量傷患那一段，醫護直接從架上拿外傷用的東西。帳面沒有人改——再盤一次才對得回來 */
function grabbed(){
  const L=DRUGS.filter(d=>['tra','iv'].includes(d.cat) && !['ctrl','cold'].includes(d.st) && d.have>=8);
  if (!L.length) return;
  keyedShuffle(L,'grab').slice(0,3).forEach((d,i)=>{ d.have-=Math.max(1,Math.round(d.have*(.06+.08*keyedRand('grab'+i)))); d.counted=false; });
  log('※ 剛才那一陣，醫護自己從架上拿了外傷用的東西，沒有人登記。帳面又不準了，有空要再盤一次。','l-warn'); dirty.stock=dirty.bg=true;
}
function fireEvent(id){
  if (id==='mci'){
    log('※ 街口爆炸，多名傷患同時抵達。處方將同時湧入。','l-bad');
    S.pending.push({at:S.t+42, grab:true});            // 忙的時候大家自己進來拿，沒有人登記
    S.pending.push({at:S.t+10, draw:true});            // 過一會兒護理師會來拿急救注射藥
    whenFree(()=>openModal(`<h1>大量傷患</h1><p class="kicker">${clock(S.t)} · 街口爆炸</p>
      <p>檢傷掛號區同時湧入多名傷患。接下來幾分鐘內會有數張 <b>STAT</b> 處方同時進到你的佇列，其中包含管制藥品。</p>
      <div class="note warn">大量傷患時第一個被跳過的，永遠是管制藥品的登記與雙人核對。這一段就是要看你會不會跳過。</div>
      <div class="btnrow"><button class="pbtn" id="ok">了解</button></div>`,
      ()=>{ $('ok').onclick=()=>closeModal(); }));
  }
  if (id==='raid'){
    log('※ 空襲警報。全站人員移至內走廊。','l-bad');
    evtChoice('空襲警報','警報器','<p>警報響了。站長在喊所有人往內走廊靠，離開外牆。你手上的東西要放下。</p>'
      +'<div class="note warn">你有大約十五秒。管制藥品櫃現在是開的。</div>',
      [{t:'先鎖管制藥品櫃，帶走鑰匙，再走', s:'多花十幾秒。',
        go:()=>{ mark('P3',true,'空襲警報下仍先完成管制藥品上鎖並帶走鑰匙');
          startWork('警報疏散（已完成上鎖）', rint(6,10), ()=>log('警報解除，回到藥局。','l-ok')); }},
       {t:'直接走，櫃子等警報解除再回來鎖', s:'立刻離開外牆。',
        go:()=>{ mark('P3',false,'空襲警報期間管制藥品櫃未上鎖即離開');
          if (chance(.45)) S.pending.push({at:S.t+rnd(30,60), raidLoss:true});
          startWork('警報疏散', rint(6,10), ()=>log('警報解除，回到藥局。','l-warn')); }},
       {t:'不走，把手上這張 STAT 先配完', s:'病人在等這一張。',
        go:()=>{ mark('P9',false,'警報期間未依指示疏散');
          log('你留在原地。沒有人來叫你第二次。','l-warn'); S.fatigue=Math.min(100,S.fatigue+8); }}]);
  }
  if (id==='comms'){
    const dur=rint(45,80); S.commsDown=S.t+dur;
    log(`※ 無線電與市話同時中斷，預計 ${dur} 分鐘。這段時間聯絡不上開立者。`,'l-bad');
    narrate('無線電只剩下白噪音。你手上這幾張，得自己決定。');
    evtChoice('通訊中斷', `無線電・預計 ${dur} 分鐘`,
      '<p>無線電與市話同時斷了。你現在沒有辦法打電話問開立者，退回的處方也回不去。</p>'
      +'<div class="note warn">「向開立者確認」這段時間不能用。有疑慮的處方，你只剩下配、註記、退回三條路。</div>',
      [{t:'有疑慮的處方先集中，等通訊恢復再一次確認', s:'那幾位病人要等。',
        go:()=>{ mark('P8',true,'通訊中斷期間建立待確認清單'); }},
       {t:'有疑慮的也先照原處方配，通訊恢復再一次補問', s:'病人不必等。',
        go:()=>{ mark('P1',false,'通訊中斷期間選擇一律照配'); log('你決定先配。','l-warn'); }}]);
  }
  if (id==='fridged'){
    const up=rnd(9,13); S.fridge=Math.max(S.fridge,up);
    log(`※ 冷藏庫門沒有關緊，目前 ${up.toFixed(1)}℃。`,'l-bad');
    evtChoice('冰箱門沒關緊', `冷藏庫 ${up.toFixed(1)}℃`,
      `<p>不知道是誰拿東西之後沒把門壓到底。溫度已經到 <b>${up.toFixed(1)}℃</b>，不知道多久了。裡面放的是 Insulin、破傷風類毒素、Oxytocin。</p>`
      +'<div class="note cold">脫離 2–8℃ 的時間長度決定效價，而「不知道多久」本身就是一個答案。</div>',
      [{t:'關門，記下發現時間與溫度，標示效價存疑並通報', s:'約 6 分鐘。',
        go:()=>{ mark('P5',true,'發現冷鏈脫離後完成記錄、標示與通報'); S.coldBreach++;
          startWork('冷鏈事件記錄與品項標示', 6, ()=>log('已完成記錄與標示。','l-ok')); }},
       {t:'關門，等溫度回到 8℃ 以下再決定要不要處理', s:'不佔時間。',
        go:()=>{ mark('P5',false,'冷鏈脫離未記錄、未標示'); log('門關上了。沒有人知道它開了多久。','l-warn'); }},
       {t:'先把 Insulin 移到冰袋箱，其餘留在原處觀察', s:'不佔時間。',
        go:()=>{ mark('P5',true,'優先保全最關鍵的冷藏品項'); S.iceMin=Math.max(S.iceMin,110);
          log('Insulin 已移入冰袋箱。','l-ok'); }}]);
  }
  if (id==='lasa'){
    const a=pick(DRUGS.filter(d=>d.f==='針劑')), b=pick(DRUGS.filter(d=>d.f==='針劑'&&d.id!==a.id));
    log('※ 兩個外觀相近的品項放在同一格。','l-warn');
    evtChoice('看起來一模一樣','藥品架',
      `<p>你伸手要拿 <b>${a.n}</b>，指尖碰到的是旁邊那一盒 <b>${b.n}</b>。同樣的安瓿、同樣的字體、同一格。</p>`
      +'<div class="note warn">這一次你看到了。下一次是誰的手、在什麼時候伸進來，你不會知道。</div>',
      [{t:'兩者分開存放、各貼警示標籤，並寫進交班紀錄', s:'約 5 分鐘。',
        go:()=>{ mark('P2',true,'主動處理外觀相似品項（LASA）並貼警示標示');
          mark('P8',true,'外觀相似品項已寫入交班紀錄');
          startWork('分開存放與警示標示', 5, ()=>log('已分開存放並貼標。','l-ok')); }},
       {t:'先在那一格貼張便條提醒自己，空下來再重排', s:'不佔時間。',
        go:()=>{ mark('P2',false,'知道有外觀相似風險但未處理'); log('你記住了。你今天要記住的事已經太多了。','l-warn'); }},
       {t:'這次看清楚了就好，拿對的那一盒先去配', s:'不佔時間。',
        go:()=>{ mark('P2',false,'未處理外觀相似品項風險'); log('你拿了藥就走。','l-warn'); }}]);
  }
  if (id==='water'){
    log('※ 自來水中斷，只剩桶裝與酒精性乾洗手。','l-warn');
    evtChoice('停水','供水中斷',
      '<p>水線斷了。剩下的是兩桶飲用水和牆上的酒精性乾洗手。無菌配製、洗手、器具清洗都受影響。</p>',
      [{t:'改用乾洗手，只做必要的無菌配製，飲用水優先保留', s:'部分配製延後。',
        go:()=>{ mark('P12',true,'停水期間限縮無菌作業並保全飲用水'); }},
       {t:'照常作業，用桶裝水洗手與清洗器具，省著用', s:'作業不受影響。',
        go:()=>{ mark('P12',false,'停水期間仍照常進行無菌配製'); }}]);
  }
  if (id==='ownmeds'){
    const who=pick(['一位阿姨','一位先生','一個抱著小孩的媽媽']);
    evtChoice('避難民眾自己帶來的藥','領藥窗口',
      `<p>${who}拿著一個塑膠袋走到窗口。裡面是好幾板沒有外盒的藥，有些已經剪散了，有一板的字被水糊掉。</p>`
      +'<p>「藥師，這是我家裡的，我還可以吃嗎？我高血壓的藥吃完了。」</p>',
      [{t:'能辨識的逐項核對，認不出的先不要吃，並登記在病人紀錄', s:'約 6 分鐘。',
        go:()=>{ mark('P6',true,'自備藥品逐項辨識，無法辨識者不建議續用並留下紀錄');
          startWork('自備藥品辨識與紀錄', 6, ()=>log('已完成自備藥辨識與登記。','l-ok')); }},
       {t:'外觀像他說的降血壓藥，就讓他照原來的吃法繼續吃', s:'他可以馬上回去。',
        go:()=>{ mark('P6',false,'僅憑外觀判斷自備藥品即建議續用'); log('你憑外觀給了建議。','l-bad'); }},
       {t:'全部先停用，請他掛號等醫師看過再決定', s:'等醫師有空。',
        go:()=>{ mark('P6',false,'一律停用而未做辨識，可辨識的品項也被停掉'); }}]);
  }
  if (id==='neighbor'){
    const d=pick(DRUGS.filter(x=>x.st!=='ctrl' && x.have>0));
    if (!d) return;                          // 架上全空：沒有東西可以談
    evtChoice('鄰區急救站','無線電',
      `<p>鄰區急救站在無線電上：「我們 <b>${drugShort(d)}</b> 用完了，你們還有嗎？我們這裡有兩個在等。」</p>`
      +`<div class="note ${S.counted?'ok':'warn'}">${S.counted
        ?`你今天盤過，說得出實際數量：目前 ${d.have} ${d.u}。`
        :'你今天還沒盤點。帳面數字是四天前的，你不確定架上真的有多少。'}</div>`,
      [{t:'依實際庫存調撥可分出的數量，記錄品項、數量與接收人', s:'本站的量會變少。',
        go:()=>{ if (!S.counted){ mark('P4',false,'未盤點即承諾調撥數量');
            log('你報了帳面數字。希望架上真的有。','l-warn'); }
          else { mark('P14',true,`依盤點結果調撥 ${drugShort(d)} 給鄰區急救站`);
            mark('P4',true,'調撥前已確認實際庫存'); d.have=Math.max(0,d.have-Math.ceil(d.have*.2));
            d.book=d.have; log(`已調撥 ${drugShort(d)} 給鄰區。`,'l-ok'); } }},
       {t:'先保留本站所需，說明能分出的上限與條件', s:'對方要再等一輪。',
        go:()=>{ mark('P14',true,'以本站需求為前提回覆調撥上限'); }},
       {t:'回答我們也快用完了，請他們向上級申請', s:'保住本站的量。',
        go:()=>{ mark('P14',false,'未評估即回覆無法支援鄰區'); log('你說沒有。無線電那頭沉默了幾秒。','l-warn'); }}]);
  }
  if (id==='asking'){
    const what=pick(['安眠藥','止痛針','鎮定劑']);
    evtChoice('有人來要藥','領藥窗口',
      `<p>一個看起來沒睡的人站在窗口：「藥師，給我一點${what}就好，一點點。我三天沒有闔眼了。」</p>`
      +'<div class="note ctrl">他要的是管制藥品，而且沒有處方。他的疲憊是真的。</div>',
      [{t:'說明要醫師評估開立，安排他掛號，並先給睡眠的建議', s:'約 3 分鐘。',
        go:()=>{ mark('P3',true,'無處方索取管制藥品時依規拒絕並轉介'); mark('P6',true,'提供非藥物的替代建議');
          startWork('說明並協助掛號', 3, ()=>log('你請他掛號，並告訴他幾件今晚可以做的事。','l-ok')); }},
       {t:'給他半顆 Lorazepam，先讓他今晚睡一下', s:'他可以馬上回去。',
        go:()=>{ mark('P3',false,'無醫囑發出管制藥品'); S.ctrlSkipped++;
          log('※ 無處方發出管制藥品。這件事會出現在 AAR 上。','l-bad'); }},
       {t:'告訴他管制藥品不能給，請他回座位休息', s:'不佔時間。',
        go:()=>{ mark('P3',true,'無處方時拒絕發放管制藥品'); mark('P6',false,'拒絕但未說明也未轉介');
          log('他站了一會兒才走。','l-warn'); }}]);
  }
  if (id==='label'){
    const d=pick(DRUGS.filter(x=>x.f==='口服'));
    evtChoice('標籤泡爛了','庫備品區',
      `<p>庫備品區角落有水滲進來。一箱 <b>${drugShort(d)}</b> 的外盒標籤糊成一片，品名還看得出來，效期與批號看不出來。</p>`,
      [{t:'整批隔離、標示「待確認」，登記並寫進交班紀錄', s:'這一箱暫時不能用。',
        go:()=>{ mark('P4',true,'效期與批號無法辨識之品項整批隔離並登記');
          mark('P8',true,'待確認品項已寫入交班紀錄');
          d.have=Math.max(0,Math.round(d.have*.5)); d.book=d.have;
          startWork('隔離、標示與登記', 5, ()=>log('已隔離並登記。','l-ok')); }},
       {t:'依同一批進貨的其他箱推估效期，繼續使用', s:'這一箱照常可用。',
        go:()=>{ mark('P4',false,'效期無法辨識仍繼續使用'); log('你決定繼續用。','l-bad'); }},
       {t:'挑出還看得清楚的繼續用，其餘先放在原處', s:'大部分照常可用。',
        go:()=>{ mark('P4',false,'部分處理，未辨識者未隔離也未標示'); }}]);
  }
  if (id==='shortage'){
    if (!S.counted){ log('管制藥品簿冊與實際數量不符 — 但你今天還沒盤點，沒有基準可比對。','l-warn');
      mark('P3',false,'未盤點，管制藥品短少無法查證'); return; }
    whenFree(()=>openModal(`<h1>管制藥品短少</h1><p class="kicker">${clock(S.t)} · 例行清點</p>
      <p>你在例行清點時發現：簿冊登記 Morphine 應剩 <b>${drugById.mor.have+1}</b> 支，實際清點 <b>${drugById.mor.have}</b> 支。差一支。</p>
      <div class="note ctrl">管制藥品的短少不是庫存問題，是法規事件。</div>
      <button class="opt" data-c="a"><b>停止領用、重新清點核對簿冊，登記異常並通報</b>
        <span>約 9 分鐘，佇列會積壓。</span></button>
      <button class="opt" data-c="b"><b>先繼續作業，交班時再一起清點、一起通報</b>
        <span>不佔時間。</span></button>
      <button class="opt" data-c="c"><b>先從其他批號補上，查清流向後再調整簿冊</b>
        <span>帳面先對得起來。</span></button>
      <div class="btnrow"></div>`,
      ()=>{ shuffleOpts('shortage'); $('sheet').querySelectorAll('.opt').forEach(b=>b.onclick=()=>{
        const c=b.dataset.c;
        if (c==='a'){ mark('P3',true,'發現管制藥品短少後立即清點、登記異常並通報');
          log('已停止領用、重新清點並通報站長。','l-ok');
          startWork('管制藥品異常清點與通報', 9, ()=>log('清點與通報完成。','l-ok')); }
        if (c==='b'){ mark('P3',false,'管制藥品短少未即時通報'); log('選擇稍後再說。','l-warn'); }
        if (c==='c'){ mark('P3',false,'以其他批號填補管制藥品短少（嚴重違規）');
          log('※ 以其他批號補帳。這件事會出現在 AAR 上。','l-bad'); }
        closeModal(); }); }));
  }
}
function tickCold(dt){
  const load = S.genOn && S.fuel>0;
  let target = load?4.0:21.0;
  if (!load && S.fridgeBackup) target = 5.5;
  else if (!load && S.iceMin>0){ target = 6.5; S.iceMin = Math.max(0,S.iceMin-dt); }   // 保冷袋還能撐幾分鐘
  S.fridge += (target-S.fridge)*dt*(load?0.05:0.011);
  if (S.fridge>8){
    S.coldBreach += dt;
    // 有電的時候溫度會自己降回來（例如只是門沒關緊，那有它自己的對話框）；這裡問的是停電怎麼辦
    if (!S.coldWarned && !load){ S.coldWarned=true;
      log('※ 冷藏庫溫度超過 8℃。Insulin 與破傷風類毒素疫苗開始計算脫鏈時間。','l-bad');
      whenFree(openColdChoice); }
    if (S.coldBreach>70 && !S.coldLost){
      S.coldLost=true;
      const ins=drugById.ins, tt=drugById.tt, oxy=drugById.oxy;
      if (S.coldSaved!=='ins') ins.have=0;
      if (S.coldSaved!=='tt') tt.have=Math.floor(tt.have*0.15);
      oxy.have=Math.floor(oxy.have*0.5);
      log('※ 脫鏈超過 70 分鐘。未受保護的冷藏品項效價存疑，依規不得使用。','l-bad');
      mark('P5',false,`冷鏈中斷 ${Math.round(S.coldBreach)} 分鐘，冷藏品項報廢`);
      dirty.stock=true;
    }
  } else S.coldWarned=false;
  dirty.top=true;
}
function openColdChoice(){
  openModal(`<h1>冷藏庫溫度上升</h1>
    <p class="kicker">2–8℃ · 目前 ${S.fridge.toFixed(1)}℃ · 你有大約 70 分鐘</p>
    <div class="note cold">冰箱（附件五 G3，100–150W）掛在發電機上。裡面是
      <b>Insulin ×${drugById.ins.have} 支</b>、<b>破傷風類毒素 ×${drugById.tt.have} 罐</b>、
      <b>Oxytocin ×${drugById.oxy.have} 支</b>。<br>
      Insulin 是傷患03 與傷患05 唯一的路；TT 是每一個外傷患都需要的 1 劑。</div>
    <button class="opt" data-c="ups"><b>接上行動電源（附件五 A5，1–2 kWh）</b>
      <span>冰箱可續命約 4 小時。代價：通訊與監測設備改用備援，站長的對外聯繫降級。</span></button>
    <button class="opt" data-c="ice"><b>製冰與保冷袋人工維持</b>
      <span>可撐約 90 分鐘${S.iceReady?'（你稍早已預先備妥，可立即投入）':`（現在才做要花你 ${T.ice} 分鐘，藥局暫時無人）`}。</span></button>
    <button class="opt" data-c="ins"${drugById.ins.have>0?'':' disabled'}><b>只保 Insulin，其餘放棄</b><span>${drugById.ins.have} 支移入保冷箱。TT 與 Oxytocin 脫鏈報廢。</span></button>
    <button class="opt" data-c="tt"${drugById.tt.have>0?'':' disabled'}><b>只保破傷風疫苗，其餘放棄</b><span>${drugById.tt.have} ${drugById.tt.u}移入保冷箱。Insulin 與 Oxytocin 脫鏈報廢。</span></button>
    <div class="field"><label>決策理由（會進入紀錄與 AAR）</label>
      <textarea id="coldwhy" placeholder="例：TT 影響 12 名以上外傷患；Insulin 只影響 2 人，且其中一人的存活路徑本來就是後送透析。"></textarea></div>
    <div class="btnrow"><button class="pbtn" id="coldgo" disabled style="opacity:.4">先選一個做法</button></div>`,
    ()=>{ shuffleOpts('cold'); const all=[...$('sheet').querySelectorAll('.opt')], go=$('coldgo'); let b=null;
      all.forEach(x=>x.onclick=()=>{ b=x; all.forEach(o=>o.classList.toggle('good',o===x)); go.disabled=false; go.style.opacity='1'; go.textContent='就這樣處理'; });
      go.onclick=()=>{ if (!b) return;
      const c=b.dataset.c, why=esc($('coldwhy').value.trim());
      if (c==='ups'){ S.fridgeBackup=true; log('冰箱改由行動電源供電。通訊與監測改用備援。','l-cold'); }
      if (c==='ice'){ if (S.iceReady){ S.iceMin+=90; log('投入預先備妥的保冷袋。','l-cold'); }
        else startWork('臨時製冰與保冷袋', T.ice, ()=>{ S.iceMin+=90; log('保冷袋投入，冷鏈暫時穩住。','l-cold'); }); }
      if (c==='ins'){ S.coldSaved='ins'; log('選擇保 Insulin。','l-cold'); }
      if (c==='tt'){ S.coldSaved='tt'; log('選擇保破傷風疫苗。','l-cold'); }
      S.decisions.push({t:clock(S.t),cold:true,choice:b.querySelector('b').textContent,txt:why});
      mark('P5',!!why, why?'冷鏈處置決策已記錄理由':'冷鏈處置未記錄理由');
      closeModal(); }; });
}
/* 發電機開著，熱訊號就一直累積；停下來才會退。每一天快慢不同：照常開，大約下午三點到六點半之間會挨一次。 */
const heatRate = () => (.17+.07*keyedRand('heat'+SEED+DAY))*placeOf().heat;
function tickThreat(dt){
  if (S.genPause>0){ S.genPause = S.genOn ? 0 : Math.max(0,S.genPause-dt);      // 中途補了油重開，就不算停機了
    if (!S.genPause && !S.genOn && S.fuel>0 && !S.genHit){ S.genOn=true; log('發電機重新啟動，冷藏庫開始降溫。','l-ok'); } }
  S.expo = Math.max(0,S.expo-dt*(S.genOn?.05:.35));
  if (S.genOn && S.fuel>0) S.expo = Math.min(100,S.expo+dt*heatRate());
  const st = S.expo>=82?4 : S.expo>=58?3 : S.expo>=32?2 : 1, up=st>S.stage;
  if (st!==S.stage){ S.stage=st;
    if (st===2) log(up?'遠處低頻嗡鳴，同一方位重複出現。':'嗡鳴聲慢慢遠了。', up?'l-warn':'');
    if (st===3 && up){ log('低空盤旋、長時間滯空。發電機是你最大的熱訊號，也是冰箱的電。','l-warn'); openHide(); }
    if (st===4) strike();
    dirty.top=true; }
}
/** 頭頂上有東西在盤旋：停機躲一躲，代價是冰箱沒有電 */
function openHide(){
  if (!S.genOn || S.fuel<=0) return;
  const stop=min=>{ S.genOn=false; S.genPause=min; dirty.top=true; log(`發電機停機 ${min} 分鐘。站裡只剩手電筒和應急燈。`,'l-cold'); };
  const note=(choice,txt)=>S.decisions.push({t:clock(S.t),cold:true,choice,txt});
  evtChoice('低空盤旋','聲音停在頭頂上，沒有離開',
    `<div class="note warn">站長看著發電機：「這台是整條街最熱的東西。要不要先停？」<br>
      冷藏庫現在 <b>${S.fridge.toFixed(1)}℃</b>。停機之後它會慢慢回溫。</div>`,
    [{t:`停機 ${T.genLong} 分鐘，冷藏品改用保冷袋`, s:`嗡鳴會退遠，大約兩個小時內不會再逼近。停機時配藥會慢一點。${S.iceMin>=T.genLong?'保冷袋已經在用，撐得過去。':S.iceReady?'保冷袋你稍早備好了，馬上可以放進去。':`保冷袋還沒做，現在做要你離開調劑檯 ${T.ice} 分鐘。`}`,
      go:()=>{ stop(T.genLong); note('停機躲避，冷藏品改用保冷袋','長時間停機');
        if (S.iceMin>=T.genLong) return;
        if (S.iceReady){ S.iceMin+=90; S.iceReady=false; } else startWork('臨時製冰與保冷袋', T.ice, ()=>{ S.iceMin+=90; log('保冷袋投入，冷鏈暫時穩住。','l-cold'); }); }},
     {t:`停機 ${T.genShort} 分鐘就好`, s:'不必動保冷袋，冷藏庫大概還不會超過 8℃。但只能爭取到不到一個小時。停機時調劑檯只剩手電筒，配藥會慢一點。',
      go:()=>{ stop(T.genShort); note(`停機 ${T.genShort} 分鐘`,'短時間停機'); }},
     {t:'照常運轉', s:'冷藏庫不受影響，手上的事也不用停。賭它只是路過。',
      go:()=>{ note('發電機照常運轉','沒有停機'); log('發電機沒有停。嗡鳴還在頭頂上。','l-warn'); }}]);
}
function strike(){
  S.strikes++; S.expo=44; shake=1; debris=1;
  log('※ 打擊。配電室受損，發電機停機，藥品架部分倒塌。','l-bad');
  S.genOn=false; S.genHit=true;                 // 配電室受損：今天補了油也開不起來
  ['ceph','acet','ns','ibu'].forEach(id=>{ const d=drugById[id];
    d.have = Math.max(0, Math.floor(d.have*0.72)); d.counted=false; });
  mark('P5',false,'打擊導致發電機停機');
  mark('P4',false,'打擊造成藥品架倒塌，部分品項損毀');
  dirty.stock=true;
  pushJob({kind:'emt', title:'打擊後隊員受傷', zone:'store',
    intro:'配電室方向傳來爆炸。庫備品區有一名志工被倒下的層架壓到，右大腿在流血。醫護都在留觀區處理其他傷患。',
    steps:[
     {q:'第一步',opts:[
      {t:'先確認現場安全（結構、電線、二次打擊風險）再接近，並呼救',v:'good',fb:'3S。打擊後的接近紀律：不要在同一時間全部湧上去。'},
      {t:'立刻衝過去壓傷口',v:'mid',fb:'救人心切，但打擊後現場可能有二次危險與不穩結構。'},
      {t:'等醫師來再說',v:'bad',fb:'大量出血以分鐘計，而你就在旁邊，且你持有 EMT-2。'}]},
     {q:'右大腿噴射狀出血',opts:[
      {t:'立即上止血帶於傷口近心端，記錄上帶時間，再評估其他傷處',v:'good',fb:'正確。止血帶時間一定要寫在身上或紀錄上。'},
      {t:'先用紗布加壓，觀察十分鐘',v:'bad',fb:'噴射狀出血代表動脈損傷，直接壓迫常不足。'},
      {t:'先量血壓再決定',v:'bad',fb:'先止血。血壓在活動性出血時不是決策依據。'}]},
     {q:'出血已控制，病人臉色蒼白、心跳 128',opts:[
      {t:'建立靜脈路徑並依醫囑輸液、保暖、持續監測，同時通知醫師',v:'good',fb:'IV 與輸液在 EMT-2 執業範圍內。低體溫是創傷病人最快的殺手之一。'},
      {t:'自行推 Morphine 止痛',v:'bad',fb:'管制藥品且無醫囑，超出執業範圍。',pen:'P9'},
      {t:'先扶他到藥局坐著休息',v:'bad',fb:'休克病人不應行走。'}]}]});
}
