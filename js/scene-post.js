"use strict";
/* 還開著 STILL OPEN — 路口擋著什麼：後線是檢查哨，越靠近前線越像陣地
   哪一天擺哪一種、有沒有反無人機的東西，看 postNow()（js/game/day-up.js）。這裡只管畫面。
   兩側的人行道（離路中央 4.2 公尺以外）和橫的那條路要留著，人和車會從那裡過。 */

const at3=(x,y,z)=>[UP.x+x,y,UP.z+z];
/** 一截護欄：上窄下寬，不是一塊磚 */
const jersey=(L,w,c,x,z,ry=0,h=.82)=>carPut(L,geo(`jersey${w}|${h}`,()=>{ const s=new THREE.Shape(); [[-.28,0],[-.28,.08],[-.13,.32],[-.09,h-.03],[-.06,h],[.06,h],[.09,h-.03],[.13,.32],[.28,.08],[.28,0]].forEach(([a,b],i)=>i?s.lineTo(a,b):s.moveTo(a,b));
  return new THREE.ExtrudeGeometry(s,{depth:w-.06,bevelEnabled:true,bevelThickness:.03,bevelSize:.02,bevelOffset:-.02,bevelSegments:1}).translate(0,0,-(w-.06)/2).rotateY(Math.PI/2); }),c,{rough:.92,at:at3(x,0,z),rot:[0,ry,0]});
/** 沙包：中間鼓、兩頭收，一層一層錯開 */
const bagGeo=()=>geo('sandbag',()=>{ const g=new THREE.SphereGeometry(1,8,5), P=g.attributes.position, f=v=>Math.sign(v)*Math.pow(Math.abs(v),.55); for (let i=0;i<P.count;i++) P.setXYZ(i,f(P.getX(i))*.28,f(P.getY(i))*.105,f(P.getZ(i))*.18); g.computeVertexNormals(); return g; });
const BAG_COL=[0x8d7f5e,0x9a8a66,0x7f7354];
function bags(L,x,z,w,rows,ry=0,y=0){
  const n=Math.max(1,Math.round(w/.52)), c=Math.cos(ry), s=Math.sin(ry);
  for (let r=0;r<rows;r++) for (let i=0;i<n-(r%2);i++){ const a=(i-(n-1)/2+(r%2)*.5)*.52; carPut(L,bagGeo(),BAG_COL[(i*2+r)%3],{rough:1,at:at3(x+a*c,y+.10+r*.18,z-a*s),rot:[0,ry+((i*7+r*3)%5-2)*.05,((i+r)%3-1)*.04]}); }
}
/** 拒馬的鐵絲網：一圈一圈的刺線 */
const wireMat=()=>MC.wire||(MC.wire=new THREE.LineBasicMaterial({color:0x6d7678}));
function wire(D,x,z,w,y,r=.34){
  const P=[], n=Math.round(w*4.5); for (let i=0;i<=n*12;i++){ const a=i/12*6.283, u=i/(n*12); P.push(new THREE.Vector3(UP.x+x-w/2+u*w,y+Math.sin(a)*r,UP.z+z+Math.cos(a)*r)); }
  const m=new THREE.Line(new THREE.BufferGeometry().setFromPoints(P),wireMat()); m.userData.nav=0; D.add(m);
}
/** 鐵軌焊的三叉 */
const hedgehog=(L,x,z,ry)=>[[.8,0,.6],[-.8,.5,.6],[0,1.57,.95]].forEach(([rz,a,rx])=>carPut(L,geo('hog',()=>new THREE.BoxGeometry(.11,1.7,.11)),0x4a3f38,{rough:.7,metal:.3,at:at3(x,.56,z),rot:[rx,ry+a,rz]}));
/** HESCO：鐵絲網籠子襯布，裡面填土。布被土撐得鼓鼓的 */
const hescoTex=()=>GC.hescoTex||(GC.hescoTex=canvasTex(128,160,g=>{ g.fillStyle='#b9a98a'; g.fillRect(0,0,128,160); for (let i=0;i<70;i++){ g.fillStyle=`rgba(${i%2?'90,76,54':'214,198,166'},.10)`; g.fillRect((i*37)%128,(i*53)%160,18+(i*7)%30,6+(i*5)%16); }
  g.strokeStyle='rgba(66,62,54,.85)'; g.lineWidth=1.6; for (let x=0;x<=128;x+=12.8){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,160); g.stroke(); } for (let y=0;y<=160;y+=12.3){ g.beginPath(); g.moveTo(0,y); g.lineTo(128,y); g.stroke(); } g.fillStyle='rgba(60,46,30,.28)'; g.fillRect(0,136,128,24); }));
const hescoGeo=()=>geo('hesco',()=>{ const g=new THREE.BoxGeometry(1.06,1.37,1.06,3,3,3), P=g.attributes.position; for (let i=0;i<P.count;i++){ const x=P.getX(i), y=P.getY(i), z=P.getZ(i), k=.075*Math.cos(y/1.37*Math.PI), e=v=>Math.cos(v/1.06*Math.PI); if (Math.abs(x)>.52) P.setX(i,x+Math.sign(x)*k*e(z)); if (Math.abs(z)>.52) P.setZ(i,z+Math.sign(z)*k*e(x)); } g.computeVertexNormals(); return g; });
function hesco(D,L,list){
  const M1=MC.hesco||(MC.hesco=new THREE.MeshStandardMaterial({map:hescoTex(),roughness:1,vertexColors:true})), H=[];
  list.forEach(([x,z,up=0],i)=>{ for (let k=0;k<=up;k++){ const m=new THREE.Mesh(hescoGeo(),stdMat([0xffffff,0xe6e2d8,0xf2eadc][(i+k)%3],1)); m.position.set(...at3(x,.685+k*1.37,z)); m.rotation.y=((i*5+k)%4)*Math.PI/2+((i%3)-1)*.02; m.updateMatrixWorld(true); H.push(m); }
    carPut(L,geo('soil',()=>new THREE.SphereGeometry(.56,8,4,0,6.283,0,1.57)),0x4f4230,{rough:1,at:at3(x,1.36+up*1.37,z),rot:[0,i,0],sc:[.93,.22,.93]}); });
  const m=new THREE.Mesh(bakeGeo(H,o=>o.matrixWorld,false,false),M1); m.userData.nav=0; D.add(m);
}
/** 插在上面的樹枝：從天上看不要是整整齊齊的一排 */
function brush(L,x,y,z,s=1){ for (let k=0;k<3;k++) carPut(L,geo('leaf'+k%2,()=>new THREE.IcosahedronGeometry(1,1)),[0x3b5235,0x4a5a34,0x33472f][k],{rough:1,at:at3(x+(k-1)*.30*s,y+(k%2)*.14*s,z+((k*7)%3-1)*.16*s),sc:[.34*s,.22*s,.30*s],rot:[0,k*1.3+x,k*.2]}); }

/* ---------- 網子 ---------- */
const netMat=(k,draw,w,h,rx,ry,fine)=>{ if (MC[k]) return MC[k]; const t=canvasTex(w,h,draw); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry);
  const m=MC[k]=new THREE.MeshStandardMaterial({map:t,roughness:1,side:THREE.DoubleSide,...(fine?{transparent:true,depthWrite:false}:{alphaTest:.42})}); if (!fine) m.userData.depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:t,alphaTest:.42}); return m; };
/* 偽裝網：一片一片剪碎的布條，中間透光 */
const camoMat=()=>netMat('camoNet',g=>{ const C=['#55633f','#6b6a44','#3f4f35','#7a7350','#4a5a3c']; g.clearRect(0,0,256,256); g.strokeStyle='#3c4632'; g.lineWidth=3; for (let i=0;i<=256;i+=32){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,256); g.moveTo(0,i); g.lineTo(256,i); g.stroke(); }
  for (let i=0;i<190;i++){ const x=(i*97)%256, y=(i*61+i*i*3)%256, r=10+(i*13)%15; g.fillStyle=C[i%5]; [[0,0],[256,0],[-256,0],[0,256],[0,-256]].forEach(([a,b])=>{ g.beginPath(); for (let k=0;k<7;k++){ const t=k/7*6.283, q=r*(k%2?.45:1); g.lineTo(x+a+Math.cos(t+i)*q,y+b+Math.sin(t+i)*q*.8); } g.fill(); }); } },256,256,3,3);
/* 攔無人機的網：很細，遠遠看只是灰灰的一層 */
const meshMat=()=>netMat('droneNet',g=>{ g.clearRect(0,0,64,64); g.strokeStyle='#9aa39c'; g.lineWidth=5; g.strokeRect(0,0,64,64); g.beginPath(); g.moveTo(32,0); g.lineTo(32,64); g.moveTo(0,32); g.lineTo(64,32); g.lineWidth=3; g.stroke(); },64,64,15,13,true);
/** 攤開的一張網：四角高、中間垂。pts 是四根桿子的頂端範圍 */
function net(D,mat,x0,x1,z0,z1,y,sag){
  const nx=10, nz=8, g=new THREE.BufferGeometry(), P=[], U=[], I=[]; for (let i=0;i<=nx;i++) for (let j=0;j<=nz;j++){ const u=i/nx, v=j/nz; P.push(UP.x+x0+(x1-x0)*u, y-sag*Math.sin(u*Math.PI)*(.55+.45*Math.sin(v*Math.PI*2+1.2))-.06*Math.sin(i*2.1+j*1.7), UP.z+z0+(z1-z0)*v); U.push(u,v); if (i<nx&&j<nz){ const a=i*(nz+1)+j, b=a+nz+1; I.push(a,a+1,b,b,a+1,b+1); } }
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3)); g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(U),2)); g.setIndex(I); g.computeVertexNormals();
  const m=new THREE.Mesh(g,mat); if (mat.userData.depth) m.customDepthMaterial=mat.userData.depth; m.userData.nav=0; D.add(m); return m;
}
const mast=(L,x,z,h,lean=0)=>{ pipe(L,at3(x,0,z),at3(x+lean,h,z),.05,0x5d625a); pipe(L,at3(x+lean,h-.1,z),at3(x+Math.sign(x)*1.0,.05,z+.5),.008,0x22282a); L[L.length-1].userData.slim=1; };      // 拉線很細，街上的人跨得過去
function camoNet(D,L,z0=-1.6,z1=-8.2){ [-3.95,3.95].forEach(x=>[z0,z1].forEach(z=>mast(L,x,z,4.95))); net(D,camoMat(),-4.3,4.3,z1-.3,z0+.3,4.95,.55); }

/* ---------- 反無人機 ---------- */
const ANTI={
  net(D,L,p){ const a=p.t>2?[[-8.6,-11.6],[-19.6,-34]]:[[-7.9,-11.7]]; a.forEach(([z0,z1])=>{ [-3.95,3.95].forEach(x=>{ for (let z=z0;z>=z1-.1;z-=(z0-z1)/(z0-z1>6?4:1)) mast(L,x,z,4.7,-Math.sign(x)*.15); }); net(D,meshMat(),-4.0,4.0,z1,z0,4.7,.35); }); },
  // 干擾器：三腳架、機箱、幾片平板天線
  jam(D,L,p){ const x=-2.95, z=p.t>1?-7.75:-9.3, c=0x4a5142; [0,2.1,4.2].forEach(a=>pipe(L,at3(x+Math.cos(a)*.48,0,z+Math.sin(a)*.48),at3(x,1.35,z),.022,0x2a2f2c)); pipe(L,at3(x,1.3,z),at3(x,2.35,z),.03,0x2a2f2c); pad(L,.40,.30,.24,c,...at3(x,1.42,z),{r:.04,rough:.7}); pad(L,.52,.34,.34,c,...at3(x+.62,.19,z+.1),{r:.05,rough:.7}); pipe(L,at3(x+.5,.3,z),at3(x,1.3,z),.012,0x14181a);
    [-.5,.15,.85].forEach((a,i)=>pad(L,.05,.52,.26,0xa9ada2,...at3(x+Math.sin(a)*.24,1.98,z+Math.cos(a)*.24),{r:.02,rough:.6,rot:[0,a-Math.PI/2,.35]})); [-.12,0,.12].forEach((a,i)=>pipe(L,at3(x+a,2.3,z),at3(x+a*1.6,2.75+i*.12,z),.010,0x14181a)); lens(L,0x3fd46a,...at3(x+.14,1.48,z+.125),.018,.018,.01,{emissive:0x3fd46a}); },
  // 聽螺旋槳的桿子：四個收音喇叭
  ear(D,L,p){ const x=3.05, z=p.t>1?-7.8:-9.4; pipe(L,at3(x,0,z),at3(x,3.2,z),.04,0x5d625a); pad(L,.30,.40,.18,0x8d979a,...at3(x,1.5,z+.1),{r:.03}); for (let i=0;i<4;i++){ const a=i*Math.PI/2+.5; carPut(L,geo('horn',()=>new THREE.CylinderGeometry(.16,.035,.30,12,1,true)),0xb4b8ae,{rough:.5,at:at3(x+Math.cos(a)*.24,3.1,z+Math.sin(a)*.24),rot:[0,-a,-Math.PI/2+.25]}).material=hornMat(); } pad(L,.16,.09,.16,0x2a2f2c,...at3(x,3.28,z),{r:.03}); },
  // 靠在路障上的那一支：槍托後面是一排天線
  gun(D,L,p,top){ const [,y]=top, x=p.t>1?.15:-1.5, z=-8.1, q=[.0,.25,1.05]; const g=new THREE.Group(), l=[]; pad(l,.52,.13,.07,0x2a2f2c,0,0,0,{r:.02}); pad(l,.24,.11,.06,0x22272a,-.36,-.03,0,{r:.02}); pad(l,.05,.17,.05,0x22272a,-.10,-.13,0,{r:.015}); pad(l,.15,.20,.09,0x3a4038,.06,-.14,0,{r:.02}); pipe(l,[.2,.02,0],[.95,.02,0],.016,0x8d979a); for (let i=0;i<7;i++) pipe(l,[.32+i*.1,.02,-.17+i*.014],[.32+i*.1,.02,.17-i*.014],.007,0xa9ada2); pad(l,.16,.05,.05,0x14181a,-.05,.10,0,{r:.015});
    l.forEach(o=>g.add(o)); g.position.set(...at3(x,Math.min(.62,y*.72),z)); g.rotation.set(...q); g.updateMatrixWorld(true); l.slice().forEach(o=>{ o.matrixWorld.decompose(o.position,o.quaternion,o.scale); g.remove(o); L.push(o); }); },
};
const hornMat=()=>MC.horn||(MC.horn=new THREE.MeshStandardMaterial({color:0xb4b8ae,roughness:.5,side:THREE.DoubleSide}));

/* ---------- 四種距離 ---------- */
const stopSign=(D,L,t,x,z,y=1.35)=>{ pipe(L,at3(x,0,z),at3(x,y,z),.025,0x59605f); pad(L,1.02,.46,.03,0x2a3032,...at3(x,y+.2,z-.02),{r:.01}); const m=new THREE.Mesh(geo('stopSign',()=>new THREE.PlaneGeometry(.96,.40)),new THREE.MeshStandardMaterial({map:textTex(t,'#8a241c','#ece8da'),roughness:.8})); m.position.set(...at3(x,y+.2,z+.005)); D.add(m); };
const cone=(L,x,z)=>{ carPut(L,geo('cone',()=>new THREE.CylinderGeometry(.035,.15,.62,12)),0xb8481e,{rough:.7,at:at3(x,.34,z)}); carPut(L,geo('coneB',()=>new THREE.CylinderGeometry(.078,.108,.15,12)),0xd9d8cc,{rough:.5,at:at3(x,.38,z)}); pad(L,.38,.05,.38,0x8a3616,...at3(x,.03,z),{r:.02}); };
/** 橫桿：一頭配重 */
function boom(D,L,x,z,w){ pad(L,.26,1.02,.26,0xb49030,...at3(x,.51,z),{r:.05}); const q=-Math.sign(x), N=8, bar=passBake((b,l)=>{ for (let i=0;i<N;i++){ const u=.1+i*w/N, v=u+w/N; pipe(l,[q*u,0,0],[q*v,0,0],.045,i%2?0xd9d8cc:0xa62c20,{metal:0}); } pad(l,.34,.24,.20,0x3a4244,-q*.34,0,0,{r:.04}); });
  bar.position.set(...at3(x,.97,z+.16)); bar.userData.q=q; D.add(bar); D.userData.boom=bar; }
/** 崗哨的棚子：四支腳、一頂帆布，下面一張桌子 */
function booth(L,x,z,c){ [-.85,.85].forEach(a=>[-.75,.75].forEach(b=>pipe(L,at3(x+a,0,z+b),at3(x+a,2.15,z+b),.025,0x9aa2a0))); carPut(L,geo('tent',()=>new THREE.CylinderGeometry(.12,1.36,.55,4,1).rotateY(Math.PI/4)),c,{rough:.9,at:at3(x,2.45,z)}); pad(L,1.92,.18,1.72,c,...at3(x,2.12,z),{r:.03,rough:.9}); pad(L,1.1,.05,.5,0x8a8064,...at3(x,.74,z+.3),{r:.02}); [-.45,.45].forEach(a=>pipe(L,at3(x+a,0,z+.3),at3(x+a,.72,z+.3),.02,0x59605f)); pad(L,.26,.03,.34,0xd6d2c2,...at3(x-.2,.78,z+.3),{r:.01}); pad(L,.14,.20,.10,0x20262a,...at3(x+.28,.86,z+.24),{r:.03}); }
/** 掩體：三面沙包、圓木和沙包的頂，留一道射口 */
function bunker(L,x,z){ bags(L,x,z-.75,2.1,5); bags(L,x-1.0,z,1.5,5,Math.PI/2); bags(L,x+1.0,z,1.5,5,Math.PI/2); [-.95,.95].forEach(a=>[-.75,.62].forEach(b=>pipe(L,at3(x+a,.8,z+b),at3(x+a,1.45,z+b),.06,0x5a4630,DULL))); for (let i=0;i<8;i++) pipe(L,at3(x-1.25,1.50,z-.9+i*.24),at3(x+1.25,1.50,z-.9+i*.24),.065,[0x5a4630,0x6a5238][i%2],DULL); bags(L,x,z-.5,2.4,1,0,1.56); bags(L,x,z+.1,2.4,1,0,1.56); brush(L,x-.5,1.85,z-.3,1.3); brush(L,x+.6,1.82,z,1.1); }

const POST={
  open(D,L){ [-1.7,1.7].forEach((x,i)=>jersey(L,1.6,0x7d827c,x,-8.6,i*.1-.05)); return [1.7,.82,-8.6]; },
  plain(D,L){ [-1.7,0,1.7].forEach((x,i)=>jersey(L,1.55,0x7d827c,x,-8.6,i*.07-.07)); return [1.5,.82,-8.6]; },
  // 後線的檢查哨：塑膠護欄、橫桿、棚子、三角錐
  check(D,L){ [[-3.0,0xa8402c],[-1.5,0xc9c8bd]].forEach(([x,c])=>jersey(L,1.42,c,x,-8.6)); jersey(L,1.42,0xa8402c,3.05,-8.6,.05); boom(D,L,2.25,-8.75,2.9); booth(L,-2.5,-10.3,0x3f5a72); stopSign(D,L,'停車受檢',-1.35,-9.15,1.0); [[-.9,-11.2],[2.4,-10.6],[2.5,-11.4],[2.75,-7.9]].forEach(([x,z])=>cone(L,x,z)); return [-1.5,.82,-8.6]; },
  // 加強過的：水泥護欄前後錯開，車子要繞；拒馬、沙包
  hard(D,L){ [[-2.9,-8.5,.0],[-1.3,-8.5,.03],[3.1,-8.5,-.04]].forEach(([x,z,r])=>jersey(L,1.55,0x7d827c,x,z,r)); [[2.8,-10.9,.05]].forEach(([x,z,r])=>jersey(L,1.55,0x868a82,x,z,r)); boom(D,L,2.2,-8.6,2.6); bags(L,-3.0,-9.15,1.6,4); booth(L,-2.6,-10.3,0x4f5942); stopSign(D,L,'停車 熄火 受檢',-1.1,-9.2,1.0);
    pad(L,2.2,.06,.06,0x5a4630,...at3(-1.9,.55,-11.6),{r:.02}); [-.95,0,.95].forEach(a=>[1,-1].forEach(q=>pipe(L,at3(-1.9+a,0,-11.6-q*.42),at3(-1.9+a,1.05,-11.6+q*.42),.035,0x5a4630,DULL))); wire(D,-1.9,-11.6,2.2,.62,.30); [[2.3,-11.6],[2.75,-7.9]].forEach(([x,z])=>cone(L,x,z)); return [-1.3,.82,-8.5]; },
  // 靠近前線：鐵網箱堆成一道牆，中間留一個口，用鐵軌三叉擋著
  hesco(D,L,p){ hesco(D,L,[[-3.2,-9.0],[-2.1,-9.0],[-3.2,-20.9,1],[-2.1,-20.9],[-1.0,-20.9],[2.4,-20.9],[3.4,-20.9,1]]); bags(L,-2.65,-9.0,2.0,1,0,1.44); [[-3.3,1.62,-9.1],[-1.6,1.45,-20.9],[3.2,2.85,-20.9]].forEach(([x,y,z])=>brush(L,x,y,z,1.3));
    hedgehog(L,-.75,-9.1,.3); hedgehog(L,.75,-9.3,1.1); wire(D,0,-9.9,2.6,.36); bunker(L,2.75,-9.2); camoNet(D,L); return [-1.9,1.72,-8.75]; },
  // 前線：兩道牆、掩體，再用網子整個蓋起來；車也藏在網子底下
  dug(D,L,p){ POST.hesco(D,L,p); hedgehog(L,1.4,-20.4,.7); hedgehog(L,.2,-21.0,1.9); wire(D,0,-19.9,5.0,.36); bags(L,-2.6,-10.6,2.1,4); brush(L,-2.9,.78,-10.6,1.2); [[-3.6,-22.5],[3.6,-23.4],[-3.5,-27.5]].forEach(([x,z])=>brush(L,x,.25,z,1.7)); return [-1.9,1.72,-8.75]; },
};
/** 擺好路口，回傳貓可以趴的地方 */
function buildPost(D,L,p){
  const top=POST[p.k](D,L,p); p.anti.forEach(k=>ANTI[k](D,L,p,top));
  return at3(...top);
}
