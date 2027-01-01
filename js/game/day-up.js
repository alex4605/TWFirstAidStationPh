"use strict";
/* 還開著 STILL OPEN — 白天的車道口、街上遇到的人
   白天有士兵或員警守著車道口。你可以跟他們問外面的事，也可以堅持要上去：會看到街上的人，也會鬆一口氣，
   但白天在外面每待一分鐘，曝光都會往上加；待太久、或上面有東西，他們會把你帶下來。
   狀態在 S.gate。這裡不抽主亂數。夜裡的版本在 night-up.js。 */
const DAY_HEAT=.9, DAY_CALL=8, DAY_OUT=15, DAY_REST=6;            // 在上面每分鐘加多少曝光；幾分鐘叫你、幾分鐘帶你下來；曬太陽退多少疲勞
const gate=()=>S.gate||(S.gate={open:false,up:false,min:0,warned:false,did:{},said:null,meet:null});
const dayUp=()=>!S.over && !!S.gate && S.gate.up;
const gateOn=()=>!S.over && !!S.gate && S.gate.open && !S.task;
/** 今天守門的是誰：前線和城市是士兵，城郊是員警，城鎮看戰局 */
const guardOf=()=>GUARD_SAY[['front','city'].includes(me().place)||(me().place==='town'&&warStage()==='hold')?'army':'police'];
/** 守門的人看到你，第一句說什麼：剛挨過打、常常上去的人、天氣，都不一樣 */
const guardHi=G=>S.strikes?G.hit:(S.upDays||0)>=2&&gate().talk<2?byDay(G.know):G[skyNow()]||G.hi[(DAY+gate().talk)%G.hi.length];
const gateShut=()=>!S.peace && S.stage>=3;

/* ---------- 街上遇到誰 ---------- */
/** 今天的天氣：颱風、起霧、放晴、很熱，都是傳聞成真才有 */
const cameToday=id=>!!S.who && cameTrue().some(x=>x.ok && x.e.id===id);
const skyNow=()=>cameToday('typhoon')?'rain':cameToday('fog')?'fog':cameToday('bomber')?'clear':cameToday('heatwave')?'hot':'';
/** 在外面每分鐘加多少曝光：下雨、起霧的日子，從天上看不清楚 */
const upHeat=()=>S.peace?0:['rain','fog'].includes(skyNow())?DAY_HEAT*.35:DAY_HEAT;
/** 現在可能遇到的：白天夜裡、戰局、地點、第幾天都要對 */
const meetPool=night=>STREET_MEET.filter(m=>(!m.at||m.at===(night?'n':'d')) && (!m.ev||cameToday(m.ev)) && (!m.after||(S.metDid||[]).some(x=>x[0]+':'+x[1]===m.after&&x[2]<DAY)) && (S.peace?m.st==='peace':m.st?m.st===warStage():true) && (!m.pl||m.pl.split(' ').includes(me().place)) && warDay()>=(m.from||1) && (!m.near||postNow().t>=m.near[0]&&postNow().t<=m.near[1]));
function meetFx(fx){
  if (!fx) return; if (fx.tired) S.fatigue=Math.max(0,S.fatigue+fx.tired);
  if (fx.expo && !S.peace){ if (S.eve) S.eve.expo+=fx.expo; else bumpExpo(fx.expo); }
}
/** 他在跟你說話：兩種回法。走開、去做別的，就是沒有回 */
/** 怎麼回他：每個人都有的那兩種，加上你會別的專長才有的那一種（一定是第三種，日後才對得回來） */
const knowOf=id=>{ const k=STREET_KNOW[id], h=k&&alsoOf(me()).find(x=>k[0].includes(x)); return h ? {a:k.slice(1), n:ALSO[h].n} : null; };
const askOf=id=>{ const L=(STREET_ASK[id]||[]).slice(0,2), k=knowOf(id); if (k) L[2]=k.a; return L; };
const meetActs=add=>{ const id=S.meetAsk; if (id) askOf(id).forEach((a,i)=>add('say'+i,a[0],i===2?`用得上你的專長：${knowOf(id).n}。`:'',0)); };
function meetSay(i){
  const id=S.meetAsk, a=id&&askOf(id)[i]; if (!a) return null; S.meetAsk=null;
  (S.metDid=(S.metDid||[]).filter(x=>x[0]!==id)).push([id,i,DAY]); meetFx(a[2]); dirty.top=true;
  return {who:STREET_MEET.find(m=>m.id===id).n, t:a[1]};
}
/** 靠著牆站著的時候看到什麼：照天氣和時間 */
const dayStill=()=>byDay(DAY_STILL[skyNow()]||DAY_STILL[S.t<150?'am':S.t<480?'noon':'pm']);
/** 下一個。見過的排後面；很少見的，一天只有一次機會；用得上你那些專長的人，一天先讓一個出現 */
function nextMeet(night){
  const seen=S.met=S.met||[], k='meet'+DAY+(night?'n':'d')+seen.length, L=meetPool(night), rare=L.filter(m=>m.rare&&!seen.includes(m.id));
  const r=rare.length && keyedRand('rare'+DAY+(night?'n':'d'))<.16 && !S.metRare ? keyedPick(rare,k) : null;
  const plain=L.filter(m=>!m.rare&&!m.ev&&!m.after), ev=L.filter(m=>(m.ev||m.after)&&!seen.includes(m.id)), fresh=plain.filter(m=>!seen.includes(m.id)), mine=(S.metToday||[]).some(id=>knowOf(id))?[]:fresh.filter(m=>knowOf(m.id)), m=r||(ev.length?keyedPick(ev,k):null)||keyedPick(mine.length&&keyedRand('mine'+k)<.6?mine:fresh.length?fresh:plain.filter(x=>x.id!==seen[seen.length-1]),k);
  if (r) S.metRare=true;
  seen.push(m.id); if (seen.length>90) seen.shift();
  (S.metToday=S.metToday||[]).push(m.id); passBy(m.g);
  meetFx(m.fx); S.meetAsk=STREET_ASK[m.id]||knowOf(m.id)?m.id:null;
  if (m.rare) log(`在街上遇到${m.n}。`,'l-key');
  return {who:m.n, t:m.t.join('')};
}
/** 街上現在看起來怎麼樣 */
function streetLook(night){
  const go=S.who&&!S.peace?(frontGo('in')?STREET_LOOK.in:frontGo('out')?STREET_LOOK.out:''):'';
  return STREET_LOOK[night?'n':'d'][warMood()]+postLook()+(S.strikes?STREET_LOOK.hit:'')+(night?go:'')+(STREET_LOOK.sky[skyNow()]||'');
}

/* ---------- 門口擋著什麼 ----------
   離前線多遠決定路口怎麼守：0 後線的檢查哨、1 加強的檢查哨、2 HESCO 和掩體、3 整段蓋在網子底下的陣地。
   地點給基本的一級，戰線推進來的那天多一級，退出去少一級。反無人機的東西每一種距離都可能有，越近越常見。
   三天換一次擺法；只看種子和第幾天，畫面（js/scene-post.js）和文字看的是同一份。 */
const POST_AT={rural:0, town:1, city:1, front:3};
const ANTI_P=[.4,.55,.8,1], ANTI_KIND=['net','jam','ear','gun'];
function postNow(d=warDay()){
  if (S.peace) return {t:-1, k:'open', anti:[]};
  const pl=me().place, go=S.who?(frontGo('in',d)?1:frontGo('out',d)?-1:0):0, t=Math.max(pl==='front'?2:0,Math.min(pl==='rural'?1:3,(POST_AT[pl]||0)+go)), at='post'+Math.floor(d/3);
  const k=t>1?(t>2?'dug':'hesco'):warRand(at)<.3?'plain':t?'hard':'check';                       // 後線有的時候就只是幾塊水泥
  const L=warRand(at+'a')<ANTI_P[t]?ANTI_KIND.slice(t>2?1:0).sort((a,b)=>warRand(at+a)-warRand(at+b)).slice(0,t>1?2:1):[];
  return {t, k, anti:t>2?['net',...L]:L};
}
const postLook=()=>{ const p=postNow(); return (STREET_LOOK.post[p.k]||'')+(p.anti.length?STREET_LOOK.anti[p.anti[p.anti.length-1]]:''); };

/* ---------- 白天的車道口 ---------- */
function openGate(){
  if (S.over || !S.started) return;
  const D=gate(); D.open=true; D.said=null; D.talk=(D.talk||0)+1; dirty.detail=true; if (MOBILE()) setTab('act');
  prepSoon();          // 你在跟守門的人說話的時候，先把街準備好，走上去才不會頓一下
}
function closeGate(){ if (!S.gate) return; if (S.gate.up) dayDown(); S.gate.open=false; dirty.detail=true; }
/** 回到地下室。不在上面就什麼都不做 */
function dayDown(say1){
  const D=S.gate; if (!D || !D.up) return;
  D.up=false; S.meetAsk=S.leave=null; player.pos=spotOf('ramp').slice(); player.yaw=0; player.face=null; showStreet(false); dirty.detail=dirty.top=true;
  if (say1) D.said={who:guardOf().n, t:say1};
}
function gateActs(){
  const D=gate(), out=[], add=(id,n,why,min,off)=>out.push({id,n,why,min,off});
  if (S.leave){ add('turn','回頭','走到路口之前，都還來得及。',null); return out; }
  if (D.up){
    meetActs(add);
    add('sun','靠著牆站一會兒',D.did.sun?'今天已經站過了。':({rain:'騎樓下淋不到雨，空氣是涼的。會比較不累。',fog:'什麼都看不到，也沒有人看得到你。會比較不累。'}[skyNow()]||'臉上有太陽。會比較不累。'),T.daySun,D.did.sun);
    add('watch','看一下來往的人','站在騎樓下，看誰從路口經過。',T.dayWatch);
    add('down','回到地下室','',0); if (!S.peace) add('leave','走出去，不回來','離開這一站，去找你要找的人。沒有人會怪你。',null); return out; }
  if (!S.peace) add('ask','問他外面怎麼樣',D.did.ask?'今天問過了。':'他站在這裡，看得到所有經過的人。',T.dayAsk,D.did.ask);
  add('climb',D.warned?'還是要上去':'走上地面',S.peace?'今天沒有人擋你。':gateShut()?'上面還在盤旋，誰都不能上去。':`白天在外面，每 10 分鐘曝光多 ${Math.round(upHeat()*10)}。${upHeat()<DAY_HEAT?'今天的天氣，上面看不清楚。':''}`,T.dayUp,gateShut());
  add('back',S.off?'回公共空間':'回調劑檯','',null); return out;
}
/** 上面的事要花時間：做的時候人留在街上 */
function gateWork(n,min,then){ const D=gate(); D.busy=true; startWork(n,min,then); D.busy=false; }
function gateDo(id){
  if (!gateOn()) return;
  const D=gate(), G=guardOf(), a=gateActs().find(x=>x.id===id); if (!a || a.off) return;
  const tell=t=>{ D.said={who:G.n,t}; dirty.detail=true; };
  if (id.startsWith('say')){ D.said=meetSay(+id[3]); D.look=null; dirty.detail=true; return; }
  S.meetAsk=null;
  if (id==='back'){ closeGate(); goTo(S.off?'pub':'pharm'); return; }
  if (id==='leave'){ askLeave(); return; } if (id==='turn'){ leaveBack(); return; }
  if (id==='down'){ dayDown(); D.said=null; return; }
  if (id==='ask'){ D.did.ask=true; gateWork('問外面的狀況',T.dayAsk,()=>{ const n=S.who&&warDay()>1?netNow().gone:[]; tell(byDay(GUARD_NEWS[warMood()])+(n.length?`他想了一下，又說：「${n[0]}那邊，這兩天沒有人過來。」`:'')); }); return; }
  if (id==='climb'){
    if (!D.warned && !S.peace){ D.warned=true; tell(byDay(G.warn)); return; }
    gateWork('走上地面',T.dayUp,()=>{ if (gateShut()){ tell(G.shut); return; }
      hush(); if (!D.went){ D.went=true; S.upDays=(S.upDays||0)+1; } D.up=true; D.min=0; D.called=false; player.pos=[UP.x-.4,UP.z+2.4]; player.yaw=Math.PI; player.face=null; showStreet(true);
      D.said={who:S.peace?'':G.n, t:S.peace?streetLook(false):G.go}; D.look=streetLook(false); dirty.detail=dirty.top=true; passBy(); });
    return; }
  if (id==='sun'){ D.did.sun=true; gateWork('靠著牆站一會兒',T.daySun,()=>{ S.fatigue=Math.max(0,S.fatigue-DAY_REST); D.look=null; if (D.up) D.said={who:'',t:dayStill()}; dirty.top=dirty.detail=true; }); return; }
  if (id==='watch') gateWork('看一下來往的人',T.dayWatch,()=>{ D.look=null; if (D.up) D.said=nextMeet(false); dirty.detail=true; });
}
/** 每一小段時間：待多久了、上面有沒有東西 */
function tickGate(dt){
  const D=S.gate; if (!D || !D.up || S.leave) return; const G=guardOf(), was=D.min; D.min+=dt; if (S.peace) return;
  if (gateShut()){ dayDown(G.drone); say(G.n,'上面來了，下去！',4200); return; }
  if (was<DAY_CALL && D.min>=DAY_CALL) say(G.n,G.hurry.replace(/^.*?「|」$/g,''),4200);
  if (D.min>=DAY_OUT && !S.task){ dayDown(G.out); say(G.n,'好了，下去了。',3600); }
}
/** 每一格畫面：自己走到車道口，守門的人就會跟你說話；走開了就收起來 */
function stepGate(){
  const hide=S.over||!S.started||!!S.task||(!!S.gate&&(S.gate.open||S.gate.up)); if (hide!==M.gateBtn){ M.gateBtn=hide; $('btn-gate').hidden=hide; }
  if (S.over || !S.started) return; const D=S.gate, at=inZone(player.pos,'ramp'), k=player.keys;
  if (D && D.up) return;
  if (at && !M.atGate && !S.task && ['w','a','s','d'].some(x=>k[x])) openGate();
  if (!at && M.atGate && D && D.open){ D.open=false; dirty.detail=true; }
  M.atGate=at;
}
/** 讀回存檔：人在街上的話，放回車道口 */
function gateLand(){ if (S.leave) S.leave=null; if (S.gate){ S.gate.up=S.gate.open=false; } if (player.pos[1]<-50) player.pos=spotOf('ramp').slice(); }
/** 檢討報告：今天在街上遇到誰 */
const meetAar=()=>{ const L=[...new Set(S.metToday||[])].map(id=>STREET_MEET.find(m=>m.id===id)).filter(Boolean); return L.length?`<div class="note">在街上遇到：${L.map(m=>m.n).join('、')}。</div>`:''; };
