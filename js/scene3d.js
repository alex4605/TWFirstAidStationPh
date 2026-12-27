"use strict";
/* 還開著 STILL OPEN — 三維場景：開場、靜態合併、隊員的日常、燈光、空襲、後製、鏡頭與每一格 */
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
  skipDarkLights();
  scene.background=new THREE.Color(0x06080a);
  scene.fog=new THREE.FogExp2(0x06080a,0.030);
  cam=new THREE.PerspectiveCamera(46,1,.5,200);              // 近裁切面不能太近：深度的精度幾乎都花在鏡頭前面那一小段
  buildRoom();
  buildEntrance(small);
  buildPharmacy(small);
  buildStores(small);
  buildWard();
  buildCrew();
  dressStation(small);
  dressWalls(small);
  dressCrowd(small);
  dressMedical(small);
  buildLights(small);
  buildClutter();
  buildCeilingLights();
  buildEmergencyLights();
  buildAir(small);
  buildPlayer();
  initStrikeFx(small);
  buildNav(scene,new Set([M.player,...M.sec,...M.npcs.map(n=>n.g)]));
  // 背包、紙箱每次擺的角度不同，偶爾會壓到隊員的站位：挪到旁邊最近的空位
  Object.values(POI).forEach(L=>L.forEach(a=>{ if (!navBlocked(a[0],a[1])) return;
    const i=navFree(a[0],a[1]); if (i>=0) [a[0],a[1]]=navAt(i); }));
  optimizeStatic();
  ppInit(); PP.on=PP.ok;
  redrawTextOnFonts();
  onResize();
}
/* 場景裡有十幾盞燈，每個像素原本每一盞都要整套算完，包括照不到的——最後才乘上 0。
   在這裡改寫 three.js 的著色器片段（不動 vendor）：燈的範圍以外、背對燈的面，
   連陰影貼圖都不查就跳過。算出來的顏色完全一樣，手機省最多。 */
function skipDarkLights(){
  const C=THREE.ShaderChunk, k='lights_fragment_begin'; if (!C || !C[k] || C[k].includes('/*skip*/')) return;
  C[k]='/*skip*/'+C[k]
    .replace(/get(Point|Spot|Directional)DirectLightIrradiance\([^;]*;/g,
      '$&\n directLight.visible = directLight.visible && dot( geometry.normal, directLight.direction ) > 0.0;')
    .replace(/RE_Direct\( directLight,[^;]*;/g,'if ( directLight.visible ) { $& }');
}
/* ---------- 靜態合併 ----------
   場景搭好之後，不會動、不會換色、不會藏起來的網格，依材質（與是否投影）
   合併成一個網格。原本主畫面加兩張陰影貼圖每幀要 500 多次 draw call，
   合併後剩下一小部分。會動的、會改的東西列在 keep 裡，原封不動。
   不動的物件同時關掉 matrixAutoUpdate，每幀不再重算六百多個矩陣。 */
function optimizeStatic(){
  const keep=new Set(), dyn=new Set();
  const K=o=>{ if (o && o.isObject3D) keep.add(o); };
  [M.player,M.bench,M.lock,M.genLed,M.pool,M.cone,M.work,M.winLight,M.fglow,dust,debrisPts,M.motes]
    .forEach(K);
  Object.values(M.outside||{}).forEach(K);                              // 只顯示選到的地點那一組，不能併進大塊
  Object.values(M.glows||{}).forEach(K);
  if (M.emg) [...M.emg.glows,...M.emg.exit].forEach(K);
  [M.baskets,M.labels,M.occ,M.sec,M.lights,...M.occ.map(m=>m.userData.hang)].forEach(a=>(a||[]).forEach(K));
  [M.sift,M.burst,M.rubble,M.shelfIM,M.clock.g].forEach(K);
  M.npcs.forEach(n=>K(n.g));
  [M.player,M.clock.g,dust,M.motes,...M.sec,...M.npcs.map(n=>n.g)].forEach(o=>dyn.add(o));
  scene.updateMatrixWorld(true);
  /* 分組：沒有貼圖的實心材質不管顏色、粗糙度、金屬度、自發光，全部烘進頂點，
     整個地下室的箱子、桌腳、管線、椅子就只剩幾個網格（投影的、不投影的、會呼吸的）。
     有貼圖或半透明的，照材質本身分組。 */
  const kind=m=>m.map||m.transparent||m.emissiveMap ? 'own' : m.isMeshStandardMaterial ? 'std' : m.isMeshBasicMaterial ? 'basic' : 'own';
  const sig=(c,t)=>{ const m=c.material;
    return [t, t==='own'?m.uuid:+!!c.userData.lifeV, +c.castShadow, +c.receiveShadow, c.renderOrder, m.side].join('|'); };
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
        const t=kind(c.material), k=sig(c,t);
        if (!groups.has(k)) groups.set(k,{t,list:[]});
        groups.get(k).list.push(c);
      }
      walk(c);
    }
  })(scene);
  const depthFirst=new THREE.MeshBasicMaterial({colorWrite:false,fog:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  groups.forEach(({t,list})=>{
    if (list.length<2) return;
    const m0=list[0].material, std=t==='std', vc=t!=='own';
    let mat=m0;
    if (std) mat=bakedShader(new THREE.MeshStandardMaterial({vertexColors:true, side:m0.side}), !!list[0].userData.lifeV);
    else if (vc) mat=new THREE.MeshBasicMaterial({vertexColors:true, side:m0.side});
    const bg=bakeGeo(list,m=>m.matrixWorld,false,std);
    if (!vc) bg.deleteAttribute('color');
    list.forEach(m=>m.parent.remove(m));
    const mm=new THREE.Mesh(bg,mat);
    mm.castShadow=list[0].castShadow; mm.receiveShadow=list[0].receiveShadow;
    mm.renderOrder=list[0].renderOrder;
    scene.add(mm);
    /* 併成大塊之後，櫃子後面、桌子底下那些看不到的像素也會照樣算完十幾盞燈才被蓋掉。
       先只把深度畫一次（不上色、往後退一點點避免打架），被擋住的像素就直接跳過：每格約省兩成。 */
    if (vc && !list[0].userData.lifeV && m0.side===THREE.FrontSide){
      const z=new THREE.Mesh(bg,depthFirst); z.renderOrder=-100; scene.add(z); }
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
}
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
  for (const L of [M.helperNpcs,M.bodies,M.sec]) for (const g of L||[]) if (g.visible) BODIES.push(g);
}
function giveWay(g,dt,step){
  const p=g.position, o=g.userData.off||(g.userData.off=[0,0]); p.x-=o[0]; p.z-=o[1];
  const x0=p.x, z0=p.z; step();
  const going=p.x!==x0||p.z!==z0, sn=Math.sin(g.rotation.y), cs=Math.cos(g.rotation.y), reach=going?1.1:GAP;     // 前方 (sn,cs)，右手邊 (-cs,sn)
  const open=v=>!navBlocked(p.x-cs*v,p.z+sn*v); let want=0;
  for (const q of BODIES){
    if (q===g) continue;
    const dx=q.position.x-p.x, dz=q.position.z-p.z, on=dx*sn+dz*cs, side=dz*sn-dx*cs;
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
    M.npcs.forEach(n=>{ n.pauseT=fxRnd(1.4,2.6); });    // 斷電那一下：每個人都停住了
  }
  if (P.mode==='cut' && now-P.t>1600) setMode('emg');
  if (P.mode==='main'){ M.lights.forEach(l=>l.intensity=l.userData.base*wob); E.beamMat.opacity=0; return; }
  if (P.mode==='cut'){                      // 斷電：幾支燈管抽搐兩下就熄了
    const k=(now-P.t)/1600;
    M.lights.forEach((l,i)=>l.intensity = (!CALM && k<.35 && Math.random()<.25) ? l.userData.base*.5 : 0);
    E.beamMat.opacity=0; return; }
  // 緊急照明：電池燈很穩，偶爾一下電壓下沉
  const sag = Math.random()<.004 ? .55 : 1;
  const on = Math.min(1,(now-P.t)/350);     // 繼電器跳起來，燈頭一下子亮
  M.lights.forEach((l,i)=>l.intensity = E.lamps[i] ? .62*on*sag : 0);
  E.beamMat.opacity=.11*on*sag;
}
/* 停電後的手電筒：一道往前下方打的光束、地上一圈光、手上一點亮。
   不是真的燈（那會讓燈數改變、所有材質重新編譯），是加法混合的半透明網格，平常藏起來。 */
function addTorch(g){
  const m=M.torchMat||(M.torchMat={beam:beamMat(0xfff1d6,.24),
    pool:new THREE.MeshBasicMaterial({color:0xfff1d6,map:glowTex(),transparent:true,opacity:.42,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,fog:false})});
  const t=new THREE.Group(); t.position.set(.18,1.0,.25);
  const beam=new THREE.Mesh(geo('torchB',()=>new THREE.ConeGeometry(.5,2.6,14,1,true).translate(0,-1.3,0)),m.beam);
  beam.rotation.x=-1.13; t.add(beam);
  const pool=new THREE.Mesh(geo('torchP',()=>new THREE.PlaneGeometry(2.2,3.4).rotateX(-Math.PI/2)),m.pool);
  pool.position.set(-.18,-.96,2.15); pool.renderOrder=2; t.add(pool);
  t.add(box(.05,.05,.16,0x2a2e30,{rough:.5,metal:.4}));
  const lens=glowSprite(0xfff1d6,.45,.95); lens.position.set(0,0,.1); t.add(lens);     // 燈頭那一點亮
  t.visible=false; g.add(t); g.userData.torch=t;
}
/* 不會走動的人的生命感：合併後的頂點色材質多一段頂點著色器。
   mode 1（躺著、毯子）：越上面的頂點隨呼吸起伏越多，約 1.2 公分，一分鐘十幾次；
   mode 2（坐著、站著）：上半身隨高度平方輕輕晃，頭頂約 2 公分，每個人節奏不同。
   不拆網格、不加 draw call；陰影貼圖沒有跟著動，差 1–2 公分看不出來。 */
M.lifeU={value:0};
const LIFE_VS=`
      if (life.y>0.5){
        float h=clamp((transformed.y-life.z)/life.w,0.,1.);
        if (life.y<1.5) transformed.y+=sin(uLife*1.25+life.x)*.012*h;
        else { float h2=h*h;
          transformed.x+=sin(uLife*.55+life.x)*.022*h2;
          transformed.z+=cos(uLife*.43+life.x*1.7)*.016*h2; }
      }`;
/** 合併後的材質：質感與自發光從頂點來，不從材質來；life 時再加上呼吸與晃動 */
function bakedShader(mat, life){
  mat.onBeforeCompile=sh=>{
    const v='varying vec2 vSurf;\nvarying vec3 vSelf;\n';
    if (life) sh.uniforms.uLife=M.lifeU;
    sh.vertexShader='attribute vec2 surf;\nattribute vec3 self;\n'+v+(life?'attribute vec4 life;\nuniform float uLife;\n':'')
      +sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n      vSurf=surf; vSelf=self;'+(life?LIFE_VS:''));
    sh.fragmentShader=v+sh.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=vSurf.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vSurf.y;')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vSelf;');
  };
  mat.customProgramCacheKey=()=>life?'baked-life':'baked';
  return mat;
}
/* 擋住鏡頭的柱子與牆變淡：從鏡頭往玩家的胸口與頭打射線，
   往左右各一公尺半打兩條——擋住身邊視野的柱子也一樣礙事；
   最後往腳下與腳前的地面打三條：背靠著牆時鏡頭在牆外，頭看得到，下半個畫面卻全是牆。
   [左右, 高度, 往鏡頭這邊退幾公尺] */
const SIGHT=[[0,.9,0],[0,1.7,0],[-1,1.2,0],[1,1.2,0],[0,.1,0],[0,.1,1.3],[0,.1,2.6]];
const _ray=new THREE.Raycaster(), _rv=new THREE.Vector3(), _rt=new THREE.Vector3();
function fadeOccluders(dt){
  if (!M.occ) return;
  const hit=new Set();
  const cs=Math.cos(player.yaw), sn=Math.sin(player.yaw), side=player.wide?3:1.5;
  for (const [lr,y,b] of SIGHT){ const ox=lr*side;
    _rt.set(M.player.position.x+cs*ox-sn*b,y,M.player.position.z-sn*ox-cs*b);
    _rv.subVectors(_rt,cam.position); const d=_rv.length(); _rv.divideScalar(d);
    _ray.set(cam.position,_rv); _ray.far=d-.35;
    _ray.intersectObjects(M.occ,false).forEach(h=>hit.add(h.object));
  }
  const k=Math.min(1,dt*9);
  M.occ.forEach(m=>{
    const u=m.userData, want=hit.has(m)||(u.walls&&u.walls.some(w=>hit.has(w)))?.16:1;
    if (Math.abs(u.fade-want)<.002) return;
    u.fade+= (want-u.fade)*k; if (Math.abs(u.fade-want)<.01) u.fade=want;
    const t=u.fade<.995;
    m.material.opacity=u.fade; m.material.transparent=t; m.material.depthWrite=!t;
    (u.hang||[]).forEach(h=>{ h.material.opacity=u.fade; const soft=!!h.material.alphaMap; h.material.transparent=t||soft||!!h.material.map; h.material.depthWrite=!t&&!soft; });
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
function stepStrikeFx(dt){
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
    if (!moving) M.rubbleS=[];
  }
  // 摔下來的藥盒
  if (M.shelfFall && !M.shelfDone){
    let all=true;
    M.shelfFall.forEach(f=>{ f.t+=dt; const u=Math.max(0,Math.min(1,f.t/f.T)); if (u<1) all=false;
      const x=f.a[0]+(f.b[0]-f.a[0])*u, z=f.a[2]+(f.b[2]-f.a[2])*u;
      const y=f.a[1]+(f.b[1]-f.a[1])*u*u + Math.sin(u*Math.PI)*.15;      // 先往外、再往下掉
      _q.setFromEuler(_e.set(f.r[0]*u,f.r[1]*u,f.r[2]*u)); _m4.compose(_v3.set(x,y,z),_q,_s3.set(...M.shelfS[f.idx]));
      M.shelfIM.setMatrixAt(f.idx,_m4); });
    M.shelfIM.instanceMatrix.needsUpdate=true;
    if (all) M.shelfDone=true;
  }
  // 閃光與燈光
  if (M.flash>0){ M.flashEl.style.opacity=(M.flash*M.flash*(CALM?.2:1)).toFixed(3); M.flash=Math.max(0,M.flash-dt*2.2); }
  else if (M.flashEl.style.opacity!=='0') M.flashEl.style.opacity='0';
  // 空氣裡的粉塵：霧變濃、偏褐，慢慢散
  if (M.haze>0) M.haze=Math.max(0,M.haze-dt/32);
  if (M.haze===M.hazeSet) return;
  const h=M.hazeSet=M.haze, f=scene.fog.color.setRGB(.024+h*.10,.031+h*.078,.039+h*.050);
  scene.fog.density=.030+h*.026;
  // 看不到東西的地方跟霧同一個顏色，牆頂才不會出現一條硬邊（背景與遮板會再轉一次 sRGB，所以先轉回來）
  scene.background.copy(f); if (M.lid) M.lid.copy(f).convertSRGBToLinear(); if (M.upper) M.upper.opacity=1-h*.75;
}
function onResize(){
  const st=$('stage'); const w=st.clientWidth||640,h=st.clientHeight||420;
  st.classList.toggle('slim', w<460 && !MOBILE());
  if (!renderer) return;
  renderer.setSize(w,h,false); cam.aspect=w/h;
  cam.fov=Math.max(46,Math.min(60,Math.atan(.31/cam.aspect)*2*180/Math.PI));     // 畫面又高又窄時視角放寬，左右才看得到東西
  cam.updateProjectionMatrix();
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
    PP.main=new THREE.WebGLMultisampleRenderTarget(4,4,{...opt,stencilBuffer:true});   // 開 stencil 才會拿到 24 位元深度；不開只有 16 位元，疊得近的東西會閃
    PP.main.samples=4;
    PP.main.texture.encoding=THREE.sRGBEncoding;
    const flat={...opt,depthBuffer:false}; PP.a=new THREE.WebGLRenderTarget(4,4,flat); PP.b=new THREE.WebGLRenderTarget(4,4,flat);
    PP.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    PP.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)); PP.quad.frustumCulled=false;
    PP.scene=new THREE.Scene(); PP.scene.add(PP.quad);
    const vs='varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }';
    const mk=(u,fs)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,depthTest:false,depthWrite:false,toneMapped:false});
    PP.bright=mk({tDiffuse:{value:null},texel:{value:new THREE.Vector2()},thr:{value:.82}},`
      uniform sampler2D tDiffuse; uniform vec2 texel; uniform float thr; varying vec2 vUv;
      void main(){
        vec3 c=( texture2D(tDiffuse,vUv+texel*vec2(-1.,-1.)).rgb + texture2D(tDiffuse,vUv+texel*vec2(1.,-1.)).rgb
               + texture2D(tDiffuse,vUv+texel*vec2(-1.,1.)).rgb + texture2D(tDiffuse,vUv+texel*vec2(1.,1.)).rgb )*.25;
        float l=max(c.r,max(c.g,c.b));
        gl_FragColor=vec4(c*smoothstep(thr,thr+.18,l),1.);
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
  player.move=false;
  const k=(S.task&&S.task.walk)?{}:player.keys;
  if (k.q) player.yaw+=dt*1.5;
  if (k.e) player.yaw-=dt*1.5;
  let mx=0,mz=0;
  if (k.w) mz+=1; if (k.s) mz-=1; if (k.a) mx-=1; if (k.d) mx+=1;
  if (mx||mz){ const l=Math.hypot(mx,mz); mx/=l; mz/=l;
    player.move=true; player.face=Math.atan2(mx*Math.cos(player.yaw)+mz*Math.sin(player.yaw), mz*Math.cos(player.yaw)-mx*Math.sin(player.yaw));
    const sp=3.9*dt, cs=Math.cos(player.yaw), sn=Math.sin(player.yaw);
    const nx=Math.max(-13,Math.min(13,player.pos[0]+(mx*cs+mz*sn)*sp)), nz=Math.max(-13.2,Math.min(6.2,player.pos[1]+(mz*cs-mx*sn)*sp));
    // 撞到桌子、床、柱子就貼著邊滑過去；本來就站在裡面（被放到床邊之類的）時隨便走，才出得來
    const stuck=navBlocked(player.pos[0],player.pos[1]);
    if (stuck || !navBlocked(nx,player.pos[1])) player.pos[0]=nx;
    if (stuck || !navBlocked(player.pos[0],nz)) player.pos[1]=nz; }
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
      if (lines[k]) narrate(lines[k]);      // 各說一次；之後再經過就安靜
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
    if (Math.hypot(n.g.position.x-player.pos[0], n.g.position.z-player.pos[1]) < 2.3){
      const said=n.said||(n.said=[]), t=greetLine(n.name,said); if (!t) continue;
      say(n.name, t, 4800); said.push(t); n.cool=120;
    }
  }
}
/* ---------- 每一格畫面 ----------
   render3D 依序叫下面這些步驟。這裡只把遊戲狀態畫出來，不改劇情、不抽主亂數。 */
/** 相機：不死黏在人身上。跟隨點、繞行角度、遠近三個量各自平滑追上，
    所以轉視角是繞著人轉一圈（不是穿過中間），按 V 拉遠拉近有過場 */
function stepCamera(px,pz,dt){
  const C=M.camS||(M.camS={x:px,z:pz,yaw:player.yaw,zoom:player.wide?1:0});
  const ease=r=>1-Math.exp(-dt*r);
  if (M.menu){                                           // 主選單的背景：從候診區慢慢看向還亮著的藥局
    const a=CALM?0:performance.now()/1000, sway=Math.sin(a*.07)*.32;
    const tall=cam.aspect<1;                             // 直拿的手機：選單在下半部，把藥局抬到上半部
    cam.position.set((tall?-3.4:-1.2)+Math.sin(a*.05)*.7, 2.9+Math.sin(a*.09)*.15, tall?3.4:.9);
    C.at=[(tall?-5.2:-7.4)+sway, tall?-1.6:1.05, -6.6]; cam.lookAt(...C.at); C.x=px; C.z=pz; C.yaw=player.yaw;
    C.fly=CALM?0:1; C.from=cam.position.toArray(); return; }
  C.x+=(px-C.x)*ease(9); C.z+=(pz-C.z)*ease(9);
  let dyaw=player.yaw-C.yaw; dyaw=Math.atan2(Math.sin(dyaw),Math.cos(dyaw));
  C.yaw+=Math.max(-2.4*dt,Math.min(2.4*dt,dyaw*ease(7)));     // 一秒最多轉 140 度左右：走回藥局要轉半圈，不能一下甩過去
  C.zoom+=((player.wide?1:0)-C.zoom)*ease(4.5);
  const zz=C.zoom*C.zoom*(3-2*C.zoom), mix=(a,b)=>a+(b-a)*zz;
  const cs=Math.cos(C.yaw), sn=Math.sin(C.yaw);
  const dist=mix(8.5,16.5), ht=mix(5.5,13.5), look=mix(2.3,4.5);
  let sx=0,sy=0;
  if (shake>0){ shake=Math.max(0,shake-dt*1.5); if (!CALM){ sx=fxRnd(-.25,.25)*shake; sy=fxRnd(-.2,.2)*shake; } }
  cam.position.set(C.x-sn*dist+sx, ht+sy, C.z-cs*dist);
  const at=[C.x+sn*look, mix(.05,.2), C.z+cs*look];
  if (C.fly>0){                                          // 剛離開主選單：鏡頭從選單的位置滑到藥師背後
    C.fly=Math.max(0,C.fly-dt/1.5); const f=C.fly*C.fly*(3-2*C.fly);
    cam.position.set(...cam.position.toArray().map((v,i)=>v+(C.from[i]-v)*f)); at.forEach((v,i)=>{ at[i]=v+(C.at[i]-v)*f; }); }
  cam.lookAt(...at);        // 看低一點：牆上緣以上只是一片黑
}
/** 動作：走路、呼吸、手上在做事、抱東西。站著的人會看向走近的藥師，藥師會看向在窗口等的人 */
function stepGestures(dt){
  const near=(g,r)=>Math.hypot(player.pos[0]-g.position.x,player.pos[1]-g.position.z)<r;
  const lookMe=(g,r)=>near(g,r)?lookAtXZ(g,player.pos[0],player.pos[1]):0;
  const waiting=visitors.find(v=>v.here);
  animate(M.player,dt,{work:!!(S.task && !S.task.walk && S.atBench), slump:Math.max(0,Math.min(1,(S.fatigue-45)/45)),
    look:S.task?0:waiting?lookAtXZ(M.player,waiting.g.position.x,waiting.g.position.z):0});
  holdMeds(M.player);
  M.npcs.forEach(n=>{
    const still=!n.going && !n.errand;
    const bend=still?boxPose(n):boxPose(n,0);
    // stand：停電時手上有手電筒，不換站姿
    animate(n.g,dt,{work:still && !!(n.poi && n.poi[3]===1) && !n.carry && !bend, care:!!n.poi && n.poi[5], carry:n.carry||bend>0, bend, look:still?lookMe(n.g,3.2):0, stand:still&&M.power.mode==='main'?n.stand:0}); });
  M.helperNpcs.forEach((g,i)=>{ const r=S.helpers[i]; if (!g.visible||!r) return;
    const on=!!(r.job||r.chore) && !g.userData.walk.pts.length;
    animate(g,dt,{work:on, look:on?0:lookMe(g,2.6)}); holdMeds(g); });      // 配藥、分裝、盤點：手上真的有東西
  visitors.forEach(v=>{ if (v.npc) return; const bend=boxPose(v); animate(v.g,dt,{carry:v.carry||bend>0, bend}); });
  M.sec.forEach(g=>{ if (g.visible) animate(g,dt); });
}
/** 讀數、燈與光暈：都跟著發電機、冷藏庫與油量走 */
function stepLights(dt,now){
  if (!M.lastP || now-M.lastP>420){ M.lastP=now; drawFridge(); }
  const hot=S.fridge>8;
  M.fglow.color.setHex(hot?0xd9873a:0x4fa8b8);
  M.fglow.intensity = hot? .55+Math.sin(now/220)*.35 : .7;
  M.genLed.material.color.setHex(S.genOn?0x4f9268:0x5a3030);
  M.genLed.material.emissive.setHex(S.genOn?0x4f9268:0x3a1a1a);
  M.work.intensity=M.power.mode==='cut'?0:(S.genOn?WORK_LIGHT:1.0)+(S.genOn?Math.sin(now/900)*.06:0);   // 檯燈也是電池的：斷電那一下先黑，再自己亮回來
  M.bench.material.emissiveIntensity=S.genOn?.55:.18;
  M.cone.material.opacity=.10*Math.min(1,M.work.intensity/WORK_LIGHT);
  if (M.pool) M.pool.material.opacity=S.genOn?.075+Math.sin(now/900)*.006:.022;
  if (M.winLight) M.winLight.intensity=S.genOn?(S.pickups.some(k=>k.phase==='wait')?1.35:.85):.2;
  // 燈：油快沒了全站不穩；廢棄物區那支燈管自己會閃
  const lowFuel = S.genOn && S.fuel<20;
  const wob = lowFuel && CALM ? .82 : lowFuel ? (.82+Math.sin(now/97)*.08+Math.sin(now/41)*.06+(Math.random()<.02?-.4:0)) : 1;
  powerLights(now, wob);
  if (S.genOn && M.power.mode==='main' && M.flick && !CALM){
    const f=M.flick.userData; f.next-=dt;
    if (f.next<=0){ f.burst=fxRnd(.25,.9); f.next=fxRnd(6,22); }
    if (f.burst>0){ f.burst-=dt; M.flick.intensity*= Math.random()<.5 ? .08 : .7; }
  }
  stepLamps(); stepClock(); stepDaylight();
  // 光暈跟著燈的狀態走
  if (M.glows){
    const G=M.glows, on=S.genOn?1:.25;
    G.work.material.opacity=G.work.userData.op*on*(M.work.intensity/WORK_LIGHT);
    G.win.material.opacity=G.win.userData.op*(M.winLight.intensity/.85);
    G.fr.material.color.setHex(hot?0xd9873a:0x4fa8b8);
    G.fr.material.opacity=G.fr.userData.op*(M.fglow.intensity/.7);
    G.lock.material.opacity=G.lock.userData.op*(M.lock.material.emissiveIntensity/1.3);
    G.gen.material.color.setHex(S.genOn?0x4f9268:0x5a3030);
    G.gen.material.opacity=S.genOn?G.gen.userData.op:.25;
  }
}
/** 空襲的碎屑：新的一次打擊就回到上方重新落下 */
function stepDebris(dt){
  if (debris>(M.lastDebris||0)+.01){
    const p=debrisPts.geometry.attributes.position;
    for (let i=0;i<p.count;i++) p.setY(i,M.debrisY[i]);
    p.needsUpdate=true; }
  if (debris>0){ debris=Math.max(0,debris-dt*.35);
    debrisPts.material.opacity=debris*.7;
    const p=debrisPts.geometry.attributes.position;
    for (let i=0;i<p.count;i++){ p.setY(i, Math.max(0,p.getY(i)-dt*1.6)); }
    p.needsUpdate=true;
  }
  M.lastDebris=debris; debrisPts.visible=debris>0;
}
/** 手電筒：緊急照明亮起之後才拿出來；光束隨手微微晃 */
function stepTorches(now){
  const emg=M.power.mode==='emg';
  M.npcs.forEach((n,i)=>{ const t=n.g.userData.torch; if (!t) return;
    t.visible=emg && !n.carry;
    if (t.visible){ t.rotation.y=Math.sin(now/900+i*1.7)*.18; t.rotation.x=Math.sin(now/1300+i)*.06; } });
  { const t=M.player.userData.torch; t.visible=emg && !S.atBench;
    if (t.visible){ t.rotation.y=Math.sin(now/1100)*.08; } }
}
/** 地上的區域名稱。近景已經有掛牌，大字收淡，才不會疊在白板和佈告上；
    兩個名稱在畫面上重疊時，遠的那個讓開 */
const labelBox=[];
function stepLabels(dt){
  const P=cam.projectionMatrix.elements, zoom=M.camS.zoom, labelV=M.labelV||(M.labelV=new THREE.Vector3()); labelBox.length=0;
  for (const sp of M.labels){ const q=labelV.copy(sp.position).applyMatrix4(cam.matrixWorldInverse), far=Math.max(.1,-q.z), u=sp.userData;
    u.far=q.z<0?far:1e9; u.x=q.x*P[0]/far; u.y=q.y*P[5]/far; u.w=sp.scale.x*u.tw/2*P[0]/far; u.h=sp.scale.y/2*P[5]/far; labelBox.push(u);
    const d=Math.hypot(sp.position.x-player.pos[0],sp.position.z-player.pos[1]); u.op=zoom*.6+(1-zoom)*Math.max(0,Math.min(.34,(d-6)/14)); }
  for (const sp of M.labels){ const u=sp.userData;
    const under=labelBox.some(o=>o!==u && o.op>.01 && (o.far<u.far) && Math.abs(o.x-u.x)<(o.w+u.w)*.9 && Math.abs(o.y-u.y)<(o.h+u.h)*.8);
    u.show=u.show==null?(under?0:1):u.show+((under?0:1)-u.show)*Math.min(1,dt*5);
    sp.material.opacity=u.op*u.show; sp.visible=sp.material.opacity>.01; }
}
function render3D(dt){
  if (!renderer) return;
  if (M.resize){ M.resize=false; onResize(); }
  const now=performance.now();
  stepFigures(dt,now);                                    // 鏡頭跟著畫面上的人，不是跟著劇情裡的位置
  const px=M.player.position.x, pz=M.player.position.z;
  // 處方籃高度＝佇列
  let q=0; for (const j of S.jobs) if (j.status==='pending' && ++q>=10) break;
  M.baskets.forEach((b,i)=>b.visible=i<q);
  stepCamera(px,pz,dt);
  fadeOccluders(dt);
  stepGestures(dt);
  stepLights(dt,now);
  if (M.motes){ M.motes.rotation.y+=dt*.05; M.motes.material.opacity=S.genOn?.55:.12; }
  M.lock.material.emissiveIntensity=1.0+Math.sin(now/700)*.35;
  if (dust) dust.rotation.y+=dt*0.012;
  stepDebris(dt);
  stepLabels(dt);
  M.lifeU.value=now/1000;
  stepStrikeFx(dt);
  if (typeof audioTick==='function') audioTick(dt,now);
  if (M.flash>.4 && !CALM) M.lights.forEach(l=>l.intensity+=M.flash*3);   // 打擊那一瞬，所有燈一起爆亮
  stepTorches(now);
  // 陰影貼圖：畫質等級決定隔幾幀更新一次（場景靜態，只有人在動）
  M.frame=(M.frame||0)+1;
  if (renderer.shadowMap.enabled && M.frame%(perf.shadowEvery||1)===0) renderer.shadowMap.needsUpdate=true;
  // 累了，視野邊緣跟著暗下來（55 以上開始，分 10 段，變了才寫 CSS）
  const fb=Math.max(0,Math.min(10,Math.round((S.fatigue-45)/5.5)));
  if (fb!==M.fatB){ M.fatB=fb; const st=$('stage').style;
    st.setProperty('--vin',(36-fb*1.6)+'%'); st.setProperty('--vo',(.74+fb*.016).toFixed(3)); }
  drawFrame(now);
}
