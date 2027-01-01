"use strict";
/* 還開著 STILL OPEN — 到這個站之前的故事
   把開局選的身分、背景、第幾天、哪一站，接成一段話。每個選項一句，句子之間怎麼接寫在 storyOf。
   只是文字；會改變什麼，寫在各個選項的效果裡。 */

/** 為什麼來這一站 */
const WHY = {
  sent:  {n:'上面分派過來的', d:'一張公文，一個地址，叫你今天報到。', t:{}, x:{}},
  ruin:  {n:'原本上班的地方沒了', d:'你從裡面搶了一箱藥出來，一路抱到這裡。', t:{}, x:{}, brings:3, tired:6},
  brought:{n:'送人來，就留下來了', d:'你只是陪一個受傷的人過來。看到藥局沒有人，就沒有走。', t:{crowd:-1,logi:1}, x:{}},
  chose: {n:'自己要來的', d:'沒有人叫你來。你看到還有一盞燈亮著。', t:{reqList:1}, x:{}, stamina:.93},
  stuck: {n:'路斷了，回不去', d:'本來只是路過。橋斷了，你在這裡幫忙整理了一整晚。', t:{count:-4,recount:-2}, x:{}, tired:8},
};
/** 心裡掛著的事 */
const MIND = {
  now:    {n:'先把今天做完', d:'其他的事，晚上再想。', t:{}, x:{}},
  missed: {n:'一張沒有攔下來的處方', d:'後來沒有出事，但你一直記得。現在每一張你都會多看一眼。', t:{ask:-1}, x:{five:1.15}},
  patient:{n:'一位沒有等到藥的病人', d:'那天就差半小時。你不想再讓人空手走。', t:{partial:-1}, x:{}, rest:-5},
  promise:{n:'答應過會回去', d:'你跟一個人說過，等這裡有人接手，就回去。', t:{}, x:{}, stamina:.95, rest:-5},
  proof:  {n:'有人說你撐不住', d:'你沒有回嘴。你只是把識別證別好。', t:{}, x:{}, stamina:.92, tired:5},
};
const STORY = {
  years:{y0:'你拿到執照還不到三年', y1:'你做藥師有好些年了', y2:'你當藥師超過十五年了'},
  // [平常在做什麼, 那個地方怎麼稱呼]
  from:{owner:['開著一間自己負責的社區藥局，鐵門每天是你拉上去的','你的藥局'], second:['在社區藥局站櫃檯，附近的人叫得出你的姓','那間藥局'], clinic:['在診所調劑，流感季一個早上可以配兩百張','那間診所'],
    tutor:['在社區藥局帶實習生，口袋裡永遠有一支改報告的紅筆','那間藥局'], mentor:['在醫院帶實習生，每年夏天都要記住一批新的名字','那家醫院'],
    ward:['在醫院的住院藥局，一車一車地把藥推上病房','那家醫院'], opd:['在醫院的門診藥局，看著號碼一直跳','那家醫院'], review:['在醫院審處方、接諮詢電話，一天要打斷醫師好幾次','那家醫院'],
    er:['在急診藥局，習慣聽著儀器的聲音抽藥','那家醫院'], tcm:['在醫院的中藥藥局，身上總有一點當歸的味道','那家醫院'], chemo:['在化療藥局，每天隔著玻璃和兩層手套工作','那家醫院'], clin:['跟著醫師查房，口袋裡永遠有一本小冊子','那家醫院'],
    plant:['在藥廠監製，每一批藥放行都要你簽名','那間藥廠'], qa:['在藥廠做品保，抽屜裡全是偏差報告','那間藥廠'], gdp:['替藥商管倉庫，冷藏車幾點到你比誰都清楚','公司的倉庫'],
    ra:['在藥商跑查驗登記，一份仿單可以改十幾次','那間公司'], pv:['在藥商讀不良反應通報，一天幾十件','那間公司'], msl:['替藥商跑醫藥學術，行李箱裡永遠有幾篇文獻','那間公司'], rep:['替藥商跑業務，後車廂永遠有樣品和型錄','公司的倉庫'], none:['一直沒有站過調劑檯，做的是別的工作','你住的地方'],
    shop:['在社區藥局上班，附近的人叫得出你的姓','那間藥局'], hosp:['在醫院藥局上班','那家醫院']},
  duty:{fire:'服役那年你在消防隊，跟著出過勤。', social:'服役那年你在照顧機構，學會怎麼幫人翻身。', police:'服役那年你在派出所，站過很多路口。', lead:'服役那年你是替代役幹部，點名簿都是你在寫。', army:'你當過兵，背著裝備走過很長的路。', sup:'你是補充兵，訓練沒幾天就結束了。', exempt:'你免役，體檢那天就知道了。', f:'兵單從來沒有寄給你，召集令也沒有。你是自己走進來的。', res:'你服過替代役。'},
  why:{sent:p=>`通知來的時候，你剛離開${p}。上面只給你一個地址。`, ruin:p=>`${p}沒有了。你在灰裡翻出一箱還能用的藥，抱著它走。`, brought:p=>`離開${p}的路上，你扶著一個流血的陌生人走了兩公里。把人送到這裡，你看見藥局裡沒有人。`,
    chose:p=>`${p}待不下去了，你可以往南走。你聽說這一站還亮著，就往反方向來。`, stuck:p=>`你離開${p}，本來只是要經過這裡。橋在你後面斷了。`},
  place:{rural:'車子只能開到山腳下，最後一段路你用走的。', town:'鎮上只剩這裡還有燈。', city:'城裡的高樓暗了一半，地下室的入口排著人。', front:'越往前走，砲聲跟腳步聲越分不開。'},
  since:{d2:'那是第二天早上，紙箱才拆到一半。', d4:'你到的時候是第四天，架子已經空了一半。', d7:'你到的時候是第七天。原本說好的七天份，照理今天該用完了。', d12:'你到的時候是第十二天。架上的東西，一大半不在清單上。'},
  bag:{lamp:'你帶了一盞頭燈。', book:'背包裡是那本翻到脫頁的手冊。', ice:'你手上提著平常裝便當的保冷袋。', snack:'口袋裡有咖啡和半包餅乾。'},
  family:{here:'家人就在樓下的避難區，睡前看得到他們的燈。', far:'家人在外縣市，報過平安。', lost:'家人還沒有聯絡上，手機你每隔一陣子就拿出來看。'},
  sleep:{ok:'這幾天你輪流睡過幾個小時。', bad:'你上一次躺平是前天。'},
  site:{first:'這裡你是第一次來，連廁所在哪裡都要問。', old:'設站的時候你來搬過架子，走廊哪裡會撞到頭你都知道。'},
  body:{chronic:'你自己也有藥要按時吃。', preg:'你沒有跟太多人說，你懷孕了。'},
  mind:{missed:'有一張處方，你一直記得。後來沒有出事，但你那天沒有攔下來。', patient:'你還記得那個空手走掉的人，就差半小時。', promise:'你答應過一個人，等這裡有人接手，就回去。', proof:'出門前有人說你撐不住。你沒有回嘴。'},
};
/** 更早之前做過什麼，從最近的講到最早的 */
const pastLine = w => { const L=pastOf(w).map(k=>FROM[k].n); return L.length ? `更早之前，你是${L[0]}${L.slice(1).map(n=>`，再之前是${n}`).join('')}。` : ''; };
/** 非藥學專長：前兩項各一句，其他的列出來就好 */
const alsoLine = w => { const L=alsoOf(w).sort((a,b)=>!!ALSO[b].cert-!!ALSO[a].cert); return L.slice(0,2).map(k=>ALSO[k].st).join('')+(L.length>2?`報到單的專長欄，你還寫了${L.slice(2).map(k=>ALSO[k].n).join('、')}。`:''); };
/** 接成三小段：之前是誰、怎麼來的、現在的樣子 */
function storyOf(w){
  const s=k=>{ const v=STORY[k][w[k]]; return typeof v==='string'?v:''; }, f=STORY.from[w.from]; if (!f) return [];
  return [`${s('years')}。${w.from==='none'?'你'+f[0]:'開戰之前，你'+f[0]}。${pastLine(w)}${s('duty')}${alsoLine(w)}${skillsOf(w).length?`你的名片背面還印著${skillsOf(w).map(k=>SKILL[k].n).join('、')}。`:''}`,
    STORY.why[w.why](f[1])+s('place')+s('since')+s('site'),
    s('bag')+s('sleep')+s('family')+s('body')+s('mind')];
}
const storyHtml = w => storyOf(w).filter(Boolean).map(t=>`<p>${t}</p>`).join('');
/** 幫忙抽一個人：難度（第幾天、哪一站）留給玩家自己選。只影響畫面上預選什麼，用畫面那條亂數 */
function randomWho(w){
  const out={...w};
  for (const k of Object.keys(ME0)) if (!['place','since'].includes(k)){ const L=Object.keys(WHO_OF[k]).filter(id=>!WHO_OF[k][id].old); out[k]=L[Math.floor(fxRnd(0,L.length))]; }
  const some=(L,max)=>{ const P=[]; for (let i=Math.floor(fxRnd(0,max+1));i>0;i--) P.push(L[Math.floor(fxRnd(0,L.length))]); return uniq(P); };
  out.also=packAlso(alsoOf({also:some(Object.keys(ALSO).filter(k=>!ALSO[k].old),3)})); out.past=pastOf({from:out.from, past:some(Object.keys(FROM),2)});
  if (out.body==='preg') out.duty='f';
  const K=Object.keys(SKILL), one=()=>K[Math.floor(fxRnd(0,K.length))], n=Math.floor(fxRnd(0,3)); out.skills=[...new Set([one(),one()])].slice(0,n);
  return out;
}
