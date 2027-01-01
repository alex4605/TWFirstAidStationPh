"use strict";
/* 還開著 STILL OPEN — 場景陳設：牆面佈告、醫療器材、避難的人與行李（只在開場跑一次） */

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
  cell(6,'#e0d9c6','#3a3226','今天的值班表',['藥師　1（白班）','護理　3','醫師　3','志工　＿＿']);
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
    const g=person(nextC(),false,{trouser:TRO[ci%TRO.length],skin:SKIN[ci%4],floor:true,child:child?.6:0,...(child?{}:seatKit(ci)),lo:true});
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
