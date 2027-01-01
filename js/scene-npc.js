"use strict";
/* 還開著 STILL OPEN — 隊員的日常：去哪裡、怎麼讓路、搬箱子 */

/* ---------- 隊員的日常 ----------
   原本每個人每隔幾秒挑一個隨機點直直走過去，會穿過病床與柱子，走到了也沒事做。
   現在每個職類有自己會去的地方（POI：[x, z, 到了面向哪, 1＝動手做事／0＝站著講話, 特殊, 是不是在床邊]），
   怎麼走交給 js/nav.js：繞過桌子、病床與柱子。
   ・護理師：留觀床邊、診療床邊
   ・醫師：診療床、留觀床、檢傷桌
   ・志工：在庫備品區的架子拿物資，抱著箱子送到公共空間或檢傷（'pick'／'drop'）
   ・心理師：沿牆去看那些家庭，站著跟他們講話
   ・醫檢師、放射師：行政桌、冷藏庫、隔離帳篷、病床 */
const BEDSPOT=i=>{ const bx=6.3+(i%5)*1.6, bz=-2.4+Math.floor(i/5)*4.6; return [bx-.66,bz-.25,Math.PI/2,1,'',true]; };        // 最後一格：在床邊，要彎下身
const POI={
  nurse:[0,2,3,4,5,6].map(BEDSPOT).concat([[-6.6,-2.08,Math.PI,1,'',true],[-6.6,1.62,0,1,'',true],[4.3,-3.98,Math.PI,0]]),
  doc:[[-6.6,-2.08,Math.PI,1,'',true],[-6.6,1.62,0,1,'',true],BEDSPOT(0),BEDSPOT(5),BEDSPOT(3),[-.4,-5.98,0,0],[-3.4,3.85,0,0]],
  vol:[[-8.85,-8.45,Math.PI,1,'pick'],[1.87,4.3,0,1,'drop'],[-1.2,-4.3,Math.PI,1,'drop'],[-1.75,-8.75,Math.PI,1,'drop']],
  psy:[[.55,4.6,0,0],[2.5,4.95,0,0],[-.6,2.15,-Math.PI*.6,0],[5.5,4.9,0,0],[3.9,1.6,Math.PI/2,0]],
  lab:[[-12.15,-7.9,-Math.PI/2,1],[FRIDGE[0]+.95,FRIDGE[1],-Math.PI/2,1],[4.0,-5.0,Math.PI,1],BEDSPOT(4)],
  rad:[[5.6,-5.45,Math.PI,0],BEDSPOT(2),BEDSPOT(6),[.85,-5.2,-Math.PI/2,0],[-6.6,1.62,0,1,'',true]],
};
/** 還沒有人站在那裡的位置（兩個人不會疊在同一個地方） */
const spotTaken=(p,me)=>M.npcs.some(o=>o!==me && Math.hypot(o.poi[0]-p[0],o.poi[1]-p[1])<.5);
/** 讓路：隊員與幫手不會穿過別人。navWalk 走的那條路線不變，只把身體往旁邊挪一步——
   迎面而來的兩個人各讓右邊；旁邊是牆或床就換邊，兩邊都沒空間才擠過去。
   用法：step() 前後包起來，路線永遠從沒挪過的位置算 */
const GAP=.5, BODIES=[];
function listBodies(){
  BODIES.length=0; BODIES.push(M.player);
  for (const n of M.npcs) BODIES.push(n.g);
  for (const L of [M.helperNpcs,M.bodies,M.sec,M.comers]) for (const g of L||[]) if (g.visible) BODIES.push(g);
}
function giveWay(g,dt,step){
  const p=g.position, o=g.userData.off||(g.userData.off=[0,0]); p.x-=o[0]; p.z-=o[1];
  const x0=p.x, z0=p.z; step();
  const going=p.x!==x0||p.z!==z0, sn=Math.sin(g.rotation.y), cs=Math.cos(g.rotation.y), reach=going?1.1:GAP;     // 前方 (sn,cs)，右手邊 (-cs,sn)
  const open=v=>!navBlocked(p.x-cs*v,p.z+sn*v); let want=0; g.userData.go=going;
  for (const q of BODIES){
    if (q===g || g.userData.team && q.userData.team===g.userData.team) continue;      // 一起來的人不互相讓：他一讓、跟著的人也動，兩個人就在原地挪個沒完
    const dx=q.position.x-p.x, dz=q.position.z-p.z, on=dx*sn+dz*cs, side=dz*sn-dx*cs;
    if (!going && q.userData.go && dx*dx+dz*dz>.13) continue;      // 我站著、他在走：他會繞過去，快碰到了才閃。兩個都讓，站著的人就會一直側移再移回來
    if (Math.abs(side)>=GAP || on>reach || on<-GAP) continue;
    let v=side>.06?side-GAP:side+GAP; if (!open(v)) v=v>0?side-GAP:side+GAP; if (!open(v)) continue;
    v*=going?Math.min(1,(reach+.1-Math.abs(on))/.5):1; if (Math.abs(v)>Math.abs(want)) want=v; }
  const ex=-cs*want-o[0], ez=sn*want-o[1], d=Math.hypot(ex,ez), k=d?Math.min(1,1.6*dt/d):0;
  o[0]+=ex*k; o[1]+=ez*k; p.x+=o[0]; p.z+=o[1];
}
/** 搬箱子：彎到最低的那一刻，箱子才換手。放下的箱子留在地上，直到下一趟 */
const LIFT=1.5;
const bendOf=n=>n.lift>0 && n.lift<LIFT ? Math.sin(Math.PI*n.lift/LIFT)**.8 : 0;
/** 箱子要放在空地上：正前方是櫃子或牆，就先轉到旁邊有空的那一側 */
function liftFace(n){
  const p=n.g.position, f=n.poi[2], r=BOX_REACH+.12;
  return [0,Math.PI/2,-Math.PI/2,Math.PI].map(d=>f+d).find(a=>!navBlocked(p.x+Math.sin(a)*r,p.z+Math.cos(a)*r)) ?? f;
}
function startLift(n){ n.lift=LIFT+.9; n.liftTo=liftFace(n); }
/** 手上的箱子跟著身體往下。回傳蹲了多少 */
function boxPose(n, bend=bendOf(n)){
  const bx=n.g.userData.carryBox; if (bx){ bx.visible=!!n.carry; bx.position.y=1.04-.88*bend; bx.position.z=.38+(BOX_REACH-.38)*bend; }
  return bend;
}
/** 就在現在站的地方放下 */
function putDown(n){ const p=n.g.position; n.poi=[p.x,p.z,n.g.rotation.y,0,'drop']; startLift(n); }
function liftBox(n,dt){
  const was=n.lift, g=n.g, bx=g.userData.carryBox; n.lift-=dt;
  if (was<=LIFT/2 || n.lift>LIFT/2) return;
  const put=n.poi[4]==='drop'; n.carry=!put;
  if (!bx) return;
  const u=g.userData, f=n.floorBox=u.floorBox||(u.floorBox=bx.clone()); if (!f.parent) scene.add(f);
  f.visible=put; f.position.set(g.position.x+Math.sin(g.rotation.y)*BOX_REACH,.16,g.position.z+Math.cos(g.rotation.y)*BOX_REACH); f.rotation.y=g.rotation.y;
}
function stepNpc(n,dt){
  if (n.errand) return;                              // 正在窗口找你
  if (n.pauseT>0){ n.pauseT-=dt; return; }          // 剛斷電：站在原地
  if (n.going){
    if (!navWalk(n.g,n.poi,n.carry?1.15:1.45,dt)) return;
    n.going=false;                                   // 到了
    if (n.g.userData.bag) n.g.userData.bag.visible=false;
    n.stand=[0,1,n.role==='doc'||n.role==='lab'?2:1,3][Math.floor(Math.random()*4)];                      // 沒事做的時候手放哪裡；沒穿白袍的沒有大口袋
    n.stay = n.poi[3]===1 ? fxRnd(10,24) : fxRnd(8,16);
    if (n.poi[4]==='drop' && n.carry){ startLift(n); n.stay=fxRnd(5,10); }      // 先轉過去站好，再彎腰放下
    return;
  }
  turnTo(n.g,n.lift>0?n.liftTo:n.poi[2],dt*(n.lift>0?5:3));      // 站定了：慢慢轉向要面對的方向
  if (n.lift>0){ liftBox(n,dt); return; }
  n.stay-=dt;
  if (n.stay>0) return;
  if (n.poi[4]==='pick' && !n.carry){ startLift(n); return; }      // 挑好了，搬起來就走
  // 志工：手上有東西就送出去，沒有就回架子拿
  const list=POI[n.role]||POI.nurse;
  let opts=list.filter(p=>p!==n.poi);
  if (n.role==='vol') opts = list.filter(p=>p[4]===(n.carry?'drop':'pick'));
  opts=opts.filter(p=>!spotTaken(p,n) && Math.hypot(player.pos[0]-p[0],player.pos[1]-p[1])>.7);
  if (!opts.length){ n.stay=4; return; }             // 都有人了，再等一下
  n.poi=opts[Math.floor(Math.random()*opts.length)]; n.going=true;
}
