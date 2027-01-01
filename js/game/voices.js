"use strict";
/* 還開著 STILL OPEN — 誰在說話：領藥的人、走動時看見什麼、維安人員、打招呼 */

/* ---------- 6b. 領藥：有人真的會來拿 ----------
   調劑完不是結束。有人從診療區或留觀區走過來、站在領藥窗口、複誦、簽名、把藥帶走。 */
const SPEAK_COL = {'張醫師':'doc','何醫師':'doc','林醫師':'doc','陳醫師':'doc','郭醫師':'doc',
  '李護理師':'nurse','蘇護理師':'nurse','周護理師':'nurse',
  '孫放射師':'rad','汪醫檢師':'lab','葉心理師':'psy','站長':'admin','家屬':'out','你':'me'};
const NURSES=['李護理師','蘇護理師','周護理師'];
const speech={q:[],cur:null,until:0};
function say(who,text,ms){
  // 有人跟你說話，優先於環境敘述：插到敘述前面，必要時把正在顯示的敘述切掉
  const item={who,text,ms:Math.round((ms||5400)*1.45)};
  const i=speech.q.findIndex(x=>!x.who);
  if (i>=0) speech.q.splice(i,0,item); else speech.q.push(item);
  if (speech.q.length>7) speech.q.shift();
  if (speech.cur && !speech.cur.who) speech.until=0;
  log(`${who}：「${text}」`,'l-say');
}
/** 換了地方：還沒講完的環境敘述不要跟著你走 */
function hush(){ speech.q=speech.q.filter(x=>x.who); if (speech.cur && !speech.cur.who) speech.until=0; }
function narrate(text,ms){
  speech.q.push({who:'',text,ms:Math.round((ms||4600)*1.45)}); if(speech.q.length>6) speech.q.shift();
  log(text,'l-nar');
}

/* ---------- 6c. 走到哪、看見什麼 ----------
   你不是坐在調劑檯前的一雙手。你會走出去，而走出去會看見東西、會被叫住。 */
const ZONE_LOOK = {
  pharm:['調劑檯上那盞暖白工作燈是全站最亮的地方。層架依分類排開，處方籃裡的紙還在那裡。',
         '磨粉機旁邊有一層薄薄的白粉。你上次擦是什麼時候？'],
  store:['庫備品區。上鎖的藥櫃、上鎖的冰箱、溫濕度計。冰箱的壓縮機在低聲運轉——那個聲音代表電還在。',
         '層架上的紙箱按七日儲備堆著。你知道哪一箱快見底，但你沒有寫下來。'],
  tri:  ['檢傷掛號區。單一入口、單向動線，桌上攤著幾張還沒建檔的紙本紀錄單。',
         '掛號桌邊有一疊空白的傷病患資料登錄表，最上面那張被血指印弄髒了。'],
  tx1:  ['診療區一。隔簾拉著，裡面有金屬器械碰撞的聲音，和一個人壓抑的呼吸。',
         '診療區一的推車上，敷料只剩兩包。'],
  tx2:  ['診療區二。地上有還沒清的紗布包裝紙。有人剛在這裡做完什麼。',
         '診療區二暫時空著。點滴架靠在柱子旁邊，像在等下一個人。'],
  obs:  ['留觀區。十張床，七張有人。點滴一滴一滴落下的聲音，在柱列之間來回反射。',
         '留觀區最靠牆那床在咳。柱子擋住了視線，你要走近才看得見是誰。'],
  iso:  ['隔離區。帳篷式的區隔，門口掛著個人防護裝備。裡面沒有聲音。',
         '隔離區門口的防護衣少了兩套。有人進去過。'],
  pub:  ['公共空間。候診的、等領藥的、和單純沒有別的地方可去的人，混在一起坐著。',
         '公共空間的角落有人在低聲吵架。關於位置，或是關於誰先看。'],
  admin:['行政區。白板上寫著今天的人員分派與通報時間，字跡被擦過好幾次。',
         '行政區的無線電在沙沙作響，沒有人在聽。站長不在。'],
  waste:['廢棄物處理區。感染性、針具、一般，三個桶子。針具桶快滿了。',
         '廢棄物處理區的味道比昨天重。清運沒有來。'],
  mort: ['罹難遺體管理區。屍袋整齊地疊著，數量比昨天少了幾個。你沒有細看。',
         '這一區很安靜，而且刻意離公共空間有一段距離。指引是這樣要求的。'],
  ramp: ['車道口。外面的光從斜坡頂端漏進來一點點，剛好夠看見輪印和乾掉的血。',
         '車道口。你在這裡待越久，上面盯著的眼睛就越容易記住這個入口。'],
};
/* 走動時的隨機遭遇：同一個地方每次不一定遇到同一件事 */
const ENCOUNTERS = [
 {z:'store', who:'', t:'你發現有一箱 Cephalexin 被塞在輸液那一層。不知道誰放的，也不知道放多久了。',
  fx:()=>mark('P4',true,'巡視時發現並更正錯置的儲位')},
 {z:'store', who:'', t:'溫濕度計的紙本紀錄停在昨天下午。從那之後沒有人抄過。',
  fx:()=>mark('P5',true,'巡視時發現冷鏈溫度紀錄中斷，補記並恢復每小時記錄')},
 {z:'store', who:'吳志工', t:'藥師，這幾箱是今天早上送來的，我不知道該放哪，先堆在這裡可以嗎？'},
 {z:'waste', who:'', t:'針具桶滿到蓋子合不起來了。旁邊有人用膠帶把它纏住。',
  fx:()=>mark('P3',true,'巡視時發現針具桶滿溢，通報更換')},
 {z:'waste', who:'', t:'一個空的 Morphine 安瓿躺在一般垃圾桶裡。管制藥品的空瓶不該出現在這裡。',
  fx:()=>mark('P3',true,'巡視時發現管制藥品空安瓿流入一般垃圾，收回並登記')},
 {z:'pub',   who:'家屬', t:'藥師，我排在前面，為什麼他先拿？我媽也在等啊。'},
 {z:'pub',   who:'家屬', t:'你們有沒有那種……治高血壓的？我爸的藥吃完三天了，他今天早上站起來就暈。'},
 {z:'pub',   who:'', t:'角落有個孩子在哭，沒有人在哄。他旁邊放著一個空的藥水瓶。'},
 {z:'obs',   who:'周護理師', t:'藥師你來得正好，六床的點滴快跑完了，下一瓶是哪一種？'},
 {z:'obs',   who:'', t:'最靠牆那床的床頭卡上，藥名那一欄是空的。有人給過藥，但沒有人寫。',
  fx:()=>mark('P3',true,'巡視時發現給藥紀錄缺漏，請護理端補登')},
 {z:'tri',   who:'李護理師', t:'藥師，這位剛進來的說他有在吃抗凝血劑，但講不出藥名。你能問得出來嗎？'},
 {z:'tri',   who:'', t:'掛號桌上壓著一疊藥袋，都是民眾自己帶來的。沒有人整理。'},
 {z:'tx1',   who:'張醫師', t:'等一下——這支你剛配的，濃度我再確認一次。我不是懷疑你，是我自己要再看一遍。'},
 {z:'tx2',   who:'', t:'處置台上有兩支已經抽好但沒有貼標的空針。你不知道裡面是什麼。',
  fx:()=>mark('P12',true,'巡視時發現未標示的預抽注射劑，依規棄置')},
 {z:'admin', who:'站長', t:'藥師，你等下有空的話，把你手上的缺藥清單給我一份。我要往上報。'},
 {z:'admin', who:'', t:'白板右下角有人用紅筆寫了「藥師：24h」。字跡不是你的。'},
 {z:'iso',   who:'', t:'隔離區門口的防護衣少了兩套，簽領本上沒有紀錄。'},
 {z:'ramp',  who:'吳志工', t:'藥師，外面現在不要出去。剛剛那個聲音又回來了，而且比較低。'},
 {z:'mort',  who:'', t:'你在門口停了一下，沒有進去。屍袋的數量你昨天數過，今天不想數。'},
 {z:'pharm', who:'', t:'處方籃裡最底下那張的邊角已經被摸得起毛了。它在那裡多久了？'},
];
/* ---------- 維安人員 ----------
   這裡是災區。外面的路在監視之下，而你在地下二樓。
   走道上偶爾會有人經過：國軍的數位迷彩、員警的維安背心、民防的識別臂章。
   偶爾——很偶爾——是盟軍，穿著你不太認得的迷彩，講的話你也不一定聽得懂。
   他們不是敵人也不是麻煩。他們只是今天也在上班的人，而且身上偶爾有你能處理的事。 */
const SECURITY = [
 {k:'mil', w:32, name:'國軍士官', tag:'數位迷彩・步槍背帶',
  kit:{col:0x414b36, trouser:0x3f4934, helmet:0x3c4632, vest:0x2b3226, camo:1, band:0x8a9663, skin:1},
  lines:['藥師嗎？這一區我們接手警戒了，門口我留一個人。',
    '我班上有個弟兄手掌被鐵皮劃到，昨天弄的。你們有破傷風嗎？',
    '外面那條路不要走。真的不要走。',
    '你們的發電機聲音在外面聽得到。晚上要不要我幫你們拉個遮音的？']},
 {k:'pol', w:28, name:'員警', tag:'維安勤務・反光背心',
  kit:{col:0x303b4b, trouser:0x28303d, cap:0x242b37, vest:0x2c3543, band:0xd9c35a, skin:0},
  lines:['藥師，領藥那邊我看一下就好，不會打擾你。',
    '剛剛有人在樓梯間問我這裡有沒有安眠藥。我沒讓他進來。',
    '如果有人跟你要管制藥品又拿不出處方，你按牆上那顆鈴，我兩分鐘到。',
    '我今天第三班了。你呢？喔……你沒有班。']},
 {k:'civ', w:22, name:'民防團員', tag:'民防・識別臂章',
  kit:{col:0x4b5b53, trouser:0x404e47, cap:0x3b4741, vest:0x506158, band:0xc9a24e, skin:2},
  lines:['藥師好，我是民防的。上面收容所那邊有人在問慢性病的藥。',
    '我等一下要跑一趟區公所，有什麼要我幫你帶的嗎？',
    '你們這裡的動線我幫你重畫了膠帶，剛剛有人走錯進到隔離區。']},
 // near：離前線夠近的站才會來（postNow 的 0–3）
 {k:'uav', w:14, near:1, name:'無人機操作手', tag:'護目鏡掛在脖子上・背著一箱電池',
  kit:{col:0x5a5650, trouser:0x3f4934, cap:0x2a2f2c, camo:1, half:true, band:0x7fb0c0, skin:1},
  lines:['藥師，借我一個插座，二十分鐘就好。我有三顆電池是空的。',
    '我在上面看過你們的車道口。從天上看，什麼都看不到，蓋得很好。',
    '我看得到前面每一條巷子，可是我三個禮拜沒有走過路了。',
    '不要站在門口太久。我找人就是這樣找的。']},
 {k:'tank', w:12, near:2, name:'戰車車長', tag:'戰車頭盔・手套上都是油',
  kit:{col:0x353d2e, trouser:0x353d2e, helmet:0x23281f, vest:0x2b3226, band:0x9a8a5a, skin:2},
  lines:['講大聲一點，我耳朵還在響。',
    '我們那台履帶斷了，停在你們前面那條街。今天晚上以前會拖走。',
    '裡面夏天五十度。你們這裡好涼。']},
 {k:'mech', w:12, near:2, name:'保養士官', tag:'工作服・腰上掛著一圈板手',
  kit:{col:0x4b4a46, trouser:0x3f4934, cap:0x2a2f2c, camo:1, half:true, band:0xb08a3a, skin:0},
  lines:['有沒有洗得掉機油的東西？我洗了三次，還是黑的。',
    '外面那一台有十七個洞。十六個補好了，最後一個我留著當紀念。',
    '你們發電機的聲音不太對，等一下我幫你聽一下。']},
 // 盟軍：稀有。迷彩樣式你不太認得，講的話也不是你熟的那一種。
 {k:'jp', w:8, name:'盟軍聯絡士官', tag:'迷彩樣式你不太認得・臂章是別的國旗', lang:'日語',
  kit:{col:0x414f36, trouser:0x3f4c34, helmet:0x3d4a33, vest:0x313b2a, camo:2, band:0xb9c2bc, skin:1},
  lines:[{t:'すみません、薬剤師さんですか。破傷風の予防接種はありますか。',
    zh:'（他在問你是不是藥師，以及有沒有破傷風疫苗。「破傷風」三個漢字你看得懂。）'},
   {t:'これ、うちの隊員の薬です。成分を確認してもらえますか。',
    zh:'（他遞來一個藥袋，上面是日文。他要你確認成分。）'},
   {t:'ありがとう。本当に助かりました。',
    zh:'（他鞠了一個躬，比你預期的深。）'}]},
 {k:'en', w:6, name:'盟軍衛勤士官', tag:'迷彩樣式你不太認得・臂章上是紅十字', lang:'英語',
  kit:{col:0x7d7154, trouser:0x796d51, helmet:0x7b7053, vest:0x5d553e, camo:3, band:0xc6362f, skin:3},
  lines:[{t:'Corpsman. Do you have tetanus toxoid? Two of my guys need it.',
    zh:'（他在問破傷風類毒素，他有兩個人需要。）'},
   {t:'Generic names only, please. I cannot read your brand names.',
    zh:'（他請你用學名溝通——他看不懂中文商品名。這句話其實是專業的。）'},
   {t:'Write it down for me. Dose, interval, how many days.',
    zh:'（他要書面的：劑量、間隔、天數。他知道口頭說完就會忘。）'}]},
 {k:'plain', w:5, name:'盟軍聯絡官', tag:'穿便服・只有背心和靴子是軍用的', lang:'英語',
  kit:{col:0x5b6670, trouser:0x6f6550, cap:0x2f3438, vest:0x4b4a3e, band:0x8f9aa0, skin:3},
  lines:[{t:"Don't mind the clothes. Less attention this way.",
    zh:'（他說不用在意他穿什麼，這樣比較不引人注意。）'},
   {t:'How many people sleep here at night?',
    zh:'（他在問晚上有多少人睡在這裡，拿著小本子記。）'},
   {t:'I will tell them this place is still open.',
    zh:'（他說，他會告訴外面的人，這裡還開著。）'}]},
];
const GREETS = {
  '張醫師':['藥師，等下傷患07 我可能還要一支 TXA，你先幫我留著。',
           '你還好嗎？你今天從八點站到現在，我沒看你坐下過。',
           '我剛剛差點開錯一張。還好你上次跟我說過那件事。',
           '如果我倒下來，你要接手決定給藥。你知道吧？'],
  '何醫師':['藥師，我開的那張 Ipratropium 你配了嗎？他喘得有點快。',
           '有件事想問你——我們的抗生素還撐得住幾天？你比我清楚。',
           '我有個病人堅持要他原本的牌子。你幫我跟他講一下成分一樣好不好？',
           '這幾天我開的藥比我這半年都多。'],
  '林醫師':['藥師，我不太會開內科的藥，你多幫我看一下。',
           '這個劑量你幫我算，我怕我算錯。我平常是拿刀的。',
           '我寫得太簡單的話你直接退我，不要客氣。'],
  '陳醫師':['藥師……你剛剛退我的那張，可以教我一下嗎？我想弄懂。',
           '我這三年開的都是保養的處方。這裡的東西我很多都是第一次。',
           '謝謝你把那張攔下來。我回去查了。'],
  '郭醫師':['小朋友，我開了四十年藥，不過你們的規矩我照著來。',
           '我習慣寫老的商品名，你看不懂就問我，不要猜。',
           '我以前在對面開診所。那棟已經沒有了。'],
  '李護理師':['嗨藥師。等下我去領藥，你不用特地跑一趟。',
             '藥師，留觀三床那個止痛，時間到了我可以給嗎？',
             '你寫在藥袋上的字，家屬說他看得懂。這很少見。',
             '我剛剛把你那張書面指示影印了三份，貼在三個床頭。'],
  '蘇護理師':['藥師，剛剛那支冷藏的我放保冷袋了，你放心。',
             '嗨，問一下，鼻胃管那個到底能不能磨粉？我怕又弄錯。',
             '你上次教我看的那個刻痕，我今天用到了。',
             '我抄的那張你再核一次好不好？我抄了太多張，眼睛花了。'],
  '周護理師':['藥師你慢慢來，我這邊還撐得住。',
             '嗨藥師——你等下經過留觀區的話，幫我看一眼六床的點滴好嗎？',
             '八床的阿嬤剛剛叫我「阿玲」。那是她女兒的名字。',
             '我今天第一次遇到有人跟我說謝謝。我有點不習慣。'],
  '吳志工':['藥師好。有什麼要搬的跟我說，我力氣還夠。',
           '外面又有人抬進來了。我先去幫忙。',
           '我把窗口前面的椅子多排了兩張，站著等太久了。',
           '我不懂藥，但我懂排隊。那個我可以顧。'],
  '孫放射師':['藥師，我這邊沒有電，機器開不了。我來看看有什麼可以幫的。',
             '我本來是照 X 光的。現在我幫忙抬人。'],
  '汪醫檢師':['藥師，血糖機的試紙還有多少？我這邊快用完了。',
             '我可以幫你看效期。那個我很會。'],
  '葉心理師':['藥師，你自己也要顧。我說真的。',
             '如果窗口有人狀況不好，叫我，不要自己扛。',
             '你今天處理的那位太太——我後來陪她坐了半小時。她有講話了。'],
  '站長':['藥師，你需要什麼，寫給我。',
         '這一站我最怕倒下的人，就是你。'],
};
/* 有些話要真的發生過才說得出口 */
const GREET_IF=[
  [/從八點站到現在/, ()=>S.t>240],
  [/藥袋上的字/, ()=>S.dispensed>0],
  [/那張書面指示/, ()=>DAY>4],                                   // 書面指示是前一晚交班時寫的
  [/我抄的那張/, ()=>pending().some(j=>j.kind==='rx' && j.by==='蘇護理師')],
  [/那張 Ipratropium/, ()=>pending().some(j=>j.kind==='rx' && j.by==='何醫師' && j.drug.id==='ipra')],
  [/退我的那張|那張攔下來/, ()=>S.jobs.some(j=>j.status==='returned' && j.by==='陳醫師')],
  [/那支冷藏的/, ()=>S.jobs.some(j=>j.cold && j.status==='done')],
  [/處理的那位太太/, ()=>S.jobs.some(j=>j.kind==='crowd' && j.status==='done')]];
const turnBy=(L,n)=>L.map((_,i)=>L[(i+n)%L.length]);      // 從第 n 句開始輪：接續的日子不會每天都從第一句講起
/** 走近時他會說的下一句。said：已經說過的；都說完就沒有了 */
const greetLine=(name,said)=>warLine1(name,said)||turnBy(GREETS[name]||[],DAY-4).find(t=>!said.includes(t) && !GREET_IF.some(([re,ok])=>re.test(t) && !ok()));
function zoneOfPat(p){ return p.tag===1?'tx1' : p.tag===2?'obs' : 'pub'; }

/** 口服藥拿走時說的話，照早上、中午前、下午、傍晚 */
const CARRY_SAY=[['我現在就拿過去。','剛好要過去，我順手帶。','他剛吃過早餐，我現在給他。'],
  ['我跟午餐一起送過去。','我先拿過去放他床邊的盒子，等一下看著他吃。','我現在就拿過去。'],
  ['我等一下巡房帶過去。','他在睡，醒了我就給。','我拿過去，順便再量一次血壓。','收到，我現在過去。'],
  ['我跟晚餐一起送過去。','我交班前送過去。','我現在拿過去，寫在交班本上。','他剛剛還在問，我這就拿給他。']];
function pickupLine(j,who){
  const d=j.drug, p=j.pat, z=zoneById[zoneOfPat(p)].name;
  const dose=j.dose;
  if (j.ctrl) return `${drugShort(d)}，${p.nm}。管制藥品我這邊簽了，麻煩你也簽一下——雙人核對。`;
  if (j.cold) return `這支要冷藏對吧？我用保冷袋裝，${z}那邊馬上打。`;
  switch (d.f){
    case '針劑': return `${drugShort(d)} ${dose}。我複誦一次：${p.nm}、${dose}。我拿去${z}。`;
    case '藥水': return !p.child ? `喝的這個給我，${p.nm} 的對吧？我照你寫的量給。` : `兒童藥水。量器有附嗎？${p.nm} ${p.wt} 公斤，我照你寫的量給。`;
    case '霧化': return `霧化的，我直接接上去。${p.nm}，${dose}。`;
    case '輸液': return `${drugShort(d)}，我先掛上，跑完再過來拿。`;
    case '外用': return `外用的，${p.nm} 那邊我來換藥。`;
    default:    return `${p.nm} 的 ${drugShort(d)}，${dose}。${keyedPick(CARRY_SAY[S.t<170?0:S.t<300?1:S.t<480?2:3],'carry'+j.n)}`;
  }
}
function startPickup(j){
  const who = /醫師$/.test(j.by) ? pick(NURSES) : j.by;
  const from = zc(zoneById[zoneOfPat(j.pat)]);
  S.pickups.push({who, job:j, kind:'take', phase:'walk',
    pos:[from[0],from[1]], home:[from[0],from[1]], t:0, said:false});
}
/** 退錯了一張沒問題的處方，醫師拿回來時說的話 */
const BACK_SAY=['這張沒有問題，@ 還在等。請儘速配發。','我又看了一次，劑量、天數、過敏都對。@ 的藥麻煩你了。','你是看到哪裡覺得不對？我這邊看是沒有問題。先給 @，等一下再跟我說。',
  '沒有錯。我寧可你多問一次，但是這張可以給 @。','@ 這張我照原本的開。你擔心的那一點，我剛剛問過他了。',
  '我去翻了 @ 的紀錄，沒有找到你說的那個問題。先照這張給。','@ 的這張沒有錯。你要是還不放心，配好我們再一起看一次。','我知道你是好意。但是 @ 這張沒有問題，已經等一陣子了。'];
function startReturnVisit(j){
  const from = zc(zoneById[/護理師$/.test(j.by)?'obs':'tx1']);
  const line = j.shortOK ? `我不知道架上已經不夠了。${j.pat.nm} 那邊我去說。`
    : j.flag && j.flag===j.reason
    ? `你講得對。${j.pat.nm} 那張我重開一張，改成你建議的。`
    : j.flag ? `我不同意這個理由。${j.pat.nm} 的處方我原樣送回，請照開立配發。`
             : pick2(BACK_SAY,j).replace('@',j.pat.nm);
  S.pickups.push({who:j.by, job:j, kind:'argue', phase:'walk', line,
    pos:[from[0],from[1]], home:[from[0],from[1]], t:0, said:false});
}
function tickPickups(dt){
  const W=[WINDOW[0]+0.55, WINDOW[1]];
  for (let i=S.pickups.length-1;i>=0;i--){
    const k=S.pickups[i];
    const tgt = k.phase==='leave' ? k.home : W;
    const dx=tgt[0]-k.pos[0], dz=tgt[1]-k.pos[1], d=Math.hypot(dx,dz);
    if (d>0.25){ const s=Math.min(d,5.5*dt); k.pos[0]+=dx/d*s; k.pos[1]+=dz/d*s; }
    else if (k.phase==='walk'){
      k.phase='wait'; k.t=0;
      if (!k.said){ k.said=true;
        if (k.kind==='take'){
          say(k.who, pickupLine(k.job,k.who));
          if (k.job.annotated) say('你',pick2(['我在單子上註記了疑慮，請一併看一下。','有一個地方我不放心，寫在單子背面了。','給之前先看一下我寫的那一行。'],k.job),3800);
          else if (k.job.flag) say(k.who,'……好，我拿走了。',2600);
        } else say(k.who, k.line, 6200);
      }
    } else if (k.phase==='wait'){
      k.t+=dt;
      if (k.t>3.5){ k.phase='leave';
        if (k.kind==='take' && k.job.ctrl) say(k.who,'簿冊我簽好了，放回你這邊。',3200);
      }
    } else if (k.phase==='leave' && d<=0.25){ S.pickups.splice(i,1); }
  }
  if (!speech.cur || performance.now()>speech.until) nextSpeech();      // 用實際時間，暫停時也會走完
}
/** 換下一句；沒有下一句就收起來 */
function nextSpeech(){
  if (speech.q.length){ speech.cur=speech.q.shift(); speech.until=performance.now()+speech.cur.ms*SPEECH_MS[SET.speech]; dirty.speech=true; }
  else if (speech.cur){ speech.cur=null; dirty.speech=true; }
}

/* 支援性作業：本來不是你的事，但你幫得上忙 */
