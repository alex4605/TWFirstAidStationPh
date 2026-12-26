"use strict";
/* 還開著 STILL OPEN — 放著不做
   工作不會永遠等你。先有人來催一次；再放下去，護理師會自己進藥局拿藥、窗口的人會走掉。
   STAT、先放下的、手上正在做的、幫手正在處理的，都不受影響到你做完為止。 */
const WAIT = {                       // [來催, 不等了]（分鐘，寫在 T）
  rx:()=>[T.nagRx,T.goneRx], stat:()=>[T.nagStat,T.goneStat], con:()=>[T.nagWin,T.goneWin], edu:()=>[T.nagWin,T.goneWin], lang:()=>[T.nagWin,T.goneWin],
};
const waitOf = j => { const f=WAIT[j.kind==='rx'&&j.stat?'stat':j.kind]; return f?f():null; };
/** 再放幾分鐘對方就不等了（沒有期限的工作回傳 null） */
const waitLeft = j => { const w=waitOf(j); return w&&j.status==='pending' ? w[1]+(j.grace||0)-(S.t-j.issued) : null; };
const beingDone = j => yours(j) || !!j.taken || S.helpers.some(r=>(r.job&&r.job.j===j)||(r.edu&&r.edu.j===j));
function tickWaiting(){
  for (const j of pending()){
    const w=waitOf(j); if (!w) continue;
    // 有人在做就等他做完；剛做完或正打開來看的，再給幾分鐘
    if (beingDone(j) || S.sel===j.n){ j.grace=Math.max(j.grace||0, S.t-j.issued-w[1]+T.goneGrace); continue; }
    if (S.t-j.issued>=w[0] && !j.nagged){ j.nagged=true;
      if (waitLeft(j)<T.nagMin) j.grace=S.t-j.issued-w[1]+T.nagMin;                    // 催過之後一定還有時間處理（讀回舊存檔時，有的已經等很久了）
      nag(j); }
    if (waitLeft(j)<=0) giveUp(j);
  }
}
function nag(j){
  const left=Math.round(waitLeft(j)), who=j.kind==='rx' ? j.by : j.kind==='con' ? j.who : j.pat ? j.pat.nm : j.nm||'窗口的病人';
  say(j.kind==='rx'?pick2(NURSES,j):who, j.kind==='rx'?`${j.pat.nm} 那張 ${rxShort(j)}，好了嗎？${j.ctrl||j.cold?'再等下去，醫師說要取消了。':'再不好我就自己進去拿了。'}`:'請問還要等很久嗎？', 4200);
  log(`#${num(j)} 有人來催了。再放 ${left} 分鐘左右，對方就不等了。`,'l-warn'); dirty.q=true;
}
const pick2=(arr,j)=>arr[Math.floor(keyedRand('wait'+j.n)*arr.length)];        // 固定跟著單號走，不動到主亂數
/** 不等了。管制與冷藏藥品有上鎖、有看管，架上也可能不夠：這幾種拿不走，只能取消 */
function giveUp(j){
  j.status='gone'; j.doneAt=S.t; dirty.q=dirty.detail=dirty.stock=true;
  if (j.kind!=='rx'){
    const k=j.kind==='lang'?'P13':j.kind==='edu'?'P6':'P7', who=j.kind==='edu'?j.pat.nm:j.who||j.nm||'窗口的病人';
    j.gone=`等了 ${Math.round(S.t-j.issued)} 分鐘，沒有人理會，就走了。要問的事沒有問到。`;
    mark(k,false,`#${num(j)} ${who} 等不到人，沒有問到就離開`); log(`#${num(j)} ${who} 等不到人，走了。`,'l-warn'); return;
  }
  const d=j.drug, n=unitsOf(j), nurse=pick2(NURSES,j);
  if (j.ctrl || j.cold || d.have<n){
    j.gone=`${j.by} 等不到藥，取消了這張處方。${j.pat.nm} 沒有拿到 ${rxShort(j)}。`;
    mark('P1',false,`#${num(j)} ${j.pat.nm} 的處方等候過久，被開立者取消`); log(`#${num(j)} ${j.by} 等不到，取消了。`,'l-warn'); return;
  }
  d.have-=n; j.selfTaken=true; j.pat.given.push({d:d.id,t:S.t});                // 帳面沒有人改
  j.gone=`${nurse} 自己進藥局拿走了 ${rxShort(j)}。沒有人核對處方，也沒有登記——帳面跟架上又差了一筆。`;
  mark('P1',false,`#${num(j)} ${j.pat.nm} 的藥沒有經過藥師核對就被拿走`);
  log(`※ #${num(j)} ${nurse} 等不到，自己進藥局拿了 ${rxShort(j)}。沒有核對，也沒有登記。`,'l-bad');
  if (j.flag) harm(j,'rx');
}
