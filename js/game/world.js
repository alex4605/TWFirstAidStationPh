"use strict";
/* 還開著 STILL OPEN — 外面跟這一站的來往
   每天早上聽到兩件傳聞，過幾天有的成真、有的落空；成真的那天，車、油、人、天上都會跟著變。
   另外每天有一件站外的事要你決定，沒有標準答案，後果有的當天、有的幾天後才來。
   傳聞和附近的設施只看種子（warRand）：把種子給別人，外面發生的事是一樣的。你的決定寫在 S.wldDue，跟著存檔走。題目在 data/world*.js。 */
const NEWS_A_DAY=2, DUE_MAX=2, CAR_MAX=4;                                   // 一天聽到幾件；一天最多幾件有結果、幾趟車
/** 到今天為止你決定過的：[哪一件, 選了第幾個]。畫面上留下的東西和最後一頁都看這個 */
const askDone = () => (S.wldDid||(CARRY&&CARRY.wld&&Array.isArray(CARRY.wld.did)?CARRY.wld.did:[])).filter(x=>Array.isArray(x)&&x.length===2);
const chose = (id,...is) => askDone().some(x=>x[0]===id && is.includes(x[1]));
const byWar=(L,k)=>L.map((x,i)=>[warRand(k+(x.id||i)),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
const inWorld=(x,d)=>d>=(x.d||1) && (!x.st || x.st===warStage(d));
let worldMemo=null;
/** 從第一天排到停火前：每件傳聞哪一天聽到、哪一天有結果、有沒有成真 */
function worldPlan(){
  if (worldMemo) return worldMemo;
  const L=byWar(WORLD_EVENTS,'ev'), out=[], full={};
  for (let n=1;n<=WAR_MAX && warAt(n).left>1;n++)
    for (let i=0;i<NEWS_A_DAY;i++){
      const e=L.find(x=>inWorld(x,n) && !out.some(o=>o.e===x)); if (!e) break;
      let due=n+e.lag[0]+Math.floor(warRand('lag'+e.id)*(e.lag[1]-e.lag[0]+1)); while (e.lag[1]>1 && full[due]>=DUE_MAX) due++;      // 說好是明天的，就是明天
      full[due]=(full[due]||0)+1; out.push({e, said:n, due, ok:warRand('miss'+e.id)>=(e.miss||0)}); }
  return worldMemo=out;
}
const heard = (d=warDay()) => worldPlan().filter(x=>x.said===d);
const cameTrue = (d=warDay()) => worldPlan().filter(x=>x.due===d);
/** 這件事正在發生：聽說了，還沒有結果，或今天剛成真 */
const worldOn = (id,d=warDay()) => worldPlan().some(x=>x.e.id===id && x.said<=d && d<=x.due);
/** 你前幾天的決定，今天有了結果 */
const owed = () => { const w=CARRY&&CARRY.wld; return (w&&Array.isArray(w.due)?w.due:[]).filter(x=>x && x.day===warDay() && x.fx && typeof x.txt==='string'); };
/** 今天所有的影響放在一起看：成真的傳聞、決定的後果 */
const todayFx = () => [...cameTrue().filter(x=>x.ok).map(x=>x.e.fx), ...owed().map(x=>x.fx)];
/** 戰線進退，站裡也感覺得到：南部被推進，撤下來的人往這裡走；北部吃緊，油先往北送。退回去的日子反過來 */
const frontGo = (dir,d=warDay()) => { if (d<2 || warAt(d).left<=1) return false; const {n,s}=frontMove(d); return dir==='in' ? s>2||n>4 : s<-2||n<-4; };
function frontFx(d=warDay()){
  if (d<2 || warAt(d).left<=1) return {};
  const {n,s}=frontMove(d), f={};
  if (s>2) f.rx=2; if (s<-2) f.heat=.88;
  if (n>4) f.fuel=-8; if (n<-4) f.tired=-3;
  return f;
}
/** 今天志工不能出門 */
const worldStay = () => todayFx().some(f=>f.scout);

/* ---------- 附近的設施 ---------- */
const NEAR_N=3, NEAR_AT=[[-9,20],[16,-8],[-17,-9],[9,17],[-24,4],[4,-19],[22,8],[-6,-22],[18,19],[-21,21],[-27,-14],[25,-14]];
/** 這一輪這一站附近有哪三個 */
const nearby = (place=me().place) => byWar(Object.keys(FACILITY).map(id=>({id})),'fac'+place).slice(0,NEAR_N).map(x=>({id:x.id,...FACILITY[x.id]}));
/** 附近有沒有這幾種裡的任何一種 */
const nearBy = s => nearby().some(f=>s.split(' ').includes(f.id));
/** 志工進出時，附近的地方幫忙遮或反而顯眼 */
const roadBy = () => S.who ? nearby().reduce((a,f)=>({expo:a.expo+(f.road&&f.road.expo||0), min:a.min*(f.road&&f.road.min||1)}),{expo:0,min:1}) : {expo:0,min:1};
/** 畫在地圖上哪裡：避開本站和找藥的地點 */
function nearSpots(used){
  const [sx,sy]=STATION_AT[me().place], P=used.slice(); P.push([sx,sy]);
  return nearby().map(f=>{ const at=NEAR_AT.map(o=>[sx+o[0],sy+o[1]]).filter(p=>p[0]>5&&p[0]<88&&p[1]>7&&p[1]<93)
    .map(p=>[Math.min(...P.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1]))),p]).sort((a,b)=>b[0]-a[0])[0][1]; P.push(at); return {...f, x:at[0], y:at[1]}; });
}

/* ---------- 寫成文字 ---------- */
const SUP_N={sharp:'空針與輸液套',label:'藥袋與標籤',oral:'口服注射器與量藥杯',book:'管制藥品簿冊'};
/** 一組影響：[是不是變輕鬆, 文字] */
function fxText(f){
  const o=[]; if (!f) return o;
  if (f.car) o.push([true,`會來一趟補給：${f.car}`]);
  if (f.take) o.push([false,`有人來徵調：${f.take}`]);
  if (f.box) o.push([true,'送來一箱要清點的藥']);
  if (f.fuel) o.push([f.fuel>0,`發電機油 ${f.fuel>0?'+':'−'}${Math.abs(f.fuel)} L`]);
  if (f.sup) o.push([true,`${SUP_N[f.sup]}補滿`]);
  if (f.tired) o.push([f.tired<0,`疲勞 ${f.tired>0?'+':'−'}${Math.abs(f.tired)}`]);
  if (f.rx) o.push([f.rx<0,`處方大約${f.rx>0?'多':'少'} ${Math.abs(f.rx)} 張`]);
  if (f.crowd) o.push([f.crowd<0,`窗口前的狀況${f.crowd>0?'多':'少'} ${Math.abs(f.crowd)} 件`]);
  if (f.lang) o.push([false,'會有語言不通的人來']);
  if (f.heat) o.push([f.heat<1,`曝光上升${f.heat<1?'慢':'快'} ${Math.round(Math.abs(1-f.heat)*100)}%`]);
  if (f.expo) o.push([false,`曝光 +${f.expo}`]);
  if (f.sky) o.push([false,'天上比較吵']);
  if (f.raid) o.push([false,'會有空襲警報']);
  if (f.comms) o.push([false,'通訊會斷一陣子']);
  if (f.scout) o.push([false,'志工今天不出去找藥']);
  return o;
}
const roadText = r => !r?[]:[r.expo&&[r.expo<0,`志工每趟進出，曝光${r.expo<0?'少':'多'} ${Math.abs(r.expo)}`], r.min&&[r.min<1,`志工來回時間${r.min<1?'少':'多'} ${Math.round(Math.abs(1-r.min)*100)}%`]].filter(Boolean);
const nearText = f => [...fxText(f.fx).map(x=>f.once&&x[1].startsWith('發電機油')?[x[0],x[1]+'（進站那天）']:x), ...roadText(f.road)];
const fxList = L => L.length?`<ul class="fxs">${L.map(([good,t])=>`<li class="${good?'up':'down'}">${t}</li>`).join('')}</ul>`:'';
const fxHtml = f => fxList(fxText(f));
const nearHtml = place => `<div class="near">${nearby(place).map((f,i)=>`<div><b><i>${'甲乙丙'[i]}</i>${f.n}</b><span>${f.d}</span>${fxList(nearText(f))}</div>`).join('')}</div>`;
/** 開站前：今天聽說的、有結果的、附近有什麼 */
function worldHtml(){
  if (!S.who) return '';
  const now=[...cameTrue().map(x=>({t:x.ok?x.e.ok:x.e.no, was:`${x.due-x.said>1?`${x.due-x.said} 天前`:'昨天'}${x.e.src}說的`, fx:x.ok?x.e.fx:null})), ...owed().map(x=>({t:esc(x.txt), was:'你之前的決定', fx:x.fx}))], L=heard(), echo=echoNow();
  return `${now.length?`<h3>今天有結果的</h3><ul class="rumour">${now.map(x=>`<li><small>${x.was}</small>${x.t}${fxHtml(x.fx)}</li>`).join('')}</ul>`:''}
    ${L.length?`<h3>今天聽說</h3><ul class="rumour">${L.map(x=>`<li><small>${x.e.src}</small>${x.e.say}</li>`).join('')}</ul>`:''}
    ${echo?`<h3>外面怎麼說你們</h3><ul class="rumour"><li><small>${echo.who}</small>${echo.say}${fxHtml({tired:-3})}</li></ul>`:''}
    ${warDay()>1?netHtml():''}<h3>這一站附近</h3>${nearHtml()}`;
}

/* ---------- 套進今天 ---------- */
/** 停火那天的最後一頁：你替這一站決定過的事，一件一句 */
function askSum(){
  const L=askDone().map(([id,i])=>{ const a=WORLD_ASK.find(x=>x.id===id), o=a&&a.opts[i]; return o?`<li>${a.title}：<b>${o.t}</b></li>`:''; }).filter(Boolean);
  return L.length?`<p>這些事沒有寫在任何一張處方上，是你決定的：</p><ul>${L.join('')}</ul>`:'';
}
/** 會多出工作單的那些。after：現在已經是白天，就排在這個時間之後 */
function worldJobs(f,k,after=0){
  const had=new Set(JOBS), logi=()=>JOBS.filter((j,i)=>i>=S.nextJob && j.kind==='logi');
  const car=(n,mode)=>{ const c=CONVOYS.find(x=>x.f===n), L=logi(), old=L.find(j=>j.c===c && !j.told)||(L.length>=CAR_MAX && L.filter(j=>!j.told).pop());      // 車道口一天就停得下這麼多：說會來的一定來，換掉一趟平常的
    const j={kind:'logi', c, mode, told:true, t:old?old.t:freeTime(k+mode,120,600)}; if (old) JOBS[JOBS.indexOf(old)]=j; else JOBS.push(j); };
  if (f.car) car(f.car,'give');
  if (f.take) car(f.take,'take');
  if (f.box) JOBS.push({...aside('box'+k,()=>makeScav(WORLD_BOX[f.box])), kind:'scav', t:freeTime(k+'box',100,560), ex:3});
  if (f.rx) moreRx(f.rx,k);
  if (f.crowd) moreCrowd(f.crowd,k);
  if (f.lang){ const c=laterCards(LANG_CASES,'lang',2).find(x=>!JOBS.some(j=>j.kind==='lang'&&j.nm===x.nm&&j.intro===x.intro)); if (c) JOBS.push({...c, kind:'lang', t:freeTime(k+'lang',90,620)}); }
  for (const id of ['raid','comms']) if (f[id] && !JOBS.some(j=>j.kind==='evt'&&j.id===id)) JOBS.push({kind:'evt', id, t:freeTime(k+id,180,560)});
  for (let i=0;i<(f.sky||0);i++) S.pending.push({at:after+40+keyedRand(k+'sky'+i)*(620-after), sky:warStage()==='move'?'jet':'drone', i:20+i});
  if (!after) return;
  JOBS.forEach(j=>{ if (!had.has(j)) j.t=Math.round(after+12+keyedRand(k+(j.pid||'')+(j.d||'')+j.kind)*Math.max(20,Math.min(200,650-after))); });
  const rest=JOBS.splice(S.nextJob).sort((a,b)=>a.t-b.t); JOBS.push(...rest);
}
/** 馬上看得到的那些：油、疲勞、耗材、曝光 */
function worldNow(f){
  if (f.fuel){ S.fuel=Math.max(0,S.fuel+f.fuel); if (!S.fuel) S.genOn=false; }
  if (f.tired) S.fatigue=Math.max(0,Math.min(100,S.fatigue+f.tired));
  if (f.sup) S.sup[f.sup]=true;
  if (f.expo && S.t) bumpExpo(f.expo);
  if (f.heat) S.worldHeat=(S.worldHeat||1)*f.heat;
  if (f.scout) S.noScout=true;
  dirty.top=dirty.stock=dirty.detail=true;
}
/** 白天的某個時候，那件事真的發生了 */
function worldNews({txt,fx}){ log(txt,'l-key'); narrate(txt.split('。')[0]+'。',5200); worldNow(fx); }
function startWorld(){
  nearby().forEach(f=>{ const fx={...f.fx}; if (f.once && CARRY) delete fx.fuel; worldJobs(fx,'fac'+f.id); worldNow(fx); });
  [...cameTrue().filter(x=>x.ok).map(x=>({k:x.e.id, txt:x.e.ok, fx:x.e.fx})), ...owed().map((x,i)=>({k:'owed'+i, txt:x.txt, fx:x.fx}))].forEach(({k,txt,fx},i)=>{
    const {heat,scout,...rest}=fx; if (heat) worldNow({heat}); if (scout) S.noScout=true;       // 天氣和路況一早就是那樣，其他的白天才到
    worldJobs(rest,'ev'+k); S.pending.push({at:15+i*22+keyedRand('evat'+k)*60, wld:{txt,fx:rest}}); });
  [['front',frontFx()],['net',netFx()]].forEach(([k,{rx,...rest}])=>{ if (rx) worldJobs({rx},k); worldNow(rest); });
  const echo=echoNow(); S.wldEcho=[...((CARRY&&CARRY.wld&&CARRY.wld.echo)||[]), ...(echo?[echo.id]:[])]; if (echo) worldNow({tired:-3});
  worldAsk(); worldQuiz(); worldSudden();
}
/** 這件事今天有沒有可能來：接著你之前的決定、今天的消息、戰線、附近的設施 */
function askFits(x){
  if (!inWorld(x,warDay())) return false;
  if (x.need) return chose(x.need[0],...x.need.slice(1));
  if (x.ev) return x.ev.split(' ').some(id=>worldOn(id) && !(cameTrue().some(c=>c.e.id===id && !c.ok)));
  if (x.dir) return frontGo(x.dir);
  return !x.fac || nearBy(x.fac);
}
/** 有來由的先來；接續的那幾件，兩天裡大約有一天輪得到 */
const askRank = x => x.need?(warRand('need'+warDay())<.55?3:.5):x.ev||x.dir?2:x.fac?1:warRand('any'+x.id)<.35?1.5:0;
/** 今天要你決定的兩件，早上一件、下午一件：遇過的不再來，全部遇過才重來。一天最多接續一件舊的 */
function worldAsk(){
  if (warLast()) return;
  const was=CARRY&&CARRY.wld&&Array.isArray(CARRY.wld.seen)?CARRY.wld.seen:[], L=byWar(WORLD_ASK,'ask').filter(askFits), N=L.filter(x=>!was.includes(x.id)).sort((p,q)=>askRank(q)-askRank(p)), a=N[0]||L[warDay()%L.length], b=N.find(x=>x!==a&&!(x.need&&a.need)&&(!x.fac||x.fac!==a.fac));
  S.wldSeen=was.slice(-WORLD_ASK.length+2); S.wldDue=((CARRY&&CARRY.wld&&Array.isArray(CARRY.wld.due))?CARRY.wld.due:[]).filter(x=>x && x.day>warDay());
  [[a,'ask',50,260],[b,'ask2',330,560]].forEach(([x,k,from,to])=>{ if (x){ JOBS.push({...x, kind:'wld', t:freeTime(k,from,to)}); S.wldSeen.push(x.id); } });
}
function answerWld(j,i){
  const o=j.opts[i];
  startWork(`談「${j.title}」`, T.wld, ()=>{
    j.status='done'; j.doneAt=S.t; j.picked=i; log(`${j.title}：${o.t}。`,'l-key');
    S.wldDid=askDone().concat([[j.id,WORLD_ASK.find(a=>a.id===j.id).opts.findIndex(a=>a.t===o.t)]]); dressWorld();
    if (o.now){ const {scout,...now}=o.now; worldJobs(now,'ask'+j.id,S.t); worldNow(now); if (scout) S.noScout=true; }
    if (o.later) S.wldDue.push({day:warDay()+o.later.in, txt:o.later.txt, fx:o.later.fx});
    dirty.q=dirty.detail=true;
  }, j);
}
/** 跟外面有關的題目：每天換進來兩三題，同類的換掉一題，件數不變。
   先出跟今天的消息有關的，再來是之前聽過的、不挑日子的；考過的排到最後，全部考過才會再遇到 */
function worldQuiz(){
  const d=warDay(), was=CARRY&&CARRY.wld&&Array.isArray(CARRY.wld.quiz)?CARRY.wld.quiz:[], ids=L=>new Set(L.map(x=>x.e.id)), on=(q,I)=>q.ev && q.ev.split(' ').some(id=>I.has(id));
  const now=ids([...heard(),...cameTrue().filter(x=>x.ok)]), past=ids(worldPlan().filter(x=>x.said<d && (x.due>d || x.ok)));
  const rank=q=>was.includes(q.id)?10+was.lastIndexOf(q.id):q.dir||on(q,now)?0:q.fac?.5:q.ev?2:1;
  const L=byWar(WORLD_Q.filter(q=>q.fac?nearBy(q.fac):q.dir?frontGo(q.dir,d):q.ev?on(q,now)||on(q,past):inWorld(q,d)),'q').sort((a,b)=>rank(a)-rank(b));
  const put=L.filter((q,i)=>q.kind!=='rx' || L.findIndex(x=>x.kind==='rx' && x.pid===q.pid)===i).slice(0,L.filter(q=>rank(q)<1).length>2?3:2);
  S.wldQuiz=was.concat(put.map(q=>q.id)).slice(-WORLD_Q.length-WORLD_EVT.length);
  put.forEach((q,i)=>{
    if (q.kind==='rx'){ moreRx(-1,'wq'+i); addRx(q,'wq'+i); return; }
    const old=keyedShuffle(JOBS.filter((j,n)=>n>=S.nextJob && j.kind===q.kind && !j.forYou && !j.stat && !j.dep && j.id!=='a3' && !WORLD_Q.some(x=>x.id===j.id) && !RUMOURS.some(r=>r.q===j.q)),'wq'+i)[0];
    if (old) JOBS[JOBS.indexOf(old)]={...q, t:old.t}; else JOBS.push({...q, t:freeTime('wq'+i,60,600)}); });
}
/** 跟外面有關的突發事件：一天最多一件，換掉一件平常的，件數不變。空襲、停訊、大量傷患、管制藥品短少不換。遇過的不再來 */
function worldSudden(){
  if (warLast()) return;
  const was=S.wldQuiz||[], near=nearby().map(f=>f.id), hit=(s,L)=>s.split(' ').some(id=>L.includes(id)), today=cameTrue().filter(x=>x.ok).map(x=>x.e.id);
  const L=byWar(WORLD_EVT.filter(e=>!was.includes(e.id) && (e.ev?hit(e.ev,today):e.dir?frontGo(e.dir):hit(e.fac,near))),'evt'), e=L.find(x=>x.ev)||L[0]; if (!e) return;
  const old=keyedShuffle(JOBS.filter((j,i)=>i>=S.nextJob && j.kind==='evt' && !['mci','raid','comms','shortage'].includes(j.id)),'evt')[0];
  if (old) JOBS[JOBS.indexOf(old)]={...old, id:e.id}; else JOBS.push({kind:'evt', id:e.id, t:freeTime('evt',90,560)});
  S.wldQuiz=was.concat(e.id);
}
/** 突發事件發生了。不是這一份裡的就回傳 false，交給平常的那一套 */
function worldEvt(id){
  const e=WORLD_EVT.find(x=>x.id===id); if (!e) return false;
  log(`※ ${e.title}（${e.from}）`,'l-warn');
  evtChoice(e.title, e.from, e.body, e.opts.map(o=>({t:o.t, s:o.min?`約 ${o.min} 分鐘。`:'不佔時間。', go:()=>{
    if (o.v!=='mid') mark(o.k,o.v==='good',o.m);
    if (o.fx){ worldJobs(o.fx,'evt'+id,S.t); worldNow(o.fx); }
    const end=()=>{ log(o.fb,o.v==='good'?'l-ok':'l-warn'); narrate(o.fb.split('。')[0]+'。',5200); };
    if (o.min) startWork(e.title, o.min, end); else end(); }})));
  return true;
}
