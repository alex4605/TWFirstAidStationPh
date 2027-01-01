"use strict";
/* 還開著 STILL OPEN — 街上的小東西：行李箱、推車、盆栽、樹葉、貓；路面的標線和補丁；直招牌；急救站那棟樓的外牆
   只有形狀。擺在哪裡由 scene-street.js 決定。 */

/** 把一組零件搬到某個地方、轉個方向。make(L) 用自己的座標做，腳踩在 y=0 */
function placeOn(L,x,y,z,ry,make){
  const g=new THREE.Group(), own=[]; make(own); own.forEach(o=>g.add(o)); g.position.set(x,y,z); g.rotation.y=ry||0; g.updateMatrixWorld(true); L.push(...own);
}
/** 行李箱：圓角的箱身、幾條凸起來的稜、拉桿、四個輪子。寬的那一面朝 z */
function suitcase(L,c,h=.56){
  const dark=shadeHex(c,.72), y=.07+h/2;
  pad(L,.42,h,.24,c,0,y,0,{r:.055,rough:.55}); [-.13,-.045,.045,.13].forEach(x=>pad(L,.026,h-.12,.262,dark,x,y,0,{r:.012,rough:.6}));
  pad(L,.43,.018,.05,0x1b2022,0,y,0,{r:.006}); [-.10,.10].forEach(x=>pipe(L,[x,.07+h,-.07],[x,.07+h+.34,-.07],.010,0x9aa2a4)); pad(L,.25,.035,.035,0x14181a,0,.07+h+.35,-.07,{r:.014});
  [[-.16,-.08],[.16,-.08],[-.16,.08],[.16,.08]].forEach(([x,z])=>lens(L,0x14181a,x,.035,z,.035,.035,.022)); pad(L,.07,.10,.008,0xd8d2bc,.12,.07+h-.06,.136,{r:.003,rough:.9});      // 行李牌
}
/** 門口的盆栽：上寬下窄的盆、一圈往外張的葉子 */
function pottedPlant(L,pot,leaf,tall){
  const p=rod(.12,.26,pot,{top:.17,seg:12,rough:.9}); p.position.y=.13; L.push(p); const rim=rod(.185,.04,shadeHex(pot,.85),{seg:12,rough:.9}); rim.position.y=.25; L.push(rim);
  const blade=geo('blade',()=>new THREE.ConeGeometry(.055,1,4,1).translate(0,.5,0).scale(1,1,.35));
  for (let i=0;i<9;i++){ const a=i*2.4, tilt=i<3?.16:.38+(i%3)*.17, s=tall*(i<3?1:.84-(i%3)*.1), m=carPut(L,blade,[leaf,shadeHex(leaf,1.2),shadeHex(leaf,.8)][i%3],{rough:.9,at:[0,.24,0],sc:[1,s,1]}); m.rotation.order='YXZ'; m.rotation.set(tilt,a,0); }
}
/** 紙箱：封箱膠帶、側面貼的單子 */
function tapedBox(L,w,h,d,x,y,z,ry,c=0x7d6846){
  placeOn(L,x,y,z,ry,l=>{ pad(l,w,h,d,c,0,h/2,0,{r:.012,rough:.95}); pad(l,w+.004,.004,.055,0xa39468,0,h,0,{rough:.5}); [-1,1].forEach(q=>pad(l,.004,.10,.055,0xa39468,q*w/2,h-.05,0,{rough:.5})); pad(l,.15,.10,.004,0xc8c4b4,-w*.2,h*.55,d/2,{rough:.9}); });
}
/** 平板推車：板子、四個輪子、一邊的把手，上面疊著紙箱 */
function handCart(L){
  pad(L,.62,.045,.98,0x4f5a62,0,.19,0,{r:.02,rough:.6,metal:.3}); pad(L,.64,.05,1.0,0x22282a,0,.165,0,{r:.02}); [-1,1].forEach(q=>{ [-.38,.38].forEach(z=>{ const w=rod(.075,.045,0x15191a,{seg:12,rough:.9}); w.rotation.z=Math.PI/2; w.position.set(q*.24,.075,z); L.push(w); pad(L,.03,.09,.06,0x7b8486,q*.24,.12,z,{r:.005}); }); pipe(L,[q*.27,.20,.47],[q*.27,.98,.56],.016,0x9aa2a4); });
  pipe(L,[-.27,.98,.56],[.27,.98,.56],.018,0x9aa2a4); pipe(L,[-.27,.58,.515],[.27,.58,.515],.011,0x9aa2a4); tapedBox(L,.52,.30,.40,0,.215,-.22,.06); tapedBox(L,.44,.26,.36,.02,.215,.20,-.10,0x86714e); tapedBox(L,.40,.24,.32,-.03,.515,-.20,.28,0x74603f);
}
/** 汽油桶：三道凸起來的箍、桶蓋的封口 */
function oilDrum(L,c,x,z){
  const at=(r,h,col,y,o)=>{ const m=rod(r,h,col,{seg:18,rough:.65,metal:.15,...o}); m.position.set(x,y,z); L.push(m); };
  at(.28,.86,c,.46); [.05,.32,.60,.87].forEach(y=>at(.292,.035,shadeHex(c,.85),y+.01)); at(.255,.02,shadeHex(c,.7),.90); const cap=rod(.035,.03,0x8d979a,{seg:10,metal:.4}); cap.position.set(x+.13,.92,z+.08); L.push(cap);
}
/** 保麗龍箱種的菜：土、兩排葉菜、插著的竹子 */
function vegBox(L,i){
  pad(L,.50,.34,1.1,0x9aa39f,0,.17,0,{r:.03,rough:.95}); pad(L,.42,.02,1.02,0x2b211a,0,.335,0,{r:.005,rough:1}); for (let k=0;k<8;k++) carPut(L,leafGeo(k%3,2),[0x4f7a45,0x5d8a4c,0x3f6a3c][(k+i)%3],{rough:.95,at:[k%2?.10:-.10,.40,-.42+Math.floor(k/2)*.27],sc:[.11,.10+(k*3%4)*.02,.11],rot:[0,k,0]});
  if (i) [-.4,.1].forEach(z=>pipe(L,[0,.32,z],[.03,1.05,z+.05],.008,0x8a7a4a));
}
/** 一團葉子（半徑 1）：凹凸不平的底，外面插一圈葉片，邊緣才是碎的，不是一顆球。v 換一種長相；far：0 樹冠，1 車上和沙包上的樹枝（一片葉子只用一個三角形），2 遠的、手機 */
const leafGeo=(v,far=0)=>{ const low=far>1||MOBILE(), thin=far===1&&!low; return geo('leaf'+v+(low?2:far),()=>{
  const R=mulberry(700+v), b=new THREE.IcosahedronGeometry(thin?.8:1,low||thin?0:1).attributes.position, P=[], N=[], seen={}, up=new THREE.Vector3(), d=new THREE.Vector3(), s=new THREE.Vector3(), t=new THREE.Vector3();
  const tri=(...q)=>q.forEach(([p,n])=>{ P.push(p.x,p.y,p.z); N.push(n.x,n.y,n.z); });
  const at=i=>{ const p=new THREE.Vector3().fromBufferAttribute(b,i), k=[p.x,p.y,p.z].map(x=>x.toFixed(2)).join(); return [p.clone().multiplyScalar(seen[k]||(seen[k]=.80+R()*.16)),p]; };
  for (let i=0;i<b.count;i+=3) tri(at(i),at(i+1),at(i+2));
  for (let i=0, n=low?11:thin?38:72;i<n;i++){ const y=1-2*(i+.5)/n, a=i*2.39996+R(), q=Math.sqrt(1-y*y); d.set(Math.cos(a)*q,y,Math.sin(a)*q); up.set(R()-.5,R()-.2,R()-.5).normalize(); s.crossVectors(d,up).normalize(); t.crossVectors(s,d).normalize().addScaledVector(d,.55+R()*.5).normalize();
    const c=d.clone().multiplyScalar(thin?.62:.84), w=(thin?.15:low?.13:.085)+R()*.05, l=(thin?.52:low?.30:.24)+R()*(thin?.3:.13), m=c.clone().addScaledVector(t,l*.5), L=m.clone().addScaledVector(s,w), K=m.clone().addScaledVector(s,-w), e=c.clone().addScaledVector(t,l), n2=d.clone().multiplyScalar(.7).add(new THREE.Vector3(0,.4+R()*.3,0)).normalize();
    if (thin){ tri([L,n2],[e,n2],[K,n2]); tri([L,n2],[K,n2],[e,n2]); continue; }
    tri([c,n2],[L,n2],[e,n2]); tri([c,n2],[e,n2],[K,n2]); tri([c,n2],[e,n2],[L,n2]); tri([c,n2],[K,n2],[e,n2]); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3)); g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(N),3)); g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(P.length/3*2),2)); return g; }); };
/** 坐著的虎斑貓。身體、頭、尾巴分開：頭會看人，尾巴會掃 */
const CAT={fur:0xa9743c, mark:0x6f4520, cream:0xe8dcc8};
const catBall=(L,c,at,sc,o)=>carPut(L,Math.max(...sc)>.06?geo('catball',()=>new THREE.SphereGeometry(1,14,10)):geo('catdot',()=>new THREE.SphereGeometry(1,8,5)),c,{rough:.95,at,sc,...o});
function catParts(){
  const {fur,mark,cream}=CAT;
  const body=passBake((b,L)=>{ catBall(L,fur,[0,.13,-.03],[.105,.13,.135]); catBall(L,fur,[0,.19,.07],[.078,.125,.075],{rot:[-.25,0,0]}); catBall(L,cream,[0,.19,.115],[.045,.085,.045]);
    [-1,1].forEach(q=>{ catBall(L,fur,[q*.085,.075,-.01],[.05,.075,.095]); pipe(L,[q*.042,.16,.115],[q*.045,.02,.135],.021,fur,{rough:.95,metal:0}); catBall(L,cream,[q*.045,.016,.15],[.026,.018,.036]); });
    [-.13,-.08,-.03].forEach((z,i)=>catBall(L,mark,[0,.185+i*.028,z],[.072-i*.008,.066,.011],{rot:[-.5,0,0]})); });
  const head=passBake((b,L)=>{ catBall(L,fur,[0,0,0],[.078,.068,.070]); catBall(L,cream,[0,-.022,.052],[.036,.024,.028]); catBall(L,0x9a5a50,[0,-.008,.079],[.009,.006,.006]);
    const ear=geo('catear',()=>new THREE.ConeGeometry(.030,.062,4,1)); [-1,1].forEach(q=>{ carPut(L,ear,mark,{rough:.95,at:[q*.046,.070,-.005],rot:[0,Math.PI/4,-q*.22]}); catBall(L,0xb7a63c,[q*.030,.012,.060],[.0135,.0135,.008],{rough:.25}); catBall(L,0x0d0f10,[q*.030,.012,.067],[.004,.011,.004],{rough:.2}); });
    [-.022,0,.022].forEach(x=>catBall(L,mark,[x,.052,.036],[.005,.014,.020])); });
  const tail=passBake((b,L)=>{ const P=[[0,0,0],[.03,-.02,-.10],[.09,-.03,-.17],[.17,-.03,-.19]]; P.slice(1).forEach((p,i)=>{ pipe(L,P[i],p,.021-i*.002,i%2?mark:fur,{rough:.95,metal:0}); catBall(L,i===2?mark:fur,p,[.021,.021,.021]); }); });
  return {body,head,tail};
}
/** 路面：路緣的紅線、停止線、補過的柏油和裂縫、圓的人孔蓋。put 是 streetPut 的那一個 */
function roadMarks(put,L,place){
  const R=mulberry(91), red=0x541a17, white=0x74776a, [n,s]=[CROSS[1],CROSS[0]];
  if (place!=='rural') [[-3.2,s+.7,-7.2],[3.2,s+.7,-2.4],[-3.2,n-.7,-24],[3.2,n-.7,-25]].forEach(([x,a,b])=>put(.10,.016,Math.abs(b-a),red,x,.016,(a+b)/2));
  put(2.9,.02,.28,white,1.62,.02,s+1.72); put(2.9,.02,.28,white,-1.62,.02,n-1.62);
  for (let i=0;i<11;i++){ const z=5-i*3.1-R()*1.6; if (z<s+.6&&z>n-.6) continue; const w=.8+R()*1.5, d=.6+R()*1.2, x=(R()-.5)*4.2; put(w,.008,d,[0x191d1f,0x24292b,0x1a1f20][i%3],x,.004,z); }      // 挖過又補起來的地方
  for (let i=0;i<9;i++){ let x=(R()-.5)*5, z=5-i*4-R()*2, a=R()*6.28; for (let k=0;k<8;k++){ const l=.12+R()*.24; if (Math.abs(x)<2.7) put(.014,.006,l,0x0f1214,x+Math.sin(a)*l/2,.010,z+Math.cos(a)*l/2,a); x+=Math.sin(a)*l; z+=Math.cos(a)*l; a+=(R()-.5)*1.9; } }      // 裂縫
  [[-.9,-2.6],[1.3,-11.5],[-1.1,-20]].forEach(([x,z])=>{ const disc=(r,c,y)=>{ const m=rod(r,.012,c,{seg:22,rough:.6,metal:.4}); m.position.set(UP.x+x,y,UP.z+z); L.push(m); }; disc(.37,0x3d4547,.018); disc(.32,0x262c2e,.022); for (let i=-2;i<3;i++) put(.5-Math.abs(i)*.09,.012,.035,0x454d4f,x,.026,z+i*.11); });
}
/** 路口轉角那一面牆：窗戶、窗台、落水管、冷氣、牆腳一圈水漬。x 是牆的中間，z 是牆面，h 是樓高；回傳窗戶的位置 */
function cornerWall(put,x,z,h,c,q){
  const R=mulberry(Math.round(h*100)+(q>0?7:3)), side=-q*2.9;
  put(6.84,.55,.05,shadeHex(c,.62),x,.28,z+.03); put(.09,h-.3,.09,shadeHex(c,1.35),x+side,h/2,z+.07); for (let y=1.4;y<h-.5;y+=2.2) put(.15,.05,.12,0x20272a,x+side,y,z+.06);
  for (let y=1.7;y<h-.7;y+=3) for (const k of [-1.7,0,1.7]){ const wx=x+k+q*.3; if (y<3&&k===0){ put(.95,2.05,.07,0x2e383b,wx,1.02,z+.04); put(.05,.16,.06,0x8d979a,wx+.34,1.0,z+.09); continue; }      // 一樓中間是後門
    put(1.02,1.22,.04,shadeHex(c,1.3),wx,y+.3,z+.02); put(.90,1.10,.06,0x12181b,wx,y+.3,z+.03,0,0,{rough:.3}); put(.04,1.10,.08,shadeHex(c,1.3),wx,y+.3,z+.03); put(1.12,.07,.16,shadeHex(c,1.3),wx,y-.34,z+.08);
    if (R()<.35) put(.72,.46,.34,0x6d7573,wx,y-.66,z+.19); }
  for (let y=4.1;y<h-1;y+=3) put(6.84,.07,.04,shadeHex(c,.8),x,y-.35,z+.02);      // 樓層的線
}
/** 曬被子：搭在竹竿上，前後兩片、下襬一高一低。樓上的竿子架在牆上，鄉下的是門口的曬衣架 */
function dryQuilts(L,x,y,z,q,stand){
  const X=UP.x+x, Z=UP.z+z, top=y+.62; pipe(L,[X,top,Z+.6],[X,top,Z-3.45],.022,0x8a7a4a);
  for (const e of [.5,-3.35]) if (stand) [-1,1].forEach(s=>pipe(L,[X+s*.34,.05,Z+e],[X-s*.05,top+.10,Z+e],.022,0x8a7a4a)); else pipe(L,[X,top-.02,Z+e],[X+q*.52,top-.02,Z+e],.018,0x59605f);
  [0x9a6a6a,0x8a95a0,0xb0a880,0x6f8f80].forEach((c,i)=>{ const h=1.02+(i*7%3)*.09, zz=Z-i*.95; [[1,h],[-1,h*.62]].forEach(([s,l])=>{ pad(L,.035,l,.80,c,X+s*.045,top-l/2,zz,{r:.012,rough:1,rot:[0,0,s*.03]}); pad(L,.037,.05,.80,shadeHex(c,.75),X+s*.062,top-l+.10,zz,{r:.01,rough:1,rot:[0,0,s*.03]}); }); pad(L,.13,.045,.80,c,X,top+.018,zz,{r:.02,rough:1}); });
}
/** 直的招牌：跟牆垂直，兩面有字。字畫在同一張圖上，整條街一次畫完。at：[x, y, z, 第幾種] */
const HANG_SIGN=[['牙醫','#6b2f2a'],['旅社','#2d5547'],['書局','#35506b'],['當舖','#7a6330'],['茶行','#3f5a34'],['中醫','#5a3350'],['相館','#2b4a63'],['米行','#6a5228'],['麵包','#7a4a2c'],['花店','#5d2f3f'],['撞球','#2f4a3a'],['金紙','#6b2c28']];
const hangTex=()=>GC.hangTex||(GC.hangTex=canvasTex(1024,256,g=>{ HANG_SIGN.forEach(([t,c],i)=>{ const x=i*85; g.fillStyle=c; g.fillRect(x,0,85,256); g.strokeStyle=g.fillStyle='#d9d4c6'; g.lineWidth=4; g.strokeRect(x+5,5,75,246); g.textAlign='center'; g.textBaseline='middle'; g.font='700 58px "Noto Sans TC",sans-serif'; [...t].forEach((w,k)=>g.fillText(w,x+42.5,76+k*104)); }); }));
function hangSigns(put,g,at){
  const P=[], N=[], U=[], I=[]; at.forEach(([x,y,z,k])=>{ put(.66,1.94,.10,0x20272a,x,y,z); [-1,1].forEach(s=>{ const o=P.length/3, u=k*85/1024, v=u+85/1024, w=.30*s; [[-w,-.95,u,0],[w,-.95,v,0],[w,.95,v,1],[-w,.95,u,1]].forEach(([a,b,c,d])=>{ P.push(UP.x+x+a,y+b,UP.z+z+s*.056); N.push(0,0,s); U.push(c,d); }); I.push(o,o+1,o+2,o,o+2,o+3); }); });
  const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); q.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); q.setAttribute('uv',new THREE.Float32BufferAttribute(U,2)); q.setIndex(I); g.add(new THREE.Mesh(q,new THREE.MeshStandardMaterial({map:hangTex(),roughness:.9})));
}
/** 急救站上面那棟樓朝街的一面：窗戶、窗台、冷氣、落水管；車道口的招牌、限高桿、反光鏡 */
function stationFront(put,L,g,wins){
  const c=0x2b3234, hi=shadeHex(c,1.35), lo=shadeHex(c,.72), R=mulberry(77), F=9.68, sign=(t,bg,ink,w,h,x,y,z)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:textTex(t,bg,ink),roughness:.9})); m.position.set(UP.x+x,y,UP.z+z); m.rotation.y=Math.PI; g.add(m); put(w+.08,h+.08,.06,0x20272a,x,y,z+.05); };
  for (const y of [4.35,6.95]) put(13,.16,.14,hi,0,y,F-.02); for (const x of [-5.5,-2.75,0,2.75,5.5]) put(.26,5.4,.10,shadeHex(c,1.14),x,6.8,F);
  for (const y of [5.65,8.25]) for (const x of [-4.1,-1.38,1.38,4.1]){
    put(1.74,1.54,.06,hi,x,y,F); put(1.60,1.40,.06,0x12181b,x,y,F-.02,0,0,{rough:.3}); put(.05,1.40,.06,hi,x,y,F-.05); put(1.84,.08,.24,hi,x,y-.80,F-.10); wins.push([x-.40,y,F-.04,Math.PI/2],[x+.40,y,F-.04,Math.PI/2]);
    const k=R(); if (k<.45) [-1,1].forEach(q=>[-1,1].forEach(d=>put(.05,1.5,.012,0x8f8a78,x+q*.40,y,F-.06,0,d*.50))); else if (k<.75){ for (let i=0;i<8;i++) put(.025,1.44,.025,0x7b8486,x-.77+i*.22,y,F-.20); [-.7,0,.7].forEach(e=>put(1.62,.03,.03,0x7b8486,x,y+e,F-.20)); }      // 米字膠帶、鐵窗
    if (R()<.45){ put(.74,.50,.40,0x6d7573,x+.3,y-1.12,F-.20); put(.30,.30,.02,0x3a4143,x+.18,y-1.12,F-.41); } }
  [-5.25,5.25].forEach(x=>{ put(.10,5.4,.10,0x59605f,x,6.8,F-.08); [5,7.4].forEach(y=>put(.17,.05,.14,0x20272a,x,y,F-.08)); });
  put(11.5,.10,.62,hi,0,4.05,8.95); put(11.5,.05,.03,lo,0,3.06,8.74); [-5.1,-3.2,3.2,5.1].forEach(x=>put(.05,2.9,.03,lo,x,1.5,8.79)); [-4,4].forEach(x=>put(3.4,.42,.04,lo,x,.21,8.79));      // 雨遮、牆的分割縫、牆腳
  sign('＋ 急救站　地下二樓','#d9d4c6','#8a1e1a',3.5,.70,0,3.55,8.70); sign('社區停車場','#24506b','#d9d4c6',1.9,.38,-4.1,3.55,8.70); sign('防空避難處所','#b0902c','#14181a',1.5,.34,-3.75,2.25,8.74);
  for (let i=0;i<10;i++) put(.44,.13,.07,i%2?0x1c2022:0xb08c2c,-1.98+i*.44,2.80,8.60); [-1.8,1.8].forEach(x=>put(.02,.28,.02,0x7b8486,x,3.0,8.60)); sign('限高 2.1 公尺','#b0902c','#14181a',1.1,.24,0,2.60,8.58);
  pipe(L,[UP.x+3.05,2.55,UP.z+8.78],[UP.x+3.05,2.75,UP.z+8.45],.025,0x8d979a); const face=rod(.30,.03,0xaebac0,{seg:20,rough:.12,metal:.5}), rim=rod(.35,.05,0xb8622a,{seg:20,rough:.7}); [[face,8.37],[rim,8.41]].forEach(([m,z])=>{ m.rotation.set(Math.PI/2-.12,0,.2); m.position.set(UP.x+3.05,2.80,UP.z+z); L.push(m); });      // 車道口的反光鏡
}
