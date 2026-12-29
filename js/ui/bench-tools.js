"use strict";
/* 還開著 STILL OPEN — 動手的小工具：量取（空針、量筒）、敲氣泡、研缽磨粉、分餐包、讀溫度計、床邊核對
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
function gaugeFill(g,v,j){
  if (g.k==='syr'){ const x=SYR.x0+SYR.w*v/g.max; return `<path d="M${SYR.x0} 21H${x}V55H${SYR.x0}Z" class="gl"/>${airBubs(j,x)}${syrPlunger(x)}`; }
  return v ? cylLiquid(CYL.y0-CYL.h*v/g.max) : '';
}
function gaugeHtml(j){
  const g=gaugeOf(j), v=gaugeAt(j), syr=g.k==='syr';
  return `<div class="gauge-t ${g.k}"><svg viewBox="${syr?'0 0 360 76':'0 0 156 222'}" class="gsvg" role="slider" tabindex="0" aria-label="${syr?`${g.max} mL 空針`:`${g.max} mL 量筒`}" aria-valuemin="0" aria-valuemax="${g.max}" aria-valuenow="${v}">
      ${syr?`<path d="M4 37H34V39H4Z" class="gr"/><path d="M32 31H46V45H32Z" class="gr"/><path d="M46 19H272V57H46Z" class="gb"/><path d="M270 10H275V66H270Z" class="gr"/>`
        :`<path d="M34 12L28 8H122L116 12V208H34Z" class="gb"/><path d="M18 208H132V216H18Z" class="gr"/>`}
      <g class="gfill">${gaugeFill(g,v,j)}</g><g class="gt">${ticksOf(g)}</g></svg>
    <div class="gbtns"><button class="sbtn" data-ga="-${g.big}" aria-label="少一大格">−大格</button><button class="sbtn" data-ga="-1" aria-label="少一小格">−小格</button>
      <button class="sbtn" data-ga="1" aria-label="多一小格">＋小格</button><button class="sbtn" data-ga="${g.big}" aria-label="多一大格">＋大格</button></div>${airHtml(j)}</div>`;
}
/* 敲氣泡：抽上來的藥裡會有幾顆氣泡，占掉的地方就是少掉的藥。
   彈針筒讓氣泡浮到針頭那一端，推掉，再拉回刻度。沒有做也可以往下走，拿到的人會發現少了。 */
const AIR={n:4, steps:2};
const airLeft = j => !!j.air && !j.purged;
const airTap = j => { if (!airLeft(j) || (j.floated||0)>=AIR.n) return false; j.floated=(j.floated||0)+1; return true; };
function airPush(j){ if (!airLeft(j) || (j.floated||0)<AIR.n) return; const g=gaugeOf(j); j.purged=true; j.num=String(snapTo(g,gaugeAt(j)-AIR.steps*g.step)); }
function airBubs(j,x){
  if (!j || !airLeft(j) || !gaugeAt(j)) return '';
  const w=Math.max(4,x-SYR.x0), up=j.floated||0, q=k=>keyedRand('air'+j.id+k);
  return Array.from({length:AIR.n},(_,i)=>{ const a=i<up, r=2.6+q('r'+i)*2.2;
    return `<circle class="bub" cx="${(a?SYR.x0+4+(i%2)*4:SYR.x0+w*(.3+.6*q('x'+i))).toFixed(1)}" cy="${(a?30+i*5:27+q('y'+i)*22).toFixed(1)}" r="${Math.min(r,w/3).toFixed(1)}"/>`; }).join('');
}
const airSays = j => j.purged ? '空氣推掉了。看一下刻度，不夠再拉回來。' : !gaugeAt(j) ? '先把藥抽上來。' : (j.floated||0)>=AIR.n ? '氣泡都浮到針頭那一端了。' : j.floated ? '還有氣泡黏在旁邊。' : '針頭朝上看一下，裡面有沒有氣泡。';
const airHtml = j => j.air ? `<div class="gbtns air"><button class="sbtn" data-air="tap">彈一彈針筒</button><button class="sbtn" data-air="push">把空氣推掉</button><p class="mstate">${airSays(j)}</p></div>` : '';
/** 按鈕能不能按、底下那句話，跟著現在的樣子走 */
function airShow(j){
  const box=$('detail').querySelector('.air'); if (!box) return;
  const f=j.floated||0, has=airLeft(j)&&gaugeAt(j)>0;
  box.querySelector('[data-air="tap"]').disabled=!has||f>=AIR.n; box.querySelector('[data-air="push"]').disabled=!has||f<AIR.n; box.querySelector('.mstate').textContent=airSays(j);
}
/** 拖、按鈕、方向鍵都可以。changed：放手之後要做什麼 */
function bindGauge(j, changed){
  const D=$('detail'), svg=D.querySelector('.gsvg'); if (!svg) return;
  const g=gaugeOf(j), box=svg.getAttribute('viewBox').split(' ').map(Number);
  const set=v=>{ v=snapTo(g,v); if (String(v)===j.num) return; j.num=String(v); svg.setAttribute('aria-valuenow',v); svg.querySelector('.gfill').innerHTML=gaugeFill(g,v,j); airShow(j); changed(); };
  const at=e=>{ const r=svg.getBoundingClientRect(), x=(e.clientX-r.left)/r.width*box[2], y=(e.clientY-r.top)/r.height*box[3];
    return g.k==='syr' ? (x-SYR.x0-3)/SYR.w*g.max : (CYL.y0-y)/CYL.h*g.max; };
  const again=()=>{ const v=gaugeAt(j); svg.setAttribute('aria-valuenow',v); svg.querySelector('.gfill').innerHTML=gaugeFill(g,v,j); airShow(j); changed(); };
  D.querySelectorAll('[data-air]').forEach(b=>b.onclick=()=>{ if (b.dataset.air==='tap') airTap(j); else airPush(j); sfx('pill'); again(); });
  airShow(j);
  let on=false;
  svg.onpointerdown=e=>{ on=true; if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId); set(at(e)); };
  svg.onpointermove=e=>{ if (on) set(at(e)); };
  svg.onpointerup=svg.onpointercancel=()=>{ on=false; };
  svg.onkeydown=e=>{ const d={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:g.big,PageDown:-g.big}[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); set(gaugeAt(j)+d*g.step); };
  D.querySelectorAll('[data-ga]').forEach(b=>b.onclick=()=>set(gaugeAt(j)+(+b.dataset.ga)*g.step));
}

/* ---------- 研缽 ----------
   先放幾顆，再拿杵在缽裡繞圈，磨到沒有顆粒。加減顆數要重新磨。 */
const MORTAR_MAX=12;
function mortarFill(j){
  const n=mixNum(j)||0, g=Math.min(100,j.grind||0)/100, q=k=>keyedRand('mt'+j.id+k);
  const bits=Array.from({length:n},(_,i)=>{ const x=78+q('x'+i)*84, y=92+q('y'+i)*18;      // 越磨越碎：一顆變成幾塊，越來越小
    return g<.05 ? `<ellipse cx="${x}" cy="${y}" rx="9" ry="5.5" class="mp"/>`
      : g>=1 ? '' : Array.from({length:4},(_,k)=>`<circle cx="${x+(q('a'+i+k)-.5)*(16+g*26)}" cy="${y+(q('b'+i+k)-.5)*9}" r="${(5*(1-g)+.8).toFixed(1)}" class="mp"/>`).join(''); }).join('');
  return `${n&&g>0?`<path d="M${120-34-n*3.4} 112Q120 ${112-g*(8+n*2.4)} ${120+34+n*3.4} 112Q120 124 ${120-34-n*3.4} 112Z" class="mp" opacity="${(.25+g*.75).toFixed(2)}"/>`:''}${bits}`;
}
const pestle=(x,y)=>`<g transform="translate(${x} ${y}) rotate(22)"><rect x="-6" y="-92" width="12" height="84" rx="6" class="mw"/><ellipse cx="0" cy="-6" rx="13" ry="9" class="mw"/></g>`;
function mortarHtml(j){
  const n=mixNum(j)||0, g=Math.round(Math.min(100,j.grind||0));
  return `<div class="mortar"><svg viewBox="0 0 240 160" class="msvg" role="img" aria-label="研缽，裡面有 ${n} 顆，磨了 ${g}%"><path d="M46 60H194Q192 132 150 140H90Q48 132 46 60Z" class="mb"/><ellipse cx="120" cy="60" rx="74" ry="13" class="mi"/><path d="M58 62Q62 126 120 126T182 62Z" class="mi"/>
      <g class="mfill">${mortarFill(j)}</g><g class="mpes">${pestle(150,104)}</g><path d="M80 140H160L168 152H72Z" class="mb"/></svg>
    <div class="mside"><div class="stp"><button data-mt="-1" aria-label="拿出 1 顆">−</button><b>${n}</b><button data-mt="1" aria-label="放進 1 顆">＋</button></div><span>顆</span>
      <button class="sbtn" data-mt="g" ${n&&g<100?'':'disabled'}>磨幾圈</button><p class="mstate">${mortarSays(j)}</p></div></div>`;
}
const mortarSays = j => !mixNum(j)?'先放藥，再按住研缽繞圈。':(j.grind||0)>=100?'磨細了，沒有顆粒。':(j.grind||0)>50?'還摸得到顆粒。':(j.grind||0)>0?'還很粗，繼續磨。':'按住研缽繞圈，把藥磨碎。';
function bindMortar(j, changed){
  const D=$('detail'), svg=D.querySelector('.msvg'), redraw=()=>{ dirty.detail=true; uiClock=-1e9; flushUI(); };
  const grind=v=>{ const was=j.grind||0; if (!mixNum(j)||was>=100) return; j.grind=Math.min(100,was+v); svg.querySelector('.mfill').innerHTML=mortarFill(j); D.querySelector('.mstate').textContent=mortarSays(j); changed(); if (j.grind>=100){ sfx('pill'); D.querySelector('[data-mt="g"]').disabled=true; } };
  D.querySelectorAll('[data-mt]').forEach(b=>b.onclick=()=>{ if (b.dataset.mt==='g') return grind(25);
    const n=Math.max(0,Math.min(MORTAR_MAX,(mixNum(j)||0)+ +b.dataset.mt)); j.num=n?String(n):''; j.grind=0; sfx('pill'); redraw(); });
  let last=null;
  svg.onpointerdown=e=>{ last=[e.clientX,e.clientY]; if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId); };
  svg.onpointermove=e=>{ if (!last) return; const r=svg.getBoundingClientRect(), k=240/r.width, x=(e.clientX-r.left)*k, y=(e.clientY-r.top)*k;
    const step=Math.hypot(e.clientX-last[0],e.clientY-last[1])*k; last=[e.clientX,e.clientY];
    svg.querySelector('.mpes').innerHTML=pestle(Math.max(76,Math.min(164,x)),Math.max(84,Math.min(118,y)));
    if (x>40&&x<200&&y>50) grind(step/11); };
  svg.onpointerup=svg.onpointercancel=()=>{ last=null; };
}

/* ---------- 泡乾粉懸液 ----------
   敲鬆、加水、搖勻、補到線。粉塊散開以後水位會退一點，所以一次加到線的人，搖完還要再補。
   水加進去就拿不出來；超過線，藥就太淡了。 */
const SUSP={clump:4, sink:10, max:130};
const suspOf = j => j.bot || (j.bot={w:0, loose:false, clump:SUSP.clump, still:false});
const suspReady = j => { const b=suspOf(j); return b.w>0 && !b.clump && !b.still; };
const suspRight = j => suspReady(j) && j.bot.w===j.line;
const suspSays = j => { const b=suspOf(j);
  return !b.w ? b.loose?'粉鬆了。先加一半的水。':'粉結在瓶底。先敲鬆，再加水。'
    : b.still ? '剛加了水，要搖一搖。' : b.clump ? '還有粉塊，再搖。' : b.w<j.line ? '搖勻了。泡泡退掉，水位還沒到線。' : b.w>j.line ? '搖勻了。水位超過線了。' : '搖勻了，剛好到線。'; };
function suspArt(j){
  const b=suspOf(j), y=v=>172-v*1.1, q=k=>keyedRand('sp'+j.id+k), mix=b.w&&!b.still;
  const powder=b.w ? Array.from({length:b.clump*3},(_,i)=>`<circle cx="${42+q('x'+i)*56}" cy="${b.still?168-q('y'+i)*12:168-q('y'+i)*Math.min(100,b.w)}" r="${3+q('r'+i)*3}" class="mp"/>`).join('')
    : b.loose ? '<path d="M34 172V160Q52 150 70 156T106 158V172Z" class="mp"/>' : '<path d="M34 172V152L48 148L62 153L80 147L94 152L106 149V172Z" class="mp"/><path d="M50 150L56 172M82 148L78 172" stroke="#bdb7a6"/>';
  return `<path d="M54 8H86V30Q108 36 108 56V166Q108 176 98 176H42Q32 176 32 166V56Q32 36 54 30Z" class="gb"/>${b.w?`<path d="M34 ${y(b.w)}H106V166Q106 174 98 174H42Q34 174 34 166Z" fill="#f0b9a6" opacity="${mix?.95:.4}"/>${mix?`<path d="M36 ${y(b.w)}q6 -7 12 0t12 0t12 0t12 0t12 0t10 0" class="spf"/>`:''}`:''}${powder}
    <path d="M26 ${y(j.line)}H114" class="spl"/><text x="118" y="${y(j.line)+4}">到這裡</text>`;
}
function suspHtml(j){
  const b=suspOf(j), full=b.w>=SUSP.max;
  return `<div class="mortar susp"><svg viewBox="0 0 160 182" class="ssvg" role="img" aria-label="乾粉瓶。${suspSays(j)}">${suspArt(j)}</svg>
    <div class="mside"><button class="sbtn" data-sp="tap" ${b.w||b.loose?'disabled':''}>敲鬆瓶底</button>
      <div class="gbtns"><button class="sbtn" data-sp="50" ${full?'disabled':''}>加水 半瓶</button><button class="sbtn" data-sp="10" ${full?'disabled':''}>加水 一點</button></div>
      <button class="sbtn" data-sp="shake" ${b.w&&(b.still||b.clump)?'':'disabled'}>蓋緊，搖一搖</button><p class="mstate">${suspSays(j)}</p></div></div>`;
}
function bindSusp(j){
  const D=$('detail'), b=suspOf(j);
  D.querySelectorAll('[data-sp]').forEach(e=>e.onclick=()=>{ const k=e.dataset.sp;
    if (k==='tap'){ b.loose=true; sfx('pill'); }
    else if (k==='shake'){ const had=b.clump;      // 半瓶水最好搖開；敲鬆過的也比較快
      b.clump=Math.max(0,b.clump-(b.loose?2:1)*(b.w<=j.line*.8?2:1)); b.still=false; if (had&&!b.clump) b.w-=SUSP.sink; sfx('back'); }
    else { b.w=Math.min(SUSP.max,b.w+ +k); b.still=true; sfx('back'); }
    dirty.detail=true; uiClock=-1e9; flushUI(); });
}

/* ---------- 餐包 ----------
   一列一種藥、一欄一個時段，每一格自己放。核對的是每一格，不是總數。 */
const bagsFill = j => j.fill || (j.fill=j.bags.items.map(()=>j.bags.names.map(()=>0)));
const bagsRight = j => !!j.fill && j.bags.items.every((x,i)=>x.at.every((n,k)=>j.fill[i][k]===n));
const bagsText = (b,fill) => b.names.map((t,k)=>`${t} ${b.items.map((x,i)=>[x.n,fill?fill[i][k]:x.at[k]]).filter(([,n])=>n).map(([n,q])=>`${n} ${q} 顆`).join('＋')||'空的'}`).join('，');
function bagsHtml(j){
  const F=bagsFill(j), b=j.bags;
  return `<div class="bags" style="--n:${b.names.length}"><span></span>${b.names.map(t=>`<h3>${t}</h3>`).join('')}${b.items.map((x,i)=>`<div class="bgn">${pillOf(pillLook(x.look||x.n))}<b>${x.n}</b></div>${b.names.map((t,k)=>`<div class="bgc">
      <button class="bgp" data-bg1="${i},${k},1" aria-label="${x.n} ${t}放 1 顆">${times(F[i][k],()=>pillOf(pillLook(x.look||x.n)))||'<small>放 1 顆</small>'}</button>
      <button class="bgm" data-bg1="${i},${k},-1" ${F[i][k]?'':'disabled'} aria-label="${x.n} ${t}拿掉 1 顆">− ${F[i][k]}</button></div>`).join('')}`).join('')}</div>`;
}
function bindBags(j){
  $('detail').querySelectorAll('[data-bg1]').forEach(e=>e.onclick=()=>{ const [i,k,v]=e.dataset.bg1.split(',').map(Number), F=bagsFill(j);
    F[i][k]=Math.max(0,Math.min(6,F[i][k]+v)); const n=F.flat().reduce((a,x)=>a+x,0)*j.bags.days; j.num=n?String(n):''; sfx(v>0?'pill':'back'); dirty.detail=true; uiClock=-1e9; flushUI(); });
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
