"use strict";
/* 還開著 STILL OPEN — 主迴圈與畫質自動調整 */

/* ---------- 8. 主迴圈 ---------- */
let last=0, shake=0, debris=0;
/* 畫質自適應：依實際幀率在四個等級之間調整，寧可少一點光影也不要卡。
   3 全畫質（桌機含後製光暈）→ 2 關掉後製、陰影每三幀更新一次 → 1 再把像素比降到 1 → 0 關閉陰影。
   2、1 兩級在幀率回穩後會自己升回去；開關陰影要重新編譯材質，所以 0 不再自動往回升。 */
const perf={frames:0, acc:0, level:3, warm:0, bad:0, good:0, shadowEvery:2};
function setShadows(on){
  if (renderer.shadowMap.enabled===on) return;
  renderer.shadowMap.enabled=on;
  scene.traverse(o=>{ if (o.material) [].concat(o.material).forEach(m=>{ m.needsUpdate=true; }); });   // 有沒有陰影要重新編譯材質
}
/** 設定裡指定了畫質就固定在那一級，不自動調整 */
function forceQuality(){
  const lv={high:3, mid:1, low:0}[SET.quality];
  perf.warm=0; perf.bad=perf.good=0;
  setQuality(lv==null?3:lv);
}
function setQuality(lv){
  perf.level=lv;
  PP.on = PP.ok && lv>=3;                  // 後製（光暈、調色）只在最高一級
  perf.shadowEvery = lv>=3 ? 2 : 3;
  renderer.setPixelRatio(lv>=2 ? M.basePR : 1);
  setShadows(lv>0);
  onResize();
}
function tuneQuality(raw){
  if (!renderer || SET.quality!=='auto') return;
  perf.warm+=raw;
  if (perf.warm<4) return;                 // 開場載入字型與貼圖的前幾秒不算
  perf.frames++; perf.acc+=raw;
  if (perf.acc<2.5) return;
  const fps=perf.fps=perf.frames/perf.acc; perf.frames=0; perf.acc=0;
  perf.bad = fps<26 ? perf.bad+1 : 0;
  perf.good = fps>=55 ? perf.good+1 : 0;
  if (perf.bad>=2 && perf.level>0){
    perf.bad=0; perf.good=0;
    setQuality(perf.level-1);
    log(['畫面有點吃力，先把陰影關掉了。','畫面有點吃力，解析度先調低了。',
      '畫面有點吃力，光暈和陰影先調低了。'][perf.level]);
  } else if (perf.good>=4 && perf.level>0 && perf.level<3){
    perf.good=0;
    setQuality(perf.level+1);              // 回穩了就升回去，不另外通知
  }
}
const MIN_PER_SEC = PACE.std;   // ×1：1 實秒 ＝ 0.4 遊戲分鐘（白班 720 分鐘 ≈ 30 分鐘實時）。玩家可以在設定裡調
                           // 慢下來是刻意的：字要來得及看完，決定才是決定
/* 讀單：第一次打開一張工作單，先給你時間看完。照字數算，最少 5 秒、最多 24 秒；
   一動手（有工作在進行）、或自己把速度調到 ×4 以上，就照常走。 */
const reading={n:null, left:0};
function readRate(raw){
  if (READ_RATE[SET.read]===1 || S.task || S.speed>2){ reading.left=0; return 1; }
  const j=selJob();
  if (j && j.status==='pending' && !j.seen && cache.detail){
    j.seen=true; reading.n=j.n; reading.left=Math.min(24,Math.max(5,$('detail').textContent.length/(READ_CPS*2))); }   // 一半是按鈕與說明，不用每個字讀
  if (reading.left<=0 || !j || j.n!==reading.n || j.status!=='pending') return 1;
  reading.left-=raw;
  return READ_RATE[SET.read];
}
/* 「動手才走」：時鐘只在你做了決定之後才往前，一次走完那件事要花的分鐘數；看單、想、數藥都不花時間。
   沒有人在等你的時候，時間自己流到下一個人來。 */
const TURN=()=>SET.clock==='turn', TASK_SEC=.7, WALK_SEC=1.1, FLOW={idle:1.5, auto:6, bg:8, skip:20};      // 一件事幾秒演完；其他的是一秒走幾分鐘
let flowRate=0;                                                       // 這一格的時鐘一秒走幾分鐘
/** 有沒有事情在等你決定（幫手正在做的不算） */
const onYou=()=>pending().some(j=>!S.helpers.some(r=>(r.job&&r.job.j===j)||(r.edu&&r.edu.j===j)));
function clockRate(raw){
  if (!S.running || S.over) return 0;
  if (S.off) return S.task ? Math.max(2,S.task.total/REST_SEC) : 0;      // 休息日：時間只在你做事的時候走
  if (!TURN()) return S.speed*PACE[SET.pace]*readRate(raw);
  if (S.task) return Math.max(2,S.task.total/(S.task.walk?WALK_SEC:TASK_SEC));
  if (gateOn()) return 0;                                            // 站在車道口或街上：等你決定要做什麼
  if (S.skip) return FLOW.skip;
  // 有人在等、或剛做完的那一件還攤在面前：雜事先停，讓人看完
  const j=selJob(), hold=onYou() || (!!j && j.status!=='pending');
  if (S.bg && !(S.bg.hold && hold)) return FLOW.bg;
  return hold ? 0 : AUTO() ? FLOW.auto : FLOW.idle;      // 剛做完的那一件還攤在面前：先讓你看完結果
}
/** 往前走這一格。「動手才走」一格可能是好幾分鐘，切成小段走，中間發生的事才會照順序發生 */
function advance(min){
  if (!TURN() && !S.off){ S.t+=min; step(min); return; }
  while (min>1e-9 && S.running && !S.over && $('modal').hidden){
    const dt=Math.min(min,.25,Math.max(1e-7,720-S.t),S.task?Math.max(.001,S.task.remain):1), was=S.task;
    S.t+=dt; step(dt); min-=dt;
    if (S.skipTo && S.t>=S.skipTo) endSkip();
    if (S.task!==was || !clockRate(0)) break;                         // 做完了、有人來了：停下來
  }
}
function loop(now){
  requestAnimationFrame(loop);
  const raw = Math.min(0.1,(now-last)/1000); last=now;
  // 分段做：其中一段出錯，其他的照常跑（js/guard.js）
  const t0=S.t; flowRate=0;
  const ok=TROUBLE.stop || safely('時間',()=>{ autoBg(); flowRate=clockRate(raw); if (flowRate) advance(raw*flowRate); });
  if (ok && flowRate && !troubled()){ selfWatch(); autoSave(); }
  safely('走動',()=>frameWalk(raw,t0));
  safely('畫面',()=>frameDraw(now,raw));
  safely('面板',flushUI);
}
/** 這一格：讀單的提示、來領藥的人、你自己走路 */
function frameWalk(raw,t0){
  const still = S.running && !S.over && (TURN()||S.off ? !flowRate : reading.left>0);
  if (still!==reading.shown){ reading.shown=still; $('readtag').hidden=!still; $('readtag').textContent=TURN()||S.off?'不計時':'讀單'; }
  tickPickups(S.t-t0);
  tickEve(raw); tickRest(raw); tickLeave(raw); stepPlayer(raw); stepGate();
}
/** 這一格要不要畫、畫多細 */
function frameDraw(now,raw){
  /* 對話框蓋住場景時（簡報、事件、AAR），場景只是背景：降到約 10fps 就好，手機會省很多電。
     這段時間的幀率不拿來判斷要不要降畫質。 */
  M.menu=document.body.classList.contains('inmenu');       // 每一格都要更新：開始值班之後，鏡頭要回到藥師背後
  const covered = !$('modal').hidden && !M.menu;           // 主選單的背景要動得順
  /* 對話框或主選單開著時，要緊的是按鈕：上一格背景還沒畫完就不再丟新的；連續兩格都畫得慢，就多歇一會再畫 */
  const behind = !$('modal').hidden;
  /* 你在看單、在想的時候，畫面上只有人在呼吸：每秒三十格就夠，手機比較不燙。一有動作馬上回到全速 */
  if (flowRate || M.menu || shake>.01 || debris>0 || upOn() || M.camS&&(M.camS.fly>0||Math.abs(M.camS.zoom-(player.wide?1:0))>.01||Math.abs(M.camS.yaw-player.yaw)>.01||Math.abs((M.camS.tilt||0)-player.tilt)>.01) || Object.values(player.keys).some(Boolean)) lastBusy=now;
  const idle = !behind && now-lastBusy>IDLE_MS;
  if (drew && (!gpuBusy() || now-lastDraw>8000)){ drew=false; const cost=now-lastDraw; slowN = cost>150 ? slowN+1 : 0; rest = slowN>1 ? Math.min(6000,cost*4) : 0; }      // 第一格要編譯材質，本來就慢，不算
  if (!behind || (!drew && now-lastDraw>=Math.max(rest, covered?100:0))){
    if (!idle || now-lastDraw>=IDLE_GAP){
    render3D(covered || idle || wasIdle ? Math.min(0.1,(now-lastDraw)/1000) : raw); lastDraw=now; drew=behind; wasIdle=idle; if (behind) gpuMark(); } }
  if (!covered && !idle && !(M.menu && rest)) tuneQuality(raw);
}
const IDLE_MS=1200, IDLE_GAP=30;       // 停下來多久才降速；降速之後兩格至少隔幾毫秒
let lastBusy=0, wasIdle=false;
let lastDraw=0, rest=0, slowN=0, drew=false;           // rest：背景歇多久再畫（毫秒）；drew：背景畫了一格，還不知道畫完沒
/* 顯示卡的工作是排隊做的，光看兩格的間隔不知道它畫完了沒：畫完一格插一面旗，旗子到了才算數。舊的 WebGL 沒有旗子，就看間隔 */
let gpuFlag=null;
function gpuMark(){ const gl=renderer && renderer.getContext(); if (gpuFlag && gl) gl.deleteSync(gpuFlag);
  gpuFlag = gl && gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0) : null; if (gpuFlag) gl.flush(); }
function gpuBusy(){ const gl=renderer && renderer.getContext(); if (!gpuFlag || gl.isContextLost()) return false;
  if (gl.getSyncParameter(gpuFlag,gl.SYNC_STATUS)!==gl.SIGNALED) return true;
  gl.deleteSync(gpuFlag); gpuFlag=null; return false; }
function step(dt){
  while (S.nextJob<JOBS.length && S.t>=JOBS[S.nextJob].t){
    const spec = JOBS[S.nextJob++];
    // 有前後關係的處方：條件還沒成立就往後挪，成立不了就不出現
    if (spec.dep){
      const p=patById[spec.dep.pid];
      if (!p.given.some(g=>g.d===spec.dep.given)){
        spec.tries=(spec.tries||0)+1;
        if (spec.tries<8){ const at=S.t+rint(25,45);
          const k=JOBS.findIndex((x,i)=>i>=S.nextJob && x.t>at);   // 只往後面找位置，才不會插到已經走過的那一段
          JOBS.splice(k<0?JOBS.length:k,0,{...spec,t:at}); }
        continue;
      }
    }
    if (heldOutside(spec)) continue;                 // 盤旋得太低：車和志工先不進來
    if (spec.mate){ mateTakes(spec); continue; }      // 今天有兩個人：這一件是同事的（mate.js）
    if (spec.kind==='evt'){ if (spec.id==='raid' && S.who) raidIntro(); if (!worldEvt(spec.id)) fireEvent(spec.id); } else pushJob(spec);
  }
  for (let i=S.pending.length-1;i>=0;i--){
    const c = S.pending[i];
    if (S.t<c.at) continue;
    S.pending.splice(i,1);
    if (c.follow){ pushJob({...FOLLOWUP[c.follow], t:S.t}); log('先前的諮詢回覆帶回了一張處方。','l-warn'); continue; }
    if (c.note){ say(c.note.who, c.note.txt, 5600); continue; }
    if (c.steal){ doTheft(c.steal); continue; }
    if (c.fam){ familyTime(c); continue; }
    if (c.own){ ownMeds(c); continue; }
    if (c.favor){ doFavor(c); continue; }              // 大家知道你會什麼，來找你幫忙
    if (c.odd){ spawnOdd(c); continue; }                 // 清單以外的東西：有人來要、調好的有人來拿
    if (c.mixed){ pickMixed(c.mixed); continue; }
    if (c.boom){ farBoom(); continue; }
    if (c.sky){ skyPass(c); continue; }
    if (c.wld){ worldNews(c.wld); continue; }           // 傳聞有了結果
    if (c.grab){ grabbed(); continue; }
    if (c.draw){ fetchDrawn(); continue; }
    if (c.fu){ spawnFollowUp(c.fu); continue; }        // 給錯的藥，從別人的嘴裡回來
    if (c.wq){ spawnWindowQ(c.wq); continue; }
    if (c.idn){ pushJob({kind:'idn', t:S.t, ...c.idn}); continue; }
    if (c.raidLoss){                      // 警報時沒鎖的那個櫃子
      const t=DRUGS.filter(d=>d.st==='ctrl'&&d.have>0);
      if (t.length){ const d=pick(t), n=Math.min(d.have,rint(1,3)); d.have-=n;
        mark('P3',false,`空襲警報期間管制藥品櫃未上鎖，${drugShort(d)} 短少 ${n} ${d.u}`);
        log(`※ 警報結束後清點：${drugShort(d)} 少了 ${n} ${d.u}。櫃子當時是開的。`,'l-bad');
        dirty.stock=true; }
      continue; }
    if (c.remind){                          // 先給一劑的那張，剩下的要有人回來要
      const r=c.src;
      log(`護理站問 #${num(r)} ${drugShort(r.drug)} 剩下的劑量什麼時候給。`,'l-warn');
      say(pick2(NURSES,r), pick2(['藥師，@ 那張只拿到一劑，後面呢？','@ 下一次的時間快到了，剩下的好了嗎？','我來拿 @ 後面的份。你說先給一劑，我記在交班本上了。','@ 剛剛問我，後面的藥在哪裡。'],r).replace('@',r.pat.nm), 4600);
      continue; }
    const b = c.src;
    if (c.reissue){ pushJob({kind:'rx',pid:b.pid,d:b.d,dose:b.dose,by:b.by,flag:b.flag,why:b.why,
      alt:b.alt,altD:b.altD,ctrl:b.ctrl,stat:b.stat,reissued:true});
      log(`${b.by} 把處方 #${num(b)} 原樣送回。`,'l-warn'); }
    else if (b.reason==='stock' && !b.altD && b.drug.have<=0)
      log(`${b.by}：「架上沒有就先不開這個。${b.pat.nm} 我用別的方式處理，等補給到了再說。」`,'l-ok');
    else { pushJob({kind:'rx',pid:b.pid,d:b.altD||b.d,dose:'依你的建議修正',by:b.by,flag:null,corrected:true,
      why:'這是依你的攔截建議開立的修正處方。'});
      log(`${b.by} 依你的建議開立修正處方。`,'l-ok'); }
  }
  if (S.parked && !S.task && !statWaiting() && atPlace('pharm')){ const j=selJob(); if (!(j && j.stat && S.t-j.doneAt<2)) unpark(); }      // 剛做完的 STAT 先讓人看一眼結果
  if (S.task){ S.task.remain-=dt;
    if (S.task.remain<=0){ const f=S.task.then, w=S.task.walk; S.task=(S.taskStack&&S.taskStack.length)?S.taskStack.pop():null;
      if (S.task) log(`回到「${S.task.n}」。`); if(f){ if (!w) sfx('done'); f(); } }
    dirty.detail=true; }
  if (S.genOn && S.fuel>0){ S.fuel=Math.max(0,S.fuel-dt*(S.dim?.03:.052));
    if (S.fuel<=0){ S.genOn=false; log('※ 發電機油用罄。','l-bad'); } }
  if (S.off){ stepOff(dt); return; }
  S.fatigue = Math.min(100,S.fatigue+dt*0.065*stamina()*tiredBy()*(S.fresh?FRESH:1));    // 一整個白班不休息，下午就會累到要自己核對
  tickBg(dt); tickHelperWork(dt); tickChatter(dt); tickPatrol(dt); tickArrive(dt);
  tickCold(dt); tickThreat(dt); tickGate(dt); stepWar(); tickRounds(); tickWaiting();
  for (const j of pending()){
    if (j.kind!=='rx') continue;
    const age = S.t-j.issued;
    if (j.stat && age>30 && !j.lateFlag){ j.lateFlag=true;
      mark('P1',false,`#${num(j)}（STAT）等待逾 30 分鐘`);
      log(`#${num(j)} 是 STAT，已經等超過 30 分鐘，會記進檢討報告。`,'l-warn'); }
  }
  // 19:00：夜班的護理師開始問了
  if (S.t>=660 && !S.packReady && !S.eveAsked){ S.eveAsked=true;
    say('周護理師','藥師，夜班的備藥包好了嗎？你不在的時候，我們就只有那幾包。',5200);
    log('周護理師在問夜班備藥包。','l-warn'); }
  if (S.t>=720 && !S.over) openEve();
  dirty.top=dirty.q=true;
}
