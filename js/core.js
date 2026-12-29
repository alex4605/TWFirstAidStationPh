"use strict";
/* 還開著 STILL OPEN — 亂數種子、共用小工具與場地分區 */

/* =========================================================================
   還開著 STILL OPEN — v1.11「藥師視角（EMT-2）」
   空間、人員配置、藥品品項與七日儲備量取自衛福部 114 年
   「急救站設置參考指引」本文與附件四、附件五、附件六；
   冷鏈與 72 小時自主維生取自「地下空間作為替代醫療場所運作指引」。
   ========================================================================= */

/* ---------- 0a. 可重現的亂數 ----------
   訓練工具需要「整班跑同一場」的能力：種子寫在網址 #seed=xxxx，
   同一個種子會生出完全相同的幫手、事件與時序，可橫向比較。 */
const hashSeed = () => (/seed=([A-Za-z0-9_-]{1,16})/.exec(location.hash||'')||[])[1] || null;
const hashDay  = () => { const m=/day=(\d{1,2})/.exec(location.hash||''), d=m?+m[1]:4; return d>=4&&d<=30?d:4; };
/* 每台瀏覽器有自己的一副牌，種子寫成「牌組-第幾班」（例如 K7QF2A-3）。同一副牌的每一班接著往下發，
   一輪發完才重洗，所以連著玩幾班不會一直遇到同樣的題目。題目怎麼發只看種子，不看玩過什麼：把種子給別人，一樣是同一場。 */
const DECK_KEY='stillopen.deck';
const myDeck = () => {
  let d=null; try { d=JSON.parse(localStorage.getItem(DECK_KEY)||'null'); } catch(e){ /* 讀不到就換一副新的 */ }
  if (d && /^[A-Z0-9]{2,8}$/.test(d.id) && Number.isInteger(d.n) && d.n>=0 && d.n<900) return d;
  return keepDeck({id:Math.random().toString(36).slice(2,8).toUpperCase()||'A1', n:0});
};
const keepDeck = d => { try { localStorage.setItem(DECK_KEY,JSON.stringify(d)); } catch(e){ /* 記不住：下一場會是另一副牌 */ } return d; };
const newSeed = () => { const d=myDeck(); return d.id+'-'+(d.n+1); };
const SEED = (()=>{
  const given = hashSeed();
  if (given) return given;
  const s = newSeed();
  try { history.replaceState(null,'','#seed='+s); } catch(e){ /* 無法改寫網址時略過；本場種子仍然有效，只是不能分享連結 */ }
  return s;
})();
/* 第幾天。白班結束後可以「接續下一天」：網址會帶 day=5，前一天的結果從瀏覽器暫存讀回來。
   每一天的亂數另外派生，所以第五天的班表、幫手與事件跟第四天不一樣。 */
const DAY = hashDay();
const RUNKEY = SEED + (DAY>4 ? '/D'+DAY : '');
/** 這一場是哪一副牌的第幾手（從 0 起算；接續的每一天再往下一手）。自己取的種子沒有編號，就是 null */
const DECK = (()=>{ const m=/^(.+)-(\d{1,3})$/.exec(SEED); return m ? {id:m[1], pos:Math.max(0,+m[2]-1)+DAY-4} : null; })();
/** 開始值班：這一手算發掉了，下一場從後面接著發 */
const useDeck = () => { const d=myDeck(); if (DECK && DECK.id===d.id && DECK.pos+1>d.n) keepDeck({id:d.id, n:DECK.pos+1}); };
/* 程式裡的 DAY 一律從 4 起算；玩家可以選別的日子進站，畫面上寫的就跟著往前或往後挪 */
let DAY_SHIFT = 0;
const cnNum = n => { const c='零一二三四五六七八九'; return n<10?c[n]:n<20?'十'+(n%10?c[n%10]:''):n<100?c[Math.floor(n/10)]+'十'+(n%10?c[n%10]:''):String(n); };
const dayName = (n,shift=DAY_SHIFT) => `第${cnNum(Math.max(1,n+shift))}天`;
// 改了網址上的種子或天數就重開一場（要整個比對：「AB」不等於「ABC」）
addEventListener('hashchange',()=>{ if (hashSeed()!==SEED || hashDay()!==DAY) location.reload(); });
const rng = (()=>{                       // mulberry32
  let h=1779033703^RUNKEY.length;
  for (let i=0;i<RUNKEY.length;i++){ h=Math.imul(h^RUNKEY.charCodeAt(i),3432918353); h=h<<13|h>>>19; }
  let a=(h^h>>>16)>>>0;
  const next=()=>{ a|=0; a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296; };
  next.at=v=>v==null?a:(a=v);                       // 存檔要記得抽到哪裡：接著玩，後面的事才會一樣
  return next;
})();
/* 畫面效果專用的亂數（NPC 漫步、鏡頭晃動、灰塵）。不吃種子：
   這些每一幀都在抽，若與劇情共用同一條亂數序列，幀率不同的兩台機器
   跑同一個種子就會抽到不同的事件結果。 */
const fxRnd = (a,b)=>a+Math.random()*(b-a);
/** 玩家手打的文字要先跳脫才能放進 innerHTML（例如「<5 mg」） */
const esc = s => String(s==null?'':s).replace(/[&<>"']/g,
  c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/** 工作單編號的兩位數寫法（#07） */
const num = j => /^\d+$/.test(j.n) ? String(j.n).padStart(2,'0') : String(j.n);      // 昨天的處方編號是「昨」
const rxNo = j => j.n==='昨' ? '昨天那張' : '#'+num(j);
/** 藥名縮寫：「Morphine 10mg/1ml/A」→「Morphine」。只看第一個字認不出是什麼的，多帶一個字：「0.9% 生理食鹽水」「Vit B1/B6/B12」 */
const nameShort = n => { const w=n.split(' '); return w[1] && /[.%]$|^(Vit|Silver|Magnesium|Tranexamic)$/.test(w[0]) ? w[0]+' '+w[1] : w[0]; };
/** 同一個成分有口服也有針劑或藥水時，後面兩種連規格一起寫：不然盤點會同時說它歸零、又說它低於兩成五 */
const _short=new Map();                                          // 每次重畫都會用到，算過就記著
const drugShort = d => { if (_short.has(d.n)) return _short.get(d.n);
  const n=nameShort(d.n), twin=d.f!=='口服' && DRUGS.some(x=>x.f==='口服' && x.id!==d.id && nameShort(x.n)===n), r=twin ? `${n} ${d.n.slice(n.length+1).split(' ')[0]}` : n;
  _short.set(d.n,r); return r; };
/** 處方上寫的那個名字（可能是英文處方）的縮寫 */
const rxShort = j => nameShort(j.enName||j.drug.n);
/** 玩家看得到的存量：這一批盤點過才知道實際數字，否則只有帳面 */
const seenQty = d => d.counted ? d.have : d.book;
/** 三級判定（good／mid／bad）各對應一個值：顏色、文字、符號都用這個 */
const byV = (v,good,mid,bad) => v==='good' ? good : v==='mid' ? mid : bad;
/** 複選題（衛教、支援作業、窗口狀況、語言）算不算做對：一項都沒選錯，而且選足了 */
const passed = j => j.score[1]===0 && j.score[0]>=j.need;
const rnd   = (a,b)=>a+rng()*(b-a);
const rint  = (a,b)=>Math.floor(rnd(a,b+1));
const pick  = arr=>arr[Math.floor(rng()*arr.length)];
const chance= p=>rng()<p;
function shuffle(arr){ const a=arr.slice();
  for (let i=a.length-1;i>0;i--){ const j=Math.floor(rng()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a; }
const sample = (arr,n)=>shuffle(arr).slice(0,n);
/* 選項的顯示順序。題庫裡正解大多寫在第一個、複選題的對的全排在前面——
   不打亂的話，玩家不用懂藥也猜得到。這裡用「種子＋題目」決定順序，
   不動主亂數（主亂數的抽取順序會隨玩家操作而變），所以同一個種子、同一題，順序永遠一樣。 */
function keyedShuffle(arr, key, run=RUNKEY){
  let h=2166136261;
  const s=run+'|'+key;
  for (let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); }
  const r=()=>{ h=Math.imul(h^h>>>15,2246822507); h=Math.imul(h^h>>>13,3266489909); h^=h>>>16; return (h>>>0)/4294967296; };
  const a=arr.slice();
  for (let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
/* 發牌：這一手從第 pos×K 張開始拿 k 張（K：一手最多拿幾張）。重洗的時候，上一輪前半的先出來，
   同一張牌至少隔半副才會再遇到。沒有牌組（自己取的種子）就照原本的方式抽。 */
function deckRound(arr, key, r){
  let L=null;
  for (let i=0;i<=r;i++){ const half=L&&new Set(L.slice(0,Math.ceil(L.length/2))), next=keyedShuffle(arr, key+'|'+i, DECK?DECK.id:SEED);
    L=half ? [...next.filter(x=>half.has(x)), ...next.filter(x=>!half.has(x))] : next; }
  return L;
}
function dealFrom(arr, k, key, start){
  const N=arr.length, out=[]; k=Math.min(k,N); if (!k) return out;
  let r=Math.floor(start/N), at=start%N, L=deckRound(arr,key,r);
  while (out.length<k){ if (at>=N){ at=0; L=deckRound(arr,key,++r); } const x=L[at++]; if (!out.includes(x)) out.push(x); }
  return out;
}
const deal = (arr,k,key,K=k) => DECK ? dealFrom(arr,k,key,DECK.pos*K) : sample(arr,k);
/** 同樣是發牌，但不動主亂數（開站之後才決定的那些用這個） */
const dealKeyed = (arr,k,key,K=k) => DECK ? dealFrom(arr,k,key,DECK.pos*K) : keyedShuffle(arr,key).slice(0,k);
/** 把一組事件平均鋪在 [from,to] 之間，加上抖動，回傳排序後的時間 */
function spread(n, from, to, jitter){
  const step=(to-from)/n, out=[];
  for (let i=0;i<n;i++){ const v=from+step*i+rnd(-(jitter||step*0.3),(jitter||step*0.3));
    out.push(Math.round(Math.max(from,Math.min(to,v)))); }
  return out.sort((a,b)=>a-b);
}

/* ---------- 0. 場地 ---------- */
const ZONES = [
  {id:'ramp', name:'救護車停車與動線區', a:[1,-15], b:[9,-9.4], c:0x161c1f, k:'車道口'},
  {id:'admin',name:'行政區',           a:[-13,-9], b:[-8,-4],  c:0x171e21, k:'指揮中心 5坪'},
  {id:'pharm',name:'藥局',             a:[-8,-9],  b:[-3,-4],  c:0x2a2317, k:'調劑作業 4坪'},
  {id:'tri',  name:'檢傷掛號區',       a:[-3,-9],  b:[3,-4],   c:0x211c19, k:'單一入口 4坪'},
  {id:'iso',  name:'隔離區',           a:[3,-9],   b:[8,-4],   c:0x1a2022, k:'負壓／帳篷'},
  {id:'mort', name:'罹難遺體管理區',   a:[9,-9],   b:[13,-4],  c:0x131617, k:'5坪'},
  {id:'store',name:'庫備品區',         a:[-13,-4], b:[-8,1],   c:0x231e14, k:'上鎖藥櫃・冷藏'},
  {id:'tx1',  name:'診療區一',         a:[-8,-4],  b:[-2,1],   c:0x182224, k:'處置 隱私'},
  {id:'pub',  name:'公共空間',         a:[-2,-4],  b:[5,6],    c:0x161b1d, k:'候診／領藥／家屬'},
  {id:'obs',  name:'留觀區',           a:[5,-4],   b:[13,6],   c:0x161f22, k:'10 床'},
  {id:'waste',name:'廢棄物處理區',     a:[-13,1],  b:[-8,6],   c:0x181616, k:'感染性／針具'},
  {id:'tx2',  name:'診療區二',         a:[-8,1],   b:[-2,6],   c:0x182224, k:'處置 隱私'},
];
const zoneById = Object.fromEntries(ZONES.map(z=>[z.id,z]));
const zc = z => [(z.a[0]+z.b[0])/2,(z.a[1]+z.b[1])/2];
const inZone = (p,id)=>{const z=zoneById[id];return p[0]>=z.a[0]&&p[0]<=z.b[0]&&p[1]>=z.a[1]&&p[1]<=z.b[1];};
const BENCH=[-5.6,-6.9], FRIDGE=[-11.2,-6.1], WINDOW=[-2.6,-6.2];
