"use strict";
/* 還開著 STILL OPEN — 電子秤分裝
   放空盒、歸零、一杓一杓挖到要的重量。螢幕只會顯示秤上全部的重量，扣掉歸零的時候記住的那個數；
   忘了歸零，看起來夠了，其實少了一個盒子的重量。每一杓不會剛剛好一樣多。
   狀態放在工作物件 j.scale，j.num 是盒子裡真正有多少。 */
/** 大杓、小杓、刀尖，大概幾公克：東西越輕，杓子越小 */
const SCOOP = j => j.ans>=15 ? [5,1,.3] : [1,.4,.1];
const scaleOf = j => j.scale || (j.scale={jar:false, tare:0, w:0, n:0});
const jarG = j => j.ans>=15 ? 12+Math.round(keyedRand('jar'+j.id+j.n)*60)/10 : 2+Math.round(keyedRand('jar'+j.id+j.n)*15)/10;      // 空盒或紙杯
const g1 = v => Math.round(v*10)/10;
const scaleShows = j => { const s=scaleOf(j); return g1((s.jar?jarG(j):0)+s.w-s.tare); };
/** 盒子裡的量不對，可是螢幕上的數字是對的：沒有歸零 */
const tareOff = j => { const v=j.scale?scaleShows(j):null; return !!j.scale && v>=j.lo && v<=j.hi && (j.scale.w<j.lo||j.scale.w>j.hi); };
const scaleTodo = j => !j.scale||!j.scale.jar ? '還沒放空盒' : j.scale.w<=0 ? '盒子還是空的' : '';
function scaleDo(j, a){
  const s=scaleOf(j);
  if (a==='jar'){ if (s.jar) return; s.jar=true; }
  else if (a==='tare') s.tare=g1((s.jar?jarG(j):0)+s.w);
  else { if (!s.jar) return; const v=Math.max(.1,g1(SCOOP(j)[+a[1]]*(.85+keyedRand('sc'+j.id+j.n+'.'+s.n++)*.3))); s.w=Math.max(0,g1(s.w+(a[0]==='+'?v:-v))); }
  j.num=s.w>0?String(s.w):'';
}
const scaleSays = j => { const s=scaleOf(j); return !s.jar ? '秤上還沒有東西。' : s.w<=0 ? '空的盒子放上去了，看一下螢幕。' : '看螢幕，差不多了就換小一點的杓子。'; };
function scaleHtml(j){
  const s=scaleOf(j), sc=SCOOP(j), names=['大杓','小杓','刀尖'], full=Math.min(1,s.w/(j.ans*1.25)), h=26*full, off=s.jar?'':'disabled';
  return `<div class="mortar scalebox"><svg viewBox="0 0 180 150" class="ssvg" role="img" aria-label="電子秤，螢幕顯示 ${scaleShows(j).toFixed(1)} 公克">
      <path d="M22 84H158L166 138Q166 142 162 142H18Q14 142 14 138Z" class="sb"/><rect x="30" y="76" width="120" height="8" rx="3" class="sp"/><rect x="86" y="70" width="8" height="8" class="sp"/>
      ${s.jar?`<path d="M56 34H124L119 74H61Z" class="gb"/>${s.w>0?`<path d="M${61-h*.125} ${74-h}Q90 ${68-h} ${119+h*.125} ${74-h}L119 74H61Z" class="so"/>`:''}`:''}
      <rect x="48" y="98" width="84" height="28" rx="3" class="sd"/><text x="126" y="119" text-anchor="end" class="lcd">${scaleShows(j).toFixed(1)} g</text></svg>
    <div class="mside"><div class="gbtns"><button class="sbtn" data-wt="jar" ${s.jar?'disabled':''}>放空盒</button><button class="sbtn" data-wt="tare">歸零</button></div>
      <div class="gbtns">${sc.map((v,i)=>`<button class="sbtn" data-wt="+${i}" ${off}>＋${names[i]}</button>`).join('')}</div>
      <div class="gbtns">${sc.map((v,i)=>`<button class="sbtn" data-wt="-${i}" ${off||(s.w>0?'':'disabled')}>−${names[i]}</button>`).join('')}</div>
      <p class="mstate">${scaleSays(j)}</p></div></div>`;
}
function bindScale(j){
  $('detail').querySelectorAll('[data-wt]').forEach(b=>b.onclick=()=>{ scaleDo(j,b.dataset.wt); sfx('pill'); dirty.detail=true; uiClock=-1e9; flushUI(); });
}
