"use strict";
/* 還開著 STILL OPEN — 哪一天停火
   每一輪（同一個種子接續的每一天）有一個停火日，大約在第 14 到 28 天。每天早上外面有新的消息，日子就跟著往前或往後。
   玩家看到的是「大約再幾天」，越接近越準；停火前最後一天才確定。
   一位藥師不會讓戰爭早一點結束。你決定的是：那一天到的時候，這一站還在不在。
   只看種子和第幾天，不抽主亂數，也不看玩家做了什麼：把種子給別人，停火日是同一天。 */
const WAR_MIN=14, WAR_MAX=28;
const warRand = k => { let h=2166136261; for (const c of SEED+'|war|'+k) h=Math.imul(h^c.charCodeAt(0),16777619); h=Math.imul(h^h>>>15,2246822507); h=Math.imul(h^h>>>13,3266489909); return ((h^h>>>16)>>>0)/4294967296; };
/* 每天的消息：機率到多少、停火日移幾天、說法 */
const WAR_NEWS=[
  [.05, 3,['談判代表離開了會場，沒有說什麼時候回來。','北邊又開了一條新的戰線。收音機念完就換成音樂。']],
  [.14, 2,['停火的草案被退回來。兩邊都說是對方改的。','港口又關了。船在外海等。']],
  [.30, 1,['說好今天要談的，延到明天。','談判還在談，地點換了第三次。']],
  [.55, 0,['沒有新的消息。收音機念了一整個早上的失蹤名單。','外面跟昨天一樣。有人說要談了，也有人說談不成。','訊號斷斷續續，只聽得到「持續協商」四個字。']],
  [.82,-1,['兩邊同意先交換傷患。這是第一次。','救援車隊今天可以走指定的路。只有早上兩個小時。']],
  [1,  -2,['有一段路停火了六個小時，沒有人開槍。','兩邊的代表一起出現在照片裡。沒有握手，但是坐在同一張桌子。']],
];
/** 從第一天推到第 d 天：那天早上聽到什麼、停火日估在哪一天。最後兩天內定案，不再變 */
function warAt(d){
  let end=WAR_MIN+3+Math.floor(warRand('base')*8), news=null, moved=0;
  for (let n=2;n<=d;n++){
    if (end-n<=1){ news=null; moved=0; continue; }
    const r=warRand('n'+n), row=WAR_NEWS.find(x=>r<x[0])||WAR_NEWS[3], was=end;
    end=Math.min(WAR_MAX, Math.max(WAR_MIN, n+1, end+row[1]));
    moved=end-was; const L=(WAR_NEWS.find(x=>x[1]===moved)||row)[2]; news=L[Math.floor(warRand('t'+n)*L.length)];
  }
  return {end, news, moved, left:end-d};
}
const warNow = () => warAt(warDay());
/** 今天就是停火日（舊存檔可能已經過了那一天，也算今天） */
const warLast = () => warNow().left<=0;
const WAR_HOUR=480;                                             // 停火日的 16:00 生效
/** 估計的範圍：還很遠的時候差得多 */
function warGuess(){
  const {left,end}=warNow(), u=left<=1?0:Math.max(1,Math.round(left*.3)), lean=Math.round((warRand('lean'+warDay())-.5)*u);
  return {end, lo:Math.max(2,left-u+lean), hi:Math.max(3,left+u+lean), left};
}
function warLine(){
  const w=warNow(), g=warGuess();
  if (w.left<=0) return `<b>今天下午四點停火。</b>兩邊都簽了。在那之前，外面不會比較安靜。`;
  if (w.left===1) return `<b>停火協議簽了，明天下午四點生效。</b>站裡沒有人歡呼。大家都在算明天下午四點還有多久。`;
  return `${w.news||''}<b>大家估計，再 ${g.lo} 到 ${g.hi} 天。</b>${w.moved>0?'比昨天說的更晚。':w.moved<0?'比昨天說的早了一點。':''}`;
}
/** 時間軸：走過的日子、今天、估計停火的範圍 */
function warBar(){
  const d=warDay(), g=warGuess(), first=DAY_SHIFT+4, a=g.left<=1?g.end:d+g.lo, b=g.left<=1?g.end:d+g.hi, n=Math.max(WAR_MAX,b,d);
  return `<div class="warbar" role="img" aria-label="今天是${dayName(DAY)}，估計停火在第 ${a}${b>a?` 到 ${b}`:''} 天">${Array.from({length:n},(_,i)=>i+1).map(k=>`<i class="${k===d?'now':k<d?(k>=first?'mine':'past'):k>=a&&k<=b?'end':''}">${k===d||k===1||k===a||(k===b&&b>a+2)?`<b>${k}</b>`:''}</i>`).join('')}</div>`;
}
const warHtml = () => `<div class="war"><p>${warLine()}</p>${warBar()}</div>`;
/** 停火日的下午四點。之後天上不再有東西，但窗口前的人還在 */
function stepWar(){
  if (S.peace || S.t<WAR_HOUR || S.over || !warLast()) return;
  S.peace=true; S.expo=Math.min(S.expo,EXPO_AT[1]-1);
  for (let i=JOBS.length-1;i>=S.nextJob;i--) if (JOBS[i].kind==='evt' && ['raid','comms'].includes(JOBS[i].id)) JOBS.splice(i,1);
  S.pending=S.pending.filter(c=>!c.boom);
  log('16:00。停火生效。','l-key'); dirty.top=dirty.detail=true;
  whenFree(()=>openModal(`<h1>停火</h1><p class="kicker">${clock(S.t)} · ${dayName(DAY)}</p>
    <p>最後一聲是三點五十幾分。然後就沒有了。</p>
    <p>沒有人說話。過了一會兒，有個孩子問：「結束了嗎？」周護理師說：「外面的結束了。」</p>
    <p>窗口前還有人在排隊。</p>
    <div class="btnrow"><button class="pbtn" id="ok">下一位</button></div>`, ()=>{ $('ok').onclick=()=>closeModal(); }));
}
/* ---------- 最後一頁 ----------
   照開局選的背景收尾：那些句子不是裝飾，是在這裡等著。 */
const PEACE = {
  family:{here:'你上樓，家人的燈還亮著。這一次你沒有要再下去。', far:'電話打通了。響到第四聲，有人接起來。', lost:'傍晚，手機震了一下。是一個不認識的號碼，說：「是我，我借別人的電話。」'},
  why:{sent:'公文上的日期早就過了。你把它摺起來，夾在值班表後面。', ruin:'你想回去看看那個地方。就算只剩一面牆，你也知道調劑檯原本在哪裡。', brought:'你扶進來的那個人，上禮拜自己走出去了。', chose:'那盞燈還亮著。你把它關掉，又打開。', stuck:'橋還沒有修好。但是現在你可以慢慢等了。'},
  mind:{missed:'那張處方你還是記得。只是後面又多了很多張，你有攔下來的。', patient:'今天沒有人空手走。', promise:'你答應過會回去。明天早上就出發。', proof:'沒有人再問你撐不撐得住。'},
};
function peaceHtml(){
  const w=me(), first=DAY_SHIFT+4, n=warDay()-first+1, line=k=>PEACE[k][w[k]]||'';
  const out=DRUGS.filter(d=>d.have<=0).length, odd=(S.odd||[]).length;
  return `<section class="peace"><h2>這一站開到了最後一天</h2>
    <p>停火在${dayName(DAY)}下午四點生效。你在這裡待了 ${n} 天。</p>
    <p>架上有 ${out} 項是空的${odd?`，另外 ${odd} 樣本來不屬於這裡`:''}。帳本最後一頁寫著今天的日期。</p>
    ${w.from?`<p>${line('mind')}${line('why')}${line('family')}</p>`:''}
    <p>晚上八點，夜班沒有藥師。你把燈留著。</p></section>`;
}
