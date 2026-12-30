"use strict";
/* 還開著 STILL OPEN — 外面的事在站裡留下的東西
   送到的救援箱堆在庫備區、尋人啟事的牆一天比一天滿、你點頭以後堆起來的沙包、睡在藥局門口的搜救犬。
   只看今天是第幾天、哪些傳聞成真、你選了什麼；只影響畫面，不擋路。 */

const AID_AT=[[-9.35,-.95,.08],[-9.4,-.25,-.12],[-10.1,-.55,.2]], AID_COL={port:0x4f6f86,ship2:0x6f8468,airdrop:0x7a7350,factory:0xa9a294,station:0x86604a,japan:0x9a4a48,runway:0x5a6a86};
/** 到今天為止送到的箱子，最多堆三疊 */
const aidCame = () => S.who?worldPlan().filter(x=>x.ok && x.e.fx.box && x.due<=warDay()).slice(-AID_AT.length).map(x=>x.e.id):[];
const missingN = () => !S.who?0:Math.min(24, Math.max(0,(warDay()-4)*2) + (chose('poster',0)?8:0));
function buildWorld(){
  const put=(L,w,h,d,c,x,y,z,ry,rx)=>{ const o=box(w,h,d,c,{rough:.95}); o.position.set(x,y,z); o.rotation.set(rx||0,ry||0,0); L.push(o); return o; };
  const bake=L=>{ L.forEach(o=>o.updateMatrixWorld(true)); const m=new THREE.Mesh(bakeGeo(L,o=>o.matrixWorld,false,true),bakedShader(new THREE.MeshStandardMaterial({vertexColors:true}))); m.castShadow=m.receiveShadow=true; m.visible=false; m.userData.nav=0; scene.add(m); return m; };
  M.world={aid:null, key:'', put, bake};
  // 沙包：車道口外面封掉一半，一層一層錯開
  { const L=[]; for (let r=0;r<6;r++) for (let i=0;i<4-(r%2);i++){ const o=softMesh(softGeo(.44,.17,.30,4,12,5),[0x8d7f5e,0x9a8a66,0x7f7354][(i+r)%3],.95); o.position.set(GATE.x-GATE.w/2+.30+i*.41+(r%2)*.2,.09+r*.155,GATE.z-.75+(i%2)*.03); o.rotation.y=((i*7+r*3)%5-2)*.05; L.push(o); } M.world.sand=bake(L); }
  // 搜救犬：側躺，頭枕在前腳上
  { const L=[], c=0xa8834f, dk=0x4a3826, x=WINDOW[0]-.1, z=WINDOW[1]+1.75, S1=(w,h,d,e,col,a,b,k,ry)=>{ const o=softMesh(softGeo(w,h,d,e,14,6),col,.95); o.position.set(x+a,b,z+k); o.rotation.y=ry||0; L.push(o); };
    S1(.62,.24,.30,3,c,0,.13,0); S1(.30,.25,.31,3,shadeHex(c,.92),-.20,.135,.01); S1(.22,.17,.18,3,c,.40,.15,.02); S1(.13,.09,.10,3,dk,.53,.12,.02); S1(.05,.05,.05,2,0x14100c,.60,.135,.02);
    [-1,1].forEach(q=>S1(.07,.12,.05,2,dk,.37,.22,.02+q*.085,q*.4)); [[.30,.10,.2],[.30,-.09,-.1]].forEach(([a,k,r])=>S1(.34,.07,.075,3,shadeHex(c,.95),a+.08,.04,k,r)); S1(.26,.075,.09,3,shadeHex(c,.9),-.10,.04,.19,.3);
    S1(.30,.06,.06,2,dk,-.42,.05,.10,.7); put(L,.21,.10,.315,0xc06a2c,.04+x,.215,z); put(L,.05,.105,.32,0xd9d2b0,.04+x,.217,z); put(L,.62+.5,.012,.62,0x55606a,x+.05,.008,z); M.world.dog=bake(L); }
  M.world.wall=new THREE.Mesh(new THREE.PlaneGeometry(2.5,1.25), new THREE.MeshStandardMaterial({transparent:true,roughness:.95,color:0xb4b4ac,depthWrite:false}));
  M.world.wall.position.set(5.9,1.75,6.42); M.world.wall.rotation.y=Math.PI; M.world.wall.receiveShadow=true; M.world.wall.userData.nav=0; scene.add(M.world.wall);
  dressWorld();
}
function dressWorld(){
  const W=M&&M.world; if (!renderer || !W) return;
  const aid=aidCame(), n=missingN(), key=aid.join(); W.sand.visible=chose('sandbag',0); W.dog.visible=!!S.who&&worldPlan().some(x=>x.e.id==='dog'&&(x.due===warDay()||x.due===warDay()-1));
  if (key!==W.key){ W.key=key; if (W.aid){ scene.remove(W.aid); W.aid.geometry.dispose(); W.aid=null; }
    if (aid.length){ const L=[]; aid.forEach((id,i)=>{ const [x,z,ry]=AID_AT[i], c=AID_COL[id]||0x8a7a5e, k=1+(i+id.length)%2;
        W.put(L,.62,.05,.52,0x6f5f45,x,.03,z,ry); for (let r=0;r<k;r++){ const a=ry+(r%2?.06:-.04), y=.23+r*.36; W.put(L,.54,.35,.44,r%2?shadeHex(c,.9):c,x,y,z,a); W.put(L,.545,.05,.445,0xd2cfc2,x,y+.02,z,a); W.put(L,.10,.355,.445,shadeHex(c,.75),x,y,z,a); } });
      W.aid=W.bake(L); W.aid.visible=true; } }
  W.wall.visible=n>0;
  if (n && W.n!==n){ const m=W.wall.material; if (m.map) m.map.dispose(); m.map=missingWall(n); m.needsUpdate=true; W.n=n; }
  renderer.shadowMap.needsUpdate=true;
}
/** 尋人啟事：一張一張手寫的，有的只有輪廓。找到的那幾張會被撕掉一半 */
function missingWall(n){
  return canvasTex(640,320,c=>{ const R=mulberry(0x3a17);
    for (let i=0;i<24;i++){ const x=14+(i%8)*78+R()*8, y=12+Math.floor(i/8)*103+R()*8, a=(R()-.5)*.12, tone=['#d9d5c6','#cdd2cf','#dcd3b2','#d6c6c0'][Math.floor(R()*4)], hair=R(), long=R()<.4, gone=chose('poster',0)&&(i===5||i===14); if (i>=n) continue;
      c.save(); c.translate(x,y); c.rotate(a); c.fillStyle=tone; c.fillRect(0,0,64,gone?34:88); c.fillStyle='rgba(190,170,110,.85)'; c.fillRect(22,-5,20,9);
      if (!gone){ c.fillStyle='#8a3a2e'; c.font='700 12px "Noto Sans TC",sans-serif'; c.fillText(i%3?'尋人':'有看到嗎',6,15); c.fillStyle='#8f8a7c'; c.fillRect(14,20,36,36); c.fillStyle='#d2b49a'; c.beginPath(); c.arc(32,37,9,0,7); c.fill(); c.fillStyle=hair<.25?'#a8a59c':'#2c2622'; c.beginPath(); c.arc(32,34,10,Math.PI,0); c.fill(); if (long){ c.fillRect(22,34,4,14); c.fillRect(38,34,4,14); } c.fillStyle='#4a545a'; c.fillRect(20,49,24,7);
        c.strokeStyle='rgba(40,50,56,.7)'; c.lineWidth=1.6; [64,71,78].forEach((q,k)=>{ c.beginPath(); c.moveTo(8,q); c.lineTo(k===2?38:56,q); c.stroke(); }); }
      c.restore(); } });
}
