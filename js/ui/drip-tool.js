"use strict";
/* 還開著 STILL OPEN — 調點滴滴速
   算出每分鐘幾滴之後，轉滾輪夾讓它真的滴那麼快。畫面不寫現在幾滴：看著滴管，每滴一下按一下，
   按幾下就知道大概多快，跟站在點滴架旁邊看著錶數是同一件事。
   滾輪停在哪裡放在工作物件 j.roller，面板整塊重畫也不會掉；按的節拍是畫面的事，不存。 */
const DRIP={max:64, near:.1, least:3, taps:9};
/** 滾輪轉到這裡，每分鐘幾滴。每一組點滴的滾輪鬆緊不一樣，所以沒辦法背位置 */
const dripRate = j => Math.round((j.roller||0)*(2.1+keyedRand('drip'+j.id+j.n)*.6));
const dripReady = j => (j.roller||0)>0;
const dripRight = j => Math.abs(dripRate(j)-j.ans)<=Math.max(DRIP.least,j.ans*DRIP.near);
const tapsOf = new WeakMap();
/** 從按的節拍算每分鐘幾滴。隔太久的不算同一輪 */
function tapRate(L){ const n=L.length; return n<4 ? null : Math.round(60000*(n-1)/(L[n-1]-L[0])); }
function dripTap(j, at){
  const L=tapsOf.get(j)||[]; if (L.length && at-L[L.length-1]>4000) L.length=0;
  L.push(at); if (L.length>DRIP.taps) L.shift(); tapsOf.set(j,L);
}
const dripSays = j => { const L=tapsOf.get(j)||[], r=tapRate(L);
  return !dripReady(j) ? '滾輪關著，沒有在滴。' : r ? `照你按的節拍，每分鐘大約 ${r} 滴。` : L.length ? `按了 ${L.length} 下，再按 ${4-L.length} 下就知道多快。` : '看著水滴，每滴一下就按一下。'; };
const dripSpeed = j => dripReady(j) ? `--drip:${(60/dripRate(j)).toFixed(3)}s` : '--drip:0s';
function dripHtml(j){
  return `<div class="mortar dripbox${dripReady(j)?' on':''}" style="${dripSpeed(j)}"><svg viewBox="0 0 90 190" class="dsvg" role="img" aria-label="點滴的滴管">
      <path d="M45 0V20" class="dl"/><path d="M34 18H56V26H34Z" class="gr"/><path d="M41 26H49L46.5 36H43.5Z" class="gr"/>
      <path d="M25 26H65V108Q65 116 57 116H33Q25 116 25 108Z" class="gb"/><path d="M26 84H64V108Q64 115 57 115H33Q26 115 26 108Z" class="gl"/>
      <path d="M45 34Q51 43 45 46.5Q39 43 45 34Z" class="dd"/><ellipse cx="45" cy="85" rx="6" ry="1.8" class="dr"/>
      <path d="M45 116V190" class="dl"/><path d="M33 136L57 130V176L33 170Z" class="gr"/><circle cx="46" cy="${(166-(j.roller||0)/DRIP.max*26).toFixed(1)}" r="8" class="dw"/></svg>
    <div class="mside"><label class="dlab" for="droll">滾輪</label><input type="range" id="droll" min="0" max="${DRIP.max}" step="1" value="${j.roller||0}" aria-label="滾輪，往右轉開">
      <div class="gbtns"><button class="sbtn" data-dr="-1">慢一點</button><button class="sbtn" data-dr="1">快一點</button></div>
      <button class="sbtn dtap" data-tap="1">每滴一下，按一下</button><p class="mstate">${dripSays(j)}</p></div></div>`;
}
/** 轉滾輪和按節拍都不整塊重畫，水滴才不會一直從頭開始 */
function bindDrip(j, changed){
  const D=$('detail'), box=D.querySelector('.dripbox'), roll=$('droll'), say=box.querySelector('.mstate');
  const show=()=>{ box.setAttribute('style',dripSpeed(j)); box.classList.toggle('on',dripReady(j)); say.textContent=dripSays(j);
    box.querySelector('.dw').setAttribute('cy',(166-(j.roller||0)/DRIP.max*26).toFixed(1)); };
  const set=v=>{ j.roller=Math.max(0,Math.min(DRIP.max,v)); roll.value=j.roller; tapsOf.delete(j); show(); changed(); };
  roll.oninput=()=>set(+roll.value);
  D.querySelectorAll('[data-dr]').forEach(b=>b.onclick=()=>set((j.roller||0)+ +b.dataset.dr));
  const tap=()=>{ if (!dripReady(j)) return; dripTap(j,performance.now()); sfx('pill'); show(); }, b=box.querySelector('[data-tap]');
  b.onpointerdown=tap; b.onclick=e=>{ if (!e.detail) tap(); };      // 手指按下去就算；鍵盤的 click 沒有 pointerdown
}
