"use strict";
/* 還開著 STILL OPEN — 附近還有幾間急救站開著
   戰線往內推、沒有油的日子，有的站會關；退回去的日子，有的會再開。這些只看種子。
   你在「站外的事」裡幫過的，會讓該關的留下來。關的多，人就往這裡走；開的多，晚上點名有人回答。 */
const NET_ST=['廟口站','港邊站','市場站','國小站','車站站','體育館站','農會站','圓環站','圖書館站','教堂站'];
/** 第幾天，哪幾間本來會關著（照關的先後） */
function netShut(d=warDay()){
  const order=byWar(NET_ST.map(id=>({id})),'net').map(x=>x.id), shut=[]; let i=0;
  for (let n=2;n<=d;n++){
    const {n:north,s}=frontMove(n), off=worldPlan().some(x=>x.due===n && x.ok && (x.e.fx.fuel||0)<0);
    const lose=(s>2?1:0)+(north>4?1:0)+(off?1:0)+(warRand('netx'+n)<(warStage(n)==='move'?.5:.3)?1:0), back=(s<-2?1:0)+(north<-4?1:0)+(warStage(n)==='hold'&&warRand('nety'+n)<.3?1:0);
    for (let k=0;k<lose && shut.length<NET_ST.length-4;k++) shut.push(order[i++%order.length]);
    for (let k=0;k<back && shut.length;k++) shut.shift();
  }
  return [...new Set(shut)];
}
/** 你撐住了幾間 */
const netHelp = () => askDone().reduce((a,[id,i])=>{ const q=WORLD_ASK.find(x=>x.id===id), o=q&&q.opts[i]; return a+(o&&o.net||(NET_OLD[id]||{})[i]||0); },0);
/** 撐得住的最多一半：外面太壞的時候，不是一個人留得住全部 */
function netNow(d=warDay()){
  const shut=netShut(d), h=Math.min(netHelp(),Math.ceil(shut.length/2)), kept=shut.slice(0,h), gone=shut.slice(h);
  return {all:NET_ST.length, gone, kept, open:NET_ST.length-gone.length};
}
/** 關掉四間以上，那邊的人會走到這裡；還有八間以上，晚上點名大家都在，睡得比較好 */
function netFx(){ if (warDay()<2 || warLast()) return {}; const {open,all}=netNow(); return open<=all-6?{rx:2}:open<=all-4?{rx:1}:open>=all-2?{tired:-3}:{}; }
function netHtml(){
  const {open,all,gone,kept}=netNow();
  return `<h3>昨晚點名</h3><p class="netp">附近 ${all} 間急救站，<b>${open} 間有回答。</b>${gone.length?`沒有聲音的：${gone.join('、')}。`:'每一間都在。'}${kept.length?`<br>本來要關、後來還開著：${kept.join('、')}。`:''}</p>
    <div class="netrow" role="img" aria-label="${all} 間站，${open} 間還開著">${NET_ST.map(n=>`<i class="${gone.includes(n)?'':kept.includes(n)?'kept':'on'}" title="${n}"></i>`).join('')}<i class="me" title="這一站"></i></div>${fxHtml(netFx())}`;
}
/** 停火那天的最後一頁 */
const netSum = () => { const {open,all,kept}=netNow(); return `<p>最後一次點名，附近 ${all} 間急救站，${open} 間有回答。${kept.length?`${kept.join('、')}本來要關的，因為你做過的事，還開著。`:''}你們也回答了：「還開著。」</p>`; };
