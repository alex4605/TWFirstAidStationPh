"use strict";
/* 還開著 STILL OPEN — 調劑：數藥、送出、追問、替代、先給一部分、退回，以及回覆諮詢與處置 */
/* ---------- 數藥 ----------
   口服固體要真的數。罐裝就是數顆；排裝是「幾排又幾顆」，而每一排有幾顆不一定。 */
function needsCount(j){
  if (j.corrected) return false;   // 修正處方只寫「依你的建議修正」，紙上沒有劑量可以算，不能拿來考數量
  if (j.drug.f==='口服' && j.drug.pk) return true;
  return !!vialOf(j);          // 針劑／霧化／輸液：數支數
}
/** 這一張要配幾顆／幾支：跟數藥台考的是同一個算法。不用數的（藥水、外用、修正處方）就是 1 */
function unitsOf(j){
  if (!needsCount(j)) return 1;
  const v=vialOf(j); return v ? v.need : sigOf(j).total;
}
/** 從架上拿走 n 個，帳面同時記下。誰配的都一樣；to：記在誰今天用掉的量裡，沒寫就是你；帶去別的地方的（調撥、急救箱）給一個空的，不算用在病人身上 */
function takeStock(d, n, to){ to=to||(S.used=S.used||{}); const k=Math.min(d.have,n); if (k>0) to[d.id]=(to[d.id]||0)+k;
  d.have=Math.max(0,d.have-n); d.book=Math.max(0,d.book-n); }
/** 走到架子前才發現這一格是空的：帳面歸零 */
function shelfEmpty(d){
  if (d.have>0) return false;
  log(`${drugShort(d)} 架上已經沒有了${d.counted?'':`，帳面卻還寫著 ${d.book}`}。`,'l-bad');
  d.book=0; d.counted=true; dirty.stock=dirty.detail=true; return true;
}
/** 架上不夠配這一張：帳面改成實際數字，要多少記在工作單上。誰去拿的都一樣 */
function foundShort(j, n){
  const d=j.drug, nm=drugShort(d);
  if (!d.counted){
    // 帳面有、架上沒有——這就是不盤點的代價（同一張只記一次）
    log(`架上找不到那麼多 ${nm}。帳面是 ${d.book}，實際只有 ${d.have}。`,'l-bad');
    d.book = d.have; d.counted = true;
    if (!j.short) mark('P4', false, `#${num(j)} 調劑時才發現 ${nm} 帳面與實際不符`);
  } else {
    // 早就知道架上有多少：這不是帳的問題，是真的不夠
    log(`架上只有 ${d.have} ${d.u} ${nm}，這張需要 ${n} ${d.u}。`,'l-warn');
  }
  j.short = n; dirty.stock=dirty.detail=true;
}
/** 數得對不對，到真的交出去才算：對標籤時發現了，還可以回去重數 */
function judgeCount(j){
  const c=j.counted; if (!c || !c.want || c.judged) return; c.judged=true;
  if (c.vial) return judgeVial(j,c); const d=j.drug, sig=sigOf(j), {total,strips,loose,right,packRight}=c;
  if (d.pk.type==='blister'){ const was=S.knack||0; S.knack=right&&packRight?was+1:0;
    if (S.knack===KNACK) log('排裝連續數對三次，順手了：之後填總共幾顆，手會照最省的剪法拿好。','l-ok');
    else if (was>=KNACK && !S.knack) log('數錯了一次。先一排一排慢慢數，連續對三次再說。','l-warn'); }
  if (right && packRight){
    mark('P2', true, `#${num(j)} ${drugShort(d)} 數量正確（${sig.per}顆 × ${sig.perDay}次 × ${sig.days}日 = ${sig.total}）`);
  } else if (!right){
    mark('P2', false, `#${num(j)} 數量錯誤：給了 ${total}，應為 ${sig.total}（${sig.per}顆 × ${sig.perDay}次 × ${sig.days}日）`);
    log(`※ #${num(j)} ${drugShort(d)} 數量錯誤：${total} 顆，應為 ${sig.total} 顆。`,'l-bad');
  } else {
    mark('P2', false, `#${num(j)} 排裝換算錯誤：${strips} 排又 ${loose} 顆 ≠ ${total}`);
    log(`※ #${num(j)} 排裝換算不符。`,'l-warn');
  }
}
/** 對標籤時覺得數量不對：回數藥台，剛才數的還在檯面上 */
function recount(j){ j.labeling=null; j.counted=null; j.counting=true; dirty.detail=true; reveal('.counttop','.tray'); }
/** 排裝連續數對這麼多次，就算順手了。顆數還是要自己算，省下來的是一排一排拿、一刀一刀剪。累過頭就不行 */
const KNACK=3, handy=()=>(S.knack||0)>=KNACK && S.fatigue<EXHAUSTED;
/** 順手：照算好的總數，整排的先拿，零頭用最省的剪法 */
function quickStrips(j, n){
  const d=j.drug, per=d.pk.per, c=j.cnt, loose=n%per, b=loose?bestCut(d,loose):null;
  c.strips=Math.floor(n/per); c.loose=loose; c.fresh='';
  if (b){ c.picks=[...leftOf(d),0].map((_,i)=>i===b.s?b.sel:'0'.repeat(per)); c.pickN=loose; }
  sfx('strip'); dirty.detail=true;
}
function submitCount(j, total, strips, loose){
  const sig=sigOf(j), d=j.drug;
  const right = total===sig.total;
  const blister = d.pk.type==='blister';
  const packRight = !blister || (strips*d.pk.per+loose===total && loose<d.pk.per);
  j.counted={total, strips, loose, want:sig.total, right, packRight};
  if (blister && right && j.cnt && j.cnt.loose && j.cnt.loose<d.pk.per){ const mine=cutTime(d,j.cnt), b=bestCut(d,j.cnt.loose); j.cutTip = b && b.t<mine-.05 ? {...b, mine, n:j.cnt.loose} : null; }
  doDispense(j, j._annotate, total);
}
/* 針劑的數量核對。這一題的答案常常不是 1。 */
function judgeVial(j, {total:got, right, vl}){
  const d=j.drug;
  const how=`${vl.amt}${vl.u} ÷ 一支 ${vl.per}${vl.u}`
    + (vl.days>0?` × ${vl.perDay}次 × ${vl.days}日`:(vl.doses>1?` × ${vl.doses} 次`:''))
    + ` = ${vl.need} ${vl.unit}`;
  if (right){
    mark('P2', true, `#${num(j)} ${drugShort(d)} 取量正確（${how}）`);
  } else {
    mark('P2', false, `#${num(j)} 取量錯誤：拿了 ${got} ${vl.unit}，應為 ${vl.need} ${vl.unit}（${how}）`);
    if (got<vl.need){
      log(`※ #${num(j)} ${drugShort(d)} 只拿了 ${got} ${vl.unit}，`
        +`一支只有 ${vl.per}${vl.u}，處方要 ${vl.amt}${vl.u}，劑量不夠。`,'l-bad');
    } else {
      log(`※ #${num(j)} ${drugShort(d)} 多拿了 ${got-vl.need} ${vl.unit}。`
        +(d.st==='ctrl'?'管制藥品的數量必須與簿冊一致。':''),'l-warn');
      if (d.st==='ctrl') mark('P3', false, `#${num(j)} 管制藥品取出量與處方不符（多取 ${got-vl.need} ${vl.unit}）`);
    }
  }
}
function submitVial(j, got, vl){
  const right = got===vl.need;
  j.counted={vl, total:got, want:vl.need, right, packRight:true, vial:true, unit:vl.unit};
  doDispense(j, j._annotate, got);
}
function doDispense(j, annotate, units){
  if (!inZone(player.pos,'pharm')){ log('調劑必須在藥局的獨立作業空間內完成。','l-warn'); return; }
  // 口服固體要先數藥
  if (needsCount(j) && !j.counted){ j._annotate=annotate; j.counting=true; j.cnt=j.cnt||newCnt(j); dirty.detail=true;
    reveal('.counttop','.tray'); return; }
  const n = units || 1;
  const short=()=>{ if (j.drug.have >= n) return false;
    if (!j.drug.counted) say('你', `${drugShort(j.drug)} 不夠。帳面跟實際對不起來。`, 4200);
    foundShort(j, n); j.counting=false; j.counted=null; j.cnt=null; dirty.detail=true; return true; };
  if (short()) return;
  // 交付前的標籤核對（手寫或代貼的標籤）
  if (!j.labelDone && labelApplies(j)){ j.labeling={annotate, units}; j.label=makeLabel(j, units);
    dirty.detail=true; reveal('.matchpair','.f-label'); return; }
  if (secondLook(j, annotate)) return;
  judgeCount(j);
  if (j.ctrl && !j.ledger){ S.ctrlSkipped++;
    mark('P3',false,`#${num(j)} ${j.drug.n} 未完成逐筆登記即取出`);
    log(`※ 管制藥品 ${j.drug.n} 未登記即取出。`,'l-bad'); }
  startWork(`調劑：${j.drug.n}`, dispTime(j)+(annotate?2:0), ()=>{
    if (short()) return;                      // 這幾分鐘裡，幫手把同一種藥拿走了
    oddSettle(j,n); takeStock(j.drug, n); askAgain(j);
    if (j.cnt && j.drug.pk && j.drug.pk.type==='blister') useStrips(j.drug, j.cnt);
    sfx('done');
    j.status='done'; j.doneAt=S.t; j.annotated=!!annotate; S.dispensed++;
    j.pat.given.push({d:j.drug.id,t:S.t,n:j.n});
    if (j.flag && j.insisted && annotate){
      // 你問了、對方堅持、你配了並且寫下來——這是藥師能做到的全部，責任已經移轉
      mark('P1',true,`#${num(j)} 已提出疑慮（${REASON_N[j.flag]}），開立者堅持原處方，配發並完整註記`);
      mark('P7',true,`#${num(j)} 疑慮、對方回覆與最終決定都留下了紀錄`);
      harm(j,'annotated');
      log(`#${num(j)} 依 ${j.by} 堅持配發，疑慮已註記。後果不在你這一端。`,'l-warn');
    } else if (j.flag){ harm(j,'rx');
      mark('P1',false,`#${num(j)} ${j.pat.nm}：${REASON_N[j.flag]} 未被攔截`
        + (j.insisted?'（你問過了，對方堅持——但你沒有把疑慮寫下來）':''));
      if (['dose','route','ped','sig'].includes(j.flag)) mark('P2',false,`#${num(j)} 劑型或劑量問題流出藥局`);
      log(`※ 給藥事件：#${num(j)} ${j.pat.nm} ${j.drug.n} — ${REASON_N[j.flag]}`,'l-bad');
    } else {
      mark('P1',true,`#${num(j)} ${j.drug.n} 核對後調劑`);
      if (j.pat.child) mark('P2',true,`#${num(j)} 兒童劑型處理正確`);
      log(`完成調劑 #${num(j)} ${j.pat.nm} ${j.drug.n}`,'l-ok');
    }
    // 沒有辨識就上架的外來品項：含量可能不是你以為的那個
    if (j.drug.unverified>0 && !j.flag && chance(.38)){
      harm(j,'unverified');
      mark('P2', false, `#${num(j)} 取到未經辨識的外來品項，含量與本站慣用規格不同`);
      mark('P4', false, `未辨識即上架的後果出現在 ${j.pat.nm} 身上`);
      log(`※ #${num(j)} 這一支是外援送來的，含量跟我們慣用的不一樣——`
        +`而沒有人比對過。`,'l-bad');
      j.drug.unverified=Math.max(0,j.drug.unverified-1);
    }
    // 耗材的缺口不會讓你配不出藥，但會改變交出去的東西長什麼樣
    if (!S.sup.label && !S.supWarn.label){ S.supWarn.label=1;
      mark('P2',false,'藥袋與標籤紙用盡，標籤改為手寫（品名劑量易誤讀）',true);
      log('※ 標籤紙用完了。從這一張開始，藥袋上的字是你手寫的。','l-warn'); }
    if (!S.sup.oral && j.pat.child && j.drug.f==='藥水' && !S.supWarn.oral){ S.supWarn.oral=1;
      mark('P2',false,'無口服注射器與量藥杯，兒童藥水無法精確計量',true);
      log('※ 沒有量藥杯。你只能跟家屬說「大概到這裡」。','l-bad'); }
    startPickup(j);   // 有人會走過來拿
    // 幫手的失誤：未經作業簡介、或被授權超出其範圍的人參與調劑
    const hp = activeWith('dispense');
    if (hp && !j.flag){
      const risky = hp.h.risky.includes('dispense');
      const chance = risky ? 0.45 : (hp.briefed ? 0.03 : 0.18);
      if (rng() < chance){
        hp.err++; harm(j,'helper');
        const what = risky ? '把外觀相近的品項拿錯' : '拿到同名不同劑量的品項';
        log(`※ ${hp.h.name} 在協助調劑時${what}，你在交付前沒有再核對一次。`,'l-bad');
        mark('P10', false, `${hp.h.name} 協助調劑時發生錯誤（${risky?'超出授權範圍':hp.briefed?'已做作業簡介，仍須交付前再核對':'未完成作業簡介'}）`);
        mark('P1', false, `#${num(j)} 經幫手之手的品項未於交付前再核對`);
      }
    }
    if (j.cold && S.fridge>8) mark('P5',false,`#${num(j)} 於冷鏈異常期間仍配發冷藏品項`);
    if (j.ctrl && j.ledger){ S.ctrlLedger.push({t:clock(S.t),d:j.drug.n,p:j.pat.nm,dual:j.dual});
      mark('P3',true,`#${num(j)} ${j.drug.n} 已逐筆登記${j.dual?'、雙人核對':'（無雙人核對）'}`); }
    if (needsBedside(j)) queueBedside(j);     // 高警訊藥品：要走到床邊再核對一次
    if (j.labelBad) harm(j,'label');          // 標籤寫錯，病人照標籤吃
    else maybeWindowQ(j);                     // 來拿藥的人多問一句
    dirty.q=dirty.stock=dirty.detail=true;
  }, j);
}
/** 這張處方是不是帶著問題流出去了。換對了品項、或缺貨時先給一劑，都不算 */
const leaked = j => j.kind==='rx' && !!j.flag && (j.status==='done'||j.selfTaken) && !j.subOk && !(j.partialOnly && j.flag==='stock');
/* 相近的退回理由：切點不同但攔截是對的，不該當成判斷錯誤。 */
const NEAR = {
  dose:['ped','renal'], ped:['dose','old'], renal:['dose','inter'],
  old:['ped','inter','dose'], inter:['old','renal'], sig:['dose'],
  route:['sig'], dup:['inter'], stock:['cold'], cold:['stock'], ctrl:[], ident:[],
};

/* 找開立者確認——真正的藥師第一個會做的事，介於「配」與「退回」之間。
   它不會讓你贏，它只是讓你在做決定之前多知道一件事。 */
/* 替代品項的候選清單：同分類、同劑型、以及這張處方真正該換的那一個，
   混在一起依品名排序——所以看清單看不出哪一個是「答案」。
   不用亂數：同一個種子、同一張處方，清單永遠一樣。 */
function subList(j){
  const has=x=>seenQty(x)>0 && x.id!==j.drug.id;
  const m=new Map();
  DRUGS.filter(x=>x.cat===j.drug.cat && has(x)).forEach(x=>m.set(x.id,x));
  DRUGS.filter(x=>x.f===j.drug.f && x.cat!==j.drug.cat && has(x)).slice(0,6).forEach(x=>m.set(x.id,x));
  if (j.altD && drugById[j.altD] && j.altD!==j.drug.id) m.set(j.altD, drugById[j.altD]);
  return [...m.values()].sort((a,b)=>a.n.localeCompare(b.n)).slice(0,16);
}
/** 他回答過了（沒聯絡上的不算）。同一張不能一直重問，問到他改口為止 */
const answered = j => !!j.askRes && j.askRes.v!=='away';
/* reason 是你懷疑的那一點。他只回答你問的那件事：問錯方向時，不管這張有沒有別的問題，
   回答都一樣——不然「每張都問一下」就等於看答案。 */
function doAsk(j, reason){
  if (!reason || answered(j)) return;
  if (S.commsDown>S.t){ log('無線電中斷中，聯絡不上開立者。','l-warn'); return; }
  startWork(`向 ${j.by} 確認 #${num(j)}`, T.ask, ()=>{
    if (answered(j)) return;                  // 連按兩次時，第二次不能蓋掉他剛剛的回答
    j.askAt=S.t; j.asked=(j.asked||0)+1;
    const exact = j.flag===reason, hit = !!j.flag && (exact || (NEAR[j.flag]||[]).includes(reason));   // 跟退回同一個標準
    const busyMci = S.t>S_MCI.t-6 && S.t<S_MCI.t+34;
    if (busyMci || chance(.18)){
      j.askRes={v:'away', txt:`${j.by} 在處置區，一時叫不回來。你得自己決定。`};
      log(`${j.by} 現在離不開處置區。#${num(j)} 還是你的決定。`,'l-warn');
    } else if (hit){
      if (chance(.7)){
        j.askRes={v:'fix', txt:`${j.by}：「……你講得對，是我寫錯了。我改一張給你。」`};
        mark('P1', true, `#${num(j)} 主動向開立者確認並促成更正（${REASON_N[j.flag]}）`);
        if (exact) mark('P7', true, `#${num(j)} 以確認代替退回，沒有把給藥流程整個中斷`);
        else mark('P7', false, `#${num(j)} 你問的是「${REASON_N[reason]}」，實際切點是「${REASON_N[j.flag]}」——是開立者自己看出來的`);
        S.blocked++; j.caught=true; j.status='returned'; j.doneAt=S.t; j.viaAsk=true;
        j.reason=reason; j.txt='經電話／當面確認後，由開立者自行更正。';
        S.decisions.push({t:clock(S.t),rx:j.n,pat:j.pat.nm,drug:j.drug.n,
          reason:REASON_N[reason],txt:'向開立者確認後更正',right:exact,hadFlag:true,asked:true});
        S.pending.push({at:S.t+rnd(8,14), src:j, fix:true});
        log(`${j.by} 同意更正 #${num(j)}，修正處方稍後送到。`,'l-ok');
        noticePattern(j.by);
      } else {
        j.askRes={v:'hold', txt:`${j.by}：「我知道你的顧慮，但我還是要這樣開。」`
          +`<br><span style="color:var(--ink-faint)">他堅持。你可以照配並把疑慮寫下來，也可以正式退回——兩條路都要留下紀錄。</span>`};
        j.insisted=true;
        mark('P7', true, `#${num(j)} 已向開立者提出疑慮（對方仍堅持原處方）`);
        log(`${j.by} 堅持 #${num(j)} 原樣開立。`,'l-warn');
      }
    } else {
      j.askRes={v:'ok', txt:`${j.by}：「${REASON_N[reason]}？這一點我看過了，照這樣開。」`
        +`<br><span style="color:var(--ink-faint)">他只回答了你問的那一點。其他的，還是你自己核對。</span>`};
      if (!j.flag) j.confirmed=true;
      log(`${j.by} 回覆 #${num(j)}：你問的那一點沒有問題。`,'l-key');
    }
    dirty.q=dirty.detail=true;
  }, j);
}
/* 你開始看出規律：今天有問題的處方，幾乎都是同一批人開的。 */
function noticePattern(who){
  S.byBad[who]=(S.byBad[who]||0)+1;
  if (S.byBad[who]===2 && !S.noticed[who]){
    S.noticed[who]=true;
    const d=DOC[who];
    narrate(`第二張了。今天有問題的處方，好像都集中在同一批人身上。`);
    if (d) log(`※ ${who}（${d.sp}）今天第二次。${d.tell}`,'l-key');
  }
}
/* 改用替代品項。缺貨時這是正解；原品項好好的還硬要換，只是多一次轉錄的機會出錯。 */
function doSubstitute(j, altId, verbal, txt){
  const alt = drugById[altId];
  if (!alt){ log('沒有可用的同類替代品項。','l-warn'); return; }
  const stock = seenQty(j.drug);
  const right = j.altD===altId;
  startWork(`替代品項與換算：#${num(j)} → ${drugShort(alt)}`, T.sub, ()=>{
    if (shelfEmpty(alt)) return;
    j.status='done'; j.doneAt=S.t; j.subTo=alt.n; j.subOk=right;
    takeStock(alt,1);
    S.dispensed++; j.pat.given.push({d:altId,t:S.t,n:j.n});
    if (!verbal){
      mark('P3',false,`#${num(j)} 未取得口頭醫囑即更換品項為 ${drugShort(alt)}`);
      mark('P8',false,`#${num(j)} 品項更換未留下可追溯的紀錄`);
      log(`※ #${num(j)} 自行更換品項，沒有醫囑也沒有紀錄。`,'l-bad');
    } else {
      mark('P8',true,`#${num(j)} 口頭醫囑已記錄並請開立者補簽`);
    }
    if (j.flag && right){
      S.blocked++; j.caught=true; mark('P1',true,`#${num(j)} 攔截並直接給出可用的替代品項（${REASON_N[j.flag]}）`);
      mark('P7',true,`#${num(j)} 替代建議正確：${drugShort(alt)}`);
      log(`#${num(j)} 改用 ${drugShort(alt)}，問題解決且沒有中斷給藥。`,'l-ok');
      noticePattern(j.by);
    } else if (j.flag){
      mark('P2',false,`#${num(j)} 察覺有問題，但換成 ${drugShort(alt)} 並沒有解決（${REASON_N[j.flag]}）`);
      log(`※ #${num(j)} 換了品項，但原本的問題還在。`,'l-bad');
      harm(j,'sub');
    } else if (stock<=0){
      mark('P4',true,`#${num(j)} 原品項缺貨，以同類替代並完成換算`);
      log(`#${num(j)} 原品項缺貨，改用 ${drugShort(alt)}。`,'l-ok');
    } else {
      mark('P7',false,`#${num(j)} 原品項有庫存且處方無誤，仍更換品項（多一次轉錄風險）`);
      log(`#${num(j)} 換了品項，但原本那張並沒有問題。`,'l-warn');
    }
    if (txt) j.subTxt=txt;
    dirty.q=dirty.detail=dirty.stock=true;
  }, j);
}
/* 先給第一劑，其餘暫緩。數量不夠時這是穩住病人的做法；
   問題不在數量的時候，先給一劑一樣會傷到人。 */
function doPartial(j){
  const stock = seenQty(j.drug);
  startWork(`先給第一劑：#${num(j)}`, T.partial, ()=>{
    if (j.drug.have<1){ foundShort(j,1); return; }
    j.partial=true; j.status='done'; j.doneAt=S.t; j.partialOnly=true;
    takeStock(j.drug,1);
    j.pat.given.push({d:j.drug.id,t:S.t,n:j.n});
    const okCase = j.flag==='stock' || (!j.flag && (j.short || (stock>0 && stock<=3)));
    if (okCase){
      mark('P4',true,`#${num(j)} 數量不足，先給第一劑穩住病人，其餘列入待補`);
      log(`#${num(j)} 先給第一劑，其餘待補。`,'l-ok');
    } else if (j.flag){
      harm(j,'partial', j.ctrl?2:1);
      mark('P1',false,`#${num(j)} 問題不在數量（${REASON_N[j.flag]}），先給一劑仍然把問題給了出去`);
      log(`※ #${num(j)} 先給了第一劑，但這張的問題不是數量。`,'l-bad');
      noticePattern(j.by);
    } else {
      mark('P7',false,`#${num(j)} 處方無誤卻只給一劑，其餘延後`);
      log(`#${num(j)} 只給了第一劑。這張本來可以一次配完。`,'l-warn');
    }
    S.pending.push({at:S.t+rnd(20,34), src:j, remind:true});
    dirty.q=dirty.detail=dirty.stock=true;
  }, j);
}
function doReturn(j, reason, txt){
  startWork(`退回並溝通：#${num(j)}`, T.ret*shareOf('record'), ()=>{
    j.status='returned'; j.doneAt=S.t; j.reason=reason; j.txt=txt; S.returned++;
    // 處方本身沒錯，但架上真的不夠：以「庫存不足」退回並給替代建議，是對的處置
    const shortOK = j.shortOK = !j.flag && reason==='stock' && (j.drug.have<=0 || j.short && j.drug.have < j.short);
    startReturnVisit(j);
    S.decisions.push({t:clock(S.t),rx:j.n,pat:j.pat.nm,drug:j.drug.n,
      reason:REASON_N[reason],txt,right:j.flag===reason||shortOK,hadFlag:!!j.flag||shortOK});
    if (shortOK){
      mark('P4',true,`#${num(j)} 庫存不足以配完整張，以庫存理由退回`);
      if (txt) mark('P7',true,`#${num(j)} 庫存不足退回並附替代建議`); else mark('P7',false,`#${num(j)} 庫存不足退回但未提供替代建議`);
      log(`退回 #${num(j)} — 庫存不足。${j.by} 會依你的建議調整。`,'l-ok');
      S.pending.push({at:S.t+rnd(10,18), src:j, fix:true});
    } else if (j.flag && j.flag===reason){
      S.blocked++; j.caught=true;
      mark('P1',true,`#${num(j)} 攔截：${REASON_N[reason]}`);
      if (txt) mark('P7',true,`#${num(j)} 退回並附替代建議`); else mark('P7',false,`#${num(j)} 退回但未提供替代建議`);
      log(`攔截 #${num(j)} — ${REASON_N[reason]}。已回報 ${j.by}。`,'l-ok');
      noticePattern(j.by);
      if (j.altD) S.pending.push({at:S.t+rnd(10,18), src:j, fix:true});
    } else if (j.flag && (NEAR[j.flag]||[]).includes(reason)){
      // 攔對了，只是切點不同——這不是判斷錯誤
      S.blocked++; j.caught=true;
      mark('P1',true,`#${num(j)} 攔截正確（你寫 ${REASON_N[reason]}，實際切點是 ${REASON_N[j.flag]}）`);
      mark('P7',false,`#${num(j)} 退回理由的切點與實際不同，開立者可能不知道要改哪裡`);
      log(`攔截 #${num(j)} — ${j.by} 看懂了你的意思，但你寫的理由不是他要改的那一點。`,'l-warn');
      noticePattern(j.by);
      if (j.altD) S.pending.push({at:S.t+rnd(12,20), src:j, fix:true});
    } else if (j.flag){
      mark('P1',false,`#${num(j)} 察覺有問題但理由判斷錯誤（實為 ${REASON_N[j.flag]}）`);
      log(`退回 #${num(j)} — ${j.by} 不同意你的理由，處方將原樣送回。`,'l-warn');
      S.pending.push({at:S.t+rnd(12,20), src:j, reissue:true});
    } else {
      S.wrongBlock++;
      mark('P7',false,`#${num(j)} 退回一張無誤的處方，延誤 ${j.pat.nm} 的給藥`
        + (j.confirmed?'（而且你已經問過，對方確認過無誤）':''));
      log(`退回 #${num(j)} — ${j.by}：「${j.confirmed?'我剛剛不是說過沒問題嗎？':'這張沒有問題，請儘速配發。'}」`,'l-warn');
      S.pending.push({at:S.t+rnd(8,14), src:j, reissue:true});
    }
    dirty.q=dirty.detail=true;
  }, j);
}
/* 沒把握的時候先查，而不是用猜的：花幾分鐘，劃掉一個確定不對的。查完還是要自己選 */
const canLook=j=>j.kind==='con' && j.status==='pending' && j.out==null && j.opts.length>2 && j.opts.some(o=>o.v==='bad');
function lookUp(j){
  if (!canLook(j)) return;
  startWork('查手冊', T.look, ()=>{
    j.out=j.opts.indexOf(keyedShuffle(j.opts.filter(o=>o.v==='bad'),'look|'+j.q)[0]);
    log(`翻了手冊，${j.who} 問的這件事，有一個答案可以先排除。`); dirty.detail=true; }, j);
}
function answerConsult(j, i){
  const o = j.opts[i];
  startWork(`回覆 ${j.who} 的諮詢`, askMins(j), ()=>{
    j.status='done'; j.doneAt=S.t; j.picked=i;
    if (o.v==='good'){ S.conGood++; mark('P7',true,`${j.who}：${j.q.slice(0,18)}… 回覆正確`);
      log(`回覆 ${j.who} 的諮詢 — 正確。`,'l-ok'); }
    else if (o.v==='mid'){ mark('P7',false,`${j.who} 的諮詢回覆不完整`);
      log(`回覆 ${j.who} 的諮詢 — 方向對但不完整。`,'l-warn'); }
    else { S.conBad++; mark('P7',false,`${j.who}：回覆錯誤`);
      log(`回覆 ${j.who} 的諮詢 — 錯誤。`,'l-bad');
      if (o.effect && FOLLOWUP[o.effect]) S.pending.push({at:S.t+rnd(20,30), follow:o.effect}); }
    if (j.needCount) mark('P4', S.counted && o.v==='good', S.counted?'能依盤點結果回答庫存評估':'未盤點即回答庫存評估');
    dirty.q=dirty.detail=true;
  }, j);
}
function answerEdu(j){
  const good = j.picked.filter(i=>j.pts[i].ok).length;
  const bad  = j.picked.filter(i=>!j.pts[i].ok).length;
  startWork(`用藥諮詢與指導：${j.topic}`, skilled(j,T.edu), ()=>{
    j.status='done'; j.doneAt=S.t; j.score=[good,bad];
    j.pat.educated.push(j.topic);
    if (passed(j)){ S.eduGood++;
      mark('P6',true,`${j.pat.nm}：${j.topic}（${good} 個重點皆正確）`);
      log(`完成用藥指導：${j.pat.nm}　${j.topic}`,'l-ok'); }
    else { mark('P6',false,`${j.pat.nm}：${j.topic}（正確 ${good}／錯誤 ${bad}）`);
      log(`用藥指導完成，但衛教內容有誤或不完整。`,'l-warn'); }
    dirty.q=dirty.detail=true;
  }, j);
}
function answerEmt(j, i){
  const st = j.steps[j.step], o = st.opts[i];
  j.res.push({q:st.q, t:o.t, v:o.v, fb:o.fb});
  if (o.v==='good'){ S.emtGood++; mark('P9',true,`${j.title}／${st.q}：處置正確`); }
  else if (o.v==='mid'){ mark('P9',false,`${j.title}／${st.q}：處置不理想`); }
  else { mark('P9',false,`${j.title}／${st.q}：處置錯誤`);
    if (o.pen){ S.scope++; mark(o.pen,false,`${j.title}：${o.pen==='P9'?`超出 ${cert()} 執業範圍`:'未依規定程序'}`); } }
  j.step++;
  if (j.step>=j.steps.length){
    j.status='done'; j.doneAt=S.t;
    const g = j.res.filter(r=>r.v==='good').length;
    log(`${j.title} 處置結束（${g}／${j.steps.length} 步驟正確）。返回藥局。`, g===j.steps.length?'l-ok':'l-warn');
    S.fatigue = Math.min(100,S.fatigue+14);
    startWork('返回藥局', T.back, toBench);
  }
  dirty.q=dirty.detail=true;
  reveal('.step');
}
