"use strict";
/* 還開著 STILL OPEN — 搜刮：志工去哪裡找藥
   去哪裡由站長決定：他早上跟守路口的人、民防隊談過，看線在哪裡、路通不通、哪一棟能進去。
   藥師知道架上缺什麼，可以提意見；站長會回你一句，聽或不聽都有理由。白天可以再提一次加派。
   去得越遠，回來得越晚、進出越顯眼，但那一箱會多一項本站用得到的。用的是固定亂數，不動主亂數。 */

/* 急救站在地圖上的位置（0–100 的比例）。離前線越近越危險 */
const STATION_AT={rural:[20,30], town:[42,62], city:[63,38], front:[84,66]};
/* 這幾個地方離得遠；其他的（巷口的藥局、附近的診所）每一站旁邊都有。遠的在哪裡，每一輪不一樣 */
const FAR=['山上的衛生室','藥品物流倉','停擺的洗腎中心','燒掉一半的消防分隊','車站的失物招領','工地的急救箱','移防的部隊醫務所','量販店的保健食品區','飯店的服務中心','漁港的船艙','工廠的醫務室','大學的健康中心','長途客運的轉運站','登山用品店'];
const FAR_AT=[[9,13],[50,88],[70,17],[76,84],[52,24],[31,82],[86,46],[30,50],[79,33],[10,70],[34,12],[60,72],[8,42],[86,74]];
const farAt=w=>{ const i=FAR.indexOf(w); return i<0?null:FAR_AT[(byWar(FAR,'far').indexOf(w))]; };
const LINE_X=70, SCOUT_MAX=3, SCOUT_OPTS=7, SCOUT_LAST=480;                // 一班最多幾組、地圖上幾個地方、幾點之後不再派人
const NEAR_SLOT=[[-10,-13],[11,-11],[-14,6],[13,9],[-3,18],[2,-20],[-20,-4],[19,-2],[-22,14],[-12,27],[-25,-18]];
const planned=()=>JOBS.filter(j=>j.kind==='scav');
/** 今天地圖上有哪些地方：志工本來就打算去的，加上另外幾個 */
function scoutSpots(){
  if (S.spots) return S.spots;
  const own=planned().map(j=>j.from), more=laterCards(SCAV_FROM,'scav',3).filter(f=>!own.some(o=>o.where===f.where));
  return [...own,...more].slice(0,Math.max(SCOUT_OPTS,own.length)).map(f=>f.where);
}
const scoutFrom=w=>SCAV_FROM.find(f=>f.where===w);
/** 在地圖上的位置、多遠、來回幾分鐘、回來時會多顯眼 */
function scoutAt(w){
  const [sx,sy]=STATION_AT[me().place], W=scoutSpots(), c=v=>Math.max(6,Math.min(94,v)), open=NEAR_SLOT.filter(o=>sx+o[0]<=86),   // 再過去是登陸場
    fars=W.map(farAt).filter(Boolean);
  const slots=open.map(o=>[c(sx+o[0]),c(sy+o[1])]).filter(p=>fars.every(f=>Math.hypot(p[0]-f[0],p[1]-f[1])>9)), [x,y]=farAt(w)||slots[W.filter(x=>!farAt(x)).indexOf(w)%slots.length];      // 避開已經有點的地方
  const km=Math.hypot(x-sx,y-sy), far=!!farAt(w)&&km>22, by=roadBy(),      // 附近有沒有地下道、高架橋可以走
    line=S.who && x>=LINE_X ? (frontGo('in')?2:frontGo('out')?-1:0) : 0;                    // 靠近紅線的地方：線推進來那天更顯眼，退出去就好走一點
  return {x, y, far, line, min:Math.round((50+km*4)*by.min/5)*5, expo:Math.max(1,(far?6:3)+by.expo+line)};
}
/** 那裡大概有什麼：本站用得到的在前面 */
function scoutHint(w){
  const f=scoutFrom(w), gets=(f.gets||'').split(' ').filter(Boolean).map(k=>drugShort(drugById[k])), has=(f.has||'').split(' ').map(k=>(SCAV_CHRONIC.find(x=>x.k===k)||{}).n).filter(Boolean);
  return has.length ? [...gets,...has.slice(0,4)].join('、')+' 之類' : '什麼都可能有一點';
}
/** 用固定亂數做一件會抽主亂數的事，做完把主亂數放回去 */
function aside(key, fn){ const at=rng.at(); rng.at(Math.floor(keyedRand(key)*4294967295)); try { return fn(); } finally { rng.at(at); } }
/** 一箱。遠的地方多帶一項可以入庫的 */
function scoutBox(w){
  const f=scoutFrom(w), a=scoutAt(w);
  return aside('scout'+w, ()=>{ const b=makeScav(f);
    if (a.far){ const x=makeScav(f).rows.find(r=>r.ok==='in' && !b.rows.some(q=>q.target===r.target)); if (x) b.rows.push(x); }
    return b; });
}
const scoutJob=(w,t)=>({...scoutBox(w), kind:'scav', t, out:t-scoutAt(w).min, ex:scoutAt(w).expo});
/** 選好的幾個地方，各自幾點回來。不會跟大量傷患撞在一起 */
function scoutTimes(L){
  const near=L.slice().sort((a,b)=>scoutAt(a).min-scoutAt(b).min);
  return Object.fromEntries(near.map((w,i)=>{ const t=40+i*110+scoutAt(w).min; return [w, t>S_MCI.t-14 && t<S_MCI.t+26 ? S_MCI.t+30 : t]; }));
}
/** 開站時：照地圖上選的派出去。沒有選過（舊存檔、測試）就照原本排好的 */
function planScouts(){
  if (!S.go) return;
  S.spots=scoutSpots(); const when=scoutTimes(S.go);
  for (let i=JOBS.length-1;i>=S.nextJob;i--) if (JOBS[i].kind==='scav') JOBS.splice(i,1);
  S.go.forEach(w=>JOBS.push(scoutJob(w,when[w])));
  S.sent=S.go.slice();
}
/** 白天再跑一趟：一班一次，太晚、頭頂上有東西就不派 */
const scoutWhyNot=()=> S.over?'白班結束了' : S.off?'你今天休息，這件事站長會決定' : S.who&&worldStay() ? '今天外面不能走' : S.noScout?'志工去港口了，今天沒有人可以派' : S.sentMore?'今天已經加派過一次' : S.t>SCOUT_LAST?`${clock(SCOUT_LAST)} 之後不再派人，天黑前回不來` : S.stage>=3?'頭頂上有東西在盤旋，現在出去太危險' : '';
function sendScout(w){
  if (scoutWhyNot() || (S.sent||[]).includes(w)) return;
  const a=scoutAt(w), j={...scoutJob(w,S.t+a.min), out:S.t};
  S.spots=scoutSpots(); S.sentMore=true; (S.sent=S.sent||[]).push(w);
  const k=JOBS.findIndex((x,i)=>i>=S.nextJob && x.t>j.t); JOBS.splice(k<0?JOBS.length:k,0,j);
  log(`志工去${w}找藥，大約 ${clock(j.t)} 回來。`,'l-key'); sfx('ui');
}

/* ---------- 站長決定，你提意見 ---------- */
const SAY_MAX=3;                                            // 一個早上提幾次
/** 架上剩不多、那裡又可能有的 */
function scoutLow(w){ return (scoutFrom(w).gets||'').split(' ').filter(Boolean).map(k=>drugById[k]).filter(d=>d&&d.have<d.q*.55); }
/** 昨天用得最兇、那裡又可能有的 */
function scoutHot(w){ const g=(scoutFrom(w).gets||'').split(' '); return (S.hot||[]).filter(id=>g.includes(id)).map(id=>drugById[id]); }
/** 站長早上的安排：照原本打聽到的去；線今天往那邊靠的，換成近一點、走得到的 */
function chiefPlan(){
  if (S.who&&worldStay()) return [];
  const L=planned().map(j=>j.from.where), W=scoutSpots();
  if (L.length && !L.some(w=>scoutHot(w).length)){ const x=W.find(w=>!L.includes(w)&&scoutHot(w).length&&scoutAt(w).line<=0); if (x) L[L.length-1]=x; }      // 昨天用得兇的沒有人去找：換一組過去
  return L.map(w=>{ if (scoutAt(w).line<=0) return w; const x=W.filter(q=>!L.includes(q)&&scoutAt(q).line<=0).sort((a,b)=>scoutAt(a).expo-scoutAt(b).expo||scoutAt(a).min-scoutAt(b).min)[0]; if (x) L.push(x); return x||w; });
}
/** 站長為什麼選這裡：誰說的 */
function chiefWhy(w){
  const a=scoutAt(w), low=scoutLow(w), hot=scoutHot(w), i=Math.floor(keyedRand('why'+w)*3);
  if (hot.length) return `站長：「昨天 ${drugShort(hot[0])} 用得最兇，先找這個。」`;
  return low.length?`站長：「${drugShort(low[0])} 快沒有了，先找這個。」`:a.far?['守路口的人：「那條路早上有車回來，可以走。」','民防隊：「遠了一點，可是整棟都還站著。」','站長：「近的都去過了。」'][i]:['民防隊：「我們昨天進去過，樓梯是好的。」','守路口的人：「從巷子走，不用過大馬路。」','站長：「近，天黑前一定回得來。」'][i];
}
/** 你的意見，站長怎麼回。add：建議去；不然就是建議不要去。同一件事問幾次都一樣 */
function chiefSays(w,add){
  const a=scoutAt(w), low=scoutLow(w), r=keyedRand('chief'+DAY+w+add), yes=(who,t)=>({ok:true,who,t}), no=(who,t)=>({ok:false,who,t});
  if (!add) return a.line>0?yes('站長','你說得對，線往那邊靠了。今天不去。'):low.length?no('站長',`那裡可能有 ${drugShort(low[0])}，我們快沒有了。還是要去，我叫他們走快一點。`):r<.75?yes('站長','好，讓他們留下來搬水。'):no('民防隊','人家已經在那邊等我們了，今天不去，明天就會被別人拿走。');
  if (a.line>0) return no('守路口的人','線今天往那邊靠。那條路我們早上就封了。');
  if (S.stage>=2 && a.far) return no('守路口的人','天上現在不安靜，遠的先不要。近一點的我可以放人。');
  if (low.length) return yes('站長',`${drugShort(low[0])} 剩多少？……好，那就去。民防隊的人帶路。`);
  if (a.far) return r<.5?yes('民防隊','那邊我們有人，可以先幫忙看門。'):no('站長','太遠了。你說得出來我們缺什麼，我就讓他們跑。');
  return r<.7?yes('站長','順路，可以。'):no('民防隊','那一棟昨天掉了一塊樓板，要等我們看過才能進去。');
}
/** 開站前提意見。站長聽了就改今天的安排 */
function sayScout(w){
  const D=S.scoutSay=S.scoutSay||{}, on=S.go.includes(w); if (D[w] || Object.keys(D).length>=SAY_MAX) return;
  let r=chiefSays(w,!on); if (r.ok && !on && S.go.length>=SCOUT_MAX){ const x=S.go.find(q=>!scoutLow(q).length&&!D[q]); if (x){ S.go=S.go.filter(q=>q!==x); r={...r,t:`${r.t}${x}就先不去，人手只有三組。`}; } else r={ok:false,who:'站長',t:'人手只有三組，今天這三個地方都不能少。'}; }
  D[w]=r; if (r.ok) S.go=on?S.go.filter(q=>q!==w):[...S.go,w];
}
/** 白天提加派：站長點頭才出發。被擋下來的，今天不再問同一個地方 */
function askScout(w){
  const D=S.scoutSay=S.scoutSay||{}; if (scoutWhyNot() || (S.sent||[]).includes(w) || D[w]&&!D[w].ok&&D[w].day) return;
  const r=chiefSays(w,true); D[w]={...r,day:true}; log(`你建議加派一組去${w}。${r.who}：「${r.t}」`,r.ok?'l-key':'l-warn'); if (r.ok) sendScout(w); return r;
}
