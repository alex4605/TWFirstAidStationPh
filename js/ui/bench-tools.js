"use strict";
/* 還開著 STILL OPEN — 動手的小工具：量取（空針、量筒）、讀溫度計、床邊核對
   這幾件事以前只是等進度條。現在要你自己做一次，做得對不對由做出來的結果決定。
   狀態都放在工作物件 j 裡：面板整塊重畫也不會掉。 */

/* ---------- 量取 ----------
   拉到（倒到）哪一格就是多少，沒有數字顯示：看刻度是這件事的一部分。 */
const GAUGES=[      // 每一種量具：容量、一小格、幾小格寫一個數字
  {k:'syr',max:3,step:.1,big:5}, {k:'syr',max:10,step:.2,big:5}, {k:'syr',max:30,step:1,big:5}, {k:'syr',max:60,step:1,big:10},
  {k:'cyl',max:250,step:5,big:10}, {k:'cyl',max:500,step:5,big:10}, {k:'cyl',max:1000,step:10,big:10}];
const gaugeOf = j => GAUGES.find(g=>g.max>=j.ans*1.1) || GAUGES[GAUGES.length-1];
const gaugeAt = j => Math.max(0,parseFloat(j.num)||0);
const snapTo = (g,v) => +(Math.round(Math.max(0,Math.min(g.max,v))/g.step)*g.step).toFixed(2);
const SYR={x0:46,w:220}, CYL={y0:206,h:180};              // 刻度的起點與長度（圖上的單位）
/** 刻度線與數字 */
function ticksOf(g){
  const n=Math.round(g.max/g.step), few=g.k==='cyl'?Math.max(1,Math.round(n/50)):1; let s='';
  for (let i=0;i<=n;i+=few){ const big=i%g.big===0, mid=i%(g.big/2)===0, L=big?13:mid?9:6, v=+(i*g.step).toFixed(1);
    if (g.k==='syr'){ const x=SYR.x0+SYR.w*i/n; s+=`<path d="M${x} 20V${20+L}"/>${big?`<text x="${x}" y="71" text-anchor="middle">${v}</text>`:''}`; }
    else { const y=CYL.y0-CYL.h*i/n; s+=`<path d="M112 ${y}H${112-L*1.6}"/>${big&&v?`<text x="121" y="${y+3.5}">${v}</text>`:''}`; } }
  return s;
}
const syrPlunger = v => `<path d="M${v} 21H${v+7}V55H${v}Z" class="gp"/><path d="M${v+7} 33H${v+76}V43H${v+7}Z" class="gr"/><path d="M${v+76} 22H${v+82}V54H${v+76}Z" class="gr"/>`;
/** 液面：中間低、兩邊高。看最低的那一點 */
const cylLiquid = y => `<path d="M37 ${y-4}Q75 ${y+4} 113 ${y-4}V206H37Z" class="gl"/><path d="M37 ${y-4}Q75 ${y+4} 113 ${y-4}" class="gm"/>`;
function gaugeFill(g,v){
  if (g.k==='syr'){ const x=SYR.x0+SYR.w*v/g.max; return `<path d="M${SYR.x0} 21H${x}V55H${SYR.x0}Z" class="gl"/>${syrPlunger(x)}`; }
  return v ? cylLiquid(CYL.y0-CYL.h*v/g.max) : '';
}
function gaugeHtml(j){
  const g=gaugeOf(j), v=gaugeAt(j), syr=g.k==='syr';
  return `<div class="gauge-t ${g.k}"><svg viewBox="${syr?'0 0 360 76':'0 0 156 222'}" class="gsvg" role="slider" tabindex="0" aria-label="${syr?`${g.max} mL 空針`:`${g.max} mL 量筒`}" aria-valuemin="0" aria-valuemax="${g.max}" aria-valuenow="${v}">
      ${syr?`<path d="M4 37H34V39H4Z" class="gr"/><path d="M32 31H46V45H32Z" class="gr"/><path d="M46 19H272V57H46Z" class="gb"/><path d="M270 10H275V66H270Z" class="gr"/>`
        :`<path d="M34 12L28 8H122L116 12V208H34Z" class="gb"/><path d="M18 208H132V216H18Z" class="gr"/>`}
      <g class="gfill">${gaugeFill(g,v)}</g><g class="gt">${ticksOf(g)}</g></svg>
    <div class="gbtns"><button class="sbtn" data-ga="-${g.big}" aria-label="少一大格">−大格</button><button class="sbtn" data-ga="-1" aria-label="少一小格">−小格</button>
      <button class="sbtn" data-ga="1" aria-label="多一小格">＋小格</button><button class="sbtn" data-ga="${g.big}" aria-label="多一大格">＋大格</button></div></div>`;
}
/** 拖、按鈕、方向鍵都可以。changed：放手之後要做什麼 */
function bindGauge(j, changed){
  const D=$('detail'), svg=D.querySelector('.gsvg'); if (!svg) return;
  const g=gaugeOf(j), box=svg.getAttribute('viewBox').split(' ').map(Number);
  const set=v=>{ v=snapTo(g,v); if (String(v)===j.num) return; j.num=String(v); svg.setAttribute('aria-valuenow',v); svg.querySelector('.gfill').innerHTML=gaugeFill(g,v); changed(); };
  const at=e=>{ const r=svg.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*box[2], y=(e.clientY-r.top)/r.height*box[3];
    return g.k==='syr' ? (x-SYR.x0-3)/SYR.w*g.max : (CYL.y0-y)/CYL.h*g.max; };
  let on=false;
  svg.onpointerdown=e=>{ on=true; if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId); set(at(e)); };
  svg.onpointermove=e=>{ if (on) set(at(e)); };
  svg.onpointerup=svg.onpointercancel=()=>{ on=false; };
  svg.onkeydown=e=>{ const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:g.big,PageDown:-g.big}[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); set(gaugeAt(j)+d*g.step); };
  D.querySelectorAll('[data-ga]').forEach(b=>b.onclick=()=>set(gaugeAt(j)+(+b.dataset.ga)*g.step));
}

/* ---------- 冷藏庫的溫度計 ----------
   玻璃溫度計，一格 0.5℃。讀到多少就寫多少；差超過一格就是記錯。 */
const THERMO={lo:-2, hi:14, step:.5};
const thermoY = v => 190-(Math.max(THERMO.lo,Math.min(THERMO.hi,v))-THERMO.lo)/(THERMO.hi-THERMO.lo)*170;
const thermoRight = (wrote,real) => Math.abs(wrote-Math.max(THERMO.lo,Math.min(THERMO.hi,real)))<=THERMO.step+1e-9;
function thermoHtml(j){
  let t=''; for (let v=THERMO.lo;v<=THERMO.hi;v+=THERMO.step){ const y=thermoY(v), big=v%2===0; t+=`<path d="M42 ${y}H${big?58:v%1===0?53:49}"/>${big?`<text x="63" y="${y+4}">${v}</text>`:''}`; }
  const y=thermoY(S.fridge), w=j.wrote;
  return `<div class="thermo"><svg viewBox="0 0 96 226" role="img" aria-label="玻璃溫度計，液柱在 ${(Math.round(S.fridge*2)/2).toFixed(1)} 度附近"><rect x="8" y="4" width="80" height="218" rx="8" class="tb"/>
      <path d="M26 ${thermoY(8)}H40V${thermoY(2)}H26Z" class="tok"/><path d="M29 14Q33 8 37 14V194H29Z" class="tg"/><circle cx="33" cy="204" r="10" class="tl"/><path d="M31 ${y}H35V200H31Z" class="tl"/><g class="gt">${t}</g><text x="66" y="215">℃</text></svg>
    <div><div class="note">液柱停在哪裡就寫多少。一小格 0.5℃，綠色是 2～8℃。</div>
      <div class="twrite"><span>寫進紀錄表</span><div class="stp"><button data-th="-1" aria-label="少半度">−</button><b>${w==null?'—':w.toFixed(1)}</b><button data-th="1" aria-label="多半度">＋</button></div><span>℃</span></div></div></div>`;
}
function bindThermo(j){
  $('detail').querySelectorAll('[data-th]').forEach(b=>b.onclick=()=>{ j.wrote=Math.max(THERMO.lo,Math.min(THERMO.hi,(j.wrote==null?5:j.wrote)+b.dataset.th*THERMO.step)); dirty.detail=true; uiClock=-1e9; flushUI(); });
}

/* ---------- 床邊核對 ----------
   左邊是病人手圈與給藥單，右邊是你配出來的藥袋。大約三次有一次，其中一行對不上。
   對不上的那一行是用這一站別的病人、別的藥換上去的，跟著單號走，不動到主亂數。 */
function bedCheck(j){
  if (j.chk) return j.chk;
  const s=j.src, r=k=>keyedRand('bed'+j.n+k), row={who:['病人',s.pat.nm], drug:['藥名',s.drug.n], dose:['用法',s.dose]};
  const bag={who:row.who[1], drug:row.drug[1], dose:row.dose[1]}, bad=r('?')<.36 ? ['who','drug','dose'][Math.floor(r('which')*3)] : null;
  const one=(L,k)=>L[Math.floor(r(k)*L.length)];
  if (bad==='who') bag.who=one(PATIENTS.filter(p=>p.id!==s.pat.id),'p').nm;
  if (bad==='drug') bag.drug=one(DRUGS.filter(d=>d.id!==s.drug.id && d.f===s.drug.f),'d').n;
  if (bad==='dose') bag.dose=one(S.jobs.filter(x=>x.kind==='rx'&&x.dose&&x.dose!==s.dose).map(x=>x.dose).concat(['用法另見醫囑單']),'u');
  return j.chk={row,bag,bad};
}
function bedHtml(j){
  const c=bedCheck(j);
  return `<div class="bedcmp"><div><h3>手圈與給藥單</h3>${Object.entries(c.row).map(([,[n,v]])=>`<p><small>${n}</small>${v}</p>`).join('')}</div>
    <div><h3>你配的藥袋</h3>${Object.entries(c.row).map(([k,[n]])=>`<p><small>${n}</small>${c.bag[k]}</p>`).join('')}</div></div>
    <div class="acts">${[['ok','三樣都對得上，可以給'],['who','病人對不上，先不要給'],['drug','藥名對不上，先不要給'],['dose','用法對不上，先不要給']].map(([k,t])=>
      `<button class="act" data-bed="${k}"><span class="an">${t}</span><span class="ac">${T.bed} 分</span></button>`).join('')}</div>`;
}
