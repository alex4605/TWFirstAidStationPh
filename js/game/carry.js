"use strict";
/* 還開著 STILL OPEN — 接續下一天
   受困情境本來就是一天接一天。白班結束後可以接續：
   架上剩下的藥、留下來的幫手、昨晚睡了多少、夜裡發生的事，都帶到下一天的早上。
   夜裡沒有藥師，所以帳面沒有人記——早上的帳面一定比昨天更不準。
   資料存在這台瀏覽器裡；換一台裝置或清掉網站資料，就從第四天的狀態重新開始。 */

const CARRY_KEY = d => `stillopen.carry.${SEED}.${d}`;
const storeOK = (()=>{ try { const k='stillopen.t'; localStorage.setItem(k,'1'); localStorage.removeItem(k); return true; } catch(e){ return false; } })();

/** 誰的哪一種藥，已經給到第幾天：「病人|藥」→ 日數 */
function gaveNow(){
  const out=gaveSoFar();
  S.jobs.forEach(j=>{ if (j.kind!=='rx' || j.status!=='done' || j.flag) return;
    const n=/×(\d+) 天份/.exec(j.dose), once=/×1$|over 10 min|IV (slow|push)/.test(j.dose);      // 一劑就好的（疫苗、TXA、推注），接下來幾天不會再開給同一個人
    if (n || once) out[j.pid+'|'+j.d]=DAY+(n?+n[1]:j.d==='tt'?60:7); });
  return out;
}
const gaveSoFar=()=>Object.fromEntries(Object.entries(CARRY&&CARRY.gave&&typeof CARRY.gave==='object'?CARRY.gave:{}).filter(([,d])=>d>DAY));
function buildCarry(){
  const ev = S.night ? S.night.ev : [];
  return {
    day: DAY+1, from: DAY, who: S.who||null,
    drugs: Object.fromEntries(DRUGS.map(d=>[d.id,[d.have,d.counted?d.have:d.book,d.counted?1:0,d.unverified||0]])),
    odd: (S.odd||[]).filter(x=>x.id in OFFLIST).map(x=>x.old?[x.id,x.q,1]:[x.id,x.q]), oddSeen: S.oddSeen||[],      // 自己調的不留到隔天
    sum: soFar(), diary: diaryAll(), wld:{seen:S.wldSeen||[], did:askDone(), quiz:S.wldQuiz||[], echo:S.wldEcho||[], due:(S.wldDue||[]).filter(x=>x.day>warDay())},
    eveExpo: S.eve?S.eve.expo:0, met: (S.met||[]).slice(-60), metDid: (S.metDid||[]).slice(-20), upDays: S.upDays||0, endNo: (S.endNo||[]).slice(-12),
    rest: S.rest?{left:S.rest.left}:null,                      // 代班藥師還留幾天；0 是明天早上就走
    sup: S.sup, fuel: S.fuel, genOn: S.genOn,
    fatigue: S.night ? S.night.fatigue : Math.min(100,S.fatigue+30),
    night: S.night ? {mode:S.night.mode, ev} : null,
    helpers: S.helpers.filter(r=>r.active).map(r=>({h:r.h, scope:r.scope, briefed:r.briefed})),
    patients: Object.fromEntries(PATIENTS.map(p=>[p.id,{asked:p.asked, harm:p.harm, events:p.events||[]}])),
    unresolved: unresolvedFollowUps().filter(f=>!f.src.prevDay).map(f=>({pid:f.src.pat.id, drug:rxShort(f.src)})),
    gave: gaveNow(),
    verdicts: S.off ? CARRY.verdicts||{} : Object.fromEntries(Object.keys(COMP).map(k=>[k,verdict(k)])),
  };
}
function goNextDay(){
  if (!storeOK) return;
  saveNextDay(); reloadTo(SEED, DAY+1, 'new');
}

/* 早上開站前：把昨天帶過來 */
let CARRY = null;
/* 存檔可能是舊版留下來的，或寫到一半：缺了下面任何一塊就當作沒有存檔，從新的狀態開始，不要整頁開不起來 */
const usableCarry = c => !!c && ['drugs','patients','sup'].every(k=>c[k] && typeof c[k]==='object')
  && Array.isArray(c.helpers) && c.helpers.every(x=>x && x.h && Array.isArray(x.scope))
  && Number.isFinite(c.fuel) && Number.isFinite(c.fatigue);
/** 讀進來先洗一次：形狀不對的那一格拿掉，其他的照用。之後的程式就不用每個地方都防 */
function cleanCarry(c){
  const arr=x=>Array.isArray(x)?x:[], obj=x=>x&&typeof x==='object'&&!Array.isArray(x)?x:{}, str=x=>typeof x==='string', num=(x,d)=>Number.isFinite(x)?x:d, strs=x=>arr(x).filter(str);
  const evs=x=>arr(x).filter(e=>e&&str(e.t)&&str(e.title)&&str(e.txt)), w=obj(c.wld);
  return {...c, who:c.who&&typeof c.who==='object'&&usableWho(c.who)?c.who:null,
    drugs:Object.fromEntries(Object.entries(obj(c.drugs)).filter(([,v])=>Array.isArray(v)&&Number.isFinite(v[0])&&v[0]>=0&&Number.isFinite(v[1])).map(([k,v])=>[k,[v[0],Math.max(0,v[1]),v[2]?1:0,Math.max(0,num(v[3],0))]])),
    odd:arr(c.odd).filter(x=>Array.isArray(x)&&str(x[0])&&Number.isFinite(x[1])&&x[1]>0), oddSeen:strs(c.oddSeen), sum:obj(c.sum), diary:arr(c.diary), gave:obj(c.gave), verdicts:obj(c.verdicts),
    wld:{seen:strs(w.seen), did:arr(w.did).filter(x=>Array.isArray(x)&&x.length===2), quiz:strs(w.quiz), echo:strs(w.echo), due:arr(w.due).filter(x=>x&&Number.isFinite(x.day)&&str(x.txt)&&x.fx&&typeof x.fx==='object')},
    eveExpo:num(c.eveExpo,0), met:strs(c.met), metDid:arr(c.metDid), upDays:num(c.upDays,0), endNo:arr(c.endNo),
    sup:Object.fromEntries(Object.keys(S.sup).map(k=>[k,obj(c.sup)[k]!==false])), fuel:Math.max(0,num(c.fuel,0)), genOn:!!c.genOn, fatigue:Math.max(0,Math.min(100,num(c.fatigue,30))),
    night:c.night&&str(c.night.mode)?{mode:c.night.mode, ev:evs(c.night.ev)}:null,
    helpers:arr(c.helpers).filter(x=>x&&x.h&&str(x.h.name)&&str(x.h.skill)&&Array.isArray(x.scope)).map(x=>({h:{...x.h, risky:strs(x.h.risky), col:num(x.h.col,0x8a9a8a), ta:str(x.h.ta)?x.h.ta:'這個人'}, scope:strs(x.scope), briefed:!!x.briefed})),
    patients:Object.fromEntries(Object.entries(obj(c.patients)).filter(([,p])=>p&&typeof p==='object').map(([k,p])=>[k,{asked:p.asked, harm:p.harm, events:arr(p.events)}])),
    unresolved:arr(c.unresolved).filter(u=>u&&str(u.pid)&&str(u.drug))};
}
const ODD_NIGHT=.22, FUEL_LOW=35, AID_MAX=4;                              // 搜刮品每晚大約少掉兩成；油低於這個數，清晨會有人先送一桶
function applyCarry(){
  if (DAY<=4) return false;
  try { CARRY = JSON.parse(localStorage.getItem(CARRY_KEY(DAY))||'null'); } catch(e){ CARRY=null; }
  if (!usableCarry(CARRY)){ CARRY=null; return false; }
  CARRY=cleanCarry(CARRY);
  // 藥：夜班沒有藥師。夜裡用掉的沒有人記在帳上；有代班藥師的那幾晚，帳是對的
  const kept=!!restOf(CARRY);
  DRUGS.forEach(d=>{
    const c=CARRY.drugs[d.id]; if (!c) return;
    d.have=c[0]; d.book=c[1]; d.counted=!!c[2]; d.unverified=c[3]||0;
    if (d.st!=='ctrl' && d.have>0){
      const used=Math.min(d.have, Math.round(d.have*rnd(.03,.12)));
      d.have-=used; if (kept) d.book=Math.max(0,d.book-used); else if (used>0) d.counted=false;   // 帳面沒動
    }
  });
  // 歸零的常用藥：夜裡有人分一點過來，撐一天用。管制和冷藏的不會這樣送
  S.nightAid = keyedShuffle(DRUGS.filter(d=>d.have<=0 && d.st==='rt'),'aid'+DAY).slice(0,AID_MAX).map(d=>{
    const n=d.q>=100 ? Math.ceil(d.q*.12/10)*10 : Math.ceil(d.q*.12); d.have+=n; d.book+=n; return d.id; });
  S.sup = {...S.sup, ...CARRY.sup};
  // 清單以外的東西（較早的存檔沒有這一塊）
  S.oddSeen = Array.isArray(CARRY.oddSeen) ? CARRY.oddSeen.map(id=>ODD_WAS[id]||id) : [];
  (Array.isArray(CARRY.odd)?CARRY.odd:[]).forEach(x=>{ if (!Array.isArray(x)) return;
    if (keyedRand('nightodd|'+x[0])<ODD_NIGHT){ S.oddUsed=(S.oddUsed||0)+1; return; }                  // 夜裡被用完，或讓人帶走了
    addOdd(x[0], x[1]); const o=x[2] && oddOf(ODD_WAS[x[0]]||x[0]); if (o){ o.old=1; o.src='前幾天搜刮回來的'; } });
  // 柴油：開了一整夜；偶爾夜裡有人送來一點
  S.fuel = Math.max(0, CARRY.fuel - (CARRY.genOn?rint(30,40):0) + (chance(.4)?rint(30,60):0));
  if (S.fuel<FUEL_LOW){ S.fuel+=rint(45,65); S.fuelAid=true; }      // 冰箱要斷電的站先送：夠省著用一天，不夠全開
  S.genOn = S.fuel>0;
  S.fatigue = CARRY.fatigue; applyRest();
  S.expo = Math.max(0,S.expo+Math.max(UP_MIN,Math.min(25,+CARRY.eveExpo||0)));              // 昨晚開過燈、上過地面，或把遮光布拉好了（較早的存檔沒有這一格）
  // 病人：還在站裡的人，記得你問過什麼、出過什麼事
  PATIENTS.forEach(p=>{ const c=CARRY.patients[p.id]; if (!c) return;
    p.asked=c.asked; p.harm=c.harm; p.events=c.events; });
  // 留下來的幫手：昨天的授權與作業簡介還在；有人今天早上會走
  CARRY.helpers.forEach((x,i)=>{
    const stay = chance(.7) ? 1e9 : rint(90,300);
    x.h.id='c'+i;                    // 今天新來的人也從 h1 編起，留下來的要換一組編號，交辦才不會交給另一個人
    S.helpers.push({h:x.h, scope:x.scope, active:true, briefed:x.briefed, err:0,
      joinedAt:0, leaveAt:stay, spot:null, away:0, chats:0, carried:true});
    if (stay<1e9) x.h.leaveWhy = pick(['上面的收容所要我回去顧我的家人。','站長把我調去別的站。','我撐了兩天，真的撐不住了。']);
  });
  return true;
}
/* 開站時的紀錄與昨晚的後續 */
function morningAfter(){
  if (!CARRY) return;
  log(S.off?`${dayName(DAY)}。代班藥師在調劑檯，你今天休息。`:`${dayName(DAY)}。藥局照昨天留下的樣子開設。`,'l-key');
  if (S.fresh) log(byDay(REST_BYE),'l-ok');
  if (CARRY.night) CARRY.night.ev.filter(e=>e.ok==='bad').forEach(e=>log(`昨晚 ${e.t}：${e.title}——${e.txt}`,'l-bad'));
  if (CARRY.helpers.length) log(`昨天的幫手留下來了：${CARRY.helpers.map(x=>x.h.name).join('、')}。`,'l-ok');
  if (Array.isArray(CARRY.met)) S.met=CARRY.met.filter(id=>STREET_MEET.some(m=>m.id===id));      // 街上遇過的人，先不重複
  if (Array.isArray(CARRY.endNo)) S.endNo=CARRY.endNo.filter(x=>Array.isArray(x)&&x[0] in FAREWELL&&Number.isFinite(x[1]));      // 前幾天誰來問過你，你說再待一陣子
  if (CARRY.upDays>0) S.upDays=Math.min(99,CARRY.upDays|0);      // 白天上去過幾天，守門的人記得
  if (Array.isArray(CARRY.metDid)) S.metDid=CARRY.metDid.filter(x=>Array.isArray(x)&&x.length===3&&!!STREET_ASK[x[0]]);      // 你那天怎麼回他的
  if (CARRY.eveExpo>=3) log('昨晚車道口有光、有人進出，天上的東西記得這裡。今天的曝光會比較高。','l-warn');
  else if (CARRY.eveExpo<=-3) log('昨晚把車道口的遮光布拉好了，今天的曝光從比較低的地方開始。','l-ok');
  if (!restOf(CARRY)) log('夜裡沒有藥師，用掉的藥沒有人記在帳上。今天的帳面比昨天更不準。','l-warn');
  // 昨天沒處理好的那幾筆：早上醫師會來問
  (CARRY.unresolved||[]).slice(0,2).forEach((u,i)=>{
    const p=patById[u.pid]; if (!p) return;
    S.pending.push({at:5+i*7, fu:{j:{n:'昨', pat:p, drug:{n:u.drug, id:''}, dose:'（昨天的處方）', flag:'inter', prevDay:true,
      fx:'昨晚狀況變差，到現在還沒有好轉', doneAt:null}, cause:'rx'}});
  });
}
/** 昨天最弱的那一項能力，就是今天的目標。沒有（第一天、全部達成、舊存檔）就回傳 null */
function todayGoal(){
  const v=(CARRY&&CARRY.verdicts)||{}, L=Object.keys(COMP).filter(k=>v[k]===1||v[k]===2).sort((a,b)=>v[b]-v[a]);
  return L[0]||null;
}
/* 開場簡報的「昨天」那一段 */
function carryBriefHtml(){
  if (DAY<=4) return '';
  if (!CARRY) return `<div class="note warn">找不到${dayName(DAY-1)}的紀錄（換了裝置，或網站資料被清掉了）。今天從新的狀態開始。</div>`;
  const ev = CARRY.night ? CARRY.night.ev : [];
  const out = DRUGS.filter(d=>d.have<=0).map(d=>drugShort(d));
  const goal=todayGoal();
  return `${goal?`<div class="note"><b>今天先顧這一項：${COMP[goal][0]}</b><br>昨天是「${VN[CARRY.verdicts[goal]]}」。下班的檢討會看今天有沒有比較好。</div>`:''}<h2>昨天留下來的</h2>
    <div class="tblwrap"><table class="stack">
      ${ev.map(e=>`<tr><td style="white-space:nowrap">${e.t}</td><td class="verd ${e.ok==='ok'?'v0':e.ok==='mid'?'v1':'v2'}" style="text-align:left">${e.title}</td><td>${e.txt}</td></tr>`).join('')}
    </table></div>
    <ul><li>今早疲勞 <b>${Math.round(S.fatigue)}／100</b>${S.fatigue>=TIRED?'，你一開始就累了，五對要自己核對。':''}</li>
      <li>發電機油 <b>${Math.round(S.fuel)} L</b>${S.fuel<60?'，撐不過今晚。':''}</li>
      ${S.fuelAid?'<li>清晨有人送來一桶柴油。說是油快用完的站先給。<b>省電用，才撐得到明天</b>。</li>':''}
      ${S.oddUsed?`<li>搜刮回來的藥，夜裡用掉或讓人帶走 <b>${S.oddUsed} 樣</b></li>`:''}
      <li>留下來的幫手：${CARRY.helpers.length?CARRY.helpers.map(x=>`<b>${x.h.name}</b>（${x.h.skill}）`).join('、'):'沒有'}</li>
      ${S.nightAid&&S.nightAid.length?`<li>夜裡鄰站分過來一點：<b>${S.nightAid.map(id=>drugShort(drugById[id])).join('、')}</b>，大概撐一天</li>`:''}
      ${out.length?`<li>已經歸零：<b>${out.join('、')}</b></li>`:''}
      <li>${S.fresh?`${byDay(REST_BYE)}<b>帳面是對的，你也休息夠了：今天累得比較慢</b>。`:'夜裡沒有藥師，用掉的藥沒有人記在帳上，<b>今天的帳面比昨天更不準</b>。'}</li></ul>`;
}
