"use strict";
/* 還開著 STILL OPEN — 開局的選擇：原先的身分、附加的身分、役別與性別、第二專業、第幾天進站、去哪一個急救站（其他的收起來，可以不選）
   只改「花多少時間、來多少事、撐多久」。劑量、正解、解說跟誰來值班無關，一個字都不動。
   沒有選過（舊存檔、測試）就是 ME0：跟這個功能出現之前完全一樣。 */

/** t：T 表裡哪一項多或少幾分鐘；x：哪一項乘上幾倍（數藥、剪、裝那些不到一分鐘的） */
const ORAL={strip:1,cut:1,cutTurn:1,cutLeft:1,five:1,open:1};
const timesBy=(o,k)=>Object.fromEntries(Object.keys(o).map(f=>[f,k]));
/* g：畫面上分在哪一組。old：以前的選項，拆細之後不再列出來，但舊存檔照原本的樣子接著玩 */
const FROM = {
  owner: {g:'社區', n:'社區藥局負責藥師', s:'負責藥師', d:'進貨、盤點、管制簿冊、跟廠商講電話，都是你。針劑好幾年沒碰了。', t:{logi:-1,reqList:-2,count:-6,recount:-3,conPub:-1, ass:2,assLong:2}, x:{vial:2}},
  second:{g:'社區', n:'社區藥局第二藥師', s:'第二藥師', d:'整天站在櫃檯前，一邊配一邊教。訂貨和談判都是老闆在做。', t:{edu:-1,lang:-1,crowd:-2,conPub:-1, logi:1,reqList:2,ask:1}, x:{...timesBy(ORAL,.8),vial:2}},
  clinic:{g:'社區', n:'診所藥師',     d:'流感季一個早上兩百張，手比眼睛快。很少有人跟你討論用藥。', t:{partial:-1, con:1,logi:1}, x:timesBy(ORAL,.55)},
  tutor: {old:1, n:'社區藥局實習指導藥師', s:'實習指導藥師', d:'身邊總跟著一個實習生。你習慣把每一步說出來，也習慣回頭再看一次別人配的藥。自己動手反而慢一點。', t:{brief:-3,edu:-1,conPub:-1,look:-1, recount:2,ass:1,assLong:1}, x:{...timesBy(ORAL,1.1),vial:1.7}},
  ward:  {g:'醫院', n:'住院調劑藥師', d:'單一劑量、針劑、一車一車推上病房。你很少看到吃藥的那個人。', t:{pack:-8,ass:-1,assLong:-2, wq:2,conPub:2,edu:1,crowd:2}, x:{...timesBy(ORAL,.75),vial:.5}},
  opd:   {g:'醫院', n:'門診調劑藥師', d:'號碼一直跳，一天幾百張，口服藥閉著眼睛都拿得到。沒有時間慢慢談。', t:{partial:-1,con:1,ask:1,ass:1,assLong:1}, x:{...timesBy(ORAL,.55),vial:1.4}},
  review:{g:'醫院', n:'諮詢審單藥師', d:'整天看處方、接電話、回答問題。哪裡怪怪的，你一眼就停下來。手上的動作慢一點。', t:{ask:-1,con:-1,conPub:-1,look:-1, count:4,recount:2}, x:timesBy({...ORAL,vial:1},1.35)},
  mentor:{old:1, n:'醫院藥局實習指導藥師', s:'實習指導藥師', d:'帶過很多屆實習生，從調劑、審單帶到病房。你很會教，也很會問「為什麼」。時間常常花在講解上。', t:{brief:-4,con:-1,ask:-1, crowd:1,wq:1,count:3}, x:timesBy({...ORAL,vial:1},1.15)},
  er:    {g:'醫院', n:'急診藥師',     d:'推急救車、抽藥、跟醫師隔著床喊劑量。坐下來慢慢衛教不是你的日常。', t:{con:-1,ass:-2,assLong:-3,partial:-1, edu:1,conPub:1,count:4,tidy:2}, x:{vial:.45}},
  tcm:   {g:'醫院', n:'中藥藥局藥師', d:'秤、分包、煎煮，還要問清楚他同時在吃什麼西藥。針劑和急救藥離你很遠。', t:{mix:-2,odd:-1,edu:-1, ask:1,con:1,ass:2,assLong:2}, x:{vial:2}},
  chemo: {g:'醫院', n:'化療藥局藥師', d:'在操作檯前穿著隔離衣，一支一支算、一袋一袋配。很安靜，沒有人會對著你吼。', t:{mix:-2,doff:-2,ass:-1, crowd:2,wq:1,lang:1}, x:{...timesBy(ORAL,1.25),vial:.55}},
  clin:  {g:'醫院', n:'醫院臨床藥師', s:'臨床藥師', d:'跟著查房，開口就能跟醫師談。調劑檯反而很久沒站了。', t:{ask:-1,con:-1,sub:-1,look:-1, count:4,recount:2}, x:timesBy({...ORAL,vial:1},1.5)},
  plant: {g:'藥商', n:'藥廠監製藥師', s:'監製', d:'一批藥能不能放行，要你簽名。批號、效期、包裝，一眼就看得出哪裡不對。你很少直接面對病人。', t:{idnIntl:-2,idnDom:-1,count:-6,recount:-3,tidy:-3, edu:1,crowd:2,ask:1}, x:{scavRow:.6}},
  qa:    {g:'藥商', n:'藥廠品保藥師', s:'品保', d:'偏差、留樣、安定性，什麼都要有紀錄。別人覺得沒差的地方，你會停下來。', t:{idnIntl:-1,idnDom:-1,tidy:-4,look:-1, partial:1,crowd:2,edu:1}, x:{...timesBy(ORAL,1.2),scavRow:.5}},
  gdp:   {g:'藥商', n:'藥商管理藥師', s:'倉儲與運銷', d:'倉庫的溫度紀錄、冷藏車、出貨單。哪一箱該先走，你心裡有數。', t:{logi:-2,reqList:-1,count:-5,recount:-3,ice:-2, edu:1,con:1}, x:{...timesBy({...ORAL,vial:1},1.3),scavRow:.7}},
  ra:    {g:'藥商', n:'藥商法規藥師', s:'法規與查驗登記', d:'仿單每個字你都讀過，送件缺一張紙就要重來。實際的藥反而很少摸到。', t:{look:-1,sub:-1,reqList:-2,idnIntl:-2, crowd:2,count:3}, x:timesBy({...ORAL,vial:1},1.5)},
  pv:    {g:'藥商', n:'藥物安全監視藥師', s:'藥物安全監視', d:'整天在讀不良反應通報。病人說「吃了怪怪的」，你會一路問到底。', t:{ask:-1,odd:-1,wq:-1, count:3,logi:1}, x:timesBy({...ORAL,vial:1},1.4)},
  msl:   {g:'藥商', n:'醫藥學術藥師', s:'醫藥學術', d:'你的工作是跟醫師談文獻。講得清楚，手上沒有配藥的功夫。', t:{con:-1,sub:-1,ask:-1, count:4,recount:2}, x:timesBy({...ORAL,vial:1},1.55)},
  rep:   {g:'藥商', n:'藥商業務藥師', s:'業務', d:'各家品項、替代品和物流窗口你都熟，還有人願意為你多跑一趟。調劑手生。', t:{logi:-2,reqList:-2,sub:-1,idnIntl:-1, ret:1}, x:timesBy({...ORAL,vial:1},1.5), convoy:1},
  none:  {g:'其他', n:'原未執業',     d:'有執照，沒有站過調劑檯。每一步都要多想一下，但你還沒有被這幾天磨掉。', t:{ask:1,sub:1,count:4,recount:2}, x:timesBy({...ORAL,vial:1},1.6), fresh:1},
  shop:  {old:1, n:'社區藥局藥師', d:'每天站在櫃檯前，一個一個跟人說怎麼吃。針劑好幾年沒碰了。', t:{conPub:-1,edu:-1,lang:-1,crowd:-2, ass:2,assLong:2}, x:{vial:2}},
  hosp:  {old:1, n:'醫院藥師',     d:'一天幾百張，口服、針劑、單一劑量都快。但你多半站在調劑檯後面，很少第一線回答民眾的問題。', t:{count:-6,recount:-3,pack:-6,ass:-1,assLong:-2, wq:2,conPub:2,edu:2,lang:1,crowd:2}, x:{...timesBy(ORAL,.7),vial:.5}},
};
/* 役別與性別：只能選一種。女性與免役不加不減 */
const DUTY = {
  no:    {n:'不特別說', d:'沒有人問，你也沒有提。', t:{}, x:{}},
  fire:  {n:'消防替代役', d:'跟著消防隊出過勤，擔架和氧氣瓶你都搬過。', t:{emtCover:-3}, x:{aid:.85}},
  social:{n:'社會替代役', d:'在照顧機構待過，翻身、餵飯、陪人說話，你做過幾百次。', t:{crowd:-1}, x:{aid:.9}},
  police:{n:'警察替代役', d:'站過路口、守過夜哨。人群擠過來的時候，你知道要站在哪裡。', t:{crowd:-1}, x:{pace:1.1}},
  lead:  {n:'替代役幹部', d:'點名、排班、交接、寫紀錄，每天晚上都是你最後一個睡。', t:{tidy:-2,count:-2}, x:{}},
  army:  {n:'常備役', d:'背著裝備走過很長的路，知道累的時候怎麼撐。', t:{}, x:{}, stamina:.85},
  sup:   {n:'補充兵', d:'訓練很短，但至少學會了怎麼在很吵的地方睡著。', t:{}, x:{}, stamina:.95},
  exempt:{n:'免役', d:'體檢那天就知道結果了。', t:{}, x:{}},
  f:     {n:'女性', d:'兵單沒有寄來過。站裡有些人想找女藥師問事情，會先看你在不在。', t:{}, x:{}},
  res:   {old:1, n:'替代役備役', d:'服過役，體力撐得比較久。', t:{}, x:{}, stamina:.85},
};
const LONG={nagRx:1,goneRx:1,nagWin:1,goneWin:1,nagCrowd:1,goneCrowd:1};
const PLACE = {
  rural:{n:'城郊', lv:'較輕鬆', d:'人比較少，天上也比較安靜。路遠，補給車不太來。',
    bg:'農會大樓的地下停車場。開戰前，這裡停的是載菜的小貨車，牆角到現在還有一股青蔥味。附近三個村子只剩這一站，走最遠的要走半天。志工多半是農會的員工和他們的家人，誰家有慢性病，他們比病歷還清楚。', t:{}, x:timesBy(LONG,1.25), heat:.75, rx:-.25, crowd:-1, convoy:-1, fuel:-50, odd:3, mix:2},
  town: {n:'城鎮', lv:'標準', d:'本區最後一個還開著的站。該來的都會來。',
    bg:'社區大樓的地下停車場。管理委員會在第一天晚上投票，把車全部開走，讓出空間。樓上的住戶輪流送飯下來，電梯停了以後改用繩子吊。鎮上原本有兩間診所和四間藥局，現在都關著。', t:{}, x:{}, heat:1, rx:0, odd:3, mix:2},
  city: {n:'城市', lv:'困難', d:'人多，等不了那麼久，頭頂上的東西也多。別的站會來跟你要藥。',
    bg:'辦公大樓的地下停車場。樓上三十層沒有人，玻璃碎了一半。來的人說著各種口音，很多是困在這裡回不了家的。旁邊幾個站都還在運作，彼此借藥、借人，也搶同一批補給。', t:{}, x:timesBy(LONG,.8), heat:1.25, rx:.25, crowd:2, take:1, odd:3, mix:2},
  front:{n:'交戰區外圍', lv:'最困難', d:'砲聲聽得出遠近。傷患從前面直接送下來，車子不太敢進來，誰都等不了。',
    bg:'區公所的地下停車場。本來是後備站，前面兩個站撤下來以後，這裡就變成第一線。牆上有一道從入口裂到柱子的縫，每天有人拿粉筆記它長了多少。傷患到的時候，常常還穿著裝備。', t:{}, x:{...timesBy(LONG,.7),nagStat:.7,goneStat:.7}, heat:1.5, rx:.3, crowd:1, convoy:-1, take:1, fuel:-60, raid:1, boom:6, odd:4, mix:3},
};
/* 更多背景：不選就是中間那一個，沒有差別 */
const YEARS = {
  y0:{n:'不到三年', d:'書剛讀過，體力也還在。跟醫師開口，還會遲疑一下。', t:{look:-1,ask:1}, x:{}, stamina:.9},
  y1:{n:'三到十五年', d:'該遇過的大概都遇過了。', t:{}, x:{}},
  y2:{n:'十五年以上', d:'醫師認得你的聲音。站一整天，腰先知道。', t:{ask:-1,ret:-1}, x:{}, stamina:1.15},
};
const SLEEP = {
  ok:  {n:'輪流睡過幾小時', d:'有人幫你看著，你真的睡著過。', t:{}, x:{}, tired:-8},
  half:{n:'斷斷續續', d:'警報一響就醒，醒了就起來。', t:{}, x:{}},
  bad: {n:'幾乎沒闔眼', d:'你上一次躺平是前天。', t:{}, x:{}, tired:22},
};
const FAMILY = {
  here:{n:'就在這個避難所', d:'看得到人，心比較定。他們偶爾也會來窗口找你。', t:{}, x:{}, rest:10, visit:1},
  far: {n:'在外縣市，報過平安', d:'最後一次通話是昨天晚上。', t:{}, x:{}},
  lost:{n:'還沒有聯絡上', d:'手機放在抽屜裡，你每隔一陣子就拿出來看。', t:{}, x:{}, rest:-10, wait:1},
};
const BAG = {
  no:   {n:'什麼都沒帶', d:'你是直接從工作的地方走過來的。', t:{}, x:{}},
  lamp: {n:'頭燈', d:'停電的時候，兩隻手都空得出來。', t:{}, x:{dark:.84}},
  book: {n:'自己的手冊', d:'書頁折過、貼過標籤，要找的東西一翻就到。', t:{look:-1}, x:{}},
  ice:  {n:'保冷袋', d:'本來是裝便當的。今天可能有別的用途。', t:{}, x:{}, ice:1},
  snack:{n:'咖啡和乾糧', d:'坐下來就有東西可以吃，不用再去排隊。', t:{rest:-3}, x:{}},
};
const SITE = {
  first:{n:'第一天到這裡', d:'東西放在哪裡、誰負責什麼，你要邊做邊問。', t:{count:4,recount:2,tidy:2}, x:{pace:.75}},
  been: {n:'來過幾次', d:'哪一格放什麼，大概都有數。', t:{}, x:{}},
  old:  {n:'設站時就來幫忙過', d:'架子是你排的，走廊哪裡會撞到頭你都知道。', t:{count:-4,recount:-2,tidy:-2}, x:{pace:1.35}},
};
/* 只影響體力、時間和派不派搬抬的工作，不影響任何處方 */
const BODY = {
  ok:     {n:'沒有特別的', d:'累，但還撐得住。', t:{}, x:{}},
  chronic:{n:'自己也有慢性病', d:'你也要按時吃藥。忙起來的時候，最容易忘的就是自己的那一份。', t:{}, x:{}, own:1},
  preg:   {n:'懷孕中', d:'站久了腳會腫。要搬、要抬的事，同事會自己接過去。', t:{}, x:{}, stamina:1.2, nolift:1},
};
const WHO_OF={from:FROM, also:ALSO, duty:DUTY, get since(){ return SINCE; }, place:PLACE, years:YEARS, sleep:SLEEP, family:FAMILY, get why(){ return WHY; }, get mind(){ return MIND; }, bag:BAG, site:SITE, body:BODY};
const ME0={from:null, also:'emt2', duty:'no', since:'d4', place:'town', years:'y1', sleep:'half', family:'far', bag:'no', site:'been', body:'ok', why:'sent', mind:'now'};
const me = () => S.who || ME0;
const usableWho = w => !!w && (w.from===null || w.from in FROM) && [].concat(w.also).every(k=>k in ALSO) && w.place in PLACE;
/** 補上沒有的那幾項（較早的存檔只有三題），認不得的當作沒選 */
const fullWho = w => { const out=Object.fromEntries(Object.keys(ME0).map(k=>[k, k==='also' && w.also!=null ? packAlso(alsoOf(w)) : w[k]!=null && w[k] in WHO_OF[k] ? w[k] : ME0[k]])), L=skillsOf(w), P=pastOf(w); if (L.length) out.skills=L; if (P.length) out.past=P; if (w.also==='emt1' && w.duty==null) out.duty='res';      // 以前「EMT-1＋替代役備役」是同一項
  if (out.body==='preg' && out.duty!=='f'){ if (w.duty==null) out.duty='f'; else out.body='ok'; }                                     // 懷孕只有女性選得到；以前沒有這一題
  return out; };
/** 所有選項攤平成 [哪一題, 那一項]：複選的每一項各算一個 */
const partList = w => Object.keys(ME0).flatMap(k=>k==='also' ? alsoOf(w).map(a=>[k,ALSO[a]]) : [[k,WHO_OF[k][w[k]]]]).filter(x=>x[1])
  .concat(pastOf(w).map((k,i)=>['past',pastPart(k,i)]), skillsOf(w).map(k=>['skills',{...SKILL[k], t:SKILL[k].t||{}, x:{}}]));
const meParts = w => partList(w).map(x=>x[1]);
/** 更多背景裡，跟預設不一樣的那幾項 */
const MORE=['duty','why','mind','years','sleep','family','bag','site','body'], MORE_N={duty:'',why:'',mind:'',years:'執照',sleep:'這幾天',family:'家人',bag:'帶了',site:'',body:''};
const bgLine = () => MORE.filter(k=>me()[k]!==ME0[k]).map(k=>MORE_N[k]+WHO_OF[k][me()[k]].n).concat(pastOf(me()).map(k=>'曾任'+(FROM[k].s||FROM[k].n)), skillsOf(me()).map(k=>SKILL[k].n), alsoOf(me()).slice(1).map(k=>ALSO[k].n)).join('、');
/** 民眾來問的，跟同事來問的，花的時間分開算 */
const askMins = j => skilled(j, ['民眾','外部'].includes(j.role) && !/無線電|國軍/.test(j.who) ? T.conPub : j.kind==='odd' ? T.odd : T.con);
const stamina = () => meParts(me()).reduce((a,p)=>a*(p.stamina||1),1);
/** 坐下來休息一次，疲勞退多少 */
const restGain = () => 30+meParts(me()).reduce((a,p)=>a+(p.rest||0),0);
const placeOf = () => PLACE[me().place];
/** 你有哪一張救護證照（沒有就是空字串） */
const certOf = w => alsoOf(w).map(k=>ALSO[k].cert).find(Boolean)||'';
const cert = () => certOf(me());
const meLine = () => [me().from?FROM[me().from].n:'藥師', alsoOf(me()).length?ALSO[alsoOf(me())[0]].n:''].filter(Boolean).join('・');

/* ---------- 時間 ----------
   直接改 T：面板寫的、實際跑的、說明裡講的都從 T 來，所以三個地方永遠一致。 */
const T_BASE={...T};
function timesFor(w){
  const out={...T_BASE};
  for (const p of meParts(w)){
    for (const k in p.t) out[k]=Math.max(1,halfMin(out[k]+p.t[k]));
    for (const k in p.x){ const v=out[k]*p.x[k]; out[k]=T_BASE[k]>=10 ? Math.round(v) : +v.toFixed(3); }
  }
  return out;
}
function setWho(w){
  S.who=usableWho(w)?fullWho(w):undefined;
  Object.assign(T, S.who?timesFor(S.who):T_BASE);      // 沒選過：原本那一套，一項都不動
  COMP.P9[0]=cert()?`${cert()} 執業範圍`:'基礎照護與執業範圍';
  DAY_SHIFT=sinceOf().shift; $('dayname').textContent=dayName(DAY);
  dressOutside(); dressPlayer(); dressLiving(); dressWorld(); redrawBoard();
  document.querySelectorAll('.brand i').forEach(e=>{ e.textContent=meLine(); });
}

/* ---------- 哪些現場輪得到你 ----------
   重大現場的題目是照 EMT-2 寫的，沒有這張證照的人不派，由護理師過去。
   基礎照護站裡每個人都要會：題目與解說都不涉及輸液、注射的那幾件，誰都可能被叫到。脊椎固定要受過訓。 */
const BASIC_CARE=['幫忙翻身與壓瘡檢查','有人把藥吞不下去卡住了','幫忙固定病人','幫忙量一輪生命徵象', ...EMT_ASSIST.filter(a=>a.basic).map(a=>a.title)], EMT1_OK=[...BASIC_CARE,'協助脊椎活動限制（SMR）'];
const LIFT_JOBS=['幫忙翻身與壓瘡檢查','幫忙固定病人','協助脊椎活動限制（SMR）'];
const canTake = j => j.kind==='emt2' && BODY[me().body].nolift && LIFT_JOBS.includes(j.title) ? false : j.kind==='emt' ? cert()==='EMT-2' : j.kind==='emt2' ? cert()==='EMT-2' || (cert()?EMT1_OK:BASIC_CARE).includes(j.title) : true;
/** 不是你去，就是護理師放下手上的事去：這段時間找不到第二個人核對 */
function coverScene(j){
  const n=['周護理師','李護理師','蘇護理師'][Math.floor(keyedRand('cover'+j.title)*3)];
  S.staffBusy=Math.max(S.staffBusy||0, S.t+T.emtCover);
  log(`※ ${j.title}。${n} 放下手上的事過去處理${cert()?'，你先幫忙固定現場、拿器材':''}。接下來 ${T.emtCover} 分鐘，找不到第二個人跟你核對。`,'l-bad');
  sfx('stat'); dirty.detail=true;
}

/* ---------- 全部疊起來 ----------
   角色頁最下面的總覽：每個動作最後幾分鐘、是哪幾個選項加的；其他的加總或相乘。跟實際套用的是同一個 timesFor。 */
const MULTIPLY=['stamina','heat','comms'], NOT_FX=['t','x','shift'];
function totalFx(w){
  const all=partList(w), now=timesFor(w), sum={t:{},x:{}};
  const add=o=>{ for (const k in o) if (!NOT_FX.includes(k)){ if (typeof o[k]==='number') sum[k]=MULTIPLY.includes(k)?(sum[k]??1)*o[k]:(sum[k]||0)+o[k]; else if (Array.isArray(o[k])) sum[k]=o[k]; } };
  all.forEach(([,o])=>{ add(o); for (const k in o.x||{}) sum.x[k]=+((sum.x[k]??1)*o.x[k]).toFixed(3); });
  if (w.since && SINCE[w.since].shift) sum.shift=SINCE[w.since].shift;
  const rest=[]; nearby(w.place).forEach(f=>{ const {fuel,tired,heat,crowd,...x}=f.fx||{}; add(Object.fromEntries(Object.entries({fuel,tired,heat,crowd}).filter(e=>e[1]!=null))); rest.push(...fxText(x),...roadText(f.road)); });
  for (const k of MULTIPLY) if (sum[k]) sum[k]=+sum[k].toFixed(3);
  for (const k in sum.x) if (sum.x[k]===1) delete sum.x[k];
  if (sum.stamina===1) delete sum.stamina;
  const mins=Object.keys(T_NAME).filter(k=>now[k]!==T_BASE[k]).map(k=>({good:now[k]<T_BASE[k], n:T_NAME[k], was:T_BASE[k], now:now[k],
    by:all.filter(([,o])=>o.t&&o.t[k]).map(([,o])=>`${o.s||o.n} ${o.t[k]>0?'+':'−'}${Math.abs(o.t[k])}`)}));
  if (skillsOf(w).length) sum.skills=skillsOf(w);
  sum.sp=alsoOf(w).map(k=>ALSO[k].sp&&ALSO[k].n).filter(Boolean); sum.favors=favorsOf(w).length;
  return {mins, other:[...effects(sum,certOf(w)||'none'),...rest].sort((a,b)=>b[0]-a[0])};
}

/* ---------- 開站：把選擇套進今天 ----------
   在按下「開始白班」的那一刻做一次。用的是固定亂數，不動主亂數：同一個種子、同樣的選擇，永遠是同一班。 */
const keyedPick=(L,k)=>L[Math.floor(keyedRand(k)*L.length)];
const same=(a,b)=>a.pid===b.pid && a.d===b.d;
/** 找一個不跟大量傷患撞在一起的時間 */
function freeTime(k,from,to){ const t=Math.round(from+keyedRand(k)*(to-from)); return t>S_MCI.t-14 && t<S_MCI.t+26 ? S_MCI.t+30 : t; }
/** 地點多出來的那幾件：從同一副牌的另一半拿，下一班、下下班才不會馬上又遇到。L 和 K 要跟編班時發的那一副一樣 */
const laterCards=(L,key,K)=>DECK ? dealFrom(L, L.length, key, DECK.pos*K+Math.max(Math.round(L.length/2),K*2)) : keyedShuffle(L,'more');
function addRx(j,k){
  let by=j.preferBy && DOC[j.preferBy] ? j.preferBy : null;
  if (!by){ const L=j.flag?PRESCRIBERS.filter(d=>d.kinds.includes(j.flag)):PRESCRIBERS.filter(d=>d.err<.1); by=keyedPick(L.length?L:PRESCRIBERS,k+'by').n; }
  JOBS.push({...j, by, t:freeTime(k,20,665)});
  RX_STAT.total++; if (j.flag) RX_STAT.bad++; RX_STAT.by[by][j.flag?'bad':'ok']++;
}
/** 兩種處方換成別張：昨天才領了七天份的，今天不會又來領；早上架上就沒有的藥，醫師知道，一天最多還是開三張。
    輪到的牌裡都用過了，就照原本的 */
const EMPTY_RX=3;
function swapRx(){
  const fed=gaveSoFar(), has=j=>(j.pid+'|'+j.d) in fed, none=j=>drugById[j.d].have<=0; let empty=0;
  const pool=keyedShuffle(RAW_JOBS.filter(j=>j.kind==='rx').concat(RX_CLEAN).filter(j=>!j.stat && !j.flag && !j.dep && !has(j) && !none(j) && !JSON.stringify(j).includes('第四天')),'fed'+DAY);
  JOBS.forEach((o,i)=>{
    if (i<S.nextJob || o.kind!=='rx' || o.stat || o.flag || o.bag || o.dep) return;
    if (!has(o) && !(none(o) && ++empty>EMPTY_RX)) return;
    const k=pool.findIndex(j=>!JOBS.some(b=>b.kind==='rx' && same(j,b))); if (k<0) return;
    JOBS[i]={...pool.splice(k,1)[0], kind:'rx', t:o.t, by:o.by}; });
}
/** 還沒來的工作拿掉一件；拿掉處方的話，今天的統計跟著改 */
const dropRx=j=>{ const r=RX_STAT.by[j.by]; if (r) r[j.flag?'bad':'ok']--; RX_STAT.total--; if (j.flag) RX_STAT.bad--; dropJob(j); };
const dropJob=j=>{ const i=JOBS.indexOf(j); if (i>=S.nextJob) JOBS.splice(i,1); };
/** 處方多幾張、少幾張（n 是負的）。多的裡面混一張有問題的；有別張處方在等它先發生的，不拿掉 */
function moreRx(n,k){
  if (n<0){ const plain=JOBS.filter((j,i)=>i>=S.nextJob && j.kind==='rx' && !j.stat && !j.flag && !j.bag && !(j.pid===1&&j.d==='acet') && !(j.pid===12&&j.d==='mor'));
    keyedShuffle(plain,'fewer'+k).slice(0,-n).forEach(j=>{ dropJob(j); RX_STAT.total--; RX_STAT.by[j.by].ok--; }); return; }
  const unused=L=>L.filter((a,i)=>!a.stat && !JOBS.some(b=>b.kind==='rx'&&same(a,b)) && L.findIndex(b=>!b.stat&&same(a,b))===i);
  const pool=RAW_JOBS.filter(j=>j.kind==='rx').concat(RX_CLEAN,RX_FLAGGED).filter(j=>!j.stat);
  unused(laterCards(pool.filter(j=>!j.flag),'rx',21)).slice(0,n-1).forEach((j,i)=>addRx(j,'more'+k+i));
  unused(laterCards(pool.filter(j=>j.flag&&!j.lockBy),'bad',3)).slice(0,1).forEach(j=>addRx(j,'morebad'+k));
}
/** 窗口前的狀況多幾件、少幾件 */
function moreCrowd(n,k){
  const have=JOBS.filter((j,i)=>i>=S.nextJob && j.kind==='crowd');
  if (n<0){ if (have.length>1) dropJob(keyedPick(have,'crowd'+k)); return; }
  laterCards(CROWD_CASES,'crowd',5).filter(c=>!have.some(j=>j.id===c.id)).slice(0,n).forEach((c,i)=>JOBS.push({...c, kind:'crowd', t:freeTime('crowd'+k+i,60,650)}));
}
/* 一天的量：標準的地點大約 70 件，一件一件做得完，也喘得過氣。
   站在調劑檯前的時間還是要多過回答問題的時間，所以每一類選擇題一天只留一兩件。RX_DAY 是標準地點一天幾張處方，人多的地方多一些 */
const QUIZ_MAX={con:2, ass:1, crowd:2, emt2:1, edu:1}, EVT_MAX=1, RX_DAY=28;
const rxToday=()=>Math.round(RX_DAY*(1+(placeOf().rx||0)*.7));
function dayLoad(){
  const own=j=>j.stat||j.dep||j.lockBy||j.id==='a3'||WORLD_Q.some(q=>q.id===j.id)||RUMOURS.some(r=>r.q===j.q)||EVENING_CARTS.some(c=>c.title===j.title);
  const plain=L=>L.sort((a,b)=>+!!(a.day||a.stage)-+!!(b.day||b.stage)), cut=(L,max,k)=>plain(keyedShuffle(L.filter(j=>!own(j)),k)).slice(0,Math.max(0,L.length-max)).forEach(dropJob), wait=f=>JOBS.filter((j,i)=>i>=S.nextJob&&!j.forYou&&f(j));      // 專程來找你的不算在內
  for (const k in QUIZ_MAX) cut(wait(j=>j.kind===k),QUIZ_MAX[k]+(k==='crowd'?Math.min(1,placeOf().crowd||0):0),'less'+k);      // 人多的地方還是人多
  cut(wait(j=>j.kind==='evt'&&EVT_POOL.some(e=>e.id===j.id)&&!['raid','comms'].includes(j.id)),EVT_MAX,'lessevt');
  // 處方：同一袋的、街口爆炸那幾張、有前後關係的都留著；其他的裡面有問題和沒問題的照原本的比例一起少
  const rx=JOBS.filter(j=>j.kind==='rx'), over=rx.length-rxToday(), free=plain(keyedShuffle(wait(j=>j.kind==='rx'&&!j.bag&&!own(j)),'lessrx'));      // 只有這幾天才有的題目排在後面，先留著
  if (over>0){ const bad=free.filter(j=>j.flag), ok=free.filter(j=>!j.flag), nb=Math.min(Math.max(0,bad.length-2),Math.round(over*bad.length/Math.max(1,free.length)));
    [...bad.slice(0,nb),...ok.slice(0,over-nb)].forEach(dropRx); }
  swapRx();
}
function applyWho(){
  if (S.whoDone) return; S.whoDone=true;
  const w=me(), p=placeOf(), f=w.from?FROM[w.from]:{}, drop=dropJob;
  if (p.rx) moreRx(Math.round(JOBS.filter(j=>j.kind==='rx').length*p.rx),'');
  // 交戰區外圍：一定會有一次警報，還有遠處的砲聲
  if (p.raid && !JOBS.some(j=>j.kind==='evt'&&j.id==='raid')) JOBS.push({kind:'evt', id:'raid', t:freeTime('raid',200,560)});
  for (let i=0;i<(p.boom||0);i++) S.pending.push({at:30+(i+keyedRand('boom'+i))*650/p.boom, boom:true});
  if (p.crowd) moreCrowd(p.crowd,'');
  if (DAY<=4 || !CARRY) applySince();
  phaseJobs();
  swapRx();
  if (S.who) planSky();
  planScouts(); swapTaught(); coldJob();
  // 車
  const cars=JOBS.filter(j=>j.kind==='logi');
  if (p.convoy<0 && cars.length>1) drop(keyedPick(cars,'car'));
  const car=(mode,k)=>{ const c=laterCards(CONVOYS,'car',3).find(c=>!JOBS.some(j=>j.kind==='logi'&&j.c===c)); if (c) JOBS.push({kind:'logi', c, mode, t:freeTime(k,150,600)}); };
  if (p.take) car('take','cartake');
  if (f.convoy) car('give','cargive');
  // 現場求援：換成你做得來的，換不到就由別人去
  const spare=dealKeyed(EMT_ASSIST.filter(a=>canTake({...a,kind:'emt2'})),99,'emt1',4).filter(a=>!JOBS.some(j=>j.kind==='emt2'&&j.title===a.title));
  JOBS.filter(j=>j.kind==='emt2' && !canTake(j)).forEach(j=>{ const a=spare.shift(), t=j.t; drop(j); if (a) JOBS.push({...a,t}); });
  startSkills(); startExtras();
  if (S.who) startWorld();             // 外面來的：傳聞的結果、附近的設施、要你決定的事
  if (S.who) startFlow();              // 點收、備出庫、排效期、找批號
  if (S.who) startOdd();                // 清單以外的東西、要你現場調的
  if (S.who) dayLoad();               // 一天的量：選擇題和處方都收到做得完的數目
  JOBS.sort((a,b)=>a.t-b.t);
  if (S.duty==='half') splitDay();     // 今天有兩個人：一部分歸同事
  if (DAY<=4 || !CARRY){ if (p.fuel) S.fuel+=p.fuel; if (BAG[w.bag].ice) S.iceReady=true;
    S.fatigue=Math.max(0,(f.fresh?0:S.fatigue)+meParts(w).reduce((a,p)=>a+(p.tired||0),0));
    if (WHY[w.why].brings) oldStock(WHY[w.why].brings).forEach(id=>addOdd(id, OFFLIST[id].q, '你自己帶來的')); }      // 接續的班：油和疲勞從昨天帶過來
  const fam=FAMILY[w.family];
  if (fam.visit) [[90,250],[430,600]].forEach(([a,b],i)=>S.pending.push({at:freeTime('fam'+i,a,b), fam:'visit', i}));
  if (fam.wait && keyedRand('news')<.6) S.pending.push({at:freeTime('news',480,640), fam:'news'});
  if (BODY[w.body].own) [[25,70],[400,470]].forEach(([a,b],i)=>S.pending.push({at:freeTime('own'+i,a,b), own:true, i}));
  dirty.top=dirty.stock=dirty.q=dirty.detail=dirty.bg=true;
}
/** 自己的藥。手上有事就等一下再吃 */
function ownMeds(c){
  if (S.task || S.parked){ S.pending.push({...c, at:S.t+4}); return; }
  startWork('吃自己的藥', T.own, ()=>log(c.i?'你把下午那一份也吃了，在自己的紀錄上打勾。':'你把自己早上的藥吃了。別人的都記得，自己的也要記得。','l-ok'));
}
/** 遠處的砲擊：牆會震、灰會掉，不影響手上的事 */
function farBoom(){
  shake=Math.max(shake,.3); if (M) M.farFlash=1; sfx('far');
  log(keyedPick(['遠處一陣悶響，杯子裡的水晃了一下。','砲聲連著三下，天花板掉了一點灰。','又是那個方向。這一次比較近。','燈閃了一下，沒有人抬頭。'],'boomt'+Math.round(S.t)),'l-warn');
}
/** 家人來窗口，或是終於有消息。手上有事就等一下再來 */
function familyTime(c){
  if (S.task || S.parked || S.commsDown>S.t && c.fam==='news'){ S.pending.push({...c, at:S.t+5}); return; }
  if (c.fam==='news'){ S.fatigue=Math.max(0,S.fatigue-20); dirty.top=true;
    log('手機亮了一下。家人傳來兩個字：平安。','l-ok'); narrate('你把那兩個字看了三遍，然後把手機放回抽屜。'); return; }
  say('家人', c.i?'我把晚餐放在這裡。你忙，我不吵你。':'你有沒有吃東西？我就來看一眼。', 5200);
  startWork('跟家人說幾句話', T.fam, ()=>{ S.fatigue=Math.max(0,S.fatigue-6); log('家人回去了。你把口罩戴好，回到檯前。','l-ok'); });
}

/* ---------- 選了會怎樣 ----------
   從上面的表算出來，不另外寫一份說明：數字改了，畫面上講的就跟著改。 */
const T_NAME={brief:'幫手的作業簡介',ask:'問開立者',sub:'改用替代品項',partial:'先給第一劑',ret:'退回處方',con:'回覆諮詢',conPub:'回答民眾的諮詢',wq:'回答窗口的提問',edu:'用藥指導',lang:'語言不通的傷患',crowd:'窗口秩序',logi:'物流與徵調',
  ass:'支援作業',assLong:'較長的支援作業',look:'查手冊',count:'盤點',recount:'再盤一次',pack:'分裝備藥包',tidy:'紀錄歸檔',iceBg:'預製冰塊',ice:'臨時製冰',doff:'脫防護衣', rest:'短暫休息',
  idnIntl:'辨識外國品項',idnDom:'辨識國內品項',reqList:'要求書面清單',mix:'臨場調製',odd:'判斷非標準品項',wld:'決定站外的事',emtCover:'護理師處理現場'};
/** 一個選項帶來的差別：[是不是變輕鬆, 文字]。role：現場的事輪不輪得到你（證照名稱，沒有證照是 none） */
function effects(o, role=o.cert||(o===ALSO.no?'none':'')){
  const out=[], min=k=>T_BASE[k];
  for (const k in o.t) if (T_NAME[k] && Math.max(1,min(k)+o.t[k])!==min(k)) out.push([o.t[k]<0, `${T_NAME[k]} ${min(k)}→${Math.max(1,min(k)+o.t[k])} 分`]);
  const x=o.x, pct=v=>v<1?`少花 ${Math.round((1-v)*100)}%`:`多花 ${Math.round((v-1)*100)}%`;
  if (x.five) out.push([x.five<1, `數藥、剪藥排${x.vial===x.five?'、拿針劑':''}的時間${pct(x.five)}`]);
  if (x.vial && x.vial!==x.five) out.push([x.vial<1, `拿針劑的時間${pct(x.vial)}`]);
  if (x.aid) out.push([true, `基礎照護（翻身、量生命徵象等）的時間${pct(x.aid)}`]);
  if (x.dark) out.push([true, `停電時配藥只慢 ${Math.round((T_BASE.dark*x.dark-1)*100)}%（原本 ${Math.round((T_BASE.dark-1)*100)}%）`]);
  if (x.pace) out.push([x.pace>1, `在站裡走動${x.pace>1?'快':'慢'}一點`]);
  if (o.own) out.push([false, `白天要停下來吃兩次藥，每次 ${T_BASE.own} 分鐘`]);
  if (o.nolift) out.push([true,'翻身、固定病人這類搬抬的工作由別人去']);
  if (x.scavRow) out.push([true, `清點搜刮來的藥，每項時間${pct(x.scavRow)}`]);
  if (o.convoy>0) out.push([true,'多一趟來補給的車']);
  if (o.fresh) out.push([true,'開站時沒有疲勞']);
  if (o.stamina) out.push([o.stamina<1, `疲勞累積${o.stamina<1?'慢':'快'} ${Math.round(Math.abs(1-o.stamina)*100)}%`]);
  if (o.tired) out.push([o.tired<0, `開站時疲勞${o.tired<0?'少':'多'} ${Math.abs(o.tired)}`]);
  if (o.rest) out.push([o.rest>0, `每次休息，疲勞${o.rest>0?'多':'少'}退 ${Math.abs(o.rest)}（原本 30）`]);
  if (o.keep) out.push([false, `本站的藥只剩第四天的 ${Math.round(o.keep[0]*100)}～${Math.round((o.keep[0]+o.keep[1])*100)}%`], [false,'帳面跟架上差得更多'], [true, `架上已經有 ${o.had} 樣搜刮回來的`]);
  if (o.shift<0) out.push([true,'架上還有七成到九成'], [true,'帳面大致是準的'], [true,'空針、標籤這些耗材都還夠'], [false,'架上沒有搜刮來的東西']);
  if (o.shift===0) out.push([true,'沒有調整']);
  if (o.visit) out.push([false, `白天會來找你兩次，每次 ${T_BASE.fam} 分鐘`]);
  if (o.wait) out.push([true,'傍晚前後，可能會有消息']);
  if (o.ice) out.push([true,'開站就有一組冰寶與保冷袋，不用先製冰']);
  if (o.rx) out.push([o.rx<0, `處方${o.rx<0?'少':'多'}大約 ${Math.round(Math.abs(o.rx)*100)}%`]);
  if (o.crowd) out.push([o.crowd<0, `窗口前的狀況${o.crowd<0?'少':'多'} ${Math.abs(o.crowd)} 件`]);
  if (x.goneRx) out.push([x.goneRx>1, `一般處方等到 ${Math.round(T_BASE.goneRx*x.goneRx)} 分鐘才會走人（標準 ${T_BASE.goneRx}）`]);
  if (o.heat && o.heat!==1) out.push([o.heat<1, `被盤旋鎖定的速度${o.heat<1?'慢':'快'} ${Math.round(Math.abs(o.heat-1)*100)}%`]);
  if (x.goneStat) out.push([false,`STAT 只等 ${Math.round(T_BASE.goneStat*x.goneStat)} 分鐘（標準 ${T_BASE.goneStat}）`]);
  if (o.raid) out.push([false,'一定會遇到空襲警報']);
  if (o.odd>3 || o.mix>2) out.push([false,'清單以外的東西和臨場調製都比較多']);
  if (o.take) out.push([false,'多一次來徵調藥品的車']);
  if (o.convoy<0) out.push([false,'補給或徵調的車少來一趟']);
  if (o.fuel) out.push([o.fuel>0, `發電機油${o.fuel>0?'多':'少'} ${Math.abs(o.fuel)} L`]);
  if (o.skills) out.push([true,'遇到專長的題目，回答時間減半'], [false, `多 ${o.skills.length} 個人專程來找你`]);
  if (o.brings) out.push([true, `架上多 ${o.brings} 樣你帶來的東西`]);
  if ('lv' in o && !out.length) out.push([true,'處方、補給和威脅都照標準']);
  if (o.comms) out.push([true, `無線電中斷的時間短 ${Math.round((1-o.comms)*100)}%`]);
  const sp=o.sp?[].concat(o.sp===true?[]:Array.isArray(o.sp)?o.sp:o.n):[]; if (sp.length) out.push([true, `遇到講${sp.join('、')}的人，不用等人翻譯，時間減半`]);
  const fav=o.favors??(o.ask?1:0); if (fav) out.push([false, `白天會有人來找你幫忙 ${fav} 次，每次 ${T_BASE.favor} 分鐘`]);
  if (role==='EMT-2') out.push([true,'可以做完整的現場處置'],[false,'重大現場會把你叫走，佇列在背後長高']);
  else if (role==='EMT-1') out.push([false,'重大現場時，找不到第二個人核對']);
  else if (role==='none') out.push([true,'重大現場不用你離開藥局'],[false, `有人倒下的 ${T_BASE.emtCover} 分鐘內，找不到第二個人核對`]);
  if (!out.length) out.push([true,'沒有額外的差別']);
  return out.sort((a,b)=>b[0]-a[0]);
}
