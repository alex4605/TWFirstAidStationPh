"use strict";
/* 還開著 STILL OPEN — 載入畫面與進度條
   第一支載入。前半段看程式載了幾支，後半段看急救站蓋到哪裡（scene3d.js 的 BUILD3D）。
   有檔案沒載到、或開站時出錯，也寫在這裡，不會只剩一片黑。 */
const BOOT={at:0, on:false, over:false, share:.45};
const bootEl=id=>document.getElementById(id);
/** 進度只往前，不往回。txt：現在在做什麼 */
function bootSet(p,txt){
  if (BOOT.over) return; BOOT.at=Math.max(BOOT.at,Math.min(1,p));
  const n=Math.round(BOOT.at*100), b=bootEl('bootbar'); if (!b) return;
  b.setAttribute('aria-valuenow',String(n)); bootEl('bootfill').style.transform=`scaleX(${BOOT.at.toFixed(3)})`; bootEl('bootpct').textContent=n+'%';
  if (txt) bootEl('boottxt').textContent=txt;
}
/** 站蓋好了：淡出，再拿掉 */
function bootEnd(){
  if (BOOT.over) return; bootSet(1,'可以開門了'); BOOT.over=true; BOOT.ms=performance.now();
  const el=bootEl('boot'); if (!el) return; el.classList.add('gone'); setTimeout(()=>el.remove(),420);
}
/** 開不起來：說清楚，給一顆重新整理的按鈕 */
function bootFail(why){
  if (BOOT.over) return; const el=bootEl('boot'); if (!el) return;
  el.classList.add('fail'); bootEl('boottxt').textContent=why; const b=bootEl('bootre'); b.hidden=false; b.onclick=()=>location.reload();
}
(function bootTick(){                                  // 程式一支一支載進來的時候
  if (BOOT.on||BOOT.over||!document.scripts) return;
  bootSet(document.scripts.length/(+bootEl('boot').dataset.n||1)*BOOT.share); setTimeout(bootTick,70);
})();
window.addEventListener('load',()=>{ if (!BOOT.on) bootFail('有檔案沒有載到，站開不起來。請確認網路，再重新整理一次。'); });
