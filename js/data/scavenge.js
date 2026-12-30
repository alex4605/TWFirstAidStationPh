"use strict";
/* 還開著 STILL OPEN — 志工從外面搜刮回來的藥（成藥，也有從藥局搬回來的處方藥）

   巷口那間藥局的鐵門被震開了，便利商店沒人顧，鄰居的家也空了。
   志工冒險出去，抱回來一箱藥。裡面有能用的，也有不能用的；
   能用的裡面，有些可以直接併進本站的庫存，有些「看起來一樣」卻不能併。

   每一項，你要決定：
     in  ＝ 入庫：併入本站既有的品項（要數清楚有幾顆）
     sep ＝ 另外標示存放：可以用，但不能併入任何既有品項（含量不同、複方、本站沒有的品項）
     no  ＝ 不收：過期、受潮破損、看不出是什麼、開過的藥水
   數量的難處在包裝：有的 12 錠一排、有的 10 錠、有的 14 錠、有的 7 錠；
   有整盒的（一盒兩排）、有散排、有吃掉一半的排。

   商品一律用學名與一般描述，不用真實品牌。內容在 scenario 編排時以種子決定，同一個種子看到的箱子一樣。 */

/* 一排藥長什麼樣子：per 顆一排；left 只用在「吃過的那一排」，表示還剩幾顆 */
const strip = (per,left)=>({per, left:left==null?per:left});

/* 可以併入本站庫存的（in）。target：併入哪一項；make()：隨機出這一箱裡的包裝 */
const SCAV_IN = [
  {target:'acet', name:'Acetaminophen 500mg 錠', maker:'甲廠',
   per:[12,10], make:p=>({boxes:rint(1,3), perBox:2, loose:rint(0,2), part:chance(.7)?rint(2,p-2):0})},
  {target:'acet', name:'Acetaminophen 500mg 膜衣錠', maker:'乙廠',
   per:[10,20], make:p=>({boxes:rint(0,2), perBox:1, loose:rint(1,3), part:chance(.6)?rint(1,p-3):0})},
  {target:'ibu', name:'Ibuprofen 200mg 膜衣錠', maker:'丙廠',
   per:[12,10], make:p=>({boxes:rint(1,2), perBox:2, loose:rint(0,2), part:chance(.6)?rint(2,p-2):0})},
  {target:'asa', name:'Aspirin 100mg 錠（非腸溶）', maker:'丁廠',
   per:[10], make:p=>({boxes:rint(1,3), perBox:2, loose:rint(0,1), part:chance(.5)?rint(2,p-1):0})},
  {target:'glim', name:'Glimepiride 5mg 錠', maker:'己廠',
   per:[15], make:p=>({boxes:rint(0,1), perBox:2, loose:rint(1,3), part:chance(.6)?rint(2,p-2):0})},
  {target:'metf', name:'Metformin 500mg 膜衣錠', maker:'庚廠',
   per:[10,20], make:p=>({boxes:rint(0,2), perBox:2, loose:rint(1,2), part:chance(.6)?rint(2,p-2):0})},
  {target:'lanso', name:'Lansoprazole 30mg 腸溶膠囊', maker:'辛廠',
   per:[14,7], make:p=>({boxes:rint(0,1), perBox:2, loose:rint(1,2), part:chance(.5)?rint(2,p-1):0})},
  {target:'ors', name:'口服補液鹽 粉包', maker:'戊廠', unit:'包',
   per:[6,10], make:p=>({boxes:rint(1,3), perBox:1, loose:0, part:0, sachet:true})},
];
/* 可以用，但不能併入任何既有品項（sep）。像的那一項寫在 like：選「併入」就是併錯 */
const SCAV_SEP = [
  {like:'ibu', name:'Ibuprofen 400mg 膜衣錠', per:[10,12],
   why:'含量是本站 Ibuprofen 200mg 的兩倍。併進去之後，任何照「顆數」開的處方都會給到兩倍劑量。'},
  {like:'acet', name:'綜合感冒膠囊（每顆含 Acetaminophen 300mg＋Chlorpheniramine＋Phenylephrine）', per:[10,12],
   why:'複方，裡面就有 Acetaminophen。併入 Acetaminophen 500mg 會讓含量錯；病人若同時吃普通止痛藥，就是重複成分、過量的風險。'},
  {like:'asa', name:'Aspirin 100mg 腸溶膠囊', per:[28],
   why:'含量一樣，但劑型不同：腸溶的膠囊不能咬碎，本站的是非腸溶的錠劑，要分開標示。一排是 28 顆。'},
  {like:'asa', name:'Aspirin 500mg 止痛錠（非腸溶）', per:[10,20],
   why:'這是止痛劑量的 Aspirin，不是本站給心血管用的 100mg，含量差五倍。'},
  {like:'acet', name:'Acetaminophen 80mg 兒童咀嚼錠', per:[10,12],
   why:'兒童用的低含量。併入成人 500mg 會讓之後拿的人以為一顆是 500mg。'},
  {like:null, name:'Cetirizine 10mg 抗組織胺錠', per:[10], pill:['caplet','#f7f5ee'],
   why:'本站藥品清單沒有這一項。可以用（蕁麻疹、過敏性鼻炎），但要另外標示、登記、存放。'},
  {like:null, name:'制酸劑咀嚼錠（氫氧化鋁／氫氧化鎂）', per:[12,10],
   why:'本站清單沒有。可以另外標示存放，給胃不舒服的人用；但它會影響其他口服藥吸收，要寫在標示上。'},
  {like:'glim', name:'Glimepiride 2mg 錠', per:[15],
   why:'含量跟本站的 5mg 不一樣。併進去之後，拿到 2mg 的人血糖降不下來，以為自己吃 2mg 的人拿到 5mg 會低血糖。'},
  {like:'lanso', name:'Famotidine 20mg 膜衣錠', per:[10], jar:100, pill:['round','#f7f5ee'],
   why:'也是抑制胃酸的藥，但不是 Lansoprazole，用法與劑量都不同。本站清單沒有這一項，另外標示存放。'},
  {like:null, name:'Bisacodyl 5mg 腸溶錠', per:[10],
   why:'本站清單沒有這一項。便祕可以用，但有些肚子痛不能吃瀉藥，要另外標示存放，給之前先問。'},
];
/* 不能收的（no）。kind 決定畫面上的描述 */
const SCAV_NO = [
  {target:'acet', n:24, name:'Acetaminophen 500mg 錠', per:12, tell:'盒裝 1 盒（每盒 2 排 × 12 錠）。外盒效期：<b>已過期 8 個月</b>。', why:'過期藥不入庫。戰時缺藥也一樣——你沒有辦法知道它還剩多少效力，也沒有辦法對病人負責。'},
  {target:'ibu', n:30, name:'Ibuprofen 200mg 膜衣錠', per:10, tell:'散排 3 排（10 錠／排）。整盒泡過水，紙盒軟爛，<b>鋁箔起皺、幾顆錠劑變色</b>。', why:'受潮與破損的藥品質已經不能保證，不收。'},
  {name:'夾鏈袋裝白色圓形錠，約 40 顆', per:0, tell:'<b>沒有任何標示</b>。志工說：「店裡櫃台抽屜拿的，應該是止痛藥吧。」', why:'看不出成分與含量的藥，不能給任何人。「應該是」不是辨識。'},
  {name:'剪成小片的鋁箔 4 片（3、2、4、1 錠）', per:0, tell:'是從整排剪下來的，<b>每一片上都看不到品名、含量與效期</b>。', why:'鋁箔片上沒有品名與效期，就跟散裝錠一樣無法確認，不收。'},
  {target:'acetp', n:1, unit:'瓶', name:'兒童退燒糖漿 Acetaminophen 120mg/5mL 60mL', per:0, tell:'<b>已開封</b>，剩約一半，瓶口黏黏的，不知道開了多久。', why:'開封過、保存條件不明的藥水，不收。'},
  {name:'Acetaminophen 125mg 肛門塞劑', per:0, tell:'放在車上曬了一整天，<b>軟化變形、黏在包裝上</b>。', why:'塞劑對溫度很敏感，變形就不能用。'},
  {name:'一週藥盒，七格都裝著藥', per:0, tell:'每一格混著 3～5 顆，<b>沒有藥名，也不知道是誰的</b>。', why:'離開原包裝、混在一起的藥，無法確認每一顆是什麼。認得出外形也不算確認。'},
  {target:'ins', n:1, unit:'瓶', name:'胰島素 10mL 小瓶', per:0, tell:'在人家冰箱的<b>冷凍庫</b>找到的，拿出來時<b>瓶子裡結了冰</b>，現在已經退冰，看起來正常。', why:'胰島素結過冰就不能用，退冰之後看起來正常也一樣。缺胰島素的時候最容易捨不得丟。'},
  {name:'眼藥水 5mL', n:1, unit:'瓶', per:0, tell:'<b>瓶蓋已經開過</b>，瓶身寫著別人的名字。', why:'眼藥水開封後容易被污染，也不能兩個人共用。'},
  /* 只在特定地方出現的 */
  {only:'vet', name:'Carprofen 75mg 咀嚼錠', per:0, tell:'盒子上印著<b>動物用藥</b>，旁邊有一隻狗。', why:'動物用藥的劑量和核准都不是給人的。看起來像止痛藥，也不能收進來給人吃。'},
  {only:'dent', name:'牙科麻醉劑卡匣，散裝 6 支', per:0, tell:'每一支裡面都有<b>大氣泡，橡皮塞往外凸</b>。', why:'大氣泡加上橡皮塞凸出來，表示結過冰，不能再打。'},
  {only:'eye', name:'散瞳劑 10mL，診間共用的那一瓶', per:0, tell:'瓶身寫著開封日期，<b>四個月前</b>。', why:'多次使用的眼藥水，開封久了會長細菌。四個月太久，不能再點到別人眼睛裡。'},
  {only:'hd', name:'血液透析濃縮液 A 液 5L', per:0, tell:'一大桶，標籤寫著<b>血液透析用</b>。', why:'要用機器照比例稀釋才能用。濃度很高，不能喝，更不能拿來打點滴。'},
  {only:'cold', name:'流感疫苗，一盒', per:0, tell:'盒子裡的<b>凍結指示片已經變成打叉</b>，疫苗現在是液體，看起來正常。', why:'這一類疫苗結過冰就沒有效。退冰之後看起來正常，也不能打。'},
  {only:'fire', name:'吸入劑罐，一袋 5 支', per:0, tell:'從燒過的車裡拿出來的，<b>罐身鼓起、塑膠殼熔掉</b>。', why:'加壓的罐子受過高熱，可能破裂，裡面的藥也不能保證。'},
  {only:'temple', name:'黑色小藥丸一罐', per:0, tell:'罐子上手寫<b>「祖傳，治百病」</b>，沒有成分。', why:'不知道裡面是什麼，也不知道有沒有摻西藥。大家說有效，不算標示。'},
  {only:'shop', name:'減肥膠囊一盒，上面都是外國字', per:0, tell:'網路上買的，<b>成分那一格貼著膠帶蓋住</b>，沒有核准字號。', why:'這種減肥膠囊曾經被驗出摻了西藥。成分看不到，就不能給任何人。'},
  {only:'kid', name:'泡好的抗生素糖漿 60mL', per:0, tell:'瓶身寫著泡好的日期，<b>三個禮拜前</b>，放在室溫。', why:'加過水的抗生素糖漿只能放一、兩個禮拜。過了就沒有保證，不收。'},
];
/* 誰帶回來、從哪裡、那裡通常有什麼。has：社區常見藥品的代號（同一種先從這裡挑）；gets：可以入庫的品項；odd：那裡才會出現的、不能收的東西（SCAV_NO 的 only） */
const SCAV_FROM = [
  {who:'吳志工', where:'巷口那間藥局', say:'藥局鐵門被震開了，裡面沒人。我把架上看得到的都掃回來了，你看看哪些能用。'},
  {who:'吳志工', where:'對面的便利商店', say:'便利商店沒人顧，櫃台後面那一櫃藥我整個搬回來。什麼都有，你分一下。', has:'cell hotp naoc alco deet camp hcol lyso petr gluj', gets:'acet ors'},
  {who:'避難民眾（自稱以前做物流）', where:'附近幾戶空掉的住家', say:'我們幾個去附近的空屋找了一下，家家都有一點藥。全部倒在這一箱裡。', has:'cacb redr lico ther dent lsal sjwt lata timo glic amio tica rivx febu fina bhis dapa done rosu alen tams warf bufo duta doxz bzbr soli folc cilo'},
  {who:'吳志工', where:'里長辦公室的備品櫃', say:'里長辦公室有一櫃防災備品，鑰匙在里長那裡，他叫我們拿過來給你。', has:'hotp naoc frml ther clor alco hper povs deet petr gluj hcol mgo', gets:'ors acet'},
  {who:'獸醫助理', where:'路口的動物醫院', say:'我們院長先走了，叫我把用得到的拿過來。有的人也能用，有的只能給動物，你分得出來吧？', has:'gent metoi onda lidv erye mann cagl enox albu melv', odd:'vet'},
  {who:'吳志工', where:'二樓的牙醫診所', say:'診所沒人，抽屜裡都是麻醉藥和漱口水。牙科的東西我看不懂，你看一下。', has:'chx bnzo lidv metr amox povg keto epia artc', gets:'ibu acet', odd:'dent'},
  {who:'診所助理', where:'被震壞的眼科診所', say:'玻璃都碎了，冰箱還是冰的。眼藥水長得都一樣，我照原來的格子裝回來。', has:'trop fstr ppc atre levx fluo cmc brim doti todx lata', odd:'eye'},
  {who:'照服員', where:'撤空的長照機構', say:'住民都轉走了，藥車還在。每個人的藥都有名字，沒拆的我才拿。', has:'thic entl dent gstr lanc done rivp quet biss mgo lact glye ldop bacl gaba urea zino smec domp', gets:'lanso asa'},
  {who:'校護', where:'國小的保健室', say:'學校改收容所，保健室的東西我都帶來了，大部分是擦的。', has:'ther cell hotp hydc cala alco hcol salb epia flub hper cets', gets:'acet ors'},
  {who:'洗腎室護理師', where:'停擺的洗腎中心', say:'水壓不夠，機器都停了。這些放著也是放著，冷藏的我一路抱著冰寶。', has:'gstr lanc cacb epoe hepa prot gaba calt kcls phos alco iron kali sevl', odd:'hd'},
  {who:'助產師', where:'街尾的婦產科診所', say:'診所的產檯還在用，藥櫃我分一半給你們。有孕婦來，你們也用得到。', has:'hcgt mvir frml lng rhig prog mpa clov estg iron ecp onda drsp lbta merg'},
  {who:'一位媽媽', where:'小兒科診所', say:'醫師說這些糖漿放著會過期，叫我們帶來給有小孩的站。', has:'frml ther cets azis ibus zinc vita acsu vitd salb5n budn mont dexm', gets:'ors acet', odd:'kid'},
  {who:'消防隊員', where:'燒掉一半的消防分隊', say:'救護車的藥箱搶出來了。有的烤過，罐子有點鼓，你看能不能用。', has:'cyan hemo pral epia nalx gluc ntgs char salb5n aden gluj bica', gets:'asa', odd:'fire'},
  {who:'衛生室護理師', where:'山上的衛生室', say:'路快斷了，我把冷藏的先背下來。蛇、狗、傷口，山上最常用的就這些。', has:'gstr lanc ther antv tigg rabi bpen clor zinc hyos keto salb5n vitk diar hbig iver mebe', odd:'cold'},
  {who:'倉管員', where:'藥品物流倉', say:'倉庫停電第二天。冷藏庫我用發電機撐著，今天沒油了，先拿最貴的出來。', has:'mero tpa lipd succ adal evol taco azat rifi dabi dula lis enox deno teri filg omal fluv gefi clzp ralo', gets:'metf', odd:'cold'},
  {who:'站務員', where:'車站的失物招領', say:'旅客掉的包包，三天沒人領。站長說裡面的藥先拿來救急。', has:'suma sild nirm hcq nicp scop zolp lens nasl ring tirz', gets:'ibu'},
  {who:'工頭', where:'工地的急救箱', say:'工地停工，三個急救箱都在這裡。痠痛的最多。', has:'cagg glue dicg cele camp sali kgel caps msal povs petr thrm', gets:'acet asa'},
  {who:'廟公', where:'廟裡的香客服務台', say:'平常給香客用的，腸胃藥、萬金油都有。有一罐是信眾捐的，大家說很有效。', has:'lico lsal camp simt smec algi mgo gluj deet', gets:'ors', odd:'temple'},
  {who:'醫務兵', where:'移防的部隊醫務所', say:'部隊移走了，醫務所留了一櫃。擦腳的特別多，你懂的。', has:'hemo keta nore clin doxy pyri smz tdf ki perm terb deet keto metr sali nalo ktcz neos bica tiza', gets:'ibu'},
  {who:'診所護理師', where:'身心科診所', say:'醫師交代，這些藥不能突然斷。有幾種要上鎖，我一路抱著沒離手。', has:'sert mirt quet lith valp dulo lamo clnz trih alpra risl pali halo prop clzp venl traz bupn topi prpx'},
  {who:'一位先生', where:'過世病人的家裡', say:'我太太上個月走的，安寧的藥還剩這麼多。你們用得到，就拿去。', has:'fenp morl onda lact tmxf mtxp leup nyst bupr gefi mmfe', gets:'lanso'},
  {who:'一位店員', where:'量販店的保健食品區', say:'架子倒了一排。保健食品、奶粉、電池，民眾最常來問的都在這箱。你看哪些真的能發。', has:'redr sjwt cacb mvir frml cell hotp lsal dent naoc entl gstr iron', gets:'ors', odd:'shop'},
  {who:'里民', where:'中藥行', say:'老闆交代我帶過來，一罐一罐都有寫名字。他說有的人吃西藥，要你先看過。', has:'lico camp cacb redr msal hotp', gets:'ors', odd:'temple'},
  {who:'櫃台人員', where:'飯店的服務中心', say:'給外國客人備的，暈車的、時差的、拉肚子的。上面的字有的我看不懂。', has:'hcgt cell scop simt lora zolp fexo oxym smec azel', gets:'acet ors'},
  {who:'救生員', where:'游泳池的救護站', say:'池水抽去洗廁所了，救護箱還是滿的。耳朵的、眼睛的最多。', has:'hper povs hcol salb petr cala alco', gets:'acet'},
  {who:'月嫂', where:'月子中心', say:'媽媽們都回家了。奶粉、退燒的、擦屁股的，都在這一箱。', has:'frml zino ther mvir iron lact clov petr', gets:'acet ors'},
  {who:'國術館師傅', where:'國術館', say:'貼的、擦的都是我自己在用的。吃的那一罐沒有標籤，你不要就丟掉。', has:'msal camp kgel caps dicg hotp thrm', gets:'ibu', odd:'temple'},
  {who:'學校護理師', where:'大學的健康中心', say:'學生走得很急。避孕的、過敏的、抹痘痘的都有，還有一整盒驗孕的。', has:'lng ecp hcgt fexo levc acyo mont sert', gets:'acet ibu'},
  {who:'教練', where:'健身房', say:'櫃台後面那一排瓶瓶罐罐，我分不出哪些是藥。痠痛的我認得。', has:'kgel msal cacb iron vitd mgo redr', gets:'ibu acet'},
  {who:'診所助理', where:'皮膚科診所', say:'雷射的機器搬不動，藥膏我整櫃搬。有幾種醫師說女生不能隨便碰。', has:'isot tret clob mupi ktcz imiq tacr urea doxy', gets:'acet'},
  {who:'復健師', where:'復健科診所', say:'電療的機器沒有電，藥還在。骨頭的、肌肉的、神經痛的，都在這裡。', has:'bacl tiza cele gaba dicg alen calt lidp', gets:'ibu acet'},
  {who:'廠護', where:'工廠的醫務室', say:'我們有兩百個員工，慢性病藥都幫他們放一份。人走了，藥還在。', has:'losa ator amva empa allo metr cagg glue', gets:'acet asa lanso'},
  {who:'站務員', where:'長途客運的轉運站', say:'行李艙清出來的。有幾袋是整個月的藥，名字我都貼在上面。', has:'warf digo levo biso apix scop simt', gets:'asa acet'},
  {who:'登山社的學生', where:'登山用品店', say:'急救包、淨水的、高山症的都拿了。老闆說等打完再跟他結帳。', has:'clor hotp deet hemo hcol gluj cagg', gets:'ibu ors'},
  {who:'船長', where:'漁港的船艙', say:'出海一次兩個月，船上什麼都要有一點。有的泡過海水，你看著辦。', has:'scop doxy cipo tria smec ctc povs', gets:'ibu ors'},
  {who:'社工', where:'社區關懷據點', say:'獨居老人的藥盒，一格一格都分好了。人都接走了，盒子留在桌上。', has:'done mgo glye losa tams alen', gets:'asa lanso'},
];

/** 數一排排、一盒盒的包裝，回傳文字描述與正確總數 */
function scavPackText(p, capsule){
  const parts=[], U=capsule?'顆':'錠'; let total=0;
  if (p.pens) return {txt:`${p.pens} 支，沒有開過，放在保冷袋裡帶回來`, total:p.pens};
  if (p.units) return {txt:`${p.units} ${p.u}，封口完整`, total:p.units};
  if (p.bottles) return {txt:`${p.bottles} 罐（每罐 ${p.per} ${U}），封口完整`, total:p.bottles*p.per};
  if (p.needles) return {txt:`${p.boxes} 盒（每盒 ${p.needles} 支），外盒完整`, total:p.boxes*p.needles};
  if (p.sachet){
    parts.push(`${p.boxes} 盒（每盒 ${p.per} 包）`); total=p.boxes*p.per;
    return {txt:parts.join('、'), total};
  }
  if (p.boxes){ parts.push(`盒裝 ${p.boxes} 盒（每盒 ${p.perBox} 排 × ${p.per} ${U}）`); total+=p.boxes*p.perBox*p.per; }
  if (p.loose){ parts.push(`散排 ${p.loose} 排（${p.per} ${U}／排）`); total+=p.loose*p.per; }
  if (p.part){ parts.push(`另有 1 排已經用過，剩 ${p.part} ${U}（同一排，印字還在）`); total+=p.part; }
  return {txt:parts.join('、'), total};
}

/** 抽 n 個：符合的先抽，不夠再從其他的補 */
const nearFirst=(L,ok,n)=>[...sample(L.filter(ok),n), ...shuffle(L.filter(x=>!ok(x)))].slice(0,n);
/** 編排一箱：2–3 項可入庫（至少兩種不同的每排錠數）、1–2 項另外存放、1–2 項不收 */
function makeScav(from=pick(SCAV_FROM)){
  const has=(from.has||'').split(' '), gets=(from.gets||'').split(' ');
  const rows=[];
  // 可入庫：盡量讓同一箱裡出現不同的每排錠數，這是這個事件要練的
  // 至少兩項是一排一排的錠劑（粉包是一包一包，不算），才比得出「每排錠數不一樣」
  const ins=nearFirst(SCAV_IN.filter(t=>!t.unit), t=>gets.includes(t.target), rint(2,3)), used=new Set();
  if (ins.length<3 && chance(gets.includes('ors')?.8:.3)) ins.push(SCAV_IN.find(t=>t.unit));
  ins.forEach((t,k)=>{
    // 這個事件要練的就是「每排錠數不一樣」：最後一項若會讓整箱只剩一種錠數，就換成另一種
    let per=pick(t.per);
    if (k===ins.length-1 && used.size===1 && used.has(per)) per=t.per.find(x=>x!==per)||per;
    if (!t.unit) used.add(per);
    const p={per, ...t.make(per)};
    if (!p.sachet && !p.boxes && !p.loose) p.loose=1;
    const pk=scavPackText(p, /膠囊/.test(t.name));
    rows.push({ok:'in', target:t.target, name:t.name, maker:t.maker, unit:t.unit||'顆', per, pack:p,
      packTxt:pk.txt, total:pk.total});
  });
  sample(SCAV_SEP, 1).forEach(t=>{
    const jar=t.jar&&chance(.5), per=jar?t.jar:pick(t.per), look=t.pill?{pill:t.pill}:{}, p=jar?{per, bottles:1, ...look}:{per, boxes:rint(0,1), perBox:per>20?1:2, loose:rint(1,3), part:0, ...look};
    const pk=scavPackText(p, /膠囊/.test(t.name));
    rows.push({ok:'sep', target:t.like, name:t.name, unit:'顆', per, pack:p, packTxt:pk.txt, total:pk.total, why:t.why});
  });
  // 社區最常見的處方藥：每一箱兩種，含量隨機（資料在 chronic.js）
  // 家裡、藥局這些地方，一半的箱子裡有一種筆針或針頭，那時候處方藥就只放一種，箱子才不會太長
  const pen=chance(!from.has||/住家|物流倉|車站|長照|衛生室/.test(from.where)?.5:.1)?pick(SCAV_PENS):null;
  if (pen){ const p=pen.box?{needles:pen.box, boxes:1, cap:pen.cap}:{pens:rint(1,3)}, pk=scavPackText(p);
    rows.push({ok:'sep', target:pen.like||null, name:pen.n, unit:'支', per:0, pack:p, packTxt:pk.txt, total:pk.total, why:pen.why}); }
  // 先從那個地方會有的挑；不挑地方的（藥局、空屋），一種錠劑、其他是別的劑型
  const here=t=>has.includes(t.k), tab=SCAV_CHRONIC.filter(t=>!t.each), other=SCAV_CHRONIC.filter(t=>t.each);
  (from.has ? nearFirst(SCAV_CHRONIC, here, pen?2:3) : [...sample(tab,1), ...sample(other, pen?1:2)]).forEach(t=>{
    const jar=t.jar&&chance(.35), per=jar?t.jar:pick(t.per), mg=pick(t.mg), p=t.each&&t.box?{per:t.box, boxes:rint(1,2), sachet:true}:t.each?{units:rint(1,3), u:t.each, ...chronicLook(t,mg)}:t.bottle||jar?{per, bottles:rint(1,2), ...chronicLook(t,mg)}:{per, boxes:rint(0,1), perBox:t.box||(per>20?1:2), loose:rint(1,2), part:0, ...chronicLook(t,mg,per)}, pk=scavPackText(p, /膠囊/.test(t.f));
    rows.push({ok:'sep', target:t.like||null, name:chronicName(t,mg), unit:t.each||'顆', per, pack:p, packTxt:pk.txt, total:pk.total, why:t.why});
  });
  const no=SCAV_NO.filter(t=>t.only&&t.only===from.odd);
  [...no, ...sample(SCAV_NO.filter(t=>!t.only), no.length?rint(0,1):rint(1,2))].forEach(t=>{
    rows.push({ok:'no', target:t.target||null, name:t.name, unit:t.unit||'顆', per:t.per, tell:t.tell, why:t.why,
      packTxt:'', total:t.n||0});
  });
  return {from, rows:shuffle(rows)};
}
