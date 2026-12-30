"use strict";
/* 還開著 STILL OPEN — 日子在站裡留下的痕跡
   藥品架照真的庫存變空，空出來的格子慢慢換成搜刮回來、大小不一的盒子；白板上有人每天畫一筆「正」。
   只影響畫面，不影響遊戲。 */

/** 行政區的白板：床位表與待辦，都是手寫 */
const dutyBoard=()=>canvasTex(512,256,c=>{
  c.fillStyle='#aeb8b2'; c.fillRect(0,0,512,256); c.fillStyle='rgba(255,255,255,.10)'; for (let i=0;i<7;i++) c.fillRect(i*80-20,0,34,256);
  c.fillStyle='#24343a'; c.font='700 26px "Noto Sans TC",sans-serif'; c.fillText('白班 08–20',20,38);
  c.font='500 17px "Noto Sans TC",sans-serif'; c.strokeStyle='rgba(36,52,58,.75)'; c.lineWidth=2;
  if (S.who && warDay()>1){ const n=netNow(); c.fillText(`昨晚點名 ${n.open}／${n.all}`,186,36); }      // 附近的急救站，有幾間回答
  for (let i=0;i<10;i++){ const x=20+(i%5)*56, y=58+Math.floor(i/5)*58; c.strokeRect(x,y,50,50); c.fillText('留'+(i+1),x+6,y+20);
    if (i<7){ c.fillStyle=['#a83a30','#a07a1c','#2f7a4c'][i%3]; c.fillRect(x+8,y+28,34,13); c.fillStyle='#24343a'; } }
  c.fillText('柴油　加完要寫時間',20,206); c.fillText('廣播恢復前：不要對外說位置',20,234);
  c.strokeStyle='#8a3a2e'; c.beginPath(); c.moveTo(20,S.peace?228:240); c.lineTo(236,S.peace?228:240); c.stroke();      // 平常是底線；停火以後，有人把這一行劃掉了
  tally(c,326,14,Math.min(30,warDay()));
  c.save(); c.translate(326,56); c.rotate(-.03); c.fillStyle='#e2d9a6'; c.fillRect(0,0,78,70); c.fillStyle='#4a4030'; c.font='500 15px "Noto Sans TC",sans-serif'; c.fillText('有人看到',8,26); c.fillText('我的',8,46); c.fillText('手電筒嗎',8,64); c.restore();
  c.save(); c.translate(418,64); c.rotate(.05); c.fillStyle='#bcd0c4'; c.fillRect(0,0,74,60); c.fillStyle='#2f4a3a'; c.font='500 15px "Noto Sans TC",sans-serif'; c.fillText('礦泉水',8,24); c.fillText('一人一瓶',8,46); c.restore();
  c.strokeStyle='#24343a'; c.strokeRect(326,148,166,90); for (let i=1;i<4;i++){ c.beginPath(); c.moveTo(326,148+i*22); c.lineTo(492,148+i*22); c.stroke(); }
  c.font='500 16px "Noto Sans TC",sans-serif'; c.fillText('外面說',334,165); c.fillStyle=S.peace?'#2f7a4c':'#8a3a2e'; c.fillText(boardNews(),334,187); c.fillStyle='#24343a'; if (S.peace) c.fillText('明天照常開',334,231); else if (S.who) heard().forEach((x,i)=>c.fillText(x.e.b,334,209+i*22)); });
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

/* ---------- 住下來 ----------
   前幾天：行李箱立著、紙箱還沒拆。僵持以後：曬衣繩、一排鞋子、用紙板隔出來的家。
   兩組各烘成一個網格，照日子顯示其中一組。都不擋路。 */
function buildLiving(){
  const B=(L,w,h,d,c,x,y,z,ry,rz)=>{ const o=box(w,h,d,c,{rough:.95}); o.position.set(x,y,z); o.rotation.set(0,ry||0,rz||0); L.push(o); return o; };
  const sets={
    move(L){
      [[.15,4.55,0x7a3b35,.2],[3.95,4.95,0x2f4a6a,-.3],[-1.55,4.05,0x55585a,.5],[2.05,4.75,0x4a5a4a,-.1]].forEach(([x,z,c,ry])=>{      // 行李箱：箱身、兩條飾線、拉桿
        B(L,.42,.60,.24,c,x,.34,z,ry); [-.1,.1].forEach(q=>B(L,.02,.56,.25,shadeHex(c,.7),x+Math.cos(ry)*q,.34,z-Math.sin(ry)*q,ry)); B(L,.24,.02,.03,0x20262a,x,.93,z,ry); [-.1,.1].forEach(q=>B(L,.015,.30,.02,0x8f9896,x+Math.cos(ry)*q,.78,z-Math.sin(ry)*q,ry)); });
      [[-8.45,-8.0,0,.05],[-8.43,-8.03,1,-.08],[-8.50,-7.45,0,.12]].forEach(([x,z,k,ry])=>{ B(L,.50,.36,.40,0x8a7a5e,x,.18+k*.37,z,ry); B(L,.505,.012,.06,0xb7a988,x,.365+k*.37,z,ry); B(L,.18,.12,.006,0xd2cfc2,x-.08,.18+k*.37,z+.205,ry); }); },
    hold(L){
      const y=2.02, z=6.02;                                                                            // 曬衣繩：南牆前面，衣服長短不一
      B(L,6.4,.012,.012,0xb9beb6,1.7,y,z);
      [[-1.1,0x7f93a0,0],[-.45,0xb09a7a,0],[.2,0x4f5a66,1],[.85,0x9a6f6a,0],[1.5,0xc9c6ba,2],[2.25,0x6f8468,0],[2.9,0x3a4450,1],[3.6,0xa8a294,0],[4.3,0x80606a,2]].forEach(([x,c,k],i)=>{ const a=(i%3-1)*.03;
        if (k===0){ B(L,.42,.52,.03,c,x,y-.29,z,0,a); [-1,1].forEach(q=>B(L,.15,.24,.028,shadeHex(c,.92),x+q*.26,y-.17,z,0,q*.35)); }      // 上衣和兩隻袖子
        else if (k===1) [-1,1].forEach(q=>B(L,.17,.74,.03,c,x+q*.095,y-.40,z,0,a)); else B(L,.52,.40,.02,c,x,y-.21,z,0,a);                  // 長褲、毛巾
        [-.14,.14].forEach(q=>B(L,.02,.06,.04,0xb8842f,x+q,y+.005,z)); });
      [0x2b3236,0x8a8f8c,0x6a4a3e,0x3f5f78,0x20262a].forEach((c,i)=>[-.055,.055].forEach(q=>{ B(L,.085,.05,.24,c,.9+i*.32+q,.03,4.05,q*.6); B(L,.08,.05,.10,shadeHex(c,.8),.9+i*.32+q,.07,4.10,q*.6); }));      // 一排鞋子
      [[1.85,5.55,1.05],[4.85,5.5,1.0],[-1.95,5.3,.9]].forEach(([x,z0,h],i)=>{ B(L,.03,h,1.0,[0x9a8460,0x8a7656,0xa08c68][i],x,h/2,z0,0); B(L,.034,h*.4,.02,0x6f5f45,x,h*.5,z0+.1); B(L,.30,.02,1.0,0x8a7656,x+.14,.012,z0); });      // 紙板隔間
      B(L,.34,.10,.24,0x20262a,4.2,.05,3.9); [[4.1,3.72],[4.3,3.7],[4.42,3.95]].forEach(([x,z0],i)=>{ B(L,.075,.012,.15,0x14181a,x,.008,z0,i*.7); B(L,.065,.004,.13,0x2f6a76,x,.016,z0,i*.7); }); },      // 大家輪流充電的那一格
  };
  M.living={};
  for (const k in sets){ const L=[]; sets[k](L); L.forEach(o=>o.updateMatrixWorld(true));
    const m=new THREE.Mesh(bakeGeo(L,o=>o.matrixWorld,false,true),bakedShader(new THREE.MeshStandardMaterial({vertexColors:true}))); m.castShadow=m.receiveShadow=true; m.visible=false; m.userData.nav=0; scene.add(m); M.living[k]=m; }
  M.art=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.15), new THREE.MeshStandardMaterial({transparent:true,roughness:.95,color:0xb4b4ac,depthWrite:false}));
  M.art.position.set(9.0,1.72,6.42); M.art.rotation.y=Math.PI; M.art.receiveShadow=true; M.art.userData.nav=0; scene.add(M.art);
  dressLiving();
}
function dressLiving(){
  if (!renderer || !M.living) return;
  for (const k in M.living) M.living[k].visible=k===warStage();
  const n=kidArtN(); M.art.visible=n>0; if (!n || M.art.userData.n===n) return;
  const m=M.art.material; if (m.map) m.map.dispose(); m.map=kidArt(n); m.needsUpdate=true; M.art.userData.n=n;
}
/* 小孩畫的圖，用膠帶貼在牆上。第五天開始有，兩天多一張 */
const kidArtN=()=>Math.max(0,Math.min(8,Math.floor((warDay()-3)/2)));
const KID_ART=[
  g=>{ g.arc(20,18,9,0,7); g.moveTo(8,70); g.lineTo(104,70); g.moveTo(40,70); g.lineTo(40,42); g.lineTo(80,42); g.lineTo(80,70); g.moveTo(34,44); g.lineTo(60,22); g.lineTo(86,44); },                  // 太陽和家
  g=>{ [[30,34],[56,28],[80,44]].forEach(([x,y])=>{ g.moveTo(x+7,y); g.arc(x,y,7,0,7); g.moveTo(x,y+7); g.lineTo(x,y+24); g.lineTo(x-7,y+34); g.moveTo(x,y+24); g.lineTo(x+7,y+34); g.moveTo(x-12,y+14); g.lineTo(x+12,y+14); }); },      // 三個人牽手
  g=>{ g.ellipse(52,48,24,13,0,0,7); g.moveTo(88,38); g.arc(80,38,9,0,7); g.moveTo(74,31); g.lineTo(74,22); g.lineTo(80,29); g.moveTo(28,46); g.quadraticCurveTo(12,40,16,22); [36,46,60,68].forEach(x=>{ g.moveTo(x,58); g.lineTo(x,72); }); },      // 貓
  g=>{ g.rect(24,26,64,44); g.moveTo(56,34); g.lineTo(56,62); g.moveTo(42,48); g.lineTo(70,48); },      // 藥箱
  g=>{ [24,40,56,72].forEach(y=>{ g.moveTo(8,y); for (let x=8;x<100;x+=16) g.quadraticCurveTo(x+8,y-9,x+16,y); }); g.moveTo(40,20); g.lineTo(74,20); g.lineTo(66,30); g.lineTo(48,30); g.lineTo(40,20); },      // 海和船
  g=>{ g.moveTo(28,42); g.lineTo(84,42); g.arc(56,42,28,0,Math.PI); g.moveTo(44,34); g.quadraticCurveTo(40,26,46,18); g.moveTo(60,34); g.quadraticCurveTo(56,26,62,18); },      // 一碗熱的
  g=>{ g.moveTo(56,74); g.lineTo(56,44); g.arc(56,30,20,1.57,7.85); g.moveTo(56,60); g.lineTo(70,52); },      // 樹
  g=>{ g.moveTo(20,72); g.lineTo(20,20); g.lineTo(92,20); g.lineTo(92,72); g.moveTo(92,44); g.lineTo(20,44); g.moveTo(60,34); g.arc(56,34,5,0,7); },      // 打開的門，外面有太陽
];
function kidArt(n){
  return canvasTex(512,256,c=>{ const R=mulberry(0x51d), INK=['#b5452f','#2f6a9a','#8a5a2a','#2f7a4c','#2a5f8a','#a8702a','#3a7a3a','#7a4a8a'];
    for (let i=0;i<8;i++){ const x=18+(i%4)*124+R()*12, y=22+Math.floor(i/4)*116+R()*14, a=(R()-.5)*.16, tone=['#d8d4c4','#cfd2cc','#ddd6b8'][i%3]; if (i>=n) continue;
      c.save(); c.translate(x,y); c.rotate(a); c.fillStyle=tone; c.fillRect(0,0,112,84); c.fillStyle='rgba(190,170,110,.85)'; c.fillRect(44,-6,24,12);
      c.strokeStyle=INK[i]; c.lineWidth=3.2; c.lineCap=c.lineJoin='round'; c.beginPath(); KID_ART[i](c); c.stroke(); c.restore(); } });
}
