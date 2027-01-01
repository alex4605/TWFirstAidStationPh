"use strict";
/* 還開著 STILL OPEN — 走進站裡來的人：畫面（誰來、待多久在 js/game/arrive.js）
   帶頭的人自己找路，後面的人和擔架踩著他走過的路跟上，轉彎的時候才不會整組橫著掃過去。
   用真實時間走：劇情說他們走了，畫面上可以晚一點出去，不會憑空消失。 */
const comers=[];                                         // {a, men, back, side, tool, hold, trail, out, past}
function comeIn(a){
  const W=PASS_WALK[a.g], men=W.m.map(([w,back,side],i)=>{ const g=uniform(w,i); g.visible=false; g.userData.team=a.id; g.position.set(DOOR[0],0,DOOR[1]); scene.add(g); return g; });
  const t=W.tool?passBake(TOOL[W.tool]):null, tool=t&&new THREE.Group(); if (t){ t.position.x=Math.max(0,W.hold||0); tool.add(t); tool.visible=false; scene.add(tool); }
  comers.push({a, W, men, tool, trail:[[DOOR[0],DOOR[1]]], out:false, past:0, far:Math.max(...W.m.map(m=>m[1]),W.hold||0)});
  (M.comers||(M.comers=[])).push(...men);
}
/** 帶頭的人走過的路上，離他 d 公尺的那一點，和那裡的方向 */
function trailAt(T,d,p){
  for (let i=T.length-(p?0:1);i>0;i--){ const [x1,z1]=i===T.length?p:T[i],[x0,z0]=T[i-1],s=Math.hypot(x1-x0,z1-z0); if (d<=s&&s>0) return [x1+(x0-x1)*d/s,z1+(z0-z1)*d/s,Math.atan2(x1-x0,z1-z0)]; d-=s; }
  return null;
}
function stepComers(dt){
  const id=S.arrive&&S.arrive.now; if (id && !comers.some(c=>c.a.id===id&&!c.out) && comers.length<2) comeIn(COME_IN.find(a=>a.id===id));
  for (let i=comers.length-1;i>=0;i--){
    const c=comers[i], at=ARRIVE_AT[c.a.to], lead=c.men[0], p=lead.position, v=Math.min(1.7,c.W.v*1.15), T=c.trail; if (c.a.id!==id) c.out=true;
    if (!c.out || c.past===0){ lead.visible=true; let here=false; giveWay(lead,dt,()=>{ here=navWalk(lead,c.out?DOOR:at,v,dt); }); c.here=here&&!c.out;
      if (c.here) turnTo(lead,at[2],dt*4); const e=T[T.length-1]; if (Math.hypot(p.x-e[0],p.z-e[1])>.06) T.push([p.x,p.z]); if (T.length>400) T.splice(0,T.length-400);
      if (here&&c.out){ c.past=.001; lead.visible=false; } }
    else c.past+=v*dt;
    const P0=c.past?null:[p.x,p.z];      // 從他現在站的地方量起；從上一個腳印量，後面的人會一頓一頓
    c.men.forEach((g,k)=>{ if (!k) return; const [,back,side]=c.W.m[k], q=back>c.past?trailAt(T,back-c.past,P0):null; g.visible=!!q; if (!q) return; let o=side*.8; while (Math.abs(o)>.05&&navBlocked(q[0]-Math.cos(q[2])*o,q[1]+Math.sin(q[2])*o)) o*=.6; const x=q[0]-Math.cos(q[2])*o, z=q[1]+Math.sin(q[2])*o, gap=Math.hypot(x-g.position.x,z-g.position.z)||1, w=Math.min(1,dt*9,2.6*dt/gap);      // 轉彎時外側的人要多走一段，但不會用衝的
      if (!g.userData.on){ g.userData.on=true; g.position.set(x,0,z); } const was=[g.position.x,g.position.z]; g.position.x+=(x-was[0])*w; g.position.z+=(z-was[1])*w; if (Math.hypot(g.position.x-was[0],g.position.z-was[1])>.004) turnTo(g,q[2],dt*8); });
    if (c.tool){ const h=c.W.hold||0; let x,z,ry; if (h<=0){ x=p.x; z=p.z; ry=lead.rotation.y; c.tool.visible=lead.visible; } else { const b=c.W.m.reduce((n,m)=>Math.max(n,m[1]),0), f=c.past?null:[p.x,p.z], e=b>c.past?trailAt(T,b-c.past,P0):null, mid=h>c.past?trailAt(T,h-c.past,P0):null; c.tool.visible=!!mid; if (mid){ x=mid[0]; z=mid[1]; ry=f&&e?Math.atan2(f[0]-e[0],f[1]-e[1]):mid[2]; if (f&&e&&Math.hypot(f[0]-e[0],f[1]-e[1])<b*.6) ry=c.tool.rotation.y+Math.PI/2; } }
      if (c.tool.visible){ c.tool.position.set(x,0,z); c.tool.rotation.y=ry-Math.PI/2; } }
    if (c.past>c.far+.1){ c.men.forEach(g=>{ scene.remove(g); M.comers.splice(M.comers.indexOf(g),1); }); if (c.tool){ scene.remove(c.tool); c.tool.children[0].geometry.dispose(); c.tool.children[0].material.dispose(); } comers.splice(i,1); } }
}
/** 手上抬著東西的人手要伸出去；腳痛的人低著頭；停下來的時候換個站姿 */
function poseComers(dt){ comers.forEach(c=>c.men.forEach((g,k)=>{ if (g.visible) animate(g,dt,{carry:/^(litter|blanket|gurney|wheel)/.test(c.a.g)||c.a.g==='mother'&&!k, slump:/^(walkw|limp|firemen)/.test(c.a.g)?.6:0, grip:gripOf(c.W.tool,k), look:c.here&&Math.hypot(player.pos[0]-g.position.x,player.pos[1]-g.position.z)<2.8?lookAtXZ(g,player.pos[0],player.pos[1]):0, stand:c.here?k%3:0}); })); }
