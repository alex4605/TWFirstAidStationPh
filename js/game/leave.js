"use strict";
/* 還開著 STILL OPEN — 走出去，不回來
   走上地面以後，白天夜裡都可以離開。不打分數、不說後果：沒有人會怪你。
   走到路口之前都可以回頭；過了路口，這一輪就到這裡。狀態在 S.leave（正在走）、S.left（已經結束）。 */
const LEAVE_V=1.7;
/** 守門的人聽到你要走，說的話。一天一句 */
const LEAVE_SAY=['他看了看你的包包，把路障拉開一個人寬的縫。「往南邊，靠著牆走。」','「昨天也有一個。」他沒有問你為什麼。「路口那邊有碎玻璃，走慢一點。」','他把自己的水壺拿下來，倒了一半到你的瓶子裡。「不用還。」','「我家也在那個方向。」他說完，就把頭轉回去看天空了。'];
/** 夜裡上面只剩守夜的人 */
const LEAVE_NIGHT=['守夜的人把手電筒遮到剩一條縫，照著路障旁邊的空隙。「靠牆走，不要開燈。聽到聲音就蹲下。」','「晚上走，比較不會被看到。」他想了一下，「你也比較看不到路。慢慢走。」','守夜的人把自己的反光背心翻過來看了看，又穿回去。「你身上的白袍先脫掉，太亮了。」','「天亮再走也可以。」他說，「不過我知道，有些人就是睡不著。」'];
const LEAVE_FOR={lost:'你有家人還沒有聯絡上。你想自己去找。', far:'你的家人在外縣市。你想回到他們身邊。', here:'你的家人就在樓下的避難區。你可以帶他們一起走。'};
const leaveWhy=()=>LEAVE_FOR[me().family]||'你想離開這裡。';
/** 先問一次。這裡不勸，也不嚇 */
function askLeave(){
  const E=eveOn();
  openModal(`<h1>走出去，不回來？</h1><p class="kicker">${E?eveClock():clock(S.t)}　·　${dayName(DAY)}　·　地面層</p>
    <p class="mlede">${leaveWhy()}</p>
    <div class="note">沒有人會怪你。你不是第一個想趕快找到家人的人，也不是第一個想離開這個地獄的人。<br><br>${byDay(E?LEAVE_NIGHT:LEAVE_SAY)}</div>
    <p class="sm">走到路口之前，都可以回頭。過了路口，這一輪就到這裡，不會有評分。</p>
    <div class="btnrow"><button class="pbtn" id="lv-stay" data-esc>再待一下</button><button class="gbtn" id="lv-go">走出去</button></div>`,
    ()=>{ $('lv-stay').onclick=()=>closeModal(); $('lv-go').onclick=()=>{ closeModal(); startLeave(); }; });
  log(`你跟${E?'守夜的人':guardOf().n}說，你想離開。`,'l-key');
}
function startLeave(){
  if (!upOn() || S.task) return; hush(); S.meetAsk=null;
  S.leave={pts:[[UP.x+2.2,UP.z-1],[UP.x+4.7,UP.z-5.5],[UP.x+4.7,UP.z-21]]}; if (eveOn()){ S.eve.go=null; S.eve.said='你沿著牆往路口走，手摸得到牆。後面沒有人叫你。'; } else { S.gate.said={who:'',t:'你沿著牆往路口走。後面沒有人叫你。'}; S.gate.look=null; } dirty.detail=true;
}
/** 回頭。走回車道口前面，時間照算，沒有人問 */
function leaveBack(){ if (!S.leave) return; S.leave=null; player.pos=upClamp(player.pos[0],player.pos[1]).slice(); player.yaw=0; player.face=null; if (eveOn()) S.eve.said='守夜的人聽到腳步聲，先用手電筒照了一下地上，才認出是你。他什麼都沒有問。'; else S.gate.said={who:guardOf().n,t:'他看到你走回來，把路障又拉開一次，什麼都沒有問。'}; dirty.detail=true; }
/** 每一格：往路口走。用真實時間，沒有 3D 也一樣 */
function tickLeave(raw){
  const V=S.leave; if (!V || !$('modal').hidden) return; if (!upOn()){ S.leave=null; return; }
  let left=LEAVE_V*raw; const p=player.pos;
  while (V.pts.length && left>0){ const [x,z]=V.pts[0], dx=x-p[0], dz=z-p[1], d=Math.hypot(dx,dz); if (d<=left){ p[0]=x; p[1]=z; V.pts.shift(); left-=d; } else { p[0]+=dx/d*left; p[1]+=dz/d*left; player.face=player.yaw=Math.atan2(dx,dz); left=0; } }
  if (!V.pts.length) endRun('leave');
}
/** 最後一頁的字（openLeft 在 farewell.js）。只寫看得到的事 */
function leftText(){
  const L=S.left, kin={here:'家人走在你前面，一直回頭確認你有沒有跟上。', lost:'你把手機拿出來看了一次，又放回口袋，繼續走。', far:'你在心裡算，照這個速度，要走幾天才會到。'}[me().family]||'你沒有回頭看。';
  const road=['路上有公車站、有檢查哨，也有跟你一樣揹著包包的人。有人問你要去哪裡，你說了一個地名，他說順路。','往南的路上車子很慢，你走得比車子快。有一台皮卡停下來，車斗裡的人往旁邊擠了擠，空出一個位置。','你照他們教的，走有屋簷的那一邊，聽到聲音就停。走了兩個多小時，才第一次看到沒有破的窗戶。','前面一段路你是用跑的。停下來的時候，身邊有三個不認識的人，大家都在喘，有人遞給你一瓶水。'][L.far];
  if (L.night) return [`${clock(L.t)}，你走過路口。白袍留在行軍床上，摺好了。`, kin,
    ['街上沒有燈，月亮照得到的那一半比較亮。你走另外一半。走到天快亮，第一班公車從後面慢慢開過來，門是開著的。','你走一段，停一段。有人在騎樓底下小聲叫你，是一家四口，也在等天亮。你們後來一起走。','天邊一直有光，一下一下的。你背對著它走，影子在前面，一下有，一下沒有。','有兩次你趴在水溝旁邊，等聲音過去。第三次站起來的時候，天已經有一點灰了，你看到前面有人在揮手。'][L.far],
    `站裡的人在睡。夜班的${L.who}來找你問事情，行軍床上只有白袍，和你寫好的字條：冰箱幾點要看、哪一床的人要多看幾次。`,
    `隔天早上點名，這一站還是有人回答。`];
  return [`${clock(L.t)}，你走過路口。白袍摺好，放在最上面那張椅子上。`, kin, road,
    `站裡的人過了一會兒才發現。${L.who}把調劑檯的燈留著，把你寫的標籤一張一張看過，說：「字很清楚。」${L.wait?`等著的 ${L.wait} 個人，護理師請他們再坐一下。`:'窗口前面沒有人在等。'}`,
    `隔天早上點名，這一站還是有人回答。`];
}
