"use strict";
/* 還開著 STILL OPEN — 隔天早上還記得的事
   一件事要跨過一夜，要存、要洗（舊檔和壞掉的檔）、要放回去。以前這三步散在三個地方，漏一步就斷線。
   現在一件事一格：save 下班時記什麼、read 讀進來先洗（舊檔沒有就給預設值）、wake 早上放回去。
   要加新的，加一格就好；存與讀由 carry.js 照這張表跑。這裡不抽主亂數。 */
const idMap=(v,ok)=>Object.fromEntries(Object.entries(v&&typeof v==='object'&&!Array.isArray(v)?v:{}).filter(([k,x])=>Object.hasOwn(drugById,k)&&ok(x)));
const more0=x=>Number.isFinite(x)&&x>0, listOf=v=>Array.isArray(v)?v:[];
const NIGHT_ITEMS=16, HOT_N=3, HOT_MIN=.03;                              // 一夜有幾樣被拿過；昨天用得最兇的記幾樣、至少用掉儲備的多少才算
const OVERNIGHT={
  /* 昨晚開過燈、上過地面，或把遮光布拉好了 */
  eveExpo:{ save:()=>S.eve?S.eve.expo:0, read:v=>Number.isFinite(v)?v:0, wake:v=>{ S.expo=Math.max(0,S.expo+Math.max(UP_MIN,Math.min(25,v))); } },
  /* 街上遇過的人、你怎麼回他、白天上去過幾天、誰來問過你要不要走 */
  met:{ save:()=>(S.met||[]).slice(-60), read:v=>listOf(v).filter(id=>STREET_MEET.some(m=>m.id===id)), wake:v=>{ S.met=v; } },
  metDid:{ save:()=>(S.metDid||[]).slice(-20), read:v=>listOf(v).filter(x=>Array.isArray(x)&&x.length===3&&!!STREET_ASK[x[0]]), wake:v=>{ S.metDid=v; } },
  upDays:{ save:()=>S.upDays||0, read:v=>more0(v)?Math.min(99,v|0):0, wake:v=>{ if (v) S.upDays=v; } },
  endNo:{ save:()=>(S.endNo||[]).slice(-12), read:v=>listOf(v).filter(x=>Array.isArray(x)&&x[0] in FAREWELL&&Number.isFinite(x[1])), wake:v=>{ S.endNo=v; } },
  /* 夜裡被拿走的藥：{代號:數量}。舊檔沒有這一格，照以前的方式每樣少一點 */
  took:{ save:nightTook, read:v=>v===undefined?null:idMap(v,more0), wake(v){
    const kept=!!restOf(CARRY); if (!v) return nightOld(kept);
    for (const [id,n] of Object.entries(v)){ const d=drugById[id], k=Math.min(d.have,n); d.have-=k; if (kept) d.book=Math.max(0,d.book-k); else if (k) d.counted=false; } } },      // 沒有藥師的晚上，帳面沒動
  /* 混進架上的：含量不同的、受潮過期的。挑出來以前一直都在 */
  wrong:{ save:()=>Object.fromEntries(DRUGS.filter(d=>d.mixed||d.spoiled).map(d=>[d.id,[d.mixed||0,d.spoiled||0]])), read:v=>idMap(v,x=>Array.isArray(x)&&x.length===2&&x.every(n=>n>=0&&Number.isFinite(n))),
    wake(v){ for (const id in v) [drugById[id].mixed,drugById[id].spoiled]=v[id]; } },
  /* 做過的衛教 */
  taught:{ save:()=>Object.fromEntries(PATIENTS.filter(p=>p.educated.length).map(p=>[p.id,p.educated])), read:v=>Object.fromEntries(Object.entries(v&&typeof v==='object'?v:{}).map(([k,L])=>[k,listOf(L).filter(x=>typeof x==='string')])),
    wake(v){ PATIENTS.forEach(p=>{ if (v[p.id]) p.educated=v[p.id].slice(); }); } },
  /* 昨天用得最兇的幾樣 */
  hot:{ save:hotNow, read:v=>listOf(v).filter(id=>Object.hasOwn(drugById,id)).slice(0,HOT_N), wake:v=>{ S.hot=v; } },
  /* 冰箱：昨晚溫度失守的話，裡面的藥先隔離。還沒判斷完的，明天還在 */
  hold:{ save:()=>S.coldHold||{}, read:v=>idMap(v,more0), wake:v=>{ S.coldHold={...v}; } },
  cold:{ save:()=>!!(S.night&&S.night.cold), read:v=>v===true, wake:v=>{ if (v) coldMorning(); } },
};
const nightSave=()=>Object.fromEntries(Object.entries(OVERNIGHT).map(([k,x])=>[k,x.save()]));
const nightRead=c=>Object.fromEntries(Object.entries(OVERNIGHT).map(([k,x])=>[k,x.read(c[k])]));
const nightWake=c=>Object.entries(OVERNIGHT).forEach(([k,x])=>x.wake(c[k]));

/* ---------- 夜裡用掉的藥 ---------- */
const usedToday=d=>((S.used||{})[d.id]||0)+(((S.mate||{}).use||{})[d.id]||0);
function hotNow(){ return DRUGS.filter(d=>d.st==='rt'&&usedToday(d)/d.q>=HOT_MIN).sort((a,b)=>usedToday(b)/b.q-usedToday(a)/a.q).slice(0,HOT_N).map(d=>d.id); }
/** 護理師夜裡會拿的，多半是白天也在用的那幾樣；另外，報告裡寫到的那幾件事一定有用到 */
function nightTook(){
  const key=d=>keyedRand('took'+DAY+d.id), L=DRUGS.filter(d=>d.st==='rt'&&d.have>0).sort((a,b)=>key(a)-(usedToday(a)?.5:0)-key(b)+(usedToday(b)?.5:0)).slice(0,NIGHT_ITEMS);
  const out=Object.fromEntries(L.map(d=>[d.id,Math.round(d.have*(.06+.12*keyedRand('tookn'+DAY+d.id)))]).filter(x=>x[1]>0));
  Object.entries(S.night&&S.night.took||{}).forEach(([id,n])=>{ const k=Math.min(drugById[id].have,Math.max(out[id]||0,n)); if (k>0) out[id]=k; });
  return out;
}
/** 較早的存檔：不知道夜裡用了什麼，每樣少一點 */
function nightOld(kept){
  DRUGS.forEach(d=>{ if (!CARRY.drugs[d.id] || d.st==='ctrl' || d.have<=0) return;
    const used=Math.min(d.have, Math.round(d.have*rnd(.03,.12))); d.have-=used; if (kept) d.book=Math.max(0,d.book-used); else if (used>0) d.counted=false; });
}
/** 夜裡那三件事各用了什麼。risky：鑰匙給錯人，藥少了，簿冊上沒有 */
function nightDoses({med,ped,ctrl}, risky){
  const took={acet:med==='bad'?10:6}; if (ped&&ped.fever&&ped.ok!=='bad') took.acetp=1;
  const d=['mor','fent'].map(id=>drugById[id]).find(x=>x.have>0);
  if (d && ctrl.pain && (ctrl.ok!=='bad'||risky)){ d.have--; if (!risky){ d.book=Math.max(0,d.book-1); S.ctrlLedger.push({t:ctrl.t,d:d.n,p:'夜間用藥',dual:ctrl.ok==='ok'}); } }
  return took;
}
const nightTookHtml=()=>{ const L=Object.keys(CARRY.took||{}); return L.length?`<li>夜裡有人來拿過：<b>${L.slice(0,6).map(id=>drugShort(drugById[id])).join('、')}</b>${L.length>6?`，還有 ${L.length-6} 樣`:''}。${restOf(CARRY)?'代班藥師都記在帳上了。':'數量沒有人記，<b>要點就先點這幾樣</b>。'}</li>`:''; };

/* ---------- 冰箱壞了一夜 ----------
   裡面的藥先整批隔離，架上算零。早上第一件檯面工作：照每一盒放的位置和溫度卡，決定照常用、隔離待判、不能用。 */
const COLD_CH={ok:'照常使用', hold:'隔離，先問過', out:'不能用了'};
function coldMorning(){
  S.fridge=COLD_NIGHT; const H=S.coldHold=S.coldHold||{};
  DRUGS.filter(d=>d.st==='cold'&&d.have>0).forEach(d=>{ H[d.id]=(H[d.id]||0)+d.have; d.have=d.book=0; d.counted=true; });
}
const coldHeld=()=>Object.keys(S.coldHold||{}).length>0;
const coldJob=()=>{ if (coldHeld()) JOBS.push({kind:'flow', mode:'cold', k:'cold', t:2}); };
/** 判斷完，能用的才回到架上。ans：每一列決定怎麼處理 */
function coldBack(j, ans){
  j.rows.forEach((r,i)=>{ if (ans[i]!=='ok') return; const d=drugById[r.id]; d.have+=r.q; d.book+=r.q; if (r.to!=='ok') d.spoiled=(d.spoiled||0)+r.q; });
  S.coldHold={}; dirty.stock=true;
}
HANDS.cold={ name:'判斷冷藏藥', comp:'P5',
  make(k){ return Object.entries(S.coldHold||{}).flatMap(([id,n])=>{
    const d=drugById[id], lots=Math.min(n,3), a=flowInt(0,2,k+id); let left=n;
    return Array.from({length:lots},(_,i)=>{ const q=i===lots-1?left:Math.floor(n/lots), L=COLD_SPOT[['ok','hold','out'][(a+i)%3]], to=['ok','hold','out'][(a+i)%3]; left-=q; return {id, n:d.n, u:d.u||'支', q, to, ...flowPick(L,k+id+i)}; }); }); },
  blank:()=>'', ready:j=>j.ans.every(a=>a),
  tap(j,what,i,v){ j.ans[i]=v; },
  mark(j,i){ const a=j.ans[i], r=j.rows[i]; return a===r.to?'good':a==='ok'?'bad':'mid'; },
  left:j=>`決定了 ${j.ans.filter(a=>a).length}／${j.rows.length} 批`,
  miss:(j,i)=>`你選「${COLD_CH[j.ans[i]]}」，應該「${COLD_CH[j.rows[i].to]}」：${COLD_WHY[j.rows[i].to]}`,
  after(j,m){ coldBack(j,j.ans); S.decisions.push({t:clock(S.t),cold:true,choice:'昨晚冰箱失溫，逐批判斷',txt:j.rows.map((r,i)=>`${drugShort(drugById[r.id])} ${r.q} ${r.u}：${COLD_CH[j.ans[i]]}`).join('、')});
    if (m.includes('bad')) log('※ 脫離過冷藏的藥回到架上了。看外觀看不出來。','l-bad'); else say(j.who,'好，我照你寫的貼標籤。今天晚上我會看溫度。',5000); } };
FLOW_NAME.cold=HANDS.cold.name; FLOW_MAKE.cold=HANDS.cold.make; FLOW_AFTER.cold=HANDS.cold.after;

/* ---------- 混進架上的藥，數的時候才遇到 ---------- */
const ODD_CELLS=10;
/** 開始數：架上混著不對的，這一把裡就會有幾顆（排裝是幾排） */
function newCnt(j){
  const c={total:0,strips:0,loose:0}, d=j.drug, n=(d.mixed||0)+(d.spoiled||0); if (!n || vialOf(j)) return c;
  const bl=d.pk.type==='blister', k=Math.min(2+(keyedRand('odd'+j.n)<.4?1:0),bl?Math.ceil(n/d.pk.per):n);
  c.odd={kind:d.mixed?'mixed':'wet', at:keyedShuffle([...Array(ODD_CELLS).keys()],'oddat'+j.n).slice(0,k), out:[]}; return c;
}
const oddLeft=c=>c&&c.odd?c.odd.at.filter(i=>!c.odd.out.includes(i)).length:0;
/** 交出去的那一刻：挑掉的離開架上；沒有挑的，跟著藥袋出去了 */
function oddSettle(j,n){
  const d=j.drug, c=j.cnt, off=k=>{ for (const f of ['mixed','spoiled']){ const x=Math.min(d[f]||0,k); if (x) d[f]-=x; k-=x; } };
  if (vialOf(j)){ if (!d.spoiled) return; off(n); if (!j.flag && keyedRand('warm'+j.n)<.5) harm(j,'warm'); return; }
  if (!c || !c.odd) return; const per=d.pk.type==='blister'?d.pk.per:1, left=oddLeft(c), got=c.odd.at.length-left, k=Math.min(d.have,got*per); d.have-=k; d.book=Math.max(0,d.book-k); off((got+left)*per);
  if (got) log(`數 ${drugShort(d)} 的時候，挑出 ${got} ${per>1?'排':'顆'}不對的。`,'l-ok');
  if (left){ mark('P2',false,`#${num(j)} ${drugShort(d)} 裡混著不對的，沒有挑出來`); if (!j.flag) harm(j,c.odd.kind); } else mark('P2',true,`#${num(j)} 數藥時挑出混進來的藥`);
}

/* ---------- 病人記得你 ---------- */
/** 被你的藥傷過的人，今天第一次領藥會先問一句 */
function askAgain(j){ const p=j.pat; if (!p.hurt) return; p.hurt=false; p.harm=Math.max(0,p.harm-1); say(p.child?'家屬':p.nm, keyedPick(AGAIN_SAY,'again'+p.id+DAY), 5200); }
/** 已經教過的主題不再排：換一個還沒教過的，換不到就少一件 */
function swapTaught(){
  const was=j=>{ const p=patById[j.pid]; return !!p&&p.educated.includes(j.topic); }, pool=keyedShuffle(RAW_JOBS.filter(j=>j.kind==='edu').concat(EXTRA_EDU).filter(j=>!was(j)),'taught'+DAY);
  JOBS.filter(j=>j.kind==='edu'&&!j.forYou&&was(j)).forEach(j=>{ const x=pool.find(p=>!JOBS.some(q=>q.kind==='edu'&&q.topic===p.topic&&q.pid===p.pid)), t=j.t; dropJob(j); if (x) JOBS.push({...x,kind:'edu',t}); });
}

/* ---------- 站裡被污染 ---------- */
const sealed=()=>S.t<(S.sealedTo||0);
function sealOff(){ S.sealedTo=S.t+T.sealed; log(`污染的那一段走道封起來，${clock(Math.min(720,S.sealedTo))} 以前配藥都要繞路。`,'l-warn'); }
