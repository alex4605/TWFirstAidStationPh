"use strict";
/* 還開著 STILL OPEN — 非藥學專長（可以複選）與更早之前的經歷（可以複選）
   跟其他選項一樣，只改花多少時間、外面有多危險、撐多久；劑量、正解、解說不變。
   每一項都有代價：大家知道你會，白天就會有人來找你幫一次忙（T.favor 分鐘）。EMT 的代價是原本就有的：現場會來叫你。
   g：畫面上分在哪一組；sp：會講哪一種話（對 LANG_CASES 的 tr）；st：故事裡的一句；ask／done：誰來找你、做完之後；fx：幫完忙多出來的一點好處 */
const ALSO = {
  no:  {old:1, n:'無', d:'沒有特別的。翻身、量生命徵象這些基礎照護，站裡每個人都要會，一樣會找你。有人倒下時由護理師主責。', t:{}, x:{}},
  emt2:{g:'急救', n:'EMT-2', d:'醫護都在別處的時候，第一個到的人是你。', t:{}, x:{aid:.6}, cert:'EMT-2', st:'你還有一張 EMT-2 的證，本來以為只有演習用得到。'},
  emt1:{g:'急救', n:'EMT-1', d:'基礎處置受過訓，做起來俐落。重大現場由護理師主責，你在旁邊幫得上手。', t:{emtCover:-7}, x:{aid:.6}, cert:'EMT-1', st:'你考過 EMT-1，擔架怎麼抬還記得。'},
  prep:{g:'急救', n:'防災士', d:'停電、停水、冷鏈斷了怎麼辦，你演練過。', t:{iceBg:-5,ice:-4,doff:-2}, x:{}, st:'你上過防災士的課，那時候覺得講師太誇張。', ask:['里長','滅火器剩三支，你幫我看放哪裡比較對。'], done:'滅火器換了位置，出口的箭頭也重貼了。'},
  guard:{g:'急救', n:'救生員', d:'看得出誰快撐不住，也知道怎麼把人拖起來不傷到自己。', t:{}, x:{aid:.8}, stamina:.97, st:'你當過好幾個夏天的救生員。', ask:['吳志工','有人腳軟坐在樓梯口，你教我們怎麼扶。'], done:'你示範了一次。下一個人，他們自己扶起來了。'},
  en:  {g:'語言', n:'英語', sp:'英語', d:'看得懂外文包裝，也接得住講很快的人。', t:{idnIntl:-1}, x:{}, st:'你的英文好到可以吵架。', ask:['站長','有一張英文的公文，你看一下在講什麼。'], done:'是物資清單。站長鬆了一口氣，又嘆了一口氣。'},
  tai: {g:'語言', n:'臺語', sp:'台語', d:'長輩聽到你講臺語，肩膀會先放下來。', t:{edu:-1}, x:{}, st:'你從小跟阿嬤講臺語長大。', ask:['留觀區的阿嬤','少年仔，你來共我講一下，伊講的我聽無。'], done:'你坐下來慢慢講了一遍。她拍拍你的手。'},
  hak: {g:'語言', n:'客語', sp:'客語', d:'會講的人不多，遇到的時候對方會愣一下，然後笑。', t:{crowd:-1}, x:{}, st:'你家裡講客語。', ask:['林志工','有一位阿公只講客語，沒有人接得上。'], done:'他只是想知道廁所在哪裡。你帶他走過去。'},
  ja:  {g:'語言', n:'日語', sp:'日語', d:'包裝上的片假名，你念得出來。', t:{idnIntl:-1}, x:{}, st:'你日文考過檢定，追劇不用字幕。', ask:['李護理師','這台機器的說明書是日文的。'], done:'你翻了兩頁，在按鈕旁邊貼上中文。'},
  vi:  {g:'語言', n:'越南語', sp:'越南語', d:'工業區和市場裡的人，你可以直接問。', t:{crowd:-1}, x:{}, st:'你會講越南語，口音還被稱讚過。', ask:['門口的志工','外面有幾個人講越南話，你來一下。'], done:'他們在找同鄉。你把名字寫在牆上。'},
  ind: {g:'語言', n:'印尼語', sp:'印尼語', d:'很多看護姊姊，聽到你打招呼就不緊張了。', t:{crowd:-1}, x:{}, st:'你會講印尼語，是跟照顧阿公的看護學的。', ask:['陳志工','那位看護一直哭，我們聽不懂。'], done:'她想打電話回家。你教她怎麼排通訊的隊。'},
  th:  {g:'語言', n:'泰語', sp:'泰語', d:'會的字不多，問哪裡痛、痛多久剛好夠用。', t:{crowd:-1}, x:{}, st:'你在泰國住過兩年。', ask:['門口的志工','他一直雙手合十，是要什麼？'], done:'他是在說謝謝。你也回了一個。'},
  yue: {g:'語言', n:'粵語', sp:'粵語', d:'從港劇學起，後來真的用得到。', t:{crowd:-1}, x:{}, st:'你的粵語是從港劇開始學的。', ask:['林志工','那位先生說的話，好像是廣東話。'], done:'他想借一支筆。你陪他寫完一封信。'},
  sign:{g:'語言', n:'臺灣手語', sp:'手語', d:'停電、吵鬧、隔著玻璃，都還能講話。', t:{crowd:-1}, x:{dark:.95}, st:'你學過手語，手比嘴巴快。', ask:['李護理師','警報響的時候，那位先生沒有反應，他聽不到。'], done:'你跟他約好：燈閃兩下，就是要往裡面走。'},
  elec:{g:'技術', n:'水電', d:'發電機的聲音不對，你會先聽出來。', t:{}, x:{dark:.9}, fuel:8, st:'你有水電的底子，家裡的燈都是自己換的。', ask:['顧發電機的志工','它今天一直咳，你來聽一下。'], done:'是濾網塞住了。清掉以後，聲音順多了。', fx:{fuel:5}},
  ham: {g:'技術', n:'業餘無線電', d:'市話斷了，你知道還有哪個頻道有人在聽。', t:{}, x:{}, comms:.6, st:'你有業餘無線電的執照，陽臺上架過天線。', ask:['通訊兵','天線倒了，你會不會架？'], done:'你們把天線綁在曬衣竿上。沙沙聲裡，有人回答了。'},
  drone:{g:'技術', n:'無人機操作', d:'聽得出是哪一種、多高、有沒有在看你。', t:{}, x:{}, heat:.9, st:'你玩過空拍機，拍過很多次日出。', ask:['守門的人','頭上那一台，是在看我們，還是路過？'], done:'你聽了一會兒。是路過。你叫他們把反光的東西收進來。', fx:{expo:-3}},
  truck:{g:'技術', n:'大貨車駕照', d:'車怎麼倒進來、東西怎麼卸，你講得清楚。', t:{logi:-1}, x:{}, st:'你有大貨車駕照，年輕時跑過夜車。', ask:['司機','坡道太窄了，你幫我看後面。'], done:'車尾離牆一個拳頭。司機比了一個讚。'},
  wood:{g:'技術', n:'木工修繕', d:'架子歪了、輪子卡了，你順手就弄好。', t:{count:-2,tidy:-1}, x:{}, st:'你喜歡做木工，車庫裡有一張沒做完的椅子。', ask:['陳志工','床腳斷了一支，有沒有辦法？'], done:'你鋸了一段拖把柄。床不搖了。'},
  code:{g:'技術', n:'寫程式', d:'盤點表、班表，你用一張紙就排得比別人清楚。', t:{count:-3,recount:-1}, x:{}, st:'你會寫程式，以前幫藥局改過盤點表。', ask:['站長','電腦打不開了，裡面有名單。'], done:'你把名單救回來，印成紙。從今天起，一天印一次。'},
  care:{g:'照顧', n:'照顧服務員', d:'翻身、移位、餵飯，你知道力氣該用在哪裡。', t:{}, x:{aid:.75}, st:'你受過照顧服務員的訓練，照顧過自己的家人。', ask:['李護理師','那一床要移位，你來帶一下。'], done:'三個人一起，數到三。他沒有喊痛。'},
  calm:{g:'照顧', n:'心理支持志工', d:'有人崩潰的時候，你知道先不要講道理。', t:{crowd:-2}, x:{}, st:'你接過好幾年的協談電話。', ask:['王志工','她一直站在牆前面，不說話。'], done:'你陪她站了一會兒。她先開口的。', fx:{fatigue:3}},
  kids:{g:'照顧', n:'帶小孩', d:'怎麼讓小孩張嘴，你有二十種辦法。', t:{edu:-1}, x:{}, st:'你帶過兒童營隊，口袋裡有貼紙。', ask:['一個小朋友','你可以幫我畫一隻恐龍嗎？'], done:'你在藥袋背面畫了一隻。他說比較像雞。', fx:{fatigue:-5}},
  teach:{g:'照顧', n:'教過書', d:'一件事講三種說法，總有一種聽得懂。', t:{brief:-2}, x:{}, st:'你教過幾年書，粉筆灰還記得。', ask:['志工隊長','新來的三個人，你幫我講一次規矩。'], done:'你只講了三件事，叫他們講一遍給你聽。'},
  cook:{g:'照顧', n:'辦桌煮大鍋飯', d:'知道怎麼讓一百個人同時有飯吃，也知道自己什麼時候該吃。', t:{rest:-2}, x:{}, rest:4, st:'你跟著家裡辦過桌，一次煮三百人份。', ask:['廚房','米剩這些，今天要煮幾個人的？'], done:'你抓了水量，叫他們先泡米。晚上的粥比昨天稠。', fx:{fatigue:-3}},
  run: {g:'體力', n:'跑馬拉松', d:'知道怎麼配速，也知道三十公里之後會怎樣。', t:{}, x:{pace:1.15}, stamina:.94, st:'你跑過好幾場馬拉松，知道撞牆是什麼感覺。', ask:['站長','隔壁棟有人要拿藥單，你腳程快。'], done:'來回兩百公尺。你沒有喘。'},
  hike:{g:'體力', n:'登山嚮導', d:'看雲、看路、看誰走不動，都是習慣。', t:{}, x:{dark:.92}, stamina:.95, st:'你帶人爬過很多座山。', ask:['要撤離的一家人','走產業道路，晚上過得去嗎？'], done:'你在紙上畫了三個岔路，寫下哪裡有水。'},
  cargo:{g:'體力', n:'倉庫理貨', d:'一箱東西搬幾次，你會想辦法只搬一次。', t:{logi:-1,count:-2}, x:{scavRow:.85}, st:'你學生時代在倉庫理過貨。', ask:['庫備區的志工','這一堆要怎麼疊才不會倒？'], done:'重的放下面，標籤朝外。走道空出來了。'},
  book:{g:'文書', n:'記帳會計', d:'數字對不起來，你會睡不著。', t:{recount:-2,tidy:-3,reqList:-1}, x:{}, st:'你會記帳，家裡的發票都照月份夾好。', ask:['站長','物資的帳差了十二箱，你看得出來嗎？'], done:'同一張單被登記了兩次。帳平了。'},
  law: {g:'文書', n:'讀過法律', d:'哪些要寫下來、誰要簽名，你會先問。', t:{reqList:-2}, x:{}, st:'你讀過幾年法律，後來沒有走那條路。', ask:['里長','他們要徵用我們的車，這張紙可以簽嗎？'], done:'你叫他先寫上日期、數量，和誰拿走的。'},
  photo:{g:'文書', n:'攝影', d:'你習慣先看光，再看東西。包裝上的小字逃不掉。', t:{idnDom:-1,tidy:-1}, x:{}, st:'你拍照很多年了，底片還留著。', ask:['一位太太','可以幫我們全家拍一張嗎？怕之後湊不齊。'], done:'你按了三次快門。最小的那個每一張都閉眼睛。', fx:{fatigue:-2}},
  talk:{old:1, n:'通譯志工', d:'印尼文、越南文、英文都能應付幾句。基礎照護一樣會找你。', t:{lang:-2,crowd:-1}, x:{}, st:'你假日當通譯志工，手機裡存著幾句印尼文和越南文。'},
};
const uniq = L => L.filter((k,i)=>L.indexOf(k)===i);
/** 你有哪幾項（舊存檔是一個字串）。有 EMT-2 就不另外算 EMT-1 */
const alsoOf = w => { const L=uniq([].concat((w&&w.also)||[]).filter(k=>k in ALSO && k!=='no')); return L.includes('emt2')?L.filter(k=>k!=='emt1'):L; };
const packAlso = L => L.length>1 ? L : L[0]||'no';
/** 更早之前做過的，從最近的排到最早的。沒有執業過的人沒有這一項 */
const pastOf = w => w && w.from && w.from!=='none' && Array.isArray(w.past) ? uniq(w.past.filter(k=>k in FROM && !FROM[k].old && k!=='none' && k!==w.from)) : [];
/** 上一個職位剩一半，再上一個又剩一半。好的、壞的都一樣打折 */
const pastShare = i => .5**(i+1);
const shareTxt = i => `${+(pastShare(i)*100).toFixed(1)}%`;
const pastPart = (k,i) => { const f=FROM[k], m=pastShare(i), o={};
  for (const a in f.t){ const v=halfMin(f.t[a]*m); if (v) o[a]=v; }
  return {n:f.n, s:`曾任${f.s||f.n}（${shareTxt(i)}）`, d:f.d, t:o, x:Object.fromEntries(Object.entries(f.x).map(([a,v])=>[a,1+(v-1)*m]))}; };
/** 好幾項合成一項來看 */
function mergeParts(L){
  const o={d:'', t:{}, x:{}};
  for (const p of L){
    for (const k in p.t) o.t[k]=(o.t[k]||0)+p.t[k];
    for (const k in p.x) o.x[k]=+((o.x[k]??1)*p.x[k]).toFixed(3);
    for (const k of ['stamina','heat','comms']) if (p[k]) o[k]=+((o[k]??1)*p[k]).toFixed(3);
    for (const k of ['fuel','rest']) if (p[k]) o[k]=(o[k]||0)+p[k];
  }
  for (const k in o.t) o.t[k]=halfMin(o.t[k]);
  return o;
}
/** 打折之後的分鐘數，留到半分鐘 */
const halfMin = v => Math.round(v*2)/2;
const favorsOf = w => alsoOf(w).filter(k=>ALSO[k].ask);
const speaks = j => alsoOf(me()).map(k=>ALSO[k]).find(a=>a.sp && (j.tr||[]).includes(a.sp));
/** 你自己聽得懂：不用等人翻譯，時間減半 */
const langMins = j => speaks(j) ? T.lang/2 : T.lang;
const commsFactor = () => alsoOf(me()).reduce((a,k)=>a*(ALSO[k].comms||1),1);
const ownHeat = () => alsoOf(me()).reduce((a,k)=>a*(ALSO[k].heat||1),1);
/** 開站：每一項排一次有人來找你，平均散在一天裡 */
function startExtras(){
  const L=keyedShuffle(favorsOf(me()),'favor'); L.forEach((k,i)=>S.pending.push({at:freeTime('favor'+k, 50+i*560/L.length, 50+(i+1)*560/L.length), favor:k}));
  const fuel=alsoOf(me()).reduce((a,k)=>a+(ALSO[k].fuel||0),0); if (fuel && (DAY<=4 || !CARRY)) S.fuel+=fuel;
}
/** 有人來找你幫忙。手上有事就等一下 */
function doFavor(c){
  const a=ALSO[c.favor]; if (!a || !a.ask) return;
  if (S.task || S.parked || S.gate&&S.gate.up){ S.pending.push({...c, at:S.t+5}); return; }
  say(a.ask[0], a.ask[1], 5200);
  startWork(`幫忙：${a.n}`, T.favor, ()=>{ const f=a.fx||{};
    if (f.fuel) S.fuel=Math.min(300,S.fuel+f.fuel); if (f.expo) S.expo=Math.max(0,S.expo+f.expo); if (f.fatigue) S.fatigue=Math.max(0,Math.min(100,S.fatigue+f.fatigue));
    dirty.top=true; log(a.done,'l-ok'); });
}
