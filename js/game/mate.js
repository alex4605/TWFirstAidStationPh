"use strict";
/* 還開著 STILL OPEN — 兩個人值班
   一整天約七十件事，不是每個人都想一個人做完；但是只做半天的話，架上的藥也只用掉半天的量。
   所以今天排好的事一件都不少，差別是誰做：
   ・S.duty==='half'：開站時把一半以上的工作標成 mate，時間到了由同事處理，不會送到你手上。
   ・mateFinish()：做到一半交棒，同事把剩下的做到 20:00。
   同事配的處方，扣的量跟你配的用同一個算法（unitsOf），有問題的他會退回去，有替代品項的才會重開。
   不抽主亂數：選「一個人」的時候，整班跟沒有這支程式一樣。 */
const LOAD={
  full:{n:'一個人做完', d:'排好的事都會送到你手上，大約七十件。'},
  half:{n:'兩個人分著做', d:'@，你大約做三十件。另外的處方由他配，架上的藥一樣用掉一整天的量。'},
};
const LOAD_KEY='stillopen.duty', MINE=.38, ODD_MINE=3;                       // 處方留給你的比例；清單以外的東西一天最多幾個人來問你；其他工作見 splitDay
const dutySaved=()=>{ try { const v=localStorage.getItem(LOAD_KEY); return Object.hasOwn(LOAD,v)?v:'full'; } catch(e){ return 'full'; } };
function setDuty(v){ S.duty=v; try { localStorage.setItem(LOAD_KEY,v); } catch(e){ /* 記不住就只有今天算數 */ } }
/** 他從哪裡來：附近的站收掉了，他就跟著你們。不管外面怎麼樣，他都會來 */
const mateGone=()=>S.who&&warDay()>1?netNow().gone[0]:'';
const mateFrom=()=>mateGone()?`${mateGone()}收掉了，那邊的藥師現在跟著你們`:'隔壁站的藥師白天過來', mateName=()=>mateGone()?`從${mateGone()}過來的藥師`:'隔壁站的藥師';
/** 開站前的那一塊選擇 */
const dutyHtml=()=>`<h2>今天要做多少</h2><div class="whoset" id="dutybox">${Object.keys(LOAD).map(k=>
  `<button data-duty="${k}" aria-pressed="${S.duty===k}">${LOAD[k].n}<small>${LOAD[k].d.replace('@',mateFrom())}</small></button>`).join('')}</div>
  <p class="evehint">做到一半累了也可以交棒：按「結束白班」，請同事接手到 20:00。</p>`;
function bindDuty(){
  S.duty=S.duty||dutySaved();
  const L=$('sheet').querySelectorAll('[data-duty]'), show=()=>L.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.duty===S.duty)));
  L.forEach(b=>b.onclick=()=>{ setDuty(b.dataset.duty); show(); }); show();
}

/** 哪些歸同事。進貨、站外的決定、突發事件、專程來找你的都留給你 */
function splitDay(){
  const wait=f=>JOBS.filter((j,i)=>i>=S.nextJob && !j.forYou && f(j));
  const give=(L,keep,k)=>keyedShuffle(L,'mate'+k).slice(Math.max(0,keep)).forEach(g=>[].concat(g).forEach(j=>{ j.mate=true; }));
  // 處方：有問題的、沒問題的照同一個比例分，你手上的錯誤率才不會變；同一袋的不拆開
  const rx=wait(j=>j.kind==='rx'), loose=rx.filter(j=>!j.bag&&!j.stat), bad=loose.filter(j=>j.flag), ok=loose.filter(j=>!j.flag);
  give(bad,Math.max(1,Math.round(bad.length*MINE)),'bad'); give(ok,Math.round(ok.length*MINE),'ok');
  give(rx.filter(j=>j.stat&&!j.bag),2,'stat');
  const bags=[...new Set(rx.map(j=>j.bag).filter(Boolean))].map(b=>rx.filter(j=>j.bag===b)); give(bags,Math.min(1,bags.length),'bag');
  for (const [k,n] of Object.entries({con:1,crowd:1,help:1,mix:1,scav:1,logi:1})) give(wait(j=>j.kind===k),n,k);
  give(wait(j=>['ass','emt2','edu','lang'].includes(j.kind)),2,'aid');
  give(wait(j=>j.kind==='flow'&&j.mode!=='cold'),3,'flow');      // 冰箱失溫的判斷留給你
  const odd=keyedShuffle(S.pending.filter(c=>c.odd),'mateodd').slice(2); S.pending=S.pending.filter(c=>!odd.includes(c));      // 清單以外的：另外幾樣留在架上，改天才有人來要
}

/** 冷藏溫度兩小時記一次，兩個人輪流 */
const mateTemp=()=>S.duty==='half' && Math.round(S.nextTemp/120)%2===0;

/* ---------- 同事做一件 ---------- */
const mateLog=()=>(S.mate=S.mate||{rx:0,back:0,other:0,use:{}});
/** 同事拿走 n 個。架上不夠就有多少拿多少；他會看架子，所以帳面也跟著對 */
function mateUse(d,n,to){
  const k=Math.min(d.have,n); takeStock(d,k,to||mateLog().use);
  if (k<n){ d.book=d.have; d.counted=true; log(`同事要拿 ${drugShort(d)}，架上只夠 ${k} ${d.u}。`,'l-warn'); }
  dirty.stock=true; return k;
}
const mateStockIn=(d,n)=>{ d.have+=n; d.book+=n; dirty.stock=true; };
const MATE_DO={
  rx(j){
    const M=mateLog(), p=patById[j.pid], d=drugById[j.flag?j.altD:j.d], fix=!!j.flag||!!j.corrected;      // 退回後重開的那一張，跟你退回的一樣算
    if (j.flag){ M.back++; if (!d){ log(`同事退回一張 ${p.nm} 的 ${drugShort(drugById[j.d])}：${REASON_N[j.flag]}。`); return; } }      // 沒有別的可以換：退回就結束，不會再開
    const n=mateUse(d,unitsOf({...j, drug:d, corrected:fix})); if (!n) return;
    M.rx++; p.given.push({d:d.id, t:S.t, n:0, dose:fix?'依藥師建議修正':j.dose, by:j.by, q:n});
    if (d.st==='ctrl') S.ctrlLedger.push({t:clock(S.t),d:d.n,p:p.nm,dual:true});
    log(`同事${j.flag?'退回一張，醫師重開後':''}配了 ${p.nm} 的 ${drugShort(d)}。`);
  },
  /* 補給車：架上最少的四樣，照盤點過的數量要；來調的：架上最多的兩樣，不含管制 */
  logi(j){
    const L=DRUGS.filter(d=>d.st==='rt').sort((a,b)=>a.have/a.q-b.have/b.q);
    if (j.mode==='give') L.slice(0,4).forEach(d=>mateStockIn(d,Math.max(1,Math.round(d.q*.3))));
    else L.slice(-2).forEach(d=>mateUse(d,Math.round(d.have*.3),{}));
    log(`同事去車道口處理 ${j.c.f}：${j.mode==='give'?'照清單領了補給':'分了兩樣給他們'}。`);
  },
  scav(j){
    j.rows.forEach(r=>{ if (r.ok==='in') mateStockIn(drugById[r.target],r.total); else if (r.ok==='sep') oddFromScav(r.name,r.total,true); });
    log(`同事清點了${j.from.where}帶回來的那一箱。`);
  },
  flow(j){
    const f={...j}; openFlow(f);
    if (f.mode==='recv') f.rows.forEach(r=>{ const d=r.own&&drugById[r.id]; if (d && (r.err==='ok'||r.err==='qty')) mateStockIn(d,r.got.q); });
    if (f.mode==='cold') coldBack(f,f.rows.map(r=>r.to));
    if (f.mode==='pack') f.rows.forEach(r=>mateUse(drugById[r.id],r.ans*r.per,{}));
    if (f.mode==='par') f.rows.forEach(r=>mateUse(drugById[r.id],r.ans,{}));
  },
};
function mateTakes(j){
  if (MATE_DO[j.kind]) MATE_DO[j.kind](j);
  if (j.kind!=='rx') mateLog().other++;
  dirty.q=dirty.top=true;
}

/* ---------- 交棒 ---------- */
/** 停火那一天要自己做完；已經在休息、已經下班的不用交 */
const canHand=()=>S.started && !S.over && !S.off && !warLast() && S.t<720;
/** 你去休息，他做到 20:00。手上和佇列裡的、之後排好的，都照時間一件一件處理 */
function mateFinish(){
  if (!canHand()) return;
  S.handAt=S.t; S.task=null; S.taskStack=[]; S.parked=null;
  log(`${mateName()}接手到 20:00。你把手上的事交代清楚，去後面躺下。`,'l-key');
  const mine=pending().filter(j=>j.kind!=='fu'), from=S.t;         // 你配錯的那一張有人來問，還是算你的
  S.jobs=S.jobs.filter(j=>!mine.includes(j)); S.sel=null;
  mine.forEach(mateTakes);
  for (; S.nextJob<JOBS.length; S.nextJob++){
    const j=JOBS[S.nextJob]; if (j.dep && !patById[j.dep.pid].given.some(g=>g.d===j.dep.given)) continue;
    if (j.kind==='evt' || j.kind==='help') continue;               // 突發事件：不在場，就不替你決定
    S.t=Math.min(720,Math.max(S.t,j.t)); mateTakes(j);
  }
  const left=720-from; S.t=720; S.pending=[];
  if (S.genOn) S.fuel=Math.max(0,S.fuel-left*(S.dim?.03:.052)); if (S.fuel<=0) S.genOn=false;
  S.fatigue=Math.max(0,S.fatigue-left*REST_EASE);
  openEve();
}

/* ---------- 檢討報告 ---------- */
/** 今天用掉的藥：你配的、同事配的。用得最多（佔七日儲備比例）的排前面 */
function usedRows(){
  const me=S.used||{}, he=(S.mate||{}).use||{}, sum=usedToday;
  return DRUGS.filter(sum).sort((a,b)=>sum(b)/b.q-sum(a)/a.q).map(d=>`<tr><td>${d.n}</td>${S.mate?`<td class="num">${me[d.id]||0}</td><td class="num">${he[d.id]||0}</td>`:''}<td class="num"><b>${sum(d)}</b> ${d.u}</td><td class="num">${d.have} ${d.u}</td></tr>`).join('');
}
const mateNote=()=>{ const M=S.mate; return M?`<div class="note">${S.handAt!=null?`你做到 <b>${clock(S.handAt)}</b>，之後同事接手到 20:00。`:'今天有兩個藥師。'}同事配了 <b>${M.rx}</b> 張處方${M.back?`，另外 ${M.back} 張有問題的先退回`:''}，還處理了 ${M.other} 件事。他做的不列入你的評核。</div>`:''; };
