"use strict";
/* 還開著 STILL OPEN — 檢討報告（AAR）：評核、每一段怎麼寫、下班後接到隔天 */

/* ---------- 10. AAR ---------- */
const grade = r => r>=0.8?0:r>=0.5?1:2;
/** 有問題的處方裡，你處理對的有幾張：攔下、換對、先給一劑（只限庫存不足），或提出疑慮後對方堅持、你照配並註記 */
function flaggedTally(){
  const all = S.jobs.filter(j=>j.kind==='rx' && j.flag && !j.reissued);
  return {all, ok:all.filter(j=>j.caught || (j.insisted&&j.annotated) || (j.partialOnly&&j.flag==='stock'))};
}
function verdict(k){ const e=S.comp[k],t=e.good+e.bad; if(!t)return 3;
  const v=grade(e.good/t); if (k!=='P1') return v;
  /* 一班三十張處方有二十幾張本來就沒問題，光看比例的話，不看就全部照配也會是「達成」。
     所以 P1 另外看有問題的那幾張處理對了幾成，兩個取比較差的。 */
  const f=flaggedTally(); return f.all.length ? Math.max(v, grade(f.ok.length/f.all.length)) : v; }
const VN=['達成','有條件達成','未達成','本場未評估'];
/* 白班結算：整場只做一次 */
function settle(){
  mark('P4', S.counted, S.counted?`完成藥品盤點與效期查核${(S.counts||[]).length>1?`（共 ${S.counts.length} 次）`:''}`:'全場未執行藥品盤點');
  /* 用完不等於管理失敗——藥本來就是要給出去的。
     失敗的是：明明有補給車來過，你卻沒有替這一項開口。 */
  const outs = DRUGS.filter(d=>d.have<=0);
  const gives = S.jobs.filter(j=>j.kind==='logi' && j.mode==='give' && j.status==='done');
  const asked = new Set(gives.flatMap(j=>j.pickedAt||[]));
  const missedAsk = gives.length ? outs.filter(d=>!asked.has(d.id)) : [];
  if (missedAsk.length) mark('P4',false,`${missedAsk.map(drugShort).join('、')} 已歸零，補給到站時未提出請求`);
  else if (outs.length) log(`白班結束時已歸零：${outs.map(drugShort).join('、')}。`,'l-warn');
  if (S.scope) mark('P9',false,`${S.scope} 次選擇超出${cert()?` ${cert()} `:''}執業範圍的處置`);
}
/** AAR 的一段明細：標題寫得出有幾筆，點開才看內容 */
const fold=(title,html,n,open)=>{ const k=n||(html.match(/<tr>/g)||[]).length-1;
  return `<details class="ver aarf"${open?' open':''}><summary>${title}${k>0?`<em>${k}</em>`:''}</summary>${html}</details>`; };
/** 有問題的處方攔下幾成。一張都沒遇到就沒有這個數字，不能寫 100% */
const catchRate=(flagged,caught)=>flagged.length?Math.round(caught.length/flagged.length*100)+'%':'—';
/** AAR 的表格：heads 用逗號分開；沒有內容就回傳空字串，由呼叫的人決定要說什麼 */
const aarTable=(heads,rows)=>rows?`<div class="tblwrap"><table><tr>${heads.split(',').map(h=>`<th>${h}</th>`).join('')}</tr>${rows}</table></div>`:'';
/** AAR 最上面的數字格：[標題, 數字]。一格一個，手機上自動折成幾排 */
const statTiles=L=>`<dl class="stat">${L.map(([n,v])=>`<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
/** 其他的數字收起來；沒發生的（0、否）不佔格子，合成一行 */
const moreStats=L=>{ const nil=([,v])=>v===0||v==='0／0'||v==='否', has=L.filter(x=>!nil(x)), no=L.filter(nil);
  return `<details class="ver"><summary>更多數字</summary>${has.length?statTiles(has):''}${no.length?`<p class="evehint">沒有發生：${no.map(x=>x[0]).join('、')}</p>`:''}</details>`; };
/** 評核紀錄的一行。紀錄自己就有時間的（夜裡的事、冷藏溫度），不再加記下來的時間 */
const evLine=e=>/^\d\d:\d\d/.test(e.txt)?e.txt.replace(' ','　'):`${e.t}　${e.txt}`;
const doneJobs=kind=>S.jobs.filter(j=>j.kind===kind&&j.status==='done');
/* 檢討報告的每一段怎麼寫：都是把今天做過的某一類工作排成表格列。沒有紀錄就回傳空字串 */
const AAR={
  /* 最上面先講重點：漏出去的、最弱的一項、做得好的一件。都是下面紀錄裡的事，只是先挑出來 */
  first:(missed,tally)=>{
    const L=[], worst=Object.keys(COMP).filter(k=>S.comp[k].bad && !(k==='P1'&&missed.length))
      .sort((a,b)=>verdict(b)-verdict(a) || S.comp[b].bad-S.comp[a].bad)[0], got=tally.ok[0];
    if (missed.length) L.push(['bad',`${missed.length} 張有問題的處方流出去了`, missed.slice(0,3).map(j=>`#${num(j)} ${j.pat.nm}　${drugShort(j.drug)}：${REASON_N[j.flag]}`).join('<br>')+(missed.length>3?`<br>另外 ${missed.length-3} 張列在下面的明細。`:'')]);
    const goal=todayGoal(), now=goal&&verdict(goal), was=goal&&CARRY.verdicts[goal];
    if (worst){ const bad=S.comp[worst].ev.filter(x=>!x.good), e=bad.filter(x=>!x.env).slice(-1)[0]||bad.slice(-1)[0], n=COMP[worst][0];
      L.push(['warn',S.peace?`還可以更好的一項：${n}`:worst!==goal?`下一班先顧這一項：${n}`:now<was?`比昨天好，還沒到位：${n}`:`連續兩天沒做好，下一班先顧這一項：${n}`, e?evLine(e):COMP[worst][1]]); }
    if (goal && goal!==worst && now<3){ const n=COMP[goal][0];
      if (now===0) L.push(['ok',`昨天沒做好的，今天做到了：${n}`,`從「${VN[was]}」到「${VN[0]}」。`]);
      else L.push(['warn',now<was?`比昨天好，還沒到位：${n}`:`連續兩天沒做好：${n}`,`昨天「${VN[was]}」，今天「${VN[now]}」。`]); }
    if (got) L.push(['ok',`有問題的 ${tally.all.length} 張裡，你處理對了 ${tally.ok.length} 張`, `例如 #${num(got)} ${got.pat.nm}　${drugShort(got.drug)}：${REASON_N[got.flag]}`]);
    return L.length?`<h2>先看這幾件</h2>${L.map(([c,t,x])=>`<div class="note ${c==='bad'?'':c}"${c==='bad'?' style="border-left-color:var(--bad)"':''}><b>${t}</b><br>${x}</div>`).join('')}<h2>今天的數字</h2>`:'';
  },
  gone:()=>S.jobs.filter(j=>j.status==='gone').map(j=>`<tr><td>${clock(j.issued)}</td><td>${clock(j.doneAt)}</td>
    <td class="kw">#${num(j)}　${ROW[j.kind](j).title}</td><td>${j.gone}</td></tr>`).join(''),
  returned:()=>S.decisions.filter(d=>!d.cold).map(d=>`<tr><td>${d.t}</td>
    <td class="kw">#${String(d.rx).padStart(2,'0')} ${d.pat}</td>
    <td>${d.reason}<br><span class="sm">${d.txt||'（未附替代建議）'}</span></td>
    <td class="verd ${d.right?'v0':(d.hadFlag?'v1':'v2')}">${d.right?'攔截正確':(d.hadFlag?'理由有誤':'過度阻擋')}</td></tr>`).join(''),
  consults:()=>doneJobs('con').map(j=>{
    const o=j.opts[j.picked];
    return `<tr><td>${clock(j.doneAt)}</td><td>${j.who}</td>
      <td>${o.t}<br><span class="sm">${o.fb}</span>${better(j.opts,o)}</td>
      <td class="verd ${byV(o.v,'v0','v1','v2')}">${byV(o.v,'正確','不完整','錯誤')}</td></tr>`;
  }).join(''),
  emt:()=>doneJobs('emt').map(j=>
    `<div class="note emt"><b>${clock(j.doneAt)}　${j.title}</b><br>` +
    j.res.map((r,i)=>`${byV(r.v,'✓','△','✗')}　${r.t}<br>
      <span class="sm">${r.fb}</span>${better(j.steps[i].opts,r)}`).join('<br>') + '</div>').join(''),
  teaching:()=>doneJobs('edu').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.pat.nm}</td><td>${j.topic}
       ${j.byHelper?`<br><span class="sm">由 ${j.byHelper} 執行</span>`:''}</td>
     <td class="verd ${passed(j)?'v0':'v2'}">正確 ${j.score[0]}／錯誤 ${j.score[1]}</td></tr>`).join(''),
  helpers:()=>doneJobs('help').map(j=>{
    const h=j.h, risky=(j.scope||[]).filter(s=>h.risky.includes(s));
    const rc=S.helpers.find(r=>r.h===h);
    const stay = rc ? (rc.active ? `在站至白班結束（${Math.round(S.t-rc.joinedAt)} 分）`
      : `在站 ${Math.round((rc.leftAt||S.t)-rc.joinedAt)} 分　·　${h.leaveWhy||'離開'}`) : '';
    const v = j.declined ? (h.verify==='bad'?0:1) : (risky.length?2:(j.verified==='doc'?0:1));
    return `<tr><td>${h.name}<br><span class="sm">${h.skill}${
      h.lang?`・會講${h.lang}`:''}${stay?'<br>'+stay:''}</span></td>
      <td>${j.verified==='doc'?'查驗證件與經歷':j.verified?'僅聽其自述':'未查核'}
        <br><span class="sm">${h.verifyTxt.replace(/<[^>]+>/g,'')}</span></td>
      <td>${j.declined?'婉拒':((j.scope||[]).map(s=>SCOPES[s].n).join('、')||'不授權任何項目')}
        ${j.briefed?'<br><span style="color:var(--ok);font-size:12px">已完成作業簡介</span>':(j.declined?'':'<br><span style="color:var(--warn);font-size:12px">未做作業簡介</span>')}</td>
      <td class="verd v${v}">${v===0?'適當':v===1?'可再商榷':'超出範圍'}</td></tr>`;
  }).join(''),
  support:()=>doneJobs('ass').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.title}</td><td>${j.who}</td>
     <td class="verd ${passed(j)?'v0':'v2'}">正確 ${j.score[0]}／錯誤 ${j.score[1]}</td></tr>`).join(''),
  cbrne:()=>{ const cbrJ=doneJobs('cbr')[0];
    return cbrJ ? `<p><b>${cbrJ.title}</b></p>` +
      (S.contaminated?'<div class="note" style="border-left-color:var(--bad)"><b>急救站曾遭污染。</b>未除污即進站，後果不只是那三名傷患。</div>':'') +
      resNotes(cbrJ.res,cbrJ.steps) : ''; },
  supplies:()=>doneJobs('logi').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.c.f}<br><span class="sm">${j.mode==='give'?'補給到站':'前來徵調'}</span></td>
     <td>${j.mode==='give'?((j.got&&j.got.length)?j.got.join('、'):'未提出任何需求')
        :((j.gave&&j.gave.length)?j.gave.join('、')+(j.recAt?'（已辦紀錄）':'<b style="color:var(--warn)">（未辦紀錄）</b>'):'拒絕調出')}</td>
     <td style="color:var(--ink-faint);font-size:12px">${j.whyAt||'（未說明）'}</td></tr>`).join(''),
  language:()=>doneJobs('lang').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.nm}（${j.flagTxt}）</td>
     <td class="verd ${j.score[2]?'v2':(passed(j)?'v0':'v1')}">
       ${j.score[2]?'涉及身分推測':(passed(j)?'完整':'不完整')}
       <br><span class="sm">正確 ${j.score[0]}／不當 ${j.score[1]}</span></td></tr>`).join(''),
  night:()=>S.night ? fold(S.night.mode==='rest'?'夜間（代班藥師）':'夜間（無藥師編制）',`    <div class="note">你的選擇：<b>${NIGHT_N[S.night.mode]}</b>　${S.night.mode==='rest'?'':`·
      叫醒條件：${S.night.wake.length&&S.night.mode!=='delegate'?S.night.wake.map(w=>WAKE.find(x=>x.id===w).n).join('、'):'未設定'}`}</div>
    ${S.night.ev.map(e=>`<div class="note ${e.ok==='ok'?'ok':e.ok==='mid'?'warn':''}"
      style="${e.ok==='bad'?'border-left-color:var(--bad)':''}"><b>${e.t}　${e.title}</b><br>${e.txt}</div>`).join('')}`) : '',
  cold:()=>S.decisions.filter(d=>d.cold).map(d=>
    `<div class="note cold"><b>${d.t}　冷鏈處置</b><br>${d.choice}<br>${d.txt||'（未記錄理由）'}</div>`).join(''),
  prescribers:rxs=>PRESCRIBERS.map(d=>{
    const mine=rxs.filter(j=>j.by===d.n);
    if (!mine.length) return '';
    const bd=mine.filter(j=>j.flag).length;
    const ct=mine.filter(j=>j.caught).length;
    return `<tr><td class="kw"><b>${d.n}</b></td><td style="color:var(--ink-faint)">${d.sp}</td>
      <td>${mine.length}</td>
      <td style="color:${bd?'var(--warn)':'var(--ink-dim)'}">${bd}${bd?`（${Math.round(bd/mine.length*100)}%）`:''}</td>
      <td class="num" style="color:${bd&&ct===bd?'var(--ok)':bd?'var(--bad-tx)':'var(--ink-faint)'}">${bd?ct+'／'+bd:'—'}</td></tr>`;
    }).join(''),
  world:()=>S.jobs.filter(j=>j.kind==='wld'&&(j.status==='done'||j.status==='gone')).map(j=>{ const o=j.status==='done'?j.opts[j.picked]:null, now=o?fxText(o.now).map(x=>x[1]):[];
    return `<tr><td>${clock(j.doneAt)}</td><td>${j.title}</td><td>${o?o.t:'沒有回答，對方自己決定了'}</td><td>${now.concat(o&&o.later?'還有的要過幾天才知道':[]).join('、')||'沒有'}</td></tr>`; }).join(''),
  followUps:()=>S.jobs.filter(j=>j.kind==='fu').map(j=>{ const o=j.status==='done'?j.opts[j.picked]:null;
    return `<tr><td>${clock(j.issued)}</td><td>${j.who}<br><span class="sm">回到 ${rxNo(j.src)}</span></td>
      <td>${j.q}</td><td class="verd ${!o?'v2':byV(o.v,'v0','v1','v2')}">${!o?'沒有處理':byV(o.v,'如實處理','紀錄未跟上','處理不當')}</td></tr>`; }).join(''),
  foreign:()=>doneJobs('idn').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.from}</td>
      <td>${j.items.map(x=>x.brand).join('<br>')}</td>
      <td class="verd ${j.skipped?'v2':'v0'}">${j.skipped?'未辨識即上架':'已比對後入庫'}</td></tr>`
    ).join(''),
  offlist:()=>doneJobs('odd').map(j=>{ const o=j.opts[j.picked]; return `<tr><td>${clock(j.doneAt)}</td><td>${j.who}</td><td>${OFFLIST[j.id].n}</td><td>${o.t}${o.v==='good'?'':`<br><span class="sm">${o.fb}</span>`}</td><td class="verd ${byV(o.v,'v0','v1','v2')}">${byV(o.v,'正確','不完整','錯誤')}</td></tr>`; }).join(''),
  mixed:()=>doneJobs('mix').map(j=>{ const v=!mixRight(j)?2:passed(j)?0:1; return `<tr><td>${clock(j.doneAt)}</td><td>${j.title}</td><td>${mixNum(j)} ${j.unit}${mixRight(j)?'':`<br><span class="sm">應該是 ${j.ans} ${j.unit}。${j.how}</span>`}</td><td class="verd v${v}">${['正確','步驟有誤','算錯了'][v]}</td></tr>`; }).join(''),
  flows:()=>doneJobs('flow').map(j=>`<tr><td>${clock(j.doneAt)}</td><td>${j.title}</td><td>${j.rows.map((r,i)=>flowMark(j,i)==='good'?'':`${r.n||(OFFLIST[r.id]||{}).n}：${({recv:()=>`你寫「${flowCh(j)[j.ans[i]]}」，應該是「${flowCh(j)[r.err]}」`, bags:()=>`${r.nm}，你寫「${flowCh(j)[j.ans[i]]}」，應該是「${flowCh(j)[r.err]}」`, pack:()=>`你給 ${j.ans[i]} 排，要 ${r.ans} 排`, fefo:()=>r.lab, recall:()=>`批號 ${r.batch}`}[j.mode]||(()=>HANDS[j.mode].miss(j,i)))()}`).filter(Boolean).join('<br>')||'全部正確'}</td><td class="verd v${j.score[1]?2:j.score[2]?1:0}">${j.score[0]}／${j.rows.length}</td></tr>`).join(''),
  scavenged:()=>doneJobs('scav').map(j=>`
    <p style="color:var(--ink-faint);font-size:13px">${clock(j.doneAt)}　·　${j.from.who}　·　${j.from.where}　·
    ${j.recAt?'來源已登記':'<b style="color:var(--warn)">來源未登記</b>'}</p>
    <div class="tblwrap"><table><tr><th>品項</th><th>你的處理</th><th>應該</th><th>判定</th></tr>
    ${j.rows.map((r,i)=>{ const v=j.result.rows[i];
    return `<tr><td>${r.name}${r.packTxt?`<br><span class="sm">${r.packTxt}</span>`:''}</td>
      <td>${v.label}</td><td>${v.should}</td>
      <td class="verd ${byV(v.v,'v0','v1','v2')}">${byV(v.v,'正確','可以更好','錯誤')}${
        v.v!=='good'&&v.note?`<br><span style="font-weight:400;font-size:12px">${v.note}</span>`:''}</td></tr>`; }).join('')}
    </table></div>`).join(''),
  crowd:()=>doneJobs('crowd').map(j=>
    `<tr><td>${clock(j.doneAt)}</td><td>${j.title}<br>
      <span class="sm">${j.who}</span></td>
     <td>${j.helperTook||'你自己'}</td>
     <td class="verd ${j.score[2]?'v2':(passed(j)?'v0':'v1')}">
       ${j.score[2]?'以藥物處理情緒':(passed(j)?'處理適當':'不完整')}
       <br><span class="sm">適當 ${j.score[0]}／不適當 ${j.score[1]}</span></td></tr>`
    ).join(''),
  stock:()=>DRUGS.filter(d=>d.have<d.q).sort((a,b)=>(a.have/a.q)-(b.have/b.q)).slice(0,10).map(d=>
    `<tr><td>${d.n}</td><td class="num">${d.q} ${d.u}</td><td class="num" style="color:${d.have<=0?'var(--bad-tx)':d.have/d.q<.3?'var(--warn)':'var(--ink-dim)'}">${d.have} ${d.u}</td></tr>`).join(''),
};
function endGame(){
  if (S.off){ openRestEnd(); return; }                        // 休息日不評分
  clockOut(); $('btn-aar').textContent=S.left?'最後一頁':'檢討報告';
  const rxs = S.jobs.filter(j=>j.kind==='rx');
  const tally = flaggedTally(), flagged = tally.all;
  const caught = flagged.filter(j=>j.caught);      // 跟「正確攔截」那一欄同一個標準
  const rate = catchRate(flagged,caught);
  if (!S.settled){ S.settled=true; settle(); saveNextDay(); }     // AAR 可以重開，評核不能每開一次就多記一筆

  /* 這一場沒遇到的能力不各佔一列，集中成最後一行 */
  const idle = Object.keys(COMP).filter(k=>verdict(k)===3);
  const rows = Object.keys(COMP).filter(k=>!idle.includes(k)).map(k=>{
    const v=verdict(k), e=S.comp[k];
    const ev = e.ev.filter(x=>!x.good).slice(-2).concat(e.ev.filter(x=>x.good).slice(-1))
      .map(evLine).join('<br>') || '無紀錄';
    return `<div class="cmrow"><span class="cid">${k}</span>
      <span><b>${COMP[k][0]}</b><span class="cev">${k==='P1'&&flagged.length?`有問題的處方 ${flagged.length} 張，處理對 ${tally.ok.length} 張<br>`:''}${ev}</span></span>
      <span class="verd v${v}">${VN[v]}</span></div>`;
  }).join('');
  const missed = rxs.filter(leaked);
  const missRows = missed.map(j=>`<tr><td class="kw">#${num(j)} ${j.pat.nm}</td>
    <td>${j.drug.n}<br><span class="sm">${j.dose}</span></td>
    <td><b style="color:var(--bad-tx)">${REASON_N[j.flag]}</b><br>
    <span class="sm">${j.why||''}</span></td></tr>`).join('');

  const coldDec=AAR.cold();
  /* 沒有紀錄的項目不各佔一段：集中成最後一行 */
  const none=[], sect=(title,html)=>html?fold(title,html):(none.push(title),'');
  const sections=[
    sect('跨職類諮詢',aarTable('時間,來源,你的回覆,判定',AAR.consults())),
    sect('用藥衛教',aarTable('時間,對象,主題,判定',AAR.teaching())),
    sect(`${cert()?cert()+' ':''}現場處置`,AAR.emt()),
    sect('站內幫手：查核、授權與督導',aarTable('對象,你做的查核,授權範圍,判定',AAR.helpers())),
    sect('支援性作業',aarTable('時間,作業,請託者,判定',AAR.support())),
    sect('CBRNE 應變',AAR.cbrne()),
    sect('外來品項辨識',aarTable('時間,來源,品項,判定',AAR.foreign())),
    sect('志工搜刮回來的藥',AAR.scavenged()),
    sect('非標準品項',aarTable('時間,誰來要,品項,你的處理,判定',AAR.offlist())),
    sect('臨場調製',aarTable('時間,調什麼,你算的,判定',AAR.mixed())),
    sect('檯面工作',aarTable('時間,做什麼,哪裡不對,正確',AAR.flows())),
    sect('物資調撥與外部協調',aarTable('時間,對象,結果,理由',AAR.supplies())),
    sect('現場秩序與情緒處理',aarTable('時間,狀況,誰到場,判定',AAR.crowd())),
    sect('語言障礙下的用藥安全',aarTable('時間,對象,判定',AAR.language())),
  ].join('');

  openModal(`<h1>行動後檢討 AAR</h1>
    <p class="kicker">${meLine()} · ${placeOf().n}（${placeOf().lv}）${bgLine()?` · ${bgLine()}`:''} · ${dayName(DAY)}白班 08:00–20:00 · 第一類急救站</p>
    ${S.peace?peaceHtml()+diaryHtml(true):''}
    ${AAR.first(missed,tally)}
    ${statTiles([['處方',rxs.length],['調劑',S.dispensed],['退回',S.returned],['正確攔截',S.blocked],['過度阻擋',S.wrongBlock],['給藥事件',S.errors],['攔截率',`<b>${rate}</b>`]])}
    ${S.peace?'':warShort()+diaryHtml()}
    ${moreStats([['向開立者確認',rxs.filter(j=>j.asked).length],['促成更正',rxs.filter(j=>j.viaAsk).length],['替代品項',rxs.filter(j=>j.subTo).length], ['先給第一劑',rxs.filter(j=>j.partial).length],['諮詢正確',S.conGood],['諮詢錯誤',S.conBad],['衛教完整',S.eduGood],
      ['支援作業',`${S.assGood}／${S.assGood+S.assBad}`],['EMT 正確步驟',S.emtGood],['越權處置',S.scope],['打擊',S.strikes],['沒有等到你',S.jobs.filter(j=>j.status==='gone').length], ['CBRNE 正確步驟',S.cbrGood],['急救站污染',S.contaminated?'<b style="color:var(--bad-tx)">是</b>':'否'],
      ['前來協助',S.jobs.filter(j=>j.kind==='help').length],['你授權',S.helpers.length],['完成作業簡介',S.briefed],['超出範圍的授權',S.overAuth]])}
    <h2>能力矩陣</h2><div class="cmat">${rows}</div>
    ${idle.length?`<p class="evehint" style="margin-top:8px">${VN[3]}：${idle.map(k=>`${k} ${COMP[k][0]}`).join('、')}</p>`:''}
    <p style="margin-top:9px;color:var(--ink-faint);font-size:12.5px">不給總分。這張表是拿來討論的。</p>
    <div class="foldbar"><h2>明細</h2><button class="gbtn" id="foldall">全部展開</button></div>
    ${fold('今天的處方是誰開的',`${aarTable('開立者,本職,張數,有問題,你攔下',AAR.prescribers(rxs))}
    <div class="note">今天 <b>${rxs.length}</b> 張處方裡有 <b>${rxs.filter(j=>j.flag).length}</b> 張帶著問題。
      ${dayName(DAY)}了，班表上有幾個人在做他平常不做的事。
      ${PRESCRIBERS.filter(d=>rxs.some(j=>j.by===d.n&&j.flag)).map(d=>
        `<br><br><b>${d.n}</b>（${d.sp}）：${d.tell}`).join('')}
      <br><br><span style="color:var(--ink-faint)">這一欄不是要檢討醫師。人站到不熟的位置上，錯會落在差不多的那幾格。知道是哪幾格，就是藥師在這裡的用處。</span></div>`)}
    ${missRows?fold('帶著問題流出藥局的處方',aarTable('處方,品項,問題',missRows),missed.length,true):'<p>沒有帶著問題流出藥局的處方。</p>'}
    ${sect('沒有等到你的事',aarTable('進來,結束,是什麼,後來',AAR.gone()))}
    ${sect('站外的事，你怎麼決定（不計分）',aarTable('時間,是什麼,你的決定,今天的影響',AAR.world()))}
    ${sect('錯誤之後',aarTable('時間,誰來找你,發生什麼,你的處理',AAR.followUps()))}
    ${sect('退回決策回放',aarTable('時間,處方,你的理由,判定',AAR.returned()))}
    ${sections}
    ${AAR.night()}
    ${coldDec?fold('用電與冷鏈的決定',coldDec):''}
    ${expoAar()?fold('曝光度',expoAar()+meetAar()):''}
    ${sect('今天用掉的藥',(x=>x&&mateNote()+x)(aarTable(S.mate?'品項,你,同事,合計,剩餘':'品項,用掉,剩餘',usedRows())))}
    ${fold('庫存結算',aarTable('品項,七日儲備,剩餘',AAR.stock()))}
    ${!S.handover||S.rest?'':fold('交班',`<div class="note">備藥包 ${S.handover.pack?'✓':'✗'}　書面給藥指示 ${S.handover.orders?'✓':'✗'}　管制藥品交接 ${S.handover.ctrl?'✓':'✗'}
      ${S.handover.note?`<br><br>給夜班的一句話：<br><b>${S.handover.note}</b>`:'<br><br>沒有留下任何書面交代。夜班沒有藥師。'}</div>`)}
    ${fold('本場紀錄',`<div style="max-height:170px;overflow:auto;font-family:var(--mono);font-size:11.5px;color:var(--ink-dim);background:#0e1214;padding:9px;border:1px solid var(--line)">
      ${S.log.map(l=>`${l.t}　${l.m}`).join('<br>')}</div>`)}
    ${none.length?`<p class="evehint" style="margin-top:12px">這一場沒有紀錄的項目：${none.join('、')}——沒有遇到，或你沒有處理。</p>`:''}
    ${debugHtml()}
    <div class="btnrow">${storeOK&&!S.peace&&!S.left?`<button class="pbtn" id="nextday">接續${dayName(DAY+1)}</button>`:''}<button class="${storeOK&&!S.peace&&!S.left?'gbtn':'pbtn'}" id="again">再跑一場</button>
      <button class="gbtn" id="tomenu">回主選單</button><button class="gbtn" id="closeaar">關閉</button></div>`,
    ()=>{ const all=[...$('sheet').querySelectorAll('details')], b=$('foldall');
      b.onclick=()=>{ const open=!all.every(d=>d.open); all.forEach(d=>{ d.open=open; }); b.textContent=open?'全部收起':'全部展開'; };
      if ($('nextday')) $('nextday').onclick=goNextDay;
      $('again').onclick=()=>reloadTo(newSeed(),4,'new'); $('tomenu').onclick=openMenu; $('closeaar').onclick=()=>closeModal(false); });
}
