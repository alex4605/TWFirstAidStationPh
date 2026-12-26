"use strict";
/* 還開著 STILL OPEN — 開局三題：原先的身分、附加的身分、第三天人在哪裡
   只改「花多少時間、來多少事、撐多久」。劑量、正解、解說跟誰來值班無關，一個字都不動。
   沒有選過（舊存檔、測試）就是 ME0：跟這個功能出現之前完全一樣。 */

/** t：T 表裡哪一項多或少幾分鐘；x：哪一項乘上幾倍（數藥、剪、裝那些不到一分鐘的） */
const ORAL={strip:1,cut:1,cutTurn:1,cutLeft:1,five:1,open:1};
const timesBy=(o,k)=>Object.fromEntries(Object.keys(o).map(f=>[f,k]));
const FROM = {
  shop:  {n:'社區藥局藥師', d:'每天站在櫃檯前，一個一個跟人說怎麼吃。針劑好幾年沒碰了。', t:{edu:-1,lang:-1,crowd:-2, ass:2,assLong:2}, x:{vial:2}},
  clinic:{n:'診所藥師',     d:'流感季一個早上兩百張，手比眼睛快。很少有人跟你討論用藥。', t:{partial:-1, con:1,logi:1}, x:timesBy(ORAL,.55)},
  hosp:  {n:'醫院藥師',     d:'單一劑量、針劑、盤點都是日常。你習慣隔著氣送管，不是隔著窗口。', t:{count:-6,recount:-3,pack:-6,ass:-1,assLong:-2, edu:1,crowd:2}, x:{vial:.5}},
  clin:  {n:'醫院臨床藥師', d:'跟著查房，開口就能跟醫師談。調劑檯反而很久沒站了。', t:{ask:-1,con:-1,sub:-1,look:-1, count:4,recount:2}, x:timesBy({...ORAL,vial:1},1.5)},
  plant: {n:'藥廠藥師',     d:'批號、效期、包裝，一眼就看得出哪裡不對。你很少直接面對病人。', t:{idnIntl:-2,idnDom:-1,count:-6,recount:-3,tidy:-3, edu:1,crowd:2,ask:1}, x:{scavRow:.6}},
  rep:   {n:'藥商藥師',     d:'各家品項、替代品和物流窗口你都熟，還有人願意為你多跑一趟。調劑手生。', t:{logi:-2,reqList:-2,sub:-1,idnIntl:-1, ret:1}, x:timesBy({...ORAL,vial:1},1.5), convoy:1},
  none:  {n:'原未執業',     d:'有執照，沒有站過調劑檯。每一步都要多想一下，但你還沒有被這三天磨掉。', t:{ask:1,sub:1,count:4,recount:2}, x:timesBy({...ORAL,vial:1},1.6), fresh:1},
};
const ALSO = {
  no:  {n:'無', d:'有人倒下時，由護理師過去處理。你不必離開藥局。', t:{}, x:{}},
  emt2:{n:'EMT-2', d:'醫護都在別處的時候，第一個到的人是你。', t:{}, x:{}, cert:'EMT-2'},
  emt1:{n:'EMT-1＋替代役備役', d:'翻身、固定、量生命徵象找得到你，重大現場由護理師主責。服過役，體力撐得比較久。', t:{emtCover:-7}, x:{}, cert:'EMT-1', stamina:.85},
  prep:{n:'防災士', d:'停電、停水、冷鏈斷了怎麼辦，你演練過。現場急救由護理師去。', t:{iceBg:-5,ice:-4,doff:-2}, x:{}},
  talk:{n:'通譯志工', d:'印尼文、越南文、英文都能應付幾句。現場急救由護理師去。', t:{lang:-2,crowd:-1}, x:{}},
};
const LONG={nagRx:1,goneRx:1,nagWin:1,goneWin:1,nagCrowd:1,goneCrowd:1};
const PLACE = {
  rural:{n:'城郊', lv:'較輕鬆', d:'人比較少，天上也比較安靜。路遠，補給車不太來。', t:{}, x:timesBy(LONG,1.25), heat:.75, rx:-.25, crowd:-1, convoy:-1, fuel:-50},
  town: {n:'城鎮', lv:'標準', d:'本區最後一個還開著的站。該來的都會來。', t:{}, x:{}, heat:1, rx:0},
  city: {n:'城市', lv:'困難', d:'人多，等不了那麼久，頭頂上的東西也多。別的站會來跟你要藥。', t:{}, x:timesBy(LONG,.8), heat:1.25, rx:.25, crowd:2, take:1},
};
const ME0={from:null, also:'emt2', place:'town'};
const me = () => S.who || ME0;
const usableWho = w => !!w && (w.from===null || w.from in FROM) && w.also in ALSO && w.place in PLACE;
const meParts = w => [w.from?FROM[w.from]:{t:{},x:{}}, ALSO[w.also], PLACE[w.place]];
const placeOf = () => PLACE[me().place];
/** 你有哪一張救護證照（沒有就是空字串） */
const cert = () => ALSO[me().also].cert||'';
const meLine = () => [me().from?FROM[me().from].n:'藥師', me().also==='no'?'':ALSO[me().also].n].filter(Boolean).join('・');

/* ---------- 時間 ----------
   直接改 T：面板寫的、實際跑的、說明裡講的都從 T 來，所以三個地方永遠一致。 */
const T_BASE={...T};
function timesFor(w){
  const out={...T_BASE};
  for (const p of meParts(w)){
    for (const k in p.t) out[k]=Math.max(1,out[k]+p.t[k]);
    for (const k in p.x){ const v=out[k]*p.x[k]; out[k]=T_BASE[k]>=10 ? Math.round(v) : +v.toFixed(3); }
  }
  return out;
}
function setWho(w){
  S.who=usableWho(w)?{from:w.from,also:w.also,place:w.place}:undefined;
  Object.assign(T, timesFor(me()));
  COMP.P9[0]=cert()?`${cert()} 執業範圍`:'現場安全與執業範圍';
  document.querySelectorAll('.brand i').forEach(e=>{ e.textContent=meLine(); });
}

/* ---------- 哪些現場輪得到你 ----------
   現場處置的題目是照 EMT-2 寫的。沒有這張證照的人不派那些題，由護理師過去；
   EMT-1 只派題目與解說都不涉及輸液、注射的那幾件。 */
const EMT1_OK=['幫忙翻身與壓瘡檢查','有人把藥吞不下去卡住了','協助脊椎活動限制（SMR）','幫忙固定病人','幫忙量一輪生命徵象'];
const canTake = j => j.kind==='emt' ? cert()==='EMT-2' : j.kind==='emt2' ? cert()==='EMT-2' || (cert()==='EMT-1' && EMT1_OK.includes(j.title)) : true;
/** 不是你去，就是護理師放下手上的事去：這段時間找不到第二個人核對 */
function coverScene(j){
  const n=['周護理師','李護理師','蘇護理師'][Math.floor(keyedRand('cover'+j.title)*3)];
  S.staffBusy=Math.max(S.staffBusy||0, S.t+T.emtCover);
  log(`※ ${j.title}。${n} 放下手上的事過去處理${cert()?'，你先幫忙固定現場、拿器材':''}。接下來 ${T.emtCover} 分鐘，找不到第二個人跟你核對。`,'l-bad');
  sfx('stat'); dirty.detail=true;
}

/* ---------- 開站：把選擇套進今天 ----------
   在按下「開始白班」的那一刻做一次。用的是固定亂數，不動主亂數：同一個種子、同樣的選擇，永遠是同一班。 */
const keyedPick=(L,k)=>L[Math.floor(keyedRand(k)*L.length)];
const same=(a,b)=>a.pid===b.pid && a.d===b.d && a.dose===b.dose;
/** 找一個不跟大量傷患撞在一起的時間 */
function freeTime(k,from,to){ const t=Math.round(from+keyedRand(k)*(to-from)); return t>S_MCI.t-14 && t<S_MCI.t+26 ? S_MCI.t+30 : t; }
function addRx(j,k){
  let by=j.preferBy && DOC[j.preferBy] ? j.preferBy : null;
  if (!by){ const L=j.flag?PRESCRIBERS.filter(d=>d.kinds.includes(j.flag)):PRESCRIBERS.filter(d=>d.err<.1); by=keyedPick(L.length?L:PRESCRIBERS,k+'by').n; }
  JOBS.push({...j, by, t:freeTime(k,20,665)});
  RX_STAT.total++; if (j.flag) RX_STAT.bad++; RX_STAT.by[by][j.flag?'bad':'ok']++;
}
function applyWho(){
  if (S.whoDone) return; S.whoDone=true;
  const w=me(), p=placeOf(), f=w.from?FROM[w.from]:{};
  const drop=j=>{ const i=JOBS.indexOf(j); if (i>=S.nextJob) JOBS.splice(i,1); };
  // 處方多寡
  const plain=JOBS.filter(j=>j.kind==='rx' && !j.stat && !j.flag && !j.bag && !(j.pid===1&&j.d==='acet') && !(j.pid===12&&j.d==='mor'));      // 有別張處方在等它先發生的，不拿掉
  const n=Math.round(JOBS.filter(j=>j.kind==='rx').length*Math.abs(p.rx));
  if (p.rx<0) keyedShuffle(plain,'fewer').slice(0,n).forEach(j=>{ drop(j); RX_STAT.total--; RX_STAT.by[j.by].ok--; });
  if (p.rx>0){
    const unused=L=>L.filter(a=>!a.stat && !JOBS.some(b=>b.kind==='rx'&&same(a,b)));
    keyedShuffle(unused(RAW_JOBS.filter(j=>j.kind==='rx'&&!j.flag).concat(RX_CLEAN)),'more').slice(0,n-1).forEach((j,i)=>addRx(j,'more'+i));
    keyedShuffle(unused(RX_FLAGGED).filter(j=>!j.lockBy),'morebad').slice(0,1).forEach(j=>addRx(j,'morebad'));
  }
  // 窗口前的人
  const crowd=JOBS.filter(j=>j.kind==='crowd');
  if (p.crowd<0 && crowd.length>1) drop(keyedPick(crowd,'crowd'));
  if (p.crowd>0) keyedShuffle(CROWD_CASES.filter(c=>!crowd.some(j=>j.id===c.id)),'crowd').slice(0,p.crowd)
    .forEach((c,i)=>JOBS.push({...c, kind:'crowd', t:freeTime('crowd'+i,60,650)}));
  // 車
  const cars=JOBS.filter(j=>j.kind==='logi');
  if (p.convoy<0 && cars.length>1) drop(keyedPick(cars,'car'));
  const car=(mode,k)=>{ const L=CONVOYS.filter(c=>!JOBS.some(j=>j.kind==='logi'&&j.c===c)); if (L.length) JOBS.push({kind:'logi', c:keyedPick(L,k), mode, t:freeTime(k,150,600)}); };
  if (p.take) car('take','cartake');
  if (f.convoy) car('give','cargive');
  // 現場求援：換成你做得來的，換不到就由別人去
  const spare=keyedShuffle(EMT_ASSIST.filter(a=>canTake(a) && !JOBS.some(j=>j.kind==='emt2'&&j.title===a.title)),'emt1');
  JOBS.filter(j=>j.kind==='emt2' && !canTake(j)).forEach(j=>{ const a=spare.pop(), t=j.t; drop(j); if (a) JOBS.push({...a,t}); });
  JOBS.sort((a,b)=>a.t-b.t);
  if (DAY<=4 || !CARRY){ if (p.fuel) S.fuel+=p.fuel; if (f.fresh) S.fatigue=0; }      // 接續的班：油和疲勞從昨天帶過來
  dirty.top=dirty.stock=dirty.q=dirty.detail=dirty.bg=true;
}

/* ---------- 選了會怎樣 ----------
   從上面的表算出來，不另外寫一份說明：數字改了，畫面上講的就跟著改。 */
const T_NAME={ask:'問開立者',sub:'改用替代品項',partial:'先給第一劑',ret:'退回處方',con:'回覆諮詢',edu:'用藥指導',lang:'語言不通的傷患',crowd:'窗口秩序',logi:'物流與徵調',
  ass:'支援作業',assLong:'較長的支援作業',look:'查手冊',count:'盤點',recount:'再盤一次',pack:'分裝備藥包',tidy:'紀錄歸檔',iceBg:'預製冰塊',ice:'臨時製冰',doff:'脫防護衣',
  idnIntl:'辨識外國品項',idnDom:'辨識國內品項',reqList:'要求書面清單',emtCover:'護理師處理現場'};
/** 一個選項帶來的差別：[是不是變輕鬆, 文字] */
function effects(o){
  const out=[], min=k=>T_BASE[k];
  for (const k in o.t) if (T_NAME[k]) out.push([o.t[k]<0, `${T_NAME[k]} ${min(k)}→${Math.max(1,min(k)+o.t[k])} 分`]);
  const x=o.x, pct=v=>v<1?`少花 ${Math.round((1-v)*100)}%`:`多花 ${Math.round((v-1)*100)}%`;
  if (x.five) out.push([x.five<1, `數藥、剪藥排${x.vial?'、拿針劑':''}的時間${pct(x.five)}`]); else if (x.vial) out.push([x.vial<1, `拿針劑的時間${pct(x.vial)}`]);
  if (x.scavRow) out.push([true, `清點搜刮來的藥，每項時間${pct(x.scavRow)}`]);
  if (o.convoy>0) out.push([true,'多一趟來補給的車']);
  if (o.fresh) out.push([true,'開站時沒有疲勞']);
  if (o.stamina) out.push([true, `疲勞累積慢 ${Math.round((1-o.stamina)*100)}%`]);
  if (o.rx) out.push([o.rx<0, `處方${o.rx<0?'少':'多'}大約 ${Math.round(Math.abs(o.rx)*100)}%`]);
  if (o.crowd) out.push([o.crowd<0, `窗口前的狀況${o.crowd<0?'少':'多'} ${Math.abs(o.crowd)} 件`]);
  if (x.goneRx) out.push([x.goneRx>1, `一般處方等到 ${Math.round(T_BASE.goneRx*x.goneRx)} 分鐘才會走人（標準 ${T_BASE.goneRx}）`]);
  if (o.heat && o.heat!==1) out.push([o.heat<1, `被盤旋鎖定的速度${o.heat<1?'慢':'快'} ${Math.round(Math.abs(o.heat-1)*100)}%`]);
  if (o.take) out.push([false,'多一次來徵調藥品的車']);
  if (o.convoy<0) out.push([false,'補給或徵調的車少來一趟']);
  if (o.fuel) out.push([false, `發電機油少 ${-o.fuel} L`]);
  if ('lv' in o && !out.length) out.push([true,'處方、補給和威脅都照標準']);
  if (o===ALSO.emt2) out.push([true,'可以做完整的現場處置'],[false,'會被叫離藥局，佇列在背後長高']);
  else if (o===ALSO.emt1) out.push([true,'基礎照護的求援找得到你'],[false,'重大現場時，找不到第二個人核對']);
  else if (Object.values(ALSO).includes(o)) out.push([true,'不會被叫離藥局去做急救'],[false, `有人倒下的 ${T_BASE.emtCover} 分鐘內，找不到第二個人核對`]);
  return out.sort((a,b)=>b[0]-a[0]);
}
