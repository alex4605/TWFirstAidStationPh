"use strict";
/* 還開著 STILL OPEN — 三維場景的共用零件：場景狀態、材質、貼圖、貼地的暗與光、幾何合併 */


let renderer, scene, cam, dust, debrisPts;
const M = {zones:[], lights:[], labels:[], baskets:[], npcs:[]};
const player = {pos:[BENCH[0],BENCH[1]+2.5], yaw:Math.PI, tilt:0, keys:{}, wide:false};
const ROLECOL = {doc:0xe6ece9, nurse:0xa9d3de, rad:0x9fb0dd, lab:0xc3a2dd, psy:0x93d9ae, vol:0x8ba0a0, admin:0xbdb6a4, out:0xd9a06b};
const ROLEKEY = {'醫師':'doc','護理師':'nurse','放射師':'rad','醫檢師':'lab','心理諮商／社工師':'psy','站長':'admin','外部':'out','民眾':'out'};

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
    blending:o.add?THREE.AdditiveBlending:THREE.NormalBlending, fog:!o.add}));      // 加亮的東西不吃霧：霧的顏色會被加上去，浮成一片白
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
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,opacity:.6}));
  sp.scale.set(w||4,(w||4)/4,1); sp.userData.tw=Math.min(1,text.length*46/512); return sp;       // tw：字實際佔了幾成寬
}
const TT={};
function textTex(txt,bg,fg){
  const k=txt+'|'+bg+'|'+fg;                   // 同一塊牌子（「領　藥」）只畫一次
  return TT[k]||(TT[k]=canvasTex(256,64,g=>{
    g.fillStyle=bg; g.fillRect(0,0,256,64);
    g.strokeStyle=fg; g.lineWidth=3; g.strokeRect(2,2,252,60);
    g.fillStyle=fg; let px=30; const font=()=>{ g.font=`700 ${px}px "Noto Sans TC",sans-serif`; }; font();
    while (px>16 && g.measureText(txt).width>236){ px-=2; font(); }          // 字太長就縮小，不要被邊框切掉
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
function glowTex(){
  if (!GLOWT){ const c=document.createElement('canvas'); c.width=c.height=64;
    const g=c.getContext('2d'), gr=g.createRadialGradient(32,32,0,32,32,32);
    gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.18,'rgba(255,255,255,.55)');
    gr.addColorStop(.5,'rgba(255,255,255,.12)'); gr.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=gr; g.fillRect(0,0,64,64); GLOWT=new THREE.CanvasTexture(c); }
  return GLOWT;
}
/** 燈打在地上的那一圈：中間平、邊緣慢慢沒掉。用實心圓片的話，地上會有一道硬邊 */
let POOLT=null;
function poolTex(){
  if (!POOLT) POOLT=canvasTex(128,128,g=>{ const gr=g.createRadialGradient(64,64,0,64,64,64);
    [[0,1],[.35,.86],[.6,.48],[.8,.16],[1,0]].forEach(([k,a])=>gr.addColorStop(k,`rgba(255,255,255,${a})`));
    g.fillStyle=gr; g.fillRect(0,0,128,128); });
  return POOLT;
}
function glowSprite(col,size,op){
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:col,transparent:true,opacity:op,
    blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));
  sp.scale.set(size,size,1); sp.userData.op=op; scene.add(sp); return sp;
}
/** 把平面的 UV 依實際尺寸放大，所有地面共用一張貼圖時紋理密度一致 */
function worldUV(g,w,h,scale){
  const uv=g.attributes.uv; for (let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)*w/scale,uv.getY(i)*h/scale);
  uv.needsUpdate=true; return g;
}
/** 把一組網格烘成一份幾何：頂點套上 mtx(m)，顏色寫進頂點色。
    顏色取材質原色；glow 時加上自發光的一部分（人身上的臂章、識別條沒有自己的材質了，
    不加會暗掉）。已有頂點色的照抄。
    surf 時改成把粗糙度、金屬度、自發光也寫進頂點（surf、self），不寫貼圖座標——配 bakedShader 用。 */
const _bn=new THREE.Matrix3(), _bc=new THREE.Color();
function bakeGeo(list, mtx, glow, surf){
  let nv=0, ni=0, hasUV=true;
  list.forEach(m=>{ const g=m.geometry, n=g.attributes.position.count;
    nv+=n; ni+=g.index?g.index.count:n; if (!g.attributes.uv) hasUV=false; });
  const pos=new Float32Array(nv*3), nor=new Float32Array(nv*3), col=new Float32Array(nv*3);
  const uv=hasUV&&!surf?new Float32Array(nv*2):null, sf=surf?new Float32Array(nv*2):null, se=surf?new Float32Array(nv*3):null, idx=new (nv>65535?Uint32Array:Uint16Array)(ni);
  const hasLife=list.some(m=>m.userData.lifeV), life=hasLife?new Float32Array(nv*4):null;
  let vo=0, io=0;
  list.forEach(m=>{
    const g=m.geometry, P=g.attributes.position, N=g.attributes.normal, U=g.attributes.uv, C=g.attributes.color;
    const M4=mtx(m); _bn.getNormalMatrix(M4);
    const mt=m.material;
    if (!C){ _bc.copy(mt.color);
      if (glow && mt.emissive && mt.emissive.getHex()){ const e=mt.emissive, k=mt.emissiveIntensity*.6;
        _bc.r+=e.r*k; _bc.g+=e.g*k; _bc.b+=e.b*k; } }
    // 一條街有二十幾萬個頂點要搬：直接讀寫陣列，不經過向量物件
    const n=P.count, p=P.array, q=N&&N.array, c=C&&C.array, e=M4.elements, w=_bn.elements, v0=vo*3;
    const [e0,e1,e2,,e4,e5,e6,,e8,e9,e10,,e12,e13,e14]=e, [w0,w1,w2,w3,w4,w5,w6,w7,w8]=w, r=_bc.r, gg=_bc.g, bb=_bc.b;
    for (let i=0,j=0,o=v0;i<n;i++,j+=3,o+=3){
      const x=p[j], y=p[j+1], z=p[j+2];
      pos[o]=e0*x+e4*y+e8*z+e12; pos[o+1]=e1*x+e5*y+e9*z+e13; pos[o+2]=e2*x+e6*y+e10*z+e14;
      if (q){ const a=q[j], b=q[j+1], d=q[j+2], X=w0*a+w3*b+w6*d, Y=w1*a+w4*b+w7*d, Z=w2*a+w5*b+w8*d, k=1/(Math.sqrt(X*X+Y*Y+Z*Z)||1); nor[o]=X*k; nor[o+1]=Y*k; nor[o+2]=Z*k; } else nor[o+1]=1;
      if (c){ col[o]=c[j]; col[o+1]=c[j+1]; col[o+2]=c[j+2]; } else { col[o]=r; col[o+1]=gg; col[o+2]=bb; }
    }
    if (uv) uv.set(U.array.subarray(0,n*2),vo*2);
    if (sf){ const k=mt.emissiveIntensity, E=mt.emissive, E0=E.r*k, E1=E.g*k, E2=E.b*k, ro=mt.roughness, me=mt.metalness; for (let i=0,t=vo*2,o=v0;i<n;i++,t+=2,o+=3){ sf[t]=ro; sf[t+1]=me; se[o]=E0; se[o+1]=E1; se[o+2]=E2; } }
    if (life && m.userData.lifeV) for (let i=0;i<n;i++) life.set(m.userData.lifeV,(vo+i)*4);
    if (g.index){ const I=g.index.array; for (let i=0;i<I.length;i++) idx[io++]=I[i]+vo; }
    else for (let i=0;i<n;i++) idx[io++]=vo+i;
    vo+=P.count;
  });
  const bg=new THREE.BufferGeometry();
  bg.setAttribute('position',new THREE.BufferAttribute(pos,3));
  bg.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  bg.setAttribute('color',new THREE.BufferAttribute(col,3));
  if (uv) bg.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  if (sf){ bg.setAttribute('surf',new THREE.BufferAttribute(sf,2)); bg.setAttribute('self',new THREE.BufferAttribute(se,3)); }
  if (life) bg.setAttribute('life',new THREE.BufferAttribute(life,4));
  bg.setIndex(new THREE.BufferAttribute(idx,1));
  bg.computeBoundingSphere();
  return bg;
}
