"use strict";
/* 還開著 STILL OPEN — 把急救站蓋起來：牆面、藥局、留觀、庫備、燈具、裡面的人（只在開場跑一次） */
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
  [[GATE.x,-11.2],[GATE.x,-13.0]].forEach(([x,z])=>{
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
      new THREE.MeshBasicMaterial({map:textTex(t,'#161d20','#8b9a93'),transparent:true}));
    add(m, x,1.62,z+.42); hangOn(x,z,m);
  });
  // 牆上的「B2」
  { const m=new THREE.Mesh(new THREE.PlaneGeometry(1.5,.9),
      new THREE.MeshBasicMaterial({map:textTex('B2','#12181b','#6f7e78'),transparent:true}));
    add(m,-13.2,2.1,-1.5, Math.PI/2); }
  // 消防栓箱與滅火器
  add(box(.24,.7,.5,0x8c3b32,{rough:.7}), -13.13,1.05,-6.4);
  if (!small) [[-13.05,-5.9],[13.05,2.2]].forEach(([x,z])=>
    add(cyl(.09,.5,0x9c4038,10,.55,.2), x,.25,z));       // 站在地上，不是懸在箱子下面
  // 配電箱
  add(box(.62,.8,.24,0x39423f,{rough:.8,metal:.25}), -13.1,1.5,2.6);
  // 天花板通風管與灑水頭
  // 通風管沿著牆邊走，不要橫切活動空間
  // 通風管在鏡頭高度附近，擋到視線、或它靠著的那面牆淡掉時一起變淡（各自一份材質）
  const duct=(r,len,side)=>{ const d=new THREE.Mesh(geo(`C${r}|${len}|9`,()=>new THREE.CylinderGeometry(r,r,len,9)),
    new THREE.MeshStandardMaterial({color:0x2b3336,roughness:.75,metalness:.3}));
    d.userData.fade=1; d.userData.walls=M.walls[side]; M.occ.push(d); return d; };
  [[0,-9.1,'n'],[0,6.2,'s']].forEach(([x,z,side])=>{
    const d=duct(.19,25,side); d.rotation.z=Math.PI/2; add(d, x,3.2,z); });
  [[-12.9,-1.5,'w'],[12.9,-1.5,'e']].forEach(([x,z,side])=>{
    const d=duct(.17,15,side); d.rotation.x=Math.PI/2; add(d, x,3.2,z); });
  // 地上的舊油漬
  if (!small) [[-11.0,4.4,1.5],[8.6,3.2,1.1],[-1.2,5.0,.9],[10.4,-6.0,1.3]].forEach(([x,z,r])=>{
    const o=new THREE.Mesh(geo('oil'+r,()=>new THREE.CircleGeometry(r,14)), basicMat(0x080b0c,.45,{dw:false}));
    o.rotation.x=-Math.PI/2; add(o, x,.018,z); });
  // 隔離區那一頭往車道口的箭頭
  { const ex=new THREE.Mesh(new THREE.PlaneGeometry(.8,.3),
      new THREE.MeshBasicMaterial({map:textTex('← 出口','#0f1518','#7fbf8f'),transparent:true}));
    add(ex, 8.6,2.3,-9.43); }
  // 灑水頭：一顆一顆接在北牆那條紅色主管下面
  if (!small){
    const head=geo('sprinkler',()=>new THREE.LatheGeometry([[.016,.03],[.016,-.01],[.028,-.02],[.012,-.035],[.012,-.07],[.044,-.075],[.044,-.083],[.001,-.083]].map(p=>new THREE.Vector2(...p)).reverse(),8));
    for (let i=0;i<10;i++) add(new THREE.Mesh(head,stdMat(0x9a8a5c,.45)), -11+i*2.5,2.975,-9.33); }
  // 沒開走的那台車：庫備品區旁邊的角落
  {
    buildCar(-11.4,5.0,.18);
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
  [[GATE.x,-8.0,.1,2.8],[0,-6.6,6.6,.1],[-4.6,-5.2,.1,3.0],[-4.6,-3.6,7.0,.1]]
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
  isoTent();
  // 折疊桌：檢傷與行政
  [[-.4,-5.2,0],[-10.5,-7.4,0],[-12.8,-7.9,Math.PI/2]].forEach(([x,z,ry])=>{
    add(box(1.7,.06,.75,0xa8a190,{rough:.6}), x,.74,z, ry);
    [[-.75,-.3],[.75,-.3],[-.75,.3],[.75,.3]].forEach(([ox,oz])=>
      add(cyl(.03,.72,0x39423f,6,.6,.35), x+(ry?oz:ox),.36,z+(ry?ox:oz))); });
  // 車道口靠牆的擔架
  [[-1.15,.05],[-.62,-.04]].forEach(([x,tilt])=>{                                   // 帆布擔架立著靠牆：兩根桿子、一片布、橫桿
    const g=holder(x,-9.16); g.rotation.set(-.17,0,tilt);
    [-.24,.24].forEach(o=>g.put(rod(.018,2.05,0x8a9296,{rough:.4,metal:.5}),o,1.0,0)); g.put(box(.46,1.72,.02,0x36443b,{rough:.95}),0,1.0,.005); [.12,1.88].forEach(y=>g.put(box(.50,.03,.03,0x6f7a76,{rough:.5,metal:.4}),0,y,-.02)); });
  // 感染性廢棄物桶（黃桶、黑蓋、生物危害標誌）與上面那個針具收集桶
  [[-12.0,2.4,.2],[-11.0,2.4,-.15],[-12.0,4.0,.35]].forEach(([x,z,ry])=>wasteDrum(x,z,ry));
  // 氧氣鋼瓶架
  add(box(1.3,.1,.5,0x39423f,{rough:.7,metal:.3}), 4.0,.06,-8.4);
  // 酒精與洗手架（領藥窗口旁）
  add(cyl(.05,1.1,0x39423f,8,.6,.4), WINDOW[0]+1.3,.55,WINDOW[1]+1.0);
  add(softMesh(softGeo(.10,.20,.08,4,10,5),0x9fb4b0,.4), WINDOW[0]+1.3,1.2,WINDOW[1]+1.0); add(box(.05,.03,.09,0x3a7f8a,{rough:.5}), WINDOW[0]+1.3,1.315,WINDOW[1]+1.02);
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
    [-.42,0,.42].forEach(o=>{ add(box(.10,.09,1.0,0x5a5140,{rough:.95}), x+o,.045,z); }); [-.44,-.22,0,.22,.44].forEach(o=>add(box(1.2,.02,.14,0x6a5f4a,{rough:.95}), x,.10,z+o));
    [[-.24,.40,.46],[.25,.44,.48]].forEach(([o,h,w])=>carton(w,h,.80,0x726550,x+o,z,0,.11)); carton(.62,.32,.60,0x685d4a,x-.05,z+.04,.12,.55); });
  // 檢傷桌上的號碼牌與紙夾
  if (!small){
    add(box(.16,.02,.22,0xe4dcc8,{rough:.6,emissive:0x3a3424,ei:.5}), -.9,.78,-5.1);
    add(box(.3,.03,.22,0x3e4a50,{rough:.5}), .1,.78,-5.3); }
  // 各區的掛牌：掛在人的後方（離鏡頭較遠那側），才不會擋到窗口來的人和檢傷桌
  [['檢傷','單一入口',.1,-6.8],['領藥','窗口',WINDOW[0]+.45,WINDOW[1]-1.1],
   ['留觀','10 床',8.5,-3.9],['廢棄物','感染性',-10.5,.9]].forEach(([t,sub,x,z])=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.42),
      new THREE.MeshBasicMaterial({map:textTex(t+'　'+sub,'#141b1e','#c6b184'),transparent:true}));
    add(m,x,2.35,z);
    [-.44,.44].forEach(o=>add(cyl(.009,.62,0x4a5458,6,.6,.4), x+o,2.87,z)); });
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
  // 管線跟著所屬的那面牆：鏡頭在牆外、牆淡掉時，管子不能還橫在畫面中間。北牆被車道口分成左右兩段
  const walls=[M.walls.n[0],M.walls.n[1],M.walls.s[0]].map(w=>[w.position.x,w.position.z,holder(0,0)]);
  const fix=m=>{ walls[m.position.z>0?2:m.position.x<GATE.x?0:1][2].add(m); return m; };
  const run=(x0,x1,y,z,r,c)=>{ const m=pipe(x1-x0,r,c,true); m.position.set((x0+x1)/2,y,z); fix(m); };
  [[-13.2,GATE.x],[GATE.x,13.2]].forEach(([p,q])=>{
    run(p,q,3.05,-9.33,.075,0x7a2e28);  // 消防灑水主管
    run(p,q,2.82,-9.36,.05,0x4f5a5c);   // 給水管
    run(p,q,2.55,-9.42,.022,0x8a9290); });        // 電線管
  run(-13.2,13.2,2.95,6.33,.075,0x7a2e28);
  // 管子的吊架
  for (let x=-12;x<=12;x+=3){ const h=box(.04,.3,.1,0x3a4246,{rough:.6,metal:.4}); h.position.set(x,3.2,-9.36); fix(h); }
  // 垂直管：從主管下到消防栓箱、到洗手台的方向
  [[-12.4,-9.33,0x7a2e28,.06],[3.2,-9.36,0x4f5a5c,.045],[10.2,-9.36,0x4f5a5c,.045]].forEach(([x,z,c,r])=>{
    const m=pipe(2.2,r,c,false); m.position.set(x,1.95,z); fix(m); });
  // 接線盒與開關
  [-10.8,-6.6,-2.2,3.6,7.4,11.6].forEach(x=>{
    const b=box(.16,.16,.07,0x9aa19e,{rough:.5,metal:.2}); b.position.set(x,2.55,-9.41); fix(b);
    if (!small){ const d=pipe(1.2,.02,0x8a9290,false); d.position.set(x,1.95,-9.42); fix(d);
      const sw=box(.1,.14,.03,0xc9cdc8,{rough:.5}); sw.position.set(x,1.32,-9.42); fix(sw); } });
  walls.forEach(([x,z,g])=>{ const m=hangOn(x,z,g); m.castShadow=false; m.userData.nav=0; });     // nav=0：管線貼著牆，牆已經擋路了；合併後的外框會連車道口一起蓋住
  // 牆裙：一公尺高的漆，加一條細線
  const band=(x,z,w,ry)=>{
    const m=new THREE.Mesh(geo(`band${w}`,()=>new THREE.PlaneGeometry(w,1.0)), stdMat(0x24302c,.9));
    m.position.set(x,.5,z); m.rotation.y=ry; m.receiveShadow=true; add(m);
    const l=new THREE.Mesh(geo(`bandl${w}`,()=>new THREE.PlaneGeometry(w,.05)), stdMat(0x7c8a6a,.8));
    l.position.set(x,1.02,z); l.rotation.y=ry; add(l); };
  band(-6.75,-9.44,12.9,0); band(8.05,-9.44,10.3,0); band(0,6.44,26.4,Math.PI);
  band(-13.24,-1.5,16,Math.PI/2); band(13.24,-1.5,16,-Math.PI/2);
  // 告示：一張貼圖集，每張海報只是 UV 不同
  const tex=posterAtlas(), pm=new THREE.MeshStandardMaterial({map:tex,color:0x9a9a96,roughness:.85});
  TEXDRAW.push(()=>{ const n=posterAtlas(); tex.image=n.image; tex.needsUpdate=true; });
  const poster=(i,x,y,z,ry,s)=>{
    const g=new THREE.PlaneGeometry(.62*(s||1),.62*(s||1)), uv=g.attributes.uv;
    const u0=(i%4)/4, v0=1-(Math.floor(i/4)+1)/2;
    for (let k=0;k<uv.count;k++) uv.setXY(k,u0+uv.getX(k)/4, v0+uv.getY(k)/2);
    const m=new THREE.Mesh(g,pm); m.position.set(x,y,z); m.rotation.y=ry||0;
    m.rotation.z=fxRnd(-.03,.03); m.receiveShadow=true; add(m); };
  // 藥局後牆整面被藥架擋住：管制藥品的告示貼在管制櫃門上，五對貼在調劑檯正面
  poster(4,BENCH[0]+2.6,1.30,BENCH[1]-1.575,0,.62);
  poster(0,BENCH[0]-.5,.50,BENCH[1]+.77,0,.72);
  poster(1,-2.5,1.72,-9.43);   poster(5,-1.72,1.78,-9.43);               // 檢傷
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
    const top=softMesh(softGeo(1.95,.10,.70,7,14,5),col||0x4f5f58,.85); top.position.y=.575; g.add(top);
    [[-.88,-.28],[.88,-.28],[-.88,.28],[.88,.28]].forEach(([lx,lz])=>{
      const l=cyl(.025,.56,0x6a7470,6,.5,.4); l.position.set(lx,.28,lz); g.add(l); });
    const pw=softMesh(softGeo(.32,.11,.50,3,12,5),0xb4b9b2); pw.position.set(-.76,.665,0); g.add(pw);       // 枕頭
    if (pat){
      const pp=person(pat,true,{skin:SKIN[Math.floor(Math.random()*4)],trouser:0x39423f,lo:true});
      pp.position.set(0,.62,0); pp.rotation.y=Math.PI/2; g.add(pp);
      const sh=softMesh(blanketGeo(.74,1.10,.30,2),0x9ba8a4,.95); sh.position.set(.42,.622,0); sh.rotation.y=Math.PI/2; sh.userData.life=1; g.add(sh); drape(sh,pp);     // 被單蓋腿
    }
    add(g); aoDecal(x,z,2.4,1.2,ry);
    return g;
  };
  /* 處置燈：底座＋立桿＋彎過去的燈頭 */
  const procLamp=(x,z,ry)=>{
    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry||0;
    const b=cyl(.22,.05,0x3a4246,10,.6,.4); b.position.y=.03; g.add(b);
    const p=cyl(.022,1.7,0x8a9290,8,.4,.6); p.position.y=.87; g.add(p);
    const V=(x,y)=>new THREE.Vector2(x,y), P=(x,y)=>new THREE.Vector3(x,y,0);
    g.add(new THREE.Mesh(geo('plarm',()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3([P(0,1.70),P(.02,1.92),P(.17,2.05),P(.38,2.06),P(.50,1.99),P(.53,1.93)]),18,.015,6)),stdMat(0x8a9290,.4,.6)));   // 蛇管
    const h=new THREE.Group(); h.position.set(.55,1.86,0); h.rotation.z=.16; g.add(h);
    h.add(new THREE.Mesh(geo('plshade',()=>new THREE.LatheGeometry([V(.150,-.052),V(.158,-.052),V(.152,-.020),V(.120,.030),V(.070,.062),V(.034,.074),V(.030,.110),V(0,.112)],18)),stdMat(0xaab2ae,.45,.1)));   // 琺瑯燈罩：外面是暗的，亮的是裡面
    const bulb=new THREE.Mesh(geo('plbulb',()=>new THREE.SphereGeometry(.146,16,6,0,Math.PI*2,0,Math.PI/2).scale(1,.34,1).rotateX(Math.PI)),stdMat(0xfff2d8,.4,0,0xfff2d8,1.25)); bulb.position.y=-.046; h.add(bulb);
    add(g);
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
    add(g); hangOn(x,z,g); };
  const sharps=(x,y,z)=>{ const g=holder(x,z); g.put(box(.2,.26,.14,0xd8c22a,{rough:.6}),0,y,0); g.put(box(.22,.05,.16,0xc8382c,{rough:.6}),0,y+.15,0); hangOn(x,z,g); };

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
  // 沙包牆
  const sand=[0x7a6e55,0x6e6450,0x847659,0x6a604c];
  const sandbag=(x,y,z,ry,k)=>{ const m=new THREE.Mesh(
    geo('sbag',()=>softGeo(.57,.19,.34,4,10,4)), stdMat(sand[k%4],.98));
    m.position.set(x,y,z); m.rotation.y=ry+fxRnd(-.08,.08); m.castShadow=true; m.receiveShadow=true; add(m); };
  [[-1.0,.35,-10.9],[2.5,4.1,-10.9],[8.0,9.6,-9.05]].forEach(([x0,x1,z],w)=>{        // 門外兩堆錯開的擋牆，門內靠牆還有一堆備用的
    let k=w*7;
    for (let row=0;row<4;row++){
      const off=row%2?.28:0;
      for (let x=x0+off;x<=x1-.25;x+=.56) sandbag(x+.28,.09+row*.17,z,0,k++);
    }
    aoDecal((x0+x1)/2,z,x1-x0+.6,.9);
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
    const bl=softMesh(blanketGeo(child?.55:.80,L,child?.22:.33,ci%4),BLK[ci%BLK.length],.97);
    bl.position.set(x+L*.12,.03,z); bl.rotation.y=Math.PI/2+fxRnd(-.06,.06); bl.userData.life=1; add(bl); drape(bl,pp);
    // 枕頭：捲起來的外套
    const pl=softMesh(softGeo(.30,.12,.36,3,10,4),0x5a574e); pl.position.set(x-(child?.62:.98),.08,z); add(pl);
  };
  // 背靠牆坐在地上的人（面向 -z，靠著南牆）
  const leaner=(x,z,ry,child)=>{
    const g=person(nextC(),false,{trouser:TRO[ci%TRO.length],skin:SKIN[ci%4],floor:true,child:child?.6:0,lo:true});
    g.position.set(x,0,z); g.rotation.y=ry; add(g);
  };
  // 家當
  const bag=(x,z,c,ry)=>{ const b=holder(x,z,ry||fxRnd(-.6,.6)), k=c||0x3e4446;          // 登山背包：主袋、前袋、背帶、提把
    b.put(softMesh(softGeo(.32,.44,.20,4,12,5),k),0,.22,0); b.put(softMesh(softGeo(.24,.20,.09,4,10,4),shadeHex(k,.82)),0,.15,.12); b.put(box(.10,.02,.03,shadeHex(k,.6)),0,.45,0);
    [-.09,.09].forEach(o=>b.put(box(.045,.32,.02,shadeHex(k,.65)),o,.24,-.105)); };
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
  // 行政區白板
  const wb=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.3), new THREE.MeshStandardMaterial({map:dutyBoard(),color:0xa8a8a4,roughness:.6}));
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
       cap: i===2?0x4a4238 : null, pack: i===5?0x4b4238 : null, sit: sit && ['lap','lean','cross'][i%3], lo:true});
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
    M.npcs.push({g,name,role:r,poi:st,going:false,stay:fxRnd(2,14),cool:fxRnd(0,40),carry:st[4]==='pick'});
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
      vest:k.vest, band:k.band, skin:SKIN[k.skin||0], style:'short', boot:true, pack: sp.k==='en'?0x5a5648:null});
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
  const key=new THREE.DirectionalLight(0x93a8ad,.30); key.position.set(6,18,2);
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
/** 玩家（藥師，白袍）與腳下的圈 */
function buildPlayer(){
  // 玩家（藥師，白袍）
  M.player=person(0xe6e1d4,false,{coat:true,exact:true,hair:0x1c1714,style:'short',lanyard:0xb87a2e,trouser:0x2f3a40});
  const ring=new THREE.Mesh(new THREE.RingGeometry(.5,.6,26),
    new THREE.MeshBasicMaterial({color:0xd99a3c,transparent:true,opacity:.6}));
  ring.rotation.x=-Math.PI/2; ring.position.y=.05; M.player.add(ring);
  scene.add(M.player);
  addTorch(M.player);                                    // 離開檯燈範圍才拿出來
}
/* 開場建一次場景。順序不能調：建立時會抽畫面用的亂數，而且後面的會用到前面放進 M 的東西 */
