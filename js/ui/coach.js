"use strict";
/* 還開著 STILL OPEN — 新手提示
   第一次遇到一種工作（或第一次數藥、第一次對標籤）時，在面板上方用一句話說怎麼操作。
   只講操作，不提示答案；做過一次或按「知道了」就不再出現。可以在設定裡關掉。 */
const COACH={
  rx:['核對處方','先看處方箋，再看下面的病人紀錄。五格都對得起來，就按「沒問題」；哪一格怪怪的，按「有疑慮」。大部分的處方沒有問題。'],
  bottle:['數藥盤','算好總共幾顆，點左邊那一堆，或往右拖過來，刮刀一次撥 5 顆；按住會一直撥。也可以直接打數字。'],
  blister:['剪藥排','整排的直接拿。零頭先選直剪、橫剪或單顆，再點藥片；刀數和轉彎越少越快。'],
  vial:['取藥','處方寫的是劑量。先看一支裝多少，算好要幾支，再從架上一支一支拿。'],
  label:['對標籤','標籤是手寫的，可能寫錯。跟處方箋一格一格對，不一樣就重寫。'],
  con:['有人來問','對方在等你回答，選一個。沒把握可以先花兩分鐘查手冊。'],
  edu:['用藥指導','勾真的該講的，不必全選。講錯比少講更糟。'],
  help:['有人想幫忙','先查身分，再決定讓他做哪些事。對方說的不一定是真的。'],
  crowd:['窗口前的人','勾你要做的事。有些看起來好心的做法會讓事情更糟。'],
  lang:['語言不通','勾你要做的事。語言不通的時候，該問清楚的還是要問清楚。'],
  emt:['現場處置','一步一步選。你離開藥局的時候，處方還在繼續進來。'],
  cbr:['化學災害','一步一步選，順序很重要。'],
  emt2:['離開藥局幫忙','答應了就要離開幾分鐘，先看一下佇列再決定。'],
  ass:['支援性作業','不是你的本職，可以幫。勾要做的項目，做錯比不做更麻煩。'],
  logi:['補給與徵調','勾品項、寫理由，記得留下紀錄。盤點過，講得出數量，談得到的就多。'],
  scav:['搜刮回來的藥','每一項決定怎麼處理。要併入庫存的，照圖數出總共幾錠。'],
  odd:['清單以外的東西','先看上面寫了什麼、怎麼來的，再決定能不能用。'],
  wld:['站外的事','沒有標準答案，也不計分。每一種選法都有代價，有的幾天後才看得到。'],
  mix:['現場調一份','先算出要量多少，把空針或量筒拉到那個刻度，再勾要做的事。算錯了，拿去用的人會發現。'],
  flow:['檯面工作','這些要動手做：寫藥袋、發藥、歸位、點數、補箱、分藥、換藥、裝背包。全部處理完，下面的按鈕才會亮。'],
  idn:['沒看過的包裝','辨識之後才能上架，不確定就不要放進去。'],
  walk:['定時要做的事','有期限。走過去親手做，或交給有授權的幫手。床邊要核對三樣，冷藏庫要自己讀溫度計。'],
  wq:['窗口多問一句','交付的時候，病人會順口問你一件事。選一個回答。'],
  fu:['回來找你的事','你給出去的藥出了狀況。怎麼回應，也是一個決定。'],
};
const COACH_KEY='stillopen.coach';
let coached=(()=>{ try { const x=JSON.parse(localStorage.getItem(COACH_KEY)||'[]'); return new Set(Array.isArray(x)?x:[]); } catch(e){ return new Set(); } })();
function coachDone(k){
  if (coached.has(k)) return; coached.add(k);
  try { localStorage.setItem(COACH_KEY,JSON.stringify([...coached])); } catch(e){ /* 存不了：下次再提示一次 */ }
}
/** 現在這個面板該講哪一句 */
function coachKey(){
  const j=selJob(); if (S.over || S.task || !j || j.status!=='pending' || (S.parked&&S.parked.j===j)) return '';
  if (j.kind!=='rx') return j.kind;
  return j.labeling ? 'label' : !j.counting ? 'rx' : vialOf(j) ? 'vial' : j.drug.pk.type;
}
let coachNow='';
const coachOf=new WeakMap();      // 哪一張單提示過哪一句。只跟畫面有關，不寫在工作單上，才不會進存檔
function renderCoach(){
  const k=coachKey(), el=$('coach');
  if (gateOn()){ el.hidden=true; return; }              // 人在車道口或街上：提示先收著，回到工作單再出現
  if (coachNow && k!==coachNow && (S.task || !k || coachOf.get(selJob())===coachNow)) coachDone(coachNow);      // 那一步做過去了，就算學會了
  const on=SET.coach==='on' && COACH[k] && !coached.has(k);
  coachNow=on?k:''; if (on) coachOf.set(selJob(),k);
  el.hidden=!on;
  if (on && put('coach',`<span><b>${COACH[k][0]}</b>　${COACH[k][1]}</span><button data-cmd="coachok">知道了</button>`))
    el.querySelector('button').onclick=()=>{ coachDone(k); coachNow=''; el.hidden=true; };
}
