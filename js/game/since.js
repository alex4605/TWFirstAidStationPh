"use strict";
/* 還開著 STILL OPEN — 第幾天進到這一站
   越早來，架上越滿、帳越準；越晚來，七日儲備剩得越少，架上越多前幾天搜刮回來、已經收進藥局的東西。
   只改庫存數量、油、疲勞和架上有什麼。劑量、正解、解說不變。全部用固定亂數，不動主亂數。 */
const SINCE = {
  d2: {n:'第二天',   lv:'剛開站', d:'紙箱才拆到一半，架上幾乎是滿的，帳也還對得起來。外面還沒有人去找過藥，清單上沒有的就是沒有。', t:{}, x:{}, shift:-2, fuel:60, tired:-6},
  d4: {n:'第四天',   lv:'標準',   d:'七日儲備用掉了四到八成，帳面跟架上對不起來。架上開始有幾樣清單以外的東西。', t:{}, x:{}, shift:0},
  d7: {n:'第七天',   lv:'吃緊',   d:'照計畫，今天應該要用完了。有些藥只剩幾顆，架子的另一半是志工這幾天搬回來的。', t:{}, x:{}, shift:3, keep:[.3,.3], drift:[.08,.22], fuel:-30, had:10, ask:1, tired:4},
  d12:{n:'第十二天', lv:'見底',   d:'清單上的藥快要見底了。架上大部分是搜刮回來的，各家的包裝、各種含量，全部混在一起。', t:{}, x:{}, shift:8, keep:[.03,.17], drift:[.12,.3], fuel:-60, had:24, ask:2, tired:10},
};
const sinceOf = () => SINCE[me().since] || SINCE.d4;
/** 這一樣在那一天剩多少、帳上寫多少。管制藥品逐筆登記，帳面一定等於實際 */
function stockSince(d, w=sinceOf()){
  const r=k=>keyedRand('since'+k+d.id), base={have:d.have, book:d.book};
  if (!w.shift || d.id==='ins') return base;                            // Insulin 從開站就只有那幾支
  const have = w.shift<0 ? Math.max(d.have, Math.round(d.q*(.74+.2*r('h')))) : Math.round(d.have*(w.keep[0]+w.keep[1]*r('h')));
  if (d.st==='ctrl' || !have) return {have, book:have};
  const off = w.shift<0 ? (r('b')<.7?0:1) : Math.max(1,Math.round(have*(w.drift[0]+w.drift[1]*r('b'))));
  return {have, book:Math.max(0, have+(r('s')<.6?off:-off))};
}
/** 前幾天搜刮回來、已經收進藥局的。同一種藥只放一種含量 */
function oldStock(n){
  const seen=new Set(), L=keyedShuffle(Object.keys(OFFLIST).filter(id=>OFFLIST[id].scav && !oddOf(id)),'since');
  return L.filter(id=>{ const k=OFFLIST[id].scav.split(' ')[0]; return !seen.has(k) && seen.add(k); }).slice(0,n);
}
/** 開站時做一次（接續的日子照昨天留下的樣子，不再套） */
function applySince(){
  const w=sinceOf(); if (!w.shift) return;
  DRUGS.forEach(d=>{ const s=stockSince(d,w); d.have=s.have; d.book=s.book; d.counted=d.st==='ctrl'; });
  S.fuel=Math.max(40,S.fuel+w.fuel);
  if (w.shift<0) Object.keys(S.sup).forEach(k=>{ S.sup[k]=true; });
  if (w.had) oldStock(w.had).forEach(id=>{ addOdd(id, OFFLIST[id].q, '前幾天搜刮回來的'); oddOf(id).old=1; });
  // 題目裡寫明「今天是第四天」的那幾則，換了日子就說不通，這一班不出
  for (let i=JOBS.length-1;i>=S.nextJob;i--) if (['con','ass'].includes(JOBS[i].kind) && JSON.stringify(JOBS[i]).includes('第四天')) JOBS.splice(i,1);
}
