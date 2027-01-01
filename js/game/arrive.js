"use strict";
/* 還開著 STILL OPEN — 走進站裡來的人（js/data/arrivals.js）：什麼時候來、來的是誰、什麼時候走
   只是看得到的事，不產生工作。用 keyedRand，不抽主亂數：多這一件事，同一個種子的班還是同一班。 */
/** 現在這一站可能會走進來的人 */
const arrivePool=()=>{ const t=Math.max(0,postNow().t); return S.peace?[]:COME_IN.filter(a=>t>=a.near[0]&&t<=a.near[1]&&(!a.hit||S.strikes)); };
function tickArrive(dt){
  const A=S.arrive=S.arrive||{n:0, left:12+14*keyedRand('arr'+DAY), seen:[], now:null};
  A.left-=dt; if (A.left>0) return;
  const r=k=>keyedRand('arr'+DAY+A.n+k);
  if (A.now){ A.now=null; A.left=(22+30*r('gap'))*(frontGo('in')||S.strikes?.7:1); return; }
  A.n++; let L=arrivePool(); const fresh=L.filter(a=>!A.seen.includes(a.id)); if (fresh.length) L=fresh; if (!L.length){ A.left=40; return; }
  const w=a=>a.w*(a.go&&frontGo(a.go)?2.5:1)*(a.hit?2:1); let x=r('who')*L.reduce((n,a)=>n+w(a),0); const a=L.find(q=>(x-=w(q))<0)||L[0];
  A.now=a.id; A.seen.push(a.id); A.left=a.stay; if (!(S.gate&&S.gate.up)) narrate(a.t,6400);
}
