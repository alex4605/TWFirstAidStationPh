"use strict";
/* 還開著 STILL OPEN — 街的邊邊角角：橫路對面的那一排房子、前線牆上被打穿的洞和牆腳的碎磚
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
