"use strict";
/* 還開著 STILL OPEN — 前線：運動戰與僵持怎麼切換、線每天移到哪裡、消息是誰說的、最後停在哪裡
   前期運動戰多，偶爾停一天；之後僵持多，隔幾天線又會動一兩天。
   結局的比例參考公開兵推的結論：盟軍有介入時，登陸方多半守不住灘頭，但是每一邊都損失很大。所以多半收復，少數停在原線，不會失守。
   只看種子和第幾天（warRand），不抽主亂數，跟玩家做了什麼無關。 */
const HOLD_FROM = () => 6+Math.floor(warRand('hold')*4);         // 第 6–9 天開始，大部分的日子是僵持
const stageMemo=new Map();                                       // 每一幀都會問，算過的記著
function warStage(d=warDay()){
  if (!stageMemo.has(d)) stageMemo.set(d,stageOn(d));
  return stageMemo.get(d);
}
function stageOn(d){
  const h=HOLD_FROM();
  if (d<h) return h>6 && warRand('lull')<.6 && d===5+Math.floor(warRand('lullat')*(h-6)) ? 'hold' : 'move';
  for (let at=h+3+Math.floor(warRand('push')*3), i=0; at<=d; i++){
    const len=warRand('pushlen'+i)<.4?2:1; if (d<at+len) return 'move';
    at+=len+4+Math.floor(warRand('gap'+i)*3); }
  return 'hold';
}
/** 線停了幾天又動起來／打到一半停下來：早上的消息要說得出差別 */
const stageTurn = d => d>1 && warStage(d)!==warStage(d-1) ? (warStage(d)==='move'?'線又動了。':'線停下來了。') : '';

/* ---------- 最後停在哪裡 ---------- */
const OUTCOME = {
  win: {n:'灘頭全部收回來了',   left:[0,0],   eve:'北部最後一塊灘頭，昨天晚上收回來了。',       d:'登陸場都收回來了。念的人停了一下，說回來的船比出去的少。'},
  edge:{n:'只剩北部一小塊',     left:[5,0],   eve:'登陸場只剩北部一小塊。對方答應撤走。',       d:'南部已經收回來。北部剩下的那一小塊，對方分三天撤走。'},
  line:{n:'線停在原來的地方',   left:[10,4.5], eve:'線停在原來的地方。兩邊先不動，撤軍另外談。', d:'沒有人說誰贏了。線停在原地，撤軍的事另外談。'},
};
const outcome = () => { const r=warRand('out'); return OUTCOME[r<.45?'win':r<.82?'edge':'line']; };

/* ---------- 線在哪裡 ----------
   每個登陸場是一個半徑（簡圖的單位，一格大約兩公里多）。運動戰的日子跟著當天的消息進退，僵持的日子幾乎不動。 */
const FRONT_AT=[[50,25],[10,112],[27,147]], KM=2.3;
const PUSH_N={3:2.4,2:.8,1:1,0:.3,'-1':-.6,'-2':-2.2}, PUSH_S={3:.3,2:1.5,1:.8,0:0,'-1':-.8,'-2':-1.2};
function frontAt(d){
  const R=[14,8,6.5].slice(0,LANDINGS()+1), end=outcome().left, goal=i=>end[i?1:0], shape=R.map(()=>0);
  for (let n=2;n<=d;n++){
    const w=warAt(n), move=warStage(n)==='move', late=n>=HOLD_FROM();
    R.forEach((r,i)=>{
      if (w.left<=1){ R[i]=w.left<=0?goal(i):(r+goal(i))/2; return; }
      if (!move){ R[i]=r-Math.max(0,r-goal(i))*.02; return; }
      const step=(i?PUSH_S:PUSH_N)[w.moved]||0;
      const drift=late ? (w.moved>0?0:-Math.max(0,r-goal(i))*.22) : (w.moved<0?0:i?.5:.9);      // 前期往內推，後期被往外壓
      R[i]=Math.min(i?12:20, Math.max(i?4:8, r+step+drift)); shape[i]=n; });
  }
  return R.map((r,i)=>({x:FRONT_AT[i][0], y:FRONT_AT[i][1], r, key:i+'|'+shape[i]}));
}
/** 一塊登陸場的輪廓：不是圓的，哪裡凸出來每天不同 */
function blob({x,y,r,key}){
  const N=11, P=Array.from({length:N},(_,k)=>{ const a=k/N*Math.PI*2, q=r*(.84+.2*warRand('b'+key[0]+k)+.16*warRand('b'+key+k)); return [x+Math.cos(a)*q, y+Math.sin(a)*q]; });
  const mid=(a,b)=>`${((a[0]+b[0])/2).toFixed(1)} ${((a[1]+b[1])/2).toFixed(1)}`;
  return `M${mid(P[N-1],P[0])}${P.map((p,k)=>`Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(p,P[(k+1)%N])}`).join('')}Z`;
}
/** 跟昨天比，北部和南部各差多少公里（正的是往內推） */
function frontMove(d=warDay()){
  if (d<2) return {n:0,s:0};
  const a=frontAt(d), b=frontAt(d-1), df=a.map((x,i)=>(x.r-b[i].r)*KM);
  return {n:df[0], s:df.slice(1).reduce((m,v)=>Math.abs(v)>Math.abs(m)?v:m,0)};
}

/* ---------- 誰說的（js/data/front-says.js） ---------- */
const TALK_DIR = v => v>.7?'in':v<-.7?'out':'still';
/** 今天有哪幾個消息：運動戰四個，僵持兩個；第一個是簡圖照著畫的，所以不挑常常講反的。北部和南部至少各有一個人說 */
function frontSays(d=warDay()){
  const m=frontMove(d), old=frontMove(d-1), ids=Object.keys(FRONT_SRC).filter(k=>d>=(FRONT_SRC[k].from||1)), order=ids.map(k=>[warRand('src'+k+d),k]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
  const was=d>1?frontOrder(d-1):[], L=[...order.filter(k=>!was.includes(k)),...order.filter(k=>was.includes(k))], head=L.find(k=>!FRONT_SRC[k].wild), other=L.find(k=>k!==head&&FRONT_SRC[k].at!==FRONT_SRC[head].at);
  return [head,other,...L.filter(k=>k!==head&&k!==other)].slice(0,warStage(d)==='move'?4:2).map(k=>{ const s=FRONT_SRC[k], v=TALK_DIR((s.late?old:m)[s.at]), flip=s.wild&&warRand('wild'+d)<.5, dir=flip?{in:'out',out:'in',still:warRand('wild2'+d)<.5?'in':'out'}[v]:v;
    return {id:k, n:s.n, by:s.by||s.n, note:s.note, t:s[dir][(d+Math.floor(warRand('say'+k)*9))%s[dir].length]}; });
}
/** 前一天先被問到的那幾個，今天排後面 */
const frontOrder = d => Object.keys(FRONT_SRC).map(k=>[warRand('src'+k+d),k]).sort((a,b)=>a[0]-b[0]).slice(0,4).map(x=>x[1]);
const kmTxt = v => Math.abs(v)<.7 ? '沒有動' : `${v>0?'往內推了':'往海邊退了'}大約 ${Math.max(1,Math.round(Math.abs(v)))} 公里`;
/** 簡圖旁邊那幾行 */
function frontHtml(){
  const d=warDay(), m=frontMove(d), L=frontSays(d), last=warNow().left<=1;
  if (last) return `<p class="fsay">${warNow().left<=0?outcome().d:outcome().eve}</p>`;
  return `<ul class="fsay">${L.map(s=>`<li><b>根據${s.n}</b><small>${s.note}</small>${s.t}</li>`).join('')}</ul>
    <p class="fsay"><small>兜起來看：北部${kmTxt(m.n)}，南部${kmTxt(m.s)}。</small></p>${fxHtml(frontFx())}`;
}

/* ---------- 簡圖 ----------
   憑印象畫的：登陸場在哪裡、多大，這一站在哪裡。灰虛線是昨天的線。不是真的地形，也不標地名 */
const ISLAND='M75.7 9.3L84.9 15.5L95.9 23.2L88.5 32.8L90.2 44.8L80.5 64L74.8 90.4L67.8 114.4L58.6 131.2L48.5 150.4L45.4 172L39.7 167.2L35.3 151.8L26.5 145.6L19.9 137.4L11.5 120.2L10.6 109.6L14.6 95.2L15.9 81.8L26.5 68.8L33.5 54.4L41 38.6L52 23.2L63 17.4L70.4 13.6Z';
const ALLY_FROM=3;                                               // 盟軍的船從第幾天開始出現在東邊
function warMap(){
  const d=warDay(), hold=warStage()==='hold', two=LANDINGS()===2, all=frontAt(d), L=all.filter(f=>f.r>1), was=d>1?frontAt(d-1).filter(f=>f.r>1):[], port=S.who&&worldOn('port',d);
  const by=warNow().left<=1?'早上的廣播':frontSays(d)[0].by;
  return `<figure class="warfig"><svg class="warmap" viewBox="-22 0 142 178" role="img" aria-label="簡圖：北部${all[0].r>1?'有一個最大的登陸場':'的登陸場已經收回'}，南部${all[1].r>1?`有${two?'兩個':'一個'}`:'的也收回了'}，這一站在南部"><clipPath id="wm-land"><path d="${ISLAND}"/></clipPath>
    <path class="land" d="${ISLAND}"/><g clip-path="url(#wm-land)">${L.map(f=>`<path class="front${hold?' hold':''}" d="${blob(f)}"/>`).join('')}${was.map(f=>`<path class="was" d="${blob(f)}"/>`).join('')}</g>
    ${L.map((f,i)=>`<path class="come" d="M${(f.x-f.r-(i?9:15)).toFixed(1)} ${f.y-(i?2:8)}L${(f.x-f.r*.55).toFixed(1)} ${f.y}"/>`).join('')}
    ${d>=ALLY_FROM?'<path class="ally" d="M100 66l9 0l-2.4 4h-4.6zM104 80l9 0l-2.4 4h-4.6z"/><text class="ally" x="97" y="62">盟軍</text>':''}
    <circle class="dock${port?' on':''}" cx="81" cy="62" r="2.4"/>${port?'<path class="lane" d="M99 68L84 62.5"/>':''}
    <circle class="here" cx="36" cy="126" r="3.4"/><text class="here" x="43" y="129.6">這一站</text><text x="4" y="13">主戰場</text></svg>
    <figcaption>根據${by}畫的<br>紅線今天・灰線昨天</figcaption></figure>`;
}
