"use strict";
/* 還開著 STILL OPEN — 日子在站裡留下的痕跡
   藥品架照真的庫存變空，空出來的格子慢慢換成搜刮回來、大小不一的盒子；白板上有人每天畫一筆「正」。
   只影響畫面，不影響遊戲。 */

/** 行政區的白板：床位表與待辦，都是手寫 */
const dutyBoard=()=>canvasTex(512,256,c=>{
  c.fillStyle='#aeb8b2'; c.fillRect(0,0,512,256); c.fillStyle='rgba(255,255,255,.10)'; for (let i=0;i<7;i++) c.fillRect(i*80-20,0,34,256);
  c.fillStyle='#24343a'; c.font='700 26px "Noto Sans TC",sans-serif'; c.fillText('白班 08–20',20,38);
  c.font='500 17px "Noto Sans TC",sans-serif'; c.strokeStyle='rgba(36,52,58,.75)'; c.lineWidth=2;
  for (let i=0;i<10;i++){ const x=20+(i%5)*56, y=58+Math.floor(i/5)*58; c.strokeRect(x,y,50,50); c.fillText('留'+(i+1),x+6,y+20);
    if (i<7){ c.fillStyle=['#a83a30','#a07a1c','#2f7a4c'][i%3]; c.fillRect(x+8,y+28,34,13); c.fillStyle='#24343a'; } }
  c.fillText('柴油　加完要寫時間',20,206); c.fillText('廣播恢復前：不要對外說位置',20,234);
  c.strokeStyle='#8a3a2e'; c.beginPath(); c.moveTo(20,S.peace?228:240); c.lineTo(236,S.peace?228:240); c.stroke();      // 平常是底線；停火以後，有人把這一行劃掉了
  tally(c,326,14,Math.min(30,warDay()));
  c.save(); c.translate(326,56); c.rotate(-.03); c.fillStyle='#e2d9a6'; c.fillRect(0,0,78,70); c.fillStyle='#4a4030'; c.font='500 15px "Noto Sans TC",sans-serif'; c.fillText('有人看到',8,26); c.fillText('我的',8,46); c.fillText('手電筒嗎',8,64); c.restore();
  c.save(); c.translate(418,64); c.rotate(.05); c.fillStyle='#bcd0c4'; c.fillRect(0,0,74,60); c.fillStyle='#2f4a3a'; c.font='500 15px "Noto Sans TC",sans-serif'; c.fillText('礦泉水',8,24); c.fillText('一人一瓶',8,46); c.restore();
  c.strokeStyle='#24343a'; c.strokeRect(326,148,166,90); for (let i=1;i<4;i++){ c.beginPath(); c.moveTo(326,148+i*22); c.lineTo(492,148+i*22); c.stroke(); }
  c.font='500 16px "Noto Sans TC",sans-serif'; c.fillText('外面說',334,165); c.fillStyle=S.peace?'#2f7a4c':'#8a3a2e'; c.fillText(boardNews(),334,187); if (S.peace){ c.fillStyle='#24343a'; c.fillText('明天照常開',334,231); } });
/** 「正」字：一天一筆 */
function tally(c,x,y,n){
  const Z=[[2,1,20,1],[11,1,11,20],[11,10,19,10],[5,9,5,20],[0,20,22,20]];
  c.strokeStyle='#24343a'; c.lineWidth=2.4; c.lineCap='round';
  for (let i=0;i<n;i++){ const [a,b,e,f]=Z[i%5], ox=x+Math.floor(i/5)*28; c.beginPath(); c.moveTo(ox+a,y+b+(i%3)*.5); c.lineTo(ox+e,y+f); c.stroke(); }
  c.lineCap='butt';
}
const boardNews = () => { const g=warGuess(); return S.peace?'停火了':g.left<=0?'今天 16:00 停火':g.left===1?'明天 16:00 停火':`再 ${g.lo} 到 ${g.hi} 天`; };
/** 白板重寫：開局換了日子、停火生效 */
function redrawBoard(){ if (renderer && M.board) M.board(); }

/* ---------- 藥品架 ----------
   三十三格，一格屬於一個分類。這一類的藥剩得少，盒子就矮下去、最後不見；
   空出來的格子依搜刮品的樣數補上別家的盒子。空襲摔過架子以後就不再整理。 */
const SCAV_BOX=[0xcfc7b4,0x9a8a6c,0xe3e1d8,0x8fa3b0,0xb9a27c,0xc7b2c4];
function shelfPlan(){
  const K=Object.keys(CATS), N=33, out=[];
  const left=K.map(k=>{ const L=DRUGS.filter(d=>d.cat===k); return L.reduce((a,d)=>a+Math.min(1,d.have/d.q),0)/L.length; });
  for (let i=0;i<N;i++){ const c=i%K.length, n=Math.ceil((N-c)/K.length), v=Math.min(1,left[c]*1.3*n-Math.floor(i/K.length)); out.push(v>.2?v:0); }
  let odd=Math.round((S.odd||[]).length/2.5);
  for (let j=0;j<N && odd>0;j++){ const i=(j*13+5)%N; if (!out[i]){ out[i]=-1; odd--; } }      // 13 跟 33 互質：散著放，不會從左邊排過去
  return out;
}
function stockShelf(){
  const im=M&&M.shelfIM; if (!renderer || !im || M.shelfFall) return;
  const P=shelfPlan(), key=P.map(v=>v<0?'x':Math.round(v*4)).join(''); if (key===M.shelfKey) return; M.shelfKey=key;
  const catK=Object.keys(CATS), X=BENCH[0]-.2, Z=BENCH[1]-1.9, q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), m4=new THREE.Matrix4(), c=new THREE.Color(), rr=mulberry(0x5e1f);
  P.forEach((v,k)=>{ const s=Math.floor(k/11), i=k%11, a=[.74+rr()*.42,.62+rr()*.48,.7+rr()*.3], turn=(rr()-.5), hide=v===0;
    const [sx,sy,sz]= hide?[.001,.001,.001] : v<0?[a[0]*.86,a[1]*.72,a[2]*.8] : [a[0],a[1]*(.5+.5*v),a[2]];
    M.shelfS[k]=[sx,sy,sz];
    m4.compose(new THREE.Vector3(X-2.1+i*.42,.795+s*.72+.2*sy,Z+.02+(1-sz)*.1),q.setFromAxisAngle(up,turn*(v<0?.7:.16)),new THREE.Vector3(sx,sy,sz)); im.setMatrixAt(k,m4);
    c.set(v<0?SCAV_BOX[(k*5)%6]:CATS[catK[k%catK.length]].c); if (v>=0) c.lerp(new THREE.Color(0xffffff),.12); im.setColorAt(k,c.multiplyScalar(.72)); });
  im.instanceMatrix.needsUpdate=im.instanceColor.needsUpdate=true; renderer.shadowMap.needsUpdate=true;
}

/* ---------- 坡道上面的無人機 ----------
   運動戰的時候只有經過的那一陣看得到；僵持以後一直都在。停火就沒有了。 */
const DRONES=[[1.2,3.25,.9,.31],[2.9,2.95,1.3,.23],[4.6,3.4,.7,.37],[5.8,3.05,1.1,.27],[3.7,3.6,.8,.19]];
function buildDrones(){
  M.drones=DRONES.map(()=>{ const g=new THREE.Group(), dark=basicMat(0x12181b,1), lamp=new THREE.MeshBasicMaterial({color:0xff5a44,fog:false,transparent:true}); dark.fog=false;
    [[.17,.035],[.05,.09]].forEach(([w,h])=>g.add(new THREE.Mesh(new THREE.PlaneGeometry(w,h),dark))); [-.08,.08].forEach(x=>{ const r=new THREE.Mesh(new THREE.PlaneGeometry(.09,.014),dark); r.position.set(x,.035,0); g.add(r); });
    const l=new THREE.Mesh(new THREE.PlaneGeometry(.028,.028),lamp); l.position.set(0,-.05,.01); g.add(l); g.userData={lamp,nav:false}; g.visible=false; scene.add(g); return g; });
}
function stepDrones(now){
  if (!M.drones) return;
  const n=S.peace||!S.started?0:S.stage>=3?5:S.who&&warStage()==='hold'?(S.buzz>S.t?5:3):S.buzz>S.t||S.stage===2?2:0, t=CALM?0:now/1000;
  M.drones.forEach((g,i)=>{ g.visible=i<n; if (!g.visible) return; const [x,y,a,w]=DRONES[i];
    g.position.set(x+Math.sin(t*w+i*2)*a, y+Math.sin(t*w*1.7+i)*.09, -22.2+i*.01); g.rotation.z=Math.cos(t*w+i*2)*.08; g.userData.lamp.opacity=CALM||(t*1.3+i*.37)%1<.18?1:.12; });
}
