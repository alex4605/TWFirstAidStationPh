"use strict";
/* 還開著 STILL OPEN — 外面進來的東西：外來品項辨識、搜刮回來的箱子、物資調撥 */

/* ---------- 品項辨識 ----------
   盟軍與國際 NGO 的物資走的是別的國家的供應鏈：商品名不一樣、含量不一樣、
   有時候連外盒的字都看不懂。國軍與民防的偶爾也會是別家藥廠的學名藥。
   在比對完學名、含量、劑型與效期之前，那些東西不算庫存——它們只是紙箱。 */
function renderIdn(j){
  const done=j.status==='done';
  let h=`<div class="pane"><h2>待辨識：${j.items.length} 項</h2>
    <div class="sub">${j.from}　·　${j.who}　·　${clock(j.issued)}</div>
    <div class="paper" data-t="待辨識">
      ${j.items.map(it=>`<div class="prow idn"><span>${nameShort(it.name)}</span>
        <b>${it.brand}<br><span style="color:var(--ink-faint);font-weight:400;font-size:12px">${it.note}　·　${it.n} 單位</span></b></div>`).join('')}
    </div>`;
  if (done){
    h+=`<div class="note ${j.skipped?'':'ok'}" style="${j.skipped?'border-left-color:var(--bad)':''}">
      ${j.skipped
        ? '你把它們直接上架了。成分也許一樣，含量也許不一樣——而下一個拿的人不會知道。'
        : `已完成比對並貼上中文標示，${j.items.length} 項入庫。`}</div></div>`;
    put('detail',h); return;
  }
  const helper=availHelper('count');
  h+=`<div class="note ${j.intl?'warn':''}">${j.intl
    ? '這是從別的國家的供應鏈來的。<b>商品名、含量、標示方式都可能不一樣</b>，'
      +'而「成分一樣」不等於「可以照支數代換」。'
    : '這是國內的學名藥，成分相同但廠商不同。<b>含量與外觀仍要核對一次</b>。'}</div>
    ${helper?`<div class="note ok">${helper.h.name} 可以幫你一起比對。`
      +`${helper.h.arch==='ngo_intl'?`——而且國際品項正是${helper.h.ta}熟的東西。`:''}</div>`:''}
    <div class="note">比對完才能上架。<b>${IDN_MIN(j)} 分鐘</b>。</div>
    <div class="acts">
      <button class="act" data-cmd="idngo"><span class="an">逐項比對學名、含量、劑型與效期，換算成本站的單位並貼上中文標示
        <span class="aw">${IDN_MIN(j)} 分鐘${helper?`・${helper.h.name} 協助`:''}</span></span><span class="ac">辨識</span></button>
      <button class="act warnb" data-cmd="idnskip"><span class="an">先上架，之後有空再說
        <span class="aw">現在省下的時間，之後可能要用別的東西付</span></span><span class="ac">跳過</span></button>
    </div></div>`;
  if (put('detail',h)){
    const q=c=>$('detail').querySelector(`[data-cmd="${c}"]`);
    q('idngo').onclick=()=>doIdentify(j,true);
    q('idnskip').onclick=()=>doIdentify(j,false);
  }
}
function IDN_MIN(j){
  const helper=availHelper('count');
  const base = (j.intl? T.idnIntl : T.idnDom) + j.items.length*(j.intl?2:1.2);
  const fast = helper ? (helper.h.arch==='ngo_intl'?0.6:0.8) : 1;
  return Math.round(base*fast);
}
function doIdentify(j, doIt){
  const helper=availHelper('count'), name=helper?helper.h.name:null;
  if (!doIt){
    j.status='done'; j.doneAt=S.t; j.skipped=true;
    j.items.forEach(it=>{ const d=drugById[it.id]; if(!d) return;
      d.have+=it.n; d.book+=it.n; d.unverified=(d.unverified||0)+it.n; });
    mark('P4', false, `${j.from} 送來的 ${j.items.length} 項未經比對即上架（含量與商品名未確認）`);
    mark('P2', false, `未辨識的外來品項已進入可調劑的庫存`);
    log('※ 未辨識即上架。架上現在有你不確定含量的東西。','l-bad');
    dirty.q=dirty.detail=dirty.stock=true; return;
  }
  startWork(`品項辨識與換算（${j.from}）${name?`・${name}協助`:''}`, IDN_MIN(j), ()=>{
    j.status='done'; j.doneAt=S.t;
    j.items.forEach(it=>{ const d=drugById[it.id]; if(!d) return; d.have+=it.n; d.book+=it.n; });
    mark('P4', true, `${j.from} 送來的 ${j.items.length} 項完成學名、含量與效期比對後入庫`);
    mark('P2', true, `外來品項已換算規格並貼上中文標示`);
    if (name){ mark('P10', true, `${name} 協助完成外來品項辨識`); }
    log(`${j.items.length} 項完成辨識並上架。`,'l-ok');
    dirty.q=dirty.detail=dirty.stock=true;
  }, j);
}

/* ---------- 志工搜刮回來的藥 ----------
   一箱 OTC：每一項決定「併入庫存（數清楚）／另外標示存放／不收」，再登記來源。
   難處有二：包裝不一樣（12、10、14、7 錠一排，整盒、散排、吃過的半排），
   以及「看起來一樣、其實不能併」的東西（含量不同、複方、兒童劑型）。 */
const SCAV_MIN = j => { const helper=availHelper('count');
  return Math.round((T.scav + j.rows.length*T.scavRow) * (helper?.7:1)); };
const SCAV_CH = {in:'併入庫存', sep:'另外標示存放', no:'不收'};
function renderScav(j){
  const f=j.from, done=j.status==='done';
  let h=`<div class="pane"><h2>搜刮回來的藥：${j.rows.length} 項</h2>
    <div class="sub">${f.who}　·　${f.where}　·　${clock(j.issued)}　·　領藥窗口</div>
    <div class="paper" data-t="一箱"><div class="prow"><span>${f.who}</span>
      <b style="color:var(--ink-dim);font-weight:400">「${f.say}」</b></div></div>`;
  const rowHead=(r,i)=>`<div class="scav-h"><b>${i+1}. ${r.name}</b>${r.maker?`<small>${r.maker}</small>`:''}</div>
      <div class="scav-p"><div class="scav-art">${scavArt(r)}</div>
        <span>${r.packTxt||''}${r.tell?(r.packTxt?'<br>':'')+r.tell:''}</span></div>`;
  if (done){
    const R=j.result;
    h+=`<div class="note ${R.bad?'':(R.mid?'warn':'ok')}" style="${R.bad?'border-left-color:var(--bad)':''}">
      ${R.good}／${j.rows.length} 項處理正確${R.bad?`，<b>${R.bad} 項處理錯誤</b>`:''}${R.mid?`，${R.mid} 項可以更好`:''}。
      ${R.cntWrong?`<br><b>數量算錯 ${R.cntWrong} 項</b>：帳面與架上從這裡開始對不上。`:''}
      ${j.recAt?'<br>來源已登記，志工已簽名。':'<br><b style="color:var(--warn)">沒有登記來源。</b>之後有人問這批藥從哪裡來、誰拿的，沒有答案。'}</div>`;
    j.rows.forEach((r,i)=>{ const v=R.rows[i];
      h+=`<div class="scav ${v.v}">${rowHead(r,i)}
        <div class="scav-r"><span class="chip ${byV(v.v,'done','ret','err')}">你：${v.label}</span>
          ${v.v!=='good'?`<span class="chip">應該：${v.should}</span>`:''}</div>
        ${v.note?`<div class="scav-w">${v.note}</div>`:''}</div>`; });
    put('detail',h+'</div>'); return;
  }
  const helper=availHelper('count'), left=j.rows.filter((r,i)=>!j.ch[i]).length;
  h+=`<div class="note">每一項決定怎麼處理。<b>併入庫存</b>的要寫出總數——這一箱裡每排的錠數不一樣，有整盒、有散排、也有吃過一半的。
      <br><span style="color:var(--ink-faint)">能不能併，看的是成分、含量、劑型與效期是不是跟本站那一項完全一樣，不是看「是不是止痛藥」。</span></div>
    ${helper?`<div class="note ok">${helper.h.name} 可以幫你一起數。</div>`:''}`;
  j.rows.forEach((r,i)=>{
    const c=j.ch[i], d=r.target?drugById[r.target]:null;
    const opt=(k,label)=>`<label class="chk ${c===k?'on':''}"><input type="radio" name="sc${j.n}-${i}" data-scv="${i}" value="${k}" ${c===k?'checked':''}>
      <span><b>${label}</b></span></label>`;
    h+=`<div class="scav">${rowHead(r,i)}
      <div class="scav-o">${d?opt('in',`併入 ${d.n}`):''}${opt('sep','另外標示')}${opt('no','不收')}</div>
      ${c==='in'?`<div class="field scav-n"><label>總共幾${r.unit==='顆'?'顆':r.unit}？</label>
        <input type="text" inputmode="numeric" autocomplete="off" data-scvn="${i}" value="${j.cnt[i]!=null?j.cnt[i]:''}" placeholder="數清楚再填"></div>`:''}
    </div>`;
  });
  h+=`<label class="chk ${j.rec?'on':''}" style="margin-top:8px"><input type="checkbox" id="sc-rec" ${j.rec?'checked':''}>
      <span><b>登記來源：地點、帶回的人、時間，請志工簽名</b><small>這批藥不是從供應鏈來的。之後出了問題，你要能說出它從哪裡來</small></span></label>
    <div class="btnrow cntfoot stick"><button class="pbtn" data-cmd="scgo" ${left?'style="opacity:.45"':''}>清點完成（${SCAV_MIN(j)} 分鐘${helper?`・${helper.h.name} 協助`:''}）</button><span class="sm"${j.err?' style="color:var(--bad-tx)"':''}>${j.err||`已決定 <b>${j.rows.length-left}</b>／${j.rows.length} 項`}</span></div></div>`;
  if (put('detail',h)){
    const D=$('detail');
    // j 是單一真相來源：選擇與數字隨時寫回 j，重繪時從 j 讀回來
    D.querySelectorAll('[data-scv]').forEach(el=>el.onchange=()=>{ j.ch[+el.dataset.scv]=el.value; j.err=''; dirty.detail=true; });
    D.querySelectorAll('[data-scvn]').forEach(el=>el.oninput=()=>{ const v=el.value.replace(/\D/g,''); if (v!==el.value) el.value=v; j.cnt[+el.dataset.scvn]=v; });
    const rc=$('sc-rec'); if (rc) rc.onchange=()=>{ j.rec=rc.checked; dirty.detail=true; };
    D.querySelector('[data-cmd="scgo"]').onclick=()=>answerScav(j);
  }
}
function answerScav(j){
  // 送出前先確認每一項都決定了、要併入的都填了數字
  const show=i=>{ const x=$('detail').querySelectorAll('.scav')[i]; if (x && x.scrollIntoView) x.scrollIntoView({block:'center'}); };
  const miss=j.rows.findIndex((r,i)=>!j.ch[i]);
  if (miss>=0){ j.err=`第 ${miss+1} 項還沒決定怎麼處理。`; dirty.detail=true; show(miss); return; }
  const noN=j.rows.findIndex((r,i)=>j.ch[i]==='in' && !(String(j.cnt[i]||'').trim().match(/^\d+$/)));
  if (noN>=0){ j.err=`第 ${noN+1} 項要併入庫存，請填上總數（整數）。`; dirty.detail=true; show(noN); return; }
  const ch=j.ch.slice(), cnt=j.cnt.map(x=>x==null?null:parseInt(x,10)), rec=!!j.rec;
  const helper=availHelper('count'), hn=helper?helper.h.name:null;
  startWork(`清點搜刮回來的藥（${j.from.where}）${hn?`・${hn}協助`:''}`, SCAV_MIN(j), ()=>{
    j.status='done'; j.doneAt=S.t; j.recAt=rec;
    const R={rows:[], good:0, mid:0, bad:0, cntWrong:0};
    j.rows.forEach((r,i)=>{
      const c=ch[i], n=cnt[i], d=r.target?drugById[r.target]:null, short=d?d.n:'';   // 用完整品名：「Aspirin」分不出 100mg 還是 500mg
      const label = c==='in' ? `併入 ${short}${n!=null?`（填 ${n}）`:''}` : SCAV_CH[c];
      const should = r.ok==='in' ? `併入 ${short}，共 ${r.total} ${r.unit}` : SCAV_CH[r.ok];
      let v='good', note='';
      if (c==='in'){
        d.have += r.total; d.book += n;                  // 架上多了實際的數量；帳面多了你寫的數字
        if (r.ok==='in'){
          if (n!==r.total){ v='bad'; R.cntWrong++;
            note=`實際是 ${r.total} ${r.unit}，你寫 ${n}。${r.packTxt}。`; }
        } else if (r.ok==='sep'){ v='bad'; d.mixed=(d.mixed||0)+r.total;
          note=r.why;
          mark('P2', false, `${r.name} 併入 ${d.n} 的庫存（含量或成分不同，之後照顆數給藥會給錯）`);
        } else { v='bad'; d.spoiled=(d.spoiled||0)+r.total;
          note=r.why;
          mark('P4', false, `不該收的藥進了可調劑的庫存：${r.name}`);
        }
      } else if (c==='sep'){
        if (r.ok==='in'){ v='mid'; note='可以用，也可以直接併入——另外放沒有錯，但它沒進帳，下一個人不知道架上還有這些。'; }
        else if (r.ok==='no'){ v='bad'; note=r.why; mark('P4', false, `留下了不能用的藥：${r.name}`); }
        else oddFromScav(r.name, r.total, true);
      } else {
        if (r.ok==='in'){ v='mid'; note=`這是可以用的，而且本站正缺。退掉的是 ${r.total} ${r.unit}。`; }
        else if (r.ok==='sep'){ v='mid'; oddFromScav(r.name, r.total, false); note='它可以用，只是不能併入既有品項。另外標示存放就好，不必丟掉。'; }
      }
      if (v==='good' && r.why && r.ok!=='in') note=r.why;
      R[v]++; R.rows.push({v, label, should, note});
    });
    j.result=R;
    const all=j.rows.length, ok=R.good===all;
    mark('P4', ok, ok ? `搜刮回來的 ${all} 項藥逐項判斷並正確清點入庫`
      : `搜刮回來的藥：${all} 項中 ${R.bad} 項處理錯誤、${R.mid} 項可以更好${R.cntWrong?`（數量算錯 ${R.cntWrong} 項）`:''}`);
    mark('P4', rec, rec ? '非供應鏈來源的藥品已登記來源、經手人與時間' : '非供應鏈來源的藥品未登記來源');
    if (hn) mark('P10', true, `${hn} 協助清點搜刮回來的藥`);
    log(`搜刮回來的藥清點完成：正確 ${R.good}／${all}${R.cntWrong?`，數量錯 ${R.cntWrong} 項`:''}。`, R.bad?'l-warn':'l-ok');
    say(j.from.who, R.bad||R.mid ? '好，那些不能用的我拿去廢棄物區。下次我會先看效期再拿。'
      : pick2(['這樣分清楚了。下次出去我知道要看哪裡了：效期、含量、有沒有開過。','原來不能只看外盒。我記住了。','都有寫下來，好。那個地方還有兩個櫃子沒翻，我跟站長說。','我本來想整箱丟掉的。還好有拿回來。'],j), 5600);
    dirty.q=dirty.detail=dirty.stock=true;
  }, j);
}

/* 物流：來給的，或來要的 */
function answerLogi(j){
  const c=j.c, give=j.mode==='give';
  // 送出當下把決策內容凍結起來：之後面板怎麼重繪都不影響已經做過的決定
  const picked=(j.picked||[]).slice(), rec=!!j.rec, why=j.why||'', book=!!j.book;
  j.pickedAt=picked;
  const hasList = !!(j.hasList||j.askedList);
  j.recAt=rec; j.whyAt=why; j.bookAt=book; j.listAt=hasList;
  startWork(`${c.f}：${give?'接收補給':'處理徵調'}`, T.logi*shareOf('runner'), ()=>{
    j.status='done'; j.doneAt=S.t;
    if (give){
      const credible = S.counted;
      let got=[];
      const unknown=[];
      picked.forEach(id=>{
        const it=ASK_ITEMS.find(x=>x.id===id);
        if (it && it.sup){ got.push(it.sup()); return; }   // 耗材：不是庫存，是能不能作業
        const d=drugById[id]; if (!d) return;
        // 有盤點 → 你說得出數字，要什麼給什麼；沒盤點 → 只能拿到打折的標準包
        const n = Math.max(credible?3:1, Math.round(d.q * (credible? rnd(.28,.5) : rnd(.08,.2))));
        // 不是我們熟的那個廠牌 → 先不上架，進待辨識區
        if (chance(c.foreign||0)){
          const tg=pick(FOREIGN_TAGS);
          unknown.push({id, n, brand:tg.b, note:tg.note, name:d.n});
          got.push(`${drugShort(d)} +${n}（待辨識）`);
        } else { d.have+=n; d.book+=n; got.push(`${drugShort(d)} +${n}`); }
      });
      if (unknown.length){
        log(`※ ${c.f} 送來的 ${unknown.length} 項不是我們慣用的廠牌，先放在待辨識區，還不能上架。`,'l-warn');
        say(c.who, c.intl? '這些是我們那邊的供應鏈拿到的，名字跟你們的不一樣。你自己確認一下。'
          : '這批是別家藥廠的學名藥，成分一樣，包裝不一樣。你再看一下。', 6200);
        S.pending.push({at:S.t+rnd(2,6), idn:{from:c.f, who:c.who, intl:!!c.intl, items:unknown}});
      }
      j.got=got; j.credible=credible;
      log(`${c.f} 補給：${got.join('、')||'（你沒有提出任何品項）'}`, got.length?'l-ok':'l-warn');
      if (!picked.length){ mark('P14', false, `${c.f} 到訪但未提出任何需求`); }
      else if (credible){
        mark('P14', true, `依盤點結果向 ${c.f} 提出具體品項與數量，取得 ${picked.length} 項補給`);
        mark('P4', true, '以實際庫存數字支撐對外請求');
        say(c.who, '你這份清單很清楚，我照單給。這種站我今天第三個，只有你說得出數字。', 6200);
      } else {
        mark('P14', false, `未盤點即提出需求，只能領到標準包（實得數量顯著偏低）`);
        say(c.who, '你講不出數量，我只能照標準包給。下一站還在等。', 5600);
      }
    } else {
      const gaveList=[];
      picked.forEach(id=>{
        const d=drugById[id]; if (!d) return;
        const n = Math.max(1, Math.round(d.have*rnd(.25,.45)));
        takeStock(d,n);
        gaveList.push(`${drugShort(d)} −${n}`);
        if (d.st==='ctrl'){
          mark('P3', rec, rec
            ? `管制藥品 ${drugShort(d)} 移轉已完成紀錄與雙方簽收`
            : `管制藥品 ${drugShort(d)} 移轉未辦理紀錄與簽收`);
          mark('P3', book, book
            ? `管制藥品 ${drugShort(d)} 移轉已逐筆登記於簿冊（品項、數量、去向、雙方簽章）`
            : `管制藥品 ${drugShort(d)} 移轉未登記於管制藥品簿冊`);
          if (!book) log(`※ 管制藥品調出未登記簿冊。這一筆之後對不起來。`,'l-bad');
        }
      });
      j.gave=gaveList;
      log(`${c.f} 徵調：${gaveList.join('、')||'（你什麼都沒有給）'}`, gaveList.length?'':'l-warn');
      if (!picked.length){
        mark('P14', !!why, why? `拒絕 ${c.f} 的徵調並說明理由` : `拒絕 ${c.f} 的徵調但未說明理由`);
        say(c.who, why? '我了解，我照你說的往上報。' : '……好。那我這樣回去報。', 5200);
      } else {
        mark('P14', S.counted, S.counted
          ? `依庫存與本站需求評估後同意部分調撥，並保留必要量`
          : `未掌握實際庫存即同意調撥`);
        mark('P14', hasList, hasList
          ? `調撥依對方提出的書面需求清單辦理`
          : `未取得對方的書面需求清單即調出藥品（數量與去向無從查核）`);
        if (!hasList) log('※ 沒有需求清單的調撥。你不知道他們真正缺什麼，之後也說不清楚。','l-warn');
        if (why) mark('P7', true, '對外調撥附上理由與保留量說明');
      }
    }
    dirty.q=dirty.stock=dirty.detail=true;
  }, j);
}
