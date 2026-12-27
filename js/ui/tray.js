"use strict";
/* 還開著 STILL OPEN — 數藥台：藥品包裝的圖、數藥盤、剪藥排、取針劑 */
/* 包裝的圖：每一種畫一次，要用幾個就引用幾次。--tint 是標籤的顏色（跟品項走） */
const ART={
  amp:   ['0 0 22 60', `<path d="M9 2.5Q11 .6 13 2.5L13.4 14Q13.6 17 12.6 18.6L12.6 20Q19.5 22 19.5 28V55Q19.5 58.5 16 58.5H6Q2.5 58.5 2.5 55V28Q2.5 22 9.4 20V18.6Q8.4 17 8.6 14Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".7"/>
          <path d="M3.4 31H18.6V55Q18.6 57.6 16 57.6H6Q3.4 57.6 3.4 55Z" fill="#bfe0e6" opacity=".55"/><rect x="8.8" y="18" width="4.4" height="1.7" fill="#d8693f"/>
          <rect x="2.5" y="34" width="17" height="15" style="fill:var(--tint)"/><path d="M5 38H17M5 41.5H14M5 45H16" stroke="#3b4246" stroke-width="1" opacity=".65"/><path d="M5 24V55" stroke="#fff" stroke-width="1.3" opacity=".55"/>`],
  big:   ['0 0 30 60', `<path d="M12.6 2.5Q15 .6 17.4 2.5L18 11Q18.2 14 17 15.6V17Q27.5 19 27.5 26V55Q27.5 58.5 24 58.5H6Q2.5 58.5 2.5 55V26Q2.5 19 13 17V15.6Q11.8 14 12 11Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".7"/>
          <path d="M3.4 25H26.6V55Q26.6 57.6 24 57.6H6Q3.4 57.6 3.4 55Z" fill="#bfe0e6" opacity=".55"/><rect x="12.4" y="15" width="5.2" height="1.7" fill="#d8693f"/>
          <rect x="2.5" y="31" width="25" height="18" style="fill:var(--tint)"/><path d="M6 35.5H24M6 39.5H20M6 43.5H22" stroke="#3b4246" stroke-width="1" opacity=".65"/><path d="M5.4 23V55" stroke="#fff" stroke-width="1.5" opacity=".55"/>`],
  powder:['0 0 30 48', `<rect x="7" y="1.5" width="16" height="5" rx="1.4" fill="#c9843e"/><rect x="6.4" y="6" width="17.2" height="6" rx="1" fill="url(#gMetal)"/><path d="M9 12H21V14.5Q27.5 16 27.5 21V43Q27.5 46.5 24 46.5H6Q2.5 46.5 2.5 43V21Q2.5 16 9 14.5Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".7"/>
          <path d="M3.3 39Q9 36.5 15 38.4T26.7 38V43Q26.7 45.7 24 45.7H6Q3.3 45.7 3.3 43Z" fill="#f4f1e8"/><rect x="2.5" y="21.5" width="25" height="14" style="fill:var(--tint)"/><path d="M6 25H23M6 28.4H19M6 31.8H21" stroke="#3b4246" stroke-width="1" opacity=".65"/>`],
  vial:  ['0 0 30 48', `<rect x="7" y="1.5" width="16" height="5" rx="1.4" fill="#5f93ad"/><rect x="6.4" y="6" width="17.2" height="6" rx="1" fill="url(#gMetal)"/><path d="M9 12H21V14.5Q27.5 16 27.5 21V43Q27.5 46.5 24 46.5H6Q2.5 46.5 2.5 43V21Q2.5 16 9 14.5Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".7"/>
          <path d="M3.3 19H26.7V43Q26.7 45.7 24 45.7H6Q3.3 45.7 3.3 43Z" fill="#cfe6ea" opacity=".7"/><rect x="2.5" y="23" width="25" height="15" style="fill:var(--tint)"/><path d="M6 26.5H23M6 30H19M6 33.5H21" stroke="#3b4246" stroke-width="1" opacity=".65"/>`],
  neb:   ['0 0 22 60', `<path d="M4 1.5H18L16.4 12H5.6Z" fill="#dfeef0" stroke="#7d9aa1" stroke-width=".7"/><rect x="9" y="12" width="4" height="4" fill="#a9c4ca"/><path d="M7.5 16H14.5Q19 18.5 19 24V54Q19 58.5 14.5 58.5H7.5Q3 58.5 3 54V24Q3 18.5 7.5 16Z" fill="url(#gPlastic)" stroke="#7d9aa1" stroke-width=".7"/><rect x="5" y="30" width="12" height="17" rx="1" style="fill:var(--tint)"/><path d="M7 34H15M7 38H13M7 42H14" stroke="#3b4246" stroke-width=".9" opacity=".6"/>`],
  bag:   ['0 0 40 64', `<path d="M6 2H34Q37.5 2 37.5 6V46Q37.5 53 31 55H9Q2.5 53 2.5 46V6Q2.5 2 6 2Z" fill="url(#gPlastic)" stroke="#7d9aa1" stroke-width=".8"/><circle cx="20" cy="6.2" r="2" fill="#20282b"/><path d="M4 15H36V46Q36 51.6 30.6 53.6H9.4Q4 51.6 4 46Z" fill="#c4e1e7" opacity=".6"/>
          <rect x="8" y="18" width="24" height="22" rx="1" style="fill:var(--tint)" opacity=".9"/><path d="M11 22.5H29M11 27H25M11 31.5H28M11 36H22" stroke="#3b4246" stroke-width="1.1" opacity=".65"/><rect x="12" y="55" width="4.6" height="7" rx="1" fill="#d8d4c4"/><rect x="23.4" y="55" width="4.6" height="7" rx="1" fill="#5f93ad"/>`],
  sachet:['0 0 36 46', `<path d="M2 2H34V44H2Z" fill="url(#gFoil)" stroke="#8c9698" stroke-width=".7"/><path d="M2 6H34M2 40H34" stroke="#8c9698" stroke-width=".9" stroke-dasharray="1.6 1.2"/><rect x="5" y="10" width="26" height="26" style="fill:var(--tint)"/><path d="M18 14Q24 21.5 24 25.6A6 6 0 0 1 12 25.6Q12 21.5 18 14Z" fill="#5f93ad"/><path d="M34 4L31 6L34 8Z" fill="#20282b"/>`],
  syrup: ['0 0 32 60', `<rect x="9.5" y="1.5" width="13" height="9" rx="1.4" fill="#e8e4d8" stroke="#a7a294" stroke-width=".6"/><path d="M12 2V10M15 2V10M18 2V10M21 2V10" stroke="#a7a294" stroke-width=".6"/><path d="M11 10.5H21V14Q29 16.5 29 23V54Q29 58.5 25 58.5H7Q3 58.5 3 54V23Q3 16.5 11 14Z" fill="url(#gBrown)" stroke="#4a2c16" stroke-width=".7"/><rect x="3" y="26" width="26" height="24" style="fill:var(--tint)"/><path d="M7 31H25M7 35.5H21M7 40H24M7 44.5H18" stroke="#3b4246" stroke-width="1.1" opacity=".65"/>`],
  tub:   ['0 0 44 40', `<rect x="2" y="2" width="40" height="10" rx="2" fill="#e8e4d8" stroke="#a7a294" stroke-width=".7"/><path d="M4 12H40V34Q40 38 36 38H8Q4 38 4 34Z" fill="#d9d6cc" stroke="#a7a294" stroke-width=".7"/><rect x="4" y="16" width="36" height="15" style="fill:var(--tint)"/><path d="M9 20H34M9 24H28M9 28H31" stroke="#3b4246" stroke-width="1.1" opacity=".65"/>`],
  jar:   ['0 0 44 62', `<rect x="7" y="1.5" width="30" height="11" rx="2" fill="#e8e4d8" stroke="#a7a294" stroke-width=".7"/><path d="M11 2V12M15 2V12M19 2V12M23 2V12M27 2V12M31 2V12" stroke="#b8b3a4" stroke-width=".8"/><path d="M8 12.5H36Q42 15 42 21V56Q42 60.5 37.5 60.5H6.5Q2 60.5 2 56V21Q2 15 8 12.5Z" fill="#e9e7df" stroke="#a7a294" stroke-width=".7"/><rect x="2" y="24" width="40" height="26" style="fill:var(--tint)"/><path d="M7 29.5H36M7 34.5H30M7 39.5H34M7 44.5H25" stroke="#3b4246" stroke-width="1.3" opacity=".65"/>`],
  spatula:['0 0 64 14', `<path d="M1 3Q1 1 3 1H24L28 5H61Q63.4 5 63.4 7T61 9H28L24 13H3Q1 13 1 11Z" fill="url(#gMetal)" stroke="#5c6668" stroke-width=".6"/>`],
};
/* 藥片的外形：示意用，只分劑型，不代表哪一家廠牌（Glimepiride 是作者照實物指定的：綠色長條錠，圓邊，中間有刻痕）。[外形, 顏色, 膠囊另一半的顏色] */
const PILL={
  caplet:['0 0 11 24', '<rect x=".6" y=".6" width="9.8" height="22.8" rx="4.9" class="pb"/><path d="M2 12H9" class="pl"/>'],
  rhomb: ['0 0 13 25', '<path d="M6.5 .7Q8.4 .7 9.4 3L12 10Q12.8 12.5 12 15L9.4 22Q8.4 24.3 6.5 24.3T3.6 22L1 15Q.2 12.5 1 10L3.6 3Q4.6 .7 6.5 .7Z" class="pb"/><path d="M6.5 3.4L9.8 12.5L6.5 21.6L3.2 12.5Z" class="pe"/>'],
  cap:   ['0 0 10 25', '<path d="M.7 13V19.8Q.7 24.3 5 24.3T9.3 19.8V13Z" class="pb"/><path d="M.3 5.2Q.3 .6 5 .6T9.7 5.2V14H.3Z" class="p2"/><path d="M2.6 4.5V20.5" class="ph"/>'],
  oval:  ['0 0 14 21', '<ellipse cx="7" cy="10.5" rx="6.4" ry="9.9" class="pb"/><path d="M1.6 10.5H12.4" class="pl"/>'],
  round: ['0 0 17 17', '<circle cx="8.5" cy="8.5" r="7.9" class="pb"/><path d="M1.4 8.5H15.6" class="pl"/><circle cx="8.5" cy="8.5" r="6" class="pe"/>'],
  coat:  ['0 0 17 17', '<circle cx="8.5" cy="8.5" r="7.9" class="pb"/><ellipse cx="6.4" cy="5.4" rx="3" ry="1.9" fill="#fff" opacity=".5"/>'],
  tiny:  ['0 0 11 11', '<circle cx="5.5" cy="5.5" r="4.9" class="pb"/><path d="M1.2 5.5H9.8" class="pl"/>'],
  hex:   ['0 0 17 16', '<path d="M4.7 .7H12.3L16.3 8L12.3 15.3H4.7L.7 8Z" class="pb"/><path d="M2.4 8H14.6" class="pl"/>'],
};
const LOOK={
  acet:['caplet','#f6f3ec'], ibu:['rhomb','#f3ece0'], cipro:['caplet','#f2efe6'], metf:['caplet','#f4f2ee'], augm:['oval','#f1ecdf'], azi:['oval','#e9dfe6'], glim:['caplet','#a9d08f'],
  tram:['cap','#e9d9a0','#6f9a7d'], lanso:['cap','#f0ece2','#cf8f93'], loper:['cap','#b7bfc0','#6f9a83'], ceph:['cap','#dfe3e2','#c96f58'], txao:['cap','#f3e7b8','#e2b85c'],
  cod:['round','#f3f0ea'], pred:['round','#f4efe2'], meto:['round','#f5f2ea'], amlo:['round','#f7f5ef'], furo:['round','#f3f1e6'], asa:['coat','#f0d9d2'], clop:['coat','#e3b3ae'], vitb:['coat','#d98d7f'],
  lora:['tiny','#d7e2ea'], ntg:['tiny','#f6f4ee'], miso:['hex','#f5f3ee'],
};
const lookOf=d=>LOOK[d.id]||['round','#f3f0ea'];
const pillVars=d=>{ const [,a,b]=lookOf(d); return `--pill:${a};--pill2:${b||a}`; };
for (const [k,v] of Object.entries(PILL)) ART['p-'+k]=v;
/** 一顆藥。css：擺在哪裡、歪幾度 */
const pill=(d,cls='',css='')=>{ const k=lookOf(d)[0], [,,w,h]=PILL[k][0].split(' '); return `<svg class="pill ${cls}" viewBox="${PILL[k][0]}" width="${w}" height="${h}" aria-hidden="true"${css?` style="${css}"`:''}><use href="#art-p-${k}"/></svg>`; };
/* 排裝的小圖：一排幾顆就畫幾顆（上下兩列），外形跟著藥走 */
for (const d of DRUGS.filter(d=>d.pk&&d.pk.type==='blister')){ const per=d.pk.per, k=lookOf(d)[0], key='strip'+per+k; if (ART[key]) continue;
  const [,,pw,ph]=PILL[k][0].split(' ').map(Number), z=Math.min(9/pw,13/ph), n=Math.ceil(per/2), w=n*10.5+7;
  ART[key]=[`0 0 ${w} 34`,`<rect x="1" y="1" width="${w-2}" height="32" rx="2.5" fill="url(#gFoil)" stroke="#6d7577" stroke-width=".7"/>${
    Array.from({length:per},(_,i)=>`<use href="#art-p-${k}" x="${8.75+(i>>1)*10.5-pw*z/2}" y="${(i&1?24.6:9.4)-ph*z/2}" width="${pw*z}" height="${ph*z}"/>`).join('')}`]; }
const grad=(id,L,y)=>`<linearGradient id="${id}" x2="${y?0:1}" y2="${y||0}">${L.map(([o,c,a])=>`<stop offset="${o}" stop-color="${c}"${a?` stop-opacity="${a}"`:''}/>`).join('')}</linearGradient>`;
document.body.insertAdjacentHTML('beforeend',`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${
  grad('gGlass',[[0,'#e4f1f3'],[.25,'#b5d0d6'],[.75,'#9dbcc3'],[1,'#7c9ca4']])}${grad('gMetal',[[0,'#eef0f0'],[.45,'#a9b1b3'],[1,'#767f81']],1)}${
  grad('gPlastic',[[0,'#eef6f7'],[.5,'#c9dde1'],[1,'#a3bfc6']])}${grad('gBrown',[[0,'#a5652f'],[.35,'#7a451d'],[1,'#4f2b10']])}${grad('gFoil',[[0,'#e6eaea'],[.5,'#bcc4c5'],[1,'#d9dddd']],1)}</defs>${
  Object.entries(ART).map(([k,[box,art]])=>`<symbol id="art-${k}" viewBox="${box}">${art}</symbol>`).join('')}</svg>`);
const pic=(k,cls='')=>`<svg class="pic ${cls}" viewBox="${ART[k][0]}" aria-hidden="true"><use href="#art-${k}"/></svg>`;
/** 這個品項長什麼樣子：安瓿、大支安瓿、粉末小瓶、液體小瓶、霧化液、輸液袋、藥包、藥水瓶、藥膏罐、排裝、罐裝 */
function packOf(d){
  if (d.f==='輸液') return 'bag'; if (d.f==='霧化') return 'neb'; if (d.f==='外用') return 'tub';
  if (d.f==='藥水') return d.u==='包'?'sachet':'syrup';
  if (d.f==='口服') return d.pk&&d.pk.type==='blister'?'strip'+d.pk.per+lookOf(d)[0]:'jar';
  if (/\/Vial/i.test(d.n)) return 'powder';
  if (d.u==='罐' || d.id==='ins') return 'vial';
  return d.vial&&d.vial.u==='mL'&&d.vial.a>=10?'big':'amp';
}
/* ---------- 數藥台 ----------
   罐裝的倒在數藥盤上，用刮刀五顆五顆撥進旁邊的槽；排裝一排一排躺著，另外那排點到哪裡就剪到哪裡；
   針劑、輸液從藥盒裡一支一支拿出來。數字照樣可以直接打。畫的只是「幾個、怎麼裝」，不是藥品真正的樣子。 */
const TINT=['#efe8d6','#e6cfa8','#d9b3a6','#c9d2b4','#b9ccd6','#d8c4dc'];
const tintOf=d=>TINT[[...d.id].reduce((a,c)=>a+c.charCodeAt(0),0)%TINT.length]+(d.f==='口服'?';'+pillVars(d):'');
const times=(n,f)=>Array.from({length:Math.min(n,120)},(_,i)=>f(i)).join('');
const packHint=j=>{ const m=dispTime(j); return m<.05?'':`<span class="packt">裝好${m<1?"不到 1":"約 "+m.toFixed(m%1<.05?0:1)} 分</span>`; };
const isNew=(c,k,i)=>c.fresh===k&&i>=c.from?'new':'';
const more=n=>n>120?`<p class="tray-none">……還有 ${n-120} 個沒畫出來</p>`:'';
const calcRow=(L,raw,pkg)=>S.fatigue>=EXHAUSTED
  ? `<div class="counttop raw"><div class="pkg"><span>處方</span><b>${raw}</b></div><div class="pkg"><span>品項</span><b>${pkg}</b></div></div>`
  : `<div class="counttop">${L.map(([n,v,u])=>`<div><span>${n}</span><b>${v}</b>${u||''}</div>`).join('')}<div class="pkg"><span>品項</span><b>${pkg}</b></div></div>`;
const countFoot=(j,go)=>`<div class="btnrow cntfoot stick"><button class="pbtn" data-cmd="cntgo" ${j.cnt&&(j.cnt.total||j.cnt.strips||j.cnt.loose)?'':'disabled style="opacity:.4"'}>${go}</button>
  <button class="gbtn" data-cmd="cntno">取消</button>${packHint(j)}</div>`;
/** 數藥台：針劑／霧化／輸液數的是支數。最容易出事的不是算錯，是伸手就拿一支 */
function vialPane(j,vl){
  const d=j.drug, c=j.cnt, art=packOf(d), box=Math.max(0,Math.min(10,seenQty(d)-c.total));
  return `<div class="note"><b>取藥。</b>處方寫的是<b>劑量</b>，不是${vl.unit}數——一${vl.unit}裝多少，要你自己看。</div>
    ${calcRow([['處方一次',vl.amt,vl.u],[`一${vl.unit}裝`,vl.per,vl.u],['次數',vl.days>0?`${vl.perDay}次 × ${vl.days}日`:(vl.doses>1?`${vl.doses} 次`:'單次')]], j.dose, d.n)}
    <div class="tray pick ${art}" style="--tint:${tintOf(d)}">
      <div class="pbox"><span>架上</span><div>${times(10,i=>i<box?`<button data-st="total" data-v="1" tabindex="-1" aria-label="拿 1 ${vl.unit}">${pic(art)}</button>`:`<i class="slot">${pic(art)}</i>`)}</div></div>
      <div class="pout"><span>拿出來的</span><div>${times(c.total,i=>`<button data-st="total" data-v="-1" tabindex="-1" class="${isNew(c,'total',i)}" aria-label="放回 1 ${vl.unit}">${pic(art)}</button>`)}${c.total?'':`<p class="tray-none">點左邊的，一${vl.unit}一${vl.unit}拿。</p>`}</div></div>
      ${more(c.total)}
      <div class="tray-act"><button data-st="total" data-v="1">拿 1 ${vl.unit}</button><button data-st="total" data-v="-1" ${c.total?'':'disabled'}>放回 1 ${vl.unit}</button></div></div>
    <div class="cntrow">${stepper('total',c.total,true,true)}<span class="cu">${vl.unit}</span>
      ${c.total>0&&S.fatigue<TIRED?`<span class="cnttotal">＝ <b>${Math.round(c.total*vl.per*1000)/1000}</b> ${vl.u}</span>`:''}</div>
    ${d.st==='ctrl'?`<div class="note ctrl">管制藥品：取出的支數必須與簿冊登記一致，空瓶（安瓿）要留存。</div>`:''}
    ${countFoot(j,'取好了，交付')}`;
}
/** 數藥盤：左邊是倒出來的一堆，刮刀一次撥五顆，右邊的槽十顆一列 */
function pillTray(d,c){
  const heap=times(34,i=>{ const a=i*2.4, w=Math.sqrt((i+.5)/34), q=k=>(keyedRand(k+d.id+i*7)-.5);      // 黃金角攤開再抖一點、每顆歪的方向不同：像倒出來的一堆
    return pill(d,'',`left:${(48+Math.cos(a)*w*35+q('x')*5).toFixed(1)}%;top:${(56+Math.sin(a)*w*33+q('y')*5).toFixed(1)}%;transform:translate(-50%,-50%) rotate(${Math.round(q('r')*340)}deg)`); });
  const rows=times(Math.ceil(Math.min(c.total,120)/10),r=>`<div class="prow10">${times(Math.min(10,c.total-r*10),i=>pill(d,isNew(c,'total',r*10+i)))}${c.total>=r*10+10?`<b>${r*10+10}</b>`:''}</div>`);
  return `<p class="plabel"><b>${d.n}</b>罐裝，倒在數藥盤上數</p><div class="ptray"><button class="pheap" data-st="total" data-v="5" tabindex="-1" aria-label="用刮刀撥 5 顆">${pic('jar','pjar')}${heap}${pic('spatula',c.fresh==='total'?'pspat go':'pspat')}</button>
      <div class="ptrough">${rows||'<p class="tray-none">點左邊那一堆，或往右拖過來，刮刀一次撥 5 顆。按住會一直撥。</p>'}</div></div>${more(c.total)}`;
}
/** 一排幾顆。單數的排，鋁箔上有一格本來就是空的 */
const stripTxt=per=>`${per} 顆／排${per%2&&per>8?`（${Math.ceil(per/2)}×2 格，有一格沒有藥）`:''}`;
/** 剪藥排：先選怎麼下剪刀，再點藥片。虛線是剪刀會走的地方 */
const SNIP={v:['直剪','剪到點的那一行'], h:['橫剪','剪下一整條'], one:['單顆','一顆一顆挑']};
const cutWords=({cuts,turns})=>!cuts?'整截拿走，不用剪':cuts>1||turns?`剪 ${cuts} 刀${turns?`、轉 ${turns} 次彎`:''}`:'一刀到底';
function cutStrip(d,c){
  const per=d.pk.per, n=Math.ceil(per/2), L=leftOf(d), P=picksOf(d,c), tool=c.tool||'v';
  const strip=(sel,s)=>{ const av=L[s]||'1'.repeat(per), cut=(i,k)=>av[i]==='1'&&av[k]==='1'&&sel[i]!==sel[k];
    const cell=(col,row)=>{ const i=col*2+row, gone=av[i]!=='1'; if (i>=per) return '<i class="nil" title="這一格本來就沒有藥"></i>';
      return `<button data-cut="${s}:${i}" class="${sel[i]==='1'?'on':''} ${gone?'gone':''} ${cut(i,i+2)?'cr':''} ${row===0&&cut(i,i+1)?'cb':''}" ${gone?'disabled':''} aria-label="第 ${col+1} 直行${row?'下':'上'}排" aria-pressed="${sel[i]==='1'}">${pill(d)}</button>`; };
    const p=cutPath(av,sel), k=ones(sel);
    return `<div class="cutone"><p>${L[s]?`剪剩的 ${ones(av)} 顆`:'新的一排'}　<b>${k?`拿 ${k} 顆：${cutWords(p)}`:''}</b></p><div class="cutstrip" style="grid-template-columns:repeat(${n},1fr)">${times(2,row=>times(n,col=>cell(col,row)))}</div></div>`; };
  return `<div class="cutbox"><div class="snips" role="group" aria-label="怎麼剪">${Object.entries(SNIP).map(([k,[nm]])=>`<button data-snip="${k}" aria-pressed="${k===tool}" class="${k===tool?'on':''}">${nm}</button>`).join('')}<p>${SNIP[tool][1]}</p></div>
    <div class="cutones">${P.map(strip).join('')}</div></div>`;
}
/** 做完之後：有更省的剪法就畫出來 */
const cutTip=j=>{ const b=j.cutTip; if (!b) return ''; const n=Math.ceil(b.av.length/2);
  return `<div class="note cuttip" style="--tint:${tintOf(j.drug)}"><div class="cutstrip" style="grid-template-columns:repeat(${n},1fr)">${times(2,r=>times(n,c=>{ const i=c*2+r; return i>=b.av.length ? '<i class="nil"></i>' : `<b class="${b.sel[i]==='1'?'on':''} ${b.av[i]!=='1'?'gone':''}">${pill(j.drug)}</b>`; }))}</div>
    <p><b>同樣 ${b.n} 顆，這樣剪比較快。</b><br>${cutWords(cutPath(b.av,b.sel))}，${b.t.toFixed(1)} 分；你剛才剪了 ${b.mine.toFixed(1)} 分。</p></div>`; };
/** 數藥台：口服藥數的是顆數。排裝看幾排、另取幾顆；罐裝五顆五顆撥 */
function pillPane(j,bl){
  const d=j.drug, c=j.cnt, sig=sigOf(j), per=d.pk.per;
  const tray = bl ? `<div class="wholes"><div class="tray-strips">${times(c.strips,i=>`<span class="blister ${c.fresh==='strips'&&i>=c.from?'new':''}" style="grid-template-columns:repeat(${Math.ceil(per/2)},1fr)">${times(per,()=>pill(d))}${per%2&&per>8?'<i class="nil"></i>':''}</span>`)}${c.strips?'':'<p class="tray-none">整排的還沒拿</p>'}</div>
      <div class="tray-act"><button data-st="strips" data-v="1">拿一整排（${per} 顆）</button><button data-st="strips" data-v="-1" ${c.strips?'':'disabled'}>放回一排</button></div></div>
      ${cutStrip(d,c)}`
    : `${pillTray(d,c)}
      <div class="tray-act"><button data-st="total" data-v="5">撥 5 顆</button><button data-st="total" data-v="1">撥 1 顆</button>
        <button data-st="total" data-v="-1" ${c.total?'':'disabled'}>退 1 顆</button><button data-st="total" data-v="-5" ${c.total?'':'disabled'}>退 5 顆</button></div>`;
  return `<div class="note"><b>數藥。</b>處方寫的是用法，不是數量——數量要你自己算。</div>
    ${calcRow([['每次',sig.per,'顆'],['每日',sig.perDay,'次'],['天數',sig.stat?'單次':sig.days+' 日']], j.dose, `${d.n}　${bl?`排裝 ${stripTxt(per)}`:'罐裝'}`)}
    <div class="tray" style="--tint:${tintOf(d)}">${tray}</div>
    ${bl?`<div class="cntrow">${stepper('strips',c.strips,false,true)}<span class="cu">排</span>${stepper('loose',c.loose,false,true)}<span class="cu">顆</span>
      ${S.fatigue<TIRED?`<span class="cnttotal">＝ <b>${c.strips*per+c.loose}</b> 顆</span>`:''}</div>`
    :`<div class="cntrow">${stepper('total',c.total,true)}<span class="cu">顆</span></div>`}
    ${countFoot(j,'數好了，交付')}`;
}
/** 數藥台的按鈕：加減、點藥片、直接輸入、交付、取消。total() 算出目前拿了多少，submit(n) 交出去 */
function bindCount(j,total,submit){
  const box=$('detail'), c=j.cnt, q=k=>box.querySelector(`[data-cmd="${k}"]`), v=vialOf(j);
  const set=(k,n)=>{ n=Math.max(0,n); const was=c[k]||0; if (n===was) return;
    c[k]=n; c.fresh=n>was?k:''; c.from=was;
    sfx(n<was?'back':k==='loose'?'cut':k==='strips'?'strip':!v?'pill':j.drug.f==='輸液'?'bag':'vial');
    dirty.detail=true; uiClock=0; flushUI();
    setTimeout(()=>{ if (c.fresh){ c.fresh=''; dirty.detail=true; } },260); };      // 只有剛放上去的那一下會動，之後重畫不再動
  const bindSt=el=>el.querySelectorAll('[data-st]').forEach(b=>b.onclick=()=>set(b.dataset.st,(c[b.dataset.st]||0)+ +b.dataset.v)); bindSt(box);
  box.querySelectorAll('[data-snip]').forEach(b=>b.onclick=()=>{ c.tool=b.dataset.snip; dirty.detail=true; uiClock=0; flushUI(); });
  const at=b=>b.dataset.cut.split(':').map(Number), next=(s,i)=>snip(c.tool||'v', leftOf(j.drug)[s]||'1'.repeat(j.drug.pk.per), picksOf(j.drug,c)[s], i);
  const cells=[...box.querySelectorAll('[data-cut]')], show=(s,want)=>cells.forEach(x=>{ const [t,k]=at(x), now=t===s&&picksOf(j.drug,c)[s][k]==='1', will=t===s&&want&&want[k]==='1';
    x.classList.toggle('pre',!!will&&!now); x.classList.toggle('unpre',!!want&&now&&!will); });
  cells.forEach(b=>{ const [s,i]=at(b); b.onpointerenter=e=>{ if (e.pointerType==='mouse') show(s,next(s,i)); }; b.onpointerleave=()=>show(s,null); });
  cells.forEach(b=>b.onclick=()=>{ const d=j.drug, [s,i]=at(b);
    const P=[...picksOf(d,c)]; P[s]=next(s,i);
    const was=c.loose, n=P.reduce((a,m)=>a+ones(m),0); c.picks=P; c.pickN=c.loose=n; c.fresh='';
    sfx(n<was?'back':'cut'); dirty.detail=true; uiClock=0; flushUI(); });
  box.querySelectorAll('[data-set]').forEach(inp=>{
    inp.oninput=()=>{ c[inp.dataset.set]=Math.max(0,parseInt(inp.value||'0',10)||0);
      const ok=c.total||c.strips||c.loose, b=q('cntgo'); b.disabled=!ok; b.style.opacity=ok?'1':'.4';
      if (inp.dataset.set!=='total') return;                                      // 罐裝與針劑：邊打，檯面上邊出現（只換檯面，不動到游標）
      const t=document.createElement('div'); t.innerHTML=v?vialPane(j,v):pillPane(j,false); const now=t.querySelector('.tray'), old=box.querySelector('.tray'); if (now&&old){ old.replaceWith(now); bindSt(now); } };
    inp.onkeydown=e=>{ if (e.key!=='Enter' || e.isComposing || e.repeat) return; e.preventDefault(); inp.oninput(); q('cntgo').click(); };      // 打完數字按 Enter 就交付
    inp.onchange=()=>{ dirty.detail=true; }; });                                     // 打完才重畫檯面，打到一半不搶游標
  q('cntgo').onclick=()=>{ const n=total(); if (n<=0) return; j.counting=false; submit(n); dirty.detail=true; uiClock=0; flushUI(); };      // 交出去就換畫面，不等下一格：機器慢的時候，按了要看得到反應
  q('cntno').onclick=()=>{ j.counting=false; j.cnt=null; dirty.detail=true; };
}
/** 作業中：東西一個一個裝進藥袋 */
function packing(j,pct){
  if (!j || j.kind!=='rx' || !j.drug || j.status!=='pending') return '';
  const d=j.drug, art=packOf(d), k=j.counted, c=j.cnt||{}, jar=art==='jar';
  const n=Math.min(jar?30:12, !k?1:art.startsWith('strip')?c.strips+(c.loose?1:0):k.total), done=Math.floor(n*pct/100);
  return `<div class="packing" style="--tint:${tintOf(d)}">${times(n,i=>{ const cls=i<done?'in':''; return jar?pill(d,cls):pic(art,cls); })}<p>${drugShort(d)}，裝進藥袋</p></div>`;
}
