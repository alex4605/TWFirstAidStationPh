"use strict";
/* 還開著 STILL OPEN — 藥品、第四天庫存、作業時間、針劑規格 */

/* ---------- 1. 藥品（附件四・附件六） ---------- */
const CATS = {
  emg:{n:'急救藥箱',c:'#c6362f'}, pain:{n:'止痛消炎',c:'#d9873a'}, resp:{n:'呼吸道',c:'#4fa8b8'},
  gi:{n:'腸胃道',c:'#8a9b57'}, cv:{n:'心臟血管',c:'#b8586b'}, neu:{n:'神經精神',c:'#8a7bb8'},
  abx:{n:'抗生素',c:'#4f9268'}, dm:{n:'血糖血脂',c:'#d9a521'}, tra:{n:'外傷用藥',c:'#a86b4a'},
  iv:{n:'輸液',c:'#6f8b93'}, ped:{n:'兒科',c:'#5fbfa8'}, ob:{n:'產科',c:'#c98fb0'}, vac:{n:'疫苗',c:'#7fa8d9'},
};
const DRUGS = [
  {id:'epi',n:'Epinephrine 1mg/1ml/A',cat:'emg',f:'針劑',q:150,st:'rt'},
  {id:'atr',n:'Atropine 1mg/1ml/A',cat:'emg',f:'針劑',q:30,st:'rt'},
  {id:'cacl',n:'CaCl₂ H₂O／Glucose H₂O 20ml/A',cat:'emg',f:'針劑',q:20,st:'rt',note:'高血鉀心肌保護'},
  {id:'nabic',n:'Sod. Bicarbonate 1400mg/20ml/A',cat:'emg',f:'針劑',q:50,st:'rt'},
  {id:'d50',n:'Dextrose 50% 20ml/A',cat:'emg',f:'針劑',q:20,st:'rt'},
  {id:'amio',n:'Amiodarone 150mg/3ml/A',cat:'emg',f:'針劑',q:50,st:'rt'},
  {id:'diaz',n:'Diazepam 10mg/2ml/A',cat:'emg',f:'針劑',q:20,st:'ctrl'},
  {id:'mida',n:'Midazolam 5mg/1ml/A',cat:'emg',f:'針劑',q:20,st:'ctrl'},
  {id:'prop',n:'Propofol 1% 20ml/A',cat:'emg',f:'針劑',q:30,st:'ctrl'},
  {id:'furoi',n:'Furosemide 20mg/2ml/A',cat:'emg',f:'針劑',q:20,st:'rt'},
  {id:'hydro',n:'Hydrocortisone 100mg/Vial',cat:'emg',f:'針劑',q:10,st:'rt'},
  {id:'ipra',n:'Ipratropium Bromide 0.5mg/2ml',cat:'emg',f:'霧化',q:100,st:'rt'},
  {id:'terb',n:'Terbutaline Sulfate 5mg/2ml',cat:'emg',f:'霧化',q:100,st:'rt'},
  {id:'acet',n:'Acetaminophen 500mg',cat:'pain',f:'口服',q:2500,st:'rt'},
  {id:'ibu',n:'Ibuprofen 200mg',cat:'pain',f:'口服',q:1000,st:'rt'},
  {id:'tram',n:'Tramadol HCL 50mg',cat:'pain',f:'口服',q:200,st:'rt'},
  {id:'mor',n:'Morphine 10mg/1ml/A',cat:'pain',f:'針劑',q:10,st:'ctrl'},
  {id:'fent',n:'Fentanyl 0.1mg/2ml/A',cat:'pain',f:'針劑',q:5,st:'ctrl'},
  {id:'dexa',n:'Dexamethasone 5mg/2ml/A',cat:'pain',f:'針劑',q:10,st:'rt'},
  {id:'cod',n:'Codeine 30mg',cat:'resp',f:'口服',q:180,st:'ctrl'},
  {id:'pred',n:'Prednisolone 5mg',cat:'resp',f:'口服',q:1000,st:'rt'},
  {id:'dphi',n:'Diphenhydramine 30mg/1ml/A',cat:'resp',f:'針劑',q:50,st:'rt'},
  {id:'lanso',n:'Lansoprazole 30mg',cat:'gi',f:'口服',q:150,st:'rt',note:'腸溶劑型'},
  {id:'lansoi',n:'Lansoprazole 40mg/Vial',cat:'gi',f:'針劑',q:20,st:'rt'},
  {id:'meto',n:'Metoclopramide 3.84mg',cat:'gi',f:'口服',q:450,st:'rt'},
  {id:'loper',n:'Loperamide 5mg',cat:'gi',f:'口服',q:210,st:'rt'},
  {id:'amlo',n:'Amlodipine Besylate 5mg',cat:'cv',f:'口服',q:250,st:'rt'},
  {id:'furo',n:'Furosemide 40mg',cat:'cv',f:'口服',q:50,st:'rt'},
  {id:'asa',n:'Aspirin 100mg',cat:'cv',f:'口服',q:250,st:'rt'},
  {id:'clop',n:'Clopidogrel 75mg',cat:'cv',f:'口服',q:120,st:'rt'},
  {id:'ntg',n:'Nitroglycerin 0.6mg',cat:'cv',f:'口服',q:8,st:'rt',u:'罐'},
  {id:'lora',n:'Lorazepam 0.5mg',cat:'neu',f:'口服',q:100,st:'ctrl'},
  {id:'vitb',n:'Vit B1/B6/B12',cat:'neu',f:'口服',q:100,st:'rt'},
  {id:'ceph',n:'Cephalexin 250mg',cat:'abx',f:'口服',q:1200,st:'rt'},
  {id:'azi',n:'Azithromycin 250mg',cat:'abx',f:'口服',q:400,st:'rt'},
  {id:'augm',n:'Amoxil／Clavulanic 250/125mg',cat:'abx',f:'口服',q:300,st:'rt'},
  {id:'cipro',n:'Ciprofloxacin 250mg',cat:'abx',f:'口服',q:150,st:'rt'},
  {id:'ceftx',n:'Ceftriaxone 1g/Vial',cat:'abx',f:'針劑',q:20,st:'rt'},
  {id:'augmi',n:'Amoxil／Clav 1000/200mg/A',cat:'abx',f:'針劑',q:20,st:'rt'},
  {id:'metf',n:'Metformin 500mg',cat:'dm',f:'口服',q:250,st:'rt'},
  {id:'glim',n:'Glimepiride 5mg',cat:'dm',f:'口服',q:100,st:'rt'},
  {id:'ins',n:'Insulin Actrapid 1000IU/10ml',cat:'dm',f:'針劑',q:2,st:'cold',note:'全站僅 2 支'},
  {id:'txa',n:'Tranexamic Acid 500mg/5ml/A',cat:'tra',f:'針劑',q:50,st:'rt'},
  {id:'txao',n:'Tranexamic Acid 250mg',cat:'tra',f:'口服',q:100,st:'rt'},
  {id:'ssd',n:'Silver Sulfadiazine 1% 500g',cat:'tra',f:'外用',q:2,st:'rt',u:'瓶'},
  {id:'ns',n:'0.9% 生理食鹽水 NS 500ml',cat:'iv',f:'輸液',q:200,st:'rt',u:'瓶'},
  {id:'lr',n:'Ringer 乳酸液 LR 500ml',cat:'iv',f:'輸液',q:200,st:'rt',u:'瓶'},
  {id:'acetp',n:'Acetaminophen 120mg/5mL 60mL',cat:'ped',f:'藥水',q:30,st:'rt',u:'瓶'},
  {id:'ibup',n:'Ibuprofen 100mg/5mL 60mL',cat:'ped',f:'藥水',q:30,st:'rt',u:'瓶'},
  {id:'ors',n:'口服補液鹽 ORS 包',cat:'ped',f:'藥水',q:100,st:'rt',u:'包'},
  {id:'amoxp',n:'Amoxicillin 250mg/5mL 100mL',cat:'ped',f:'藥水',q:20,st:'rt',u:'瓶'},
  {id:'oxy',n:'Oxytocin 10IU/mL/A',cat:'ob',f:'針劑',q:10,st:'cold',note:'產後出血'},
  {id:'miso',n:'Misoprostol 200µg',cat:'ob',f:'口服',q:20,st:'rt'},
  {id:'mgso4',n:'Magnesium Sulfate 50% 10mL',cat:'ob',f:'針劑',q:10,st:'rt'},
  {id:'tt',n:'破傷風類毒素疫苗 TT',cat:'vac',f:'針劑',q:350,st:'cold',u:'罐',note:'外傷患皆需 1 劑'},
];
const drugById = Object.fromEntries(DRUGS.map(d=>[d.id,d]));

/* ---------- 1b. 第四天的庫存 ----------
   七日儲備量是「開站時」的數字。現在是第四天，東西用掉了，而且帳面不一定準——
   因為前三天忙到沒有人好好登記。管制藥品是例外：它逐筆登記，帳面必須等於實際。
   d.have = 架上真正有幾個（你看不到，除非你盤點或真的去數）
   d.book = 帳面數字（左側藥品架顯示的就是它） */
const BLISTER = {ibu:10,tram:10,cod:10,lanso:14,meto:10,loper:10,amlo:10,furo:10,asa:10,
  clop:7,lora:10,azi:6,augm:10,cipro:10,glim:15,   // Glimepiride：一片 8×2 格，其中一格本來就沒有藥
txao:10,miso:4};
DRUGS.forEach(d=>{
  d.u = d.u || (d.f==='口服'?'顆':d.f==='針劑'?'支':'份');
  if (d.f==='口服') d.pk = BLISTER[d.id] ? {type:'blister', per:BLISTER[d.id]} : {type:'bottle'};
  // 第四天：用掉四成到八成，少數品項幾乎見底
  const used = chance(.18) ? rnd(.82,.96) : rnd(.35,.75);
  d.have = Math.max(0, Math.round(d.q*(1-used)));
  if (d.id==='ins')  d.have = 2;                 // 本來就只有兩支
  if (d.id==='fent') d.have = rint(3,5);
  if (d.id==='mor')  d.have = rint(6,9);
  // 帳面誤差：管制藥品沒有誤差，其餘依數量大小而定
  if (d.st==='ctrl' || d.have===0) d.book = d.have;
  else {
    const drift = Math.max(1, Math.round(d.have*rnd(.06,.22)));
    d.book = Math.max(0, d.have + (chance(.55)? drift : -drift));
  }
  d.counted = (d.st==='ctrl');                   // 管制藥品開場即為已核對
});
/* 盤點會把帳面校正回實際，並告訴你差了多少 */
function doStocktake(byWho){
  let off=0, worst=null;
  DRUGS.forEach(d=>{
    const diff=d.book-d.have;
    if (diff!==0){ off++; if(!worst||Math.abs(diff)>Math.abs(worst.diff)) worst={d,diff}; }
    d.book=d.have; d.counted=true;
  });
  const again=S.counted, last=(S.counts||[]).slice(-1)[0];
  S.counted=true; (S.counts=S.counts||[]).push({t:S.t,off});
  const low=DRUGS.filter(d=>d.have>0 && d.have/d.q<.25).map(d=>drugShort(d));
  const out=DRUGS.filter(d=>d.have<=0).map(d=>drugShort(d));
  log(`${again?`第 ${S.counts.length} 次盤點完成`:'盤點完成'}${byWho?`（${byWho}）`:''}：${off?`${off} 項帳面與實際不符。`:`帳面與架上一致${last?`，${clock(last.t)} 之後沒有對不上的`:''}。`}`, off?'l-warn':'l-ok');
  if (worst) log(`落差最大的是 ${drugShort(worst.d)}：帳面比實際${worst.diff>0?'多':'少'} ${Math.abs(worst.diff)} ${worst.d.u}。`,'l-warn');
  if (out.length) log(`已經歸零的品項：${out.join('、')}。`,'l-bad');
  if (low.length) log(`低於兩成五：${low.join('、')}。`,'l-warn');
  if (!again) narrate(`你把數字抄進物資管理紀錄表。${dayName(DAY)}了，這是第一份可以拿去報的清單。`);
  if (!again || off) mark('P4', true, `${again?'再次':'完成'}盤點，校正 ${off} 項帳面落差`);      // 沒有落差的重盤不加分：多盤幾次不是刷分數
  // 落差是前三天留下來的，不是你造成的——盤點把它找出來，這件事本身是對的
  if (!again && off>6) log(`前幾日的出入庫登記不完整：${off} 項對不上。從現在起的帳，是你的帳。`,'l-key');
  dirty.stock=true;
}
/* 用法解析：算出這一張處方到底要給幾顆 */
/* ---------- 作業時間（唯一的真相來源）----------
   面板上寫幾分鐘，程式就跑幾分鐘。之前有幾處文字沒跟著改，
   所以現在所有顯示與計時都從這張表來。 */
const T = {
  ask:3, sub:4, partial:2, ret:2,          // 處方的四條路
  con:3, edu:4, lang:5, crowd:5, logi:5,   // 諮詢、衛教、語言、現場、物流
  ass:6, assLong:8,                        // 支援性作業
  verify:4, verifyFast:1, scope:2, brief:8,// 幫手的查核與授權
  back:2, doff:5, rest:8,                  // 返回、脫裝備、休息
  idnIntl:4, idnDom:2,                     // 外來品項辨識的基本時間
  reqList:3,                               // 要求對方補一張書面需求清單
  scav:2, scavRow:.8,                      // 搜刮回來的藥：清點基本時間＋每一項
  ice:8,                                   // 冷鏈出事時才臨時製冰
  nagStat:20, goneStat:45, nagRx:60, goneRx:100, nagWin:50, goneWin:85, nagEmt:8, goneEmt:23, nagHelp:12, goneHelp:30, nagCrowd:25, goneCrowd:55, goneGrace:10, nagMin:15, askWait:1, moreWait:30,   // 放著不做：幾分鐘來催、幾分鐘不等了；做完手上的再寬限幾分鐘
  dark:1.25,                               // 發電機停著，調劑檯只剩手電筒：配藥慢這麼多倍
  dim:1.2,                                // 省電：發電機只供冰箱和一盞燈
  genLong:60, genShort:20,                 // 躲空襲：把發電機停下來多久
  count:16, recount:8, iceBg:10, pack:20, tidy:8,   // 空檔工作：第一次盤點、之後再盤、預製冰塊、分裝備藥包、紀錄歸檔
  favor:3,                                 // 有人知道你會別的，來找你幫一次忙
  aid:1, fam:2,                            // 基礎照護（翻身、量生命徵象）要乘上的倍數、跟家人說幾句話
  flow:1, flowRow:.5,                      // 出入庫（點收、備出庫、排效期、找批號）：基本時間＋每一項
  odd:3, mix:6, own:3, wld:3,                   // 判斷非標準品項、臨場調製、自己按時吃藥
  conPub:3, wq:1,                          // 民眾來諮詢（跟同事來問的分開算）、交付時窗口多問的那一句
  pace:7,                                  // 每分鐘走幾公尺：對站裡熟不熟，會走得快或慢
  emtCover:15,                             // 你沒有證照、由護理師去處理現場的時候，多久找不到第二個人核對
  waitUp:15,                               // 有事沒做、自己決定先等一下：最多等幾分鐘就停下來問你
  again:1, sealed:90, detour:1, clean:12,     // 被傷過的病人多問一句；站裡被污染：封多久、每件配藥多繞幾分鐘、刷洗
  look:2,                                  // 諮詢前先查手冊
  askPt:1, bed:2, temp:1,                  // 問病人、床邊核對、記錄冷藏溫度
  // 裝袋：怎麼剪，快慢差很多。整排拿了就走；直的或橫的一刀到底；每多轉一次彎就要多花時間，還要顧到每一顆的藥名與效期
  strip:.1, cut:.4, cutTurn:.3, cutLeft:.2, // 每一整排、每下一刀、每轉一次彎、把上次剪剩的整截拿走
  five:.15, open:.3, vial:.15,             // 罐裝：每撥 5 顆、開罐與清數藥盤；針劑：每一支（袋）
  eve:45, eveTired:35,                     // 20:00 之後還撐得住的時間；累壞的人比較少
  evePack:30, eveOrders:20, eveCtrl:15, eveCtrlTidy:5,   // 分裝備藥包、寫書面指示、清點簽章（紀錄白天歸檔過就快）
  eveCold:3, eveSee:5, eveTalk:6, eveLook:3,              // 夜裡走動：排冷藏的值班表、看一圈留觀、坐下來說話、往外面看
  dayUp:2, daySun:4, dayWatch:3, dayAsk:1, eveWatch:3,     // 白天的車道口：走上去、靠牆站一會兒、看來往的人、問守門的人；夜裡看來往的人
  eveUp:2, eveSky:5, eveFlash:2, eveCover:6,              // 地面層：走上去、站一會兒、閃手電筒、拉遮光布
  eveDark:3, eveLit:1, eveGone:15,                        // 夜間運補：摸黑點一箱、開燈點一箱、車子最多等多久
  restNap:90, restRead:45, restWatch:20, restTalk:40, restHelp:30, restKid:45, restEat:30, restWash:30, restCall:15, restLong:60,   // 休息日做的事；最後一個是什麼都不做
};
const FREQ = {qd:1,hs:1,bid:2,tid:3,qid:4,q4h:6,q6h:4,q8h:3,q12h:2,q24h:1,stat:1,prn:0};
/* 「500 mg」「1 g」→ 毫克。複方（250/125mg）是一顆裡兩種成分的總和，處方寫的 375 mg 就是一顆 */
function mgOf(s){
  const m=/([\d.]+)(?:\/([\d.]+))?\s*(mg|µg|g)/.exec(s||''); if (!m) return NaN;
  return (parseFloat(m[1])+(m[2]?parseFloat(m[2]):0)) * {mg:1, g:1000, 'µg':.001}[m[3]];
}
const DEFAULT_DAYS = 3;                          // 處方沒寫天數時，附件六的口服帶藥以 3 天規劃
function sigOf(j){
  const dose=j.dose||'';
  const fk=(dose.toLowerCase().match(/\b(q\d+h|qd|bid|tid|qid|hs|stat|prn)\b/)||[])[1];
  const perDay=FREQ[fk]!=null?FREQ[fk]:1;
  const strength=mgOf(j.drug.n), amt=mgOf(dose);
  let per = /半顆/.test(dose) ? .5 : 1;
  if (strength&&amt){ const r=amt/strength; if (r>=1&&Math.abs(r-Math.round(r))<0.01) per=Math.round(r); }
  const wrote = (dose.match(/[×x]\s*(\d+)\s*天/)||[])[1];     // 處方寫了「×5 天份」就照五天
  const days = fk==='stat' ? 0 : (wrote ? parseInt(wrote,10) : DEFAULT_DAYS);
  const total = Math.ceil(fk==='stat' ? per : (fk==='prn' ? per*3 : per*perDay*days));
  return {fk:fk||'qd', perDay, per, days, total, stat:fk==='stat'};
}

/* ---------- 1c. 針劑的「一支裝多少」 ----------
   最容易出事的不是算錯，是<b>沒算</b>——伸手就拿一支。
   TXA 一支 500mg，醫師開 1g；Dextrose 50% 一支 20mL，醫師開 50mL。
   數量要你自己算，而且答案常常不是 1。 */
const VIAL = {
  epi:[1,'mg'], atr:[1,'mg'], cacl:[20,'mL'], nabic:[20,'mL'], d50:[20,'mL'],
  amio:[150,'mg'], diaz:[10,'mg'], mida:[5,'mg'], prop:[20,'mL'], furoi:[20,'mg'],
  hydro:[100,'mg'], mor:[10,'mg'], fent:[.1,'mg'], dexa:[5,'mg'], dphi:[30,'mg'],
  lansoi:[40,'mg'], ceftx:[1000,'mg'], augmi:[1200,'mg'], ins:[1000,'IU'],
  txa:[500,'mg'], oxy:[10,'IU'], mgso4:[10,'mL'], tt:[.5,'mL'],
  ipra:[.5,'mg'], terb:[5,'mg'], ns:[500,'mL'], lr:[500,'mL'],
};
const UNIT_NAME = {針劑:'支', 霧化:'支', 輸液:'袋'};
Object.keys(VIAL).forEach(id=>{ const d=drugById[id]; if(!d) return;
  d.vial={a:VIAL[id][0], u:VIAL[id][1]}; });
/* 從用法裡讀出「一次要用多少」，換算成需要幾支。
   g 一律換成 mg；讀不出劑量的（例如只寫「1 支」或「依血糖滑動」）就不進數藥台。 */
function vialOf(j){
  const d=j.drug; if (!d || !d.vial) return null;
  const dose=j.dose||'';
  const m=dose.match(/([\d.]+)\s*(mg|g|mL|ml|IU|µg)/);
  if (!m) return null;
  let amt=parseFloat(m[1]); let u=m[2];
  if (u==='g'){ amt*=1000; u='mg'; }
  if (u==='µg'){ amt/=1000; u='mg'; }
  if (u==='ml') u='mL';
  if (u!==d.vial.u) return null;                 // 單位對不上就不算，交給人判斷
  const fk=(dose.toLowerCase().match(/\b(q\d+h|qd|bid|tid|qid|hs|stat|prn)\b/)||[])[1]||'stat';
  const perDay=FREQ[fk]!=null?FREQ[fk]:1;
  const dm=dose.match(/[×x]\s*(\d+)\s*天/);
  const xm=dose.match(/[×x]\s*(\d+)\s*(?!天)/);
  // 針劑一次配一次的量，除非處方寫明天數或「×N」
  const days = dm ? parseInt(dm[1],10) : (fk==='prn' ? 1 : 0);
  const perDose = Math.ceil((amt/d.vial.a) * 1000)/1000;
  const doses = days>0 ? perDay*days : (xm ? parseInt(xm[1],10) : 1);
  const need = Math.ceil(perDose*doses - 1e-9);
  return {amt, u, per:d.vial.a, perDose, perDay, days, doses, need,
    unit: UNIT_NAME[d.f]||'支'};
}
