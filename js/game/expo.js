"use strict";
/* 還開著 STILL OPEN — 曝光度
   天上的東西看的是熱、光和人。曝光度會上升，有三個來源：發電機、窗口前的人龍、開到門口的車。
   你能決定的是用電：全開做事最快，但會一直上升；省電會慢慢退，但燈暗、人累得快；停機退得最快，但冰箱會回溫。每往上一級，站裡就多一件事變難，第四級就是打擊。 */
const EXPO_AT=[0,32,58,82];                                   // 第 1～4 級從多少開始
const EXPO_BACK=4;                                            // 盤旋要多退這麼多才算離開：不然會在門檻上來來回回
const EXPO_TIRED=[1,1,1.15,1.3,1.3];                          // 各級累得多快（第 0 格不用）
const EXPO_N=['','安靜','聽得到','頭頂上','打擊'];
const EXPO_FX=['','沒有影響。','遠處有嗡鳴。大家繃著，你會累得比較快。','補給車和搜刮的志工不敢進來，要等它退下去；你也累得更快。','配電室和藥架受損，發電機今天不會再開。'];
/* 照常開，大約下午三點到六點半之間會挨一次。每一天快慢不同 */
const DIM_TIRED=1.3, DIM_BG=.6;                               // 省電時燈太暗：眼睛累得快、雜事做得慢
const tiredBy = () => EXPO_TIRED[S.stage]*(S.genOn&&S.fuel>0&&!S.dim ? 1 : DIM_TIRED);
const heatRate = () => (.17+.07*keyedRand('heat'+SEED+DAY))*placeOf().heat*ownHeat()*(S.peace?0:S.who?WAR_STAGE[warStage()].heat*(S.worldHeat||1):1);      // 停火以後天上沒有東西
/** 站在外面等的人：窗口前的、來問的、來領的。兩個以內看不出來 */
const outside = () => pending().filter(j=>['con','edu','lang','crowd','odd','wld','wq','logi','scav'].includes(j.kind)).length;
/** 現在每分鐘加多少、退多少 */
function heatParts(){
  const on=S.genOn&&S.fuel>0;
  return {gen: on ? heatRate()*(S.dim?.22:1) : 0, crowd: Math.max(0,outside()-2)*.04, cool: !on ? .35 : S.dim ? .13 : .05, up: dayUp()?upHeat():0};
}
const heatNet = () => { const h=heatParts(); return h.gen+h.crowd+h.up-h.cool; };
const addHeat = (k,n) => { const L=S.heat=S.heat||{gen:0,crowd:0,car:0}; L[k]=(L[k]||0)+n; };
/** 車開到門口、志工進出：一次加一點 */
function bumpExpo(n){ S.expo=Math.min(100,S.expo+n); addHeat('car',n); dirty.top=true; }
/** 照現在這樣，幾分鐘後到上一級（退的時候是下一級）；沒有要變就是 null */
function expoEta(){
  const v=heatNet(), up=EXPO_AT[S.stage], down=EXPO_AT[S.stage-1]-(S.stage===3?EXPO_BACK:0);
  if (v>.004 && up) return {up:true, min:(up-S.expo)/v};
  if (v<-.004 && S.stage>1) return {up:false, min:(S.expo-down)/-v};
  return null;
}
function tickThreat(dt){
  if (S.genPause>0){ S.genPause = S.genOn ? 0 : Math.max(0,S.genPause-dt);      // 中途補了油重開，就不算停機了
    if (!S.genPause && !S.genOn && S.fuel>0 && !S.genHit){ S.genOn=true; log('發電機重新啟動，冷藏庫開始降溫。','l-ok'); } }
  const h=heatParts();
  S.expo=Math.max(0,Math.min(100,S.expo+dt*heatNet())); addHeat('gen',dt*h.gen); addHeat('crowd',dt*h.crowd); if (h.up) addHeat('up',dt*h.up);
  const lv=v=>v>=EXPO_AT[3]?4:v>=EXPO_AT[2]?3:v>=EXPO_AT[1]?2:1, now=lv(S.expo);
  const st=S.stage===3 && now===2 && S.expo>=EXPO_AT[2]-EXPO_BACK ? 3 : now, up=st>S.stage;
  S.stageMax=Math.max(S.stageMax||1,st); if (st>=3) S.stageHigh=(S.stageHigh||0)+dt;
  if (st!==S.stage){ S.stage=st; dirty.top=dirty.detail=true;
    if (st===2) log(up?'遠處低頻嗡鳴，同一方位重複出現。要壓下來，點上面的「曝光」改用電。':'嗡鳴聲慢慢遠了。車子又敢進來了。', up?'l-warn':'l-ok');
    if (st===2 && up && powerNow()==='full'){ say('周護理師', S.heardUp?'外面又有聲音了。燈要不要先關幾盞？':'外面有嗡嗡聲，你聽到了嗎？要不要先關幾盞燈？點上面的「曝光」。', 6000); S.heardUp=true; }
    if (st===1){ log('天上安靜下來了。','l-ok'); if (S.dim) say('周護理師','外面安靜了。燈可以開回來了，你也比較不會累。',5000); }
    if (st===3 && up){ log(`低空盤旋、長時間滯空。${S.genOn?'發電機是你最大的熱訊號，也是冰箱的電。':'窗口前的人太多了。'}車子這時候不敢進來。`,'l-warn'); openHide(); }
    if (st===4){ dayDown(); strike(); }
  }
}
/** 盤旋得太低時，車和志工停在外面等。等到退了才進來；天黑還沒退，今天就不來了 */
function heldOutside(spec){
  if (spec.kind!=='logi' && spec.kind!=='scav') return false;
  if (S.stage<3){ bumpExpo(spec.kind==='logi'?5:spec.ex||3); return false; }
  const who=spec.kind==='logi'?`${spec.c.f}的車`:`${spec.from.who}和搜刮回來的箱子`;
  if (!spec.held) log(`${who}停在兩條街外。上面還在盤旋，不敢開過來。`,'l-warn');
  if (S.t>665){ log(`${who}等不到天上安靜，今天不來了。`,'l-bad'); S.turned=(S.turned||0)+1; return true; }
  const at=S.t+12, k=JOBS.findIndex((x,i)=>i>=S.nextJob && x.t>at);
  JOBS.splice(k<0?JOBS.length:k,0,{...spec, held:true, t:at});
  return true;
}
/* ---------- 用電 ---------- */
const canPower = () => S.fuel>0 && !S.genHit;
const powerNow = () => !S.genOn ? 'off' : S.dim ? 'dim' : 'full';
/** full 全開、dim 省電、數字＝停機幾分鐘 */
function setPower(p){
  if (!canPower() || S.over) return;
  if (typeof p==='number'){ S.genOn=false; S.genPause=p; log(`發電機停機 ${p} 分鐘。站裡只剩手電筒和應急燈。`,'l-cold'); }
  else { const was=powerNow(); if (was===p) return;
    if (was==='off') log('發電機重新啟動，冷藏庫開始降溫。','l-ok');
    S.genOn=true; S.genPause=0; S.dim=p==='dim';
    log(S.dim?'改成省電：發電機只供冰箱和一盞燈。':'發電機恢復全開，燈都亮了。',S.dim?'l-cold':'l-ok'); }
  dirty.top=dirty.detail=true;
}
const perHour = v => { const n=Math.round(v*60); return n?`${n>0?'+':'−'}${Math.abs(n)}`:'0'; };
const drift = v => { const n=Math.round(v*60); return Math.abs(n)<2?'大約停在現在這樣':`每小時 ${perHour(v)}`; };
function openPower(){
  if (S.over || !S.started) return;
  const h=heatParts(), net=heatNet(), eta=expoEta(), now=powerNow(), ok=canPower(), base=heatRate();
  const net1=(g,cool)=>drift(g+h.crowd-cool), row=(n,v,s)=>`<tr><td>${n}</td><td class="num">${v}</td><td>${s}</td></tr>`;
  const opt=(p,t,s,on)=>on ? `<div class="note ok"><b>現在：${t}</b><br>${s}</div>` : `<button class="opt" data-power="${p}" ${ok?'':'disabled'}><b>${t}</b><span>${s}</span></button>`;
  openModal(`<h1>曝光度 ${Math.round(S.expo)}</h1><p class="kicker">第 ${S.stage} 級・${EXPO_N[S.stage]}</p>
    <div class="expobar"><i style="width:${Math.round(S.expo)}%"></i>${EXPO_AT.slice(1).map((x,i)=>`<em style="left:${x}%">${i+2} 級</em>`).join('')}</div>
    <p><b>${EXPO_FX[S.stage]}</b><br>${eta?`照現在這樣，大約 <b>${Math.max(1,Math.round(eta.min))} 分鐘後（${clock(Math.min(720,S.t+eta.min))}）</b>${eta.up?`升到第 ${S.stage+1} 級「${EXPO_N[S.stage+1]}」：${EXPO_FX[S.stage+1]}`:`退到第 ${S.stage-1} 級。`}`:'照現在這樣，大約會停在這裡。'}</p>
    <h2>用電</h2>${ok?'':`<div class="note warn">${S.genHit?'配電室受損，發電機今天不會再開。':'沒有油了。補到油才能開。'}</div>`}
    ${opt('full','全開',`${net1(base,.05)}。配藥和雜事照平常的速度。`,now==='full')}
    ${opt('dim','省電：只留冰箱和一盞燈',`${net1(base*.22,.13)}。冰箱照常，油省四成。燈暗：配藥慢 ${Math.round((T.dim-1)*100)}%、雜事慢 ${Math.round((1-DIM_BG)*100)}%，你累得快 ${Math.round((DIM_TIRED-1)*100)}%。`,now==='dim')}
    ${opt(T.genShort,`停機 ${T.genShort} 分鐘`,`${drift(h.crowd-.35)}。冰箱會回溫，現在 ${S.fridge.toFixed(1)}℃；配藥慢 ${Math.round((T.dark-1)*100)}%。`,now==='off')}
    <h2>從哪裡來</h2>
    <table class="aar"><tr><th>來源</th><th>每小時</th><th></th></tr>
      ${row('發電機',perHour(h.gen),now==='off'?'停著':now==='dim'?'省電，只剩冰箱和一盞燈':S.who&&warStage()==='hold'&&!S.peace?'全開。僵持以後無人機整天都在，熱訊號更容易被找到':'全開')}
      ${row('窗口前的人',perHour(h.crowd),`${outside()} 個在等。超過 2 個就看得出來，把人處理完就會退`)}
      ${h.up?row('你在地面上',perHour(h.up),'白袍在馬路上很顯眼。下來就停'):''}
      ${row('自然消退',perHour(-h.cool),now==='off'?'發電機停著，退得快':'')}
      ${row('<b>合計</b>',`<b>${perHour(net)}</b>`,'車開到門口、志工回來，每次再加 3 到 5；無人機從頭上過，加 1 到 2')}</table>
    <div class="btnrow"><button class="gbtn" id="pw-x" data-esc>回去</button></div>`,
  ()=>{ $('sheet').querySelectorAll('[data-power]').forEach(b=>b.onclick=()=>{ const p=b.dataset.power;
      setPower(isNaN(p)?p:+p); S.decisions.push({t:clock(S.t),cold:true,choice:b.querySelector('b').textContent,txt:`曝光度 ${Math.round(S.expo)}`}); closeModal(); });
    $('pw-x').onclick=()=>closeModal(); });
}
/** 檢討報告：今天的曝光從哪裡來 */
function expoAar(){
  const H=S.heat; if (!H) return '';
  const tot=H.gen+H.crowd+H.car+(H.up||0)||1, pc=v=>Math.round(v/tot*100);
  return `<div class="note">最高到第 <b>${S.stageMax||1}</b> 級「${EXPO_N[S.stageMax||1]}」${S.stageHigh?`，有 <b>${Math.round(S.stageHigh)}</b> 分鐘被盯著`:''}。
    上升的來源：發電機 ${pc(H.gen)}%、窗口前的人龍 ${pc(H.crowd)}%、車和志工進出 ${pc(H.car)}%${H.up?`、你走上地面 ${pc(H.up)}%`:''}。${S.turned?`<br>有 <b>${S.turned}</b> 趟車或物資因為上面在盤旋，沒有進來。`:''}
    ${S.strikes?'<br>省電可以讓它停住，停機可以讓它退。人龍處理得快，也是在降低曝光。':''}</div>`;
}
