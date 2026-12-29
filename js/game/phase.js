"use strict";
/* 還開著 STILL OPEN — 日子不同，來的事不同
   第四天是原本的樣子，一件都不換；第五、六天只放進幾題跟戰局有關的。其他日子，把不像那個時候的處方、諮詢、衛教、支援、現場換成像的。
   換的是「哪幾題」，時間和件數不變。全部用固定亂數，不動主亂數。 */
const warDay = () => DAY+DAY_SHIFT;
const phaseOf = d => d<=3?'early':d<=6?'mid':d<=10?'late':'deep';
/* 平常的題庫裡，哪些像前幾天、哪些像後面。沒列到的，什麼時候都會發生 */
const FIT = {
  early:{ rx:[1,4,6,7,10,12,15,16,17,23,30,33,37], con:/外傷的民眾一直進來|樑壓了|正在抽搐|INR 驗出來/, edu:/接種後衛教|狗咬傷|燙傷的傷口|過敏史說清楚|退燒藥的間隔/,
    ass:/外傷治療車|撤離前|慢性病用藥清冊|巡迴發藥|大量傷患/, crowd:/找不到大人|擠成一團|狗也在發抖|燈閃了一下/ },
  late: { rx:[11,13,14,18,19,20,21,22,26,27,32,34,35,36], con:/還能撐幾天|拉肚子|缺藥而死人|平常吃的那種白色|只喝了幾口粥|吃壞肚子/, edu:/高血壓斷藥|降血壓藥|支架|心衰竭|補液|泡過污水|糖尿病的腳/,
    ass:/藥只剩兩天|藥不夠，先給誰|沒有人來領|藥袋用完|換一家廠牌|外國醫療隊|用剩的藥|淹過水|帳面跟架上/, crowd:/換藥吃|都在咳|還回來|來要安眠藥|放進口袋|整棟樓|塞錢/ },
};
const fits = (when,j) => { const f=FIT[when]; return j.kind==='rx' ? f.rx.includes(j.pid) : f[j.kind] ? f[j.kind].test(j.q||j.topic||j.title||'') : false; };
const inDays = (j,d=warDay()) => j.stage ? j.stage===(S.peace?'peace':warStage(d)) : !j.day || (d>=j.day[0] && d<=j.day[1]);
const samePhaseCard = (a,b) => a.kind==='rx' ? same(a,b) : (a.q||a.topic||a.title)===(b.q||b.topic||b.title);
/** 換幾成：離標準那幾天越遠，換得越多 */
const PHASE_MIX = {early:.6, mid:.3, late:.55, deep:.75};
function phaseJobs(){
  const ph=phaseOf(warDay()), k0='phase'+warDay(); if (warDay()===4) return;
  const like=ph==='early'?'early':'late', unlike=like==='early'?'late':'early';
  const swap=(kind,bank,fresh,bad)=>{
    if (ph==='mid'){ bank=[]; fresh=fresh.filter(j=>j.stage); if (!fresh.length) return; }
    const mine=JOBS.filter((j,i)=>i>=S.nextJob && j.kind===kind && !j.stat && !j.bag && !j.dep && !j.lockBy && (kind!=='rx'||!!j.flag===bad)
      && !(j.pid===1&&j.d==='acet') && !(j.pid===12&&j.d==='mor') && j.id!=='a3' && !RUMOURS.some(r=>r.q===j.q));
    // 每一份題庫一天只拿三分之一，照牌組接著往下發：接續下一天時，不會又是同一批
    const pos=DECK?DECK.pos:DAY-4, both=[[fresh.filter(j=>inDays(j)),'own'],[bank.filter(j=>!j.stat && !JSON.stringify(j).includes('第四天') && fits(like,{...j,kind})),'old']];
    const hand=(p,[L,tag])=>{ const n=Math.ceil(L.length/3); return p<0?[]:dealFrom(L,n,'phase'+kind+bad+tag,p*n); };
    const [own,old]=both.map(x=>hand(pos,x).filter(a=>!JOBS.some(b=>b.kind===kind && samePhaseCard({...a,kind},b))));
    const was=both.flatMap(x=>hand(pos-1,x)), again=j=>was.some(a=>samePhaseCard({...a,kind},j));              // 昨天才換進來的，今天又發到：先換掉
    const n=Math.min(own.length+old.length, Math.round(mine.length*PHASE_MIX[ph])), key=k0+kind+bad;
    const rank=j=>again(j)?0:fits(unlike,j)?1:fits(like,j)?3:2, out=keyedShuffle(mine.filter(j=>rank(j)<3),key).sort((a,b)=>rank(a)-rank(b)).slice(0,n);
    // 專屬那個時候的先放一半，剩下的從平常的題庫裡挑像的；不夠再用專屬的補
    const half=Math.ceil(out.length/2), put=[...own.slice(0,half), ...old, ...own.slice(half)].slice(0,out.length);
    put.forEach((j,i)=>{ const o=out[i], at=JOBS.indexOf(o); let by=o.by;
      if (kind==='rx' && bad){ by=j.preferBy; RX_STAT.by[o.by].bad--; RX_STAT.by[by].bad++; }
      JOBS[at]={...j, kind, t:o.t, ...(kind==='rx'?{by}:{})}; });
  };
  const rx=RAW_JOBS.filter(j=>j.kind==='rx').concat(RX_CLEAN,RX_FLAGGED);
  swap('rx', rx.filter(j=>!j.flag), PHASE_RX.filter(j=>!j.flag), false);
  swap('rx', rx.filter(j=>j.flag&&!j.lockBy&&j.preferBy), PHASE_RX.filter(j=>j.flag), true);
  swap('con', RAW_JOBS.filter(j=>j.kind==='con').concat(EXTRA_CONSULTS), PHASE_CON);
  swap('edu', RAW_JOBS.filter(j=>j.kind==='edu').concat(EXTRA_EDU), PHASE_EDU);
  swap('ass', EXTRA_ASSISTS, PHASE_ASS);
  swap('crowd', CROWD_CASES, PHASE_CROWD);
}
