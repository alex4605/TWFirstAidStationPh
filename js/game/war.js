"use strict";
/* 還開著 STILL OPEN — 哪一天停火
   每一輪（同一個種子接續的每一天）有一個停火日，大約在第 14 到 28 天。每天早上外面有新的消息，日子就跟著往前或往後。
   玩家看到的是「大約再幾天」，越接近越準；停火前最後一天才確定。
   一位藥師不會讓戰爭早一點結束。你決定的是：那一天到的時候，這一站還在不在。
   只看種子和第幾天，不抽主亂數，也不看玩家做了什麼：把種子給別人，停火日是同一天。 */
const WAR_MIN=14, WAR_MAX=28;
const warRand = k => { let h=2166136261; for (const c of SEED+'|war|'+k) h=Math.imul(h^c.charCodeAt(0),16777619); h=Math.imul(h^h>>>15,2246822507); h=Math.imul(h^h>>>13,3266489909); return ((h^h>>>16)>>>0)/4294967296; };
/* ---------- 戰局 ----------
   南部有一到兩個登陸場，北部有一個最大的，主決戰在那裡。這一站在南部。
   前幾天是運動戰：前線每天在動，天上以傳統空襲為主，後面跟著無人機。
   之後僵持：前線不太動，飛機少了，無人機整天都在，也開始有非傳統武器。
   空襲從第一天到停火前最後幾分鐘都沒有停過，變的只有多密、是哪一種。 */
const LANDINGS = () => warRand('land')<.5?1:2;
const HOLD_FROM = () => 6+Math.floor(warRand('hold')*4);         // 第 6–9 天開始僵持
const warStage = (d=warDay()) => d<HOLD_FROM()?'move':'hold';
const WAR_STAGE = {
  move:{n:'運動戰', sky:[3,.3], heat:1,    d:n=>`南部的登陸場有${n===2?'兩個，':'一個，'}北部那一個最大，兩邊的主力都在那裡。前線每天都在動。天上多半是飛機，無人機跟在後面。`},
  hold:{n:'僵持',   sky:[6,.8], heat:1.15, d:n=>`前線不太動了。南部的${n===2?'兩個登陸場':'登陸場'}沒有再往前，也沒有退；北部還在打。飛機少了，無人機整天都在。聞到奇怪的味道，先不要靠近。`},
};
/* 每天的消息：機率到多少、停火日移幾天、說法。運動戰的時候看戰況，僵持以後看談判 */
const WAR_NEWS=[
  [.05, 3,{move:['北部的登陸場又擴大了。收音機念完就換成音樂。','北部那邊又上來一批。數字念到一半，訊號斷了。','昨天說要去支援的部隊，今天還在路上。'], hold:['談判代表離開了會場，沒有說什麼時候回來。','本來要簽的那一條被拿掉了，整份要重談。','昨天說好的停火時段，沒有人停。']}],
  [.14, 2,{move:['南部的公路斷了兩段。要送上去的東西都停在路邊。','南部又退了一個里。有人連夜走路過來。','港口不能用了，補給改走山路，要多兩天。'], hold:['停火的草案被退回來。兩邊都說是對方改的。','談判的人換了一批，從頭再講一次。','交換傷患的車隊在半路被攔下來，今天不換了。']}],
  [.30, 1,{move:['昨天守住的那個路口，今天早上換人了。','北部還在增兵，兩邊都是。','隔壁縣的廣播今天沒有聲音。','南部那條線往這邊靠了三公里。'], hold:['說好今天要談的，延到明天。','談判還在談，地點又換了。','發言人說「有進展」，沒有說是什麼進展。','昨天談到半夜，今天早上沒有人出來說話。']}],
  [.55, 0,{move:['沒有新的消息。收音機念了一整個早上的失蹤名單。','地圖上的線動了一點，又動回來。','早上的廣播跟昨天晚上是同一段。','今天念的都是避難所的地址，沒有念前線。'], hold:['外面跟昨天一樣。有人說要談了，也有人說談不成。','訊號斷斷續續，只聽得到「持續協商」四個字。','今天沒有人提談判，都在說哪裡還有水。','有人拿到一張傳單，上面寫下禮拜就停。沒有人知道是誰印的。','收音機念了一個早上的尋人啟事。']}],
  [.82,-1,{move:['北部的登陸場沒有再擴大。這是第一次。','南部的橋守住了，補給車今天過得來。','南部的登陸場這兩天沒有新的船靠岸。','昨天丟掉的那個里，晚上拿回來了。','北部的港口還在我們這邊。'], hold:['兩邊同意先交換傷患。','救援車隊今天可以走指定的路。只有早上兩個小時。','談判的時間表出來了，寫到下個禮拜。','兩邊各退了五百公尺，中間空出一條路。','交換傷患完成了。回來的人名今天念了一次。']}],
  [1,  -2,{move:['北部的登陸場被切成兩塊。收音機念了兩遍。','南部有一段海岸線拿回來了。念的人聲音有一點抖。','對面的船往外海退了。沒有說為什麼。'], hold:['地面停火了六個小時。天上沒有停。','兩邊的代表一起出現在照片裡。沒有握手，但是坐在同一張桌子。','最難的那一條談好了，剩下的是時間。']}],
];
/** 從第一天推到第 d 天：那天早上聽到什麼、停火日估在哪一天。最後兩天內定案，不再變 */
function warAt(d){
  let end=WAR_MIN+3+Math.floor(warRand('base')*8), news=null, moved=0; const used={};      // 同一類的消息輪流用，用完才重來
  for (let n=2;n<=d;n++){
    if (end-n<=1){ news=null; moved=0; continue; }
    const r=warRand('n'+n), row=WAR_NEWS.find(x=>r<x[0])||WAR_NEWS[3], was=end;
    end=Math.min(WAR_MAX, Math.max(WAR_MIN, n+1, end+row[1]));
    moved=end-was; const st=warStage(n), k=st+moved, L=(WAR_NEWS.find(x=>x[1]===moved)||row)[2][st]; used[k]=(used[k]??Math.floor(warRand('t'+k)*L.length))+1; news=L[used[k]%L.length];
  }
  return {end, news, moved, left:end-d};
}
const warNow = () => warAt(warDay());
/** 今天就是停火日（舊存檔可能已經過了那一天，也算今天） */
const warLast = () => warNow().left<=0;
const WAR_HOUR=480;                                             // 停火日的 16:00 生效
/** 估計的範圍：還很遠的時候差得多 */
function warGuess(){
  const {left,end}=warNow(), u=left<=1?0:Math.max(1,Math.round(left*.3)), lean=Math.round((warRand('lean'+warDay())-.5)*u);
  return {end, lo:Math.max(2,left-u+lean), hi:Math.max(3,left+u+lean), left};
}
function warLine(){
  const w=warNow(), g=warGuess();
  if (w.left<=0) return `<b>今天下午四點停火。</b>兩邊都簽了。在那之前，外面不會比較安靜。`;
  if (w.left===1) return `<b>停火協議簽了，明天下午四點生效。</b>站裡沒有人歡呼。大家都在算明天下午四點還有多久。`;
  return `${w.news||''}<b>大家估計，再 ${g.lo} 到 ${g.hi} 天。</b>${w.moved>0?'比昨天說的更晚。':w.moved<0?'比昨天說的早了一點。':''}`;
}
/** 時間軸：走過的日子、今天、估計停火的範圍 */
function warBar(){
  const d=warDay(), g=warGuess(), first=DAY_SHIFT+4, a=g.left<=1?g.end:d+g.lo, b=g.left<=1?g.end:d+g.hi, n=Math.max(WAR_MAX,b,d);
  return `<div class="warbar" role="img" aria-label="今天是${dayName(DAY)}，估計停火在第 ${a}${b>a?` 到 ${b}`:''} 天">${Array.from({length:n},(_,i)=>i+1).map(k=>`<i class="${k===d?'now':k<d?(k>=first?'mine':'past'):k>=a&&k<=b?'end':''}">${k===d||k===1||k===a||(k===b&&b>a+2)?`<b>${k}</b>`:''}</i>`).join('')}</div>${g.left>0?'<small class="warkey">橘色是今天，綠色是估計停火的日子</small>':''}`;
}
/** 下班檢討只放這一小塊：長的那一段早上看過了 */
const warShort = () => `<div class="war"><p>${S.who?`<b>${WAR_STAGE[warStage()].n}。</b>`:''}明天早上會有新的消息。</p>${warBar()}</div>`;
const warHtml = () => `<div class="war"><div class="wartop"><div><p><b>${WAR_STAGE[warStage()].n}。</b>${WAR_STAGE[warStage()].d(LANDINGS())}</p><p>${warLine()}</p></div>${warMap()}</div>${warBar()}</div>`;
/* 憑印象畫的簡圖：登陸場在哪裡、多大，這一站在哪裡。運動戰的線每天在動，用虛線；僵持以後是實線。不是真的地形，也不標地名 */
const ISLAND='M75.7 9.3L84.9 15.5L95.9 23.2L88.5 32.8L90.2 44.8L80.5 64L74.8 90.4L67.8 114.4L58.6 131.2L48.5 150.4L45.4 172L39.7 167.2L35.3 151.8L26.5 145.6L19.9 137.4L11.5 120.2L10.6 109.6L14.6 95.2L15.9 81.8L26.5 68.8L33.5 54.4L41 38.6L52 23.2L63 17.4L70.4 13.6Z';
function warMap(){
  const d=warDay(), hold=warStage()==='hold', two=LANDINGS()===2, wob=k=>hold?0:(warRand('front'+k+d)-.5)*4;
  const L=[[50,25,hold?19:12+Math.min(6,d)+wob('n')], [10,112,hold?10:6+Math.min(3,d/2)+wob('a')], ...(two?[[27,147,hold?8:6+wob('b')]]:[])];
  return `<svg class="warmap" viewBox="-22 0 130 178" role="img" aria-label="簡圖：北部有一個最大的登陸場，南部有${two?'兩個':'一個'}，這一站在南部"><clipPath id="wm-land"><path d="${ISLAND}"/></clipPath>
    <path class="land" d="${ISLAND}"/><g clip-path="url(#wm-land)">${L.map(([x,y,r])=>`<circle class="front${hold?' hold':''}" cx="${x}" cy="${y}" r="${r.toFixed(1)}"/>`).join('')}</g>
    ${L.map(([x,y,r],i)=>`<path class="come" d="M${(x-r-(i?9:15)).toFixed(1)} ${y-(i?2:8)}L${(x-r*.55).toFixed(1)} ${y}"/>`).join('')}
    <circle class="here" cx="36" cy="126" r="3.4"/><text class="here" x="43" y="129.6">這一站</text><text x="4" y="13">主戰場</text></svg>`;
}
/* ---------- 天上 ---------- */
const SKY_LINE = {
  jet: ['飛機的聲音很低，從頭上過去。過了幾秒，南邊悶響了兩聲。','警報器響到一半停了。遠處的爆炸先到，震動後到。','兩架，也可能三架。大家抬頭看天花板，像看得到一樣。','轟的一聲在很遠的地方。架上的瓶子輕輕碰在一起。',
    '聲音從北邊來，往南邊去。大家等了一下，沒有掉下來。','飛得很高，只有聲音。有人把孩子的耳朵摀起來，又放開。','連續三聲，一聲比一聲遠。蘇護理師數完才繼續寫紀錄。','燈閃了一下。遠處那一聲過了一會兒才到。','車道口的鐵門自己震了幾下，然後停住。'],
  drone: ['嗡嗡聲從車道口過去，停了一下，又走了。','頭上有好幾台，聲音高低不一樣。沒有人再去數。','嗡嗡聲繞了一圈回來。窗口前的人自己往裡面站了一步。','遠處劈啪一聲，嗡嗡聲少了一個。剩下的還在。','有一台停在上面不動。周護理師把手電筒關掉。',
    '聲音從左邊到右邊，花了很久。','嗡嗡聲忽然變大，又忽然沒有。沒有人知道是飛走了還是掉下來。','外面有人跑進來，喘了一下才說：「它跟著我走。」','兩台飛得很低，影子從坡道上面滑過去。','遠處有東西掉下來，聲音很小。過了十分鐘才有人敢去看。','聲音還在。大家已經可以一邊聽一邊吃飯了。'],
};
const ATR_USE=18;                                               // 神經性毒劑那一題一次用掉幾支
/** 今天天上的安排：開局選過身分才有。密度和種類看戰局 */
function planSky(){
  const d=warDay(), st=warStage(), [n,drone]=WAR_STAGE[st].sky, more=LANDINGS()-1, N=n+more+(keyedRand('sky')<.5?1:0);
  for (let i=0;i<N;i++) S.pending.push({at:20+(i+.15+.7*keyedRand('sky'+i))*680/N, sky:keyedRand('skyk'+i)<drone?'drone':'jet', i});
  // 非傳統武器是僵持以後的事；在那之前只會是工廠的氯氣外洩
  // 不會連兩天來：運動戰三天一次；僵持以後隔天一次，三種輪著來
  const c=JOBS.find(j=>j.kind==='cbr'), all=[CBRNE,...CBRNE_MORE], turn=Math.floor(warRand('cbr')*6), h=d-HOLD_FROM()+turn%2;
  if (st==='move' ? (HOLD_FROM()-d)%3!==2 : h%2!==1){ if (c) JOBS.splice(JOBS.indexOf(c),1); }
  else { const x=st==='move'?all.find(o=>o.id==='cbr2'):all[((h-1)/2+turn)%all.length]; if (c) JOBS.splice(JOBS.indexOf(c),1);
    // 解毒劑那一題寫的是架上還有得算；連一次用量都沒有的時候，這一天就不排
    if (x.id!=='cbr1' || drugById.atr.have>=ATR_USE) JOBS.push({...x, kind:'cbr', t:c?c.t:freeTime('cbr',300,600)}); }
  // 運動戰的時候，警報比較常響
  if (st==='move' && d>1 && keyedRand('raid')<.5 && !JOBS.some(j=>j.kind==='evt'&&j.id==='raid')) JOBS.push({kind:'evt', id:'raid', t:freeTime('raid',200,560)});
}
function skyPass(c){
  const L=SKY_LINE[c.sky], k=S.skyN=(S.skyN??Math.floor(keyedRand('skyl')*20))+1; log(L[k%L.length],'l-warn');
  if (c.sky==='jet'){ shake=Math.max(shake,.35); if (M) M.farFlash=1; sfx('jet'); }
  else { S.buzz=S.t+3; if (S.stage<3) S.expo=Math.min(EXPO_AT[2]-1,S.expo+1.5); }
}
/** 停火日的下午四點。之後天上不再有東西，但窗口前的人還在 */
function stepWar(){
  if (S.peace || S.t<WAR_HOUR || S.over || !warLast()) return;
  S.peace=true; S.expo=Math.min(S.expo,EXPO_AT[1]-1);
  for (let i=JOBS.length-1;i>=S.nextJob;i--) if (JOBS[i].kind==='evt' && ['raid','comms'].includes(JOBS[i].id)) JOBS.splice(i,1);
  S.pending=S.pending.filter(c=>!c.boom && !c.sky);
  // 停火以後才會有人問的：兩題諮詢、一題衛教
  if (S.who) [...keyedShuffle(PHASE_CON.filter(j=>j.stage==='peace'),'peace').slice(0,2),...PHASE_EDU.filter(j=>j.stage==='peace')].forEach((j,i)=>JOBS.push({...j,t:Math.round(S.t+18+i*50+keyedRand('peace'+i)*20)}));
  { const rest=JOBS.splice(S.nextJob).sort((a,b)=>a.t-b.t); JOBS.push(...rest); }
  log('停火生效。','l-key'); dirty.top=dirty.detail=true; redrawBoard(); if (M && M.day) M.day.k=-1;
  whenFree(()=>openModal(`<h1>停火</h1><p class="kicker">${clock(S.t)} · ${dayName(DAY)}</p>
    <p>最後一聲是三點五十幾分。然後就沒有了。</p>
    <p>沒有人說話。過了一會兒，有個孩子問：「結束了嗎？」周護理師說：「外面的結束了。」</p>
    <p>窗口前還有人在排隊。</p>
    <div class="btnrow"><button class="pbtn" id="ok">下一位</button></div>`, ()=>{ $('ok').onclick=()=>closeModal(); }));
}
/** 從進站那一天累計到現在：接續的每一天往後加（carry.js 帶過來；較早的存檔沒有這一塊，就從今天算起） */
function soFar(){
  const p=CARRY&&CARRY.sum||{}, n=k=>Number.isFinite(p[k])?p[k]:0;
  return {days:n('days')+1, rx:n('rx')+S.dispensed, stop:n('stop')+S.blocked, err:n('err')+S.errors,
    ask:n('ask')+S.jobs.filter(j=>['con','edu','lang','odd','wq'].includes(j.kind) && j.status==='done').length};
}
/* ---------- 最後一頁 ----------
   照開局選的背景收尾：那些句子不是裝飾，是在這裡等著。 */
const PEACE = {
  family:{here:'你上樓，家人的燈還亮著。這一次你沒有要再下去。', far:'電話打通了。響到第四聲，有人接起來。', lost:'傍晚，手機震了一下。是一個不認識的號碼，說：「是我，我借別人的電話。」'},
  why:{sent:'公文上的日期早就過了。你把它摺起來，夾在值班表後面。', ruin:'你想回去看看那個地方。就算只剩一面牆，你也知道調劑檯原本在哪裡。', brought:'你扶進來的那個人，上禮拜自己走出去了。', chose:'那盞燈還亮著。你把它關掉，又打開。', stuck:'橋還沒有修好。但是現在你可以慢慢等了。'},
  mind:{missed:'那張處方你還是記得。只是後面又多了很多張，你有攔下來的。', patient:'今天沒有人空手走。', promise:'你答應過會回去。明天早上就出發。', proof:'沒有人再問你撐不撐得住。'},
};
function peaceHtml(){
  const w=me(), first=DAY_SHIFT+4, n=warDay()-first+1, line=k=>k==='mind'&&w.mind==='missed'&&!soFar().stop?'那張處方你還是記得。':PEACE[k][w[k]]||'';
  const out=DRUGS.filter(d=>d.have<=0).length, odd=(S.odd||[]).length;
  return `<section class="peace"><h2>這一站開到了最後一天</h2>
    <p>停火在${dayName(DAY)}下午四點生效。你在這裡待了 ${n} 天。</p>
    <p>${soFar().days>1?'這幾天':'今天'}，你交出去 <b>${soFar().rx}</b> 份藥，攔下 <b>${soFar().stop}</b> 張有問題的處方，回答了 <b>${soFar().ask}</b> 個人。${soFar().err?`有 <b>${soFar().err}</b> 次出了錯，你都記得是誰。`:'沒有一次給錯。'}</p>
    <p>架上有 ${out} 項是空的${odd?`，另外 ${odd} 樣本來不屬於這裡`:''}。帳本最後一頁寫著今天的日期。</p>
    ${w.from?`<p>${line('mind')}${line('why')}${line('family')}</p>`:''}
    <p>晚上八點，夜班沒有藥師。你把燈留著。</p></section>`;
}
