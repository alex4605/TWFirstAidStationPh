"use strict";
/* 還開著 STILL OPEN — 這一輪可以怎麼結束
   停火（js/game/peace）和自己走出去（js/game/leave.js）以外，20:00 下班以後，有時候會有人來找你談：
   有人來輪替、醫師要你躺下、家人來接你、隔壁站沒有藥師了、整站要撤。
   答應了，這一輪就到這裡；不答應就繼續，同一件事過幾天可能再問一次。沒有哪一種比較好，也不打分數。
   when：今天有沒有可能。p：可能的話，多常真的來。ask：來的人說的話。no：你說再待一陣子，對方怎麼回。end：最後一頁。fx：不答應的那晚留下來的東西。 */
const DAYS_IN=()=>DAY-3, FAREWELL_GAP=3;                    // 在這一站第幾天；不答應之後，隔幾天才會再問同一件事
const FAREWELL={
  evac:{n:'整站撤離', who:'站長', p:.4, yes:'跟大家一起走', stay:'我留到最後一車', when:()=>DAYS_IN()>=2&&(postNow().t>2||postNow().t>1&&frontGo('in')),
    ask:['站長把燈關掉一半，才把大家叫過來。「上面的命令，今晚開始往後撤。病人先走，東西能帶多少算多少。」','他看著你：「藥的部分聽你的。你坐第二台，跟留觀的人一起。可以嗎？」'],
    no:'站長看了你很久。「好。那第二台先讓給病人。」到了半夜，命令又改了：先不撤，守著。',
    end:['你花了四十分鐘，把架上的藥分成三種：現在要用的、路上可能用到的、帶不走的。帶不走的，你寫了一張清單，貼在門後面。','車子沒有開燈。留觀區的人一個靠著一個，你坐在冰桶旁邊，一路用手扶著它。','天快亮的時候，車停在另一個地下室的門口。有人從裡面走出來，看到你的白袍，第一句話是：「有藥師？太好了。」','站長在新的那面白板上，寫的還是原來的站名。']},
  rest:{n:'醫師要你躺下', who:'張醫師', p:.7, yes:'好，我躺下', stay:'我還可以', when:()=>DAYS_IN()>=2&&S.fatigue>=88,
    ask:['張醫師把你手上的藥袋拿走，放在桌上。「你剛剛同一張單看了四次。」','「我現在是用醫師的身分跟你說話。後面那個站還有床，車子一個小時後走。你去睡，睡到自己醒。」'],
    no:'「那你現在去坐著，坐十分鐘，我看著你坐。」他真的拉了一張椅子，坐在你對面。', fx:-10,
    end:['你本來只想閉一下眼睛。','醒來的時候是下午，窗戶有光。你花了一點時間才想起來，已經很久沒有在有窗戶的地方睡覺。','護理師說你睡了十九個小時，中間有人打電話來問你好不好，打了三次，都是同一個站。','桌上有一張紙，是張醫師的字，還是很難認。你認了一會兒，寫的是：「這邊有人。慢慢來。」']},
  family:{n:'家人找來了', who:'守門的人', p:.3, yes:'我跟你回去', stay:'再給我幾天', when:()=>DAYS_IN()>=3&&['far','lost'].includes(me().family),
    ask:['守門的人下來叫你，說上面有人找，還說了你的小名。','你走上坡道。那個人瘦了，鞋子是別人的，站在路障旁邊，不敢相信地看著你。「我問了九個急救站。」','過了很久，才說第二句：「可以回家了嗎？」'],
    no:'「我知道。」對方把一包東西塞給你，是你愛吃的那一種餅乾，已經壓碎了。「我住在收容所，走路二十分鐘。你好了就來。」', fx:-14,
    end:['你下去拿背包。大家都知道了，沒有人說什麼，只有人把你的杯子洗乾淨，放進你的背包裡。','站長送你到坡道口。「藥局的門我會鎖好。」他停了一下，「鑰匙你留著也可以。」','你們走得很慢，一路在說這幾天的事。說到一半，兩個人都停下來，發現路邊有一家店開著，在賣熱的湯。','你把識別證收進口袋，沒有丟掉。']},
  relief:{n:'有人來輪替', who:'站長', p:.4, yes:'好，交給你了', stay:'我再待一陣子', when:()=>DAYS_IN()>=2,
    ask:['站長帶了一個人進來，背著很大的背包，識別證別得很正。「辛苦您了。這位也是藥師，來跟您輪替的。」','「您願不願意先去後面休息一陣子？這裡我們會顧好。不想走，在站裡休息一兩天也可以。」'],
    no:'站長點點頭。新來的藥師把背包放下：「那我今晚先幫你看著，你去睡。明天一早我去下一站。」', fx:-14,
    end:['你帶著新來的藥師走了一圈：哪一格抽屜會卡住、冰箱的門要推兩次、哪一床的人會說自己沒事，其實有事。','交接寫了三頁。寫到最後，你加了一行：「累的時候去坐那張椅子，那張比較好坐。」','車子來的時候，護理師跑出來，把一包分裝袋塞給你。裡面沒有藥，是每個人寫的一張小紙條。','你在車上睡著了。醒來的時候，第一件事是看時間，想到該量冰箱的溫度。然後才想起來，今天有人會去量。']},
  move:{n:'去隔壁站', who:'站長', p:.3, yes:'我過去', stay:'我留在這裡', when:()=>DAYS_IN()>=3&&!!S.who&&warDay()>1&&netNow().gone.length>0,
    ask:['站長把無線電放下來。「隔壁站打來的。他們的藥師前天走了，現在是護理師在配藥，一邊配一邊哭。」','「上面說可以派一個人來這裡頂，是學生，快畢業了。你過去，這裡她先撐著。你覺得呢？」'],
    no:'站長拿起無線電，把你說的話轉過去。對面安靜了一下，說：「那可以每天晚上問他問題嗎？」你說可以。',
    end:['學生來的時候，把你寫的標籤一張一張拍下來。「我怕我會忘記。」你說忘記了就打來問。','隔壁站比這裡小，調劑檯是一張乒乓球桌。護理師看到你，把手上的處方放下來，走到外面站了一會兒。','你把白袍掛好，從第一格抽屜開始整理。','晚上八點，無線電響了。是那個學生，問的第一個問題很好。']},
};
/** 今晚有沒有人來找你談。看種子和第幾天，不抽主亂數 */
function farewellNow(){
  if (S.peace || S.left) return null; const no=S.endNo||[];
  return Object.keys(FAREWELL).find(k=>{ const F=FAREWELL[k]; if (S.rest && !['evac','family'].includes(k)) return false;      // 有人代班的這幾天，不再問輪替
    return F.when() && !no.some(x=>x[0]===k&&DAY-x[1]<FAREWELL_GAP) && keyedRand('bye'+DAY+k)<F.p; })||null;
}
/** 問你。then：說「再待一陣子」之後接著做什麼 */
function askFarewell(k,then){
  const F=FAREWELL[k], days=k==='relief'?restMax():0, rest=n=>()=>{ (S.endNo=S.endNo||[]).push([k,DAY]); closeModal(false); startRest(n); then(); };
  openModal(`<h1>${F.n}</h1><p class="kicker">20:00　·　${dayName(DAY)}　·　白班結束</p>
    <div class="note"><b>${F.who}</b></div>${F.ask.map(t=>`<p class="mlede">${t}</p>`).join('')}
    <p class="sm">答應了，這一輪就到這裡。不答應就照常過今晚，過幾天可能還會再問你。兩個都可以。</p>
    ${days?`<div class="note">你也可以不走。<b>請他代班${days>1?'一兩天':'一天'}，你留在站裡休息</b>：白天晚上都不接單，想睡就睡，站裡隨便走。休完再回來值班。</div>`:''}
    <div class="btnrow"><button class="pbtn" id="fw-stay">${F.stay}</button>${days?'<button class="gbtn" id="fw-rest1">休息一天</button>':''}${days>1?'<button class="gbtn" id="fw-rest2">休息兩天</button>':''}<button class="gbtn" id="fw-go">${F.yes}</button></div>`,
    ()=>{ $('fw-stay').onclick=()=>{ (S.endNo=S.endNo||[]).push([k,DAY]); if (F.fx) S.fatigue=Math.max(0,S.fatigue+F.fx); log(`${F.n}：你說你再待一陣子。`,'l-key'); dirty.top=true;
        openModal(`<h1>${F.n}</h1><p class="mlede">${F.no}</p>${F.fx?'<p class="sm">今晚有人幫你看著一陣子，比較不累。</p>':''}<div class="btnrow"><button class="pbtn" id="fw-on">繼續</button></div>`,()=>{ $('fw-on').onclick=()=>{ closeModal(false); then(); }; }); };
      if ($('fw-rest1')) $('fw-rest1').onclick=rest(1); if ($('fw-rest2')) $('fw-rest2').onclick=rest(2);
      $('fw-go').onclick=()=>{ closeModal(false); endRun(k); }; });
}
/** 這一輪結束。how：FAREWELL 的代號，或 'leave'（自己走出去） */
function endRun(how){
  const H=S.helpers.filter(r=>r.active&&!r.away);
  const E=eveOn()?S.eve:null; S.leave=null;
  S.left={how, night:!!E, t:E?720+E.min:S.t, far:Math.max(0,postNow().t), n:S.jobs.filter(j=>j.status==='done').length, who:H[0]?H[0].h.name:'護理師', wait:pending().length};
  S.eve=null; clockOut(); $('btn-aar').textContent='最後一頁'; saveNextDay(); openLeft();
}
/** 最後一頁 */
function openLeft(){
  const L=S.left, F=FAREWELL[L.how], d=DAYS_IN(), all=soFar(), T0=F?F.end:leftText();
  openModal(`<h1>${F?F.n:'你離開了'}</h1><p class="kicker">${dayName(DAY)}　·　${placeOf().n}急救站</p>
    ${T0.map(t=>`<p class="mlede">${t}</p>`).join('')}
    <div class="note">${d>1?`你在這裡待了 ${d} 天。`:''}${L.n?`今天你做完了 <b>${L.n}</b> 件事`:'今天才剛開始'}${all&&all.rx>0&&d>1?`，這幾天一共配了 <b>${all.rx}</b> 張處方`:''}。${L.n||d>1?`你幫過的那些人，不會因為你${F?'休息':'離開'}就不算。`:''}</div>
    ${debugHtml()}
    <div class="btnrow"><button class="pbtn" id="again">再跑一場</button>${F?'<button class="gbtn" id="fw-aar">看今天的檢討</button>':''}<button class="gbtn" id="tomenu">回主選單</button><button class="gbtn" id="lv-x">關閉</button></div>`,
    ()=>{ $('again').onclick=()=>reloadTo(newSeed(),4,'new'); $('tomenu').onclick=openMenu; $('lv-x').onclick=()=>closeModal(false); if ($('fw-aar')) $('fw-aar').onclick=()=>{ closeModal(false); endGame(); }; });
}
