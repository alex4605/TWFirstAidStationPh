"use strict";
/* 還開著 STILL OPEN — 人物模型與動作 */

/* ---------- 人 ----------
   每個人是一疊橫截面（loft）堆出來的：頭有下巴與後腦、肩膀會往下斜、手肘膝蓋有粗細。
   顏色寫在頂點上，所以一個人不管穿戴多少東西，都只是一個網格。
   ・會走動的人：十一根骨頭的 SkinnedMesh，一個人一次 draw call，手肘、膝蓋、脖子都彎得順；
   ・不會走動的人（kit.lo）：同一副骨架在建立時就擺好姿勢，烘成靜態網格，再交給 optimizeStatic 合併。
   正面是 +z（走路時 rotation.y = atan2(dx,dz) 讓 +z 朝前進方向）。
   窗口前會換顏色的人傳 kit.own：衣服另外成一個網格、拿自己的材質（userData.body）。 */
const SKIN=[0xd8c6ab,0xcdb694,0xe0cdb4,0xc2a888];
const HAIR=[0x161311,0x201a16,0x2c231c,0x3b2f26,0x121010,0x6f6a64];
/* 骨頭：[上一節, x, y, z]，站直時的位置 */
const BONE={hip:0,chest:1,head:2,a1:3,e1:4,a2:5,e2:6,l1:7,k1:8,l2:9,k2:10};
const RIG=[[-1,0,.92,0],[0,0,1.10,0],[1,0,1.53,.005],[1,-.186,1.425,0],[3,-.186,1.155,0],[1,.186,1.425,0],[5,.186,1.155,0],
  [0,-.088,.90,0],[7,-.088,.50,0],[0,.088,.90,0],[9,.088,.50,0]];
/* 頭的側面：[離頭部中心的高度, 半寬, 半深, 前後偏移]，由下巴到頭頂 */
const SKULL=[[-.152,.022,.026,.050],[-.140,.048,.046,.042],[-.112,.074,.072,.026],[-.070,.092,.096,.010],[-.025,.102,.112,.002],
  [.025,.108,.121,-.004],[.070,.106,.121,-.008],[.108,.092,.107,-.010],[.136,.066,.078,-.011],[.152,.034,.040,-.011]];
function skullAt(y){
  let i=0; while (i<SKULL.length-2 && SKULL[i+1][0]<y) i++;
  const a=SKULL[i], b=SKULL[i+1], u=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0])));
  return [1,2,3].map(k=>a[k]+(b[k]-a[k])*u);
}
const HEADY=1.70;
/* 軀幹的橫截面：[高度, 半寬, 半深, x 偏移, z 偏移] */
const TORSO=[[.835,.171,.124],[.85,.175,.127],[.90,.177,.127],[.97,.170,.121],[1.05,.153,.108],[1.12,.147,.104],[1.20,.156,.112],[1.29,.170,.121,0,.004],
  [1.36,.182,.121,0,.002],[1.41,.186,.112],[1.445,.168,.098],[1.475,.126,.084],[1.50,.080,.070],[1.515,.064,.062]];
const VEST=[[.965,.176,.130],[.985,.182,.136],[1.10,.176,.132],[1.22,.180,.138],[1.33,.192,.144,0,.003],[1.40,.180,.134],[1.45,.146,.112],[1.475,.112,.094]];

/** 雕塑檯：往上加形狀，最後一次取出頂點資料。part 1 是會換色的衣服，0 是其他 */
function sculptor(){
  const V=[], I=[[],[]], c=new THREE.Color(), v=new THREE.Vector3();
  const put=(x,y,z,color,bone,part,m)=>{
    v.set(x,y,z); if (m) v.applyMatrix4(m);
    c.setHex(color); const b=typeof bone==='function'?bone(y,x,z):[bone,bone,0];
    V.push([v.x,v.y,v.z,c.r,c.g,c.b,b[0],b[1],b[2],part]); return V.length-1; };
  const S3={V,I,
    /** rings：[y, 半寬, 半深, x 偏移, z 偏移]。o：bone、part、m（位置）、e（方正程度，2 是橢圓）、tilt（外側往後斜，貼著身體的弧度）、cap（封口的顏色） */
    loft(rings, seg, color, o){
      o=o||{}; if (rings[0][0]>rings[rings.length-1][0]) rings=rings.slice().reverse();
      const p=2/(o.e||2), part=o.part||0, T=I[part], n=rings.length, base=[];
      const sg=(x)=>Math.sign(x)*Math.pow(Math.abs(x),p);
      rings.forEach((r,i)=>{ base.push(V.length);
        for (let s=0;s<seg;s++){ const t=s/seg*Math.PI*2, x=(r[3]||0)+r[1]*sg(Math.sin(t)), z=(r[4]||0)+r[2]*sg(Math.cos(t))-(o.tilt||0)*(x-(r[3]||0));
          put(x, r[0], z, typeof color==='function'?color(t>Math.PI?t-Math.PI*2:t, r[0], i):color, o.bone||0, part, o.m); } });
      for (let i=0;i<n-1;i++) for (let s=0;s<seg;s++){
        const a=base[i]+s, b=base[i]+(s+1)%seg, d=base[i+1]+s, e=base[i+1]+(s+1)%seg; T.push(a,b,d, b,e,d); }
      const cap=(r,i,up)=>{ if (r[1]<.004) return;
        const k=put(r[3]||0, r[0]+(up?1:-1)*Math.min(r[1],r[2])*(o.dome||0), r[4]||0, o.cap!=null?o.cap:typeof color==='function'?color(0,r[0],i):color, o.bone||0, part, o.m);
        for (let s=0;s<seg;s++){ const a=base[i]+s, b=base[i]+(s+1)%seg; if (up) T.push(a,b,k); else T.push(b,a,k); } };
      if (o.open!==1 && o.open!==3) cap(rings[0],0,false); if (o.open!==2 && o.open!==3) cap(rings[n-1],n-1,true);
      return S3; },
    /** 貼在頭骨外面的一層（頭髮、帽子、頭套）：頭頂到 edge(t)，厚度 k */
    shell(top, edge, rows, seg, color, o){
      const T=I[0], k=o.k*(rows<4?1.7:1), base=[], pole=put(0,HEADY+.160+k*.55,-.011,typeof color==='function'?color(0,top,0):color,BONE.head,0,o.m);
      for (let r=1;r<=rows+1;r++){ base.push(V.length);
        const u=Math.min(1,r/rows);
        for (let s=0;s<seg;s++){ const t=s/seg*Math.PI*2, tt=t>Math.PI?t-Math.PI*2:t, e=edge(tt);
          const y=top+(e-top)*Math.pow(u,1.35), h=skullAt(Math.min(y,.150));
          const pad = r>rows?-.004 : k*(o.puff?1+o.puff*Math.sin(u*Math.PI):1);     // 最後一圈收進頭皮裡，看不到內側
          const x=(h[0]+pad)*Math.sin(t), z=h[2]+(h[1]+pad)*Math.cos(t);
          put(x,HEADY+y+pad*Math.max(0,1-h[0]/.100)*.75,z,typeof color==='function'?color(tt,y,r):color,BONE.head,0,o.m); } }
      for (let s=0;s<seg;s++) T.push(base[0]+s, base[0]+(s+1)%seg, pole);
      for (let i=0;i<rows;i++) for (let s=0;s<seg;s++){
        const d=base[i]+s, e=base[i]+(s+1)%seg, a=base[i+1]+s, b=base[i+1]+(s+1)%seg; T.push(a,b,d, b,e,d); }
      return S3; },
    /** 貼在一疊橫截面外面的薄片：[高度, 左邊界, 右邊界]（角度）一列一列往上。衣服上的開口、反光條、拉鍊用它，邊界才不會暈開 */
    patch(rings, e, rows, cols, color, o){
      const T=I[o.part||0], b0=V.length, at=ringAt(rings,e,o.pad||.004);
      rows.forEach(([y,l,h])=>{ for (let i=0;i<=cols;i++){ const q=at(l+(h-l)*i/cols,y); put(q[0],y,q[1],color,o.bone||0,o.part||0); } });
      for (let j=0;j<rows.length-1;j++) for (let i=0;i<cols;i++){ const a=b0+j*(cols+1)+i, d=a+cols+1; T.push(a,a+1,d, a+1,d+1,d); }
      return S3; },
    /** 一張彎的薄片：一列一列的點 [x,y,z]，由下往上、由左往右（面罩、鏡片） */
    sheet(rows, color, o){ const T=I[(o&&o.part)||0], b0=V.length, n=rows[0].length;
      rows.forEach(r=>r.forEach(q=>put(q[0],q[1],q[2],color,(o&&o.bone)||0,(o&&o.part)||0)));
      for (let j=0;j<rows.length-1;j++) for (let i=0;i<n-1;i++){ const a=b0+j*n+i, d=a+n; T.push(a,a+1,d, a+1,d+1,d); }
      return S3; },
    /** 沿著一串點走的細管子（聽診器、識別證掛繩） */
    cord(pts, r, color, bone, part){
      const cur=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p))), g=new THREE.TubeGeometry(cur,pts.length*3,r,4,false);
      const b0=V.length, P=g.attributes.position; for (let i=0;i<P.count;i++) put(P.getX(i),P.getY(i),P.getZ(i),color,bone,part||0);
      for (let i=0;i<g.index.count;i++) I[part||0].push(g.index.getX(i)+b0); g.dispose(); return S3; },
    /** 方塊：稜角要利落的小東西（口袋、識別證、背包扣）。o.ry：順著身體的弧度轉，平板的邊才不會懸空 */
    block(w,h,d,x,y,z,color,o){
      o=o||{}; const g=new THREE.BoxGeometry(w,h,d), b0=V.length, P=g.attributes.position, m=o.m; if (o.ry) g.rotateY(o.ry);
      for (let i=0;i<P.count;i++) put(P.getX(i)+x,P.getY(i)+y,P.getZ(i)+z,color,o.bone||0,o.part||0,m);
      for (let i=0;i<g.index.count;i++) I[o.part||0].push(g.index.getX(i)+b0); g.dispose(); return S3; },
  };
  return S3;
}
/** 一疊橫截面在 (角度, 高度) 的表面位置 [x, z]，往外推 pad */
const ringAt=(rings,e,pad)=>(t,y)=>{
  let i=0; while (i<rings.length-2 && rings[i+1][0]<y) i++;
  const a=rings[i], b=rings[i+1], u=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]))), mix=k=>(a[k]||0)+((b[k]||0)-(a[k]||0))*u, f=x=>Math.sign(x)*Math.pow(Math.abs(x),2/e);
  return [mix(3)+(mix(1)+pad)*f(Math.sin(t)), mix(4)+(mix(2)+pad)*f(Math.cos(t))]; };
/** 兩截骨頭交界處（手肘、膝蓋、腰、頸）各拿一半，彎起來才不會有折角 */
const blend=(upper,lower,y0,w)=>y=>{ const u=Math.max(0,Math.min(1,(y0+w-y)/(2*w))); return u<=0?[upper,upper,0]:u>=1?[lower,lower,0]:[upper,lower,u]; };
const shadeHex=(h,k)=>{ const f=x=>Math.max(0,Math.min(255,Math.round(x*k))); return f(h>>16&255)<<16|f(h>>8&255)<<8|f(h&255); };

/** 把一個人雕出來。det：0 遠處不動的人、1 手機、2 桌機 */
function sculptPerson(col, kit, det){
  const B=sculptor(), N=(a,b,c)=>[a,b,c][det], lo=det===0;
  const skin=kit.skin!=null?kit.skin:SKIN[0], hair=kit.hair!=null?kit.hair:HAIR[0], trouser=kit.trouser!=null?kit.trouser:0x2b3236;
  const seam=shadeHex(col,.80), own=1;
  const waist=blend(BONE.chest,BONE.hip,1.10,.09), inner=kit.coat?(kit.shirt!=null?kit.shirt:0x5f7f92):col;
  const neckB=blend(BONE.head,BONE.chest,1.525,.035);
  /* 軀幹：胯→腰→胸→肩→頸根。白袍的前襟露出裡面的襯衫、刷手服是 V 領、一般衣服是圓領 */
  const bare=kit.longSleeve===false;
  B.loft(kit.coat?TORSO.slice(4):TORSO, N(8,12,18), (t,y)=>y<.846?seam:col, {bone:waist,part:own,e:2.35,cap:col});
  if (kit.coat || bare){
    const y0=kit.coat?1.16:1.36, w=y=>(y-y0)/(1.50-y0)*(kit.coat?.62:.58)+.012;
    const ys=(kit.coat?[y0,1.22,1.29,1.36,1.41,1.445,1.475,1.50]:[y0,1.41,1.445,1.475,1.50]).filter((y,i,l)=>!lo||i%2===0||i===l.length-1);
    B.patch(TORSO, 2.35, ys.map(y=>[y,-w(y),w(y)]), N(2,4,6), kit.coat?inner:skin, {bone:waist,pad:lo?.006:.004});
    if (!lo && !kit.coat){ const at=ringAt(TORSO,2.35,.005), side=k=>ys.map(y=>{ const q=at(k*w(y),y); return [q[0],y,q[1]]; });      // V 領的滾邊
      B.cord(side(-1).reverse().concat(side(1).slice(1)), .0048, shadeHex(col,.84), BONE.chest, own); }
  } else if (!kit.ppe) B.loft([[1.470,.078,.074],[1.500,.077,.073],[1.524,.069,.068]], N(8,12,18), shadeHex(col,.86), {bone:BONE.chest,part:own,open:3,e:2.35});
  // 脖子
  B.loft([[1.47,.060,.060],[1.52,.052,.054],[1.58,.051,.055,0,.004],[1.62,.054,.060,0,.006]], N(6,8,10), kit.ppe?col:skin, {bone:neckB,part:kit.ppe?own:0,open:3});
  /* 白袍下襬：跟著大腿擺，走路時腿才不會從布裡穿出來 */
  if (kit.coat){
    const sway=(y,x)=>{ if (y>1) return waist(y); const w=Math.max(0,Math.min(.80,(1.0-y)*1.9))*Math.min(1,Math.abs(x)/.07); return [BONE.hip,x<0?BONE.l1:BONE.l2,w]; };
    const HEM=[[.56,.196,.158],[.60,.197,.158],[.74,.188,.148],[.88,.178,.132],[1.0,.172,.126],[1.08,.156,.112],[1.13,.147,.104]].concat(kit.belly?[[.94,.175,.129],[1.04,.164,.119],[1.16,.143,.102],[1.21,.136,.098]]:[]).sort((a,b)=>a[0]-b[0])
      .map(([y,x,z])=>{ const b=kit.belly?.088*Math.exp(-(((y-1.02)/.115)**2)):0; return b?[y,x+b*.12,z+b*.5,0,b*.5]:[y,x,z]; });   // 懷孕：腰腹前面整片撐出去。 腰以上收進上身，才不會像另外圍一條裙子
    B.loft(HEM, N(8,12,18),
      (t,y)=>Math.abs(t)<.10?shadeHex(col,.62):y<.58?shadeHex(col,.90):col, {bone:sway,part:own,e:2.3});
    if (!lo){
      [-1,1].forEach(s=>{                                       // 翻領與下面兩個口袋
        B.loft([[1.17,.006,.006,s*.018,.119],[1.26,.024,.007,s*.052,.123],[1.36,.030,.008,s*.070,.121],[1.44,.026,.009,s*.070,.0995],[1.485,.014,.010,s*.066,.073]], N(6,6,8), shadeHex(col,1.05), {bone:BONE.chest,tilt:s*.21,part:own});
        const pk=(y0,y1,k,pad)=>B.patch(HEM, 2.3, [y0,(y0+y1)/2,y1].map(y=>s>0?[y,.30,.88]:[y,-.88,-.30]), 4, shadeHex(col,k), {bone:sway,part:own,pad});   // 貼著布的弧度：平板的邊會一段埋進去、一段露出來
        pk(.745,.842,.90,.006); pk(.838,.856,.78,.008); });
      /* 背後：藥師整場都背對鏡頭。後領、背中線、腰後半截腰帶與兩顆扣子、下襬開衩 */
      const back=(R,rows,cols,k,bone,pad)=>B.patch(R, R===HEM?2.3:2.35, rows.map(([y,w])=>[y,Math.PI-w,Math.PI+w]), cols, shadeHex(col,k), {bone,part:own,pad});
      back(TORSO, [[1.418,.42],[1.435,.80],[1.455,1.10],[1.480,1.25],[1.505,1.10]], N(6,6,8), .93, BONE.chest, .005);
      back(TORSO, [[1.13,.022],[1.22,.020],[1.32,.018],[1.42,.018]], 1, .80, waist, .004);
      back(HEM, [[.562,.034],[.66,.030],[.76,.022],[.86,.006]], 1, .52, sway, .004);
      back(HEM, [[1.040,.80],[1.046,.86],[1.088,.86],[1.094,.80]], N(6,6,8), .87, waist, .008);
      [-1,1].forEach(s=>{ const q=ringAt(HEM,2.3,.010)(Math.PI+s*.62,1.067); B.block(.017,.017,.008, q[0],1.067,q[1], shadeHex(col,.60), {bone:waist,part:own,ry:-s*.34}); });
      B.block(.060,.012,.012, .080,1.295,.1145, seam, {bone:BONE.chest,part:own,ry:.25});
      B.block(.008,.05,.010, .068,1.305,.1235, 0x2f5f9a, {bone:BONE.chest}); B.block(.008,.045,.010, .086,1.303,.1190, 0xa03a34, {bone:BONE.chest}); }
  } else if (!lo && !kit.vest && !kit.ppe){
    B.block(.062,.066,.010, .082,1.285,.1125, shadeHex(col,.88), {bone:BONE.chest,part:own,ry:.25});       // 胸前口袋
  }
  /* 手臂：一整條，手肘用骨頭彎。刷手服是短袖，露出前臂 */
  [[-1,BONE.a1,BONE.e1],[1,BONE.a2,BONE.e2]].forEach(([s,a,e])=>{
    const X=s*.186, el=blend(a,e,1.155,.05), sh=y=>y>1.36?[a,BONE.chest,Math.min(.55,(y-1.36)*7)]:el(y);
    const R=(y,rx,rz,cz)=>[y,rx,rz,X,cz||0];
    if (bare) B.loft([R(1.24,.047,.049),R(1.16,.043,.045),R(1.08,.042,.044,.002),R(.97,.032,.035,.003),R(.90,.025,.030,.004)], N(5,7,9), skin, {bone:sh});
    B.loft((bare?[R(1.215,.060,.062),R(1.225,.061,.063)]:[R(.915,.034,.038,.004),R(.93,.038,.042,.004),R(1.0,.042,.045,.003),R(1.08,.047,.049,.002),R(1.155,.047,.050)])
      .concat([R(1.25,.052,.056),R(1.34,.055,.061),[1.385,.054,.061,X-s*.003],[1.418,.047,.055,X-s*.013],[1.440,.032,.042,X-s*.032],[1.450,.016,.022,X-s*.048]])        // 袖山往頸部收，肩線才會是斜的
     , N(6,8,11),
      (t,y)=>y<(bare?1.22:.925)?seam:col, {bone:sh,part:own,dome:.3});
    const hc=kit.ppe?0x4f7fae:kit.glove!=null?kit.glove:skin;                                                                // 手掌與拇指：垂著時掌心向內
    B.loft([[.755,.010,.022,X,.012],[.785,.014,.032,X,.010],[.83,.018,.038,X,.006],[.87,.020,.036,X,.004],[.915,.023,.028,X,.004]], N(5,6,8), hc, {bone:e,dome:.6});
    if (!lo) B.loft([[.812,.007,.008,X-s*.004,.050],[.835,.011,.011,X-s*.006,.047],[.87,.012,.013,X-s*.004,.036],[.89,.010,.012,X,.026]], 5, hc, {bone:e,dome:.6});
    if (kit.badge!=null && s<0) B.loft([R(1.265,.060,.064),R(1.335,.063,.068)], N(6,8,11), kit.badge, {bone:sh,open:3});
  });
  /* 腿與鞋 */
  [[-1,BONE.l1,BONE.k1],[1,BONE.l2,BONE.k2]].forEach(([s,l,k])=>{
    const X=s*.088, kn=blend(l,k,.50,.06), hp=y=>y>.86?[l,BONE.hip,Math.min(.6,(y-.86)*8)]:kn(y);
    const R=(y,rx,rz,cz)=>[y,rx,rz,X,cz||0];
    B.loft([R(.065,.050,.058,-.004),R(.09,.053,.061,-.004),R(.20,.055,.062,-.006),R(.34,.062,.069,-.010),R(.44,.060,.066,-.004),R(.50,.062,.068),R(.58,.068,.074),
      R(.72,.077,.088),R(.84,.080,.099),R(.93,.072,.094)], N(6,8,10), (t,y)=>y<.08?shadeHex(trouser,.7):trouser, {bone:hp});
    if (kit.barefoot) return;
    // 鞋：鞋面沿 z 方向堆疊（m 把堆疊的 y 轉成往前），鞋底是另外一片
    const m=new THREE.Matrix4().makeRotationX(Math.PI/2), up=kit.boot?0x1c1e1c:kit.ppe?0x3f6f4a:0x202326;
    B.loft([[-.072,.026,.024,X,-.046],[-.050,.041,.040,X,-.052],[0,.045,.050,X,-.056],[.06,.046,.040,X,-.048],[.12,.047,.030,X,-.040],[.160,.036,.022,X,-.034],[.178,.016,.012,X,-.028]],
      N(6,8,10), up, {bone:k,m,e:2.4});
    B.loft([[.002,.047,.126,X,.052],[.020,.050,.131,X,.053],[.024,.046,.126,X,.053]], N(7,10,14), kit.boot?0x101112:0x767b78, {bone:k,e:2.7});
    if (kit.boot) B.loft([R(.05,.056,.066,-.002),R(.15,.060,.067,-.006),R(.20,.061,.068,-.006)], N(6,8,10), up, {bone:k});
  });
  /* 頭 */
  const H=HEADY, hd={bone:BONE.head};
  // 頭髮或帽子蓋住的頭頂往裡縮：兩層都是多邊形，面數少的時候外層的平面會切進頭皮，頭頂就露出一塊膚色
  const under=kit.style==='thin'&&kit.cap==null&&!kit.hat?.94:.90, skull=SKULL.map(([y,x,z,c])=>y>.08?[H+.08+(y-.08)*under,x*under,z*under,0,c]:[H+y,x,z,0,c]);
  B.loft(skull, N(9,12,16), skin, {bone:BONE.head,dome:.35});
  const faceZ=(x,y)=>{ const h=skullAt(y); return h[2]+h[1]*Math.sqrt(Math.max(0,1-(x/h[0])**2)); };
  B.loft([[H-.040,.018,.012,0,faceZ(0,-.04)+.004],[H-.028,.019,.016,0,faceZ(0,-.03)+.008],[H-.005,.011,.010,0,faceZ(0,0)+.004],[H+.026,.007,.004,0,faceZ(0,.026)]], N(4,5,6), shadeHex(skin,.94), hd);
  const covered=kit.ppe||kit.helmet!=null||kit.bonnet!=null;
  [-1,1].forEach(s=>{
    if (!kit.ppe && (covered || kit.style!=='bob')) B.loft([[H-.038,.007,.011,s*.105,-.002],[H-.014,.012,.020,s*.115,-.005],[H+.012,.012,.024,s*.119,-.010],[H+.030,.006,.014,s*.117,-.013]], N(4,5,7), shadeHex(skin,.92), hd);
    const ex=s*.040, ey=.008, ez=faceZ(ex,ey); B.lid=[ex,H+ey,ez,shadeHex(skin,.90)];
    if (kit.asleep) B.block(.026,.005,.006, ex,H+ey-.004,ez+.001, shadeHex(skin,.45), hd);         // 閉著的眼睛
    else { if (!lo) B.loft([[H+ey-.010,.008,.004,ex,ez-.002],[H+ey,.017,.006,ex,ez-.002],[H+ey+.009,.010,.004,ex,ez-.002]], 7, 0xe8e6e0, hd);
      B.loft([[H+ey-.011,.004,.003,ex,ez+.001],[H+ey-.001,.0085,.006,ex,ez+.001],[H+ey+.009,.005,.003,ex,ez+.001]], N(4,5,7), 0x1a1512, hd); }
    if (!lo||!covered) B.loft([[H+.034,.017,.004,ex+s*.002,faceZ(ex,.034)],[H+.041,.015,.004,ex+s*.004,faceZ(ex,.041)]], N(4,5,6), shadeHex(hair,1.15), hd); });
  if (!kit.ppe && !kit.mask) B.loft([[H-.079,.012,.004,0,faceZ(0,-.079)-.001],[H-.073,.024,.004,0,faceZ(0,-.073)-.001],[H-.068,.014,.004,0,faceZ(0,-.068)-.001]], N(5,6,8), shadeHex(skin,.66), hd);
  else if (kit.mask){                                                                              // 醫療口罩：鼻樑到下巴，耳邊兩條帶子
    B.loft([[H-.146,.040,.044,0,.050],[H-.128,.066,.066,0,.040],[H-.085,.090,.098,0,.022],[H-.045,.092,.108,0,.014],[H-.018,.062,.108,0,.016]], N(8,12,16), (t,y)=>Math.abs(t)>1.75?skin:y<H-.13||y>H-.03?shadeHex(kit.mask,.86):kit.mask, {bone:BONE.head,open:3});
    if (!lo) [-1,1].forEach(s=>B.cord([[s*.088,H-.035,.050],[s*.104,H-.012,.020],[s*.112,H+.012,-.006]],.0022,0xe8ecec,BONE.head)); }
  if (kit.glasses && !kit.ppe){ const z=faceZ(.04,.008)+.010;
    [-1,1].forEach(s=>{ B.cord([[s*.018,H+.010,z+.004],[s*.022,H-.010,z+.003],[s*.044,H-.014,z],[s*.066,H-.006,z-.012],[s*.066,H+.014,z-.012],[s*.040,H+.022,z],[s*.018,H+.010,z+.004]],.0026,0x22262a,BONE.head);
      B.cord([[s*.066,H+.008,z-.012],[s*.104,H+.012,.030],[s*.112,H+.006,-.010]],.0024,0x22262a,BONE.head); });
    B.cord([[-.018,H+.010,z+.004],[0,H+.014,z+.007],[.018,H+.010,z+.004]],.0024,0x22262a,BONE.head); }

  /* 頭髮：髮際線隨角度走。額頭高、鬢角到耳前、後面到頸後 */
  const hs=kit.style||'short', sm=(a,b,x)=>{ const u=Math.max(0,Math.min(1,(x-a)/(b-a))); return u*u*(3-2*u); };
  const line=(front,side,back)=>t=>{ const a=Math.abs(t); return a<1.25?front+(side-front)*sm(.55,1.25,a):side+(back-side)*sm(1.55,2.3,a); };
  if (!kit.ppe && kit.bonnet==null && kit.scarf==null && (!lo||kit.helmet==null)){
    const flat=kit.cap!=null||!!kit.hat||kit.helmet!=null, rows=N(4,5,7), seg=N(13,14,20), hc=(t,y)=>shadeHex(hair,1+.10*Math.sin(t*9+y*30));           // flat：被帽子壓平；hc：髮絲的深淺
    if (hs==='bob') B.shell(.152,line(.070,-.104,-.118),rows,seg,hc,{k:flat?.012:.018,puff:flat?0:.35});
    else B.shell(.152,hs==='thin'?line(.100,.004,-.074):line(.074,-.020,-.095),rows,seg,hc,{k:flat?.0088:hs==='thin'?.010:.013,puff:flat||hs==='thin'?0:.25});
    const low=flat?.118:0;                                                                           // 戴了帽子：髮髻盤在後頸，不會從帽子裡穿出來
    if (hs==='bun') B.loft([[H+.052,.020,.020,0,-.150],[H+.070,.044,.036,0,-.158],[H+.100,.050,.042,0,-.160],[H+.130,.036,.032,0,-.150],[H+.142,.014,.014,0,-.146]].map(([y,a,b,x,z])=>[y-low,a*(flat?.86:1),b*(flat?.86:1),x,z+(flat?.030:0)]), N(6,8,10), hc, hd);
    if (hs==='tail') B.loft([[H-.205,.012,.010,0,-.150],[H-.190,.026,.019,0,-.154],[H-.150,.037,.027,0,-.160],[H-.080,.043,.031,0,-.163],[H-.010,.038,.030,0,-.156],[H+.045,.022,.022,0,-.134]], N(6,8,10), hc, hd);      // 紮在肩膀以上：跟著頭轉，不會被肩膀扯住
  }
  /* 裝備 */
  if (kit.bonnet!=null){                                                                            // 手術帽：包住頭髮，後面綁帶
    B.shell(.156,line(.056,.004,-.080),N(5,5,6),N(14,14,18),(t,y)=>y<line(.056,.004,-.080)(t)+.020?shadeHex(kit.bonnet,.84):kit.bonnet,{k:.019,puff:.5});
    if (!lo) [-1,1].forEach(s=>B.loft([[H-.130,.004,.010,s*.026,-.112],[H-.075,.006,.012,s*.012,-.128]],4,shadeHex(kit.bonnet,.88),hd));
  }
  if (kit.ppe){                                                                                     // 連身帽、護目鏡、N95
    B.shell(.158,line(.074,-.150,-.150),N(6,6,8),N(16,16,22),col,{k:.022,puff:.15});                 // 帽口沿著臉開，護目鏡與口罩之間看得到皮膚
    B.loft([[H+.002,.137,.149,0,-.004],[H+.026,.137,.149,0,-.004]], N(12,14,20), 0x5f7f8c, {bone:BONE.head,open:3});      // 護目鏡的束帶
    B.loft([[H-.020,.076,.036,0,.108],[H-.010,.090,.050,0,.106],[H+.030,.090,.050,0,.104],[H+.042,.074,.040,0,.102]], N(8,10,14), 0x86b9cc, {bone:BONE.head,e:3});
    B.loft([[H-.122,.024,.020,0,.090],[H-.100,.050,.044,0,.092],[H-.062,.056,.056,0,.094],[H-.026,.030,.034,0,.106]], N(6,8,12), 0xc3cfd2, hd);
    B.loft([[1.400,.160,.112],[1.450,.128,.106],[1.490,.096,.096,0,.002],[1.525,.086,.092,0,.004],[1.565,.092,.104,0,.006],[1.605,.100,.112,0,.006]], N(10,12,16), col, {bone:neckB,part:own,open:3});
    B.patch(TORSO,2.35,[.86,.95,1.08,1.20,1.32,1.42].map(y=>[y,-.10,.10]),2,shadeHex(col,.86),{bone:waist,part:own,pad:.008});      // 拉鍊的門襟
  }
  if (kit.vest!=null){                                                                              // 背心：貼著身體，拉鍊、反光條
    const V0=kit.vest, bandC=kit.band, tac=['mil','crew'].includes(lidOf(kit));      // 彈匣袋只有軍人有：戴安全帽的工人、騎士不會有
    B.loft(VEST, N(8,12,18), V0, {bone:waist,e:2.6,open:2});
    const wv=y=>(y-1.31)*3.0;                                                                       // 領口、拉鍊、三條反光條
    B.patch(VEST, 2.6, [1.315,1.36,1.40,1.45,1.475].map(y=>[y,-wv(y),wv(y)]), N(2,4,6), kit.coat?inner:col, {bone:BONE.chest,part:kit.coat?0:own,pad:.005});
    if (!lo) B.patch(VEST, 2.6, [.968,1.10,1.22,1.314].map(y=>[y,-.035,.035]), 1, shadeHex(V0,.62), {bone:waist,pad:.004});
    if (bandC!=null){
      [[1.035,1.075],[1.185,1.232]].forEach(([y0,y1])=>{ const q=ringAt(VEST,2.6,.004), r=y=>{ const z=q(0,y)[1]; return [y,q(Math.PI/2,y)[0],(z-q(Math.PI,y)[1])/2,0,(z+q(Math.PI,y)[1])/2]; };
        B.loft([r(y0),r(y1)], N(8,12,18), bandC, {bone:waist,e:2.6,open:3}); });
      if (!lo) [-1,1].forEach(s=>B.patch(VEST, 2.6, [1.235,1.29,1.33,1.40].map(y=>[y,s*.72-.085,s*.72+.085]), 1, bandC, {bone:BONE.chest,pad:.006}));
    }
    if (tac && !lo){ [-.095,0,.095].forEach(x=>{ B.block(.072,.105,.044, x,1.108,.152, shadeHex(V0,.84), {bone:BONE.chest}); B.block(.074,.034,.050, x,1.152,.153, shadeHex(V0,1.14), {bone:BONE.chest}); });      // 彈匣袋與袋蓋
      B.block(.235,.100,.014, 0,1.258,.146, shadeHex(V0,.90), {bone:BONE.chest}); [1.232,1.268].forEach(y=>B.block(.238,.010,.018, 0,y,.147, shadeHex(V0,1.16), {bone:BONE.chest}));      // 胸前的抗彈板，兩條織帶
      [-1,1].forEach(s=>B.block(.050,.092,.070, s*.176,1.100,.040, shadeHex(V0,.80), {bone:BONE.chest,ry:s*.5})); B.block(.062,.030,.008, .070,1.298,.150, 0x77806a, {bone:BONE.chest}); }      // 兩側的雜物袋、名牌
  }
  if (kit.helmet!=null){
    lidUp(B,kit,det);                                                                               // 頭盔與安全帽：js/headgear.js
  } else if (kit.cap!=null){                                                                        // 鴨舌帽
    B.shell(.158,line(.060,.040,.010),N(4,4,6),N(14,14,18),kit.cap,{k:.018,puff:.3});
    B.loft([[H+.046,.070,.070,0,.150],[H+.054,.080,.082,0,.146],[H+.066,.072,.060,0,.120]], N(7,9,14), shadeHex(kit.cap,.82), hd);
  }
  if (kit.pack!=null && kit.pack){                                                                  // 背包與兩條背帶
    B.loft([[.99,.120,.066,0,-.200],[1.02,.140,.080,0,-.205],[1.24,.142,.086,0,-.208],[1.38,.126,.072,0,-.196],[1.42,.090,.046,0,-.186]], N(8,10,14), (t,y)=>y>1.23&&y<1.25?shadeHex(kit.pack,.7):kit.pack, {bone:BONE.chest,e:3.2});
    if (!lo){ B.block(.17,.12,.04, 0,1.10,-.298, shadeHex(kit.pack,.86), {bone:BONE.chest});
      [-1,1].forEach(s=>B.cord([[s*.095,1.06,-.13],[s*.128,1.12,.085],[s*.108,1.32,.140],[s*.094,1.455,.060],[s*.090,1.42,-.12]],.013,shadeHex(kit.pack,.75),BONE.chest)); }
  }
  if (kit.steth && !lo){                                                                            // 聽診器掛在脖子上
    B.cord([[-.062,1.20,.142],[-.070,1.32,.142],[-.076,1.42,.110],[-.069,1.505,.026],[0,1.527,-.076],[.069,1.505,.026],[.076,1.42,.110],[.066,1.30,.142],[.060,1.14,.136]],.0065,0x23282b,BONE.chest);
    B.loft([[1.105,.010,.006,.060,.140],[1.118,.020,.010,.060,.142],[1.130,.010,.006,.060,.140]],8,0xaeb6b8,{bone:BONE.chest}); }
  if (kit.lanyard!=null && !lo){                                                                    // 識別證
    B.cord([[-.004,1.17,.134],[-.050,1.34,.134],[-.074,1.46,.080],[-.066,1.512,.0],[0,1.528,-.073],[.066,1.512,.0],[.074,1.46,.080],[.050,1.34,.134],[.004,1.17,.134]],.0042,kit.lanyard,BONE.chest);
    B.block(.056,.076,.006, 0,1.125,.130, 0xf2f3ee, {bone:BONE.chest}); B.block(.056,.018,.008, 0,1.155,.130, kit.lanyard, {bone:BONE.chest});
    B.block(.020,.024,.008, -.012,1.122,.130, 0x9a8a78, {bone:BONE.chest}); }
  gearUp(B,kit,det,col);
  return B;
}

/* 姿勢：每根骨頭的 [rx, ry, rz]，以及骨盆離地的高度 */
const POSE={                                    // sit 是坐在桌前（手在桌面上）；等候的人用 lap、lean、cross
  sit:  {y:.525, hip:[-.06,0,0], chest:[.08,0,0], head:[.06,0,0], l1:[-1.46,0,-.05],l2:[-1.46,0,.05],k1:[1.50,0,0],k2:[1.50,0,0], a1:[-.62,0,-.07],a2:[-.66,0,.06],e1:[-.93,0,.30],e2:[-.90,0,-.26]},
  // 騎車：照坐墊、踏板、把手的位置算出來的（VEH.bike、scooterBody）
  bike: {y:1.02, hip:[0,0,0], chest:[.40,0,0], head:[-.30,0,0], l1:[-1.05,0,-.05],l2:[-.67,0,.05],k1:[1.33,0,0],k2:[1.42,0,0], a1:[-.69,0,-.08],a2:[-.69,0,.08],e1:[-.61,0,0],e2:[-.61,0,0]},
  moto: {y:.91, hip:[0,0,0], chest:[.38,0,0], head:[-.28,0,0], l1:[-1.62,0,0],l2:[-1.62,0,0],k1:[1.62,0,0],k2:[1.62,0,0], a1:[-1.12,0,-.14],a2:[-1.12,0,.14],e1:[-.61,0,0],e2:[-.61,0,0]},
  drive:{y:.525, hip:[0,0,0], chest:[.06,0,0], head:[0,0,0], l1:[-1.62,0,0],l2:[-1.62,0,0],k1:[1.0,0,0],k2:[1.0,0,0], a1:[.05,0,-.03],a2:[.05,0,.03],e1:[-1.85,0,0],e2:[-1.85,0,0]},
  lap:  {y:.525, hip:[-.06,0,0], chest:[.05,0,0], head:[.04,0,0], l1:[-1.46,0,-.05],l2:[-1.46,0,.05],k1:[1.50,0,0],k2:[1.42,0,0], a1:[-.33,0,-.22],a2:[-.34,0,.23],e1:[-.87,0,.61],e2:[-.85,0,-.65]},      // 手放在腿上
  lean: {y:.525, hip:[.10,0,0], chest:[.50,0,0], head:[.02,0,0], l1:[-1.62,0,-.10],l2:[-1.62,0,.10],k1:[1.50,0,0],k2:[1.62,0,0], a1:[-1.01,0,.07],a2:[-1.02,0,-.05],e1:[-1.04,0,.39],e2:[-1.04,0,-.42]},    // 手肘撐在膝蓋上，兩手交握
  cross:{y:.525, hip:[-.12,0,0], chest:[.04,0,0], head:[.22,0,0], l1:[-1.42,0,-.05],l2:[-1.42,0,.05],k1:[1.34,0,0],k2:[1.50,0,0], a1:[-.55,0,-.10],a2:[-.62,0,.12],e1:[-1.30,0,1.45],e2:[-1.18,0,-1.50]},    // 抱胸打盹
  legs: {y:.118, hip:[-.16,0,0], chest:[.08,0,0], head:[.20,0,0], l1:[-1.46,0,-.07],l2:[-1.52,0,.10],k1:[.10,0,0],k2:[.16,0,0], a1:[-.43,0,-.15],a2:[-.45,0,.16],e1:[-.47,0,.51],e2:[-.45,0,-.53]},
  hug:  {y:.130, hip:[-.10,0,0], chest:[.30,0,0], head:[.32,0,0], l1:[-2.70,0,-.05],l2:[-2.66,0,.07],k1:[2.82,0,0],k2:[2.78,0,0], a1:[-.41,0,-.25],a2:[-.45,0,.25],e1:[-1.22,0,1.16],e2:[-1.25,0,-1.17]},
  lie:  {y:.92,  head:[.06,0,0], l1:[0,0,-.05],l2:[.02,0,.06], a1:[.05,0,-.10],a2:[.05,0,.10],e1:[-.10,0,.04],e2:[-.12,0,-.04]},
};
const REST_Z=.055, REST_E=-.20;                 // 站著時手臂微微張開、手肘微彎
function makeRig(){
  const bones=RIG.map(([p,x,y,z])=>{ const b=new THREE.Bone(), q=p<0?[0,0,0]:RIG[p].slice(1); b.position.set(x-q[0],y-q[1],z-q[2]); return b; });
  RIG.forEach(([p],i)=>{ if (p>=0) bones[p].add(bones[i]); });
  return bones;
}
/** 頂點資料 → 幾何。給了骨頭（已擺好姿勢）就直接套上去成為靜態網格 */
function figureGeo(B, part, bones){
  const map=new Map(), idx=B.I[part].map(i=>{ if (!map.has(i)) map.set(i,map.size); return map.get(i); });
  const n=map.size, pos=new Float32Array(n*3), col=new Float32Array(n*3), si=new Uint16Array(n*4), sw=new Float32Array(n*4);
  const mats=bones&&bones.map((b,i)=>new THREE.Matrix4().makeTranslation(-RIG[i][1],-RIG[i][2],-RIG[i][3]).premultiply(b.matrixWorld));
  const p=new THREE.Vector3(), a=new THREE.Vector3(), b=new THREE.Vector3();
  map.forEach((k,i)=>{ const v=B.V[i];
    p.set(v[0],v[1],v[2]);
    if (mats){ a.copy(p).applyMatrix4(mats[v[6]]); if (v[8]>0) a.lerp(b.copy(p).applyMatrix4(mats[v[7]]),v[8]); p.copy(a); }
    p.toArray(pos,k*3); col.set([v[3],v[4],v[5]],k*3); si.set([v[6],v[7],0,0],k*4); sw.set([1-v[8],v[8],0,0],k*4); });
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
  if (!bones){ g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4)); }
  g.setIndex(new THREE.BufferAttribute(new (n>65535?Uint32Array:Uint16Array)(idx),1));
  g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
let PMAT=null, PMATS=null;
const personMat=()=>PMAT||(PMAT=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7}));
const personSkinMat=()=>PMATS||(PMATS=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,skinning:true}));
/* 穿一樣制服的人共用同一個身體（kit.share 是名字）：一個班八個人，只要捏兩個。體型、動作還是各自不同 */
const SHARED={};
function person(col, lying, kit){
  kit={...kit};
  const same=kit.share&&SHARED[kit.share+(MOBILE()?'m':'')]; if (same){ kit.hair=same.hair; kit.style=same.style; }
  const lo=!!kit.lo, r=n=>Math.floor(fxRnd(0,n));
  if (kit.hair==null) kit.hair=HAIR[r(HAIR.length-(kit.child?1:0))];      // 最後一個是花白，小孩不會有
  if (kit.style==null) kit.style=kit.long===true?'tail':kit.long===false?'short':['short','short','short','bob','bun','tail','thin'][r(kit.child?6:7)];
  if (lying) kit.barefoot=kit.asleep=true;
  const g=new THREE.Group(), inner=new THREE.Group(); g.add(inner);
  const B=same?same.B:sculptPerson(kit.own?0xffffff:col, kit, lo?0:MOBILE()?1:2), bones=makeRig();
  // 迷彩：kit.camo 是哪一種花紋；half 只有褲子，上身穿便服
  const wear=q=>{ if (kit.camo) q.setAttribute('camo',new THREE.BufferAttribute(camoMask(q.attributes.color.array,kit.half?[kit.trouser]:[col,kit.trouser,kit.cap,kit.hat&&kit.hat[0]==='sun'?kit.hat[1]:null,...[kit.helmet,kit.pack].filter(h=>h!=null&&h>>16<0x80&&(h>>16)<(h>>8&255)*1.3)],kit.camo),1)); return q; };
  const posed=lying?POSE.lie:kit.sit?POSE[kit.sit]||POSE.sit:kit.floor?(kit.child||r(3)===0?POSE.hug:POSE.legs):null;
  if (posed) Object.entries(posed).forEach(([k,v])=>{ if (k==='y') bones[0].position.y=v; else bones[BONE[k]].rotation.set(...v); });
  else { bones[BONE.a1].rotation.set(-.04,0,-REST_Z); bones[BONE.a2].rotation.set(-.04,0,REST_Z); bones[BONE.e1].rotation.x=bones[BONE.e2].rotation.x=REST_E; }
  if (kit.child) bones[BONE.head].scale.setScalar(1.28);        // 小孩頭身比不一樣
  if (lo){                                                      // 不會動：姿勢烘進頂點
    bones[0].updateMatrixWorld(true);
    const m=new THREE.Mesh(wear(figureGeo({V:B.V,I:[B.I[0].concat(B.I[1])]},0,bones)),kit.camo?clothMat(false):personMat()); m.castShadow=true; inner.add(m);
    g.userData.life=lying?1:2;                                  // 躺著的會呼吸（1），坐著站著的上身輕輕晃（2）——由合併後的頂點著色器驅動
  } else {
    const hold=bones.map(b=>b.rotation.clone()), hy=bones[0].position.y; bones.forEach(b=>b.rotation.set(0,0,0)); bones[0].position.y=RIG[0][2];      // 綁定要在站直的姿勢
    inner.add(bones[0]); inner.updateMatrixWorld(true);
    const skel=new THREE.Skeleton(bones), add=(part,mat)=>{ const m=new THREE.SkinnedMesh(same?same.geo:wear(figureGeo(B,part)),mat);
      m.castShadow=true; inner.add(m); m.updateMatrixWorld(true); m.bind(skel); return m; };
    if (kit.own){ add(0,personSkinMat()); g.userData.body=add(1,new THREE.MeshStandardMaterial({color:col,vertexColors:true,roughness:.66,skinning:true})); }
    else { if (!same) B.I[0]=B.I[0].concat(B.I[1]); const m=add(0,kit.camo?clothMat(true):personSkinMat()); if (kit.share && !same) SHARED[kit.share+(MOBILE()?'m':'')]={B, geo:m.geometry, hair:kit.hair, style:kit.style}; }
    bones.forEach((b,i)=>b.rotation.copy(hold[i])); bones[0].position.y=hy;
    // 眼皮：掛在頭上的一片，平常不畫，眨眼那一下才出現
    const lid=new THREE.Mesh(geo('lids',()=>{ const [x,y,z]=B.lid, h=RIG[BONE.head], P=[], I=[];
      [-1,1].forEach(e=>{ const q=new THREE.BoxGeometry(.040,.027,.017).translate(e*Math.abs(x),y-h[2],z-h[3]), n=P.length/3; P.push(...q.attributes.position.array); I.push(...Array.from(q.index.array,k=>k+n)); });
      const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3)); q.setIndex(I); q.computeVertexNormals(); return q; }), stdMat(B.lid[3],.7));
    lid.visible=false; bones[BONE.head].add(lid); g.userData.lid=lid;
    g.userData.limbs={ph:fxRnd(0,6),amt:0,look:0,t:fxRnd(0,20),bl:fxRnd(1,5)}; Object.keys(BONE).forEach(k=>{ g.userData.limbs[k]=bones[BONE[k]]; });
  }
  if (kit.child) inner.scale.setScalar(kit.child);              // 小孩：整個人等比例縮小
  else if (kit.build) inner.scale.set(kit.build[0],kit.build[1],kit.build[0]);      // 指定的身形：寬、高
  else if (!kit.exact){ const w=fxRnd(.94,1.09); inner.scale.set(w,fxRnd(.94,1.03),w); }      // 體型略有不同
  const sc=inner.scale.y;
  if (lying){ inner.rotation.x=-Math.PI/2; inner.position.set(0,.13*sc,.9*sc); }              // 仰躺：頭朝 -z，臉朝上
  else {                                                        // 腳下的軟影子
    const b=new THREE.Mesh(geo('blob',()=>new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)), blobMat()), fl=!!kit.floor, st=!!kit.sit;
    b.scale.set((st||fl?.95:.74)*sc,1,(fl?1.4:st?1.05:.74)*sc); b.position.set(0,.034,(fl?.36:st?.12:0)*sc); b.renderOrder=1; g.add(b);
  }
  return g;
}

/* ---------- 動作 ----------
   走路的擺動看這一幀實際移動了多少，不用另外記誰在走。
   站著的人會呼吸、換重心；o.look 是想看的方向（相對於身體，弧度），脖子慢慢轉過去。
   o.work 是手上在做事（調劑、包紮），o.carry 是抱著箱子，o.slump 是累了駝下來多少，o.bend 是蹲下去搬東西（0–1），
   o.care 是在床邊：彎下身，手碰得到病人。 */
const BOX_REACH=.48;                                              // 箱子放在地上時離腳多遠
/** 走一圈裡大腿往前的角度：前半圈腳在地上（腳的位置隨時間等速往後），後半圈盪回前面。
    步幅 .383 公尺＝半圈 π 除以每公尺 4.1 弧度再除以 2；.92 是腿長 */
function strideAt(ph){
  const u=(((ph+Math.PI/2)/(Math.PI*2))%1+1)%1, f=u<.5?1-4*u:-Math.cos((u-.5)*Math.PI*2);
  return Math.asin(f*.383/.92);
}
/* 站著沒事做的手。每種姿勢回傳一隻手的 [上臂 x, 上臂 z, 前臂 x, 前臂 z]；k 是左 1 右 -1，z 正的是往身體中間收 */
const STAND=[null,
  k=>k>0?[-.30,.02,-1.42,1.12]:[-.44,.04,-1.36,1.18],      // 抱胸：一上一下疊著
  ()=>[.12,-.20,-.42,.60],                                  // 手插在白袍口袋
  k=>k>0?[.50,-.55,-1.70,.60]:null];                        // 單手叉腰，另一隻垂著
function animate(g, dt, o){
  const L=g.userData.limbs; if (!L || !dt) return;
  o=o||{}; L.t+=dt;
  const p=g.position, lp=L.lp||(L.lp=[p.x,p.z]), go=Math.hypot(p.x-lp[0], p.z-lp[1])/dt; lp[0]=p.x; lp[1]=p.z;
  // 站著轉身：腳要踏小步跟著轉，不是整個人在地上旋
  const ry=g.rotation.y, dy=L.ry==null?0:Math.abs(Math.atan2(Math.sin(ry-L.ry),Math.cos(ry-L.ry)))/dt; L.ry=ry;
  const v=Math.max(go, dy>.35?Math.min(.3,dy*.17):0);
  L.amt+=(Math.min(1,Math.pow(v/1.4,.6))-L.amt)*Math.min(1,dt*8);      // 走得慢的人步幅小一點、踏得也慢一點：只縮步幅會變成小碎步
  if (L.amt<.004) L.amt=0;
  L.w=(L.w||0)+((o.work&&L.amt<.2?1:0)-(L.w||0))*Math.min(1,dt*5);
  L.v=(L.v||0)+((o.care?1:0)-(L.v||0))*Math.min(1,dt*3); const V=L.v*L.w;
  L.c=(L.c||0)+((o.carry?1:0)-(L.c||0))*Math.min(1,dt*7);
  if (o.stand && !L.i) L.st=o.stand;                             // 換姿勢要先把手放下來
  L.i=(L.i||0)+((o.stand&&o.stand===L.st&&L.amt<.1&&!o.work&&!o.carry?1:0)-(L.i||0))*Math.min(1,dt*3.2); if (L.i<.01) L.i=0;
  L.look+=(Math.max(-1.05,Math.min(1.05,o.look||0))-L.look)*Math.min(1,dt*4.5);
  L.ph+=dt*Math.min(v,5)*4.1/Math.max(L.amt,.3);
  const A=L.amt, W=L.w, C=L.c, s=Math.sin(L.ph), c=Math.cos(L.ph), t=L.t, br=Math.sin(t*1.45), sw=Math.sin(t*.41)*(1-A), sl=o.slump||0;
  // 腿：著地的那一隻等速往後，跟身體前進的速度剛好抵銷，腳才會定在地上；往前盪的那一隻膝蓋彎起來
  L.l1.rotation.x=-strideAt(L.ph)*A; L.l2.rotation.x=-strideAt(L.ph+Math.PI)*A;
  L.k1.rotation.x=.04+(.12+.78*Math.max(0,-c))*A; L.k2.rotation.x=.04+(.12+.78*Math.max(0,c))*A;
  L.hip.position.y=RIG[0][2]-.045*A*s*s-.004*(1-A); L.hip.position.x=sw*.012; L.hip.rotation.z=-sw*.018; L.l1.rotation.z=L.l2.rotation.z=sw*.018;
  L.hip.rotation.y=-s*.10*A;
  L.chest.rotation.set(.05*A+br*.010+W*.15+V*.33+sl*.16+C*-.05, s*.17*A+W*Math.sin(t*1.9)*.03, sw*.012);
  // 手臂：走路對側擺動 → 做事時在檯面上動 → 抱東西時托住，三種姿勢依比例混合
  const arm=(a,e,k,ph)=>{
    const wx=-.62-V*.40+Math.sin(t*(4.6-V*2.4)+ph)*.09, we=-1.00+V*.78+Math.sin(t*(5.3-V*2.8)+ph*1.7)*.16;
    const x=(-.04-k*s*.42*A)*(1-W)+wx*W, ex=(REST_E-(.28+k*s*.22)*A)*(1-W)+we*W, z=-k*(REST_Z+.02*br*.3)*(1-W)+k*.10*W;
    a.rotation.x=x*(1-C)-.42*C; e.rotation.x=ex*(1-C)-1.10*C; a.rotation.z=z*(1-C)-k*.03*C; e.rotation.y=k*.34*W*(1-C);
    const q=L.i&&STAND[L.st](k), I=q?L.i*L.i*(3-2*L.i):0;
    if (q){ a.rotation.x+=(q[0]-a.rotation.x)*I; a.rotation.z+=(k*q[1]-a.rotation.z)*I; e.rotation.x+=(q[2]+br*.012-e.rotation.x)*I; }
    e.rotation.z=q?k*q[3]*I:0;
    if (o.grip&&(k>0||o.grip[3])){ const [x,z,e0]=o.grip; a.rotation.x=x-s*.04*A; a.rotation.z=-k*z; e.rotation.x=e0; } };      // 握著把手、牽繩、拐杖的手不跟著甩
  arm(L.a1,L.e1,1,0); arm(L.a2,L.e2,-1,1.9);
  // 蹲下去搬：屁股往下往後、背往前、手伸直往下。大腿 .40、小腿 .50 公尺，角度照高度算，腳掌才會留在原地
  const B=o.bend||0; L.hip.position.z=0;
  if (B){ const a=B*.35, h=Math.acos(Math.max(-1,Math.min(1,(.9-B*.4-.5*Math.cos(a))/.4))); L.hip.position.y-=B*.4; L.hip.position.z=.5*Math.sin(a)-.4*Math.sin(h);
    L.l1.rotation.x-=h; L.l2.rotation.x-=h; L.k1.rotation.x+=h+a; L.k2.rotation.x+=h+a; L.chest.rotation.x+=B*.85;
    for (const x of [L.a1,L.a2]) x.rotation.x+=B*-.72; for (const x of [L.e1,L.e2]) x.rotation.x+=B*.85; }
  if (g.userData.lid){ L.bl-=dt; g.userData.lid.visible=L.bl<.13; if (L.bl<0) L.bl=fxRnd(0,1)<.15?.32:fxRnd(2,6.5); }      // 眨眼；偶爾連眨兩下
  L.head.rotation.set(-.03*A+W*.34+sl*.22-br*.006, L.look-L.chest.rotation.y-L.hip.rotation.y, -sw*.02);
}
/** 站著的人看向 (x,z)：回傳相對於身體的角度；在背後就不看 */
function lookAtXZ(g,x,z){
  let d=Math.atan2(x-g.position.x,z-g.position.z)-g.rotation.y; d=Math.atan2(Math.sin(d),Math.cos(d));
  return Math.abs(d)<2.1?d:0;
}
