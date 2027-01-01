"use strict";
/* 還開著 STILL OPEN — 鄉下那條街的兩旁：路邊的水溝、平房的屋頂和大門、後面一塊一塊的田
   只有形狀，蓋街的時候擺一次（scene-street.js）。 */

/** 一塊田裡的稻子：一叢三片，一行一行。整塊是一個形狀，只做一次 */
const riceGeo=(w,d)=>geo(`rice${w}|${d}`,()=>{
  const P=[], N=[], R=mulberry(w*31+d*7), nx=Math.floor(w/.52), nz=Math.floor(d/.46);
  for (let i=0;i<nx;i++) for (let k=0;k<nz;k++){ if (R()<.05) continue;
    const x=(i+.5)*w/nx-w/2+(R()-.5)*.10, z=(k+.5)*d/nz-d/2+(R()-.5)*.14, h=.30+R()*.16, r=.13+R()*.05, a=R()*6, lx=(R()-.5)*.14, lz=(R()-.5)*.14;
    for (let j=0;j<3;j++){ const b=a+j*2.094, c=b+2.094, m=b+1.047; P.push(x+Math.cos(c)*r,0,z+Math.sin(c)*r, x+Math.cos(b)*r,0,z+Math.sin(b)*r, x+lx,h,z+lz); for (let q=0;q<3;q++) N.push(Math.cos(m)*.45,.9,Math.sin(m)*.45); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); return g; });
/** 一叢雜草 */
const weedGeo=()=>geo('weed',()=>{
  const P=[], N=[], R=mulberry(9); for (let i=0;i<16;i++){ const a=R()*6.28, q=R()*.22, x=Math.cos(a)*q, z=Math.sin(a)*q, h=.16+R()*.26, t=R()*6.28, lx=Math.cos(a)*.12, lz=Math.sin(a)*.12;
    for (const s of [1,-1]){ P.push(x-Math.cos(t)*.03*s,0,z-Math.sin(t)*.03*s, x+Math.cos(t)*.03*s,0,z+Math.sin(t)*.03*s, x+lx,h,z+lz); N.push(0,1,0,0,1,0,0,1,0); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3)); return g; });

/** 平房的上半：兩面斜的屋頂、山牆、屋脊；朝街那一面有大門和門口的水泥地。w 沿著街有多長，q 在哪一邊 */
function farmhouse(put,L,x,h,z,w,c,q){
  const A=.33, half=3.4, over=.55, run=half+over, long=run/Math.cos(A), up=Math.tan(A), tile=[0x5a3a30,0x4a3a34,0x3d4648][Math.floor(w*7)%3], face=x-q*3.42, room=w-.25;
  const g=geo('gable',()=>{ const e=new THREE.BufferGeometry(); e.setAttribute('position',new THREE.Float32BufferAttribute([-half,0,.5,half,0,.5,0,half*up,.5, half,0,-.5,-half,0,-.5,0,half*up,-.5],3)); e.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,-1,0,0,-1,0,0,-1],3)); return e; });
  carPut(L,g,shadeHex(c,1.08),{rough:.95,at:[UP.x+x,h,UP.z+z],sc:[1,1,room]});
  for (const s of [-1,1]){ const m=d=>[x+s*run/2+s*d*Math.sin(A), h+half*up-run/2*up+.08+d*Math.cos(A)]; { const [a,b]=m(0); put(long,.10,w+.5,tile,a,b,z,0,-s*A); }
    for (let k=.25;k<w+.3;k+=.55){ const [a,b]=m(.075); put(long,.05,.10,shadeHex(tile,.82),a,b,z-(w+.5)/2+k,0,-s*A).userData.slim=true; } }      // 一列一列的瓦
  put(.30,.16,w+.54,shadeHex(tile,.7),x,h+half*up+.14,z); put(.05,.05,room,0x59605f,x-q*(run-.02),h-over*up+.02,z);      // 屋脊、簷口的水槽
  put(.06,.5,room,shadeHex(c,.7),face,.25,z); const d=z+w*.5-1.15; put(.07,2.1,1.5,0x3a2f26,face,1.06,d); [-.37,.37].forEach(k=>{ put(.03,1.7,.60,0x54442f,face-q*.04,1.10,d+k); put(.05,.14,.03,0xa39468,face-q*.07,1.05,d+k*.25); }); put(1.3,.08,2.3,0x4a4f4e,face-q*.6,.04,d); put(.5,.06,2.0,tile,face-q*.28,2.35,d,0,q*.25);
}

/** 兩旁都鋪上。put 用街的座標 */
function farmland(put,L){
  const SOIL=0x35302a, BUND=0x39462b, WET=0x2b3436, RICE=[0x3c5426,0x47592a,0x324a24], R=mulberry(404), grow=(g,c,x,y,z,ry=0,s=1)=>{ const m=carPut(L,g,c,{rough:1,at:[UP.x+x,y,UP.z+z],sc:[s,s,s]}); m.rotation.y=ry; m.userData.slim=true; };
  for (const q of [-1,1]) for (const [z0,z1] of [[8.6,CROSS[0]+.75],[CROSS[1]-.75,-57]]){
    const len=z0-z1, mid=(z0+z1)/2;
    put(49,.06,len,SOIL,q*30,.0,mid); put(.09,.15,len,0x4a5050,q*5.62,.05,mid); put(.34,.02,len,0x161d1f,q*5.84,.035,mid,0,0,{rough:.15}); put(.09,.13,len,0x4a5050,q*6.06,.05,mid);      // 泥土地、水溝和兩邊的溝緣
    for (let z=z0-.4;z>Math.max(z1,-40);z-=.9+R()*1.1) grow(weedGeo(),[0x394a26,0x2f4022,0x474a2a][Math.floor(R()*3)],q*(6.28+R()*.25),.02,z,R()*6,.8+R()*.6);
    // 田：一塊一塊，中間是田埂。近的兩排種了稻子，有的剛放水
    const D=z0>0?[8.6,-1.2,-11.25]:[-19.75,-30.5,-42,-56.5];
    for (let k=0;k<D.length-1;k++) for (let n=0;n<3;n++){ const w=11, x=q*(19.6+n*11.6), d=+(D[k]-D[k+1]-.6).toFixed(2), z=(D[k]+D[k+1])/2, wet=(k+n+(q>0?1:0))%3===1;
      put(w,.03,d,wet?WET:0x2c2c22,x,.045,z,0,0,wet?{rough:.12}:0); put(w+.6,.24,.42,BUND,x,.06,D[k]-.05); put(.42,.24,d+.6,BUND,x-q*(w/2+.3),.06,z);
      if (!wet&&n<2&&z>-44) grow(riceGeo(w-.5,+(d-.5).toFixed(2)),RICE[(k+n)%3],x,.05,z); } }
}
