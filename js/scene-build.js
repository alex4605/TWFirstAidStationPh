"use strict";
/* 還開著 STILL OPEN — 把急救站蓋起來：地坪與牆、藥局、庫備、留觀、人、燈具（只在開場跑一次） */
const WORK_LIGHT=2.0;          // 調劑檯那盞燈的亮度。再亮，檯面跟白袍就會整片死白
/** 會擋住鏡頭的東西登記起來，擋到你的時候變淡 */
function occ(m){ m.material.transparent=false; m.userData.fade=1; M.occ.push(m); return m; }
/** 地坪、分區外框與名牌、四面牆、柱子 */
function buildRoom(){
  // 地面：所有地坪共用一張水泥紋理，UV 依實際尺寸放大，紋理密度一致
  const conc=concreteTex(), crough=roughTex();
  const floor=new THREE.Mesh(worldUV(new THREE.PlaneGeometry(28,32),28,32,4),
    new THREE.MeshStandardMaterial({color:0x0e1214,roughness:1,metalness:.08,map:conc,roughnessMap:crough}));
  floor.rotation.x=-Math.PI/2; floor.position.z=-8; floor.receiveShadow=true; scene.add(floor);      // 只鋪到牆外的引道：再遠是土，露出來反而看得到邊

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
  const wall=(x,z,w,d,h,c)=>{const m=occ(box(w,h,d,c||0x161d20,{rough:1,own:true}));
    m.geometry=boxWorldUV(m.geometry.clone(),w,h,d,4); m.material.map=conc;
    m.position.set(x,h/2,z); scene.add(m); return m; };
  { const a=GATE.x-GATE.w/2, b=GATE.x+GATE.w/2;                                    // 北牆：中間留車道口
    const over=wall(GATE.x,GATE.z,GATE.w,.5,3.4-GATE.h); over.position.y=(3.4+GATE.h)/2;
    M.walls={n:[wall((a-13.5)/2,GATE.z,a+13.5,.5,3.4),wall((b+13.5)/2,GATE.z,13.5-b,.5,3.4),over], s:[wall(0,6.7,27,.5,3.4)],
      w:[wall(-13.5,-1.5,.5,17,3.4)], e:[wall(13.5,-1.5,.5,17,3.4)]}; }
  // 十根柱子：鏡頭在人後面，柱子常常剛好擋在中間——每根各自能變淡
  [[-9.5,-1.5],[-9.5,3.5],[-4.5,-1.5],[-4.5,3.5],[1,-1.5],[1,3.5],[7,-1.5],[7,3.5],[11.4,-1.5],[11.4,3.5]]
    .forEach(([x,z])=>{ const m=occ(box(.8,3.4,.8,0xffffff,{rough:.92,own:true}));
      m.material.map=PT||(PT=pillarTex()); m.position.set(x,1.7,z); scene.add(m);
      const pad=aoDecal(x,z,2.0,2.0); pad.material=pad.material.clone(); m.userData.hang=[pad]; });      // 柱子淡掉的時候，腳下的影子跟著淡
  // 牆腳的暗：四面牆內側各一條
  aoDecal(-6.9,-9.0,13.2,.9,0,'strip'); aoDecal(8.2,-9.0,10.6,.9,0,'strip'); aoDecal(0,6.0,26.5,.9,Math.PI,'strip');
  aoDecal(-12.8,-1.5,16.5,.9,Math.PI/2,'strip'); aoDecal(12.8,-1.5,16.5,.9,-Math.PI/2,'strip');
}
/** 調劑檯、管制櫃、領藥窗口與地上的排隊線 */
function buildPharmacy(small){
  // 藥局
  const bench=box(4.4,.9,1.5,0x3a3226,{rough:.55,metal:.15});
  bench.position.set(BENCH[0],.45,BENCH[1]); scene.add(bench);
  aoDecal(BENCH[0],BENCH[1],5.4,2.4);
  aoDecal(BENCH[0]-.2,BENCH[1]-1.95,5.6,1.2);           // 藥品架靠牆那一排
  const top=new THREE.Mesh(new THREE.BoxGeometry(4.5,.07,1.6),
    new THREE.MeshStandardMaterial({color:0x685f4b,roughness:.82,emissive:0x1c160b,emissiveIntensity:.55}));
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
  dressBench(small);
  occ(buildShelf(small));
  const cab=box(1.0,1.7,.6,0x2a2226,{rough:.65,metal:.2});
  cab.position.set(BENCH[0]+2.6,.85,BENCH[1]-1.9); scene.add(cab);
  aoDecal(BENCH[0]+2.6,BENCH[1]-1.9,1.6,1.2);
  const lock=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),
    new THREE.MeshStandardMaterial({color:0xb8586b,emissive:0xb8586b,emissiveIntensity:1.3}));
  lock.position.set(BENCH[0]+2.6,1.05,BENCH[1]-1.58); scene.add(lock); M.lock=lock;
  // 調劑檯下的光暈：讓那盞燈真的在地上留下一圈
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(9,9),
    new THREE.MeshBasicMaterial({map:poolTex(),color:0xffcf8a,transparent:true,opacity:.11,depthWrite:false}));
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
  sign.position.set(-2.93,2.2,WINDOW[1]); sign.rotation.y=Math.PI/2; scene.add(sign);      // 朝外，給來領藥的人看
  const wl=new THREE.PointLight(0xffc98a,.85,6,2); wl.position.set(-2.4,2.0,WINDOW[1]);
  scene.add(wl); M.winLight=wl;
  // 地面的排隊線
  for (let i=0;i<4;i++){
    const ln=new THREE.Mesh(new THREE.PlaneGeometry(.5,.07),
      new THREE.MeshBasicMaterial({color:0x4a4231,transparent:true,opacity:.55}));
    ln.rotation.x=-Math.PI/2; ln.position.set(-2.0+i*0.9,.025,WINDOW[1]); scene.add(ln);
  }
}
/** 冷藏庫、庫備層架、發電機、行政區白板 */
function buildStores(small){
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
  stockRack(-10.1,-9.12,small);                          // 原本三片層板懸空插在站長的桌子裡
  cabinetFaces();
  // 發電機
  buildGenerator(-12.0,-2.4);
  aoDecal(-12.0,-2.4,2.5,1.9);
  M.genLed=new THREE.Mesh(new THREE.SphereGeometry(.06,8,6),
    new THREE.MeshStandardMaterial({color:0x4f9268,emissive:0x4f9268,emissiveIntensity:2}));
  M.genLed.position.set(-12.0,1.32,-1.85); scene.add(M.genLed);
  // 行軍床：夜裡你睡的地方
  { const g=holder(-10.55,1.0), m={rough:.6,metal:.3}; g.put(box(1.86,.05,.66,0x55604c,{rough:.95}),0,.36,0);
    [-.33,.33].forEach(z=>g.put(box(1.9,.035,.035,0x8a9296,m),0,.37,z)); [-.8,0,.8].forEach(x=>[-1,1].forEach(q=>g.put(box(.03,.44,.03,0x8a9296,m),x,.19,q*.17,[q*.75,0,0])));
    g.put(softMesh(softGeo(.34,.11,.46,3,10,4),0xb9b6a8),-.70,.43,0); g.put(softMesh(softGeo(.52,.10,.58,3,10,4),0x6b6458),.58,.43,0);
    aoDecal(-10.55,1.0,2.3,1.1); }
  // 行政區白板
  const wb=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.3), new THREE.MeshStandardMaterial({map:dutyBoard(),color:0xa8a8a4,roughness:.6}));
  M.board=TEXDRAW[TEXDRAW.length-1];
  wb.position.set(-10.5,1.98,-9.40); scene.add(wb);
  [[0,.67,2.68,.045],[0,-.67,2.68,.045],[-1.32,0,.045,1.38],[1.32,0,.045,1.38]].forEach(([x,y,w,h])=>{ const f=box(w,h,.03,0x7f8a88,{rough:.4,metal:.4}); f.position.set(-10.5+x,1.98+y,-9.39); scene.add(f); });
  wallClock(-3.0,2.18,-9.40);
}
/** 留觀十床、點滴與氧氣鋼瓶 */
function buildWard(){
  // 留觀 10 床＋病人
  for (let i=0;i<10;i++){
    const bx=6.3+(i%5)*1.6, bz=-2.4+Math.floor(i/5)*4.6;
    const cover=wardBed(bx,bz,i,i<7);
    aoDecal(bx,bz,1.35,2.6);
    if (i<7){ const pp=person([0xb0453c,0xc09a3e,0x4a8a62][i%3],true,{skin:SKIN[i%SKIN.length],trouser:0x39423f,lo:true});
      pp.position.set(bx,.42,bz); scene.add(pp); drape(cover,pp); }
    if (i<7){                                   // 點滴管：從袋子垂下來，繞一個弧，接到病人手上
      tube([bx+.62,1.40,bz-.69],[bx+.56,.92,bz-.60],.006,0xcfe3e0);
      tube([bx+.56,.92,bz-.60],[bx+.26,.58,bz-.16],.006,0xcfe3e0); }
  }
  // 氧氣鋼瓶
  [[3.6,-8.2],[4.2,-8.2],[-2.4,4.6]].forEach(([x,z])=>{
    const c=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,.9,12),
      new THREE.MeshStandardMaterial({color:0x2f6b4f,roughness:.5,metalness:.35}));
    c.position.set(x,.45,z); c.castShadow=true; scene.add(c);
  });
}
/** 候診的家屬、站長、檢傷護理師、走動的隊員、諮詢者、維安 */
function buildCrew(){
  /* 折疊椅：跟著坐的人轉，靠背一定在背後 */
  const chair=(x,z,ry)=>{ const c=new THREE.Group(), m={rough:.7,metal:.3};
    const st=box(.46,.04,.42,0x34404a,{rough:.8}); st.position.set(0,.425,.02); c.add(st);
    const bk=box(.44,.24,.03,0x34404a,{rough:.8}); bk.position.set(0,.80,-.215); bk.rotation.x=-.10; c.add(bk);
    [-.21,.21].forEach(ox=>{
      const up=box(.026,.90,.026,0x59646a,m); up.position.set(ox,.45,-.19); up.rotation.x=-.10; c.add(up);
      const fl=box(.026,.46,.026,0x59646a,m); fl.position.set(ox,.215,.17); fl.rotation.x=-.16; c.add(fl); });
    c.position.set(x,0,z); c.rotation.y=ry; scene.add(c); };
  // 公共空間的候診家屬
  [[-.6,1.6],[.3,2.2],[1.4,1.2],[2.2,2.6],[-1.2,3.4],[-.2,4.6],[2.6,4.2],[1.0,3.4]].forEach(([x,z],i)=>{
    const CIV=[0x6d7a74,0x7d6f62,0x5f6d78,0x7a6b74,0x6b7566,0x84796a,0x5d6a6a,0x726a5e];
    const sit = i<6;                       // 有椅子的就坐著，站著的是還在等叫號的
    const g=person(CIV[i%CIV.length], false,
      {trouser:[0x2b3236,0x33302a,0x2a2f38][i%3], skin:SKIN[i%SKIN.length],
       cap: i===2?0x4a4238 : null, pack: i===5?0x4b4238 : null, sit: sit && ['lap','lean','cross'][i%3], ...seatKit(i*2+1), lo:true});
    g.position.set(x,0,z); g.rotation.y = sit ? (Math.PI*1.1+fxRnd(-.35,.35)) : fxRnd(0,6.2);
    scene.add(g);
    if (sit) chair(x,z,g.rotation.y);
  });

  // 行政區：站長坐在折疊桌前
  {
    const g=person(0xbdb6a4,false,{trouser:0x3a4247,skin:SKIN[1],style:'thin',hair:0x6f6a64,sit:true,badge:0xc9a24e,lo:true});
    g.position.set(-10.5,0,-6.6); g.rotation.y=Math.PI*0.95; scene.add(g);
    chair(-10.5,-6.6,Math.PI*0.95);
  }
  // 檢傷掛號桌後面坐著一位護理師
  {
    const g=person(ROLECOL.nurse,false,{trouser:0x4f7f8c,bonnet:0x7fb8c4,longSleeve:false,mask:0x9fc4d6,skin:SKIN[2],sit:true,lo:true});
    g.position.set(-.4,0,-4.62); g.rotation.y=Math.PI; scene.add(g);
    chair(-.4,-4.62,Math.PI);
  }
  // 走動的隊員
  const roam=[['doc','張醫師',[-5,-2]],['doc','何醫師',[8,1]],['doc','林醫師',[-6,4]],
    ['nurse','李護理師',[7,-3]],['nurse','蘇護理師',[-4,3]],['nurse','周護理師',[10,3]],
    ['vol','吳志工',[0,-7.5]],['psy','葉心理師',[2,4.5]],['lab','汪醫檢師',[-11,-6]],
    ['rad','孫放射師',[11,-2]]];
  const ROLEKIT={doc:{trouser:0x3a4247,badge:0x8fd6c9,coat:true,steth:true,mask:0x9fc4d6},
    nurse:{trouser:0x4f7f8c,bonnet:0x7fb8c4,longSleeve:false,mask:0x9fc4d6},
    psy:{trouser:0x3a4440,badge:0x93d9ae,lanyard:0x3f7f5a,glasses:true},
    lab:{trouser:0x3c3a48,badge:0xc3a2dd,coat:true,shirt:0x8a6fa8,mask:0xe6ebe8,glasses:true},
    rad:{trouser:0x51608a,badge:0x9fb0dd,longSleeve:false,vest:0x3a4a72,lanyard:0x31406a},
    vol:{trouser:0x3a4038,vest:0x6f8a5f,band:0xd9c05e,cap:0x4a5a3e}};
  /* 同一種職類的幾個人要認得出來：膚色、髮型、眼鏡各自固定 */
  const LOOK={'張醫師':{style:'short',glasses:true},'何醫師':{style:'bun',mask:null},'林醫師':{style:'thin',hair:0x6f6a64},
    '吳志工':{style:'short'},'葉心理師':{style:'bob'},'汪醫檢師':{style:'tail'},'孫放射師':{style:'short'}};
  roam.forEach(([r,name,p],i)=>{
    const g=person(r==='lab'?0xe4e0ea:ROLECOL[r], false, {...ROLEKIT[r],skin:SKIN[i%4],hair:HAIR[(i*2)%5],...LOOK[name]}); g.position.set(p[0],0,p[1]); scene.add(g);
    // 一開始就站在自己該在的某個位置上（不是隨便一點：那樣第一趟可能直接穿過柱子）
    const L0=POI[r]||POI.nurse, st=L0.map((_,k)=>L0[(i+k)%L0.length]).find(q=>!spotTaken(q))||L0[0];
    g.position.set(st[0],0,st[1]); g.rotation.y=st[2];
    M.npcs.push({g,name,role:r,poi:st,going:false,stay:fxRnd(2,14),cool:fxRnd(0,40),carry:st[4]==='drop'});
  });
  M.npcs.forEach(n=>addTorch(n.g));
  // 志工搬的那一箱物資：兩手抱在胸前，平常藏起來
  M.npcs.filter(n=>n.role==='vol').forEach(n=>{
    const bx=box(.42,.3,.32,0x8a7a5e,{rough:.9}); bx.position.set(0,1.04,.38); bx.visible=false;
    n.g.add(bx); n.g.userData.carryBox=bx; });
  // 維安：每一種先做一個，藏起來。有人經過的時候才出現
  M.sec = SECURITY.map(sp=>{
    const k=sp.kit;
    const g=person(k.col, false, {trouser:k.trouser, helmet:k.helmet, cap:k.cap,
      vest:k.vest, band:k.band, camo:k.camo, half:k.half, skin:SKIN[k.skin||0], style:'short', boot:true, pack: sp.k==='en'?0x5a5648:null});
    g.visible=false; scene.add(g);
    const tag=new THREE.Mesh(new THREE.PlaneGeometry(1.0,.26),
      new THREE.MeshBasicMaterial({map:textTex(sp.name,'#12181b','#'+(k.band||0x9aa89f).toString(16).padStart(6,'0')),
        transparent:true, depthTest:false}));
    tag.position.y=2.12; g.add(tag); g.userData.tag=tag;
    return g; });
}
/** 環境光、主燈、調劑檯的工作燈與光錐 */
function buildLights(small){
  // 燈光
  /* 原本是一盞平的環境光（0.58），所有東西四面一樣亮，人看起來是剪紙。
     改成上冷下暗的半球光：頭肩亮、腳邊暗，形體出得來，整體亮度差不多。 */
  M.amb=new THREE.AmbientLight(0x384b50,.16); scene.add(M.amb);
  M.hemi=new THREE.HemisphereLight(0x5f7c86,0x14110d,.50); scene.add(M.hemi);
  const rim=new THREE.DirectionalLight(0x5f7f88,.22); rim.position.set(-10,6,10); scene.add(rim);
  const key=M.sun=new THREE.DirectionalLight(0x93a8ad,.30); key.position.set(6,18,2);
  key.castShadow=true; key.shadow.mapSize.set(small?512:1024,small?512:1024); key.shadow.bias=-0.0006;
  key.shadow.camera.left=-18; key.shadow.camera.right=18;
  key.shadow.camera.top=16; key.shadow.camera.bottom=-16; key.shadow.camera.far=44;
  scene.add(key);
  M.work=new THREE.SpotLight(0xffd9a0,WORK_LIGHT,13,Math.PI/4.4,.55,1.6);
  M.work.position.set(BENCH[0],3.15,BENCH[1]+.2);
  M.work.target.position.set(BENCH[0],.9,BENCH[1]);
  M.work.castShadow=true; M.work.shadow.mapSize.set(small?256:1024,small?256:1024); M.work.shadow.radius=3; M.work.shadow.bias=-0.001;
  scene.add(M.work); scene.add(M.work.target);
  { const s=rod(.40,.26,0x3d4a44,{top:.10,seg:20,open:true,rough:.5,metal:.2}); s.position.set(BENCH[0],3.10,BENCH[1]+.2); s.castShadow=false; scene.add(s);   // 工廠燈罩
    const c=rod(.012,.6,0x23282a); c.position.set(BENCH[0],3.5,BENCH[1]+.2); scene.add(c);
    const b=new THREE.Mesh(new THREE.SphereGeometry(.075,10,8),new THREE.MeshBasicMaterial({color:0xffe6b8})); b.position.set(BENCH[0],3.02,BENCH[1]+.2); scene.add(b); }
  // 看得見的光錐：整個地下室裡，只有這一塊是亮的
  {
    const cone=new THREE.Mesh(new THREE.CylinderGeometry(.34,1.50,2.05,24,1,true), beamMat(0xffce8a,.10));
    cone.position.set(BENCH[0],2.0,BENCH[1]+.2); scene.add(cone); M.cone=cone;
    const pool=new THREE.Mesh(new THREE.PlaneGeometry(4.6,4.6),
      new THREE.MeshBasicMaterial({map:poolTex(), color:0xffd9a0, transparent:true, opacity:.11,
        blending:THREE.AdditiveBlending, depthWrite:false, fog:false}));
    pool.rotation.x=-Math.PI/2; pool.position.set(BENCH[0],0.03,BENCH[1]+.2); scene.add(pool);
  }
}
/** 地下室不是空的：椅凳、補給推車、還沒拆的紙箱 */
function buildClutter(){
  /* 現場的東西：地下室不是空的。有人搬進來的、還沒拆的、臨時湊出來的。 */
  {
    const P=[];
    const stool=(x,z,c)=>{ const g=new THREE.Group();
      const top=new THREE.Mesh(new THREE.CylinderGeometry(.21,.21,.06,24),
        new THREE.MeshStandardMaterial({color:c,roughness:.8})); top.position.y=.45; g.add(top);
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(.045,.055,.45,12),
        new THREE.MeshStandardMaterial({color:0x3a4448,roughness:.7,metalness:.3}));
      leg.position.y=.22; g.add(leg); g.position.set(x,0,z); g.castShadow=true; return g; };
    P.push(stool(BENCH[0]-1.0, BENCH[1]+2.0, 0x6b5a3e));
    P.push(stool(WINDOW[0]-1.5, WINDOW[1]+1.2, 0x4b5256));
    // 補給推車
    const cart=new THREE.Group();
    const deck=box(1.1,.06,.62,0x59636a); deck.position.y=.72; cart.add(deck);
    const deck2=box(1.06,.05,.58,0x4a5359); deck2.position.y=.36; cart.add(deck2);
    [[-.48,-.24],[.48,-.24],[-.48,.24],[.48,.24]].forEach(([x,z])=>{
      const p=new THREE.Mesh(new THREE.CylinderGeometry(.028,.028,.72,12),
        new THREE.MeshStandardMaterial({color:0x394247,metalness:.4,roughness:.6}));
      p.position.set(x,.36,z); cart.add(p); });
    [[-.3,.9,0x8a9aa0],[.28,.62,0xb0a184]].forEach(([x,h,c])=>{
      const bx=box(.42,.26,.36,c); bx.position.set(x,h,0); cart.add(bx); });
    cart.position.set(BENCH[0]+2.4, 0, BENCH[1]+2.6); cart.rotation.y=.3; P.push(cart);
    // 還沒拆的紙箱
    [[-9.4,-3.2,.55,0x7d6f57],[-9.0,-3.6,.42,0x6d6250],[-9.6,-2.6,.48,0x84775e],
     [3.4,-8.4,.5,0x776952],[3.9,-8.1,.38,0x6a5f4b]].forEach(([x,z,sz,c])=>{
      carton(sz,sz*.78,sz*.84,c,x,z,fxRnd(-.5,.5)); });
    P.forEach(o=>{o.receiveShadow=true; scene.add(o);});
  }
}
/** 九盞天花板燈；其中一支快壞了 */
function buildCeilingLights(){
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
  ceilingLamps();
}
/** 停電之後的照明：電池燈、蓄光帶、出口燈 */
function buildEmergencyLights(){
  /* ── 緊急照明 ──────────────────────────────
     停電（打擊或柴油用罄）之後，發電機不會再起來，這一班剩下的時間都靠它：
     ・牆上的雙頭緊急照明燈（電池）：八組，燈頭朝下往外打出兩道光；
     ・牆腳的蓄光帶：平常是暗綠色的漆，停電後發亮，標出牆在哪裡；
     ・出口指示燈：一直亮著，停電時更顯眼。
     不另外加燈：九盞天花板燈在停電時搬到緊急燈的位置、換成冷白色，
     燈的數量不變，材質就不用重新編譯，也不會因此掉幀。 */
  M.emg={lamps:[], glows:[]};
  M.emg.beamMat=beamMat(0xdfe8ff,0);
  M.emg.stripMat=new THREE.MeshBasicMaterial({color:0x2c4436,transparent:true,opacity:.95});
  const beamG=new THREE.ConeGeometry(.85,2.3,18,1,true).translate(0,-1.15,0);
  [[-10.5,-9.45,0],[-5.6,-9.45,0],[-1.3,-9.45,0],[11,-9.45,0],[1.5,6.45,Math.PI],[9,6.45,Math.PI],
   [-13.25,-.4,Math.PI/2],[13.25,0,-Math.PI/2]].forEach(([x,z,ry])=>{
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
  [[-6.7,-9.43,12.6,0],[8.1,-9.43,10.2,0],[0,6.43,26,Math.PI],[-13.23,-1.5,15.6,Math.PI/2],[13.23,-1.5,15.6,-Math.PI/2]].forEach(([x,z,w,ry])=>{
    const st=new THREE.Mesh(new THREE.PlaneGeometry(w,.06),M.emg.stripMat);
    st.position.set(x,.32,z); st.rotation.y=ry; scene.add(st); });
  // 出口指示燈的綠光
  M.emg.exit=[glowSprite(0x5fe08a,1.1,.28), glowSprite(0x5fe08a,.9,.28)];
  M.emg.exit[0].position.set(8.6,2.3,-9.3); M.emg.exit[1].position.set(GATE.x,2.74,GATE.z+.55);
  M.power={mode:'main',t:0};
}
/** 粉塵、光暈、打擊碎屑 */
function buildAir(small){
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
      opacity:.55,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}));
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
  debrisPts=new THREE.Points(bg,new THREE.PointsMaterial({color:0xb0a08a,size:.09,transparent:true,opacity:0,depthWrite:false}));   // 平常看不見，寫了深度會在招牌上打洞
  scene.add(debrisPts);
  M.debrisY=Float32Array.from({length:B},(_,i)=>ba[i*3+1]);       // 每次打擊都從原本的高度落下
}
/* 玩家的外觀照開局選的人走：短髮，或綁起來的長髮、身形小一點；懷孕的話，白袍前面會撐起來 */
let LOOK_NOW='';
const lookKey=()=>me().duty==='f'?(me().body==='preg'?'fp':'f'):'m';
const playerFigure=()=>person(0xe6e1d4,false,{coat:true,exact:true,hair:0x1c1714,lanyard:0xb87a2e,trouser:0x2f3a40,
  ...(lookKey()==='m'?{style:'short'}:{style:'tail',build:[.92,.955],belly:lookKey()==='fp'})});
/** 換了人就換掉身體。外面那一層群組留著：走路、鏡頭、手電筒、腳下的圈都認得它 */
function dressPlayer(){
  if (!M.player || LOOK_NOW===lookKey()) return;
  LOOK_NOW=lookKey();
  const g=M.player, u=g.userData, n=playerFigure(), keep=new Set([u.torch,u.ring]);
  g.children.filter(c=>!keep.has(c)).forEach(c=>{ g.remove(c); c.traverse(o=>{ if (o.isSkinnedMesh) o.geometry.dispose(); }); });
  n.children.slice().forEach(c=>g.add(c));
  delete u.meds; delete u.body; Object.assign(u,n.userData);
  if (renderer) renderer.shadowMap.needsUpdate=true;
}
/** 玩家（藥師，白袍）與腳下的圈 */
function buildPlayer(){
  // 玩家（藥師，白袍）
  M.player=playerFigure(); LOOK_NOW=lookKey();
  const ring=new THREE.Mesh(new THREE.RingGeometry(.5,.6,26),
    new THREE.MeshBasicMaterial({color:0xd99a3c,transparent:true,opacity:.6}));
  ring.rotation.x=-Math.PI/2; ring.position.y=.05; M.player.add(ring); M.player.userData.ring=ring;
  scene.add(M.player);
  addTorch(M.player);                                    // 離開檯燈範圍才拿出來
}
/* 開場建一次場景。順序不能調：建立時會抽畫面用的亂數，而且後面的會用到前面放進 M 的東西 */
