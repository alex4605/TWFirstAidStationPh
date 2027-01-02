"use strict";
/* 還開著 STILL OPEN — 剪藥排：剪哪幾顆、下幾刀、剩下的半排、要花幾分鐘 */

/* ---------- 剪藥排 ----------
   一排藥是上下兩列，用字串記每一格還在不在（'1' 在），每一顆在第幾格由 slotOf 決定：第 s 格＝第 s>>1 直行、第 s&1 列。
   單數的排（Glimepiride 15 顆）有一格本來就沒有藥，在下排倒數第二格。
   玩家自己選剪哪幾顆；下幾刀、轉幾次彎，由剪下來的邊界算出來。 */
const gapOf = per => per%2&&per>8 ? per-2 : Infinity;                   // 空的是第幾格
const slotOf = (i,per) => i<gapOf(per)?i:i+1, pillAt = (s,per) => s<gapOf(per)?s:s===gapOf(per)?-1:s-1;
const ones = m => m.split('1').length-1;
/** 抽屜裡上次剪剩的（最多留兩截）。舊存檔只記了顆數 */
function leftOf(d){
  const v=(S.cutLeft||{})[d.id], n=d.pk.per;
  return Array.isArray(v) ? v.map(m=>m.padEnd(n,'0').slice(0,n)) : v>0 ? ['1'.repeat(Math.min(v,n)).padEnd(n,'0')] : [];
}
/** 從 av 這一截剪下 sel：下幾刀、轉幾次彎 */
function cutPath(av, sel){
  const has=(m,c,r)=>c>=0&&r>=0&&r<2&&m[pillAt(c*2+r,av.length)]==='1', edge=(c,r,c2,r2)=>has(av,c,r)&&has(av,c2,r2)&&has(sel,c,r)!==has(sel,c2,r2);
  const segs=[], n=Math.ceil(av.length/2);                               // 每一段直線：兩個端點（直行, 列）
  for (let c=0;c<n;c++){ const top=edge(c,0,c+1,0), low=edge(c,1,c+1,1);
    if (top&&low) segs.push([[c+1,0],[c+1,1],[c+1,2]]); else if (top) segs.push([[c+1,0],[c+1,1]]); else if (low) segs.push([[c+1,1],[c+1,2]]); }
  for (let c=0,run=null;c<=n;c++){ if (edge(c,0,c,1)){ if (!run) segs.push(run=[[c,1]]); run.push([c+1,1]); } else run=null; }
  const key=p=>p.join(), left=segs.map(s=>s.map(key)); let cuts=0;
  while (left.length){ cuts++; const seen=new Set(left.pop());            // 連在一起的幾段算同一刀，中間是轉彎
    for (let i=0;i<left.length;i++) if (left[i].some(k=>seen.has(k))){ left.splice(i,1)[0].forEach(k=>seen.add(k)); i=-1; } }
  return {cuts, turns:segs.length-cuts};
}
/** 沒有自己選剪哪幾顆時（直接打數字），照順序拿：剪剩的先用，再剪新的一排 */
function autoPick(d, n){
  const per=d.pk.per, L=leftOf(d), full='1'.repeat(per), take=m=>[...m].map(x=>x==='1'&&n>0?(n--,'1'):'0').join('');
  const one=L.findIndex(m=>ones(m)>=n), none='0'.repeat(per);
  if (n>0 && one>=0) return [...L.map((m,i)=>i===one?take(m):none), none];
  return [...L,full].map(take);
}
/** 目前選了剪哪幾顆：前面幾個是剪剩的，最後一個是新的一排 */
function picksOf(d, c){
  const L=leftOf(d);
  const stale=!c.picks || c.picks.length!==L.length+1;
  if (stale || (c.pickN!==c.loose && !c.pickN)) c.picks=autoPick(d,c.loose);          // 還沒選過：照順序拿
  else if (c.pickN!==c.loose){                                          // 按加減：從現在的剪法多拿或放回，不整個重排
    const P=c.picks.map(m=>[...m]), av=s=>L[s]||'1'.repeat(d.pk.per), order=P.map((m,s)=>s).sort((a,b)=>P[b].filter(x=>x==='1').length-P[a].filter(x=>x==='1').length);
    let k=c.loose-c.pickN;
    for (const s of order) for (let i=0;i<P[s].length&&k>0;i++) if (av(s)[i]==='1'&&P[s][i]!=='1'){ P[s][i]='1'; k--; }
    for (const s of order.reverse()) for (let i=P[s].length-1;i>=0&&k<0;i--) if (P[s][i]==='1'){ P[s][i]='0'; k++; }
    c.picks=P.map(m=>m.join(''));
  }
  c.pickN=c.loose; return c.picks;
}
function cutTime(d, c){
  const per=d.pk.per, P=picksOf(d,c), L=leftOf(d);
  return P.reduce((t,sel,i)=>{ if (!ones(sel)) return t;
    const p=cutPath(L[i]||'1'.repeat(per), sel);
    return t+(p.cuts ? p.cuts*T.cut+p.turns*T.cutTurn : L[i]?T.cutLeft:T.strip); },0);
}
/** 同樣拿 n 顆，從哪一截、怎麼剪最省時間。一截最多 15 格，全部試一遍 */
function bestCut(d, n){
  const full='1'.repeat(d.pk.per); let best=null;
  [...leftOf(d),full].forEach((av,s,all)=>{ const at=[...av].map((x,k)=>x==='1'?k:-1).filter(k=>k>=0); if (at.length<n) return;
    for (let m=0;m<1<<at.length;m++){ let c=0; for (let x=m;x;x&=x-1) c++; if (c!==n) continue;
      const a=av.split('').fill('0'); at.forEach((k,i)=>{ if (m>>i&1) a[k]='1'; }); const sel=a.join(''), p=cutPath(av,sel);
      const t=p.cuts?p.cuts*T.cut+p.turns*T.cutTurn:s<all.length-1?T.cutLeft:T.strip; if (!best||t<best.t-1e-9) best={t,av,sel,s}; } });
  return best;
}
/** 下剪刀的三種方式。i：點的那一格；回傳新的選法 */
function snip(tool, av, sel, i){
  const at=k=>slotOf(k,av.length), col=at(i)>>1, row=at(i)&1, inside={v:k=>at(k)>>1<=col, h:k=>(at(k)&1)===row, one:k=>k===i}[tool];
  const hit=tool==='v'?(k=>at(k)>>1===col):inside, off=[...av].every((x,k)=>x!=='1'||!hit(k)||sel[k]==='1');      // 已經剪到這裡了：再點一次是放回去
  const back=tool==='v'?(k=>at(k)>>1>=col):inside;
  return [...av].map((x,k)=>x!=='1'?'0':off?(back(k)?'0':sel[k]):inside(k)?'1':sel[k]).join('');
}
/** 數好之後裝袋要多久。c：數藥台上目前拿了多少 */
function packTime(j, c){
  const d=j.drug; let m;
  if (vialOf(j)) m=c.total*T.vial;
  else if (d.pk.type==='blister') m=c.strips*T.strip + cutTime(d,c);
  else m=T.open+Math.ceil(c.total/5)*T.five;
  if (S.fatigue>60) m*=1.25;
  const h=activeWith('pack')||activeWith('dispense'); if (h) m*=h.briefed?.62:.78;
  return m;
}
/** 剪開之後，剩下的那一截留在抽屜裡，下一張可以先用 */
function useStrips(d, c){
  if (!c.loose) return;
  const L=leftOf(d), full='1'.repeat(d.pk.per), P=picksOf(d,c);
  const rest=P.map((sel,i)=>[...(L[i]||(ones(sel)?full:''))].map((x,k)=>x==='1'&&sel[k]!=='1'?'1':'0').join('')).filter(m=>ones(m));
  (S.cutLeft=S.cutLeft||{})[d.id]=rest.sort((x,y)=>ones(y)-ones(x)).slice(0,2);
}
const dispTime = j => dispBase(j)*(S.genOn?(S.dim?T.dim:1):T.dark)+(sealed()?T.detour:0)+(j.pat&&j.pat.hurt?T.again:0);
function dispBase(j){
  // 數過的：數藥已經花了你真正的時間，這裡只算剪、裝、貼。沒有空針時還要跑到別的區去找。
  if (needsCount(j)) return ((j.drug.f==='針劑' && !S.sup.sharp && !activeWith('runner')) ? 2 : 0) + (j.cnt?packTime(j,j.cnt):0);
  let m = j.drug.f==='藥水'?2.5 : 2;
  if (j.pat.child && j.drug.f!=='藥水') m += 2;
  if (j.ctrl) m += 2;
  if (j.cold && !activeWith('runner')) m += 1.5;     // 有跑腿的人，冷藏庫不用你自己去
  if (S.fatigue>60) m *= 1.25;
  if (justServed(j.pat)) m = Math.max(1, m-1);   // 同一個人剛配過一張：藥袋、標籤、交付一起
  const h = activeWith('dispense') || activeWith('pack');
  if (h) m *= h.briefed?0.62:0.78;   // 有人幫忙就快，但沒做過作業簡介的人幫得比較有限
  return m;
}
