"use strict";
/* 還開著 STILL OPEN — 場景裡的人怎麼來、怎麼走
   劇情的時間可以開到 ×8，但人的腿不行。這裡的每一個人都用真實時間、用人走得出來的速度走：
   劇情說「護理師到窗口了」，畫面上的他可以晚幾秒到，不可以飛過去，也不可以憑空出現或消失。
   ・來窗口找你的隊員，就是站裡走動的那一個人本人放下手邊的事走過來，不另外生一個分身
   ・避難民眾、幫手從車道口走進來，事情辦完走出去
   ・同時有好幾個人找你，就在窗口前排成一列 */
const DOOR=PATROL_IN;                                     // 車道口外面：看不到的地方
const WALK=1.7, HURRY=2.6, RUN=3.4;                       // 公尺／秒：平常走、趕著走、小跑步
/* 窗口前排隊的位置（第一個就在窗口），以及來領藥的人站的那一側 */
const LINE=[[WINDOW[0]+.4,WINDOW[1]],[-1.3,-6.35],[-.45,-6.5],[.45,-6.6]], ASIDE=[[-1.95,-7.15],[-1.95,-8.0]];
const AWAY_AT=[[4.4,-3.2],[3.4,4.9],[-3.0,4.2],[4.4,1.6]];       // 幫手說「我去那邊看一下」的時候，真的去了那邊
const WAITING=new Set(['con','help','crowd','lang','scav','odd','flow','wld']);     // 會站在窗口前等你的工作
const visitors=[];                                         // 正在來、正在等、正在走的人：{g, npc, key, out, dwell}

/** 避難民眾的身體，用完了留給下一個人 */
function spareBody(){
  const g=(M.bodies||(M.bodies=[])).find(b=>!b.visible);
  if (g) return g;
  if (M.bodies.length>=6) return null;                     // 站裡已經夠擠了：等有人走出去
  const n=person(0xd9a06b,false,{...WINDOW_KIT[M.bodies.length%WINDOW_KIT.length],own:true});
  const bx=box(.44,.32,.34,0x8a7a5e,{rough:.9}); bx.position.set(0,1.04,.38); bx.visible=false; n.add(bx); n.userData.carryBox=bx;
  n.visible=false; scene.add(n); M.bodies.push(n); return n;
}
/** 護理師與醫師領到藥之後，手上拎著的白色藥袋 */
function giveBag(g){
  if (g.userData.bag || !g.userData.limbs) return;
  const bag=new THREE.Mesh(geo('bag',()=>new THREE.BoxGeometry(.05,.22,.17)), stdMat(0xe8e4d8,.8));
  bag.position.set(0,-.50,.02); bag.castShadow=true; bag.visible=false; g.userData.limbs.e2.add(bag); g.userData.bag=bag;
}
/** 調劑的時候手上真的有東西：左手藥罐，右手藥袋 */
function holdMeds(g){
  const u=g.userData, L=u.limbs; if (!L) return;
  if (!u.meds){
    const jar=new THREE.Group(), body=new THREE.Mesh(geo('jarB',()=>new THREE.CylinderGeometry(.034,.034,.085,12)),stdMat(0xb8742a,.35)),
      cap=new THREE.Mesh(geo('jarC',()=>new THREE.CylinderGeometry(.037,.037,.022,12)),stdMat(0xe8e4d8,.7)),
      bag=new THREE.Mesh(geo('medB',()=>new THREE.BoxGeometry(.12,.15,.012)),stdMat(0xe8e4d8,.8));
    cap.position.y=.053; jar.add(body,cap); jar.position.set(0,-.33,.055); jar.rotation.x=1.5;
    bag.position.set(0,-.34,.05); bag.rotation.x=1.2; L.e1.add(jar); L.e2.add(bag); u.meds=[jar,bag]; }
  const on=L.w>.45; u.meds.forEach(m=>{ m.visible=on; });
}
const visitorCol=j=>j.kind==='help'?j.h.col : j.kind==='crowd'?0xd97f8a : j.kind==='lang'?0xd9a06b : j.kind==='scav'?0x6f8a5f : (ROLECOL[ROLEKEY[j.role]||'out']);
const visitorWho=j=>j.kind==='scav'?j.from.who:j.who;
/** 這個人出發了。隊員從他現在站的地方走過來；其他人從車道口進來。人手還沒空出來就回傳 false，下一格再試 */
function comeOver(key, who, col, box){
  const npc=M.npcs.find(n=>n.name===who);
  if (npc){ if (npc.errand) return false;
    npc.errand=true; npc.going=false; npc.carry=!!box; giveBag(npc.g); visitors.push({g:npc.g,npc,key,fresh:true}); return true; }
  const g=spareBody(); if (!g) return false;
  g.visible=true; g.position.set(DOOR[0],0,DOOR[1]); g.userData.off=null; g.userData.walk=null; if (g.userData.limbs) g.userData.limbs.lp=null;
  g.userData.body.material.color.setHex(col); visitors.push({g,key,carry:!!box}); return true;
}
/** 站到窗口之後的樣子：吼的人在動，悲傷的人不動，發抖的人在抖。腳一直在地上 */
function manner(v,j,now,dt){
  let yaw=Math.atan2(WINDOW[0]-.6-v.g.position.x, WINDOW[1]-v.g.position.z), k=dt*6;
  if (j && j.kind==='crowd'){
    if (['shout','surge','argue'].includes(j.id)){ yaw+=Math.sin(now/260)*.22; k=1; }
    else if (j.id==='acute') yaw+=Math.sin(now/55)*.02;
    else yaw-=.25;
  }
  turnTo(v.g,yaw,k);
}
function stepVisitors(dt,now){
  const line=offDay() ? restLine(now) : S.jobs.filter(j=>j.status==='pending' && WAITING.has(j.kind) && !/無線電/.test(j.who||'')).slice(0,LINE.length);
  for (const j of line) if (!visitors.some(v=>v.key===j)) comeOver(j,visitorWho(j),visitorCol(j),j.kind==='scav');
  for (const p of S.pickups) if (!p.seen && comeOver(p,p.who,p.kind==='argue'?0xe6ece9:(ROLECOL[SPEAK_COL[p.who]||'out']||0xa9d3de))) p.seen=true;
  let side=0;
  for (let i=visitors.length-1;i>=0;i--){
    const v=visitors[i], job=v.key.kind && !v.key.job, at=job?line.indexOf(v.key):-1;
    if (!v.out && job && at<0) v.out=true;                       // 事情辦完了
    if (!v.out && !job && v.dwell>1.4 && v.key.phase!=='wait') v.out=true;
    if (v.fresh){ v.fresh=false; continue; }                     // 剛被叫來：這一格他已經照自己的路走過一步了
    if (v.out){
      if (v.g.userData.bag && !job && v.key.kind==='take') v.g.userData.bag.visible=true;
      if (v.npc){ v.npc.errand=false; if (v.npc.carry) putDown(v.npc); else v.npc.going=true; visitors.splice(i,1); continue; }      // 隊員回去做自己的事
      if (v.carry && !(v.lift>0)) putDown(v);                    // 東西留給你，人再走
      if (v.lift>0){ turnTo(v.g,v.liftTo,dt*5); liftBox(v,dt); continue; }
      let gone=false; giveWay(v.g,dt,()=>{ gone=navWalk(v.g,DOOR,WALK,dt); });
      if (gone){ v.g.visible=false; if (v.floorBox) v.floorBox.visible=false; visitors.splice(i,1); }
      continue; }
    const to=job?LINE[at]:ASIDE[Math.min(side++,ASIDE.length-1)];
    let here=false; giveWay(v.g,dt,()=>{ here=navWalk(v.g,to,job?WALK:HURRY,dt); });
    v.here=here; if (here){ v.dwell=(v.dwell||0)+dt; manner(v,job&&at===0?v.key:null,now,dt); }
  }
}
/** 已授權的幫手。查核完，窗口前的那個人自己走進藥局 */
function helperFigure(rec){
  const g=person(rec.h.col,false,civKit(S.helpers.indexOf(rec)*3+rec.h.name.charCodeAt(0))), at=visitors.findIndex(v=>v.key.h===rec.h);
  if (at>=0){ const v=visitors[at]; g.position.copy(v.g.position); g.rotation.y=v.g.rotation.y; v.g.visible=false; visitors.splice(at,1); }
  else if (rec.carried||M.fresh){ g.position.set(BENCH[0]-2.2,0,BENCH[1]+1.5); g.rotation.y=Math.PI; }      // 昨天就在的人，或剛讀回存檔
  else g.position.set(DOOR[0],0,DOOR[1]);
  // 頭上的名牌：現場有誰、他在做什麼，抬頭就看得到
  const tag=new THREE.Mesh(new THREE.PlaneGeometry(.86,.24),
    new THREE.MeshBasicMaterial({map:textTex(rec.h.name,'#10161a','#'+rec.h.col.toString(16).padStart(6,'0')), transparent:true, depthTest:false}));
  tag.position.y=2.05; g.add(tag); g.userData.tag=tag; scene.add(g); return g;
}
function stepHelperFigures(dt){
  M.helperNpcs=M.helperNpcs||[];
  while (M.helperNpcs.length<S.helpers.length) M.helperNpcs.push(helperFigure(S.helpers[M.helperNpcs.length]));
  M.fresh=false;
  M.helperNpcs.forEach((g,i)=>{
    const r=S.helpers[i], ud=g.userData; if (!r || ud.gone) return;
    const w=ud.spot||(ud.spot=[0,0]), busy=r.job||r.chore||r.edu||r.temp;
    if (!r.active){                                              // 要走的人自己走出去
      if (navWalk(g,DOOR,WALK,dt)){ g.visible=false; ud.gone=true; } }
    else if (r.away>0) giveWay(g,dt,()=>navWalk(g,AWAY_AT[i%AWAY_AT.length],WALK,dt));
    else {
      const at=helperSpot(r); let k=0;                           // 同一個位置有兩個人以上：往旁邊站，不要疊在一起
      for (let o=0;o<i;o++){ const q=S.helpers[o]; if (q && q.active && !(q.away>0) && helperSpot(q)===at) k++; }
      w[0]=at[0]-k*.72; w[1]=at[1];
      giveWay(g,dt,()=>{ if (navWalk(g,w,busy?HURRY:WALK,dt)) turnTo(g,r.temp?-Math.PI/2:r.scope.includes('window')?Math.PI/2:Math.PI,dt*2); }); }
    if (ud.tag) ud.tag.quaternion.copy(cam.quaternion);
  });
}
/** 巡邏的人：劇情決定他走到第幾段，人自己走過去；走完了走出車道口 */
function stepPatrolFigures(dt){
  M.sec.forEach((g,k)=>{
    const P=S.patrol && S.patrol.k===k ? S.patrol : null; if (!P && !g.visible) return;
    if (!g.visible){ g.visible=true; g.position.set(DOOR[0],0,DOOR[1]); g.userData.walk=null; }
    giveWay(g,dt,()=>{ if (navWalk(g,P?PATROL_PATH[Math.min(P.i,PATROL_PATH.length-1)]:DOOR,P?1.35:WALK,dt) && !P) g.visible=false; });
    if (g.userData.tag) g.userData.tag.quaternion.copy(cam.quaternion);
  });
}
/** 你自己。走去別的區域時照剩下的時間抓速度，但不會比小跑步快；時間開快了，人晚一點到 */
function stepPlayerFigure(dt){
  const g=M.player, p=g.position, w=S.task && S.task.walk;
  if (w){
    M.chase=true;
    const left=S.task.remain/Math.max(PACE[SET.pace],flowRate), nav=g.userData.walk;
    let len=Math.hypot(w.to[0]-p.x,w.to[1]-p.z);
    if (nav && nav.x===w.to[0] && nav.z===w.to[1]){ len=0; let a=[p.x,p.z]; for (const q of nav.pts){ len+=Math.hypot(q[0]-a[0],q[1]-a[1]); a=q; } }
    if (S.running) navWalk(g,w.to,Math.min(RUN,Math.max(1.1,len/Math.max(.1,left))),dt);
  } else if (M.chase){
    if (navWalk(g,player.pos,player.move?RUN*1.5:RUN,dt)) M.chase=false;
  } else {
    p.x=player.pos[0]; p.z=player.pos[1];
    // 走路時面向走的方向，不會側著滑；在檯前做事時面向藥架
    turnTo(g, player.move?player.face : S.task&&S.atBench ? Math.PI : player.face==null?player.yaw:player.face, dt*11);
  }
}
/** 代班藥師：休息日在窗口後面做事，晚上在調劑檯 */
const RELIEF_AT=[[-3.5,-6.9,Math.PI/2],[-6.3,-7.3,Math.PI]];
function stepRelief(dt,now){
  const on=!!S.rest; if (!on && !M.relief) return;
  const g=M.relief||(M.relief=person(0xdfe3dc,false,{coat:true,shirt:0x4f6f86,style:'short',glasses:true,lanyard:0x3f7f5a,trouser:0x30353c,exact:true}));
  if (!g.parent){ scene.add(g); g.position.set(RELIEF_AT[0][0],0,RELIEF_AT[0][1]); }
  g.visible=on; if (!on) return; const to=RELIEF_AT[S.over||now%46000<17000?1:0];
  giveWay(g,dt,()=>{ if (navWalk(g,to,WALK,dt)) turnTo(g,to[2],dt*4); });
}
/** 休息日來窗口找代班藥師的人：只有畫面，每隔一陣子換一個 */
function restLine(now){
  const L=M.restQ||(M.restQ=[]); if (L.length && now>L[0].till) L.shift();
  if (L.length<2 && now>(M.restAt||0)){ M.restAt=now+fxRnd(9000,22000); L.push({kind:'con', who:'', role:'', till:now+fxRnd(16000,34000)}); }
  return L;
}
/** 場景裡所有會走動的人，走這一格 */
function stepFigures(dt,now){
  stepPlayerFigure(dt); listBodies();
  // 隊員：各自有該去的地方、到了有事做
  M.npcs.forEach(n=>{ if (!n.errand) giveWay(n.g,dt,()=>stepNpc(n,dt)); });      // 正在窗口找你的，下面 stepVisitors 會走；這裡再讓一次路，一格就被推兩次
  stepVisitors(dt,now); stepHelperFigures(dt); stepPatrolFigures(dt); stepComers(dt); stepRelief(dt,now);
}
