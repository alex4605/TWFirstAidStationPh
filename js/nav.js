"use strict";
/* 還開著 STILL OPEN — 場景裡的人怎麼走路
   場景蓋好之後，把所有「站著的人會撞到的東西」壓成一張格子地圖；要去哪裡，就在格子上找一條繞得過去的路。
   桌子搬了位置、柱子多了一根，路線自己會跟著改，不必另外維護一份障礙清單。
   只管畫面：誰在什麼時間做什麼由 js/game/ 決定，這裡不抽主亂數，也不影響劇情。 */

const NAV={cell:.15, x0:-13.8, z0:-16, w:186, h:153, solid:null, near:null,
  extra:[]};                                       // 看得穿但走不過去的東西（帳篷的布）：[x0,z0,x1,z1]
const NAV_R=.17;                                   // 人的半徑（床和床之間只有五十幾公分，再胖就走不進去）

const navIx=(x,z)=>{
  const c=Math.floor((x-NAV.x0)/NAV.cell), r=Math.floor((z-NAV.z0)/NAV.cell);
  return c<0||r<0||c>=NAV.w||r>=NAV.h ? -1 : r*NAV.w+c; };
const navAt=i=>[NAV.x0+(i%NAV.w+.5)*NAV.cell, NAV.z0+(Math.floor(i/NAV.w)+.5)*NAV.cell];
/** 這裡站不站得了人（格子地圖外面、還沒建好的時候都算站得了） */
const navBlocked=(x,z)=>{ if (!NAV.solid) return false; const i=navIx(x,z); return i>=0 && NAV.solid[i]===1; };

/** 把一塊長方形（場景座標）標成擋路 */
function navStamp(x0,z0,x1,z1){
  const s=NAV.cell, at=(v,o,n)=>Math.max(0,Math.min(n-1,Math.floor((v-o)/s)));
  const c0=at(x0-NAV_R,NAV.x0,NAV.w), c1=at(x1+NAV_R,NAV.x0,NAV.w), r0=at(z0-NAV_R,NAV.z0,NAV.h), r1=at(z1+NAV_R,NAV.z0,NAV.h);
  for (let r=r0;r<=r1;r++) for (let c=c0;c<=c1;c++){
    // 格子中心離長方形不到一個人的半徑才算：四個角是圓的，不會把轉角整塊吃掉
    const x=NAV.x0+(c+.5)*s, z=NAV.z0+(r+.5)*s, dx=Math.max(x0-x,0,x-x1), dz=Math.max(z0-z,0,z-z1);
    if (dx*dx+dz*dz<NAV_R*NAV_R) NAV.solid[r*NAV.w+c]=1; }
}
/** 從 (x,z) 出發走不到的空格也標成擋路：被東西圍起來的死角，站得了人也沒有路過去 */
function navSeal(x,z){
  const start=navFree(x,z); if (start<0) return;
  const seen=new Uint8Array(NAV.solid.length), todo=[start]; seen[start]=1;
  while (todo.length){ const i=todo.pop(), c=i%NAV.w;
    for (const j of [c>0?i-1:-1, c<NAV.w-1?i+1:-1, i-NAV.w, i+NAV.w])
      if (j>=0 && j<seen.length && !seen[j] && !NAV.solid[j]){ seen[j]=1; todo.push(j); } }
  for (let i=0;i<seen.length;i++) if (!seen[i]) NAV.solid[i]=1;
}
/** 掃一遍場景建地圖。要在 optimizeStatic() 之前叫：那之後東西就併成幾大塊、分不出誰是誰了 */
function buildNav(root, moving){
  NAV.solid=new Uint8Array(NAV.w*NAV.h);
  root.updateMatrixWorld(true);
  const bb=new THREE.Box3();
  (function walk(o){
    for (const c of o.children){
      if (moving.has(c)) continue;
      const m=c.material;
      if (c.isMesh && !c.isInstancedMesh && m.blending===THREE.NormalBlending && !c.userData.life && c.userData.nav!==0){
        bb.setFromObject(c);
        if (bb.max.y>.25 && bb.min.y<1.6 && bb.max.y-bb.min.y>.02) navStamp(bb.min.x,bb.min.z,bb.max.x,bb.max.z); }
      walk(c); } })(root);
  NAV.extra.forEach(b=>navStamp(...b));
  navSeal(BENCH[0],BENCH[1]+2.5);
  // 緊貼著東西的格子走起來比較貴：路線會自然離牆角遠一點，真的只有窄縫時還是過得去
  NAV.near=new Uint8Array(NAV.w*NAV.h);
  for (let r=0;r<NAV.h;r++) for (let c=0;c<NAV.w;c++){
    let n=0;
    for (let y=-2;y<=2;y++) for (let x=-2;x<=2;x++){
      const cc=c+x, rr=r+y; if (cc>=0&&rr>=0&&cc<NAV.w&&rr<NAV.h&&NAV.solid[rr*NAV.w+cc]) n=1; }
    NAV.near[r*NAV.w+c]=n; }
}

/** 離這一點最近、站得了人的格子 */
function navFree(x,z){
  const i=navIx(x,z); if (i<0) return -1;
  if (!NAV.solid[i]) return i;
  const c0=i%NAV.w, r0=Math.floor(i/NAV.w); let best=-1, bd=1e9;
  for (let r=Math.max(0,r0-9);r<=Math.min(NAV.h-1,r0+9);r++) for (let c=Math.max(0,c0-9);c<=Math.min(NAV.w-1,c0+9);c++){
    const d=(r-r0)*(r-r0)+(c-c0)*(c-c0); if (d<bd && !NAV.solid[r*NAV.w+c]){ bd=d; best=r*NAV.w+c; } }
  return best;
}
/** 兩點之間直直走過去會不會撞到 */
function navClear(a,b){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/(NAV.cell*.5));
  for (let k=1;k<n;k++) if (navBlocked(a[0]+(b[0]-a[0])*k/n, a[1]+(b[1]-a[1])*k/n)) return false;
  return true;
}
/** 從 a 走到 b 要經過的點（不含 a、最後一點一定是 b）。找不到路就直直走過去：寧可穿過一張椅子，也不要有人卡在原地 */
function navPath(a,b){
  const end=[b[0],b[1]];
  if (!NAV.solid || navClear(a,b)) return [end];
  const s=navFree(a[0],a[1]), g=navFree(b[0],b[1]);
  if (s<0||g<0) return [end];
  const W=NAV.w, N=W*NAV.h, cost=new Float32Array(N).fill(1e9), from=new Int32Array(N).fill(-1), done=new Uint8Array(N);
  const gc=g%W, gr=Math.floor(g/W), est=i=>Math.hypot(i%W-gc, Math.floor(i/W)-gr);
  // 二元堆積：[預估總長, 格子]
  const heap=[[est(s),s]]; cost[s]=0;
  const up=i=>{ while (i){ const p=(i-1)>>1; if (heap[p][0]<=heap[i][0]) break; [heap[p],heap[i]]=[heap[i],heap[p]]; i=p; } };
  const pop=()=>{ const t=heap[0], l=heap.pop(); if (heap.length){ heap[0]=l;
    for (let i=0;;){ let m=i; const x=2*i+1; if (x<heap.length&&heap[x][0]<heap[m][0]) m=x; if (x+1<heap.length&&heap[x+1][0]<heap[m][0]) m=x+1;
      if (m===i) break; [heap[m],heap[i]]=[heap[i],heap[m]]; i=m; } } return t[1]; };
  while (heap.length){
    const i=pop(); if (done[i]) continue; done[i]=1; if (i===g) break;
    const c=i%W, r=Math.floor(i/W);
    for (let dr=-1;dr<=1;dr++) for (let dc=-1;dc<=1;dc++){
      if (!dr&&!dc) continue;
      const cc=c+dc, rr=r+dr; if (cc<0||rr<0||cc>=W||rr>=NAV.h) continue;
      const n=rr*W+cc; if (done[n]||NAV.solid[n]) continue;
      if (dr&&dc && (NAV.solid[r*W+cc]||NAV.solid[rr*W+c])) continue;      // 不從兩個東西的尖角之間鑽過去
      const v=cost[i]+(dr&&dc?1.414:1)*(NAV.near[n]?1.7:1);
      if (v<cost[n]){ cost[n]=v; from[n]=i; heap.push([v+est(n),n]); up(heap.length-1); } } }
  if (from[g]<0 && g!==s) return [end];
  const cells=[]; for (let i=g;i>=0;i=from[i]) cells.unshift(navAt(i));
  // 把格子拉直：看得到更遠的那一點就直接走過去
  const out=[]; let p=cells[0];
  for (let i=0;i<cells.length-1;){
    let k=i+1; while (k+1<cells.length && navClear(p,cells[k+1])) k++;
    out.push(p=cells[k]); i=k; }
  if (navBlocked(a[0],a[1]) || !navClear(a,out[0]||end)) out.unshift(cells[0]);
  // 最後一格的中心離終點只差半格：前一段直接接得到終點就省掉它
  if (out.length>1 && navClear(out[out.length-2],end)) out.pop();
  out.push(end); return out;
}

/** 照進度走：u 從 0 到 1，回傳 [x, z, 面向]。路線記在 memo 上，起點或終點變了才重算 */
function navAlong(memo,a,b,u){
  let m=memo.nav;
  if (!m || m.ax!==a[0] || m.az!==a[1] || m.bx!==b[0] || m.bz!==b[1]){
    const s=navBlocked(a[0],a[1])?navFree(a[0],a[1]):-1, a0=s<0?[a[0],a[1]]:navAt(s);       // 起點在床上或柱子裡：從旁邊站得了人的地方出發
    const pts=[a0,...navPath(a0,b)]; let len=0;
    const at=pts.map((p,i)=>len+=i?Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]):0);
    m=memo.nav={ax:a[0],az:a[1],bx:b[0],bz:b[1],pts,at,len,out:[0,0,0]}; }
  const d=Math.max(0,Math.min(1,u))*m.len; let i=1; while (i<m.pts.length-1 && m.at[i]<d) i++;
  const p=m.pts[i-1], q=m.pts[i], seg=m.at[i]-m.at[i-1], f=seg?(d-m.at[i-1])/seg:0;
  m.out[0]=p[0]+(q[0]-p[0])*f; m.out[1]=p[1]+(q[1]-p[1])*f; m.out[2]=Math.atan2(q[0]-p[0],q[1]-p[1]);
  return m.out;
}
/** 自己走：一步一步往 to 去，邊走邊轉身。到了回傳 true */
function navWalk(g,to,speed,dt){
  const w=g.userData.walk||(g.userData.walk={x:NaN,z:NaN,pts:null}), p=g.position;
  if (w.x!==to[0]||w.z!==to[1]){ w.x=to[0]; w.z=to[1]; w.pts=navPath([p.x,p.z],to); }
  let left=speed*dt;
  while (w.pts.length && left>0){
    const t=w.pts[0], dx=t[0]-p.x, dz=t[1]-p.z, d=Math.hypot(dx,dz);
    if (d<=left){ p.x=t[0]; p.z=t[1]; w.pts.shift(); left-=d; }
    else { p.x+=dx/d*left; p.z+=dz/d*left; turnTo(g,Math.atan2(dx,dz),dt*10); left=0; } }
  return !w.pts.length;
}
/** 往那個方向轉過去：走最近的那一邊，不是瞬間轉過去 */
function turnTo(g,yaw,k){ const d=yaw-g.rotation.y; g.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,k); }
