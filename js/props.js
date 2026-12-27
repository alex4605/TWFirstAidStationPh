"use strict";
/* 還開著 STILL OPEN — 場景裡的東西：藥局、病床、燈具、發電機、車 */

/* ---------- 形狀 ---------- */
/** 圓角的軟方塊：枕頭、床墊、背包、點滴袋。e 越大越方 */
const softGeo=(w,h,d,e,seg,rows)=>geo(`soft${w}|${h}|${d}|${e}|${seg}|${rows}`,()=>{
  e=e||4; seg=seg||12; rows=rows||5;
  const P=[], I=[], p=2/e, f=x=>Math.sign(x)*Math.pow(Math.abs(x),p);
  for (let j=0;j<=rows;j++){ const a=(j/rows-.5)*Math.PI, y=f(Math.sin(a))*h/2, s=j===0||j===rows?0:Math.pow(Math.cos(a),p);
    for (let i=0;i<seg;i++){ const t=(i+.5)/seg*Math.PI*2; P.push(f(Math.sin(t))*w/2*s, y, f(Math.cos(t))*d/2*s); } }
  for (let j=0;j<rows;j++) for (let i=0;i<seg;i++){ const a=j*seg+i, b=j*seg+(i+1)%seg, c=a+seg, q=b+seg; I.push(a,b,c, b,q,c); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I);
  g.computeVertexNormals(); return g; });
/** 蓋在人身上的毯子：中間順著身體隆起、兩側垂下來、有幾道皺褶。沿 z 方向，頭那一端在 -z */
const blanketGeo=(w,l,h,k)=>geo(`blk${w}|${l}|${h}|${k}`,()=>{
  const nx=10, nz=14, P=[], I=[];
  for (let j=0;j<=nz;j++) for (let i=0;i<=nx;i++){
    const u=i/nx*2-1, v=j/nz*2-1, side=Math.pow(1-Math.pow(Math.abs(u),4.5),.42), end=Math.pow(1-Math.pow(Math.abs(v),10),.5);
    const legs=(v>-.2?Math.min(1,(v+.2)*2):0)*.10*Math.cos(u*Math.PI*2)*-1, foot=v>.62?Math.sin((v-.62)/.38*Math.PI)*.16:0;
    const fold=.045*Math.sin(v*11+u*2.4+k*1.7)*(1-u*u)+.030*Math.sin(u*9+v*5+k);
    P.push(u*w/2*(1+.03*Math.sin(v*7+k)), Math.max(0,h*side*end*(.86+legs+foot+fold)), v*l/2); }
  for (let j=0;j<nz;j++) for (let i=0;i<nx;i++){ const a=j*(nx+1)+i, b=a+1, c=a+nx+1, d=c+1; I.push(a,c,b, b,c,d); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I);
  g.computeVertexNormals(); return g; });
/** 讓毯子順著底下那個人的形狀蓋上去：每個頂點至少比附近的身體高一點，膝蓋、手、腳尖才不會刺出來。
    兩個都要先擺好位置、掛在同一個群組或場景裡 */
function drape(cloth, body){
  cloth.geometry=cloth.geometry.clone(); cloth.updateWorldMatrix(true,false); body.updateWorldMatrix(true,true);
  const inv=new THREE.Matrix4().copy(cloth.matrixWorld).invert(), m=new THREE.Matrix4(), v=new THREE.Vector3(), P=cloth.geometry.attributes.position, pts=[];
  body.traverse(o=>{ if (!o.isMesh || o.geometry===GC.blob) return; const q=o.geometry.attributes.position; m.multiplyMatrices(inv,o.matrixWorld);
    for (let i=0;i<q.count;i++){ v.fromBufferAttribute(q,i).applyMatrix4(m); pts.push(v.x,v.y,v.z); } });
  for (let i=0;i<P.count;i++){ const x=P.getX(i), z=P.getZ(i); let y=P.getY(i);
    for (let k=0;k<pts.length;k+=3){ const dx=pts[k]-x, dz=pts[k+2]-z; if (dx*dx+dz*dz<.0110 && pts[k+1]+.014>y) y=pts[k+1]+.014; }
    P.setY(i,y); }
  cloth.geometry.computeVertexNormals(); return cloth;
}
const softMesh=(g,color,rough,metal)=>{ const m=new THREE.Mesh(g,stdMat(color,rough==null?.9:rough,metal||0)); m.castShadow=m.receiveShadow=true; return m; };
const rod=(r,h,color,o)=>{ o=o||{}; const m=new THREE.Mesh(geo(`rod${r}|${o.top==null?r:o.top}|${h}|${o.seg||8}|${o.open?1:0}`,
  ()=>new THREE.CylinderGeometry(o.top==null?r:o.top,r,h,o.seg||8,1,!!o.open)), o.mat||stdMat(color,o.rough==null?.6:o.rough,o.metal||0)); m.castShadow=m.receiveShadow=true; return m; };
/** 在群組裡放東西的小工具：put(網格, x, y, z, 轉角) */
const holder=(x,z,ry)=>{ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry||0; scene.add(g);
  g.put=(m,px,py,pz,r)=>{ m.position.set(px,py,pz); if (r) m.rotation.set(r[0]||0,r[1]||0,r[2]||0); g.add(m); return m; }; return g; };

/* ---------- 藥品架 ----------
   三層鐵架，每層十一格。藥盒是同一個網格的三十三個分身：高矮胖瘦不同，
   正面有標籤；空襲時會有一部分摔下來（見 strikeFx），所以要能單獨移動。 */
function buildShelf(small){
  const X=BENCH[0]-.2, Z=BENCH[1]-1.9, g=holder(X,Z), steel=0x465156, m={rough:.55,metal:.35};
  [-2.32,-.78,.78,2.32].forEach(x=>[-.25,.25].forEach(z=>g.put(box(.045,2.52,.045,steel,m),x,1.26,z)));
  for (let s=0;s<3;s++){
    g.put(box(4.68,.05,.55,0x39444a,m),0,.77+s*.72,0);
    g.put(box(4.68,.075,.02,0x59656a,{rough:.5,metal:.3}),0,.765+s*.72,.283);                 // 層板前緣的標示軌
    for (let i=0;i<11;i++) g.put(box(.20,.05,.008,i%4===3?0xd8c27a:0xcdd2cc,{rough:.8}),-2.1+i*.42,.767+s*.72,.297);
  }
  g.put(box(4.68,.05,.55,0x39444a,m),0,.16,0);
  [[-1.8,.42,.62],[-.9,.34,.5],[.3,.46,.7],[1.5,.38,.6]].forEach(([x,h,w],i)=>                // 最下層：整箱的輸液
    g.put(box(w,h,.44,[0x7d6f57,0x6d6250,0x84775e,0x746850][i],{rough:.95}),x,.19+h/2,0));
  const label=canvasTex(128,128,c=>{
    c.fillStyle='#8b8b8b'; c.fillRect(0,0,128,128);
    c.fillStyle='#ffffff'; c.fillRect(10,26,108,66);
    c.fillStyle='#5a5a5a'; c.fillRect(20,36,60,10); c.fillRect(20,54,84,5); c.fillRect(20,64,70,5); c.fillRect(20,74,78,5);
    c.fillStyle='#b9b9b9'; c.fillRect(10,100,108,12); });
  const bg=new THREE.BoxGeometry(.3,.4,.4), uv=bg.attributes.uv;
  for (let f=0;f<6;f++) if (f!==4) for (let i=0;i<4;i++) uv.setXY(f*4+i,.02,.97);              // 只有正面看得到標籤，其他面是盒子本身的顏色
  const N=33, im=new THREE.InstancedMesh(bg,new THREE.MeshStandardMaterial({roughness:.78,map:label}),N);
  im.castShadow=im.receiveShadow=true; im.frustumCulled=false;                                // 分身散在架上，網格原點在場地中央：不能用原點判斷是否在畫面內
  const rr=mulberry(0x5e1f), q=new THREE.Quaternion(), up=new THREE.Vector3(0,1,0), m4=new THREE.Matrix4(), c=new THREE.Color(), catK=Object.keys(CATS);
  M.shelfS=[];
  for (let s=0;s<3;s++) for (let i=0;i<11;i++){
    const k=s*11+i, sx=.74+rr()*.42, sy=.62+rr()*.48, sz=.7+rr()*.3;
    M.shelfS.push([sx,sy,sz]);
    m4.compose(new THREE.Vector3(X-2.1+i*.42,.795+s*.72+.2*sy,Z+.02+(1-sz)*.1),q.setFromAxisAngle(up,(rr()-.5)*.16),new THREE.Vector3(sx,sy,sz));
    im.setMatrixAt(k,m4); c.set(CATS[catK[k%catK.length]].c).lerp(new THREE.Color(0xffffff),.12).multiplyScalar(.72); im.setColorAt(k,c);
  }
  im.instanceMatrix.needsUpdate=true; if (im.instanceColor) im.instanceColor.needsUpdate=true;
  scene.add(im); M.shelfIM=im;
  // 藥盒之間的藥罐：白色塑膠罐、棕色玻璃瓶
  if (!small) for (let s=0;s<3;s++) for (let i=0;i<10;i++){ if (rr()<.45) continue;
    const x=-1.89+i*.42, amber=rr()<.45, h=amber?.17:.14, y=.795+s*.72;
    g.put(rod(.036,h,amber?0x7a4a1e:0xd9dcd6,{seg:9,rough:amber?.25:.6}),x,y+h/2,.19);
    g.put(rod(.030,.03,amber?0x22262a:[0x3f7f9a,0xb8586b,0x4f9268][i%3],{seg:9}),x,y+h+.012,.19); }
  const back=box(4.9,2.5,.05,0x1a2124,{own:true}); back.position.set(X,1.25,Z-.30); scene.add(back); return back;
}

/* ---------- 調劑檯上 ---------- */
function dressBench(small){
  const g=holder(BENCH[0],BENCH[1]), T=.965;
  // 檯子正面：抽屜與踢腳
  [-1.45,0,1.45].forEach(x=>{ if (x) g.put(box(1.3,.30,.02,0x4a402f,{rough:.6}),x,.70,.755);
    if (x) g.put(rod(.012,.26,0x9aa19e,{metal:.5,rough:.35}),x,.70,.785,[0,0,Math.PI/2]); });
  g.put(box(4.3,.09,.02,0x1c1a16),0,.05,.756);
  // 數藥盤：藍盤、壓舌板、還沒數完的藥
  g.put(box(.36,.018,.26,0x3f7a96,{rough:.45}),.08,T+.012,.28);
  [[.36,.012,.012,.08,.405],[.36,.012,.012,.08,.155]].forEach(([w,h,d,x,z])=>g.put(box(w,.03,d,0x35697f,{rough:.45}),x,T+.022,z));
  g.put(box(.20,.006,.026,0xb9bfba,{rough:.3,metal:.6}),.30,T+.03,.30,[0,.6,.05]);
  { const n=small?14:26, im=new THREE.InstancedMesh(new THREE.CylinderGeometry(.011,.011,.007,7),stdMat(0xf4f1e8,.6),n), m4=new THREE.Matrix4(), rr=mulberry(0x9111);
    for (let i=0;i<n;i++){ const row=i<n*.6; m4.makeTranslation(BENCH[0]+(row?-.05+(i%5)*.027:.10+rr()*.13),T+.026,BENCH[1]+(row?.20+Math.floor(i/5)*.03:.20+rr()*.15)); im.setMatrixAt(i,m4); }
    im.frustumCulled=false; scene.add(im); }
  // 棕色藥瓶、研缽、疊好的藥袋、印台
  [[-.42,.02],[-.34,.10],[-.50,.11],[-.36,-.05]].forEach(([x,z],i)=>{ if (small&&i>1) return;
    g.put(rod(.034,.10,0x8a5320,{seg:10,rough:.25}),x,T+.05,z); g.put(rod(.032,.028,0xe4e2da,{seg:10}),x,T+.114,z); });
  g.put(rod(.045,.075,0xdedbd2,{top:.078,seg:14,rough:.4}),-1.05,T+.038,.30); g.put(rod(.010,.15,0xdedbd2,{top:.016,rough:.4}),-1.02,T+.095,.30,[.2,0,-.62]);
  for (let i=0;i<4;i++) g.put(box(.17,.012,.24,i%2?0xf1ede0:0xe6e0cf,{rough:.95}),.62+i*.006,T+.006+i*.012,.22-i*.004,[0,(i-1.5)*.05,0]);
  g.put(box(.13,.03,.09,0x2a2f33,{rough:.5}),.92,T+.015,.34); g.put(rod(.016,.06,0x7a3428,{top:.022}),.86,T+.04,.18);
  // 筆電：檢視領藥紀錄用，畫面朝向站在檯前的人
  g.put(box(.36,.018,.25,0x2b3034,{rough:.4,metal:.4}),-1.02,T+.01,-.16,[0,.22,0]);
  g.put(box(.36,.24,.012,0x2b3034,{rough:.4,metal:.4}),-1.05,T+.128,-.295,[-.24,.22,0]);
  const scr=new THREE.Mesh(new THREE.PlaneGeometry(.33,.205),new THREE.MeshBasicMaterial({map:canvasTex(256,160,c=>{
    c.fillStyle='#0b1a1e'; c.fillRect(0,0,256,160); c.fillStyle='#4fa8b8'; c.fillRect(0,0,256,22);
    c.fillStyle='#d6ecef'; c.font='700 15px "Noto Sans TC",sans-serif'; c.fillText('調劑紀錄',10,17);
    for (let i=0;i<6;i++){ c.fillStyle=i===2?'#d99a3c':'#2f6a76'; c.fillRect(10,34+i*20,150-(i*37)%60,8); c.fillStyle='#24525c'; c.fillRect(190,34+i*20,50,8); } }),transparent:true,color:0xb8c8ca}));
  g.put(scr,-1.046,T+.130,-.285,[-.24,.22,0]);
  // 磨粉分包機：機身、料斗、出口
  g.put(softMesh(softGeo(.36,.30,.32,6,12,5),0xb9beb8,.5),-1.72,T+.15,-.05); g.put(rod(.05,.13,0x8fa0a4,{top:.12,seg:14,rough:.35,metal:.4}),-1.72,T+.36,-.05);
  g.put(box(.12,.05,.02,0x1d2a2e,{emissive:0x2f8a5a,ei:.5}),-1.72,T+.20,.112); g.put(box(.16,.012,.10,0x9aa19e,{rough:.3,metal:.5}),-1.72,T+.012,.16);
  // 電子秤
  g.put(box(.26,.05,.22,0xc9cdc6,{rough:.5}),-.72,T+.025,.30); g.put(rod(.085,.012,0xaeb6b4,{seg:18,rough:.25,metal:.6}),-.72,T+.058,.27); g.put(box(.10,.006,.03,0x16302a,{emissive:0x4fd08a,ei:.7}),-.72,T+.053,.392);
}

/* ---------- 牆上的時鐘與白板 ---------- */
/** 會走的鐘：指針跟著遊戲裡的時間 */
function wallClock(x,y,z){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  const face=new THREE.Mesh(new THREE.CircleGeometry(.25,28),new THREE.MeshStandardMaterial({roughness:.8,map:canvasTex(256,256,c=>{
    c.fillStyle='#b9beb6'; c.fillRect(0,0,256,256); c.translate(128,128); c.fillStyle='#23292c';
    for (let i=0;i<60;i++){ c.save(); c.rotate(i*Math.PI/30); c.fillRect(-(i%5?1:3),-118,i%5?2:6,i%5?8:20); c.restore(); }
    c.font='700 30px "JetBrains Mono",monospace'; c.textAlign='center'; c.textBaseline='middle';
    [[12,0,-80],[3,80,0],[6,0,80],[9,-80,0]].forEach(([n,a,b])=>c.fillText(n,a,b+2)); c.setTransform(1,0,0,1,0,0); })}));
  g.add(face);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.255,.022,8,28),stdMat(0x2a3033,.5,.3)); g.add(rim);
  const hand=(w,l,d)=>{ const p=new THREE.Group(), m=new THREE.Mesh(new THREE.PlaneGeometry(w,l).translate(0,l*.38,0),basicMat(0x15191b,1)); m.position.z=d; p.add(m); g.add(p); return p; };
  M.clock={g,h:hand(.020,.15,.010),m:hand(.013,.215,.014),t:-1};
}
function stepClock(){
  const C=M.clock, t=Math.floor(S.t); if (!C || C.t===t) return; C.t=t;
  C.m.rotation.z=-(t%60)/60*Math.PI*2; C.h.rotation.z=-((8+t/60)%12)/12*Math.PI*2;
}
/** 行政區的白板：床位表與待辦，都是手寫 */
const dutyBoard=()=>canvasTex(512,256,c=>{
  c.fillStyle='#aeb8b2'; c.fillRect(0,0,512,256); c.fillStyle='rgba(255,255,255,.10)'; for (let i=0;i<7;i++) c.fillRect(i*80-20,0,34,256);
  c.fillStyle='#24343a'; c.font='700 26px "Noto Sans TC",sans-serif'; c.fillText(`第 ${DAY} 天　白班`,20,38);
  c.font='500 17px "Noto Sans TC",sans-serif'; c.strokeStyle='rgba(36,52,58,.75)'; c.lineWidth=2;
  for (let i=0;i<10;i++){ const x=20+(i%5)*56, y=58+Math.floor(i/5)*58; c.strokeRect(x,y,50,50); c.fillText('留'+(i+1),x+6,y+20);
    if (i<7){ c.fillStyle=['#a83a30','#a07a1c','#2f7a4c'][i%3]; c.fillRect(x+8,y+28,34,13); c.fillStyle='#24343a'; } }
  c.fillText('柴油　加完要寫時間',20,206); c.fillText('廣播恢復前：不要對外說位置',20,234);
  c.strokeStyle='#8a3a2e'; c.beginPath(); c.moveTo(20,240); c.lineTo(236,240); c.stroke();
  c.save(); c.translate(326,56); c.rotate(-.03); c.fillStyle='#e2d9a6'; c.fillRect(0,0,78,70); c.fillStyle='#4a4030'; c.font='500 15px "Noto Sans TC",sans-serif'; c.fillText('有人看到',8,26); c.fillText('我的',8,46); c.fillText('手電筒嗎',8,64); c.restore();
  c.save(); c.translate(418,64); c.rotate(.05); c.fillStyle='#bcd0c4'; c.fillRect(0,0,74,60); c.fillStyle='#2f4a3a'; c.font='500 15px "Noto Sans TC",sans-serif'; c.fillText('礦泉水',8,24); c.fillText('一人一瓶',8,46); c.restore();
  c.strokeStyle='#24343a'; c.strokeRect(326,148,166,90); for (let i=1;i<4;i++){ c.beginPath(); c.moveTo(326,148+i*22); c.lineTo(492,148+i*22); c.stroke(); } });

/* ---------- 庫備品的矮架 ---------- */
function stockRack(x,z,small){
  const g=holder(x,z), m={rough:.6,metal:.3};
  [.14,.62,1.08].forEach(y=>g.put(box(3.0,.04,.46,0x3b464b,m),0,y,0));
  [-1.48,0,1.48].forEach(px=>[-.2,.2].forEach(pz=>g.put(box(.04,1.1,.04,0x4c585d,m),px,.55,pz)));
  const rr=mulberry(0x77aa), C=[0x7d6f57,0x6d6250,0x84775e,0x59656a,0x6a7a72];
  [.16,.64].forEach((y,s)=>{ let px=-1.42; while (px<1.2){ const w=.26+rr()*.26, h=.18+rr()*.18, c=C[Math.floor(rr()*5)];
    if (rr()<.88){ g.put(box(+w.toFixed(2),+h.toFixed(2),.36,c,{rough:.92}),px+w/2,y+h/2,0); if (!small) g.put(box(.12,.07,.006,0xd9d6c8,{rough:.9}),px+w/2,y+h*.55,.184); } px+=w+.05+s*.01; } });
  [[-1.1,.13],[-.86,.13],[.7,.13],[.95,.13]].forEach(([px])=>g.put(softMesh(softGeo(.2,.12,.32,3.4,10,4),0xc7ccc4,.95),px,1.16,0));
  g.put(box(.34,.2,.28,0xa8463a,{rough:.6}),0,1.2,0); g.put(box(.12,.035,.006,0xeeeae0),0,1.21,.143); g.put(box(.035,.12,.006,0xeeeae0),0,1.21,.143);   // 急救箱
}

/** 紙箱：封箱膠帶、側面的標籤 */
function carton(w,h,d,color,x,z,ry,y0){
  const g=holder(x,z,ry), y=(y0||0)+h/2, tape=shadeHex(color,1.35);
  g.put(box(w,h,d,color,{rough:.95}),0,y,0); g.put(box(w*1.003,.004,.055,tape,{rough:.5}),0,y+h/2,0); g.put(box(.004,h*.22,.055,tape,{rough:.5}),w/2,y+h*.39,0); g.put(box(.004,h*.22,.055,tape,{rough:.5}),-w/2,y+h*.39,0);
  g.put(box(Math.min(.2,w*.42),h*.30,.004,0xd2cfc2,{rough:.9}),-w*.18,y-h*.05,d/2+.001); return g;
}
/* 掛在柱子上的東西（柱號牌、手套架）：柱子擋到鏡頭變淡時要跟著淡，不然會留在半空中。
   一組東西烘成一個網格、一份材質，記在柱子上，fadeOccluders 一起處理。 */
function hangOn(x,z,obj){
  const post=M.occ.reduce((a,b)=>{ const d=o=>Math.hypot(o.position.x-x,o.position.z-z); return d(b)<d(a)?b:a; });
  scene.updateMatrixWorld(true); let m=obj;
  if (!obj.isMesh){ const list=[]; obj.traverse(o=>{ if (o.isMesh) list.push(o); });
    m=new THREE.Mesh(bakeGeo(list,o=>o.matrixWorld,false,true),bakedShader(new THREE.MeshStandardMaterial({vertexColors:true}))); m.castShadow=true; scene.add(m); obj.parent.remove(obj); }
  (post.userData.hang=post.userData.hang||[]).push(m); return m;
}

/* ---------- 病床 ---------- */
function wardBed(x,z,i,patient){
  const g=holder(x,z), st=0x6a767a, m={rough:.45,metal:.45};
  [-.40,.40].forEach(s=>{ g.put(box(.035,.05,1.94,st,m),s,.30,0);
    [-.92,.92].forEach(e=>g.put(box(.035,.30,.035,st,m),s,.15,e));
    if (patient){ g.put(box(.022,.022,.80,0x8a9698,m),s*1.04,.60,-.36); [-.72,0].forEach(e=>g.put(box(.02,.28,.02,0x8a9698,m),s*1.04,.46,e)); } });   // 有人的床把床欄拉起來
  [[-.98,.78],[.98,.60]].forEach(([e,h])=>{ [-.40,.40].forEach(s=>g.put(box(.035,h,.035,st,m),s,h/2,e)); g.put(box(.80,.035,.035,st,m),0,h-.02,e);
    g.put(box(.76,h-.40,.02,0x97a29c,{rough:.7}),0,(h+.34)/2,e); });
  g.put(softMesh(softGeo(.80,.13,1.90,7,14,5),0x8d9994),0,.385,0);
  g.put(softMesh(softGeo(.48,.11,.30,3,12,5),0xb9bfb8),0,.49,-.76);
  if (patient){ const b=softMesh(blanketGeo(.92,1.22,.31,i%3),[0x5f6b66,0x6b6458,0x58626b][i%3],.95); b.userData.life=1; g.put(b,0,.44,.38); g.cover=b; }
  else g.put(softMesh(softGeo(.56,.12,.36,3.4,12,4),0x6f7a78),0,.50,.68);                      // 空床：毯子摺好放在床尾
  // 點滴架：五爪底座、掛勾、軟袋
  const px=.62, pz=-.70; g.put(rod(.012,1.62,0x9aa6a6,{metal:.6,rough:.3}),px,.83,pz); [0,1,2].forEach(k=>g.put(box(.30,.02,.022,0x59656a,m),px,.03,pz,[0,k*Math.PI/3,0]));
  g.put(box(.20,.014,.014,0x9aa6a6,m),px,1.63,pz);
  if (patient) g.put(softMesh(softGeo(.13,.21,.05,3.2,10,5),0xa9cfca,.35),px,1.50,pz+.01);
  return g.cover;                                     // 有病人的床：被子，等病人躺好再順著身體蓋上去
}

/* ---------- 冷藏庫與管制藥品櫃的門面 ---------- */
function cabinetFaces(){
  const f=holder(FRIDGE[0],FRIDGE[1]), m={rough:.35,metal:.45};                                // 冷藏庫：門朝 +x，兩扇、把手、透氣柵
  [.28,1.24].forEach((y,i)=>f.put(box(.03,i?1.42:.40,.90,0x39464b,m),.605,i?1.22:.28,0));
  f.put(box(.04,.62,.035,0xa3adac,{rough:.3,metal:.6}),.64,.98,.37); f.put(box(.04,.16,.035,0xa3adac,{rough:.3,metal:.6}),.64,.36,.37);
  for (let i=0;i<4;i++) f.put(box(.012,.012,.70,0x171c1f),.612,.05+i*.022,0);
  f.put(box(.012,.13,.30,0xc7ccc4,{rough:.9}),.625,1.02,-.20); f.put(box(.013,.03,.30,0x3f7f9a,{rough:.9}),.626,1.10,-.20);      // 溫度紀錄表
  const c=holder(BENCH[0]+2.6,BENCH[1]-1.9);                                                   // 管制櫃：雙門、鉸鏈、把手
  [-.245,.245].forEach(x=>{ c.put(box(.475,1.60,.018,0x3a2e33,{rough:.55,metal:.25}),x,.87,.305);
    [.35,1.40].forEach(y=>c.put(rod(.012,.09,0x8a9296,{metal:.6,rough:.3}),x*1.98,y,.312)); });
  c.put(box(.022,.18,.03,0xa3a8a4,{rough:.3,metal:.6}),.045,.86,.328); c.put(box(1.04,.05,.64,0x2f262a,{rough:.6,metal:.2}),0,1.725,0);
}

/* ---------- 感染性廢棄物桶 ----------
   黃桶、兩道箍、黑蓋與束環，正面貼生物危害標誌。標誌是幾何不是貼圖，才能跟其他陳設合併在一起。 */
const lathe=(key,pts,seg)=>geo(key,()=>new THREE.LatheGeometry(pts.map(q=>new THREE.Vector2(...q)),seg||16));
function bioMark(g,y,z,r){                                     // 三個開口朝外的環，加上中間一個小環
  const ink=0x16191a, ring=(q,t,arc)=>new THREE.Mesh(geo(`bio${q}|${t}|${arc}`,()=>new THREE.TorusGeometry(q,t,4,16,arc).scale(1,1,.35)),stdMat(ink,.8));
  g.put(box(r*3.5,r*3.5,.006,0xe2b93a,{rough:.7}),0,y,z);
  for (let i=0;i<3;i++){ const a=Math.PI/2+i*Math.PI*2/3; g.put(ring(r*.56,r*.15,4.7),Math.cos(a)*r*.70,y-r*.10+Math.sin(a)*r*.70,z+.005,[0,0,a+(Math.PI*2-4.7)/2]); }
  g.put(ring(r*.40,r*.09,Math.PI*2),0,y-r*.10,z+.005);
}
function wasteDrum(x,z,ry){
  const g=holder(x,z,ry), P=lathe('drum',[[0,.01],[.262,.01],[.272,.03],[.272,.22],[.286,.235],[.286,.255],[.272,.27],[.272,.46],[.286,.475],[.286,.495],[.272,.51],[.272,.70],[.26,.71]],18);
  g.put(softMesh(P,0xb8952a,.6),0,0,0);
  g.put(softMesh(lathe('drumlid',[[.291,.685],[.297,.70],[.297,.725],[.286,.74],[.20,.752],[.19,.744],[0,.744]],18),0x2b3236,.55),0,0,0);
  g.put(box(.05,.05,.03,0x8a9290,{rough:.4,metal:.5}),.29,.712,.05);                                     // 束環的扣
  bioMark(g,.365,.284,.062);
  if (x>-11.5){                                                                                         // 針具收集桶：紅桶、白蓋、投入口、提把
    g.put(softMesh(lathe('pail',[[0,0],[.105,0],[.115,.02],[.140,.27],[.146,.275],[.146,.29]],16),0xb23a30,.5),0,.748,0);
    g.put(softMesh(lathe('paillid',[[.152,.282],[.152,.305],[.140,.318],[.060,.330],[.055,.322],[0,.322]],16),0xd9dcd6,.5),0,.748,0);
    g.put(box(.10,.012,.045,0x1b1f21),0,1.079,0); g.put(box(.12,.09,.006,0xe8e6dc,{rough:.7}),0,.90,.130,[.09,0,0]);
    g.put(new THREE.Mesh(geo('pailbar',()=>new THREE.TorusGeometry(.150,.006,5,14,Math.PI)),stdMat(0xc9ccc6,.4,.3)),0,1.02,0,[.9,0,0]); }
}

/* ---------- 發電機與油桶 ---------- */
function buildGenerator(x,z){
  const g=holder(x,z), fr={rough:.5,metal:.4};
  g.put(box(1.5,.86,.92,0x9a7a2c,{rough:.65,metal:.2}),0,.62,0);
  [-.78,.78].forEach(px=>[-.47,.47].forEach(pz=>g.put(box(.05,1.16,.05,0x2d3235,fr),px,.62,pz)));
  [.10,1.18].forEach(y=>{ [-.47,.47].forEach(pz=>g.put(box(1.61,.05,.05,0x2d3235,fr),0,y,pz)); [-.78,.78].forEach(px=>g.put(box(.05,.05,.99,0x2d3235,fr),px,y,0)); });
  for (let i=0;i<6;i++) g.put(box(.52,.03,.012,0x2a2417),-.38,.40+i*.075,.466);                 // 散熱百葉
  g.put(box(.44,.38,.015,0x23292c,{rough:.5}),.40,.72,.467); [0,1].forEach(i=>g.put(rod(.055,.012,0xc9cdc6,{seg:14}),.30+i*.19,.80,.480,[Math.PI/2,0,0]));
  [0,1,2].forEach(i=>g.put(rod(.018,.02,[0xb8403a,0x4f9268,0xd9a521][i],{seg:8}),.28+i*.10,.62,.482,[Math.PI/2,0,0]));
  g.put(rod(.055,.10,0x23292c),.45,1.08,0); g.put(softMesh(softGeo(.86,.22,.60,5,12,5),0x7c6224,.6,.2),-.15,1.12,0);           // 油箱
  g.put(rod(.045,2.0,0x5a5f5e,{metal:.4}),-.70,2.10,-.30); g.put(rod(.075,.42,0x4a4f4e,{metal:.4}),-.70,1.24,-.30);            // 排氣管接到天花板
  [[1.15,.30,0xa8463a],[1.42,.12,0xa8463a],[1.20,-.12,0x4a6a4a]].forEach(([px,pz,c],i)=>{                                    // 油桶
    g.put(softMesh(softGeo(.17,.36,.30,5,12,5),c,.55),px,.18,pz,[0,i*.4,0]); g.put(box(.03,.04,.16,c,{rough:.55}),px,.385,pz,[0,i*.4,0]); g.put(rod(.022,.05,0x22262a),px+.03,.375,pz+.10); });
}

/* ---------- 沒開走的那台車 ---------- */
function buildCar(x,z,ry){
  const g=holder(x,z,ry), side=(pts,w,c,r,mt)=>{ const s=new THREE.Shape(); pts.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));
    const e=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:w-.10,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:2,steps:1}).translate(0,0,-(w-.10)/2),stdMat(c,r,mt)); e.castShadow=e.receiveShadow=true; return e; };
  const P=0x4a5a66;
  g.put(side([[-2.02,.34],[-2.05,.62],[-1.96,.86],[-1.30,.92],[1.20,.92],[1.92,.80],[2.06,.60],[2.04,.32]],1.72,P,.35,.35),0,0,0);
  g.put(side([[-1.42,.90],[-.98,1.36],[.52,1.38],[1.14,.90]],1.48,0x10161a,.15,.3),0,0,0);                       // 車窗：深色一整塊，比車頂略寬
  g.put(side([[-1.00,1.36],[-.90,1.42],[.46,1.44],[.56,1.38]],1.46,P,.35,.35),0,0,0);
  [-.22].forEach(px=>g.put(box(.07,.46,1.60,P,{rough:.35,metal:.35}),px,1.13,0));
  [[-1.28,.80],[1.28,.80],[-1.28,-.80],[1.28,-.80]].forEach(([px,pz])=>{ g.put(rod(.32,.20,0x14181a,{seg:18,rough:.9}),px,.32,pz,[Math.PI/2,0,0]); g.put(rod(.19,.21,0x8a9296,{seg:12,rough:.35,metal:.6}),px,.32,pz,[Math.PI/2,0,0]); });
  [-.58,.58].forEach(pz=>{ g.put(box(.04,.13,.30,0xc9d0cc,{rough:.2}),2.07,.66,pz); g.put(box(.04,.12,.30,0x7a2a26,{rough:.3}),-2.07,.72,pz); });
  g.put(box(.03,.12,.36,0xd6d9d2,{rough:.6}),2.10,.45,0); [-.79,.79].forEach(pz=>g.put(box(.16,.02,.02,0x22282b),-.62,.80,pz*1.10));
  g.put(softMesh(blanketGeo(1.3,.9,.05,1),0x6a6450,.97),1.45,.90,0,[0,Math.PI/2,0]);                               // 引擎蓋上晾著一條毯子
}

/* ---------- 車道口 ----------
   所有人都是從這裡進來的。北牆原本是整片封死的，車道、布條、箭頭全部畫在牆後面，巡邏的人直接穿牆進來。
   現在牆上真的有一個口：捲門收在上面，外面是車道、沙包擋牆、一台救護車，再過去是往上的坡道和外面的天光。
   天光跟著時間走：早上灰藍、傍晚橘、天黑之後只剩坡道上那盞燈。 */
const GATE={x:1.3, w:3.2, h:2.5, z:-9.7};
/** 漸層貼片：黑底加法混合，v=1 那一端最亮。sides 讓左右兩側也收掉 */
const spillTex=()=>canvasTex(64,64,c=>{ const g=c.createLinearGradient(0,0,0,64); g.addColorStop(0,'#fff'); g.addColorStop(.45,'#6a6a6a'); g.addColorStop(1,'#000'); c.fillStyle=g; c.fillRect(0,0,64,64);
  const s=c.createLinearGradient(0,0,64,0); s.addColorStop(0,'rgba(0,0,0,1)'); s.addColorStop(.22,'rgba(0,0,0,0)'); s.addColorStop(.78,'rgba(0,0,0,0)'); s.addColorStop(1,'rgba(0,0,0,1)'); c.fillStyle=s; c.fillRect(0,0,64,64); });
/** 樓上：這裡是地下二樓，牆頂以上看得到 B1 停車場的剖面——樓板、柱子、蒙塵的車、塌了一角的樓板漏下來的光。
    一張貼圖繞四面牆，只畫朝裡的那一面；越往上越淡，融進背景。 */
function buildUpper(small){
  const W=2048, H=256, k=small?.5:1, c=document.createElement('canvas'), x=c.getContext('2d'); c.width=W*k; c.height=H*k; x.scale(k,k);
  const M1=W/27, up=m=>H-m*M1, box2=(px,y,w,h,f)=>{ x.fillStyle=f; x.fillRect(px*M1,up(y+h),w*M1,h*M1); };       // 單位是公尺，y 從樓板底往上
  const rr=mulberry(27), wall=x.createLinearGradient(0,H,0,0); [[0,'#1b2529'],[.45,'#141d21'],[1,'#0b1114']].forEach(([t,f])=>wall.addColorStop(t,f));
  x.fillStyle=wall; x.fillRect(0,0,W,H); box2(0,1.35,27,.10,'#22362f'); box2(0,.42,27,.93,'#18231f');
  for (let i=0;i<220;i++){ x.fillStyle=`rgba(${rr()<.5?'0,0,0':'120,140,146'},${.02+rr()*.05})`; x.fillRect(rr()*W,rr()*H,6+rr()*60,1+rr()*5); }      // 水漬與刮痕
  const car=(cx,cover)=>{ const X=v=>(cx+v)*M1, Y=v=>up(.42+v); x.beginPath();                                                                        // 側面輪廓：車頭、擋風玻璃、車頂、車尾
    x.moveTo(X(-2.15),Y(.32)); x.lineTo(X(-2.2),Y(.72)); x.quadraticCurveTo(X(-1.7),Y(.92),X(-1.15),Y(.95)); x.quadraticCurveTo(X(-.7),Y(1.42),X(-.2),Y(1.46));
    x.quadraticCurveTo(X(.75),Y(1.48),X(1.25),Y(1.02)); x.lineTo(X(2.1),Y(.92)); x.lineTo(X(2.15),Y(.32)); x.closePath(); x.fillStyle=cover?'#3a4144':'#263238'; x.fill();
    x.strokeStyle='rgba(170,195,200,.22)'; x.lineWidth=1.6; x.stroke();
    if (cover){ x.strokeStyle='rgba(0,0,0,.35)'; for (let i=-4;i<5;i++){ x.beginPath(); x.moveTo(X(i*.42),Y(1.2-Math.abs(i)*.09)); x.lineTo(X(i*.47),Y(.3)); x.stroke(); } return; }
    x.fillStyle='#0c1316'; x.beginPath(); x.moveTo(X(-1.0),Y(.97)); x.lineTo(X(-.62),Y(1.33)); x.lineTo(X(.1),Y(1.37)); x.lineTo(X(.1),Y(.97)); x.closePath(); x.fill();
    x.beginPath(); x.moveTo(X(.2),Y(.97)); x.lineTo(X(.2),Y(1.37)); x.lineTo(X(.62),Y(1.33)); x.lineTo(X(1.08),Y(.99)); x.closePath(); x.fill();
    [-1.35,1.3].forEach(q=>{ x.fillStyle='#070b0d'; x.beginPath(); x.arc(X(q),Y(.32),.34*M1,0,7); x.fill(); x.fillStyle='#39464b'; x.beginPath(); x.arc(X(q),Y(.32),.15*M1,0,7); x.fill(); }); };
  car(3.0,false); car(8.6,true); car(20.2,false); car(25.0,true);
  // 塌下來的一角：斜掉的樓板、碎塊、露出來的鋼筋，後面漏進冷光
  { const g=x.createLinearGradient(14.6*M1,0,12.6*M1,H); g.addColorStop(0,'rgba(150,185,205,.42)'); g.addColorStop(1,'rgba(150,185,205,0)'); x.fillStyle=g;
    x.beginPath(); x.moveTo(14.0*M1,0); x.lineTo(15.7*M1,0); x.lineTo(14.9*M1,H); x.lineTo(11.4*M1,H); x.closePath(); x.fill();
    x.fillStyle='#2b363b'; x.beginPath(); x.moveTo(15.4*M1,0); x.lineTo(16.2*M1,0); x.lineTo(14.0*M1,up(.42)); x.lineTo(13.2*M1,up(.5)); x.closePath(); x.fill();
    x.strokeStyle='#4a3a30'; x.lineWidth=1.5; for (let i=0;i<6;i++){ const a=13.3+i*.42; x.beginPath(); x.moveTo(a*M1,up(.6+i*.42)); x.quadraticCurveTo((a-.3)*M1,up(.9+i*.45),(a-.42)*M1,up(.7+i*.5+rr()*.3)); x.stroke(); }
    for (let i=0;i<46;i++){ const a=11.9+rr()*3.6, q=.10+rr()*.30, y=.42+Math.max(0,.75-Math.abs(a-13.6)*.55)*rr(); x.fillStyle=['#2f3b40','#222c30','#3a474c'][i%3]; x.beginPath(); x.moveTo(a*M1,up(y)); x.lineTo((a+q)*M1,up(y+q*.2)); x.lineTo((a+q*.8)*M1,up(y+q*.8)); x.lineTo((a+q*.2)*M1,up(y+q*.7)); x.closePath(); x.fill(); } }
  for (let i=0;i<5;i++){ const px=.2+i*5.4; box2(px,.42,.62,3,'#202b30'); box2(px,.42,.10,3,'#2c393e'); for (let q=0;q<5;q++) box2(px,.42+q*.2,.62,.1,q%2?'#191d1c':'#6b5c1f'); }
  box2(0,0,27,.42,'#2a353a'); box2(0,.37,27,.05,'#3d4b51');                                   // 樓板斷面
  for (let i=0;i<120;i++) box2(rr()*27,rr()*.34,.03+rr()*.09,.02+rr()*.05,rr()<.5?'#212a2e':'#36444a');
  x.globalCompositeOperation='destination-in'; { const g=x.createLinearGradient(0,H,0,0); [[0,1],[.30,.95],[.62,.45],[1,0]].forEach(([t,a])=>g.addColorStop(t,`rgba(0,0,0,${a})`)); x.fillStyle=g; x.fillRect(0,0,W,H); }
  const t=new THREE.CanvasTexture(c); t.encoding=THREE.sRGBEncoding; t.wrapS=THREE.RepeatWrapping; t.anisotropy=4;
  M.upper=new THREE.MeshBasicMaterial({map:t,color:0x8d959a,transparent:true,depthWrite:false,fog:false,toneMapped:false});
  const hh=H/M1, put=(len,px,pz,ry,u0)=>{ const g=new THREE.PlaneGeometry(len,hh), uv=g.attributes.uv; for (let i=0;i<uv.count;i++) uv.setX(i,u0+uv.getX(i)*len/27);
    const o=new THREE.Mesh(g,M.upper); o.position.set(px,3.4+hh/2,pz); o.rotation.y=ry; o.renderOrder=-5; scene.add(o); };
  put(27.5,0,GATE.z-.24,0,0); put(27.5,0,6.94,Math.PI,.35); put(17.5,-13.74,-1.5,Math.PI/2,.62); put(17.5,13.74,-1.5,-Math.PI/2,.12);
}
function buildEntrance(small){
  const {x,w,h,z}=GATE, L=x-w/2, R=x+w/2, m={rough:.55,metal:.4};
  // 門框、軌道、收起來的捲門
  [L+.05,R-.05].forEach(px=>{ const f=box(.10,h,.56,0x39444a,m); f.position.set(px,h/2,z); scene.add(f);
    const y=box(.12,1.0,.58,0xb89a2c,{rough:.7}); y.position.set(px,.5,z); scene.add(y); [.18,.52,.86].forEach(q=>{ const k=box(.125,.13,.585,0x1a1d1e,{rough:.8}); k.position.set(px,q,z); scene.add(k); }); });
  { const b=box(w+.3,.42,.40,0x2d363a,m); b.position.set(x,h+.10,z-.45); scene.add(b);
    for (let i=0;i<4;i++){ const s=box(w-.2,.085,.035,i%2?0x515d61:0x465156,m); s.position.set(x,h-.05-i*.09,z-.20); scene.add(s); }
    const e=box(w-.2,.05,.06,0x22292c,m); e.position.set(x,h-.41,z-.20); scene.add(e); }
  // 門外：引道的側牆、後牆，再過去是坡道
  const con=(px,py,pz,a,b,c,ry)=>{ const o=box(a,b,c,0x232b2f,{rough:1}); o.position.set(px,py,pz); if (ry) o.rotation.x=ry; o.receiveShadow=true; scene.add(o); return o; };
  con(-3.6,1.3,-13,.4,2.6,6.2); con(10.6,1.3,-13,.4,2.6,6.2); con(-2.05,1.3,-16.1,3.3,2.6,.4); con(9.15,1.3,-16.1,3.1,2.6,.4);
  con(3.6,.80,-19.3,8.2,.2,6.8,.262); [-.5,7.7].forEach(px=>con(px,1.5,-19.3,.3,3.0,6.6));
  [-1,0,1].forEach(i=>{ const o=box(8.0,.02,.12,0x3b454a,{rough:1}); o.position.set(3.6,.93-i*.44,-19.3+i*1.7); o.rotation.x=.262; scene.add(o); });      // 防滑條
  { const lid=new THREE.Mesh(new THREE.PlaneGeometry(70,9),new THREE.MeshBasicMaterial({fog:false,toneMapped:false,transparent:true})); M.lid=lid.material.color.setRGB(.0018,.0024,.0030);   // 頭上是樓板，跟背景同色：從室內高處的鏡頭看不到外面；單面，站在車道上往裡看不會被擋住
    lid.position.set(0,7.1,-15.9); lid.renderOrder=-6; scene.add(lid);
    const back=lid.clone(); back.position.set(0,7.9,GATE.z-.27); scene.add(back); }                                                      // 樓上那一層是半透明的，後面不能透出門外的地
  buildUpper(small);
  // 天光：坡道頂端的一片天、順著坡道與引道灑下來、從門口照進檢傷區
  const T=spillTex(), mk=op=>new THREE.MeshBasicMaterial({map:T,transparent:true,opacity:op,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
  M.day={fire:new THREE.MeshBasicMaterial({map:fireTex(),transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}), sky:new THREE.MeshBasicMaterial({map:skyTex(),color:0xffffff,transparent:true,fog:false}), out:mk(.5), inn:mk(.4), k:-1};
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(8.4,3.4),M.day.sky); sky.position.set(3.6,2.9,-22.4); scene.add(sky);
  { const f=new THREE.Mesh(sky.geometry,M.day.fire); f.position.set(3.6,2.9,-22.38); scene.add(f); }
  const lay=(px,py,pz,a,b,mat,tilt)=>{ const o=new THREE.Mesh(new THREE.PlaneGeometry(a,b),mat); o.rotation.x=-Math.PI/2+(tilt||0); o.position.set(px,py,pz); o.renderOrder=2; scene.add(o); return o; };
  lay(3.6,.92,-19.3,8.0,6.6,M.day.out,.262); lay(3.6,.035,-13.1,11,6.2,M.day.out);
  { const q=new THREE.Shape(); q.moveTo(-w*.44,0); q.lineTo(w*.44,0); q.lineTo(w*.80,-4.4); q.lineTo(-w*.80,-4.4);                                   // 照進來的那一塊：越往裡越寬、越淡
    const g=new THREE.ShapeGeometry(q), p=g.attributes.position, uv=g.attributes.uv;
    for (let i=0;i<p.count;i++) uv.setXY(i,.5+p.getX(i)/(w*1.6),1+p.getY(i)/4.4);
    const o=new THREE.Mesh(g,M.day.inn); o.rotation.x=-Math.PI/2; o.position.set(x,.034,z+.25); o.renderOrder=2; scene.add(o); }
  buildAmbulance(7.5,-13.0,-Math.PI/2); buildOutside();
  // 牌子：門內是出口，門外是急救站
  const sign=(t,bg,fg,a,b,px,py,pz,ry)=>{ const o=new THREE.Mesh(new THREE.PlaneGeometry(a,b),new THREE.MeshBasicMaterial({map:textTex(t,bg,fg),transparent:true})); o.position.set(px,py,pz); o.rotation.y=ry; scene.add(o); };
  sign('車道口　出口','#0f1518','#7fbf8f',1.3,.34,x,2.72,z+.48,0); sign('急救站　FIRST AID','#5c1f1a','#f0dcc4',3.6,.5,x,3.05,z-.27,Math.PI);
  if (!small) [[-2.4,-15.3,.5],[-2.9,-14.6,.42]].forEach(([px,pz,q])=>carton(q,q*.8,q*.9,0x8a7a5e,px,pz,fxRnd(-.5,.5)));
}
/** 坡道頂端那一片天：靠近地面最亮、雲一條一條的、樓房的剪影、兩道煙。只有明暗，顏色由 stepDaylight 染上去。
    fire 是另外一張：天黑之後遠處燒著的地方，加法混合。看得到的只有坡道上緣（v .12）往上一小條，東西都要畫在低處 */
const skyline0=()=>{ const r=mulberry(119), L=[]; for (let x=-4;x<260;){ const w=9+r()*17; L.push([x,w,.17+r()*.13,r()]); x+=w+(r()<.3?r()*9:0); } return L; };
const skyTex=()=>canvasTex(256,128,c=>{ const Y=v=>128-v*128, g=c.createLinearGradient(0,128,0,0), r=mulberry(7);
  [[0,'#fff'],[.16,'#fff'],[.34,'#c4c4c4'],[.7,'#8a8a8a'],[1,'#6a6a6a']].forEach(([t,f])=>g.addColorStop(t,f)); c.fillStyle=g; c.fillRect(0,0,256,128);
  for (let i=0;i<26;i++){ c.fillStyle=`rgba(${i%3?'60,60,60':'255,255,255'},${.05+r()*.09})`; c.beginPath(); c.ellipse(r()*256,Y(.2+r()*.6),18+r()*46,1.2+r()*3.4,0,0,7); c.fill(); }
  ({rural:[[214,.45]],town:[[62,1],[176,.7]],city:[[30,.7],[120,.9],[205,.8]],front:[[28,1.7],[84,1.3],[146,1.9],[216,1.5]]})[OUT].forEach(([x,k])=>{ for (let i=0;i<30;i++){ const t=i/30; c.fillStyle=`rgba(38,38,38,${.20*k*(1-t*.75)})`; c.beginPath(); c.arc(x+t*t*44+Math.sin(i*1.7)*2.4,Y(.16+t*.62),2+t*11,0,7); c.fill(); } });
  if (OUT!=='town'){ SKY[OUT](c,Y); return; }
  skyline0().forEach(([x,w,h,q])=>{ c.fillStyle=q<.5?'#262626':'#343434'; c.fillRect(x,Y(h),w,128); if (q>.35) c.fillRect(x+w*.2,Y(h+.028),w*.24,5); if (q>.75){ c.fillRect(x+w*.7,Y(h+.06),1,9); } }); });
const fireTex=()=>canvasTex(256,128,c=>{ const Y=v=>128-v*128; c.fillStyle='#000'; c.fillRect(0,0,256,128);
  ({rural:[[214,18,.5]],town:[[62,46,1],[176,30,.7]],city:[[30,30,.7],[120,40,1],[205,34,.8]],front:[[28,50,1.3],[84,40,1.1],[146,60,1.5],[216,46,1.3]]})[OUT].forEach(([x,q,k])=>{ const g=c.createRadialGradient(x,Y(.17),0,x,Y(.17),q); g.addColorStop(0,`rgba(255,150,60,${.62*k})`); g.addColorStop(.35,`rgba(190,70,24,${.42*k})`); g.addColorStop(1,'rgba(90,20,0,0)'); c.fillStyle=g; c.fillRect(0,0,256,128); });
  if (OUT!=='town'){ SKY[OUT](c,Y,'#000'); return; }
  c.fillStyle='#000'; skyline0().forEach(([x,w,h])=>c.fillRect(x,Y(h),w,128)); });
/* 別的地點看出去的樣子。dark：畫火光那一張時，前面的東西要全黑 */
let OUT='town';
const SKY={
  // 城郊：兩層丘陵、幾間農舍、樹和電線桿
  rural(c,Y,dark){
    const hill=(f,base,amp,k)=>{ c.fillStyle=dark||f; c.beginPath(); c.moveTo(0,128); for (let x=0;x<=256;x+=4) c.lineTo(x,Y(base+amp*Math.sin(x/k)+amp*.5*Math.sin(x/(k*.37)+1))); c.lineTo(256,128); c.fill(); };
    hill('#8b8b8b',.32,.045,41); hill('#636363',.225,.03,27); hill('#3a3a3a',.165,.012,19); const r=mulberry(31), f=dark||'#232323';
    [[34,13],[118,16],[186,11]].forEach(([x,w])=>{ c.fillStyle=f; c.fillRect(x,Y(.215),w,9); c.beginPath(); c.moveTo(x-2,Y(.215)); c.lineTo(x+w/2,Y(.262)); c.lineTo(x+w+2,Y(.215)); c.fill(); });
    for (let i=0;i<22;i++){ const x=r()*256, h=2+r()*3.4; c.fillStyle=f; c.beginPath(); c.arc(x,Y(.178)-h*.5,h,0,7); c.fill(); }
    c.strokeStyle=f; c.lineWidth=1; let px=null; for (let x=12;x<256;x+=46){ c.fillStyle=f; c.fillRect(x,Y(.335),1.4,26); c.fillRect(x-3,Y(.325),7,1); if (px!=null){ c.beginPath(); c.moveTo(px,Y(.325)); c.quadraticCurveTo((px+x)/2,Y(.300),x,Y(.325)); c.stroke(); } px=x; }
  },
  // 城市：兩層高樓、窗格、塔吊
  city(c,Y,dark){
    const r=mulberry(77), row=(f,lo,hi,w0,w1,win)=>{ for (let x=-6;x<258;){ const w=w0+r()*(w1-w0), h=lo+r()*(hi-lo); c.fillStyle=dark||f; c.fillRect(x,Y(h),w,128);
      if (win && !dark){ for (let y=Y(h)+3;y<Y(.13);y+=4) for (let k=x+2;k<x+w-2;k+=3.4){ const q=r(); c.fillStyle=q<.10?'#8f8f8f':q<.5?'#1c1c1c':f; c.fillRect(k,y,1.8,2); } } if (r()<.3){ c.fillStyle=dark||f; c.fillRect(x+w*.4,Y(h+.05),1,7); } x+=w+(win?r()*2:r()*5); } };
    row('#7c7c7c',.32,.50,8,17); row('#303030',.20,.40,12,24,true);
    c.fillStyle=dark||'#4a4a4a'; c.fillRect(150,Y(.52),1.6,50); c.fillRect(134,Y(.505),40,1.4); c.fillRect(136,Y(.505),1,8);
  },
  // 交戰區外圍：打剩半邊的樓、歪掉的電線桿、空的窗洞
  front(c,Y,dark){
    const r=mulberry(53), L=[[-4,30,.26],[34,24,.34],[66,30,.19],[104,22,.30],[132,34,.21],[176,26,.36],[208,20,.17],[232,30,.27]];
    c.fillStyle=dark||'#5a5a5a'; c.beginPath(); c.moveTo(0,128); for (let x=0;x<=256;x+=6) c.lineTo(x,Y(.155+r()*.035)); c.lineTo(256,128); c.fill();
    L.forEach(([x,w,h])=>{ c.fillStyle=dark||'#262626'; c.beginPath(); c.moveTo(x,128); c.lineTo(x,Y(h)); const n=5, lean=r()<.5?1:-1; for (let i=1;i<=n;i++) c.lineTo(x+w*i/n,Y(h-(lean>0?i/n:1-i/n)*h*.42+r()*.05)); c.lineTo(x+w,128); c.fill();
      if (!dark) for (let y=Y(h*.62);y<Y(.13);y+=6) for (let k=x+3;k<x+w-4;k+=6){ if (r()<.7){ c.fillStyle='#9a9a9a'; c.fillRect(k,y,2.4,3); } } });
    c.strokeStyle=dark||'#1e1e1e'; c.lineWidth=1.3; [[60,5],[126,-7],[202,9]].forEach(([x,d])=>{ c.beginPath(); c.moveTo(x,Y(.12)); c.lineTo(x+d,Y(.36)); c.moveTo(x+d-4,Y(.35)); c.lineTo(x+d+4,Y(.34)); c.stroke(); });
    for (let i=0;i<30;i++){ c.fillStyle=dark||'#2e2e2e'; const w=3+r()*8; c.fillRect(r()*256,Y(.125+r()*.03),w,3+r()*4); }
  },
};
/* 車道口外面擺的東西：每個地點一組，烘成一個網格，只顯示選到的那一組。全部靠牆，不擋人走的路 */
function buildOutside(){
  const B=(L,w,h,d,c,x,y,z,ry,rz)=>{ const o=box(w,h,d,c,{rough:.9}); o.position.set(x,y,z); o.rotation.set(0,ry||0,rz||0); L.push(o); return o; };
  const R=(L,r,h,c,x,y,z,rx,rz)=>{ const o=rod(r,h,c,{seg:12,rough:.8}); o.position.set(x,y,z); o.rotation.set(rx||0,0,rz||0); L.push(o); };
  const sets={
    rural(L){      // 農用搬運車、疊起來的菜籃
      const x=-2.0, z=-14.3; B(L,1.5,.09,2.5,0x5b6a48,x,.62,z); [-.72,.72].forEach(q=>B(L,.05,.30,2.5,0x4c5a3c,x+q,.80,z)); B(L,1.4,.6,.55,0xa8562f,x,.88,z+1.5); B(L,.7,.10,.42,0x20262a,x,1.24,z+1.42); R(L,.03,.62,0x20262a,x,1.35,z+1.72,.4); R(L,.17,.03,0x20262a,x,1.63,z+1.60,.5);
      [[-.72,-.8],[.72,-.8],[-.72,1.35],[.72,1.35]].forEach(([a,b])=>R(L,.31,.20,0x14181a,x+a,.31,z+b,0,Math.PI/2));
      [[-.35,.75,-.8],[.35,.75,-.75],[-.3,1.02,-.8],[.3,.75,-.15]].forEach(([a,y,b],i)=>B(L,.58,.25,.42,[0x2f6f8f,0xb8842f,0x2f6f8f,0x7a3b35][i],x+a,y+.04,z+b,i*.06));
      [[9.0,-15.1,0],[9.0,-15.1,1],[9.0,-15.1,2],[8.4,-15.2,0]].forEach(([a,b,k])=>B(L,.56,.24,.40,k%2?0xb8842f:0x2f6f8f,a,.13+k*.25,b,k*.1)); },
    town(){},
    city(L){       // 一排機車、交通錐
      [-15.0,-14.2,-13.4].forEach((z,i)=>{ const c=[0x8a2f2a,0x37506a,0x9aa19c][i], x=-2.5; [-.58,.58].forEach(q=>R(L,.23,.09,0x14181a,x+q,.23,z,Math.PI/2)); B(L,.62,.10,.26,c,x+.06,.34,z); B(L,.62,.34,.28,c,x-.32,.58,z); B(L,.66,.09,.27,0x1c2124,x-.28,.80,z); B(L,.12,.62,.30,c,x+.44,.66,z,0,.25); R(L,.022,.56,0x20262a,x+.38,1.02,z,Math.PI/2); B(L,.10,.12,.16,0xdfe5e0,x+.50,.92,z); });
      [[-.6,-15.0],[0,-15.2],[5.0,-15.3],[8.8,-15.2]].forEach(([x,z])=>{ B(L,.34,.04,.34,0x20262a,x,.02,z); const o=rod(.13,.58,0xd05a28,{top:.03,seg:12,rough:.7}); o.position.set(x,.33,z); L.push(o); const w=rod(.10,.10,0xe8e4d8,{top:.075,seg:12,rough:.7}); w.position.set(x,.36,z); L.push(w); }); },
    front(L){      // 鋼樑拒馬、水泥護欄、碎塊、堆高的沙包
      [[-2.3,-13.0],[-1.2,-14.9]].forEach(([x,z],k)=>[[0,.8],[2.1,.8],[4.2,-.8]].forEach(([ry,rz])=>{ const o=box(.13,1.7,.13,0x6b4a38,{rough:.75,metal:.4}); o.position.set(x,.58,z); o.rotation.set(rz,ry+k,rz*.7); L.push(o); }));
      [[5.0,-15.25],[7.4,-15.3]].forEach(([x,z],i)=>{ B(L,2.1,.28,.62,0x7d827e,x,.14,z,i*.05); B(L,2.1,.62,.30,0x878c88,x,.56,z,i*.05); B(L,.30,.16,.31,0xb89a2c,x-.5,.62,z+.004,i*.05); });
      const r=mulberry(9); for (let i=0;i<26;i++){ const s=.08+r()*.24, side=r()<.6; const o=box(1,1,1,[0x6e726e,0x5c605c,0x7d6a5c][i%3],{rough:1}); o.scale.set(s,s*.7,s*.9); o.position.set(side?-3.2+r()*2.2:8.6+r()*1.5,s*.3,-12.2-r()*3.4); o.rotation.set(r()*3,r()*3,r()*3); L.push(o); }
      for (let row=0;row<5;row++) for (let i=0;i<4-(row>3?1:0);i++){ const o=new THREE.Mesh(geo('sbag',()=>softGeo(.57,.19,.34,4,10,4)),stdMat([0x7a6e55,0x6e6450,0x847659,0x6a604c][(i+row)%4],.98)); o.position.set(-3.15,.09+row*.17,-11.6-i*.56-(row%2)*.28); o.rotation.y=Math.PI/2; L.push(o); } },
  };
  M.outside={};
  for (const k in sets){ const L=[]; sets[k](L); if (!L.length) continue; L.forEach(o=>o.updateMatrixWorld(true));
    const m=new THREE.Mesh(bakeGeo(L,o=>o.matrixWorld,false,true),bakedShader(new THREE.MeshStandardMaterial({vertexColors:true}))); m.receiveShadow=true; m.castShadow=true; m.visible=false; m.userData.nav=0; scene.add(m); M.outside[k]=m; }
}
/** 換成現在選的地點看出去的樣子 */
function dressOutside(){
  if (!renderer || !M.day) return;
  for (const k in M.outside) M.outside[k].visible=k===me().place;
  if (OUT!==me().place){ OUT=me().place; [[M.day.sky,skyTex],[M.day.fire,fireTex]].forEach(([m,f])=>{ m.map.dispose(); m.map=f(); m.needsUpdate=true; }); M.day.k=-1; }
  renderer.shadowMap.needsUpdate=true;
}
/** 天光的顏色跟著遊戲裡的時間走。變了才寫進材質 */
function stepDaylight(){
  const D=M.day; if (!D) return;
  if (M.farFlash>0){ M.farFlash=Math.max(0,M.farFlash-.03); D.k=-1; }                      // 遠處的砲擊：天邊亮一下
  const h=8+S.t/60, haze=M.haze||0, k=Math.round(h*30)+Math.round(haze*50)*1e4; if (k===D.k) return; D.k=k;
  const dim=1-haze*.8;                          // 打擊之後煙塵很濃，外面的光透不太進來
  const stops=[[8,.62,.72,.80,.75],[11,.80,.86,.88,1],[15.5,.82,.82,.76,.95],[17.3,.92,.50,.20,.80],[18.4,.42,.24,.30,.45],[19.3,.10,.14,.22,.18],[24,.08,.11,.18,.14]];
  let i=0; while (i<stops.length-2 && stops[i+1][0]<h) i++;
  const a=stops[i], b=stops[i+1], f=Math.max(0,Math.min(1,(h-a[0])/(b[0]-a[0]))), v=j=>a[j]+(b[j]-a[j])*f;
  D.fire.opacity=Math.min(1,Math.max(OUT==='front'?.22:0,.62-v(4))*1.5*dim+(M.farFlash||0)*(CALM?.2:.8));                  // 天越黑，遠處的火光越看得出來
  { const q=.52*v(4)*dim; D.sky.color.setRGB(v(1)*q,v(2)*q,v(3)*q); }
  D.out.color.setRGB(v(1),v(2),v(3)); D.inn.color.copy(D.out.color); D.out.opacity=.42*v(4)*dim; D.inn.opacity=.30*v(4)*dim;
}
function buildAmbulance(x,z,ry){
  const g=holder(x,z,ry), W=0xc3c9c6, m={rough:.35,metal:.2};
  const side=(pts,w,c,r,mt)=>{ const s=new THREE.Shape(); pts.forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));
    const e=new THREE.Mesh(new THREE.ExtrudeGeometry(s,{depth:w-.10,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:2,steps:1}).translate(0,0,-(w-.10)/2),stdMat(c,r,mt)); e.castShadow=e.receiveShadow=true; return e; };
  g.put(side([[-2.30,.38],[-2.30,2.20],[-2.10,2.32],[.98,2.32],[1.22,2.16],[1.82,1.18],[2.42,1.02],[2.50,.80],[2.48,.38]],1.86,W,.35,.15),0,0,0);
  g.put(side([[1.10,1.24],[1.24,2.00],[1.32,2.00],[1.78,1.20]],1.72,0x10161a,.15,.3),.05,.02,0);                                                          // 擋風玻璃
  [-1,1].forEach(q=>{ g.put(box(.62,.52,.02,0x10161a,{rough:.15,metal:.3}),.72,1.62,q*.935); g.put(box(.90,.46,.02,0x1c2529,{rough:.2,metal:.3}),-1.0,1.74,q*.935);
    g.put(box(4.28,.17,.015,0xb0352c,{rough:.5}),-.16,1.02,q*.936); g.put(box(4.02,.045,.015,0xb0352c,{rough:.5}),-.29,1.18,q*.936); g.put(box(.02,1.7,.012,0x8f9896),.22,1.30,q*.937);
    const t=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.30),new THREE.MeshStandardMaterial({map:textTex('救護車　119','#c3c9c6','#a02c24'),roughness:.5})); g.put(t,-1.0,.78,q*.945,[0,q>0?0:Math.PI,0]); });
  // 車尾：兩扇門、窗、把手、紅色尾燈
  [-.46,.46].forEach(q=>{ g.put(box(.02,1.72,.88,0xb9c0bd,m),-2.345,1.30,q); g.put(box(.02,.46,.62,0x1c2529,{rough:.2,metal:.3}),-2.36,1.78,q); g.put(box(.03,.16,.04,0x39444a),-2.37,1.12,q*.16); g.put(box(.03,.26,.10,0x8a2620,{rough:.3,emissive:0x3a0c0a}),-2.35,.72,q*1.86); });
  g.put(box(.30,.10,1.70,0x2a3236,{rough:.8}),-2.42,.42,0); g.put(box(.12,.20,1.80,0x2a3236,{rough:.8}),2.50,.48,0);
  [-.62,.62].forEach(q=>g.put(box(.04,.16,.30,0xdfe5e0,{rough:.2}),2.52,.84,q));
  [[-1.42,.82],[1.52,.82],[-1.42,-.82],[1.52,-.82]].forEach(([a,b])=>{ g.put(rod(.36,.22,0x14181a,{seg:18,rough:.9}),a,.36,b,[Math.PI/2,0,0]); g.put(rod(.20,.23,0x8a9296,{seg:12,rough:.35,metal:.6}),a,.36,b,[Math.PI/2,0,0]); });
  [-1.42,1.52].forEach(a=>[-1,1].forEach(q=>{ const r=new THREE.Mesh(geo('arch',()=>new THREE.CircleGeometry(.46,24,0,Math.PI)),stdMat(0x1a2023,.9)); g.put(r,a,.36,q*.934,[0,q>0?0:Math.PI,0]); }));   // 輪拱
  [-1,1].forEach(q=>{ g.put(box(.05,.04,.22,0x2a3236),1.30,1.34,q*1.02); g.put(box(.07,.30,.17,0x2a3236,{rough:.6}),1.30,1.46,q*1.12); g.put(box(.012,.24,.13,0x9fb0b4,{rough:.1,metal:.8}),1.26,1.46,q*1.12); });      // 後照鏡
  // 車頂的警示燈：慢慢一亮一暗
  M.siren=new THREE.MeshBasicMaterial({color:0xff4a3a,transparent:true}); g.put(new THREE.Mesh(new THREE.BoxGeometry(.24,.13,1.30),M.siren),1.02,2.46,0); g.put(box(.34,.05,1.40,0x2a3236),1.02,2.38,0);
  // 警示燈照在地上的紅光：跟著燈一亮一暗
  M.sirenGlow=new THREE.MeshBasicMaterial({map:poolTex(),color:0xff3a28,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
  const gl=new THREE.Mesh(new THREE.PlaneGeometry(9,9),M.sirenGlow); gl.rotation.x=-Math.PI/2; gl.position.set(x,.036,z); gl.renderOrder=2; gl.userData.nav=0; scene.add(gl);
  aoDecal(x,z,2.8,5.6);
}

/* ---------- 隔離帳篷 ----------
   一個半透明的罩子，正面有一道掀開的門簾：人從那裡進出，不會從布上穿過去。 */
const TENT={x:5.5,z:-6.5,s:4.4,h:2.2,d0:4.75,d1:5.95};
function isoTent(){
  const {x,z,s,h,d0,d1}=TENT, f=z+s/2, pole={rough:.4,metal:.5};
  const skin=new THREE.Mesh(new THREE.BoxGeometry(s,h,s),new THREE.MeshStandardMaterial({color:0xb9c2bc,roughness:.95,transparent:true,opacity:.20,side:THREE.FrontSide,depthWrite:false}));
  skin.position.set(x,h/2,z); skin.userData.nav=0; scene.add(skin);                                                                                   // 只畫外面那幾面：走進去的時候不會被一片白牆擋住
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>{ const p=rod(.025,h,0x8fa3a6,pole); p.position.set(x+a*s/2,h/2,z+b*s/2); scene.add(p); });
  [[0,-1,s,.04],[0,1,s,.04],[-1,0,.04,s],[1,0,.04,s]].forEach(([a,b,w,d])=>{ const p=box(w,.04,d,0x8fa3a6,pole); p.position.set(x+a*s/2,h,z+b*s/2); scene.add(p); });
  [d0,d1].forEach(px=>{ const p=rod(.018,h-.2,0xc9a24e,pole); p.position.set(px,(h-.2)/2,f+.01); scene.add(p); });                                    // 門框，門簾捲在上面
  { const c=softMesh(softGeo(d1-d0+.1,.16,.16,8,3,8),0xa9b4ae); c.position.set((d0+d1)/2,h-.20,f+.05); scene.add(c);
    const b=box(d1-d0,.02,.55,0x27474d,{rough:.95}); b.position.set((d0+d1)/2,.02,f+.35); scene.add(b); }                                              // 門口的消毒腳踏墊
  // 給人走路用的地圖：四面布都擋路，只有門口過得去
  NAV.extra.push([x-s/2,z-s/2,x-s/2,f],[x+s/2,z-s/2,x+s/2,f],[x-s/2,z-s/2,x+s/2,z-s/2],[x-s/2,f,d0,f],[d1,f,x+s/2,f]);
}

/* ---------- 天花板的日光燈 ----------
   原本燈光是憑空出現的，看不到燈具。每一盞光源的位置吊一支燈管，
   亮度跟著供電走：正常、打擊那一下全黑、緊急照明時燈管是暗的。 */
let BEAMT=null;
/** 光束的漸層：上端亮、往下淡掉 */
const beamTex=()=>BEAMT||(BEAMT=canvasTex(4,64,c=>{ const g=c.createLinearGradient(0,0,0,64); g.addColorStop(0,'#fff'); g.addColorStop(.35,'#777'); g.addColorStop(1,'#000'); c.fillStyle=g; c.fillRect(0,0,4,64); }));
/* 柔和相加：底下越亮加得越少，怎麼疊都不會超過白。直接相加的話，光錐蓋在檯面和白袍上會衝成一片死白 */
const softAdd=()=>({blending:THREE.CustomBlending,blendSrc:THREE.OneMinusDstColorFactor,blendDst:THREE.OneFactor,premultipliedAlpha:true});
const beamMat=(color,op)=>new THREE.MeshBasicMaterial({color,map:beamTex(),transparent:true,opacity:op,...softAdd(),side:THREE.DoubleSide,depthWrite:false,fog:false});
function ceilingLamps(){
  const mk=c=>new THREE.MeshBasicMaterial({color:c,transparent:true}); M.tube=mk(0xdceff2); M.tubeBad=mk(0xdceff2);     // transparent：合併時才會保留自己的材質，之後能改亮度
  M.haloMat=beamMat(0x9fc4cc,.018);
  M.lights.forEach((l,i)=>{ const {x,z}=l.userData.home, g=holder(x,z,i%2?Math.PI/2:0), bad=l===M.flick;
    g.put(box(1.42,.05,.17,0x39444a,{rough:.6,metal:.2}),0,3.33,0); [-.5,.5].forEach(px=>g.put(box(.012,.30,.012,0x4a5458),px,3.5,0));
    [-.045,.045].forEach(pz=>{ const t=new THREE.Mesh(geo('tube',()=>new THREE.CylinderGeometry(.017,.017,1.30,6).rotateZ(Math.PI/2)),bad?M.tubeBad:M.tube); g.put(t,0,3.29,pz); });
    if (!bad){ const c=new THREE.Mesh(geo('halo',()=>new THREE.CylinderGeometry(.55,1.75,3.1,20,1,true)),M.haloMat); g.put(c,0,1.72,0); } });
}
function stepLamps(){
  if (M.siren){ const q=.5+.5*Math.sin(performance.now()/420); M.siren.color.setRGB(.18+.82*q*q,.05+.16*q*q,.04+.12*q*q); M.sirenGlow.opacity=.34*q*q; }
  if (!M.tube) return;
  const mode=M.power.mode, l0=M.lights[0], k=mode==='emg'?.05:Math.min(1.1,l0.intensity/l0.userData.base);
  M.tube.color.setRGB(.10+.80*k,.12+.86*k,.13+.87*k); M.haloMat.opacity=mode==='main'?.018*k:0;
  const b=mode==='emg'?.05:Math.min(1.1,M.flick.intensity/M.flick.userData.base); M.tubeBad.color.setRGB(.10+.80*b,.12+.86*b,.13+.87*b);
}
