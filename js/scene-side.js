"use strict";
/* 還開著 STILL OPEN — 街的邊邊角角：橫路對面的那一排房子、前線牆上被打穿的洞和牆腳的碎磚、有開的店
   只有形狀，蓋街的時候擺一次（scene-street.js）。 */

/** 橫路對面的房子。從車道口看過去，轉角後面看得到三四棟 */
function sideRow(put,place){
  if (place==='rural') return; const [lo,hi,,set]=STREET[place], R=mulberry(880+place.length), z=CROSS[1]-1;
  for (const q of [-1,1]) for (let n=1;n<4;n++){ const x=q*(set+3.4+n*7.15), h=lo+R()*(hi-lo)*(place==='front'?.7:.85), c=[0x343b3d,0x3b3a37,0x2f3638,0x403c38][Math.floor(R()*4)];
    put(6.8,h,6.6,c,x,h/2,z-3.3); put(6.9,.16,6.7,shadeHex(c,.7),x,h+.05,z-3.3); cornerWall(put,x,z,h,c,q);
    if (R()<.6) put(1.3,.9,1.3,0x3a4244,x+R()*2,h+.5,z-2.6); }
}
/** 不規則的一片，朝 +x。R 是半徑，k 換一個樣子 */
const jagGeo=k=>geo('jag'+k,()=>{ const P=[], N=[], r=mulberry(50+k), n=13, V=Array.from({length:n},(_,i)=>{ const a=i/n*6.2832, q=.72+r()*.42; return [Math.cos(a)*q,Math.sin(a)*q]; });
  V.forEach(([a,b],i)=>{ const [c,d]=V[(i+1)%n]; P.push(0,0,0, 0,b,-a, 0,d,-c); for (let j=0;j<3;j++) N.push(1,0,0); });
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); return g; });
/** 被打穿的牆：外圈剝落的水泥、一圈紅磚、裡面是黑的，旁邊一片小坑；碎磚掉在牆腳，不會堆到人行道中間。face 是牆面，q 在哪一邊，r 多大 */
function blasted(L,face,y,z,q,r,seed){
  const R=mulberry(seed), k=Math.floor(R()*3), at=(g,c,out,yy,zz,a,b,turn=0)=>{ const m=carPut(L,g,c,{rough:1,at:[UP.x+face-q*out,yy,UP.z+zz],sc:[1,a,b]}); m.rotation.y=q>0?Math.PI:0; m.rotation.x=turn; m.userData.slim=true; };
  at(jagGeo(k),0x55564f,.015,y,z,r*1.42,r*1.34); at(jagGeo(k+1),0x4a2f26,.03,y,z,r*1.16,r*1.12); at(jagGeo(k),0x080a0b,.045,y,z,r,r*.96);
  for (let i=0;i<4;i++){ const a=R()*6.28, s=r*(.7+R()*.2), b=r*(.25+R()*.3); pipe(L,[UP.x+face-q*.05,y+Math.sin(a)*s,UP.z+z+Math.cos(a)*s],[UP.x+face-q*(.10+R()*.12),y+Math.sin(a)*b,UP.z+z+Math.cos(a)*b],.012,0x4a3a30); }      // 彎出來的鋼筋
  for (let i=0;i<14;i++){ const a=R()*6.28, d=r*(1.5+R()*1.5), yy=y+Math.sin(a)*d; if (yy<.3||yy>y+2) continue; const s=.03+R()*.06; at(jagGeo(i%3),0x5a5a53,.02,yy,z+Math.cos(a)*d,s*1.7,s*1.7); at(jagGeo(i%3),0x15181a,.03,yy,z+Math.cos(a)*d,s,s); }
  for (let i=0;i<16;i++){ const s=.07+R()*.15, out=.05+R()*R()*.34; carPut(L,geo('chunk',()=>new THREE.BoxGeometry(1.5,.8,1)),[0x4a2f26,0x6a6a62,0x4e5050,0x4a2f26][i%4],{rough:1,at:[UP.x+face-q*out,.11+s*.35,UP.z+z+(R()-.5)*r*3.2],sc:[s,s,s],rot:[R()*.6,R()*3,R()*.6]}).userData.slim=true; }      // 貼著牆腳，人走得過去，不算擋路
}
/** 有開的店：鐵門拉上去，裡面有燈、架上有東西，門口擺一張矮桌。up 拉多高（1 全開），ei 燈多亮 */
function openShop(put,L,[x,,z,q,w],up,ei,seed){
  const R=mulberry(seed), face=x+q*.27, o=Math.min(w-1.5,3.0), H=2.34*up, col=[0x7a3a34,0x8a7a4a,0x3f5a5a,0x5a6a3a,0x6b4a2c,0x8a8a80];
  put(.03,H,o,0x4a3a28,face,.13+H/2,z,0,0,{emissive:0xc98a48,ei}); put(.10,.15,o+.16,0x5f696b,face-q*.03,.16+H,z); [-1,1].forEach(s=>put(.07,H,.06,0x2a3032,face-q*.02,.13+H/2,z+s*(o/2+.03)));
  for (let y=.62;y<H-.25;y+=.55){ put(.05,.035,o-.1,0x6a5a42,face-q*.03,y,z); for (let k=-o/2+.16;k<o/2-.12;k+=.17+R()*.10) if (R()<.8){ const h=.10+R()*.22; put(.05,h,.10+R()*.05,col[Math.floor(R()*6)],face-q*.035,y+.02+h/2,z+k); } }
  if (up<1) return; const desk=(...a)=>{ put(...a).userData.slim=true; };      // 窄窄一張貼著牆，不擋路
  desk(.24,.05,1.5,0x6a5a42,face-q*.13,.52,z+.2); [-.6,.6].forEach(k=>desk(.20,.40,.05,0x4a3f30,face-q*.13,.31,z+.2+k));
  for (let k=0;k<4;k++){ const c=[0x8a7a3a,0x5a7a3a,0x9a5a34,0x7a3a34][k]; desk(.20,.10,.32,0x7d6846,face-q*.13,.60,z-.34+k*.36); for (let j=0;j<5;j++) lens(L,c,UP.x+face-q*(.09+(j%2)*.08),.67,UP.z+z-.44+k*.36+j*.05,.045,.045,.05,{rough:.7}).userData.slim=true; }
}
/** 晚上，店裡的燈照到門口的人行道上 */
function shopGlow(D,[x,,z,q,w]){
  const m=new THREE.Mesh(geo('shopG',()=>new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2)),MC.shopG||(MC.shopG=new THREE.MeshBasicMaterial({color:0xe88a30,map:poolTex(),transparent:true,opacity:.34,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})));
  m.scale.set(2.3,1,Math.min(w,4.2)); m.position.set(UP.x+x-q*.85,.125,UP.z+z); D.add(m);
}
/** 今天哪幾家開：停火以後三四家，打仗的時候白天偶爾一家開半截。公告貼在最靠近站口的那幾扇上，避開；鐵門被打穿的也不開 */
function openShops(put,L,D,W,mood,night,near){
  const can=W.shops.filter(s=>!s[5]&&Math.abs(s[2]+1.2)>s[4]/2+.9&&s[4]>3.2), day=warDay();
  if (mood==='peace') can.slice(0,W.place==='front'?2:4).forEach((s,i)=>{ openShop(put,L,s,1,night?1.1:.3,day*9+i); if (night) shopGlow(D,s); });
  else if (!night&&near<2&&can.length&&keyedRand('shop'+day)<.6) openShop(put,L,can[Math.floor(keyedRand('shopn'+day)*Math.min(3,can.length))],.42,.35,day);
}
