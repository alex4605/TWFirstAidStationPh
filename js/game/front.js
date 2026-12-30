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

/* ---------- 誰說的 ----------
   運動戰的時候沒有人看得到整條線。電台說得漂亮、說的多半是昨天；士兵只知道他那一段；聯絡官知道北部，但話只說一半。 */
const TALK_DIR = v => v>.7?'in':v<-.7?'out':'still';
const FRONT_SRC = {
  radio:{n:'電台報導', at:'n', note:'報的多半是昨天的事',
    in:['「北部守軍已經轉移到新的陣地。」念得很順，沒有說新的陣地在哪裡。','「北部戰況激烈，情勢穩定。」激烈和穩定放在同一句。','「北部部分地區居民請往南移動。」沒有說部分是哪些。','「北部守軍依計畫調整部署。」念到「計畫」的時候快了一點。'],
    out:['「北部國軍與盟軍持續推進。」後面放了一段進行曲。','「北部登陸部隊的補給船沒有靠岸。」這一句念了三遍。','「北部兩處路口已經恢復通行。」念完還說了路名。','「北部一處灘頭的敵軍正在往海上撤。」主播念完，忘了接下一則。'],
    still:['「北部戰況與昨日相同。」然後是失蹤名單。','「北部前線沒有重大變化。」聽起來跟昨天是同一捲。','「北部沒有新的消息。」然後播了一段氣象。','「北部守軍已完成輪替。」沒有說換了多少人。','「北部戰線穩定。」念的人清了一下喉嚨。']},
  liaison:{n:'盟軍聯絡官在車道口講的電話', at:'n', note:'只聽到一半，英文講得很快',
    in:['他說了兩次「they’re through」，看到有人在旁邊就走遠了。','他把地圖摺起來重摺一次，在北邊改了一條線。','他問對方還有幾座橋，聽完沒有說話。','他說「fall back to the river」，然後把聲音壓低。'],
    out:['他說「pushed them back to the beach」，尾音是往上的。','他掛掉電話，把北邊那條線用橡皮擦掉，往海邊重畫。','他說「no resupply since yesterday」，這次沒有避開我們。','他說「we got the ridge」，對旁邊的人比了一個拇指。'],
    still:['他說「holding」，說了四次。','他一直在問油，沒有提到線。','他說「nothing new」，然後在車上睡著了。','他把同一個座標念了三遍，對方好像一直聽錯。','他說「same as Tuesday」。旁邊的人說今天才是星期二。']},
  soldier:{n:'來求診的國軍士兵', at:'s', note:'只知道他自己那一段',
    in:['「我們昨天晚上撤了兩次。」他把鞋子裡的沙倒出來。','「上禮拜守的那個廟，現在在他們後面。」','「要不是有人開發財車來載，我們還在那條溪的對面。」','「我們班從早上走到現在，每停一次就再往後一次。」'],
    out:['「早上我們往前走了。真的，是往前。」他自己也不太相信。','「那個漁港拿回來了。冰庫還在，裡面的魚不能吃了。」','「對面昨天晚上沒有還手。我們等了一個小時才敢過去。」','「他們的卡車都還在，鑰匙插著。人不見了。」'],
    still:['「都一樣，挖洞，躲，再挖洞。」','「線沒有動。動的是人，一直換。」','「我在同一個洞裡待了三天，鄰居都認識了。」','「今天聽到對面有人在咳嗽，咳得跟我們一樣。」','「長官說線很穩。他說的時候，我們都蹲著。」']},
};
/** 今天有哪幾個消息：運動戰三個都有，僵持只剩一個；第一個是簡圖照著畫的 */
function frontSays(d=warDay()){
  const m=frontMove(d), old=frontMove(d-1), ids=Object.keys(FRONT_SRC), at=Math.floor(warRand('src')*3)+d, L=ids.map((_,i)=>ids[(at+i)%3]);
  return L.slice(0,warStage(d)==='move'?3:1).map(k=>{ const s=FRONT_SRC[k], dir=TALK_DIR(k==='radio'?old.n:m[s.at]); return {n:s.n, note:s.note, t:s[dir][(d+Math.floor(warRand('say'+k)*9))%s[dir].length]}; });
}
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
  const by=warNow().left<=1?'早上的廣播':frontSays(d)[0].n.replace('在車道口講的電話','');
  return `<figure class="warfig"><svg class="warmap" viewBox="-22 0 142 178" role="img" aria-label="簡圖：北部${all[0].r>1?'有一個最大的登陸場':'的登陸場已經收回'}，南部${all[1].r>1?`有${two?'兩個':'一個'}`:'的也收回了'}，這一站在南部"><clipPath id="wm-land"><path d="${ISLAND}"/></clipPath>
    <path class="land" d="${ISLAND}"/><g clip-path="url(#wm-land)">${L.map(f=>`<path class="front${hold?' hold':''}" d="${blob(f)}"/>`).join('')}${was.map(f=>`<path class="was" d="${blob(f)}"/>`).join('')}</g>
    ${L.map((f,i)=>`<path class="come" d="M${(f.x-f.r-(i?9:15)).toFixed(1)} ${f.y-(i?2:8)}L${(f.x-f.r*.55).toFixed(1)} ${f.y}"/>`).join('')}
    ${d>=ALLY_FROM?'<path class="ally" d="M100 66l9 0l-2.4 4h-4.6zM104 80l9 0l-2.4 4h-4.6z"/><text class="ally" x="97" y="62">盟軍</text>':''}
    <circle class="dock${port?' on':''}" cx="81" cy="62" r="2.4"/>${port?'<path class="lane" d="M99 68L84 62.5"/>':''}
    <circle class="here" cx="36" cy="126" r="3.4"/><text class="here" x="43" y="129.6">這一站</text><text x="4" y="13">主戰場</text></svg>
    <figcaption>根據${by}畫的<br>紅線今天・灰線昨天</figcaption></figure>`;
}
