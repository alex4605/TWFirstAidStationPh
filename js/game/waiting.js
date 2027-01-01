"use strict";
/* 還開著 STILL OPEN — 放著不做
   工作不會永遠等你。先有人來催一次；再放下去，護理師會自己進藥局拿藥、窗口的人會走掉、
   現場的事由別人放下手上的來接手。
   STAT、先放下的、手上正在做的、幫手正在處理的，都不受影響到你做完為止。 */
const WAIT = {                       // [來催, 不等了]（分鐘，寫在 T）
  rx:()=>[T.nagRx,T.goneRx], stat:()=>[T.nagStat,T.goneStat], con:()=>[T.nagWin,T.goneWin], edu:()=>[T.nagWin,T.goneWin], lang:()=>[T.nagWin,T.goneWin], odd:j=>j.stat?[T.nagStat,T.goneStat]:[T.nagWin,T.goneWin], wld:()=>[T.nagWin,T.goneWin],
  emt:()=>[T.nagEmt,T.goneEmt], emt2:()=>[T.nagHelp,T.goneHelp], crowd:()=>[T.nagCrowd,T.goneCrowd],
};
const waitOf = j => { const f=WAIT[j.kind==='rx'&&j.stat?'stat':j.kind]; return f?f(j):null; };
/** 再放幾分鐘對方就不等了（沒有期限的工作回傳 null） */
const waitLeft = j => { const w=waitOf(j); return w&&j.status==='pending' ? w[1]+(j.grace||0)-(S.t-j.issued) : null; };
const beingDone = j => yours(j) || j.step>0 || !!j.taken || S.helpers.some(r=>(r.job&&r.job.j===j)||(r.edu&&r.edu.j===j));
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
/** 來催過、還可以請他再等一下的：每一件只能一次。STAT 和現場的事不能叫人等 */
const canWait = () => pending().filter(j=>j.nagged && !j.asked && !j.stat && !SCENE[j.kind] && waitOf(j));
const WAIT_SAY=['你抬頭說了一句「我看到你了，還要一下」。對方點點頭，坐了回去。','「還沒好，但是我沒有忘記。」他說好，往旁邊站了一步。','你比了一個手勢，還要一下。他把手上的單子折好，繼續等。','你把順序講給他聽：前面還有兩件急的。他說那先做急的。','「再給我一點時間。」對方沒有說話，但是沒有走。','你叫得出他的名字。光是這樣，他就願意再等。'];
/** 先應一聲。人會走，多半不是等太久，是沒有人理 */
function askWait(){
  const L=canWait(); if (!L.length || S.task) return;
  startWork('跟來催的人說一聲', T.askWait, ()=>{
    const A=L.filter(j=>j.status==='pending'); A.forEach(j=>{ j.asked=true; j.grace=(j.grace||0)+T.moreWait; });
    if (A.length){ log(`請 ${A.map(j=>'#'+num(j)).join('、')} 再等 ${T.moreWait} 分鐘。`,'l-ok'); narrate(WAIT_SAY[(S.askN=(S.askN||0)+1)%WAIT_SAY.length]); }
    dirty.q=dirty.detail=true; });
}
/** 現場的事：不是等不到就走，是別人放下手上的來接手 */
const SCENE={ emt:['P9','那邊還沒有人過去！你離得最近，先過去看一下！'], emt2:['P6','剛才請你幫的忙，還可以嗎？不行的話我找別人。'], crowd:['P15','窗口那邊越來越大聲了，你先出來一下好嗎？'] };
function nag(j){
  endSkip();
  if (SCENE[j.kind]){ const left=Math.round(waitLeft(j)); say(j.kind==='emt2'?j.who:pick2(NURSES,j), SCENE[j.kind][1].replace('窗口',j.where||'窗口'), 4200);
    log(`#${num(j)} ${j.title} 還沒有人處理。再 ${left} 分鐘左右，就得找別人接手。`,'l-warn'); dirty.q=true; return; }
  const left=Math.round(waitLeft(j)), who=j.kind==='rx' ? j.by : j.kind==='con'||j.kind==='odd'||j.kind==='wld' ? j.who : j.pat ? j.pat.nm : j.nm||'窗口的病人';
  say(j.kind==='rx'?pick2(NURSES,j):who, j.kind==='rx'?`${j.pat.nm} 那張 ${rxShort(j)}，${j.ctrl||j.cold?pick2(NAG_CTRL,j):pick2(NAG_RX,j)}`:pick2(j.kind==='wld'||/師|站|外部|軍方|志工/.test(j.role||'')?NAG_STAFF:NAG_ASK,j), 4200);
  log(`#${num(j)} 有人來催了。再放 ${left} 分鐘左右，對方就不等了。`,'l-warn'); dirty.q=true;
}
const NAG_RX=['好了嗎？再不好我就自己進去拿了。','好了嗎？人在問我了。','還要多久？我那邊只剩這一件沒做。','排到了嗎？我可以先幫你拿盒子。','有什麼問題嗎？有的話我現在去問醫師。','可以先給我嗎？我順路。'], NAG_CTRL=['好了嗎？再等下去，醫師說要取消了。','好了嗎？簿冊我帶來了，就等你。'], NAG_ASK=['請問還要等很久嗎？','不好意思，我還在這裡。','我是不是排錯地方了？','我可以先去上個廁所嗎？怕一走就過號。','我媽叫我來問的，問到就走。','沒關係，你先忙。我就是跟你說一聲我還在。'];
const NAG_STAFF=['剛才問你的那件事，想到了嗎？','我那邊還有人在等，你先跟我說一句也好。','不急……好吧，有一點急。','我先回去，還是在這裡等你？','那件事你要是也不確定，跟我說不確定就好。','我站在這裡等，你忙完抬個頭。'];      // 站裡的人來問事情
const pick2=(arr,j)=>arr[Math.floor(keyedRand('wait'+j.n)*arr.length)];        // 固定跟著單號走，不動到主亂數
/** 不等了。管制與冷藏藥品有上鎖、有看管，架上也可能不夠：這幾種拿不走，只能取消 */
function giveUp(j){
  endSkip();
  j.status='gone'; j.doneAt=S.t; dirty.q=dirty.detail=dirty.stock=true;
  if (SCENE[j.kind]){
    j.gone=`${pick2(NURSES,j)} 放下手上的事過去接手了。這件事在你面前放了 ${Math.round(S.t-j.issued)} 分鐘。`;
    mark(SCENE[j.kind][0],false,`#${num(j)} ${j.title}：等了 ${Math.round(S.t-j.issued)} 分鐘沒有過去，由別人接手`); log(`#${num(j)} ${j.title}：別人過去接手了。`,'l-warn'); return;
  }
  if (j.kind==='wld'){ j.gone='等了一陣子沒有回答，對方自己做了決定，沒有再來問。'; log(`#${num(j)} ${j.title}：沒有等到你回答，對方自己決定了。`,'l-warn'); return; }
  if (j.kind!=='rx'){
    const k=j.kind==='lang'?'P13':j.kind==='edu'?'P6':j.kind==='odd'?OFF_CASES[j.id].k:'P7', who=j.kind==='edu'?j.pat.nm:j.who||j.nm||'窗口的病人';
    j.gone=`等了 ${Math.round(S.t-j.issued)} 分鐘，沒有人理會，就走了。要問的事沒有問到。`;
    mark(k,false,`#${num(j)} ${who} 等不到人，沒有問到就離開`); log(`#${num(j)} ${who} 等不到人，走了。`,'l-warn'); return;
  }
  const d=j.drug, n=unitsOf(j), nurse=pick2(NURSES,j);
  if (j.ctrl || j.cold || d.have<n){
    j.gone=`${j.by} 等不到藥，取消了這張處方。${j.pat.nm} 沒有拿到 ${rxShort(j)}。`;
    mark('P1',false,`#${num(j)} ${j.pat.nm} 的處方等候過久，被開立者取消`); log(`#${num(j)} ${j.by} 等不到，取消了。`,'l-warn'); return;
  }
  d.have-=n; d.counted=false; j.selfTaken=true; j.pat.given.push({d:d.id,t:S.t,n:j.n});                // 帳面沒有人改
  j.gone=`${nurse} 自己進藥局拿走了 ${rxShort(j)}。沒有人核對處方，也沒有登記——帳面跟架上又差了一筆。`;
  mark('P1',false,`#${num(j)} ${j.pat.nm} 的藥沒有經過藥師核對就被拿走`);
  log(`※ #${num(j)} ${nurse} 等不到，自己進藥局拿了 ${rxShort(j)}。沒有核對，也沒有登記。`,'l-bad');
  if (j.flag) harm(j,'rx');
}
