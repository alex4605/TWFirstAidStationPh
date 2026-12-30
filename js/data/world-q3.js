"use strict";
/* 還開著 STILL OPEN — 跟外面的世界有關的題目與突發事件，第三批（寫法見 world-q2.js）：同一個人，一張對、一張有問題
   ※ 這一份還沒有藥師審過。 */
WORLD_Q.push(
 {id:'w-r40', fac:'nurs school', kind:'rx', pid:67, d:'acetp', dose:'120mg/5mL　10 mL PO q6h prn', preferBy:'何醫師', why:'16 公斤，一次 240 mg，每公斤 15 mg，在 10–15 mg/kg 的範圍裡。'},
 {id:'w-r41', fac:'nurs school', kind:'rx', pid:67, d:'acetp', dose:'120mg/5mL　20 mL PO q6h prn', flag:'dose', preferBy:'陳醫師', fx:'第二天一直吐，臉色很差', why:'一次 480 mg，每公斤 30 mg，是建議劑量的兩倍。一天四次就是 120 mg/kg，會傷肝。', alt:'一次改成 10 mL（240 mg），間隔不變；或先用 Ibuprofen 藥水，一次 8 mL（160 mg）。', altD:'ibup'},
 {id:'w-r42', fac:'fire gas lpg', kind:'rx', pid:68, d:'terb', dose:'5 mg 霧化 ×1', preferBy:'張醫師', why:'有氣喘，吸到煙以後喘起來、聽得到喘鳴聲。先給吸入的支氣管擴張劑，做完再評估一次。'},
 {id:'w-r43', fac:'fire gas lpg', kind:'rx', pid:68, d:'lora', dose:'0.5 mg PO ×1', flag:'inter', preferBy:'陳醫師', fx:'不吵了，血氧也掉到 84', why:'他坐不住是因為吸不到氣，不是焦慮。急性氣喘用鎮靜劑會抑制呼吸，看起來安靜，其實更危險。', alt:'不給鎮靜劑。先給霧化的支氣管擴張劑和氧氣。', altD:'terb'},
 {id:'w-r44', fac:'spring dorm hall', kind:'rx', pid:69, d:'azi', dose:'500 mg PO qd ×3 天份', preferBy:'何醫師', why:'對青黴素嚴重過敏，Azithromycin 是不同類的藥。'},
 {id:'w-r45', fac:'spring dorm hall', kind:'rx', pid:69, d:'augm', dose:'1 顆 PO q8h ×5 天份', flag:'inter', preferBy:'陳醫師', fx:'十分鐘後嘴唇腫起來，說喉嚨很緊', why:'他打青黴素休克過。這一種含有 Amoxicillin，就是青黴素類。', alt:'換成不是青黴素的抗生素，請醫師決定。', altD:'azi'},
 {id:'w-r46', fac:'bike school park', kind:'rx', pid:70, d:'ibup', dose:'100mg/5mL　15 mL PO q8h prn', preferBy:'張醫師', why:'36 公斤，一次 300 mg，每公斤大約 8 mg，在 5–10 mg/kg 的範圍裡。跟東西一起吃。'},
 {id:'w-r47', fac:'bike school park', kind:'rx', pid:70, d:'tram', dose:'50 mg PO q8h ×2 天份', flag:'ped', preferBy:'陳醫師', fx:'睡得很沉，呼吸一分鐘十次', why:'他十一歲。Tramadol 在十二歲以下是禁忌，有的孩子代謝得特別快，吃一次就可能呼吸變慢。', alt:'改用 Ibuprofen 藥水，照體重算。手腕固定好，痛就會少一半。', altD:'ibup'},
 {id:'w-r48', fac:'home hall temple', kind:'rx', pid:71, d:'ors', dose:'1 包溶於 250 mL，少量多次', preferBy:'何醫師', why:'吐了一天，先把水補回來。一次一兩口，吐了就等十分鐘再喝。'},
 {id:'w-r49', fac:'home hall temple', kind:'rx', pid:71, d:'meto', dose:'3.84 mg PO tid ×2 天份', flag:'inter', preferBy:'陳醫師', fx:'第二天站不起來，手抖得拿不住杯子', why:'他有巴金森氏症。Metoclopramide 會擋住多巴胺，跟他平常吃的藥剛好相反，動作會變得更慢、更僵。', alt:'不給這一種。先少量多次補水，平常的巴金森藥不要停，請醫師看為什麼吐。', altD:'ors'}
);
WORLD_EVT.push(
 {id:'x-net', fac:'golf court school', title:'偽裝網蓋住了排氣口', from:'吳志工', body:'<p>早上大家都說頭痛、想吐，睡一覺也沒有好。你走到車道口，發現昨晚新蓋的網子，剛好垂在發電機的排氣口前面。</p>', opts:[
  {t:'可能是沒睡好，發一輪止痛藥，下午再看看',v:'bad',k:'P9',m:'多人同時頭痛，沒有想到一氧化碳',fb:'中午，有人在躺椅上叫不醒。大家才把門全部打開。'},
  {t:'先把人帶到外面，關掉發電機，移開網子再通風',v:'good',min:6,k:'P9',m:'想到一氧化碳，先離開現場、關掉來源、通風',fb:'十分鐘以後，頭痛的人一個一個說好多了。最不舒服的那一位先給氧氣，請醫師看。'},
  {t:'把網子移開就好，發電機不能停',v:'mid',fb:'排氣散出去了，但是裡面的人又多待了半個小時。一氧化碳聞不到，不能等它自己散。'}]},
 {id:'x-sheet', fac:'wash hotel', title:'乾淨的床單裡，有一支針頭', from:'洗衣店的老闆', body:'<p>「折床單的時候掉出來的。我沒有碰，用碗蓋著。是你們的吧？」他看起來有一點怕。</p>', opts:[
  {t:'請他把蓋子套回去，包起來帶回來',v:'bad',k:'P9',m:'要求徒手回套用過的針頭',fb:'他套的時候刺到了手指。後來抽了血，也登記了追蹤的日期。'},
  {t:'謝謝他，請他先丟掉',v:'mid',fb:'他丟在店門口的垃圾桶。明天來收垃圾的人不會知道。'},
  {t:'帶收集桶過去夾起來，問有沒有人被刺到',v:'good',min:7,k:'P9',m:'用工具夾起針頭放進收集桶，並確認有沒有人被刺傷',fb:'沒有人受傷。你回來以後，在換床單的地方多放了一個收集桶。'}]},
 {id:'x-two', fac:'bike cab', title:'兩包藥送反了', from:'送藥的國中生', body:'<p>他騎得很喘。「三樓的跟五樓的，我好像給反了。五樓那個阿嬤說，她等一下就要吃。」</p>', opts:[
  {t:'馬上打電話請兩家都先不要吃，再去換回來',v:'good',min:6,k:'P5',m:'送錯藥，先通知停用再換回，並確認有沒有吃下去',fb:'五樓的阿嬤手上已經拿著杯子。她說，還好電話有響。'},
  {t:'叫他趕快騎回去換，不要讓人家等',v:'mid',fb:'他騎了七分鐘。阿嬤把藥放在桌上，剛好去上廁所。運氣很好。'},
  {t:'顏色差不多的話，明天再換',v:'bad',k:'P5',m:'知道送錯藥卻沒有立刻處理',fb:'五樓的阿嬤吃了三樓的降血壓藥。傍晚，她坐在浴室的地上站不起來。'}]}
);
