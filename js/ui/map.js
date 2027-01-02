"use strict";
/* 還開著 STILL OPEN — 地圖：選急救站、志工去哪裡找藥。底圖是示意的，不是真的地方 */
const FRONT_LINE='M182 -4C176 18 190 34 184 52S172 98 186 128';
/** 紅線今天在哪裡：跟早上那張簡圖的南部登陸場同進退（右邊是正的）。沒選過身分、或還沒開站，就畫在原本的位置；收回了就沒有線 */
const frontShift=d=>{ const r=Math.max(...frontAt(d).slice(1).map(f=>f.r)); return r<=1?null:Math.max(-4,Math.min(8,(8-r)*1.6)); };
function mapSvg(){
  const d=warDay(), now=S.who?frontShift(d):0, was=S.who&&d>1?frontShift(d-1):null;
  return `<svg viewBox="0 0 200 124" preserveAspectRatio="none" aria-hidden="true">
  <defs><pattern id="mp-h" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V5" stroke="#a5483c" stroke-width="1.3" opacity=".55"/></pattern></defs>
  <rect width="200" height="124" fill="#0e1719"/><g transform="matrix(-1 0 0 1 200 0)">
  <g fill="none" stroke="#2b4038" stroke-width=".9"><path d="M-4 52C14 44 22 52 36 40S52 14 74 -4"/><path d="M-4 40C10 34 18 40 28 30S42 10 56 -4"/><path d="M-4 27C8 24 14 27 21 20S30 6 38 -4"/><path d="M-4 14C4 13 9 13 13 9S18 2 21 -4"/></g>
  <path d="M-4 96C30 88 44 104 74 96S104 66 130 70 176 92 204 84" fill="none" stroke="#1d3d49" stroke-width="7"/><path d="M-4 96C30 88 44 104 74 96S104 66 130 70 176 92 204 84" fill="none" stroke="#27525f" stroke-width="1"/>
  <g fill="none" stroke="#34424a" stroke-width="1.6"><path d="M-4 66C20 60 26 42 40 37S70 66 84 77 112 52 126 47 156 74 168 82 190 74 204 70"/><path d="M84 77C92 96 98 108 100 128"/><path d="M126 47C130 30 134 14 140 -4"/><path d="M84 77C70 92 62 100 58 128"/></g>
  <g fill="#1b272c" stroke="#2c3b42" stroke-width=".5">${Array.from({length:42},(_,i)=>{ const c=i%7, r=Math.floor(i/7); return `<rect x="${106+c*6.4}" y="${28+r*6.6}" width="${3+(i*7%3)}" height="${3+(i*5%3)}"/>`; }).join('')}${Array.from({length:12},(_,i)=>`<rect x="${72+(i%4)*6.6}" y="${66+Math.floor(i/4)*7}" width="${2.6+(i%2)}" height="3"/>`).join('')}</g>
  ${now===null?'':`<g transform="translate(${now.toFixed(1)} 0)"><path d="${FRONT_LINE}H214V-4Z" fill="url(#mp-h)"/><path d="${FRONT_LINE}" fill="none" stroke="#c0584a" stroke-width="1.4" ${S.who&&warStage()==='hold'?'':'stroke-dasharray="4 3"'}/></g>`}
  ${was===null||(now!==null&&Math.abs(was-now)<.5)?'':`<path d="${FRONT_LINE}" transform="translate(${was.toFixed(1)} 0)" fill="none" stroke="#c9d3d5" stroke-width=".7" stroke-dasharray="1.5 3" opacity=".7"/>`}</g>
</svg>`;
}
const mapX=x=>100-x;      // 座標是照登陸場在右邊寫的；上北下南的話它在西邊，畫的時候左右翻過來
const mapPin=(x,y,cls,attr,txt)=>`<button class="mpin ${cls}" style="left:${mapX(x)}%;top:${y}%" ${attr}><i></i><span>${txt}</span></button>`;
const mapBox=(pins,name,extra)=>`<div class="smap" role="group" aria-label="${name}">${mapSvg()}<em class="mfront">${S.who&&frontShift(warDay())===null?'登陸場已經收回':'登陸場方向'}</em>${extra||''}${pins}</div>`;
/** 選急救站 */
const placeMap=cur=>mapBox(Object.entries(PLACE).map(([id,o])=>mapPin(...STATION_AT[id],'st',`data-who="place" data-v="${id}" aria-pressed="${cur===id}"`,`${o.n}<small>${o.lv}</small>`)).join(''),'選急救站的位置');
/** 志工去哪裡：L 是選了的地方。line 畫出路線 */
function scoutMap(L, attr){
  const [sx,sy]=STATION_AT[me().place], S0=scoutSpots();
  const roads=`<svg class="mroads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${S0.filter(w=>L.includes(w)).map(w=>{ const a=scoutAt(w); return `<path d="M${mapX(sx)} ${sy}L${mapX(a.x)} ${a.y}"/>`; }).join('')}</svg>`;
  return mapBox(`<span class="mhere" style="left:${mapX(sx)}%;top:${sy}%" title="本站"></span>`+(S.who?nearSpots(S0.map(w=>{ const a=scoutAt(w); return [a.x,a.y]; })).map((f,i)=>`<span class="mnear" style="left:${mapX(f.x)}%;top:${f.y}%" title="${f.n}">${'甲乙丙'[i]}</span>`).join(''):'')+S0.map((w,i)=>{ const a=scoutAt(w); return mapPin(a.x,a.y,`go ${a.far?'far':''}`,`${attr}="${i}" aria-pressed="${L.includes(w)}" aria-label="${w}"`,String(i+1)); }).join(''),'志工去哪裡找藥',roads);
}
const spotLine=(w,when)=>{ const a=scoutAt(w); return `${when}・曝光 +${a.expo}${a.far?'・遠，多一項用得到的':''}${a.line>0?'・戰線今天靠近這裡':a.line<0?'・戰線退了，比較好走':''}`; };
const lowTag=w=>{ const L=scoutLow(w), H=scoutHot(w).filter(d=>!L.includes(d)); return (H.length?`<small class="low">昨天用得最兇：${H.map(drugShort).join('、')}</small>`:'')+(L.length?`<small class="low">架上剩不多：${L.map(drugShort).join('、')}</small>`:''); };
const saidLine=r=>r?`<small class="${r.ok?'yes':'nope'}">${r.who}：「${r.t}」</small>`:'';
/** 開站前的那一塊：站長的安排，加上你可以提的意見。地圖和清單點哪一個都可以 */
function scoutPane(){
  if (S.who&&worldStay()) return '<div class="note">站長說，今天外面的路不能走，志工都留在站裡。前幾天打聽到的地方，明天再去。</div>';
  const L=S.go, D=S.scoutSay||{}, left=SAY_MAX-Object.keys(D).length, when=scoutTimes(L), W=scoutSpots();
  return `<div class="note"><b>站長</b><br>早上跟守路口的人、民防隊談過了。${L.length?`今天去 ${L.length} 個地方。`:'今天先不派人。'}架上缺什麼你最清楚，有意見就說。</div>${scoutMap(L,'data-go')}<div class="spots">${W.map((w,i)=>`<button data-go="${i}" aria-pressed="${L.includes(w)}" ${D[w]||left<1?'disabled':''}><b>${i+1}</b><span>${w}<small>${spotLine(w, L.includes(w)?clock(when[w])+' 回來':`來回 ${scoutAt(w).min} 分`)}</small><small>${scoutHint(w)}</small>${lowTag(w)}${saidLine(D[w])||(L.includes(w)?`<small>${chiefWhy(w)}</small>`:'')}<em>${D[w]?(D[w].ok?'照你說的改了':'維持原來的安排'):left<1?'':L.includes(w)?'建議不要去':'建議去這裡'}</em></span></button>`).join('')}</div>
    <p class="sm">你還可以提 ${left} 次意見。最後去哪裡由站長決定，一天最多 ${SCOUT_MAX} 組。</p>`;
}
function bindScout(){
  const box=$('scoutbox'); if (!box) return;
  box.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{ sayScout(scoutSpots()[+b.dataset.go]); sfx('ui'); box.innerHTML=scoutPane(); bindScout(); });
}
/** 白天打開地圖：誰在外面、幾點回來，要不要再跑一趟 */
function openMap(){
  if (S.over || !$('modal').hidden) return;
  const W=scoutSpots(), sent=S.sent||planned().map(j=>j.from.where), no=scoutWhyNot(), nope=w=>{ const r=(S.scoutSay||{})[w]; return r&&r.day&&!r.ok?r:null; };
  const st=w=>{ const j=JOBS.slice(S.nextJob).find(x=>x.kind==='scav'&&x.from.where===w); return S.jobs.some(x=>x.kind==='scav'&&x.from.where===w)?'已經帶回來了':!j?'沒有回來':j.held?'停在外面，等天上安靜':S.t<(j.out||0)?`${clock(j.out)} 出發，${clock(j.t)} 左右回來`:`在路上，${clock(j.t)} 左右回來`; };
  openModal(`<h1>地圖</h1><p class="mlede">去哪裡由站長和守路口的人、民防隊決定。越遠越晚回來，進出也越顯眼。${no?`<br><b>${no}。</b>`:'今天還可以建議加派一趟。'}</p>${scoutMap(sent,'data-look')}
    <div class="spots">${W.map((w,i)=>sent.includes(w)?`<div class="on"><b>${i+1}</b><span>${w}<small>${st(w)}</small></span></div>`
      :`<button data-send="${i}" ${no||nope(w)?'disabled':''}><b>${i+1}</b><span>${w}<small>${spotLine(w,`${clock(S.t+scoutAt(w).min)} 回來`)}</small><small>${scoutHint(w)}</small>${lowTag(w)}${saidLine(nope(w))}<em>${no||nope(w)?'':'建議加派'}</em></span></button>`).join('')}</div>
    <div class="btnrow"><button class="gbtn" id="mp-x" data-esc>回去</button></div>`,()=>{
    $('mp-x').onclick=()=>closeModal();
    $('sheet').querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{ const t=$('sheet').querySelectorAll('.spots>*')[+b.dataset.look]; if (t && t.scrollIntoView) t.scrollIntoView({block:'nearest'}); });
    $('sheet').querySelectorAll('[data-send]').forEach(b=>b.onclick=()=>{ const r=askScout(W[+b.dataset.send]); closeModal(); if (r&&r.ok) say(r.who,r.t,4800); else openMap(); }); });
}
