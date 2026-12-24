"use strict";
/* 還開著 STILL OPEN — three.js 三維場景 */

/* ---------- 12. 三維場景 ---------- */
let renderer, scene, cam, dust, debrisPts;
const M = {zones:[], lights:[], labels:[], baskets:[], npcs:[]};
const player = {pos:[BENCH[0],BENCH[1]+2.5], yaw:Math.PI, keys:{}, wide:false};
const ROLECOL = {doc:0xe6ece9, nurse:0xa9d3de, rad:0x9fb0dd, lab:0xc3a2dd, psy:0x93d9ae, vol:0x8ba0a0, admin:0xbdb6a4, out:0xd9a06b};
const ROLEKEY = {'醫師':'doc','護理師':'nurse','放射師':'rad','醫檢師':'lab','心理諮商／社工師':'psy','站長':'admin','外部':'out'};

/* ---------- 共用資源 ----------
   原本每個 box() 都新建一份幾何與材質：六百多個網格、四百多份材質。
   顏色與質感相同的東西共用同一份，之後才能把靜態物件合併成少數幾次 draw call。
   會在執行中改顏色的（窗口前的人、調劑檯面、鎖頭）另外拿自己的一份。 */
const GC={}, MC={};
const geo=(k,make)=>GC[k]||(GC[k]=make());
function stdMat(c,r,m,e,ei){
  const k=`${c}|${r}|${m||0}|${e||0}|${ei==null?1:ei}`;
  return MC[k]||(MC[k]=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m||0,
    emissive:e||0,emissiveIntensity:ei==null?1:ei}));
}
function basicMat(c,op,o){
  o=o||{};
  const k=`b${c}|${op}|${o.add?1:0}|${o.dw===false?0:1}|${o.ds?1:0}`;
  return MC[k]||(MC[k]=new THREE.MeshBasicMaterial({color:c,transparent:op<1,opacity:op,
    depthWrite:o.dw!==false, side:o.ds?THREE.DoubleSide:THREE.FrontSide,
    blending:o.add?THREE.AdditiveBlending:THREE.NormalBlending}));
}
/* 畫在 canvas 上的字：開場時網頁字型多半還沒下載完，先畫的會是系統字型。
   每一張都記下怎麼畫，字型到了再重畫一次。貼圖開 mipmap，拉遠時字不會閃爍。 */
const TEXDRAW=[];
function canvasTex(w,h,draw){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  const g=c.getContext('2d'); draw(g);
  const t=new THREE.CanvasTexture(c);
  if (renderer) t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  TEXDRAW.push(()=>{ g.clearRect(0,0,w,h); draw(g); t.needsUpdate=true; });
  return t;
}
function redrawTextOnFonts(){
  if (!document.fonts || !document.fonts.load) return;
  Promise.all(['700 46px "Noto Sans TC"','400 25px "Noto Sans TC"','400 25px "JetBrains Mono"',
    '700 60px "JetBrains Mono"'].map(f=>document.fonts.load(f,'藥局 B2').catch(()=>null)))
    .then(()=>document.fonts.ready)
    .then(()=>{ TEXDRAW.forEach(f=>f()); if (M.fctx) drawFridge(); })
    .catch(()=>{});
}
function labelSprite(text, sub, w){
  const tex=canvasTex(512,128,g=>{
    g.fillStyle='#cfd6d2'; g.font='700 46px "Noto Sans TC",sans-serif';
    g.textAlign='center'; g.textBaseline='middle'; g.fillText(text,256,46);
    if (sub){ g.fillStyle='#6c7a76'; g.font='400 25px "JetBrains Mono",monospace'; g.fillText(sub,256,90); }
  });
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,opacity:.6}));
  sp.scale.set(w||4,(w||4)/4,1); return sp;
}
const TT={};
function textTex(txt,bg,fg){
  const k=txt+'|'+bg+'|'+fg;                   // 同一塊牌子（「領　藥」）只畫一次
  return TT[k]||(TT[k]=canvasTex(256,64,g=>{
    g.fillStyle=bg; g.fillRect(0,0,256,64);
    g.strokeStyle=fg; g.lineWidth=3; g.strokeRect(2,2,252,60);
    g.fillStyle=fg; g.font='700 30px "Noto Sans TC",sans-serif';
    g.textAlign='center'; g.textBaseline='middle'; g.fillText(txt,128,34);
  }));
}
function box(w,h,d,color,o){
  o=o||{};
  const r=o.rough!=null?o.rough:.85;
  const mat = o.own
    ? new THREE.MeshStandardMaterial({color,roughness:r,metalness:o.metal||0,
        emissive:o.emissive||0,emissiveIntensity:o.ei||1})
    : stdMat(color,r,o.metal||0,o.emissive||0,o.ei||1);
  const m=new THREE.Mesh(geo(`B${w}|${h}|${d}`,()=>new THREE.BoxGeometry(w,h,d)), mat);
  m.castShadow=true; m.receiveShadow=true; return m;
}
/* 腳底下一圈軟影子。主燈的陰影貼圖解析度只夠讓人「有影子」，
   站在地上的感覺要靠這一圈：一張共用貼圖、一個平面，幾乎不花成本。 */
let BLOB=null;
function blobMat(){
  if (BLOB) return BLOB;
  const c=document.createElement('canvas'); c.width=c.height=64;
  const g=c.getContext('2d'), gr=g.createRadialGradient(32,32,2,32,32,31);
  gr.addColorStop(0,'rgba(0,0,0,.85)'); gr.addColorStop(.55,'rgba(0,0,0,.4)'); gr.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=gr; g.fillRect(0,0,64,64);
  return BLOB=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,
    opacity:.55,depthWrite:false});
}
/* 水泥地的細紋：一張程序產生的灰階雜訊，乘在原本的地色上。 */
function concreteTex(){
  const N=256, c=document.createElement('canvas'); c.width=c.height=N;
  const g=c.getContext('2d'), im=g.createImageData(N,N), d=im.data;
  const rr=mulberry(0x5eed);
  // 兩層：大塊的不均勻＋細顆粒，平鋪時不能看出接縫，所以大塊那層用可平鋪的值雜訊
  const G=8, grid=[]; for (let i=0;i<G*G;i++) grid.push(rr());
  const at=(x,y)=>grid[((y%G+G)%G)*G+((x%G+G)%G)];
  const sm=t=>t*t*(3-2*t);
  for (let y=0;y<N;y++) for (let x=0;x<N;x++){
    const fx=x/N*G, fy=y/N*G, x0=Math.floor(fx), y0=Math.floor(fy), tx=sm(fx-x0), ty=sm(fy-y0);
    const a=at(x0,y0)+(at(x0+1,y0)-at(x0,y0))*tx, b=at(x0,y0+1)+(at(x0+1,y0+1)-at(x0,y0+1))*tx;
    const v=.80+(a+(b-a)*ty)*.14+(rr()-.5)*.10;
    const k=(y*N+x)*4, q=Math.max(0,Math.min(255,v*255));
    d[k]=d[k+1]=d[k+2]=q; d[k+3]=255;
  }
  g.putImageData(im,0,0);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return t;
}
/* 地面的粗糙度：大部分是乾的粗水泥，有幾塊被鞋子、推車磨亮的地方，
   燈打下來會在那幾塊留下一點反光。值越小越亮（roughnessMap 讀綠色通道）。 */
function roughTex(){
  const N=128, c=document.createElement('canvas'); c.width=c.height=N;
  const g=c.getContext('2d'), im=g.createImageData(N,N), d=im.data, rr=mulberry(0x2ff);
  const G=5, grid=[]; for (let i=0;i<G*G;i++) grid.push(rr());
  const at=(x,y)=>grid[((y%G+G)%G)*G+((x%G+G)%G)], sm=t=>t*t*(3-2*t);
  for (let y=0;y<N;y++) for (let x=0;x<N;x++){
    const fx=x/N*G, fy=y/N*G, x0=Math.floor(fx), y0=Math.floor(fy), tx=sm(fx-x0), ty=sm(fy-y0);
    const a=at(x0,y0)+(at(x0+1,y0)-at(x0,y0))*tx, b=at(x0,y0+1)+(at(x0+1,y0+1)-at(x0,y0+1))*tx;
    const n=a+(b-a)*ty;                                  // 0..1
    const v=n>.62 ? .5+(1-n)*.55 : .86+(rr()-.5)*.08;     // 磨亮的那幾塊約 0.5–0.7
    const k=(y*N+x)*4, q=Math.max(0,Math.min(255,v*255));
    d[k]=d[k+1]=d[k+2]=q; d[k+3]=255;
  }
  g.putImageData(im,0,0);
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t;
}
function mulberry(a){ return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a);
  t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
/** 方塊六個面各自依實際尺寸放大 UV（BoxGeometry 的面順序：±x、±y、±z，每面四個頂點） */
function boxWorldUV(g,w,h,d,scale){
  const uv=g.attributes.uv, F=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
  for (let f=0;f<6;f++) for (let i=0;i<4;i++){ const k=f*4+i;
    uv.setXY(k,uv.getX(k)*F[f][0]/scale,uv.getY(k)*F[f][1]/scale); }
  uv.needsUpdate=true; return g;
}
/* 停車場的柱子：水泥底色，最下面一公尺漆黃黑斜紋，上緣一條白線——
   B2 停車場每根柱子都長這樣。貼圖高度對應整根柱子（3.4 公尺）。 */
function pillarTex(){
  const W=128,H=512,c=document.createElement('canvas'); c.width=W; c.height=H;
  const g=c.getContext('2d'), rr=mulberry(0xb2);
  g.fillStyle='#1c2427'; g.fillRect(0,0,W,H);
  for (let i=0;i<2600;i++){ const v=rr(); g.fillStyle=v<.5?'rgba(0,0,0,.18)':'rgba(120,140,140,.06)';
    g.fillRect(rr()*W,rr()*H,1+rr()*2,1+rr()*2); }
  const band=Math.round(H*0.27), y0=H-band;          // 約 0.9 公尺
  g.save(); g.beginPath(); g.rect(0,y0,W,band); g.clip();
  g.fillStyle='#16191a'; g.fillRect(0,y0,W,band);
  g.fillStyle='#8c7a2a';
  for (let x=-band;x<W+band;x+=44){ g.beginPath(); g.moveTo(x,H); g.lineTo(x+22,H); g.lineTo(x+22+band,y0); g.lineTo(x+band,y0); g.fill(); }
  g.fillStyle='rgba(0,0,0,.35)';                          // 被鞋子、推車磨掉的地方
  for (let i=0;i<900;i++) g.fillRect(rr()*W,H-rr()*rr()*band,1+rr()*3,1);
  g.restore();
  g.fillStyle='#5d6866'; g.fillRect(0,y0-10,W,5);
  const t=new THREE.CanvasTexture(c);
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return t;
}
/* 假的環境光遮蔽：牆腳與重物底下一圈漸層的暗。真的 SSAO 要多一整個後製 pass，
   這個只是幾片地貼，合併後一兩次 draw call。 */
let AOM=null;
function aoMats(){
  if (AOM) return AOM;
  const mk=(w,h,paint)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h;
    paint(c.getContext('2d')); return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),
      transparent:true,depthWrite:false,color:0x000000}); };
  AOM={
    strip: mk(4,64,g=>{ const gr=g.createLinearGradient(0,0,0,64);
      gr.addColorStop(0,'#bfbfbf'); gr.addColorStop(.35,'#474747'); gr.addColorStop(1,'#000');
      g.fillStyle=gr; g.fillRect(0,0,4,64); }),
    pad: mk(64,64,g=>{ const gr=g.createRadialGradient(32,32,4,32,32,32);
      gr.addColorStop(0,'#c8c8c8'); gr.addColorStop(.6,'#5a5a5a'); gr.addColorStop(1,'#000');
      g.fillStyle=gr; g.fillRect(0,0,64,64); }),
  };
  // 灰階當遮蔽量（alphaMap 讀的是綠色通道，不是 alpha）：顏色固定黑，貼圖只提供透明度
  Object.values(AOM).forEach(m=>{ m.alphaMap=m.map; m.map=null; });
  return AOM;
}
/** 地上的一片遮蔽：x,z 中心，w×d，ry 旋轉，kind = 'pad'（四周淡出）或 'strip'（從一邊淡出） */
function aoDecal(x,z,w,d,ry,kind){
  const m=new THREE.Mesh(geo('aoP',()=>new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)), aoMats()[kind||'pad']);
  m.scale.set(w,1,d); m.position.set(x,.029,z); if (ry) m.rotation.y=ry; m.renderOrder=1;
  scene.add(m); return m;
}
/* 假光暈：發光的東西旁邊一張加法混合的貼片。沒有後製 bloom 的條件下，
   這是讓「那是一盞燈」看起來像燈最便宜的方法。 */
let GLOWT=null;
function glowSprite(col,size,op){
  if (!GLOWT){ const c=document.createElement('canvas'); c.width=c.height=64;
    const g=c.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.18,'rgba(255,255,255,.55)');
    gr.addColorStop(.5,'rgba(255,255,255,.12)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr; g.fillRect(0,0,64,64); GLOWT=new THREE.CanvasTexture(c); }
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOWT,color:col,transparent:true,opacity:op,
    blending:THREE.AdditiveBlending,depthWrite:false}));
  sp.scale.set(size,size,1); sp.userData.op=op; scene.add(sp); return sp;
}
/** 把平面的 UV 依實際尺寸放大，所有地面共用一張貼圖時紋理密度一致 */
function worldUV(g,w,h,scale){
  const uv=g.attributes.uv; for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*w/scale,uv.getY(i)*h/scale);
  uv.needsUpdate=true; return g;
}
/** 把一組網格烘成一份幾何：頂點套上 mtx(m)，顏色寫進頂點色。
    顏色取材質原色；glow 時加上自發光的一部分（人身上的臂章、識別條沒有自己的材質了，
    不加會暗掉）。已有頂點色的照抄。 */
const _bv=new THREE.Vector3(), _bn=new THREE.Matrix3(), _bc=new THREE.Color();
function bakeGeo(list, mtx, glow){
  let nv=0, ni=0, hasUV=true;
  list.forEach(m=>{ const g=m.geometry, n=g.attributes.position.count;
    nv+=n; ni+=g.index?g.index.count:n; if (!g.attributes.uv) hasUV=false; });
  const pos=new Float32Array(nv*3), nor=new Float32Array(nv*3), col=new Float32Array(nv*3);
  const uv=hasUV?new Float32Array(nv*2):null, idx=new (nv>65535?Uint32Array:Uint16Array)(ni);
  const hasLife=list.some(m=>m.userData.lifeV), life=hasLife?new Float32Array(nv*4):null;
  let vo=0, io=0;
  list.forEach(m=>{
    const g=m.geometry, P=g.attributes.position, N=g.attributes.normal, U=g.attributes.uv, C=g.attributes.color;
    const M4=mtx(m); _bn.getNormalMatrix(M4);
    const mt=m.material;
    if (!C){ _bc.copy(mt.color);
      if (glow && mt.emissive && mt.emissive.getHex()){ const e=mt.emissive, k=mt.emissiveIntensity*.6;
        _bc.r+=e.r*k; _bc.g+=e.g*k; _bc.b+=e.b*k; } }
    for (let i=0;i<P.count;i++){
      const o=(vo+i)*3;
      _bv.fromBufferAttribute(P,i).applyMatrix4(M4); _bv.toArray(pos,o);
      if (N) _bv.fromBufferAttribute(N,i).applyMatrix3(_bn).normalize(); else _bv.set(0,1,0);
      _bv.toArray(nor,o);
      if (C){ col[o]=C.getX(i); col[o+1]=C.getY(i); col[o+2]=C.getZ(i); }
      else { col[o]=_bc.r; col[o+1]=_bc.g; col[o+2]=_bc.b; }
      if (uv){ uv[(vo+i)*2]=U.getX(i); uv[(vo+i)*2+1]=U.getY(i); }
      if (life && m.userData.lifeV) life.set(m.userData.lifeV,(vo+i)*4);
    }
    if (g.index) for (let i=0;i<g.index.count;i++) idx[io++]=g.index.getX(i)+vo;
    else for (let i=0;i<P.count;i++) idx[io++]=vo+i;
    vo+=P.count;
  });
  const bg=new THREE.BufferGeometry();
  bg.setAttribute('position',new THREE.BufferAttribute(pos,3));
  bg.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  bg.setAttribute('color',new THREE.BufferAttribute(col,3));
  if (uv) bg.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  if (life) bg.setAttribute('life',new THREE.BufferAttribute(life,4));
  bg.setIndex(new THREE.BufferAttribute(idx,1));
  bg.computeBoundingSphere();
  return bg;
}
/* ---------- 人 ----------
   身形：胸、腰、臀有起伏的軀幹（前後比左右薄，像真人而不是圓柱），
   肩膀、上臂袖子、前臂、手、褲管、鞋；頭上有頭髮（看得出臉朝哪邊）、鼻子。
   每個人的體型、髮色、長短髮略有不同。裝備：背心、頭盔、帽子、背包、臂章、白袍下襬。
   正面是 +z（走路時 rotation.y = atan2(dx,dz) 讓 +z 朝前進方向）。
   擺動的四肢是以髖、肩為軸的群組（userData.limbs，由 gait() 驅動）；
   其餘部位烘成一個頂點色網格。窗口前會換顏色的人傳 kit.own，衣服材質另外拿一份。 */
let PMAT=null;
const personMat=()=>PMAT||(PMAT=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7}));
const PG = GC;
const pgeo = geo;
const SKIN=[0xd8c6ab,0xcdb694,0xe0cdb4,0xc2a888];
const HAIR=[0x161311,0x201a16,0x2c231c,0x3b2f26,0x121010,0x6f6a64];
/** 軀幹：一條側面輪廓轉一圈（臀→腰→胸→肩），再把前後壓扁 */
const torsoGeo=lo=>pgeo('torso2'+(lo?'L':''),()=>new THREE.LatheGeometry([
  [.001,-.34],[.215,-.34],[.245,-.26],[.235,-.12],[.212,-.02],[.228,.10],[.252,.20],[.25,.28],[.20,.34],[.10,.37],[.001,.37]
].map(([r,y])=>new THREE.Vector2(r,y)),lo?9:14).scale(1,1,.70));
/** 把一個群組裡（除了 skip 之外）的網格烘成一個，留在原位 */
function bakeChildren(grp, skip){
  const list=grp.children.filter(o=>o.isMesh && !skip.has(o));
  if (list.length<2 && !(list.length && list[0].material!==personMat())) return;
  list.forEach(o=>o.updateMatrix());
  const m=new THREE.Mesh(bakeGeo(list,o=>o.matrix,true), personMat());
  m.castShadow=true; list.forEach(o=>grp.remove(o)); grp.add(m);
}
function person(col, lying, kit){
  kit = kit||{};
  const g=new THREE.Group(), inner=new THREE.Group(); g.add(inner);
  const trouser = kit.trouser!=null ? kit.trouser : 0x2b3236;
  const skin = kit.skin!=null ? kit.skin : SKIN[0];
  const hair = kit.hair!=null ? kit.hair : HAIR[Math.floor(Math.random()*HAIR.length)];
  const longHair = kit.long!=null ? kit.long : Math.random()<.35;
  const mBody = kit.own ? new THREE.MeshStandardMaterial({color:col,roughness:.62}) : stdMat(col,.62);
  const mLeg=stdMat(trouser,.78), mSkin=stdMat(skin,.72), mShoe=stdMat(0x18191a,.55), mHair=stdMat(hair,.9);
  // 全套防護（kit.ppe）：連身防護衣連頭套，藍色丁腈手套，看不到皮膚與頭髮
  const mHand = kit.ppe ? stdMat(0x4f7fae,.45) : mSkin;
  const put=(par,geo,m,x,y,z,rx,rz)=>{ const o=new THREE.Mesh(geo,m);
    o.position.set(x,y,z); if(rx) o.rotation.x=rx; if(rz) o.rotation.z=rz; o.castShadow=true; par.add(o); return o; };
  /* 不會動的人（床上的病人、候診椅上的、靠牆睡的）用低面數版本：
     他們佔了一半以上的人數，但永遠不會走到鏡頭前面。 */
  const lo=!!kit.lo, K=k=>k+(lo?'L':'');
  const G={
    thigh: pgeo(K('thigh2'),()=>new THREE.CylinderGeometry(.088,.066,.84,lo?6:8).translate(0,-.42,0)),
    shoe:  pgeo('shoe',()=>new THREE.BoxGeometry(.12,.08,.25)),
    sleeve:pgeo(K('sleeve'),()=>new THREE.CylinderGeometry(.068,.058,.32,lo?6:8).translate(0,-.16,0)),
    fore:  pgeo(K('fore'),()=>new THREE.CylinderGeometry(.052,.044,.28,lo?5:7).translate(0,-.14,0)),
    hand:  pgeo(K('hand'),()=>new THREE.SphereGeometry(.05,lo?4:6,lo?3:4).scale(.9,1.2,.75)),
    yoke:  pgeo(K('yoke'),()=>new THREE.SphereGeometry(.28,lo?9:14,lo?5:8).scale(1,.32,.64)),
    neck:  pgeo(K('neck2'),()=>new THREE.CylinderGeometry(.056,.062,.11,lo?5:7)),
    head:  pgeo(K('head2'),()=>new THREE.SphereGeometry(.132,lo?8:12,lo?6:9).scale(1,1.14,1.04)),
    hairc: pgeo(K('hairc'),()=>new THREE.SphereGeometry(.142,lo?8:12,lo?4:6,0,Math.PI*2,0,Math.PI*.56).scale(1,1.12,1.06)),
    hairl: pgeo('hairl',()=>new THREE.BoxGeometry(.24,.24,.08)),
    nose:  pgeo('nose',()=>new THREE.BoxGeometry(.035,.05,.045)),
    seatT: pgeo(K('seatT'),()=>new THREE.CylinderGeometry(.09,.08,.44,lo?6:8)),
    seatS: pgeo(K('seatS'),()=>new THREE.CylinderGeometry(.072,.062,.44,lo?6:8)),
    coat:  pgeo('coat',()=>new THREE.CylinderGeometry(.252,.29,.36,14,1,true).scale(1,1,.74)),
  };
  // 坐椅子：上半身降到椅面（.47）；坐地上（kit.floor）：降到地面，腿往前伸直
  const flr=!!kit.floor, sit=!!kit.sit||flr, dy = flr ? -.80 : sit ? -.37 : 0;
  /* 一隻手臂：袖子＋前臂＋手，轉軸在肩 */
  const arm=(x,rx,rz)=>{ const a=new THREE.Group(); a.position.set(x,1.43+dy,0); a.rotation.set(rx,0,rz);
    put(a,G.sleeve,mBody,0,0,0); put(a,G.fore,kit.longSleeve===false?mSkin:mBody,0,-.31,0);
    put(a,G.hand,mHand,0,-.62,0); inner.add(a); return a; };
  let l1,l2,a1,a2;
  if (flr){
    /* 坐在地上、背靠牆：兩腿往前伸直，鞋尖朝上；手擱在大腿上 */
    [-.1,.1].forEach(x=>{
      put(inner,G.seatT,mLeg,x,.085,.22,Math.PI/2);
      put(inner,G.seatS,mLeg,x,.075,.64,Math.PI/2);
      put(inner,G.shoe,mShoe,x,.12,.88,-Math.PI/2);
    });
    a1=arm(-.26,-.55,.1); a2=arm(.26,-.55,-.1);
  } else if (sit){
    /* 坐著：大腿往前、小腿往下、鞋子踩地；手放在膝上 */
    [-.1,.1].forEach(x=>{
      put(inner,G.seatT,mLeg,x,.47,.2,Math.PI/2);
      put(inner,G.seatS,mLeg,x,.25,.42);
      put(inner,G.shoe,mShoe,x,.04,.47);
    });
    a1=arm(-.26,-.75,.06); a2=arm(.26,-.75,-.06);
  } else {
    const leg=x=>{ const l=new THREE.Group(); l.position.set(x,.88,0);
      put(l,G.thigh,mLeg,0,0,0); if (!lying) put(l,G.shoe,mShoe,0,-.84,.05); inner.add(l); return l; };
    l1=leg(-.105); l2=leg(.105);
    a1=arm(-.285,-.06,.09); a2=arm(.285,-.06,-.09);
    if (kit.coat) put(inner,G.coat,mBody,0,.76,0);          // 白袍下襬
  }
  const torso=put(inner,torsoGeo(lo),mBody,0,1.17+dy,0);
  put(inner,G.yoke,mBody,0,1.44+dy,0);
  put(inner,G.neck,kit.ppe?mBody:mSkin,0,1.55+dy,0);
  const hy=1.70+dy;
  put(inner,G.head,mSkin,0,hy,0);
  put(inner,G.nose,mSkin,0,hy-.015,.135);
  if (kit.ppe){                                  // 頭套＋護目面罩＋口罩
    put(inner,pgeo('hood',()=>new THREE.SphereGeometry(.152,12,9).scale(1,1.14,1.06)),mBody,0,hy+.01,-.012);
    put(inner,pgeo('visor',()=>new THREE.BoxGeometry(.21,.09,.05)),stdMat(0x7fb4c8,.15,.1,0x1d3a44,.6),0,hy+.03,.13);
    put(inner,pgeo('mask',()=>new THREE.BoxGeometry(.17,.08,.05)),stdMat(0xd2dde2,.7),0,hy-.065,.128);
  } else if (kit.helmet==null){
    put(inner,G.hairc,mHair,0,hy+.018,-.012,-.42);
    if (longHair) put(inner,G.hairl,mHair,0,hy-.1,-.1);
  }
  if (kit.vest!=null){                         // 戰術／反光背心
    put(inner,pgeo('vest2',()=>new THREE.BoxGeometry(.5,.44,.4)), stdMat(kit.vest,.72), 0,1.2+dy,0);
    if (kit.band!=null)                        // 背心上的識別條
      put(inner,pgeo('band2',()=>new THREE.BoxGeometry(.52,.075,.42)), stdMat(kit.band,.5,0,kit.band,.45), 0,1.30+dy,0);
  }
  if (kit.helmet!=null){                       // 頭盔（半球＋帽簷）
    put(inner,pgeo('hel',()=>new THREE.SphereGeometry(.17,12,8,0,Math.PI*2,0,Math.PI*0.56)),
      stdMat(kit.helmet,.62,.08), 0,hy+.01,0);
    put(inner,pgeo('brim',()=>new THREE.CylinderGeometry(.18,.18,.028,12)), stdMat(kit.helmet,.62,.08), 0,hy-.05,0);
  } else if (kit.cap!=null){                    // 鴨舌帽：帽簷朝前
    put(inner,pgeo('capc',()=>new THREE.CylinderGeometry(.148,.143,.09,12)), stdMat(kit.cap,.72), 0,hy+.115,0);
    put(inner,pgeo('capb',()=>new THREE.BoxGeometry(.24,.02,.15)), stdMat(kit.cap,.72), 0,hy+.08,.16);
  }
  if (kit.pack)                                 // 背包在背上
    put(inner,pgeo('pack',()=>new THREE.BoxGeometry(.34,.4,.2)), stdMat(kit.pack,.8), 0,1.2+dy,-.27);
  if (kit.badge!=null)                          // 左臂臂章
    put(a1,pgeo('badge2',()=>new THREE.BoxGeometry(.03,.09,.09)), stdMat(kit.badge,.5,0,kit.badge,.5), -.07,-.12,0);
  g.userData.body=torso;                       // 需要換色的時候換這一塊
  if (!sit && !lying) g.userData.limbs={l1,l2,a1,a2,ph:Math.random()*6,amt:0,ar:-.06};
  /* 烘焙：不擺動、不換色的部位併成一個網格；四肢各自烘成一個。
     一個站著的人＝身體 1＋四肢 4，坐著的＝1 或 3。 */
  const skip=new Set(kit.own ? inner.children.concat(...[a1,a2].map(a=>a.children)).filter(o=>o.material===mBody) : []);
  bakeChildren(inner,skip);
  [l1,l2,a1,a2].forEach(l=>{ if (l) bakeChildren(l,skip); });
  // 體型：寬窄、高矮略有不同
  // 不會走動的人（kit.lo）：躺著的會呼吸（1），坐著站著的上身會輕輕晃（2）——由合併後的頂點著色器驅動
  if (kit.lo) g.userData.life = lying ? 1 : 2;
  if (kit.child) inner.scale.setScalar(kit.child);          // 小孩：整個人等比例縮小
  else if (!kit.exact){ const bw=fxRnd(.93,1.08); inner.scale.set(bw,fxRnd(.95,1.04),bw); }
  const sc=inner.scale.y;
  if (lying){                                   // 仰躺：頭朝 -z，臉朝上
    inner.rotation.x=-Math.PI/2; inner.position.set(0,.15*sc,.9*sc);
  } else {                                      // 腳下的軟影子
    const b=new THREE.Mesh(pgeo('blob',()=>new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)), blobMat());
    b.scale.set((sit?.95:.8)*sc,1,(flr?1.5:sit?1.05:.8)*sc); b.position.set(0,.034,(flr?.4:sit?.12:0)*sc); b.renderOrder=1;
    g.add(b);
  }
  return g;
}
/** 走路的擺動：看這一幀實際移動了多少，就擺多少。不用另外記誰在走。 */
function gait(g, dt){
  const L=g.userData.limbs; if (!L || !dt) return;
  const p=g.position, lp=L.lp||(L.lp=[p.x,p.z]);
  const v=Math.hypot(p.x-lp[0], p.z-lp[1])/dt; lp[0]=p.x; lp[1]=p.z;
  const want=Math.min(1,v/1.4);
  L.amt += (want-L.amt)*Math.min(1,dt*8);
  if (L.amt<.01 && !L.moved) return;
  L.moved = L.amt>=.01;
  L.ph += dt*Math.min(v,5)*4.2;
  const s=Math.sin(L.ph)*.5*L.amt;
  L.l1.rotation.x=s; L.l2.rotation.x=-s;
  L.a1.rotation.x=L.ar-s*.75; L.a2.rotation.x=L.ar+s*.75;
  const k=Math.min(1,dt*4);                     // 抱過東西、做過事之後，手臂慢慢回到自然下垂
  L.a1.rotation.z+=(.09-L.a1.rotation.z)*k; L.a2.rotation.z+=(-.09-L.a2.rotation.z)*k;
}
/* ---------- 場景陳設 ----------
   這裡本來是社區大樓的地下二樓停車場。停車格線、柱號、消防栓、通風管、
   排水溝、還有一台沒開走的車——那些都還在。
   變成急救站之後搬進來的是：檢傷四色地墊、帆布隔間、折疊桌、擔架、
   點滴架、氧氣鋼瓶、感染性廢棄物桶、地上的動線膠帶、掛牌。
   兩種東西疊在同一個空間裡，這就是災時急救站真正的樣子。 */
function dressStation(small){
  const add=(o,x,y,z,ry)=>{ o.position.set(x,y,z); if(ry) o.rotation.y=ry;
    o.receiveShadow=true; scene.add(o); return o; };
  const flat=(w,d,c,op)=>{ const m=new THREE.Mesh(geo(`P${w}|${d}`,()=>new THREE.PlaneGeometry(w,d)),
    basicMat(c,op==null?.5:op,{dw:false}));
    m.rotation.x=-Math.PI/2; return m; };
  const cyl=(r,h,c,seg,rough,metal)=>{ const m=new THREE.Mesh(
    geo(`C${r}|${h}|${seg||10}`,()=>new THREE.CylinderGeometry(r,r,h,seg||10)),
    stdMat(c,rough==null?.7:rough,metal||0)); return m; };

  /* ── 停車場留下來的 ───────────────────────── */
  // 停車格線：公共空間、留觀、遺體、廢棄物那幾區的線還在地上
  {
    const slots=[];
    for (let i=0;i<6;i++) slots.push([-1.4+i*1.15, 3.9, 2.3]);   // pub
    for (let i=0;i<5;i++) slots.push([6.2+i*1.5, 4.0, 2.3]);      // obs
    for (let i=0;i<3;i++) slots.push([9.6+i*1.2, -6.5, 2.3]);     // mort
    for (let i=0;i<3;i++) slots.push([-12.2+i*1.5, 4.2, 2.3]);    // waste
    const g=new THREE.PlaneGeometry(.08,1);
    const im=new THREE.InstancedMesh(g,
      new THREE.MeshBasicMaterial({color:0x7e8b84,transparent:true,opacity:.20,depthWrite:false}),
      slots.length);
    const m4=new THREE.Matrix4(), q=new THREE.Quaternion()
      .setFromAxisAngle(new THREE.Vector3(1,0,0),-Math.PI/2);
    slots.forEach(([x,z,len],i)=>{
      m4.compose(new THREE.Vector3(x,.022,z), q, new THREE.Vector3(1,len,1));
      im.setMatrixAt(i,m4); });
    im.instanceMatrix.needsUpdate=true; scene.add(im);
  }
  // 車道上的方向箭頭與減速標線
  [[5,-11.2],[5,-13.0]].forEach(([x,z])=>{
    add(flat(.5,1.5,0xb9a05c,.28), x,.024,z);
    add(flat(.9,.12,0xb9a05c,.22), x,.023,z+1.0); });
  // 排水溝：一條貫穿中央
  add(flat(26,.42,0x0a0d0f,.85), 0,.019,1.2);
  if (!small) for (let i=0;i<5;i++) add(flat(.34,.05,0x3b4449,.5), -10+i*5,.021,1.2);
  // 柱號：每根柱子上一塊小牌（雙面，手機上只留四根）
  const PN=[[-9.5,-1.5,'B2-01'],[-9.5,3.5,'B2-02'],[-4.5,-1.5,'B2-03'],[-4.5,3.5,'B2-04'],
   [1,-1.5,'B2-05'],[1,3.5,'B2-06'],[7,-1.5,'B2-07'],[7,3.5,'B2-08'],
   [11.4,-1.5,'B2-09'],[11.4,3.5,'B2-10']];
  (small?PN.filter((_,i)=>i%3===0):PN).forEach(([x,z,t])=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(.52,.19),
      new THREE.MeshBasicMaterial({map:textTex(t,'#161d20','#8b9a93'),transparent:true,
        side:THREE.DoubleSide}));
    add(m, x,1.62,z+.42);
  });
  // 牆上的「B2」與車道口的限高桿
  { const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.9),
      new THREE.MeshBasicMaterial({map:textTex('B2','#12181b','#6f7e78'),transparent:true}));
    add(m,-13.2,2.1,-1.5, Math.PI/2); }
  add(cyl(.045,7.6,0xc9b45a,8,.6,.3), 5,2.75,-9.9).rotation.z=Math.PI/2;
  // 消防栓箱與滅火器
  add(box(.5,.7,.26,0x8c3b32,{rough:.7}), -13.1,.9,-6.4);
  if (!small) [[-13.05,-6.4],[13.05,2.2]].forEach(([x,z])=>
    add(cyl(.09,.5,0x9c4038,10,.55,.2), x,.55,z));
  // 配電箱
  add(box(.62,.8,.24,0x39423f,{rough:.8,metal:.25}), -13.1,1.5,2.6);
  // 天花板通風管與灑水頭
  // 通風管沿著牆邊走，不要橫切活動空間
  // 通風管在鏡頭高度附近，擋到視線時跟牆、柱子一樣變淡（各自一份材質）
  const duct=(r,len)=>{ const d=new THREE.Mesh(geo(`C${r}|${len}|9`,()=>new THREE.CylinderGeometry(r,r,len,9)),
    new THREE.MeshStandardMaterial({color:0x2b3336,roughness:.75,metalness:.3}));
    d.userData.fade=1; M.occ.push(d); return d; };
  [[0,-9.1],[0,6.2]].forEach(([x,z])=>{
    const d=duct(.19,25); d.rotation.z=Math.PI/2; add(d, x,3.2,z); });
  [[-12.9,-1.5],[12.9,-1.5]].forEach(([x,z])=>{
    const d=duct(.17,15); d.rotation.x=Math.PI/2; add(d, x,3.2,z); });
  // 地上的舊油漬
  if (!small) [[-11.0,4.4,1.5],[8.6,3.2,1.1],[-1.2,5.0,.9],[10.4,-6.0,1.3]].forEach(([x,z,r])=>{
    const o=new THREE.Mesh(geo('oil'+r,()=>new THREE.CircleGeometry(r,14)), basicMat(0x080b0c,.45,{dw:false}));
    o.rotation.x=-Math.PI/2; add(o, x,.018,z); });
  // 車道口的「急救站」布條與出口箭頭
  {
    const ban=new THREE.Mesh(new THREE.PlaneGeometry(4.6,.62),
      new THREE.MeshBasicMaterial({map:textTex('急救站　FIRST AID','#5c1f1a','#f0dcc4'),
        transparent:true, side:THREE.DoubleSide}));
    add(ban, 5,2.35,-9.55);
    const ex=new THREE.Mesh(new THREE.PlaneGeometry(.8,.3),
      new THREE.MeshBasicMaterial({map:textTex('出口 →','#0f1518','#7fbf8f'),transparent:true}));
    add(ex, 8.6,2.3,-9.43);
    const ex2=new THREE.Mesh(new THREE.PlaneGeometry(.8,.3),
      new THREE.MeshBasicMaterial({map:textTex('出口 →','#0f1518','#7fbf8f'),transparent:true}));
    add(ex2, -1.6,2.5,-9.43);
  }
  if (!small){
    const sg=new THREE.CylinderGeometry(.035,.035,.12,6);
    const im=new THREE.InstancedMesh(sg,
      new THREE.MeshStandardMaterial({color:0x6a7470,roughness:.6,metalness:.4}), 10);
    const m4=new THREE.Matrix4();
    for (let i=0;i<10;i++){ m4.makeTranslation(-11+i*2.5,2.9,fxRnd(-6,4)); im.setMatrixAt(i,m4); }
    im.instanceMatrix.needsUpdate=true; scene.add(im);
  }
  // 沒開走的那台車：庫備品區旁邊的角落
  {
    const car=new THREE.Group();
    car.add(add(box(4.0,.62,1.78,0x2a3338,{rough:.62,metal:.25}),0,.62,0));
    car.add(add(box(2.2,.5,1.66,0x1d2428,{rough:.35,metal:.15}),-.15,1.14,0));
    [[-1.35,.78],[1.35,.78],[-1.35,-.78],[1.35,-.78]].forEach(([x,z])=>{
      const w=cyl(.32,.22,0x14181a,10,.9); w.rotation.x=Math.PI/2; car.add(add(w,x,.32,z)); });
    car.position.set(-11.4,0,5.0); car.rotation.y=.18; scene.add(car);
    aoDecal(-11.4,5.0,5.0,2.9,.18);
    add(flat(4.4,2.2,0x0e1113,.5), -11.4,.02,5.0);
  }
  // 機車停車區與兩台機車（手機省略）
  if (!small){
  add(flat(2.6,1.4,0x6f7a74,.13), 11.0,.021,4.6);
  [[10.3,4.5],[11.5,4.7]].forEach(([x,z])=>{
    const s=new THREE.Group();
    s.add(add(box(1.3,.2,.34,0x333c40,{rough:.6,metal:.2}),0,.52,0));
    s.add(add(box(.44,.26,.3,0x2b3236,{rough:.6}),-.2,.74,0));
    [[-.52],[.52]].forEach(([wx])=>{ const w=cyl(.24,.14,0x14181a,9,.9);
      w.rotation.x=Math.PI/2; s.add(add(w,wx,.24,0)); });
    s.position.set(x,0,z); s.rotation.y=fxRnd(-.4,.4); scene.add(s); });
  }

  /* ── 變成急救站之後搬進來的 ─────────────────── */
  // 檢傷四色地墊
  [[-2.2,0xc6362f],[-1.0,0xd9a521],[0.2,0x3e8e5a],[1.4,0x2b3236]].forEach(([x,c])=>
    add(flat(1.0,1.6,c,.30), x,.026,-6.4));
  // 動線膠帶：車道口 → 檢傷 → 診療
  [[5,-8.6,3.4,.1],[3.2,-6.6,.1,4.2],[0,-6.6,6.6,.1],[-4.6,-5.2,.1,3.0],[-4.6,-3.6,7.0,.1]]
    .forEach(([x,z,w,d])=>add(flat(w||.1,d||.1,0xd9a44e,.34), x,.025,z));
  // 帆布隔間與布簾（診療區的隱私）
  const tarp=(x,z,w,ry,c,op,hh)=>{ const h=hh||1.7;
    const k=`tarp${c}|${op}`;
    const m=new THREE.Mesh(geo(`P${w}|${h}`,()=>new THREE.PlaneGeometry(w,h)),
      MC[k]||(MC[k]=new THREE.MeshStandardMaterial({color:c,roughness:.95,transparent:true,
        opacity:op==null?.5:op,side:THREE.DoubleSide,depthWrite:false}))); add(m,x,h/2+.05,z,ry); };
  tarp(-5.0,0.98,5.6,0,0x4d5a5e,.5);                // 診療區一的隱私隔間
  tarp(-5.0,5.9,5.6,0,0x4d5a5e,.5);                 // 診療區二
  tarp(10.8,-6.5,4.6,Math.PI/2,0x1a1e20,.8,2.0);    // 遺體區的黑色屏風
  // 隔離區的帳篷
  {
    const t=new THREE.Mesh(new THREE.BoxGeometry(4.4,2.2,4.4),
      new THREE.MeshStandardMaterial({color:0xb9c2bc,roughness:.95,transparent:true,
        opacity:.20,side:THREE.FrontSide,depthWrite:false}));
    add(t,5.5,1.1,-6.5);   // 只畫外面那幾面：走進去的時候不會被一片白牆擋住
    const f=new THREE.Mesh(new THREE.BoxGeometry(4.42,.05,4.42),
      new THREE.MeshBasicMaterial({color:0x8fb6c4,transparent:true,opacity:.30}));
    add(f,5.5,2.18,-6.5);
  }
  // 折疊桌：檢傷與行政
  [[-.4,-5.2,0],[-10.5,-7.4,0],[-10.5,-5.6,Math.PI/2]].forEach(([x,z,ry])=>{
    add(box(1.7,.06,.75,0xa8a190,{rough:.6}), x,.74,z, ry);
    [[-.75,-.3],[.75,-.3],[-.75,.3],[.75,.3]].forEach(([ox,oz])=>
      add(cyl(.03,.72,0x39423f,6,.6,.35), x+(ry?oz:ox),.36,z+(ry?ox:oz))); });
  // 車道口靠牆的擔架
  [[2.0,-9.2,.22],[2.5,-9.2,-.18]].forEach(([x,z,tilt])=>{
    const st=box(.62,1.9,.1,0x5a6b5f,{rough:.8});
    st.rotation.x=Math.PI/2-.24; st.rotation.z=tilt; add(st,x,1.0,z); });
  // 感染性廢棄物桶與針具收集盒
  [[-12.0,2.4,0xc8a52a],[-11.0,2.4,0xc8a52a],[-12.0,4.0,0xc8a52a]].forEach(([x,z,c])=>{
    add(cyl(.28,.72,c,12,.7), x,.36,z);
    add(cyl(.29,.06,0x2b3236,12,.6), x,.74,z); });
  add(box(.34,.3,.26,0xd14b3c,{rough:.6}), -10.2,.9,2.4);
  // 氧氣鋼瓶架
  add(box(1.3,.1,.5,0x39423f,{rough:.7,metal:.3}), 4.0,.06,-8.4);
  // 酒精與洗手架（領藥窗口旁）
  add(cyl(.05,1.1,0x39423f,8,.6,.4), WINDOW[0]+1.3,.55,WINDOW[1]+1.0);
  add(box(.14,.2,.1,0xd8e2dc,{rough:.4,emissive:0x1c2426}), WINDOW[0]+1.3,1.2,WINDOW[1]+1.0);
  // 發電機拉出來的電纜
  [[-11.2,-2.4,1.6,0],[-10.4,-3.2,.1,1.8],[-10.4,-4.2,3.0,0]].forEach(([x,z,w,d])=>
    add(flat(w||.08,d||.08,0x14181a,.8), x,.024,z));
  // 診療區的血壓車與器械盤
  if (!small){
    const t=new THREE.Group();
    t.add(add(box(.62,.05,.44,0x4f5a5e,{rough:.6,metal:.2}),0,.78,0));
    t.add(add(box(.58,.04,.4,0x414a4e,{rough:.6}),0,.44,0));
    t.add(add(box(.22,.16,.14,0x2f3a44,{rough:.5}),-.12,.88,0));
    [[-.26,-.16],[.26,-.16],[-.26,.16],[.26,.16]].forEach(([x,z])=>
      t.add(add(cyl(.028,.78,0x39423f,6,.6,.35),x,.39,z)));
    t.position.set(-6.4,0,-1.2); t.rotation.y=.4; scene.add(t);
  }
  // 靠牆的物資棧板與疊起來的箱子
  if (!small) [[-12.3,-.4],[-12.3,1.4]].forEach(([x,z])=>{
    add(box(1.2,.1,1.0,0x5a5140,{rough:.9}), x,.05,z);
    add(box(1.0,.42,.84,0x726550,{rough:.85}), x,.31,z);
    add(box(.9,.34,.76,0x685d4a,{rough:.85}), x,.69,z); });
  // 檢傷桌上的號碼牌與紙夾
  if (!small){
    add(box(.16,.02,.22,0xe4dcc8,{rough:.6,emissive:0x3a3424,ei:.5}), -.9,.78,-5.1);
    add(box(.3,.03,.22,0x3e4a50,{rough:.5}), .1,.78,-5.3); }
  // 各區入口的掛牌
  [['檢傷','單一入口',0,-3.9],['領藥','窗口',WINDOW[0],WINDOW[1]+1.9],
   ['留觀','10 床',8.5,-3.9],['廢棄物','感染性',-10.5,.9]].forEach(([t,sub,x,z])=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.42),
      new THREE.MeshBasicMaterial({map:textTex(t+'　'+sub,'#141b1e','#c6b184'),transparent:true}));
    add(m,x,2.35,z);
    add(cyl(.012,.55,0x4a5458,6,.6,.4), x,2.6,z); });
}
/* ---------- 牆面 ----------
   北牆（藥局後面那一面）幾乎每個畫面都看得到，原本是一整片空的深灰。
   地下停車場的牆上其實很擠：消防灑水主管（紅）、給水管、電線管與接線盒、
   漆到一公尺高的牆裙；變成急救站之後又貼滿了告示。全部靜態，合併後幾次 draw call。 */
function posterAtlas(){
  const W=1024,H=512,c=document.createElement('canvas'); c.width=W; c.height=H;
  const g=c.getContext('2d');
  const cell=(i,bg,fg,title,lines,draw)=>{
    const x=(i%4)*256, y=Math.floor(i/4)*256;
    g.save(); g.translate(x,y);
    g.fillStyle=bg; g.fillRect(4,4,248,248);
    g.fillStyle='rgba(0,0,0,.12)'; g.fillRect(4,236,248,16);            // 下緣受潮
    g.fillStyle=fg; g.font='700 30px "Noto Sans TC",sans-serif'; g.textAlign='center';
    g.fillText(title,128,46);
    g.fillRect(28,58,200,3);
    g.font='500 19px "Noto Sans TC",sans-serif';
    lines.forEach((l,k)=>g.fillText(l,128,92+k*28));
    if (draw) draw(g);
    g.fillStyle='rgba(200,200,190,.5)';                                  // 膠帶
    g.fillRect(14,0,40,14); g.fillRect(202,0,40,14);
    g.restore();
  };
  cell(0,'#d8d2c0','#3a3226','藥品　五對',['對病人','對藥品','對劑量','對途徑','對時間']);
  cell(1,'#dfe6e2','#24506a','洗手七步驟',['內　外　夾','弓　大　立','腕','（每位病人前後）']);
  cell(2,'#2b2f2a','#e6d36b','防空避難',['B2 避難室','容納 480 人','警報時','關閉車道鐵捲門','勿使用電梯']);
  cell(3,'#c94a3a','#f3e6d8','禁止吸菸',['NO SMOKING','發電機與','氧氣鋼瓶區'],g=>{
    g.strokeStyle='#f3e6d8'; g.lineWidth=8; g.beginPath(); g.arc(128,200,30,0,6.3); g.stroke();
    g.beginPath(); g.moveTo(107,179); g.lineTo(149,221); g.stroke(); });
  cell(4,'#e3dccb','#5a2a22','管制藥品',['雙人核對','雙人簽名','空瓶繳回','櫃子隨手上鎖']);
  cell(5,'#d6dccf','#2f4a3a','檢傷分級',['紅　立即','黃　緊急','綠　非緊急','黑　死亡']);
  cell(6,'#e0d9c6','#3a3226','值班表　第四天',['藥師　1（白班）','護理　3','醫師　3','志工　＿＿']);
  cell(7,'#1c2124','#7fbf8f','急救站平面圖',['','',''],g=>{
    g.strokeStyle='#7fbf8f'; g.lineWidth=2; g.strokeRect(36,74,184,130);
    [[36,74,46,40],[82,74,46,40],[128,74,46,40],[174,74,46,40],[36,114,46,45],[82,114,80,90]].forEach(r=>g.strokeRect(...r));
    g.fillStyle='#d99a3c'; g.beginPath(); g.arc(105,94,6,0,6.3); g.fill();
    g.font='500 15px "Noto Sans TC",sans-serif'; g.fillStyle='#7fbf8f'; g.fillText('● 你在這裡',128,228); });
  const t=new THREE.CanvasTexture(c);
  t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  return t;
}
function dressWalls(small){
  const add=o=>{ scene.add(o); return o; };
  // 管線：水平管走在牆的上緣，偶爾有一段垂直管下來
  const pipe=(len,r,c,horizontal)=>{ const m=new THREE.Mesh(
    geo(`pipe${len}|${r}`,()=>new THREE.CylinderGeometry(r,r,len,10)), stdMat(c,.55,.35));
    if (horizontal) m.rotation.z=Math.PI/2; m.castShadow=false; m.receiveShadow=true; return m; };
  const runs=[                          // [x, y, z, 長, 半徑, 顏色]
    [0,3.05,-9.33,26.4,.075,0x7a2e28],  // 消防灑水主管
    [0,2.82,-9.36,26.4,.05,0x4f5a5c],   // 給水管
    [0,2.95,6.33,26.4,.075,0x7a2e28],
  ];
  runs.forEach(([x,y,z,l,r,c])=>{ const m=pipe(l,r,c,true); m.position.set(x,y,z); add(m); });
  // 管子的吊架
  for (let x=-12;x<=12;x+=3){ const h=box(.04,.3,.1,0x3a4246,{rough:.6,metal:.4}); h.position.set(x,3.2,-9.36); add(h); }
  // 垂直管：從主管下到消防栓箱、到洗手台的方向
  [[-12.4,-9.33,0x7a2e28,.06],[3.2,-9.36,0x4f5a5c,.045],[10.2,-9.36,0x4f5a5c,.045]].forEach(([x,z,c,r])=>{
    const m=pipe(2.2,r,c,false); m.position.set(x,1.95,z); add(m); });
  // 電線管與接線盒（北牆、西牆）
  { const m=pipe(26.4,.022,0x8a9290,true); m.position.set(0,2.55,-9.42); add(m); }
  [-10.8,-6.6,-2.2,2.5,7.4,11.6].forEach(x=>{
    const b=box(.16,.16,.07,0x9aa19e,{rough:.5,metal:.2}); b.position.set(x,2.55,-9.41); add(b);
    if (!small){ const d=pipe(1.2,.02,0x8a9290,false); d.position.set(x,1.95,-9.42); add(d);
      const sw=box(.1,.14,.03,0xc9cdc8,{rough:.5}); sw.position.set(x,1.32,-9.42); add(sw); } });
  // 牆裙：一公尺高的漆，加一條細線
  const band=(x,z,w,ry)=>{
    const m=new THREE.Mesh(geo(`band${w}`,()=>new THREE.PlaneGeometry(w,1.0)), stdMat(0x24302c,.9));
    m.position.set(x,.5,z); m.rotation.y=ry; m.receiveShadow=true; add(m);
    const l=new THREE.Mesh(geo(`bandl${w}`,()=>new THREE.PlaneGeometry(w,.05)), stdMat(0x7c8a6a,.8));
    l.position.set(x,1.02,z); l.rotation.y=ry; add(l); };
  band(0,-9.44,26.4,0); band(0,6.44,26.4,Math.PI);
  band(-13.24,-1.5,16,Math.PI/2); band(13.24,-1.5,16,-Math.PI/2);
  // 告示：一張貼圖集，每張海報只是 UV 不同
  const tex=posterAtlas(), pm=new THREE.MeshStandardMaterial({map:tex,roughness:.85});
  TEXDRAW.push(()=>{ const n=posterAtlas(); tex.image=n.image; tex.needsUpdate=true; });
  const poster=(i,x,y,z,ry,s)=>{
    const g=new THREE.PlaneGeometry(.62*(s||1),.62*(s||1)), uv=g.attributes.uv;
    const u0=(i%4)/4, v0=1-(Math.floor(i/4)+1)/2;
    for (let k=0;k<uv.count;k++) uv.setXY(k,u0+uv.getX(k)/4, v0+uv.getY(k)/2);
    const m=new THREE.Mesh(g,pm); m.position.set(x,y,z); m.rotation.y=ry||0;
    m.rotation.z=fxRnd(-.03,.03); m.receiveShadow=true; add(m); };
  // 藥局後牆整面被藥架擋住：管制藥品的告示貼在管制櫃門上，五對貼在調劑檯正面
  poster(4,BENCH[0]+2.6,1.25,BENCH[1]-1.59,0,.8);
  poster(0,BENCH[0]-1.2,.52,BENCH[1]+.76,0,.72);
  poster(1,-1.0,1.6,-9.43);   poster(5,1.3,1.75,-9.43);               // 檢傷
  poster(6,-12.75,1.7,-9.43);  poster(7,-8.68,1.75,-9.43,0,1.25);     // 行政區：白板兩側
  poster(2,-13.23,1.7,-4.6,Math.PI/2,1.15);                           // 庫備品區旁
  poster(3,-13.23,1.7,-0.3,Math.PI/2);                                // 發電機旁
  poster(1,13.23,1.6,1.6,-Math.PI/2); poster(5,13.23,1.75,-2.6,-Math.PI/2);
  poster(2,4.2,1.7,6.43,Math.PI,1.15);
}
/** 兩點之間的一段細管（點滴管、電線）：圓柱轉到 a→b 的方向 */
const _ta=new THREE.Vector3(), _tb=new THREE.Vector3(), _tu=new THREE.Vector3(0,1,0);
function tube(a,b,r,c){
  _ta.set(...a); _tb.set(...b);
  const len=_ta.distanceTo(_tb);
  const m=new THREE.Mesh(geo(`tube${r}`,()=>new THREE.CylinderGeometry(r,r,1,5)), stdMat(c,.3));
  m.scale.y=len; m.position.copy(_ta).add(_tb).multiplyScalar(.5);
  m.quaternion.setFromUnitVectors(_tu, _tb.clone().sub(_ta).normalize());
  scene.add(m); return m;
}
/* ---------- 醫療陳設 ----------
   診療區、隔離區、遺體區原本只有地上的顏色與標牌。現在每一區看得出在做什麼：
   ・診療區：檢查床上有正在處置的病人、處置燈、換藥車（紗布、膠帶、生理食鹽水）、手套架、針具收集盒；
   ・隔離區帳篷裡：一張床、一位穿全套防護的人員；
   ・遺體區：兩副蓋著白布的擔架，安靜地放在黑色屏風後面；
   ・車道口：兩側堆了沙包牆——這是戰時，不是演習。 */
function dressMedical(small){
  const add=o=>{ scene.add(o); return o; };
  const cyl=(r,h,c,seg,rough,metal)=>new THREE.Mesh(
    geo(`C${r}|${h}|${seg||8}`,()=>new THREE.CylinderGeometry(r,r,h,seg||8)), stdMat(c,rough==null?.7:rough,metal||0));
  /* 摺疊檢查床：沿 x 方向擺，頭在 -x 端 */
  const cot=(x,z,col,pat,ry)=>{
    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry||0;
    const top=box(1.95,.08,.68,col||0x4f5f58,{rough:.85}); top.position.y=.58; g.add(top);
    [[-.88,-.28],[.88,-.28],[-.88,.28],[.88,.28]].forEach(([lx,lz])=>{
      const l=cyl(.025,.56,0x6a7470,6,.5,.4); l.position.set(lx,.28,lz); g.add(l); });
    const pw=box(.36,.1,.5,0xd8d8d0,{rough:.9}); pw.position.set(-.74,.66,0); g.add(pw);       // 枕頭
    if (pat){
      const pp=person(pat,true,{skin:SKIN[Math.floor(Math.random()*4)],trouser:0x39423f,lo:true});
      pp.position.set(0,.62,0); pp.rotation.y=Math.PI/2; g.add(pp);
      const sh=box(.9,.18,.64,0xc9cfcb,{rough:.95}); sh.position.set(.5,.74,0); sh.userData.life=1; g.add(sh);     // 被單蓋腿
    }
    add(g); aoDecal(x,z,2.4,1.2,ry);
    return g;
  };
  /* 處置燈：底座＋立桿＋彎過去的燈頭 */
  const procLamp=(x,z,ry)=>{
    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry||0;
    const b=cyl(.22,.05,0x3a4246,10,.6,.4); b.position.y=.03; g.add(b);
    const p=cyl(.022,1.7,0x8a9290,6,.4,.6); p.position.y=.87; g.add(p);
    const arm=cyl(.018,.6,0x8a9290,6,.4,.6); arm.rotation.z=Math.PI/2.6; arm.position.set(.26,1.78,0); g.add(arm);
    const h=new THREE.Mesh(geo('plh',()=>new THREE.CylinderGeometry(.08,.16,.12,12)),stdMat(0xd8dcd8,.4,0,0xfff2d8,.9));
    h.position.set(.52,1.86,0); g.add(h);
    add(g); return h;
  };
  /* 換藥車：兩層，上面是紗布卷、膠帶、生理食鹽水瓶、彎盆 */
  const dressCart=(x,z,ry)=>{
    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry||0;
    [.82,.42].forEach(y=>{ const d=box(.72,.04,.46,0xb8beba,{rough:.35,metal:.5}); d.position.y=y; g.add(d); });
    [[-.33,-.2],[.33,-.2],[-.33,.2],[.33,.2]].forEach(([lx,lz])=>{
      const l=cyl(.015,.82,0x9aa19e,6,.35,.6); l.position.set(lx,.41,lz); g.add(l); });
    for (let i=0;i<4;i++){ const r=cyl(.045,.08,0xeeeae0,10,.9); r.rotation.z=Math.PI/2;
      r.position.set(-.24+i*.1,.89,-.1); g.add(r); }                                          // 紗布卷
    const tp=cyl(.04,.035,0xdad2c0,10,.6); tp.position.set(.08,.86,.12); g.add(tp);            // 膠帶
    [0,1].forEach(i=>{ const bt=cyl(.04,.2,0xd8eef0,8,.15); bt.position.set(.2+i*.1,.94,-.08); g.add(bt); }); // 食鹽水
    const kb=box(.2,.04,.1,0xb8beba,{rough:.3,metal:.6}); kb.position.set(-.18,.86,.13); g.add(kb); // 彎盆
    const lo=box(.5,.14,.36,0x3e5a6a,{rough:.8}); lo.position.y=.51; g.add(lo);                // 下層收納箱
    add(g);
  };
  /* 牆上／柱上的手套盒架與針具收集盒 */
  const gloveRack=(x,y,z,ry)=>{ const g=new THREE.Group(); g.position.set(x,y,z); g.rotation.y=ry||0;
    const fr=box(.78,.3,.14,0xb8beba,{rough:.4,metal:.4}); g.add(fr);
    [0x4f7fae,0x8a6ab0,0xe0e0dc].forEach((c,i)=>{ const b=box(.22,.12,.12,c,{rough:.7}); b.position.set(-.25+i*.25,-.02,.03); g.add(b); });
    add(g); };
  const sharps=(x,y,z)=>{ const s=box(.2,.26,.14,0xd8c22a,{rough:.6}); s.position.set(x,y,z); add(s);
    const l=box(.22,.05,.16,0xc8382c,{rough:.6}); l.position.set(x,y+.15,z); add(l); };

  // 診療區一：一位手臂包紮中的傷患，處置燈打在床上
  cot(-6.6,-2.7,0x4f5f58,0xb0453c);
  procLamp(-7.5,-1.9,0);
  dressCart(-5.3,-3.3,.25);
  gloveRack(-4.5,1.5,-1.08);                              // 柱子 B2-03 背面
  sharps(-4.5,1.15,-1.06);
  // 診療區二：兩張床，一張有人
  cot(-6.6,2.3,0x4f5f58,0xc09a3e);
  cot(-3.4,4.6,0x55635c,null);
  if (!small){ procLamp(-7.5,3.2,0); dressCart(-5.2,1.6,-.2); }
  gloveRack(-4.5,1.5,3.92); sharps(-4.1,1.15,3.92);
  // 隔離帳篷裡
  cot(5.2,-7.2,0x5a6a66,0x4a8a62);
  { const w=person(0xe6ebee,false,{trouser:0xe6ebee,ppe:true,exact:true,lo:true});
    w.position.set(6.3,0,-6.2); w.rotation.y=-Math.PI*0.75; add(w); }
  if (!small) dressCart(4.0,-5.6,.4);
  // 遺體區：屏風後面兩副蓋白布的擔架
  [[11.7,-7.7],[11.7,-5.5]].forEach(([x,z])=>{
    const st=box(1.95,.06,.62,0x3a4448,{rough:.6,metal:.3}); st.position.set(x,.2,z); add(st);
    [[-.85],[.85]].forEach(([lx])=>{ const h=box(.06,.2,.62,0x3a4448,{rough:.6,metal:.3}); h.position.set(x+lx,.1,z); add(h); });
    const sheet=box(1.85,.2,.6,0xd6d6cf,{rough:.95}); sheet.position.set(x+.05,.33,z); add(sheet);
    const hd=new THREE.Mesh(geo('shh',()=>new THREE.SphereGeometry(.15,8,6).scale(1,.7,1.2)),stdMat(0xd6d6cf,.95));
    hd.position.set(x-.72,.42,z); add(hd);
    const tag=box(.1,.02,.06,0xd9c05e,{rough:.6}); tag.position.set(x+.86,.44,z+.18); add(tag);   // 身分牌
    aoDecal(x,z,2.3,1.1);
  });
  // 車道口兩側的沙包牆
  const sand=[0x7a6e55,0x6e6450,0x847659,0x6a604c];
  const sandbag=(x,y,z,ry,k)=>{ const m=new THREE.Mesh(
    geo('sbag',()=>new THREE.CylinderGeometry(.15,.15,.56,8).rotateZ(Math.PI/2).scale(1,.58,1)), stdMat(sand[k%4],.98));
    m.position.set(x,y,z); m.rotation.y=ry+fxRnd(-.08,.08); m.castShadow=true; m.receiveShadow=true; add(m); };
  [[1.15,2.75],[7.25,8.85]].forEach(([x0,x1],w)=>{
    let k=w*7;
    for (let row=0;row<4;row++){
      const off=row%2?.28:0;
      for (let x=x0+off;x<=x1-.25;x+=.56) sandbag(x+.28,.09+row*.17,-9.05,0,k++);
    }
    aoDecal((x0+x1)/2,-9.05,x1-x0+.6,.9);
  });
}
/* ---------- 避難的人 ----------
   開場文字說地下室裡有兩百多個避難的人，畫面上原本只有八張折疊椅。
   他們沿著牆睡在地墊上、背靠著牆坐著，身邊是全部的家當。
   全部靜態：人共用同一份頂點色材質，家當依質感共用，合併後只多幾次 draw call。 */
function dressCrowd(small){
  const CLO=[0x5d6a72,0x7a6a5c,0x6b5f6e,0x5f6e5c,0x8a7a62,0x4f5a66,0x76665e,0x6a7474,0x80606a,0x5a6658];
  const TRO=[0x2b3236,0x33302a,0x2a2f38,0x3a3530,0x262a2e];
  const BLK=[0x5c4a3e,0x3e4f5e,0x6a5a3a,0x4a5a4a,0x6a4a4e,0x58606a];
  const MAT=[0x2f4a6a,0x4a6a4a,0x55585a,0x6a5a3a];
  let ci=0; const nextC=()=>CLO[(ci++)%CLO.length];
  const add=o=>{ scene.add(o); return o; };
  // 地墊上睡覺的人：沿著牆，頭朝西（-x），毯子蓋到肩膀
  const sleeper=(x,z,child)=>{
    const m=box(child?1.25:1.95,.04,child?.55:.72,MAT[ci%MAT.length],{rough:.95}); m.position.set(x+.05,.02,z); add(m);
    const pp=person(nextC(),true,{trouser:TRO[ci%TRO.length],skin:SKIN[ci%4],child:child?.6:0,lo:true});
    pp.position.set(x,.04,z); pp.rotation.y=Math.PI/2; add(pp);
    const L=child?1.0:1.5;
    const bl=box(L,.26*(child?.65:1),(child?.5:.7),BLK[ci%BLK.length],{rough:.97});
    bl.position.set(x+L*.12,.04+.22*(child?.65:1),z); bl.rotation.y=fxRnd(-.06,.06); bl.userData.life=1; add(bl);
    // 枕頭：捲起來的外套
    const pl=box(.34,.1,.26*(child?.8:1),0x4a4842,{rough:.95}); pl.position.set(x-(child?.62:.98),.08,z); add(pl);
  };
  // 背靠牆坐在地上的人（面向 -z，靠著南牆）
  const leaner=(x,z,ry,child)=>{
    const g=person(nextC(),false,{trouser:TRO[ci%TRO.length],skin:SKIN[ci%4],floor:true,child:child?.6:0,lo:true});
    g.position.set(x,0,z); g.rotation.y=ry; add(g);
  };
  // 家當
  const bag=(x,z,c,ry)=>{ const b=box(.36,.42,.22,c||0x3e4446,{rough:.9}); b.position.set(x,.21,z); b.rotation.y=ry||fxRnd(-.6,.6); add(b); };
  const duffel=(x,z,c)=>{ const d=new THREE.Mesh(geo('duf',()=>new THREE.CylinderGeometry(.17,.17,.62,10)),stdMat(c||0x2a3a4a,.85));
    d.rotation.z=Math.PI/2; d.rotation.y=fxRnd(-.5,.5); d.position.set(x,.17,z); d.castShadow=true; add(d); };
  const bottle=(x,z)=>{ const b=new THREE.Mesh(geo('btl',()=>new THREE.CylinderGeometry(.035,.035,.24,8)),stdMat(0x7fa8c0,.25));
    b.position.set(x,.12,z); add(b); };
  const folded=(x,z,n)=>{ for (let i=0;i<n;i++){ const f=box(.5,.07,.4,BLK[(ci+i)%BLK.length],{rough:.97});
    f.position.set(x,.035+i*.07,z); f.rotation.y=fxRnd(-.15,.15); add(f); } };
  const thermos=(x,z)=>{ const t=new THREE.Mesh(geo('thm',()=>new THREE.CylinderGeometry(.05,.05,.3,9)),stdMat(0x8a3a32,.4,.3));
    t.position.set(x,.15,z); add(t); };

  // 公共空間南牆邊：一家四口、隔壁一對老夫婦、再過去幾個獨自來的人
  sleeper(-1.0,5.55); sleeper(-1.05,4.75,true);
  leaner(.55,6.05,Math.PI); leaner(1.05,6.05,Math.PI,true);
  bag(.1,5.5,0x4b4238); bottle(.3,5.3); bottle(.38,5.33); thermos(1.45,5.7);
  sleeper(2.4,5.6); leaner(3.6,6.05,Math.PI); folded(4.25,5.75,3);
  duffel(1.7,5.1,0x2a3a4a); bag(3.1,5.2,0x3e4446);
  // 留觀區南側（機車格旁）：等家人的人
  if (!small){
    sleeper(6.3,5.6); leaner(7.6,6.05,Math.PI); leaner(8.15,6.05,Math.PI,true);
    duffel(8.9,5.6,0x4a3a2a); bottle(7.1,5.4); folded(9.4,5.8,2);
  }
  // 公共空間候診椅旁也有人直接坐在地上
  leaner(-1.75,2.4,Math.PI/2); bottle(-1.4,2.9);
  if (!small){ leaner(4.6,2.2,-Math.PI/2,true); bag(4.55,1.5,0x5a4038); }
}
function init3D(){
  const canvas=$('scene');
  const small=MOBILE();
  renderer=new THREE.WebGLRenderer({canvas,antialias:!small,powerPreference:'high-performance'});
  // 畫質預算：地下室場景不需要 2x 像素比，陰影也只留一盞主燈與工作燈。
  // 手機一開始就給比較低的像素比與較軟的陰影，寧可從頭就順，不要跑三秒才降級。
  M.basePR=Math.min(window.devicePixelRatio||1, small?1.25:1.6);
  renderer.setPixelRatio(M.basePR);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type= small?THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  // 陰影貼圖不必每幀重畫：場景幾乎全是靜態的，由 render3D 依畫質等級決定多久更新一次
  renderer.shadowMap.autoUpdate=false; renderer.shadowMap.needsUpdate=true;
  if (renderer.outputEncoding!==undefined) renderer.outputEncoding=THREE.sRGBEncoding;
  if (THREE.ACESFilmicToneMapping!==undefined){
    renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12; }
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x06080a);
  scene.fog=new THREE.FogExp2(0x06080a,0.030);
  cam=new THREE.PerspectiveCamera(46,1,0.1,200);

  // 地面：所有地坪共用一張水泥紋理，UV 依實際尺寸放大，紋理密度一致
  const conc=concreteTex(), crough=roughTex();
  const floor=new THREE.Mesh(worldUV(new THREE.PlaneGeometry(64,54),64,54,4),
    new THREE.MeshStandardMaterial({color:0x0e1214,roughness:1,metalness:.08,map:conc,roughnessMap:crough}));
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; scene.add(floor);

  const outl={pharm:[],other:[]};
  ZONES.forEach(z=>{
    const w=z.b[0]-z.a[0], h=z.b[1]-z.a[1];
    const k='zone'+z.c;
    const m=new THREE.Mesh(worldUV(new THREE.PlaneGeometry(w-.3,h-.3),w-.3,h-.3,4),
      MC[k]||(MC[k]=new THREE.MeshStandardMaterial({color:z.c,roughness:1,metalness:.06,map:conc,roughnessMap:crough})));
    m.rotation.x=-Math.PI/2; m.position.set(z.a[0]+w/2,.012,z.a[1]+h/2);
    m.receiveShadow=true; scene.add(m); M.zones.push(m);
    const x0=z.a[0]+.15,x1=z.b[0]-.15,z0=z.a[1]+.15,z1=z.b[1]-.15;
    const P=[[x0,z0],[x1,z0],[x1,z1],[x0,z1]], L=outl[z.id==='pharm'?'pharm':'other'];
    P.forEach((p,i)=>{ const q=P[(i+1)%4]; L.push(new THREE.Vector3(p[0],.03,p[1]),new THREE.Vector3(q[0],.03,q[1])); });
    const sp=labelSprite(z.name,z.k,Math.min(w*.72,4.3));
    sp.position.set(z.a[0]+w/2,2.95,z.a[1]+h/2); scene.add(sp); M.labels.push(sp);
  });
  // 十二區的外框：兩次 draw call 畫完，不是十二次
  [['pharm',0x6b5222],['other',0x2f3b40]].forEach(([k,c])=>scene.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(outl[k]), new THREE.LineBasicMaterial({color:c}))));
  /* 會擋住鏡頭的東西（柱子、外牆、架子背板）：各自一份材質，擋到你的時候變淡。 */
  M.occ=[];
  let PT=null;
  const occ=m=>{ m.material.transparent=false; m.userData.fade=1; M.occ.push(m); return m; };
  const wall=(x,z,w,d,h,c)=>{const m=occ(box(w,h,d,c||0x161d20,{rough:1,own:true}));
    m.geometry=boxWorldUV(m.geometry.clone(),w,h,d,4); m.material.map=conc;
    m.position.set(x,h/2,z); scene.add(m);};
  wall(0,-9.7,27,.5,3.4); wall(0,6.7,27,.5,3.4);
  wall(-13.5,-1.5,.5,17,3.4); wall(13.5,-1.5,.5,17,3.4);
  const lint=occ(box(8,.7,.6,0x1e262a,{own:true})); lint.position.set(5,3.05,-9.7); scene.add(lint);
  const ramp=box(8,.3,6,0x11161a,{rough:1}); ramp.position.set(5,-.1,-12.4); ramp.rotation.x=-.09; scene.add(ramp);
  // 十根柱子：鏡頭在人後面，柱子常常剛好擋在中間——每根各自能變淡
  [[-9.5,-1.5],[-9.5,3.5],[-4.5,-1.5],[-4.5,3.5],[1,-1.5],[1,3.5],[7,-1.5],[7,3.5],[11.4,-1.5],[11.4,3.5]]
    .forEach(([x,z])=>{ const m=occ(box(.8,3.4,.8,0xffffff,{rough:.92,own:true}));
      m.material.map=PT||(PT=pillarTex()); m.position.set(x,1.7,z); scene.add(m);
      aoDecal(x,z,2.0,2.0); });
  // 牆腳的暗：四面牆內側各一條
  aoDecal(0,-9.0,26.5,.9,0,'strip'); aoDecal(0,6.0,26.5,.9,Math.PI,'strip');
  aoDecal(-12.8,-1.5,16.5,.9,Math.PI/2,'strip'); aoDecal(12.8,-1.5,16.5,.9,-Math.PI/2,'strip');

  // 藥局
  const bench=box(4.4,.9,1.5,0x3a3226,{rough:.55,metal:.15});
  bench.position.set(BENCH[0],.45,BENCH[1]); scene.add(bench);
  aoDecal(BENCH[0],BENCH[1],5.4,2.4);
  aoDecal(BENCH[0]-.2,BENCH[1]-1.95,5.6,1.2);           // 藥品架靠牆那一排
  const top=new THREE.Mesh(new THREE.BoxGeometry(4.5,.07,1.6),
    new THREE.MeshStandardMaterial({color:0xd8cbaa,roughness:.3,emissive:0x4a3a1c,emissiveIntensity:.55}));
  top.position.set(BENCH[0],.93,BENCH[1]); top.castShadow=true; scene.add(top); M.bench=top;
  // 處方籃：高度隨佇列
  for (let i=0;i<10;i++){
    const s=box(.62,.07,.44,0xf0e8d4,{rough:.62,emissive:0x4a3c22,ei:.7});
    s.position.set(BENCH[0]+1.6,1.05+i*.075,BENCH[1]+.15);
    s.rotation.y=fxRnd(-.09,.09); s.visible=false; scene.add(s); M.baskets.push(s);
  }
  const tray=box(.76,.07,.56,0x4a4238); tray.position.set(BENCH[0]+1.6,1.0,BENCH[1]+.15); scene.add(tray);
  const hood=box(1.5,1.0,.9,0x2b3336,{rough:.45,metal:.3});
  hood.position.set(BENCH[0]+2.6,.5,BENCH[1]-.2); scene.add(hood);
  const hg=new THREE.Mesh(new THREE.PlaneGeometry(1.4,.6),
    new THREE.MeshBasicMaterial({color:0x8fd6e4,transparent:true,opacity:.16}));
  hg.position.set(BENCH[0]+2.6,.72,BENCH[1]+.26); scene.add(hg);
  const grind=box(.34,.4,.34,0x4a4238); grind.position.set(BENCH[0]-1.6,1.15,BENCH[1]); scene.add(grind);
  const scl=box(.42,.1,.34,0x2e3538); scl.position.set(BENCH[0]-.8,1.0,BENCH[1]); scene.add(scl);
  // 藥品架上的 33 個藥盒用 InstancedMesh 一次畫完，而不是 33 個 draw call
  const catK=Object.keys(CATS);
  for (let s=0;s<3;s++){
    const sh=box(4.6,.09,.55,0x2a3134); sh.position.set(BENCH[0]-.2,.75+s*.72,BENCH[1]-1.9); scene.add(sh);
  }
  {
    const N=33;
    const im=new THREE.InstancedMesh(new THREE.BoxGeometry(.3,.4,.4),
      new THREE.MeshStandardMaterial({roughness:.8}), N);
    im.castShadow=true; im.receiveShadow=true;
    const m=new THREE.Matrix4(), c=new THREE.Color();
    for (let s=0;s<3;s++) for (let i=0;i<11;i++){
      const idx=s*11+i;
      m.makeTranslation(BENCH[0]-2.3+i*.42, 1.0+s*.72, BENCH[1]-1.9);
      im.setMatrixAt(idx,m);
      c.set(CATS[catK[idx%catK.length]].c).multiplyScalar(.55);
      im.setColorAt(idx,c);
    }
    im.instanceMatrix.needsUpdate=true; if (im.instanceColor) im.instanceColor.needsUpdate=true;
    im.frustumCulled=false;                         // 實體散在架上，網格原點在場地中央：不能用原點判斷是否在畫面內
    scene.add(im); M.shelfIM=im;
  }
  const sb=occ(box(4.9,2.5,.14,0x1a2124,{own:true})); sb.position.set(BENCH[0]-.2,1.25,BENCH[1]-2.16); scene.add(sb);
  const cab=box(1.0,1.7,.6,0x2a2226,{rough:.65,metal:.2});
  cab.position.set(BENCH[0]+2.6,.85,BENCH[1]-1.9); scene.add(cab);
  aoDecal(BENCH[0]+2.6,BENCH[1]-1.9,1.6,1.2);
  const lock=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),
    new THREE.MeshStandardMaterial({color:0xb8586b,emissive:0xb8586b,emissiveIntensity:1.3}));
  lock.position.set(BENCH[0]+2.6,1.05,BENCH[1]-1.58); scene.add(lock); M.lock=lock;
  // 調劑檯下的光暈：讓那盞燈真的在地上留下一圈
  const pool=new THREE.Mesh(new THREE.CircleGeometry(3.4,40),
    new THREE.MeshBasicMaterial({color:0xffcf8a,transparent:true,opacity:.075,depthWrite:false}));
  pool.rotation.x=-Math.PI/2; pool.position.set(BENCH[0],.02,BENCH[1]+.4); scene.add(pool); M.pool=pool;
  // 領藥窗口
  // 窗檯壓低到 1 公尺，來領藥的人才會露在檯面上方
  const win=box(.18,1.0,2.4,0x232b2e); win.position.set(-3.05,.5,WINDOW[1]); scene.add(win);
  const sill=box(.52,.1,2.4,0x3a3226,{emissive:0x2a2010,ei:.9}); sill.position.set(-2.92,1.03,WINDOW[1]); scene.add(sill);
  const winTop=box(.22,.55,2.4,0x1b2225); winTop.position.set(-3.05,2.2,WINDOW[1]); scene.add(winTop);
  [-1.15,1.15].forEach(z=>{ const post=box(.2,1.2,.16,0x1b2225);
    post.position.set(-3.05,1.55,WINDOW[1]+z); scene.add(post); });
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.34),
    new THREE.MeshBasicMaterial({map:textTex('領　藥','#0e1416','#d99a3c'),transparent:true}));
  sign.position.set(-3.18,2.2,WINDOW[1]); sign.rotation.y=-Math.PI/2; scene.add(sign);
  const wl=new THREE.PointLight(0xffc98a,.85,6,2); wl.position.set(-2.4,2.0,WINDOW[1]);
  scene.add(wl); M.winLight=wl;
  // 地面的排隊線
  for (let i=0;i<4;i++){
    const ln=new THREE.Mesh(new THREE.PlaneGeometry(.5,.07),
      new THREE.MeshBasicMaterial({color:0x4a4231,transparent:true,opacity:.55}));
    ln.rotation.x=-Math.PI/2; ln.position.set(-2.0+i*0.9,.025,WINDOW[1]); scene.add(ln);
  }

  // 庫備品區：冰箱
  const fr=box(1.2,2.0,1.0,0x2b3437,{rough:.4,metal:.35});
  fr.position.set(FRIDGE[0],1.0,FRIDGE[1]); scene.add(fr);
  aoDecal(FRIDGE[0],FRIDGE[1],1.9,1.7);
  const fc=document.createElement('canvas'); fc.width=256; fc.height=128;
  M.fctx=fc.getContext('2d'); M.ftex=new THREE.CanvasTexture(fc);
  const fp=new THREE.Mesh(new THREE.PlaneGeometry(.78,.42),
    new THREE.MeshBasicMaterial({map:M.ftex,transparent:true}));
  fp.position.set(FRIDGE[0]+.62,1.45,FRIDGE[1]); fp.rotation.y=Math.PI/2; scene.add(fp);
  M.fglow=new THREE.PointLight(0x4fa8b8,.7,4.5,2);
  M.fglow.position.set(FRIDGE[0]+.9,1.45,FRIDGE[1]); scene.add(M.fglow);
  for (let i=0;i<3;i++){const r=box(2.2,.09,.6,0x263033); r.position.set(-10.2,.6+i*.7,-7.6); scene.add(r);}
  // 發電機
  const gen=box(1.7,1.25,1.1,0x33302a,{rough:.9}); gen.position.set(-12.0,.62,-2.4); scene.add(gen);
  aoDecal(-12.0,-2.4,2.5,1.9);
  M.genLed=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),
    new THREE.MeshStandardMaterial({color:0x4f9268,emissive:0x4f9268,emissiveIntensity:2}));
  M.genLed.position.set(-12.0,1.32,-1.85); scene.add(M.genLed);
  // 行政區白板
  const wb=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.3),
    new THREE.MeshStandardMaterial({color:0xc8cfc9,roughness:.5,emissive:0x20262a,emissiveIntensity:.6}));
  wb.position.set(-10.5,1.9,-8.9); scene.add(wb);
  // 留觀 10 床＋病人
  for (let i=0;i<10;i++){
    const bx=6.3+(i%5)*1.6, bz=-2.4+Math.floor(i/5)*4.6;
    const b=box(.82,.36,2.0,0x232e31,{rough:.8}); b.position.set(bx,.18,bz); scene.add(b);
    aoDecal(bx,bz,1.35,2.6);
    if (i<7){ const pp=person([0xb0453c,0xc09a3e,0x4a8a62][i%3],true,{skin:SKIN[i%SKIN.length],trouser:0x39423f,lo:true});
      pp.position.set(bx,.36,bz); scene.add(pp);
      const bl=box(.78,.28,1.0,[0x5f6b66,0x6b6458,0x58626b][i%3],{rough:.95});   // 毯子蓋到腰：上衣的檢傷顏色要看得到
      bl.position.set(bx,.6,bz+.52); bl.userData.life=1; scene.add(bl); }
    const iv=box(.05,1.5,.05,0x39454a); iv.position.set(bx+.6,.75,bz-.7); scene.add(iv);
    const bag=box(.16,.24,.08,0x9fd6cf,{emissive:0x1a2a28}); bag.position.set(bx+.6,1.42,bz-.7); scene.add(bag);
    if (i<7){                                   // 點滴管：從袋子垂下來，繞一個弧，接到病人手上
      tube([bx+.6,1.3,bz-.7],[bx+.56,.86,bz-.62],.008,0xcfe3e0);
      tube([bx+.56,.86,bz-.62],[bx+.3,.6,bz-.38],.008,0xcfe3e0); }
  }
  // 氧氣鋼瓶
  [[3.6,-8.2],[4.2,-8.2],[-2.4,4.6]].forEach(([x,z])=>{
    const c=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.9,12),
      new THREE.MeshStandardMaterial({color:0x2f6b4f,roughness:.5,metalness:.35}));
    c.position.set(x,.45,z); c.castShadow=true; scene.add(c);
  });
  // 公共空間的候診家屬
  [[-.6,1.6],[.3,2.2],[1.4,1.2],[2.2,2.6],[-1.2,3.4],[-.2,4.6],[2.6,4.2],[1.0,3.4]].forEach(([x,z],i)=>{
    const CIV=[0x6d7a74,0x7d6f62,0x5f6d78,0x7a6b74,0x6b7566,0x84796a,0x5d6a6a,0x726a5e];
    const sit = i<6;                       // 有椅子的就坐著，站著的是還在等叫號的
    const g=person(CIV[i%CIV.length], false,
      {trouser:[0x2b3236,0x33302a,0x2a2f38][i%3], skin:SKIN[i%SKIN.length],
       cap: i===2?0x4a4238 : null, pack: i===5?0x4b4238 : null, sit, lo:true});
    g.position.set(x,0,z); g.rotation.y = sit ? (Math.PI*1.1+fxRnd(-.35,.35)) : fxRnd(0,6.2);
    scene.add(g);
    if (sit){                               // 折疊椅：椅面加靠背
      const ch=box(.52,.05,.5,0x2a3236,{rough:.8}); ch.position.set(x,.42,z); scene.add(ch);
      const bk=box(.52,.44,.05,0x2a3236,{rough:.8}); bk.position.set(x,.64,z-.24); scene.add(bk);
      if (!small) [[-.22,-.2],[.22,-.2],[-.22,.2],[.22,.2]].forEach(([ox,oz])=>{
        const lg=box(.035,.42,.035,0x39423f,{rough:.7,metal:.3});
        lg.position.set(x+ox,.21,z+oz); scene.add(lg); });
    }
  });

  // 行政區：站長坐在折疊桌前
  {
    const g=person(0xbdb6a4,false,{trouser:0x3a4247,skin:SKIN[1],sit:true,badge:0xc9a24e,lo:true});
    g.position.set(-10.5,0,-6.6); g.rotation.y=Math.PI*0.95; scene.add(g);
    const ch=box(.52,.05,.5,0x2a3236); ch.position.set(-10.5,.42,-6.6); scene.add(ch);
    const bk=box(.52,.44,.05,0x2a3236); bk.position.set(-10.5,.64,-6.36); scene.add(bk);
  }
  // 檢傷掛號桌後面坐著一位護理師
  {
    const g=person(ROLECOL.nurse,false,{trouser:0x39505a,cap:0xdfe6e2,skin:SKIN[2],sit:true,lo:true});
    g.position.set(-.4,0,-4.5); g.rotation.y=0; scene.add(g);
    const ch=box(.52,.05,.5,0x2a3236); ch.position.set(-.4,.42,-4.5); scene.add(ch);
    const bk=box(.52,.44,.05,0x2a3236); bk.position.set(-.4,.64,-4.26); scene.add(bk);
  }
  // 走動的隊員
  const roam=[['doc','張醫師',[-5,-2]],['doc','何醫師',[8,1]],['doc','林醫師',[-6,4]],
    ['nurse','李護理師',[7,-3]],['nurse','蘇護理師',[-4,3]],['nurse','周護理師',[10,3]],
    ['vol','吳志工',[0,-7.5]],['psy','葉心理師',[2,4.5]],['lab','汪醫檢師',[-11,-6]],
    ['rad','孫放射師',[11,-2]]];
  const ROLEKIT={doc:{trouser:0x3a4247,badge:0x8fd6c9,skin:SKIN[0],coat:true},
    nurse:{trouser:0x39505a,cap:0xdfe6e2,skin:SKIN[2]},
    psy:{trouser:0x3a4440,badge:0x93d9ae,skin:SKIN[3]},
    lab:{trouser:0x3c3a48,badge:0xc3a2dd,skin:SKIN[1]},
    rad:{trouser:0x39404c,badge:0x9fb0dd,skin:SKIN[2]},
    vol:{trouser:0x3a4038,vest:0x6f8a5f,band:0xd9c05e,skin:SKIN[1]}};
  roam.forEach(([r,name,p],i)=>{
    const g=person(ROLECOL[r], false, ROLEKIT[r]||{}); g.position.set(p[0],0,p[1]); scene.add(g);
    // 一開始就站在自己該在的某個位置上（不是隨便一點：那樣第一趟可能直接穿過柱子）
    const L0=POI[r]||POI.nurse, st=L0[i%L0.length], q=[st[0],st[1]];
    g.position.set(q[0],0,q[1]); g.rotation.y=st[2];
    M.npcs.push({g,name,role:r,pos:q,route:[],poi:st,stay:fxRnd(2,14),cool:fxRnd(0,40),carry:st[4]==='pick'});
  });
  /* 停電後的手電筒：一道往前下方打的光束、地上一圈光、手上一點亮。
     不是真的燈（那會讓燈數改變、所有材質重新編譯），是加法混合的半透明網格，平常藏起來。 */
  M.torchMat={
    beam:new THREE.MeshBasicMaterial({color:0xfff1d6,transparent:true,opacity:.15,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),
    pool:new THREE.MeshBasicMaterial({color:0xfff1d6,transparent:true,opacity:.32,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}),
  };
  const torch=g=>{
    const t=new THREE.Group(); t.position.set(.18,1.0,.25);
    const beam=new THREE.Mesh(geo('torchB',()=>new THREE.ConeGeometry(.5,2.6,14,1,true).translate(0,-1.3,0)),M.torchMat.beam);
    beam.rotation.x=-1.13; t.add(beam);
    const pool=new THREE.Mesh(geo('torchP',()=>new THREE.CircleGeometry(.62,20).rotateX(-Math.PI/2)),M.torchMat.pool);
    pool.position.set(-.18,-.96,2.15); pool.scale.set(1,1,1.6); pool.renderOrder=2; t.add(pool);
    const body=box(.05,.05,.16,0x2a2e30,{rough:.5,metal:.4}); body.position.set(0,0,0); t.add(body);
    const lens=glowSprite(0xfff1d6,.45,.95); lens.position.set(0,0,.1); t.add(lens);     // 燈頭那一點亮
    t.visible=false; g.add(t); g.userData.torch=t; return t; };
  M.npcs.forEach(n=>torch(n.g));
  // 志工搬的那一箱物資：兩手抱在胸前，平常藏起來
  M.npcs.filter(n=>n.role==='vol').forEach(n=>{
    const bx=box(.46,.3,.34,0x8a7a5e,{rough:.9}); bx.position.set(0,1.02,.34); bx.visible=false;
    n.g.add(bx); n.g.userData.carryBox=bx; });
  // 諮詢者：需要時才出現在領藥窗口
  M.consult=person(0xd9a06b,false,{own:true}); M.consult.position.set(WINDOW[0]+.4,0,WINDOW[1]);
  M.consult.visible=false; scene.add(M.consult);
  { const bx=box(.5,.32,.38,0x8a7a5e,{rough:.9}); bx.position.set(0,1.0,.36); bx.visible=false;   // 搜刮回來的那一箱
    M.consult.add(bx); M.consult.userData.carryBox=bx; }
  // 維安：每一種先做一個，藏起來。有人經過的時候才出現
  M.sec = SECURITY.map(sp=>{
    const k=sp.kit;
    const g=person(k.col, false, {trouser:k.trouser, helmet:k.helmet, cap:k.cap,
      vest:k.vest, band:k.band, skin:SKIN[k.skin||0], pack: sp.k==='en'?0x5a5648:null});
    g.visible=false; scene.add(g);
    const tag=new THREE.Mesh(new THREE.PlaneGeometry(1.0,.26),
      new THREE.MeshBasicMaterial({map:textTex(sp.name,'#12181b','#'+(k.band||0x9aa89f).toString(16).padStart(6,'0')),
        transparent:true, depthTest:false}));
    tag.position.y=2.12; g.add(tag); g.userData.tag=tag;
    return g; });

  dressStation(small);
  dressWalls(small);
  dressCrowd(small);
  dressMedical(small);

  // 燈光
  /* 原本是一盞平的環境光（0.58），所有東西四面一樣亮，人看起來是剪紙。
     改成上冷下暗的半球光：頭肩亮、腳邊暗，形體出得來，整體亮度差不多。 */
  M.amb=new THREE.AmbientLight(0x384b50,.16); scene.add(M.amb);
  M.hemi=new THREE.HemisphereLight(0x5f7c86,0x14110d,.50); scene.add(M.hemi);
  const rim=new THREE.DirectionalLight(0x5f7f88,.22); rim.position.set(-10,6,10); scene.add(rim);
  const key=new THREE.DirectionalLight(0x93a8ad,.30); key.position.set(6,18,2);
  key.castShadow=true; key.shadow.mapSize.set(small?512:1024,small?512:1024); key.shadow.bias=-0.0006;
  key.shadow.camera.left=-18; key.shadow.camera.right=18;
  key.shadow.camera.top=16; key.shadow.camera.bottom=-16; key.shadow.camera.far=44;
  scene.add(key);
  M.work=new THREE.SpotLight(0xffd9a0,2.6,13,Math.PI/4.4,.55,1.6);
  M.work.position.set(BENCH[0],3.15,BENCH[1]+.2);
  M.work.target.position.set(BENCH[0],.9,BENCH[1]);
  M.work.castShadow=true; M.work.shadow.mapSize.set(small?256:1024,small?256:1024); M.work.shadow.radius=3; M.work.shadow.bias=-0.001;
  scene.add(M.work); scene.add(M.work.target);
  const shade=box(1.0,.12,.7,0x30281c); shade.position.set(BENCH[0],3.2,BENCH[1]+.2); scene.add(shade);
  // 看得見的光錐：整個地下室裡，只有這一塊是亮的
  {
    const cone=new THREE.Mesh(new THREE.ConeGeometry(1.45,1.95,20,1,true),
      new THREE.MeshBasicMaterial({color:0xffce8a, transparent:true, opacity:.028,
        blending:THREE.AdditiveBlending, side:THREE.DoubleSide, depthWrite:false}));
    cone.position.set(BENCH[0],2.22,BENCH[1]+.2); scene.add(cone); M.cone=cone;
    const pool=new THREE.Mesh(new THREE.CircleGeometry(1.7,26),
      new THREE.MeshBasicMaterial({color:0xffd9a0, transparent:true, opacity:.075,
        blending:THREE.AdditiveBlending, depthWrite:false}));
    pool.rotation.x=-Math.PI/2; pool.position.set(BENCH[0],0.03,BENCH[1]+.2); scene.add(pool);
  }
  /* 現場的東西：地下室不是空的。有人搬進來的、還沒拆的、臨時湊出來的。 */
  {
    const P=[];
    const stool=(x,z,c)=>{ const g=new THREE.Group();
      const top=new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.06,10),
        new THREE.MeshStandardMaterial({color:c,roughness:.8})); top.position.y=.45; g.add(top);
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,.45,7),
        new THREE.MeshStandardMaterial({color:0x3a4448,roughness:.7,metalness:.3}));
      leg.position.y=.22; g.add(leg); g.position.set(x,0,z); g.castShadow=true; return g; };
    P.push(stool(BENCH[0]-1.0, BENCH[1]+2.0, 0x6b5a3e));
    P.push(stool(WINDOW[0]-1.5, WINDOW[1]+1.2, 0x4b5256));
    // 補給推車
    const cart=new THREE.Group();
    const deck=box(1.1,.06,.62,0x59636a); deck.position.y=.72; cart.add(deck);
    const deck2=box(1.06,.05,.58,0x4a5359); deck2.position.y=.36; cart.add(deck2);
    [[-.48,-.24],[.48,-.24],[-.48,.24],[.48,.24]].forEach(([x,z])=>{
      const p=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.72,6),
        new THREE.MeshStandardMaterial({color:0x394247,metalness:.4,roughness:.6}));
      p.position.set(x,.36,z); cart.add(p); });
    [[-.3,.9,0x8a9aa0],[.28,.62,0xb0a184]].forEach(([x,h,c])=>{
      const bx=box(.42,.26,.36,c); bx.position.set(x,h,0); cart.add(bx); });
    cart.position.set(BENCH[0]+2.4, 0, BENCH[1]+2.6); cart.rotation.y=.3; P.push(cart);
    // 還沒拆的紙箱
    [[-9.4,-3.2,.55,0x7d6f57],[-9.0,-3.6,.42,0x6d6250],[-9.6,-2.6,.48,0x84775e],
     [3.4,-8.4,.5,0x776952],[3.9,-8.1,.38,0x6a5f4b]].forEach(([x,z,sz,c])=>{
      const b2=box(sz,sz*.78,sz*.84,c); b2.position.set(x,sz*.39,z);
      b2.rotation.y=fxRnd(-.5,.5); b2.castShadow=true; P.push(b2); });
    // 牆上的時鐘與白板
    const clockF=new THREE.Mesh(new THREE.CircleGeometry(.28,20),
      new THREE.MeshStandardMaterial({color:0xd8ddda,roughness:.85,emissive:0x1b2124}));
    clockF.position.set(BENCH[0]+0.2,2.62,BENCH[1]-2.15); P.push(clockF);
    const board=box(2.2,1.25,.05,0x1f2a2e);
    board.position.set(WINDOW[0]-2.6,1.85,WINDOW[1]-1.9); P.push(board);
    P.forEach(o=>{o.receiveShadow=true; scene.add(o);});
  }

  [[-10.5,-6.4,.5],[0,-6.6,.5],[5.5,-6.6,.42],[-5,3,.42],[2,2,.46],[9.5,1,.46],
   [1.5,4.6,.34],[10.5,4.0,.32],[-11,3.2,.3]].forEach(([x,z,i])=>{
    /* 照明範圍從 15 公尺收到 9.5：原本每一處地面同時被四五盞燈照到，整片一樣亮、
       人的頭肩被打成白色。收短之後燈下亮、燈與燈之間暗，地下室該有的樣子。 */
    const l=new THREE.PointLight(0x8fb0b8,i*1.45,9.5,1.7); l.position.set(x,3.0,z);
    l.userData.base=i*1.45; scene.add(l); M.lights.push(l);
  });
  /* 廢棄物區那一支日光燈管快壞了：大部分時間正常，偶爾閃兩下。
     發電機油快見底時（20 公升以下）全站的燈都跟著不穩。 */
  M.flick=M.lights[M.lights.length-1]; M.flick.userData.next=4;
  M.lights.forEach(l=>{ l.userData.home=l.position.clone(); });
  /* ── 緊急照明 ──────────────────────────────
     停電（打擊或柴油用罄）之後，發電機不會再起來，這一班剩下的時間都靠它：
     ・牆上的雙頭緊急照明燈（電池）：八組，燈頭朝下往外打出兩道光；
     ・牆腳的蓄光帶：平常是暗綠色的漆，停電後發亮，標出牆在哪裡；
     ・出口指示燈：一直亮著，停電時更顯眼。
     不另外加燈：九盞天花板燈在停電時搬到緊急燈的位置、換成冷白色，
     燈的數量不變，材質就不用重新編譯，也不會因此掉幀。 */
  M.emg={lamps:[], glows:[]};
  M.emg.beamMat=new THREE.MeshBasicMaterial({color:0xdfe8ff,transparent:true,opacity:0,
    blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
  M.emg.stripMat=new THREE.MeshBasicMaterial({color:0x2c4436,transparent:true,opacity:.95});
  const beamG=new THREE.ConeGeometry(.85,2.3,18,1,true).translate(0,-1.15,0);
  [[-10.5,-9.45,0],[-5.6,-9.45,0],[0,-9.45,0],[11,-9.45,0],[1.5,6.45,Math.PI],[9,6.45,Math.PI],
   [-13.25,-1.5,Math.PI/2],[13.25,0,-Math.PI/2]].forEach(([x,z,ry])=>{
    const L=new THREE.Group(); L.position.set(x,0,z); L.rotation.y=ry;
    const body=box(.4,.2,.11,0xc9cdc8,{rough:.5}); body.position.set(0,2.56,.06); L.add(body);
    const led=box(.04,.03,.02,0x3fd46a,{rough:.4,emissive:0x3fd46a,ei:1.2}); led.position.set(.13,2.6,.12); L.add(led);
    [-.12,.12].forEach(hx=>{
      const h=new THREE.Mesh(geo('emgHead',()=>new THREE.CylinderGeometry(.055,.045,.1,10)),stdMat(0xb9beb9,.45));
      h.position.set(hx,2.44,.12); h.rotation.x=.9; L.add(h);
      const bm=new THREE.Mesh(beamG,M.emg.beamMat);         // 光束：往下、往外、略為張開
      bm.position.set(hx,2.42,.16); bm.rotation.set(-.62,0,hx<0?.42:-.42); L.add(bm);
    });
    scene.add(L);
    const fx=Math.sin(ry), fz=Math.cos(ry);
    M.emg.lamps.push(new THREE.Vector3(x+fx*.8,2.15,z+fz*.8));
    const gl=glowSprite(0xe8f0ff,.9,.75); gl.position.set(x+fx*.2,2.44,z+fz*.2); gl.visible=false; M.emg.glows.push(gl);
  });
  // 牆腳的蓄光帶（貼在四面牆的內側）
  [[0,-9.43,26,0],[0,6.43,26,Math.PI],[-13.23,-1.5,15.6,Math.PI/2],[13.23,-1.5,15.6,-Math.PI/2]].forEach(([x,z,w,ry])=>{
    const st=new THREE.Mesh(new THREE.PlaneGeometry(w,.06),M.emg.stripMat);
    st.position.set(x,.32,z); st.rotation.y=ry; scene.add(st); });
  // 出口指示燈的綠光
  M.emg.exit=[glowSprite(0x5fe08a,1.1,.28), glowSprite(0x5fe08a,.9,.28)];
  M.emg.exit[0].position.set(8.6,2.3,-9.3); M.emg.exit[1].position.set(-1.6,2.5,-9.3);
  M.power={mode:'main',t:0};
  // 粉塵
  const dg=new THREE.BufferGeometry(); const N=260, a=new Float32Array(N*3);
  for (let i=0;i<N;i++){a[i*3]=fxRnd(-14,14); a[i*3+1]=fxRnd(.2,3.2); a[i*3+2]=fxRnd(-11,7);}
  dg.setAttribute('position',new THREE.BufferAttribute(a,3));
  // 粉塵改成柔邊的圓點（原本是方塊），近大遠小
  const softDot=(()=>{ const c=document.createElement('canvas'); c.width=c.height=32;
    const g=c.getContext('2d'), gr=g.createRadialGradient(16,16,0,16,16,16);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.4,'rgba(255,255,255,.5)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr; g.fillRect(0,0,32,32); return new THREE.CanvasTexture(c); })();
  dust=new THREE.Points(dg,new THREE.PointsMaterial({color:0xc8b48a,size:.06,map:softDot,transparent:true,
    opacity:.32,depthWrite:false}));
  scene.add(dust);
  /* 工作燈光錐裡飄的灰：只有那一塊看得到，暖色、加法混合，緩緩轉 */
  {
    const n=small?40:90, mg=new THREE.BufferGeometry(), ma=new Float32Array(n*3);
    for (let i=0;i<n;i++){ const y=fxRnd(.95,3.0), r=Math.sqrt(Math.random())*(.15+(3.1-y)*.62), t=fxRnd(0,6.283);
      ma[i*3]=Math.cos(t)*r; ma[i*3+1]=y; ma[i*3+2]=Math.sin(t)*r; }
    mg.setAttribute('position',new THREE.BufferAttribute(ma,3));
    M.motes=new THREE.Points(mg,new THREE.PointsMaterial({color:0xffd9a0,size:.045,map:softDot,transparent:true,
      opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending}));
    M.motes.position.set(BENCH[0],0,BENCH[1]+.2); scene.add(M.motes);
  }
  // 光暈：工作燈、窗口的燈、冷藏庫面板、管制櫃的鎖、發電機燈號
  M.glows={
    work: glowSprite(0xffd9a0,1.5,.55),
    win:  glowSprite(0xffc98a,1.1,.35),
    fr:   glowSprite(0x4fa8b8,1.3,.40),
    lock: glowSprite(0xb8586b,.45,.55),
    gen:  glowSprite(0x4f9268,.4,.6),
  };
  M.glows.work.position.set(BENCH[0],3.06,BENCH[1]+.2);
  M.glows.win.position.set(-2.4,2.0,WINDOW[1]);
  M.glows.fr.position.set(FRIDGE[0]+.66,1.45,FRIDGE[1]);
  M.glows.lock.position.set(BENCH[0]+2.6,1.05,BENCH[1]-1.52);
  M.glows.gen.position.set(-12.0,1.32,-1.8);
  // 打擊碎屑
  const bg=new THREE.BufferGeometry(); const B=170, ba=new Float32Array(B*3);
  for (let i=0;i<B;i++){ba[i*3]=fxRnd(-13,-7); ba[i*3+1]=fxRnd(0,3); ba[i*3+2]=fxRnd(-5,1);}
  bg.setAttribute('position',new THREE.BufferAttribute(ba,3));
  debrisPts=new THREE.Points(bg,new THREE.PointsMaterial({color:0xb0a08a,size:.09,transparent:true,opacity:0}));
  scene.add(debrisPts);
  // 玩家（藥師，白袍）
  M.player=person(0xe0dacb,false,{coat:true,exact:true,hair:0x1c1714,long:false});
  const ring=new THREE.Mesh(new THREE.RingGeometry(.5,.6,26),
    new THREE.MeshBasicMaterial({color:0xd99a3c,side:THREE.DoubleSide,transparent:true,opacity:.6}));
  ring.rotation.x=-Math.PI/2; ring.position.y=.05; M.player.add(ring);
  scene.add(M.player);
  { const t=new THREE.Group(); t.position.set(.18,1.0,.25);              // 藥師自己的手電筒（離開檯燈範圍才拿出來）
    const beam=new THREE.Mesh(geo('torchB',()=>new THREE.ConeGeometry(.5,2.6,14,1,true).translate(0,-1.3,0)),M.torchMat.beam);
    beam.rotation.x=-1.13; t.add(beam);
    const pool=new THREE.Mesh(geo('torchP',()=>new THREE.CircleGeometry(.62,20).rotateX(-Math.PI/2)),M.torchMat.pool);
    pool.position.set(-.18,-.96,2.15); pool.scale.set(1,1,1.6); pool.renderOrder=2; t.add(pool);
    t.visible=false; M.player.add(t); M.player.userData.torch=t; }
  // 碎屑每次打擊都從原本的高度落下
  M.debrisY=Float32Array.from({length:B},(_,i)=>ba[i*3+1]);
  initStrikeFx(small);
  optimizeStatic();
  ppInit(); PP.on=PP.ok;
  redrawTextOnFonts();
  onResize();
  // 視窗或宿主容器變動時重算斷點；斷點一變版面就換，3D 也要重新量一次
  const relayout=()=>{ const changed=layoutClass(); onResize(); if (changed) dirty.detail=dirty.q=true; };
  window.addEventListener('resize',relayout);
  window.addEventListener('orientationchange',()=>setTimeout(relayout,180));
  [120,400,1200].forEach(ms=>setTimeout(relayout,ms));   // 宿主容器晚一點才定尺寸也接得住
  if (window.ResizeObserver) new ResizeObserver(relayout).observe(document.documentElement);
}
/* ---------- 靜態合併 ----------
   場景搭好之後，不會動、不會換色、不會藏起來的網格，依材質（與是否投影）
   合併成一個網格。原本主畫面加兩張陰影貼圖每幀要 500 多次 draw call，
   合併後剩下一小部分。會動的、會改的東西列在 keep 裡，原封不動。
   不動的物件同時關掉 matrixAutoUpdate，每幀不再重算六百多個矩陣。 */
function optimizeStatic(){
  const keep=new Set(), dyn=new Set();
  const K=o=>{ if (o && o.isObject3D) keep.add(o); };
  [M.player,M.consult,M.bench,M.lock,M.genLed,M.pool,M.cone,M.work,M.winLight,M.fglow,dust,debrisPts,M.motes]
    .forEach(K);
  Object.values(M.glows||{}).forEach(K);
  if (M.emg) [...M.emg.glows,...M.emg.exit].forEach(K);
  [M.baskets,M.labels,M.occ,M.sec,M.lights].forEach(a=>(a||[]).forEach(K));
  [M.sift,M.burst,M.rubble,M.shelfIM].forEach(K);
  M.npcs.forEach(n=>K(n.g));
  [M.player,M.consult,dust,M.motes,...M.sec,...M.npcs.map(n=>n.g)].forEach(o=>dyn.add(o));
  scene.updateMatrixWorld(true);
  /* 分組：沒有貼圖的實心材質不看顏色、只看質感（粗糙度與金屬度取到 0.05），
     顏色烘進頂點色，十幾種深灰色的箱子、桌腳、椅子就能併成同一個網格。
     有貼圖或半透明的，照材質本身分組。 */
  const q=x=>Math.round(x*20)/20;
  const sig=c=>{
    const m=c.material, sh='|'+(+c.castShadow)+(+c.receiveShadow)+'|'+c.renderOrder+'|'+m.side;
    if (!m.map && !m.transparent && (m.isMeshStandardMaterial||m.isMeshBasicMaterial))
      return (m.isMeshBasicMaterial?'B':`S${q(m.roughness)}|${q(m.metalness)}|${m.isBaked?0:m.emissive.getHex()}|${m.isBaked?0:m.emissiveIntensity}`)+sh;
    return m.uuid+sh;
  };
  /* 呼吸與晃動：每一個標了 life 的人或毯子，量出它在世界座標的高度範圍，配一個隨機相位，
     寫進每個頂點（phase, mode, 底部高度, 高度）。合併之後由頂點著色器依時間位移。 */
  const _bb=new THREE.Box3();
  scene.traverse(o=>{
    if (!o.userData.life || keep.has(o)) return;
    _bb.setFromObject(o);
    const v=[Math.random()*6.283, o.userData.life, _bb.min.y, Math.max(.05,_bb.max.y-_bb.min.y)];
    o.traverse(c=>{ if (c.isMesh) c.userData.lifeV=v; });
  });
  const groups=new Map();
  (function walk(o){
    for (const c of o.children){
      if (keep.has(c)) continue;
      if (c.isMesh && !c.isInstancedMesh && c.visible && !c.children.length &&
          !Array.isArray(c.material) && c.geometry && c.geometry.attributes.position){
        const k=sig(c);
        if (!groups.has(k)) groups.set(k,[]);
        groups.get(k).push(c);
      }
      walk(c);
    }
  })(scene);
  let merged=0;
  groups.forEach((list,k)=>{
    if (list.length<2) return;
    const m0=list[0].material, vc=!m0.map && !m0.transparent;
    let mat=m0;
    if (vc){
      mat = m0.isMeshBasicMaterial ? new THREE.MeshBasicMaterial({vertexColors:true, side:m0.side})
        : new THREE.MeshStandardMaterial({vertexColors:true, side:m0.side,
            roughness:q(m0.roughness), metalness:q(m0.metalness),
            emissive:m0.isBaked?0:m0.emissive, emissiveIntensity:m0.isBaked?1:m0.emissiveIntensity});
      mat.isBaked=true;
      if (list.some(m=>m.userData.lifeV) && mat.isMeshStandardMaterial) lifeShader(mat);
    }
    const bg=bakeGeo(list,m=>m.matrixWorld);
    if (!vc) bg.deleteAttribute('color');
    list.forEach(m=>m.parent.remove(m)); merged+=list.length;
    const mm=new THREE.Mesh(bg,mat);
    mm.castShadow=list[0].castShadow; mm.receiveShadow=list[0].receiveShadow;
    mm.renderOrder=list[0].renderOrder;
    scene.add(mm);
  });
  // 凍結不動的物件；會動的那幾棵樹（玩家、隊員、窗口前的人、維安、粉塵）照舊
  (function freeze(o){
    for (const c of o.children){
      if (dyn.has(c)) continue;
      c.updateMatrix(); c.matrixAutoUpdate=false;
      freeze(c);
    }
  })(scene);
  scene.updateMatrixWorld(true);
  M.merged=merged;
}
/* ---------- 隊員的日常 ----------
   原本每個人每隔幾秒挑一個隨機點直直走過去，會穿過病床與柱子，走到了也沒事做。
   現在每個職類有自己會去的地方（POI：[x, z, 到了面向哪, 1＝動手做事／0＝站著講話, 特殊]），
   走法是先沿著走道、再轉進去（L 形），走道選在柱列與床列之間的空檔。
   ・護理師：留觀床邊、診療床邊
   ・醫師：診療床、留觀床、檢傷桌
   ・志工：在庫備品區的架子拿物資，抱著箱子送到公共空間或檢傷（'pick'／'drop'）
   ・心理師：沿牆去看那些家庭，站著跟他們講話
   ・醫檢師、放射師：行政桌、冷藏庫、隔離帳篷、病床 */
const BEDSPOT=i=>{ const bx=6.3+(i%5)*1.6, bz=-2.4+Math.floor(i/5)*4.6; return [bx-.66,bz-.25,Math.PI/2,1]; };
const POI={
  nurse:[0,2,3,4,5,6].map(BEDSPOT).concat([[-6.6,-2.08,Math.PI,1],[-6.6,1.62,0,1],[4.6,-4.4,Math.PI,0]]),
  doc:[[-6.6,-2.08,Math.PI,1],[-6.6,1.62,0,1],BEDSPOT(0),BEDSPOT(5),BEDSPOT(3),[-.4,-4.35,Math.PI,0],[-3.4,3.85,0,0]],
  vol:[[-10.2,-6.85,Math.PI,1,'pick'],[1.8,4.7,0,1,'drop'],[-1.2,-4.3,Math.PI,1,'drop'],[3.0,-8.0,Math.PI,1,'drop']],
  psy:[[.4,4.85,0,0],[2.5,4.95,0,0],[-1.15,2.4,-Math.PI/2,0],[5.5,4.9,0,0],[3.9,1.6,Math.PI/2,0]],
  lab:[[-10.5,-6.75,Math.PI,1],[FRIDGE[0]+.95,FRIDGE[1],-Math.PI/2,1],[4.0,-5.0,Math.PI,1],BEDSPOT(4)],
  rad:[[5.5,-5.45,Math.PI,0],BEDSPOT(2),BEDSPOT(6),[-.4,-4.35,Math.PI,0],[-6.6,1.62,0,1]],
};
function npcRoute(a,b){
  // 兩端都在北邊那一排（行政、藥局、檢傷、隔離）就走 z=-4 那條線；否則走中央走道 z=0.1
  const zc = (a[1]<-3.9 && b[1]<-3.9) ? -4.0 : 0.1;
  const r=[[a[0],zc],[b[0],zc],[b[0],b[1]]];
  return r.filter((p,i)=>Math.hypot(p[0]-(i?r[i-1][0]:a[0]),p[1]-(i?r[i-1][1]:a[1]))>.05);
}
function stepNpc(n,dt){
  if (n.pauseT>0){ n.pauseT-=dt; return; }          // 剛斷電：站在原地
  const list=POI[n.role]||POI.nurse;
  if (!n.route.length){
    n.stay-=dt;
    if (n.poi){                                     // 站定了：慢慢轉向要面對的方向
      let d=n.poi[2]-n.g.rotation.y; d=Math.atan2(Math.sin(d),Math.cos(d));
      n.g.rotation.y+=d*Math.min(1,dt*3);
    }
    if (n.stay>0) return;
    // 志工：手上有東西就送出去，沒有就回架子拿
    let opts=list.filter(p=>p!==n.poi);
    if (n.role==='vol') opts = n.carry ? list.filter(p=>p[4]==='drop') : list.filter(p=>p[4]==='pick');
    n.poi=opts[Math.floor(Math.random()*opts.length)];
    n.route=npcRoute(n.pos,n.poi);
    return;
  }
  const t=n.route[0], dx=t[0]-n.pos[0], dz=t[1]-n.pos[1], d=Math.hypot(dx,dz);
  const sp=(n.carry?1.15:1.45)*dt;
  if (d<=sp){ n.pos[0]=t[0]; n.pos[1]=t[1]; n.route.shift();
    if (!n.route.length){                            // 到了
      n.stay = n.poi[3]===1 ? fxRnd(10,24) : fxRnd(8,16);
      if (n.poi[4]==='pick') n.carry=true;
      if (n.poi[4]==='drop') n.carry=false;
    }
  } else {
    n.pos[0]+=dx/d*sp; n.pos[1]+=dz/d*sp;
    let want=Math.atan2(dx,dz), dd=want-n.g.rotation.y; dd=Math.atan2(Math.sin(dd),Math.cos(dd));
    n.g.rotation.y+=dd*Math.min(1,dt*10);           // 轉彎不是瞬間的
  }
  n.g.position.set(n.pos[0],0,n.pos[1]);
}
/* 供電狀態：main 正常 → cut 斷電那一兩秒（全黑、燈管殘閃）→ emg 緊急照明。
   恢復供電（接續下一天、加了油）就直接回到 main。 */
function powerLights(now, wob){
  const P=M.power, E=M.emg;
  const setMode=m=>{
    P.mode=m; P.t=now;
    const emg=m==='emg';
    M.lights.forEach((l,i)=>{
      const to = emg && E.lamps[i] ? E.lamps[i] : l.userData.home;
      l.position.copy(to); l.updateMatrix();
      l.color.setHex(emg?0xdfe8ff:0x8fb0b8);
      l.distance = emg?8:9.5; l.decay = emg?1.5:1.7;
    });
    E.glows.forEach(g=>g.visible=emg);
    M.hemi.intensity = m==='main'?.50 : emg?.22:.08;
    M.amb.intensity  = m==='main'?.16 : emg?.07:.03;
    E.stripMat.color.setHex(m==='main'?0x2c4436:0x8affb4);
    E.exit.forEach(g=>g.material.opacity = m==='main'?.28:.75);
  };
  if (S.genOn && P.mode!=='main') setMode('main');
  if (!S.genOn && P.mode==='main'){ setMode('cut');
    M.npcs.forEach(n=>{ n.pauseT=fxRnd(1.4,2.6); });    // 斷電那一下：每個人都停住了 }
  }
  if (P.mode==='cut' && now-P.t>1600) setMode('emg');
  if (P.mode==='main'){ M.lights.forEach(l=>l.intensity=l.userData.base*wob); E.beamMat.opacity=0; return; }
  if (P.mode==='cut'){                      // 斷電：幾支燈管抽搐兩下就熄了
    const k=(now-P.t)/1600;
    M.lights.forEach((l,i)=>l.intensity = (k<.35 && Math.random()<.25) ? l.userData.base*.5 : 0);
    E.beamMat.opacity=0; return; }
  // 緊急照明：電池燈很穩，偶爾一下電壓下沉
  const sag = Math.random()<.004 ? .55 : 1;
  const on = Math.min(1,(now-P.t)/350);     // 繼電器跳起來，燈頭一下子亮
  M.lights.forEach((l,i)=>l.intensity = E.lamps[i] ? .62*on*sag : 0);
  E.beamMat.opacity=.05*on*sag;
}
/* 不會走動的人的生命感：合併後的頂點色材質多一段頂點著色器。
   mode 1（躺著、毯子）：越上面的頂點隨呼吸起伏越多，約 1.2 公分，一分鐘十幾次；
   mode 2（坐著、站著）：上半身隨高度平方輕輕晃，頭頂約 2 公分，每個人節奏不同。
   不拆網格、不加 draw call；陰影貼圖沒有跟著動，差 1–2 公分看不出來。 */
M.lifeU={value:0};
function lifeShader(mat){
  mat.onBeforeCompile=sh=>{
    sh.uniforms.uLife=M.lifeU;
    sh.vertexShader='attribute vec4 life;\nuniform float uLife;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      if (life.y>0.5){
        float h=clamp((transformed.y-life.z)/life.w,0.,1.);
        if (life.y<1.5) transformed.y+=sin(uLife*1.25+life.x)*.012*h;
        else { float h2=h*h;
          transformed.x+=sin(uLife*.55+life.x)*.022*h2;
          transformed.z+=cos(uLife*.43+life.x*1.7)*.016*h2; }
      }`);
  };
  mat.customProgramCacheKey=()=>'life';
}
/* 擋住鏡頭的柱子與牆變淡：從鏡頭往玩家的胸口與頭打射線，
   再往玩家左右各一公尺半打兩條——擋住身邊視野的柱子也一樣礙事。 */
const _ray=new THREE.Raycaster(), _rv=new THREE.Vector3(), _rt=new THREE.Vector3();
function fadeOccluders(dt){
  if (!M.occ) return;
  const hit=new Set();
  const cs=Math.cos(player.yaw), sn=Math.sin(player.yaw), side=player.wide?3:1.5;
  for (const [ox,y] of [[0,.9],[0,1.7],[-side,1.2],[side,1.2]]){
    _rt.set(player.pos[0]+cs*ox,y,player.pos[1]-sn*ox);
    _rv.subVectors(_rt,cam.position); const d=_rv.length(); _rv.divideScalar(d);
    _ray.set(cam.position,_rv); _ray.far=d-.35;
    _ray.intersectObjects(M.occ,false).forEach(h=>hit.add(h.object));
  }
  const k=Math.min(1,dt*9);
  M.occ.forEach(m=>{
    const want=hit.has(m)?.16:1, u=m.userData;
    if (Math.abs(u.fade-want)<.002) return;
    u.fade+= (want-u.fade)*k; if (Math.abs(u.fade-want)<.01) u.fade=want;
    const t=u.fade<.995;
    m.material.opacity=u.fade; m.material.transparent=t; m.material.depthWrite=!t;
  });
}
/* ---------- 空襲 ----------
   遊戲裡空襲分四段：遠處嗡鳴（2）→ 低空盤旋（3）→ 打擊（4）。畫面跟著走：
   ・2、3 段：天花板不時落下細灰；3 段偶爾一下輕微的震動。
   ・打擊：一瞬白光、所有燈一閃；配電室那一側的天花板掉下幾塊水泥，落地後留著；
     配電室與藥品架兩處揚起大團粉塵；架上一部分藥盒摔到地上（就是「藥品架部分倒塌」），之後一直散在那裡；
     空氣裡的粉塵讓整個地下室起霧、偏褐，半分鐘左右才慢慢散。 */
function initStrikeFx(small){
  const dot=(()=>{ const c=document.createElement('canvas'); c.width=c.height=32;
    const g=c.getContext('2d'), gr=g.createRadialGradient(16,16,0,16,16,16);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.5,'rgba(255,255,255,.35)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr; g.fillRect(0,0,32,32); return new THREE.CanvasTexture(c); })();
  // 天花板落灰：一池粒子，每次「落灰」從一處天花板放下一串
  const NS=small?60:120, sp=new Float32Array(NS*3).fill(-50);
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.BufferAttribute(sp,3));
  M.sift=new THREE.Points(sg,new THREE.PointsMaterial({color:0xb8ad98,size:.05,map:dot,transparent:true,opacity:.7,depthWrite:false}));
  M.sift.frustumCulled=false; scene.add(M.sift);
  M.siftV=new Float32Array(NS*3); M.siftNext=0; M.siftT=fxRnd(8,20);
  // 打擊的粉塵雲：大顆、柔邊、會往外擴散再慢慢沉下來
  const NB=small?90:180, bp=new Float32Array(NB*3).fill(-50);
  const bg=new THREE.BufferGeometry(); bg.setAttribute('position',new THREE.BufferAttribute(bp,3));
  M.burst=new THREE.Points(bg,new THREE.PointsMaterial({color:0x8e8576,size:.9,map:dot,transparent:true,opacity:0,depthWrite:false}));
  M.burst.frustumCulled=false; scene.add(M.burst);
  M.burstV=new Float32Array(NB*3);
  // 掉下來的水泥塊（一個 InstancedMesh，平常藏在地板下）
  const NR=7;
  M.rubble=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.2,0), stdMat(0x5d605c,.95), NR);
  M.rubble.castShadow=true; M.rubble.receiveShadow=true; M.rubble.frustumCulled=false;
  const m4=new THREE.Matrix4().makeTranslation(0,-50,0);
  for (let i=0;i<NR;i++) M.rubble.setMatrixAt(i,m4);
  M.rubble.instanceMatrix.needsUpdate=true; scene.add(M.rubble);
  M.rubbleS=[];
  // 閃光：場景上方一層，平常透明
  const fl=document.createElement('div'); fl.id='strikeflash';
  fl.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:2;opacity:0;'+
    'background:radial-gradient(ellipse at 22% 40%,rgba(255,244,220,.95),rgba(255,190,120,.55) 45%,rgba(120,70,30,.15) 100%);';
  $('stage').appendChild(fl); M.flashEl=fl; M.flash=0;
  M.haze=0; M.lastStrikes=S.strikes||0;
}
const _m4=new THREE.Matrix4(), _q=new THREE.Quaternion(), _e=new THREE.Euler(), _v3=new THREE.Vector3(), _s3=new THREE.Vector3(1,1,1);
function siftDust(x,z,n){
  const p=M.sift.geometry.attributes.position, N=p.count;
  for (let k=0;k<n;k++){ const i=(M.siftNext++)%N;
    p.setXYZ(i, x+fxRnd(-.25,.25), 3.3-fxRnd(0,.4)*k/n, z+fxRnd(-.25,.25));
    M.siftV[i*3]=fxRnd(-.05,.05); M.siftV[i*3+1]=-fxRnd(.6,1.3); M.siftV[i*3+2]=fxRnd(-.05,.05); }
  p.needsUpdate=true;
}
function strikeFx(){
  M.flash=1; M.haze=1;
  // 粉塵雲：一半從配電室（西牆、發電機那一帶），一半從藥品架
  const p=M.burst.geometry.attributes.position, N=p.count, V=M.burstV;
  for (let i=0;i<N;i++){
    const shelf=i%2===1, ox=shelf?BENCH[0]-.2:-11.6, oz=shelf?BENCH[1]-1.7:-2.0;
    p.setXYZ(i, ox+fxRnd(-.6,.6), fxRnd(.3,shelf?2.2:3.2), oz+fxRnd(-.6,.6));
    const a=fxRnd(0,6.283), sp=fxRnd(.5,shelf?1.6:2.6);
    V[i*3]=Math.cos(a)*sp; V[i*3+1]=fxRnd(-.1,.5); V[i*3+2]=Math.sin(a)*sp*(shelf?.6:1)+(shelf?.6:0);
  }
  p.needsUpdate=true; M.burst.material.opacity=.55; M.burstT=0;
  // 天花板掉下來的水泥塊
  M.rubbleS=[];
  for (let i=0;i<M.rubble.count;i++) M.rubbleS.push({p:[fxRnd(-12.6,-9.8),3.3+fxRnd(0,.3),fxRnd(-4.2,.4)],
    v:[fxRnd(-.4,.4),0,fxRnd(-.4,.4)], r:[fxRnd(0,6),fxRnd(0,6),fxRnd(0,6)], w:[fxRnd(-4,4),fxRnd(-4,4),fxRnd(-4,4)],
    s:fxRnd(.6,1.5), d:fxRnd(0,.5), done:false});
  // 藥品架：十來盒摔下來，散在架前的地上
  const im=M.shelfIM; if (im && !M.shelfFall){
    M.shelfFall=[];
    // 用 Math.random 洗牌，不用 shuffle()：那個吃種子，會讓同一個種子的劇情跑出不同結果
    const pick=[...Array(im.count).keys()].map(i=>[Math.random(),i]).sort((x,y)=>x[0]-y[0]).slice(0,11).map(x=>x[1]);
    pick.forEach(idx=>{ im.getMatrixAt(idx,_m4); _v3.setFromMatrixPosition(_m4);
      M.shelfFall.push({idx, a:_v3.toArray(), b:[_v3.x+fxRnd(-.45,.45), .2, BENCH[1]-1.9+fxRnd(.45,1.35)],
        r:[fxRnd(-1.6,1.6),fxRnd(-3,3),Math.random()<.5?Math.PI/2:fxRnd(-.4,.4)], t:-fxRnd(0,.35), T:fxRnd(.45,.75)}); });
  }
  siftDust(-10.6,-2.0,40); siftDust(BENCH[0],BENCH[1]-1.2,30);
}
function stepStrikeFx(dt,now){
  if (!M.sift) return;
  if ((S.strikes||0)>M.lastStrikes){ M.lastStrikes=S.strikes; strikeFx(); }
  // 威脅升高時的落灰與震動
  if (S.stage>=2 && S.running && !S.over){
    M.siftT-=dt;
    if (M.siftT<=0){
      M.siftT = S.stage>=3 ? fxRnd(6,14) : fxRnd(14,30);
      siftDust(fxRnd(-12,12),fxRnd(-8.5,5.5),S.stage>=3?22:12);
      if (S.stage>=3 && Math.random()<.5) shake=Math.max(shake,.16);
    }
  }
  // 落灰粒子
  { const p=M.sift.geometry.attributes.position, V=M.siftV; let any=false;
    for (let i=0;i<p.count;i++){ const y=p.getY(i); if (y<-10) continue; any=true;
      if (y<=.02){ p.setY(i,-50); continue; }
      p.setXYZ(i,p.getX(i)+V[i*3]*dt,y+V[i*3+1]*dt,p.getZ(i)+V[i*3+2]*dt); }
    if (any) p.needsUpdate=true; }
  // 粉塵雲：往外擴散、減速、慢慢沉，整團淡掉
  if (M.burst.material.opacity>0){
    M.burstT+=dt;
    const p=M.burst.geometry.attributes.position, V=M.burstV, k=Math.exp(-dt*1.2);
    for (let i=0;i<p.count;i++){ V[i*3]*=k; V[i*3+2]*=k; V[i*3+1]=V[i*3+1]*k-dt*.05;
      p.setXYZ(i,p.getX(i)+V[i*3]*dt,Math.max(.15,p.getY(i)+V[i*3+1]*dt),p.getZ(i)+V[i*3+2]*dt); }
    p.needsUpdate=true;
    M.burst.material.size=.9+M.burstT*.25;
    M.burst.material.opacity=Math.max(0,.55-M.burstT*.045);
  }
  // 水泥塊：自由落體、落地彈一下就停
  if (M.rubbleS.length){
    let moving=false;
    M.rubbleS.forEach((r,i)=>{
      if (r.d>0){ r.d-=dt; moving=true; return; }
      if (!r.done){ moving=true;
        r.v[1]-=9.8*dt; for (let k=0;k<3;k++){ r.p[k]+=r.v[k]*dt; r.r[k]+=r.w[k]*dt; }
        const fl=.2*r.s*.8;
        if (r.p[1]<=fl){ r.p[1]=fl; if (Math.abs(r.v[1])>1.2){ r.v[1]*=-.25; r.v[0]*=.5; r.v[2]*=.5; r.w=r.w.map(w=>w*.4); }
          else { r.done=true; siftDust(r.p[0],r.p[2],6); } }
      }
      _q.setFromEuler(_e.set(...r.r)); _s3.set(r.s,r.s*.8,r.s);
      _m4.compose(_v3.set(...r.p),_q,_s3); M.rubble.setMatrixAt(i,_m4);
    });
    M.rubble.instanceMatrix.needsUpdate=true;
    if (!moving){ M.rubbleS=[]; M.rubbleDone=true; }
  }
  // 摔下來的藥盒
  if (M.shelfFall && !M.shelfDone){
    let all=true;
    M.shelfFall.forEach(f=>{ f.t+=dt; const u=Math.max(0,Math.min(1,f.t/f.T)); if (u<1) all=false;
      const x=f.a[0]+(f.b[0]-f.a[0])*u, z=f.a[2]+(f.b[2]-f.a[2])*u;
      const y=f.a[1]+(f.b[1]-f.a[1])*u*u + Math.sin(u*Math.PI)*.15;      // 先往外、再往下掉
      _q.setFromEuler(_e.set(f.r[0]*u,f.r[1]*u,f.r[2]*u)); _m4.compose(_v3.set(x,y,z),_q,_s3.set(1,1,1));
      M.shelfIM.setMatrixAt(f.idx,_m4); });
    M.shelfIM.instanceMatrix.needsUpdate=true;
    if (all) M.shelfDone=true;
  }
  // 閃光與燈光
  if (M.flash>0){ M.flashEl.style.opacity=(M.flash*M.flash).toFixed(3); M.flash=Math.max(0,M.flash-dt*2.2); }
  else if (M.flashEl.style.opacity!=='0') M.flashEl.style.opacity='0';
  // 空氣裡的粉塵：霧變濃、偏褐，慢慢散
  if (M.haze>0){ M.haze=Math.max(0,M.haze-dt/32); }
  scene.fog.density=.030+M.haze*.05;
  scene.fog.color.setRGB(.024+M.haze*.11,.031+M.haze*.09,.039+M.haze*.06);
}
function onResize(){
  if (!renderer) return;
  const st=$('stage'); const w=st.clientWidth||640,h=st.clientHeight||420;
  renderer.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix();
  if (PP.ready) ppResize();
}
/* ---------- 後製 ----------
   只在桌機、WebGL2、最高畫質等級開：
   1. 場景畫進一張多重取樣的離屏貼圖（保留抗鋸齒；存成 sRGB，暗部比較不會有色階）；
   2. 四分之一解析度取出亮的部分，水平、垂直各模糊一次 → 真正的光暈（bloom）：
      工作燈、緊急照明、冷藏庫面板、白袍在燈下，會自然地往外暈開；
   3. 合成：加上光暈、輕微的調色（暗部偏冷、亮部偏暖）、一層很淡的底片顆粒。
   幀率掉下來時，自適應畫質第一個關掉的就是它；手機與 WebGL1 完全不走這條路。 */
const PP={ready:false, on:false, ok:false};
function ppInit(){
  const caps=renderer.capabilities;
  PP.ok = !!caps.isWebGL2 && !MOBILE() && !!THREE.WebGLMultisampleRenderTarget;
  if (!PP.ok) return;
  try {
    const opt={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat};
    PP.main=new THREE.WebGLMultisampleRenderTarget(4,4,opt); PP.main.samples=4;
    PP.main.texture.encoding=THREE.sRGBEncoding;
    PP.a=new THREE.WebGLRenderTarget(4,4,opt); PP.b=new THREE.WebGLRenderTarget(4,4,opt);
    PP.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    PP.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); PP.quad.frustumCulled=false;
    PP.scene=new THREE.Scene(); PP.scene.add(PP.quad);
    const vs='varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
    const mk=(u,fs)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,depthTest:false,depthWrite:false,toneMapped:false});
    PP.bright=mk({tDiffuse:{value:null},texel:{value:new THREE.Vector2()},thr:{value:.66}},`
      uniform sampler2D tDiffuse; uniform vec2 texel; uniform float thr; varying vec2 vUv;
      void main(){
        vec3 c=( texture2D(tDiffuse,vUv+texel*vec2(-1.,-1.)).rgb + texture2D(tDiffuse,vUv+texel*vec2(1.,-1.)).rgb
               + texture2D(tDiffuse,vUv+texel*vec2(-1.,1.)).rgb + texture2D(tDiffuse,vUv+texel*vec2(1.,1.)).rgb )*.25;
        float l=max(c.r,max(c.g,c.b));
        gl_FragColor=vec4(c*smoothstep(thr,thr+.28,l),1.);
      }`);
    PP.blur=mk({tDiffuse:{value:null},dir:{value:new THREE.Vector2()}},`
      uniform sampler2D tDiffuse; uniform vec2 dir; varying vec2 vUv;
      void main(){
        vec3 c=texture2D(tDiffuse,vUv).rgb*.227;
        c+=(texture2D(tDiffuse,vUv+dir*1.385).rgb+texture2D(tDiffuse,vUv-dir*1.385).rgb)*.316;
        c+=(texture2D(tDiffuse,vUv+dir*3.231).rgb+texture2D(tDiffuse,vUv-dir*3.231).rgb)*.070;
        gl_FragColor=vec4(c,1.);
      }`);
    PP.comp=mk({tDiffuse:{value:null},tBloom:{value:null},strength:{value:.7},grain:{value:.022},
      time:{value:0},res:{value:new THREE.Vector2()}},`
      uniform sampler2D tDiffuse,tBloom; uniform float strength,grain,time; uniform vec2 res; varying vec2 vUv;
      void main(){
        vec3 c=texture2D(tDiffuse,vUv).rgb + texture2D(tBloom,vUv).rgb*strength;
        float l=dot(c,vec3(.299,.587,.114));
        c=mix(c,c*vec3(.93,1.01,1.07),(1.-smoothstep(0.,.45,l))*.55);   // 暗部偏冷
        c=mix(c,c*vec3(1.05,1.,.92),smoothstep(.45,1.,l)*.45);          // 亮部偏暖
        c=(c-.5)*1.05+.5;
        float n=fract(sin(dot(floor(vUv*res)+fract(time)*vec2(61.3,17.7),vec2(12.9898,78.233)))*43758.5453);
        c+=(n-.5)*grain;
        gl_FragColor=vec4(clamp(c,0.,1.),1.);
      }`);
    PP.ready=true; ppResize();
  } catch(e){ console.warn('post-processing disabled',e); PP.ok=false; PP.ready=false; }
}
function ppResize(){
  const v=renderer.getDrawingBufferSize(new THREE.Vector2());
  PP.main.setSize(v.x,v.y);
  const qx=Math.max(1,Math.round(v.x/4)), qy=Math.max(1,Math.round(v.y/4));
  PP.a.setSize(qx,qy); PP.b.setSize(qx,qy);
  PP.bright.uniforms.texel.value.set(1/v.x,1/v.y);
  PP.blurX=new THREE.Vector2(1.6/qx,0); PP.blurY=new THREE.Vector2(0,1.6/qy);
  PP.comp.uniforms.res.value.set(v.x,v.y);
}
function ppPass(mat,target){ PP.quad.material=mat; renderer.setRenderTarget(target); renderer.render(PP.scene,PP.cam); }
function drawFrame(now){
  if (!(PP.ready && PP.on)){ renderer.render(scene,cam); return; }
  renderer.setRenderTarget(PP.main); renderer.render(scene,cam);
  PP.bright.uniforms.tDiffuse.value=PP.main.texture; ppPass(PP.bright,PP.a);
  PP.blur.uniforms.tDiffuse.value=PP.a.texture; PP.blur.uniforms.dir.value=PP.blurX; ppPass(PP.blur,PP.b);
  PP.blur.uniforms.tDiffuse.value=PP.b.texture; PP.blur.uniforms.dir.value=PP.blurY; ppPass(PP.blur,PP.a);
  const u=PP.comp.uniforms; u.tDiffuse.value=PP.main.texture; u.tBloom.value=PP.a.texture; u.time.value=now/1000;
  ppPass(PP.comp,null);
}
function drawFridge(){
  const g=M.fctx, hot=S.fridge>8;
  g.clearRect(0,0,256,128);
  g.fillStyle=hot?'#2a1408':'#07171a'; g.fillRect(0,0,256,128);
  g.strokeStyle=hot?'#d9873a':'#4fa8b8'; g.lineWidth=4; g.strokeRect(2,2,252,124);
  g.fillStyle=hot?'#f0b95c':'#7fd6e4'; g.font='700 60px "JetBrains Mono",monospace'; g.textAlign='center';
  g.fillText(S.fridge.toFixed(1)+'℃',128,74);
  g.font='400 20px "Noto Sans TC",sans-serif'; g.fillStyle=hot?'#d9873a':'#3d8794';
  g.fillText(hot?'脫離 2-8℃':'冷鏈正常',128,106);
  M.ftex.needsUpdate=true;
}
function stepPlayer(dt){
  walkStep();                                   // 走路的作業進行中：人照進度往目的地走
  const k=(S.task&&S.task.walk)?{}:player.keys;
  if (k.q) player.yaw+=dt*1.5;
  if (k.e) player.yaw-=dt*1.5;
  let mx=0,mz=0;
  if (k.w) mz+=1; if (k.s) mz-=1; if (k.a) mx-=1; if (k.d) mx+=1;
  if (mx||mz){ const l=Math.hypot(mx,mz); mx/=l; mz/=l;
    const sp=4.8*dt, cs=Math.cos(player.yaw), sn=Math.sin(player.yaw);
    player.pos[0]=Math.max(-13,Math.min(13,player.pos[0]+(mx*cs+mz*sn)*sp));
    player.pos[1]=Math.max(-13.2,Math.min(6.2,player.pos[1]+(mz*cs-mx*sn)*sp)); }
  const ip=inZone(player.pos,'pharm');
  if (ip!==S.atBench){ S.atBench=ip; dirty.detail=true;
    $('hud-zone').textContent = ip?'你在調劑檯前':'你不在藥局，無法調劑'; }
  // 走進另一個功能區 → 描述你看見什麼
  const z = ZONES.find(zz=>inZone(player.pos,zz.id));
  const zid = z?z.id:null;
  if (zid!==player.zone){
    player.zone=zid;
    $('hud-place').firstChild.textContent = z? `${z.name}・${z.k}` : '車道口外';
    if (zid && ZONE_LOOK[zid]){
      const lines=ZONE_LOOK[zid];
      const i = (player.seen=player.seen||{}), k=i[zid]=(i[zid]||0);
      narrate(lines[Math.min(k,lines.length-1)]);
      i[zid]=k+1;
      // 隨機遭遇：同一個地方每次不一定遇到同一件事
      if (S.t - (S.lastEnc||-99) > 45 && chance(.45)){   // rng-ok：走進新的區域才抽一次，不是每一幀
        const pool = ENCOUNTERS.filter(e=>e.z===zid && !(S.encSeen||(S.encSeen={}))[e.t]);
        if (pool.length){
          const e = pick(pool);   // rng-ok：同上
          S.encSeen[e.t]=1; S.lastEnc=S.t;
          setTimeout(()=>{ if (e.who) say(e.who, e.t, 5600); else narrate(e.t, 5200);
            if (e.fx) e.fx(); }, 420);
        }
      }
    }
  }
  // 走近隊員 → 對方會叫住你
  for (const n of M.npcs||[]){
    n.cool=Math.max(0,(n.cool||0)-dt*4);
    if (n.cool>0) continue;
    if (Math.hypot(n.pos[0]-player.pos[0], n.pos[1]-player.pos[1]) < 2.3){
      const L=n.lines||GREETS[n.name]; if (!L) continue;
      n.said=(n.said||0);
      say(n.name, L[Math.min(n.said,L.length-1)], 4800);
      n.said++; n.cool=120;
    }
  }
}
function render3D(dt){
  if (!renderer) return;
  const now=performance.now();
  M.player.position.set(player.pos[0],0,player.pos[1]);
  M.player.rotation.y=player.yaw;
  // 隊員：各自有該去的地方、到了有事做
  M.npcs.forEach(n=>stepNpc(n,dt));
  // 諮詢者／前來幫忙的民眾站在領藥窗口
  // 一次走完佇列：數出待處理件數，順便找出第一個站在窗口的人（每幀都跑，不另外配置陣列）
  let con=null, nPending=0;
  for (const j of S.jobs){
    if (j.status!=='pending') continue;
    nPending++;
    if (!con && (j.kind==='con'||j.kind==='help'||j.kind==='crowd'||j.kind==='lang'||j.kind==='scav')) con=j;
  }
  M.consult.visible=!!con;
  if (con){
    const col = con.kind==='help' ? con.h.col
      : con.kind==='crowd' ? 0xd97f8a
      : con.kind==='lang' ? 0xd9a06b
      : con.kind==='scav' ? 0x6f8a5f
      : (ROLECOL[ROLEKEY[con.role]||'out']);
    (M.consult.userData.body||M.consult.children[0]).material.color.setHex(col);
    M.consult.rotation.y=-Math.PI/2;
    const L=M.consult.userData.limbs, carry=con.kind==='scav';
    M.consult.userData.carryBox.visible=carry;
    if (L){ L.a1.rotation.x=L.a2.rotation.x=carry?-1.15:-.06; L.a1.rotation.z=carry?.25:.09; L.a2.rotation.z=carry?-.25:-.09; }
    // 窗口前的人：吼的人在動，悲傷的人不動，發抖的人在抖
    const t=now;
    if (con.kind==='crowd'){
      const id=con.id;
      if (id==='shout'||id==='surge'||id==='argue'){
        M.consult.rotation.y=-Math.PI/2+Math.sin(t/170)*0.20;
        M.consult.position.y=Math.abs(Math.sin(t/210))*0.035;
      } else if (id==='acute'){
        M.consult.position.x=WINDOW[0]+.4+Math.sin(t/55)*0.012;
        M.consult.position.y=0;
      } else {                                  // 悲傷：完全不動
        M.consult.position.set(WINDOW[0]+.4,0,WINDOW[1]);
        M.consult.rotation.y=-Math.PI/2-0.25;
      }
    } else { M.consult.position.set(WINDOW[0]+.4,0,WINDOW[1]); M.consult.position.y=0; }
  }
  // 已授權的幫手站進藥局裡
  M.helperNpcs = M.helperNpcs||[];
  while (M.helperNpcs.length < S.helpers.length){
    const i=M.helperNpcs.length, rec=S.helpers[i];
    const g=person(rec.h.col);
    g.position.set(BENCH[0]-2.2+i*1.5, 0, BENCH[1]+1.5);
    g.rotation.y=Math.PI;
    // 頭上的名牌：現場有誰、他在做什麼，抬頭就看得到
    const tag=new THREE.Mesh(new THREE.PlaneGeometry(.86,.24),
      new THREE.MeshBasicMaterial({map:textTex(rec.h.name,'#10161a','#'+rec.h.col.toString(16).padStart(6,'0')),
        transparent:true, depthTest:false}));
    tag.position.y=2.05; g.add(tag); g.userData.tag=tag;
    scene.add(g); M.helperNpcs.push(g);
  }
  M.helperNpcs.forEach((g,i)=>{
    const r=S.helpers[i];
    if (!r || !r.active || r.away>0){          // 走了的人不會還站在那裡
      g.visible=false; return; }
    g.visible=true;
    const at = helperSpot(r);
    const sp = (r.job||r.chore||r.edu) ? 2.6 : 1.1;     // 有事做的人走得快
    g.position.x += (at[0]-g.position.x)*Math.min(1,dt*sp);
    g.position.z += (at[1]-g.position.z)*Math.min(1,dt*sp);
    const dx=at[0]-g.position.x, dz=at[1]-g.position.z;
    if (Math.hypot(dx,dz)>0.12) g.rotation.y = Math.atan2(dx,dz);
    else g.rotation.y += ((r.scope.includes('window')?-Math.PI/2:Math.PI)-g.rotation.y)*Math.min(1,dt*2);
    g.position.y = Math.sin(now/700+i)*0.012
      + ((r.job||r.chore) ? Math.abs(Math.sin(now/300+i))*0.02 : 0);
    if (g.userData.tag) g.userData.tag.quaternion.copy(cam.quaternion);
  });
  // 來領藥（或來理論）的人
  M.pk = M.pk||[];
  while (M.pk.length < S.pickups.length){
    const g=person(0xa9d3de,false,{own:true}); g.visible=false; scene.add(g);
    const mk=new THREE.Mesh(new THREE.PlaneGeometry(.62,.26),
      new THREE.MeshBasicMaterial({map:textTex('領　藥','#1a1206','#f0b95c'),transparent:true,depthTest:false}));
    mk.position.y=2.02; g.add(mk); g.userData.mk=mk;
    const L=g.userData.limbs;                          // 藥袋：掛在右手上，領到藥之後才出現
    if (L){ const bag=new THREE.Mesh(geo('bag',()=>new THREE.BoxGeometry(.16,.22,.07)), stdMat(0xe8e4d8,.8));
      bag.position.set(0,-.74,.02); bag.castShadow=true; bag.visible=false; L.a2.add(bag); g.userData.bag=bag; }
    M.pk.push(g);
  }
  M.pk.forEach((g,i)=>{
    const k=S.pickups[i];
    if (!k){ g.visible=false; return; }
    g.visible=true;
    const rk=SPEAK_COL[k.who]||'out';
    (g.userData.body||g.children[0]).material.color.setHex(k.kind==='argue'?0xe6ece9:(ROLECOL[rk]||0xa9d3de));
    g.position.set(k.pos[0],0,k.pos[1]);
    const wx=WINDOW[0]+0.55-k.pos[0], wz=WINDOW[1]-k.pos[1];
    if (k.phase!=='wait') g.rotation.y=Math.atan2(wx*(k.phase==='leave'?-1:1), wz*(k.phase==='leave'?-1:1));
    else g.rotation.y=-Math.PI/2;
    g.userData.mk.visible = k.phase==='wait';
    g.userData.mk.lookAt(cam.position);
    if (k.phase==='walk'||k.phase==='leave') g.position.y=Math.abs(Math.sin(now/150+i))*0.035;
    else g.position.y=0;
  });
  // 處方籃高度＝佇列
  const q=Math.min(10,nPending);
  M.baskets.forEach((b,i)=>b.visible=i<q);
  /* 相機：不再死黏在人身上。跟隨點、繞行角度、遠近三個量各自平滑追上，
     所以轉視角是繞著人轉一圈（不是穿過中間），按 V 拉遠拉近有過場。 */
  const C=M.camS||(M.camS={x:player.pos[0],z:player.pos[1],yaw:player.yaw,zoom:player.wide?1:0});
  const ease=r=>1-Math.exp(-dt*r);
  C.x+=(player.pos[0]-C.x)*ease(9); C.z+=(player.pos[1]-C.z)*ease(9);
  let dyaw=player.yaw-C.yaw; dyaw=Math.atan2(Math.sin(dyaw),Math.cos(dyaw));
  C.yaw+=dyaw*ease(7);
  C.zoom+=((player.wide?1:0)-C.zoom)*ease(4.5);
  const zz=C.zoom*C.zoom*(3-2*C.zoom), mix=(a,b)=>a+(b-a)*zz;
  const cs=Math.cos(C.yaw), sn=Math.sin(C.yaw);
  const dist=mix(8.5,16.5), ht=mix(5.5,13.5), look=mix(2.3,4.5);
  let sx=0,sy=0;
  if (shake>0){ shake=Math.max(0,shake-dt*1.5); sx=fxRnd(-.25,.25)*shake; sy=fxRnd(-.2,.2)*shake; }
  cam.position.set(C.x-sn*dist+sx, ht+sy, C.z-cs*dist);
  cam.lookAt(C.x+sn*look, mix(1.1,.6), C.z+cs*look);
  fadeOccluders(dt);
  // 走路的擺動：玩家、隊員、幫手、來領藥的人、巡邏的維安
  gait(M.player,dt);
  M.npcs.forEach(n=>gait(n.g,dt));
  M.helperNpcs.forEach(g=>{ if (g.visible) gait(g,dt); });
  M.pk.forEach(g=>{ if (g.visible) gait(g,dt); });
  /* 手上在做事：藥師在調劑檯前作業、幫手站定在工作位置時，兩手在檯面上動（數藥、分包、寫標籤） */
  const work=(g,on,ph)=>{ const L=g.userData.limbs; if (!L) return;
    L.w=(L.w||0)+((on?1:0)-(L.w||0))*Math.min(1,dt*5);
    if (L.w<.01) return;
    const t=now/1000+ph;
    L.a1.rotation.x += (-.95+Math.sin(t*5.2)*.14 - L.a1.rotation.x)*L.w;
    L.a2.rotation.x += (-1.05+Math.sin(t*4.1+1.3)*.16 - L.a2.rotation.x)*L.w;
    L.a1.rotation.z += (.22-L.a1.rotation.z)*L.w*.5; L.a2.rotation.z += (-.22-L.a2.rotation.z)*L.w*.5; };
  work(M.player, !!(S.task && !S.task.walk && S.atBench) && M.player.userData.limbs.amt<.2, 0);
  M.npcs.forEach((n,i)=>{
    const L=n.g.userData.limbs;
    work(n.g, !n.route.length && !!(n.poi && n.poi[3]===1) && !n.carry, i*2.3);
    if (n.g.userData.carryBox){                       // 抱著箱子：兩手往前托住
      n.g.userData.carryBox.visible=!!n.carry;
      if (n.carry && L){ L.a1.rotation.x=L.a2.rotation.x=-1.15; L.a1.rotation.z=.25; L.a2.rotation.z=-.25; }
    }
  });
  M.helperNpcs.forEach((g,i)=>{ const r=S.helpers[i]; if (!g.visible||!r) return;
    const at=helperSpot(r); work(g, !!(r.job||r.chore) && Math.hypot(at[0]-g.position.x,at[1]-g.position.z)<.15, i*1.7); });
  // 領到藥的人拎著白色藥袋走
  M.pk.forEach((g,i)=>{ const k=S.pickups[i]; if (g.userData.bag) g.userData.bag.visible=!!k && k.kind==='take' && k.phase==='leave'; });
  M.sec.forEach(g=>{ if (g.visible) gait(g,dt); });
  // 讀數與燈
  if (!M.lastP || now-M.lastP>420){ M.lastP=now; drawFridge(); }
  const hot=S.fridge>8;
  M.fglow.color.setHex(hot?0xd9873a:0x4fa8b8);
  M.fglow.intensity = hot? .55+Math.sin(now/220)*.35 : .7;
  M.genLed.material.color.setHex(S.genOn?0x4f9268:0x5a3030);
  M.genLed.material.emissive.setHex(S.genOn?0x4f9268:0x3a1a1a);
  M.work.intensity=M.power.mode==='cut'?0:(S.genOn?2.6:1.15)+(S.genOn?Math.sin(now/900)*.06:0);   // 檯燈也是電池的：斷電那一下先黑，再自己亮回來
  M.bench.material.emissiveIntensity=S.genOn?.55:.18;
  if (M.pool) M.pool.material.opacity=S.genOn?.075+Math.sin(now/900)*.006:.022;
  if (M.winLight) M.winLight.intensity=S.genOn?(S.pickups.some(k=>k.phase==='wait')?1.35:.85):.2;
  // 燈：油快沒了全站不穩；廢棄物區那支燈管自己會閃
  const lowFuel = S.genOn && S.fuel<20;
  const wob = lowFuel ? (.82+Math.sin(now/97)*.08+Math.sin(now/41)*.06+(Math.random()<.02?-.4:0)) : 1;
  powerLights(now, wob);
  if (S.genOn && M.power.mode==='main' && M.flick){
    const f=M.flick.userData; f.next-=dt;
    if (f.next<=0){ f.burst=fxRnd(.25,.9); f.next=fxRnd(6,22); }
    if (f.burst>0){ f.burst-=dt; M.flick.intensity*= Math.random()<.5 ? .08 : .7; }
  }
  // 光暈跟著燈的狀態走
  if (M.glows){
    const G=M.glows, on=S.genOn?1:.25;
    G.work.material.opacity=G.work.userData.op*on*(M.work.intensity/2.6);
    G.win.material.opacity=G.win.userData.op*(M.winLight.intensity/.85);
    G.fr.material.color.setHex(hot?0xd9873a:0x4fa8b8);
    G.fr.material.opacity=G.fr.userData.op*(M.fglow.intensity/.7);
    G.lock.material.opacity=G.lock.userData.op*(M.lock.material.emissiveIntensity/1.3);
    G.gen.material.color.setHex(S.genOn?0x4f9268:0x5a3030);
    G.gen.material.opacity=S.genOn?G.gen.userData.op:.25;
  }
  if (M.motes){ M.motes.rotation.y+=dt*.05; M.motes.material.opacity=S.genOn?.55:.12; }
  M.lock.material.emissiveIntensity=1.0+Math.sin(now/700)*.35;
  if (dust) dust.rotation.y+=dt*0.012;
  if (debris>(M.lastDebris||0)+.01){           // 新的一次打擊：碎屑回到上方重新落下
    const p=debrisPts.geometry.attributes.position;
    for (let i=0;i<p.count;i++) p.setY(i,M.debrisY[i]);
    p.needsUpdate=true; }
  if (debris>0){ debris=Math.max(0,debris-dt*.35);
    debrisPts.material.opacity=debris*.7;
    const p=debrisPts.geometry.attributes.position;
    for (let i=0;i<p.count;i++){ p.setY(i, Math.max(0,p.getY(i)-dt*1.6)); }
    p.needsUpdate=true;
  }
  M.lastDebris=debris;
  M.labels.forEach(sp=>{ const d=Math.hypot(sp.position.x-player.pos[0],sp.position.z-player.pos[1]);
    sp.material.opacity = player.wide?.6:Math.max(0,Math.min(.58,(d-3)/9)); });
  M.lifeU.value=now/1000;
  stepStrikeFx(dt,now);
  if (typeof audioTick==='function') audioTick(dt,now);
  if (M.flash>.4) M.lights.forEach(l=>l.intensity+=M.flash*3);   // 打擊那一瞬，所有燈一起爆亮
  // 手電筒：緊急照明亮起之後才拿出來；光束隨手微微晃
  const emg=M.power.mode==='emg';
  M.npcs.forEach((n,i)=>{ const t=n.g.userData.torch; if (!t) return;
    t.visible=emg && !n.carry;
    if (t.visible){ t.rotation.y=Math.sin(now/900+i*1.7)*.18; t.rotation.x=Math.sin(now/1300+i)*.06; } });
  { const t=M.player.userData.torch; t.visible=emg && !S.atBench;
    if (t.visible){ t.rotation.y=Math.sin(now/1100)*.08; } }
  // 陰影貼圖：畫質等級決定隔幾幀更新一次（場景靜態，只有人在動）
  M.frame=(M.frame||0)+1;
  if (renderer.shadowMap.enabled && M.frame%(perf.shadowEvery||1)===0) renderer.shadowMap.needsUpdate=true;
  // 累了，視野邊緣跟著暗下來（55 以上開始，分 10 段，變了才寫 CSS）
  const fb=Math.max(0,Math.min(10,Math.round((S.fatigue-45)/5.5)));
  if (fb!==M.fatB){ M.fatB=fb; const st=$('stage').style;
    st.setProperty('--vin',(36-fb*1.6)+'%'); st.setProperty('--vo',(.74+fb*.016).toFixed(3)); }
  drawFrame(now);
}
