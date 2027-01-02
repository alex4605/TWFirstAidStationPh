"use strict";
/* 還開著 STILL OPEN — 開場簡報與設計文件 */

/* ---------- 11. 開場與設計文件 ---------- */
function openDoc(back){
  openModal(`<h1>還開著 STILL OPEN</h1>
  <p class="kicker">設計文件 v1.11　·　藥師視角（EMT-2）　·　受困情境　·　單人 3D 訓練版　·　手機可玩</p>
  <div class="note warn">本系統為決策訓練輔助工具，不能取代任何正式訓練、認證課程或臨床指導。
    所有調劑、給藥與現場處置決策，於實務中應依所屬機構規範、藥事與緊急醫療救護相關法規、
    現行臨床指引及醫療指導醫師之指示為準。遊戲中的品項、劑量與情境為訓練用之簡化模型。</div>

  <p style="color:var(--ink-faint)">前半是七條<b>設計原則</b>；後半是<b>版本沿革</b>（新的在前，點開看細節；各段描述的是該版當時的狀態）。</p>

  <h2>設計原則 1. 為什麼是藥師（而且是 EMT-2）</h2>
  <p>依指引附表，第一類急救站白班編制藥師 <b>1 人</b>、夜班 <b>0 人</b>。這個編制決定了整個遊戲的張力：你是全站藥品供應的單點，離開藥局的每一分鐘調劑都沒有人做。</p>
  <p>而指引同一張表也寫著，藥師「<b>除本職學能外，提供基礎傷病患健康監測與醫療作業</b>」。本版把這句話具體化成 EMT-2 資格：你可以做生命徵象評估、給氧、基本氣道、CPR 與 AED、止血包紮、骨折固定，以及<b>建立靜脈路徑與輸液</b>。你不能做的是進階氣道與未經醫囑或線上醫療指導的藥物給予——遊戲會在你越線時記入 P9。</p>
  <p>所以當有人在領藥窗口倒下、當打擊後有隊員被層架壓到、當留觀床上的孩子開始抽搐，而醫護都在別的地方時：<b>你是最近的人，而且你有資格。</b>代價是佇列在你背後繼續長高。</p>

  <h2>設計原則 2. 一個佇列，很多種事</h2>
  <p>處方、諮詢、衛教、窗口一問、現場處置、護理師的求援、床邊核對、溫度紀錄、來幫忙的人、補給與徵調、外來品項、窗口前的人、
    錯誤之後回來找你的人——全部進同一個佇列、共用同一段時間。<b>這才是真正的兩難</b>：不是「要不要攔這張處方」，
    而是「現在有一張 STAT 處方、一個護理師在窗口等答案、一個家長在問藥水怎麼量，你先做哪一個」。</p>
  <p>題目的原則是<b>錯誤選項要像真的</b>：同事、家屬、病人真的會說的話，幾乎都對、只錯一個關鍵。猜最長的、猜第一個，都不會比亂猜好。</p>

  <h2>設計原則 3. 節奏與後果</h2>
  <p>白班 08:00–20:00，720 遊戲分鐘；1 實秒 ＝ ${MIN_PER_SEC} 遊戲分鐘，×1 全場約 30 分鐘。一場約 80 項工作，將近一半是處方，再加上要自己動手的檯面工作：上午平穩、大量傷患一次、
    傍晚有慢性病領藥高峰與夜班交接，另有兩次「三件事同時到」。<b>新事件自動暫停</b>預設開啟——訓練的重點是決策品質，不是反應速度。</p>
  <p>決定有後果，而且後果是延遲的：配錯的藥半小時後從護理師嘴裡回來、白天沒處理好的事夜裡再出現一次、
    今天沒記的帳，明天早上更對不起來。走出藥局要時間，累了五對不會自己跳出來。</p>

  <h2>設計原則 4. 藥品是真的</h2>
  <p>藥品架與冰箱的品項、劑型與七日儲備量取自指引<b>附件四（急救藥箱）</b>與<b>附件六（庫備醫藥品）</b>。所以稀缺是真的稀缺：
    <code>Insulin Actrapid ×2</code>、<code>Morphine ×10</code>、<code>Fentanyl ×5</code>、
    <code>CaCl₂/Glucose ×20</code>、<code>破傷風類毒素 ×350</code>、
    <code>Acetaminophen 120mg/5mL 兒童藥水 ×30 瓶</code>。冰箱（附件五 G3）掛在發電機上。
    標準的開場是第四天：用掉了四成到八成，而且帳面跟架上對不起來。越晚進站，本站的藥越少，搜刮來的越多。</p>

  <h2>設計原則 5. 外面的世界</h2>
  <p>急救站不在真空裡。戰線會進退，港口、油庫、鐵路的消息隔幾天才有結果，附近十間急救站有的關、有的重開。這些會改變當天的油、補給、來看診的人數。
    反過來，你答應或拒絕的事，也會讓某一間站多撐一陣子。<b>消息是從人嘴裡聽來的</b>：有人準、有人慢一天、有人講反，要自己兜。</p>
  <p>聯軍有介入的前提下，結局多半是登陸場被收回，或只剩一小塊。遊戲不演戰術，只演這些事傳到地下室的樣子。</p>

  <h2>設計原則 6. 能力矩陣</h2>
  <div class="tblwrap"><table><tr><th>#</th><th>能力域</th><th>對應機制</th></tr>
    ${Object.keys(COMP).map(k=>`<tr><td>${k}</td><td>${COMP[k][0]}</td><td>${COMP[k][1]}</td></tr>`).join('')}
  </table></div>
  <p>每項為<b>達成／有條件達成／未達成</b>（本場沒有發生的顯示「本場未評估」），附時間戳證據。<b>不給總分</b>——給總分會讓學員優化分數而不是優化判斷。</p>
  <p><b>P1 處方核對</b>另外看有問題的處方處理對了幾成（八成以上達成、五成以上有條件達成），跟其他紀錄取比較差的那一個——
    大部分處方本來就沒有問題，不看就全部照配不能算達成。</p>

  <h2>設計原則 7. 呈現</h2>
  <ul><li><b>不使用配樂。</b>任何配樂都會告訴學員「現在該緊張了」，而現實不會。</li>
    <li>全場只有調劑檯那一盞暖白工作燈是亮的。發電機停機時它會暗下來——那是同一條電路。</li>
    <li>檯面上的處方籃會隨佇列長高。你不用看 UI 就知道自己積壓了多少。</li>
    <li>其他職類的人會走過來站在領藥窗口等你回答。他們站在那裡的時候，時間在走。</li>
    <li>處方會寫在不同的紙上——管制藥品專用處方箋、口頭醫囑紀錄、轉抄單、慢性病連續處方箋、英文處方。同一個錯，在不同的紙上長得不一樣。</li></ul>
  <h2>版本沿革</h2>
  ${HISTORY()}${HISTORY_MID()}${HISTORY_OLD()}
  <div class="btnrow"><button class="pbtn" id="dclose" data-esc>回上一頁</button></div>`,
  ()=>{ $('dclose').onclick=()=>{ if (typeof back==='function') back(); else closeModal(); }; });
}
function openBrief(){
  if (S.off){ openRestDay(); return; }
  const again=DAY>4;                   // 接續的人已經看過說明：先給昨天留下來的，說明收起來
  S.spots=null; S.scoutSay={}; S.go=chiefPlan();
  openModal(`<h1>${again?dayName(DAY)+'早上':'還開著'}</h1>
  <p class="kicker">STILL OPEN　·　民防急救站 PCC 訓練模擬　v1.11　${meLine()}　·　${placeOf().n}（${placeOf().lv}）</p>
  <div class="note warn">本系統為決策訓練輔助工具，不能取代任何正式訓練、認證課程或臨床指導。
    所有調劑、給藥與現場處置決策，於實務中應依所屬機構規範、相關法規、現行臨床指引及醫療指導醫師之指示為準。</div>
  ${carryBriefHtml()}
  ${me().from&&!again?`<div class="story">${storyHtml(me())}</div>`:''}
  ${CARRY?'':`<p><b>${placeOf().n}急救站。</b>${placeOf().bg}</p>
  <p>對外轉診中斷${dayName(DAY)}。本站依「急救站設置參考指引」以第一類規格開設。</p>`}
  <h2>外面的消息</h2>
  ${warHtml()}
  ${worldHtml()}
  ${CARRY?'':`<p><b>現在你是本站唯一的藥師${cert()?`，同時持有 ${cert()}`:''}。</b>白班只有你一位藥師，夜班沒有。</p>`}
  ${CARRY?'<details class="ver"><summary>怎麼玩</summary>':'<h2>怎麼玩</h2>'}
  <ol class="how"><li><b>工作佇列有單子進來。</b>處方、來問問題的人、要你幫忙的人，都排在一起。急的先做。</li>
    <li><b>核對，再決定。</b>處方箋、病人紀錄和庫存對得起來，就去數藥交付；有疑慮，就問開立者、換藥或退回。</li>
    <li><b>每件事都要花時間。</b>放太久，對方會不等你。做到 20:00，交代今晚，再看今天的檢討。</li></ol>${CARRY?'</details>':''}
  ${dutyHtml()}
  <h2>志工今天去哪裡找藥</h2>
  <div id="scoutbox">${scoutPane()}</div>
  ${CARRY?'':'<p style="color:var(--ink-faint)">第一次遇到的工作，畫面上會提示怎麼操作。<b style="color:var(--ink-dim)">空白鍵</b>隨時可以暫停。</p>'}
  <details class="ver"><summary>今天開藥的是這些人</summary>
  <div class="tblwrap"><table class="stack">
    ${PRESCRIBERS.map(d=>`<tr><td style="white-space:nowrap"><b>${d.n}</b></td>
      <td style="color:var(--ink-faint);white-space:nowrap">${d.sp}</td><td>${d.tell}</td></tr>`).join('')}
  </table></div>
  <p style="color:var(--ink-faint)">大部分的處方是對的。看久了會知道，誰容易錯、錯在哪一格。</p></details>
  <details class="ver"><summary>你的一天：會遇到哪些事</summary>
  <div class="tblwrap"><table>
    <tr><td><span class="kind rx">處方</span></td><td>五對核對，然後選一條路：<b>配</b>、<b>配並註記疑慮</b>、<b>先問開立者</b>、
      <b>改用替代品項</b>（要口頭醫囑）、<b>先給第一劑</b>、或<b>退回並說明理由</b>。
      口服要數顆數，針劑要數支數。一支裝多少，處方上不會寫。交付前，手寫的標籤要再對一次。
      處方會寫在六種紙上：一般、管制藥品專用、口頭醫囑、護理轉抄、慢性病連續、外籍醫師的英文處方。</td></tr>
    <tr><td><span class="kind flow">動手的事</span></td><td><b>檯面工作</b>（點收、分裝、排效期、數管制藥、分藥給附近的站）、<b>臨場調製</b>，還有志工搜刮回來的箱子。做對了，後面的時間會變快。</td></tr>
    <tr><td><span class="kind con">有人來問</span></td><td>其他職類的<b>諮詢</b>、病人與家屬的<b>用藥指導</b>、交付時在<b>窗口多問一句</b>的人、
      <b>語言不通</b>的傷患。答錯，有些會回頭變成一張錯的處方。</td></tr>
    <tr><td><span class="kind emt">走出藥局</span></td><td>有人倒下、護理師叫你幫忙、高警訊藥品的<b>床邊核對</b>、每兩小時的<b>冷藏溫度紀錄</b>、
      留觀床邊的衛教。${cert()?`你有 ${cert()}，也有執業範圍`:'基礎照護你也要會；有人倒下時由護理師主責'}；你不在調劑檯前的時候，佇列在背後長高。</td></tr>
    <tr><td><span class="kind help">站上的人與物</span></td><td>來幫忙的避難民眾（查核 → 授權 → 作業簡介；有人的自述是假的）、
      來補給或來徵調的車、看不懂包裝的外來藥品、窗口前吼叫或發抖的人、支援性作業，以及可能的化學災害。</td></tr>
    <tr><td><span class="kind wld">站外的事</span></td><td>外面的人來找你商量。沒有標準答案，也不計分，後果有時候幾天後才來。</td></tr>
    <tr><td><span class="kind fu">錯誤之後</span></td><td>配錯的藥，半小時到一個半小時後會有人回來找你。那時候怎麼回應，也是一個決定。</td></tr>
  </table></div>
  </details><details class="ver"><summary>同時你要顧的</summary>
  <ul><li><b>冰箱。</b>Insulin 全站 ${drugById.ins.book} 支、破傷風類毒素帳面 ${CARRY?drugById.tt.book:stockSince(drugById.tt).book} ${drugById.tt.u}，都在同一台掛在發電機上的冰箱裡。</li>
    <li><b>管制藥品。</b>上鎖、逐筆登記、雙人核對。大量傷患時第一個被跳過的就是它。</li>
    <li><b>紀錄不完整。</b>病人在吃什麼、有沒有在餵母奶，要開口問才知道。</li>
    <li><b>你自己。</b>疲勞到 ${TIRED}，五對不會自己跳出來；到 ${EXHAUSTED}，數藥台也不幫你算。累了就去坐十分鐘。</li>
    <li><b>今晚。</b>路在監視下，你不會下班。20:00 以後要想的是：怎麼撐過今晚，明天早上還能站在這裡。</li></ul></details>
  <details class="ver"><summary>按鍵與操作</summary>
  <div class="tblwrap"><table>
    <tr><td><code>W A S D</code></td><td>移動。<b>調劑必須在藥局內完成</b>。工作單上的「前往」按鈕會帶你走過去（走路要時間）。</td></tr>
    <tr><td><code>Q E</code>、按住滑鼠右鍵拖曳</td><td>轉動視角。右鍵上下拖可以抬頭、低頭</td></tr>
    <tr><td><code>V</code></td><td>拉遠／拉近</td></tr>
    <tr><td><code>空白鍵</code></td><td>暫停／繼續</td></tr>
    <tr><td><code>N</code></td><td>換到下一件，急的在前</td></tr>
    <tr><td><code>1–9　Enter</code></td><td>選第幾個選項；送出</td></tr>
    <tr><td><code>Esc</code></td><td>打開選單：設定、審題、回主選單。手機按右上角的「⋯」。</td></tr>
    <tr><td>手機／平板</td><td>用畫面上的方向鍵移動與轉向，下方分頁切換「工作／處置／藥品／紀錄」。</td></tr>
  </table></div>
  <p style="color:var(--ink-faint)">白班 08:00–20:00。1 實秒 ＝ 0.4 遊戲分鐘，×1 全場約 30 分鐘。
    有新的事會自動暫停，可以慢慢想。</p></details>
  <div class="btnrow"><button class="pbtn" id="start">${CARRY?`開始${dayName(DAY)}`:'我了解，開始白班'}</button>${again&&CARRY?'':'\n    <button class="gbtn" id="rewho">改身分與地點</button>'}
    <button class="gbtn" id="readdoc">先看設計文件 v1.11</button></div>`,
  ()=>{ bindScout(); bindDuty(); $('start').onclick=()=>{ useDeck(); applyWho(); S.started=true; closeModal(false); S.running=true; syncSpeed(); lastSave=S.t-SAVE_EVERY;
      log('白班開始。藥局開設，庫備醫藥品依附件六上架，管制藥品櫃已上鎖。','l-key');
      if (sinceOf().had && !CARRY) log(`本站的藥有 ${DRUGS.filter(d=>d.have<=0).length} 項歸零。架上另外有 ${S.odd.filter(x=>x.old).length} 樣前幾天搜刮回來的，收在藥品架最上面。`,'l-warn');
      log(`冷藏庫 ${S.fridge.toFixed(1)}℃，帳面：Insulin ${drugById.ins.book} 支、破傷風類毒素 ${drugById.tt.book} ${drugById.tt.u}、Oxytocin ${drugById.oxy.book} 支。`,'l-cold'); };
    if ($('rewho')) $('rewho').onclick=openOrigin;
    $('readdoc').onclick=()=>openDoc(openBrief); });
}
