"use strict";
/* 還開著 STILL OPEN — 車上的小零件：燈組、雨刷、拖鉤、油桶、煙霧彈、消防車的幫浦面板；還有機車
   小零件只加在近的車上（CAR_LOW 是遠處停著的那些，不加）。只管畫面。 */
const LAMP=0xdde1da, BLINK=0xb0702a;
/** 一組燈：黑色的框、平的透明罩，裡面兩顆圓燈、外側一小塊方向燈。turn：車頭往兩邊收，燈跟著轉多少 */
function eyes(L,x,y,z,sy=.085,sz=.19,turn=.34){
  const h=sy*1.75, w=sz*1.9;
  [-1,1].forEach(q=>{ const rot=[0,-q*turn,0];
    if (CAR_LOW){ pad(L,.07,h,w,LAMP,x+.02,y,q*z,{r:.03,rough:.1,rot}); return; }
    const out=(d,s)=>[x+Math.cos(turn)*d-Math.sin(turn)*s, q*(z+Math.sin(turn)*d+Math.cos(turn)*s)];      // 沿著燈面：d 往前、s 往外
    const put=(d,s,f)=>{ const [a,b]=out(d,s); f(a,b); };
    put(0,0,(a,b)=>pad(L,.09,h+.035,w+.05,0x14181a,a,y,b,{r:.035,rough:.4,rot}));
    put(.022,-.01,(a,b)=>pad(L,.07,h,w*.80,0x9aa3a3,a,y,b,{r:.030,rough:.12,metal:.3,rot}));
    [-.24,.16].forEach(s=>put(.052,s*w,(a,b)=>lens(L,LAMP,a,y,b,.026,h*.36,h*.36,{rough:.06,emissive:0x1c1c16})));
    put(.024,w*.45,(a,b)=>pad(L,.066,h*.9,w*.13,BLINK,a,y,b,{r:.02,rough:.2,rot})); });
}
/** 尾燈：貼平的一塊，紅的裡面一格倒車燈 */
function tails(L,x,y,z,sy=.09,sz=.17){
  [-1,1].forEach(q=>{ pad(L,.07,sy*1.8,sz*1.7,0x8a1e1a,x,y,q*z,{r:.025,rough:.18,emissive:0x2a0605,rot:[0,q*.22,0]}).userData.brake=1;
    if (!CAR_LOW) pad(L,.078,sy*.5,sz*1.3,0xc9cbc4,x,y-sy*.34,q*z,{r:.012,rough:.2,rot:[0,q*.22,0]}); });
}
/** 轎車這一類：引擎蓋的縫、雨刷、霧燈、天線、排氣管。a 車頭、f 擋風玻璃底、hood 高度 */
function civBits(L,B,o){
  if (CAR_LOW) return; const {a,f,belt,z,low,half,wipe=.46}=o;
  B.band(a-.16,f+.06,2.35,2.45,0x14181a,DULL,.004); B.band(a-.155,a-.17,0,2.4,0x14181a,DULL,.004);                       // 引擎蓋三邊的縫
  [-.30,.24].forEach(q=>pipe(L,[f+.02,belt-.01,q],[f-.24,belt+.19,q+.34*wipe/.46],.009,0x0a0d0e));
  if (o.fog) [-1,1].forEach(q=>lens(L,LAMP,a-.06,low+.14,q*half*.66,.03,.042,.052,{rough:.1}));
  pipe(L,[z+.06,low+.02,half*.55],[z-.07,low+.01,half*.55],.030,0x7c8486,{metal:.6,rough:.3}); if (o.ant) pipe(L,[o.ant[0],o.ant[1],.2],[o.ant[0]-.22,o.ant[1]+.20,.2],.006,0x0a0d0e);
}
/** 裝甲車身上的東西。b：{nose:[x,y,z] 拖鉤, lamp:[x,y,z] 燈罩, cans:[x,y,z] 油桶, smoke:[x,y,z] 煙霧彈, tool:[x,y,z] 鏟子與斧頭, cable:[x0,x1,y,z] 鋼索, hatch:[[x,y,z]] 艙蓋} */
function armBits(L,c,b){
  if (CAR_LOW) return; const P=OD.p, d=shadeHex(c,.74), k=OD.k;
  [-1,1].forEach(q=>{
    if (b.nose){ const [x,y,z]=b.nose; pad(L,.10,.14,.07,d,x,y,q*z,{...P,r:.02}); carPut(L,geo('hook',()=>new THREE.TorusGeometry(.06,.017,4,8)),0x5d6460,{rough:.5,metal:.4,at:[x+.08,y-.02,q*z],rot:[0,0,0]}); }
    if (b.lamp){ const [x,y,z]=b.lamp; [-.11,.11].forEach(s=>{ pipe(L,[x-.04,y-.10,q*z+s],[x+.12,y-.02,q*z+s],.012,k); pipe(L,[x+.12,y-.02,q*z+s],[x-.02,y+.13,q*z+s],.012,k); }); pipe(L,[x+.12,y-.02,q*z-.11],[x+.12,y-.02,q*z+.11],.012,k); }
    if (b.smoke){ const [x,y,z]=b.smoke; pad(L,.34,.05,.06,d,x,y-.05,q*z,{...P,r:.01}); for (let i=0;i<3;i++) pipe(L,[x-.11+i*.11,y-.03,q*z],[x-.04+i*.11,y+.13,q*(z+.10)],.038,d,P); }
  });
  if (b.cans){ const [x,y,z]=b.cans; [0,1].forEach(i=>{ pad(L,.17,.44,.34,i?0x59604a:0x4c5444,x,y,z-.20+i*.40,{r:.04,rough:.85}); pad(L,.05,.03,.18,k,x,y+.235,z-.20+i*.40,{r:.01}); [-.14,.14].forEach(s=>pipe(L,[x-.088,y-.15,z-.20+i*.40+s],[x-.088,y+.15,z-.20+i*.40-s],.008,0x3a4034)); }); pad(L,.24,.05,.84,d,x,y-.23,z,{...P,r:.01}); }
  if (b.tool){ const [x,y,z]=b.tool, s=Math.sign(z); pipe(L,[x-.55,y,z],[x+.40,y,z],.018,0x6a5a42,DULL); pad(L,.26,.17,.03,0x4a5050,x+.52,y,z,{r:.01,rough:.6}); pipe(L,[x-.50,y-.13,z],[x+.30,y-.13,z],.018,0x6a5a42,DULL); pad(L,.13,.10,.05,0x4a5050,x+.34,y-.16,z,{r:.01,rough:.6}); [-.3,.2].forEach(u=>pad(L,.05,.26,.03,k,x+u,y-.06,z+s*.02,{r:.005})); }
  if (b.cable){ const [x0,x1,y,z]=b.cable, n=6; for (let i=0;i<n;i++){ const f=i/n, g=(i+1)/n, Y=u=>y-.07*Math.sin(u*Math.PI); pipe(L,[x0+(x1-x0)*f,Y(f),z],[x0+(x1-x0)*g,Y(g),z],.018,0x6c7472); } }
  (b.hatch||[]).forEach(([x,y,z])=>{ carPut(L,geo('hatchR',()=>new THREE.CylinderGeometry(.27,.29,.06,16)),d,{...P,at:[x,y,z]}); pad(L,.10,.05,.20,k,x-.25,y+.01,z,{r:.01}); pipe(L,[x-.05,y+.06,z-.08],[x-.05,y+.06,z+.08],.012,k); });
}
/** 消防車側面：幫浦面板（表、出水口、閥）、反光斜紋、踏板。q：哪一側 */
function pumpPanel(L,x,y,z){
  const disc=(r,c,a,b,w,q)=>carPut(L,geo('disc'+r,()=>new THREE.CircleGeometry(r,10)),c,{rough:.3,at:[a,b,q*w],rot:[0,q>0?0:Math.PI,0]});
  [-1,1].forEach(q=>{ pad(L,1.02,1.02,.04,0x6e7674,x,y,q*z,{r:.02,rough:.35,metal:.5}); if (CAR_LOW) return;
    [[-.34,.34],[-.10,.34],[.14,.34],[.36,.34],[-.34,.10]].forEach(([a,b],i)=>{ disc(.088,0x14181a,x+a,y+b,z+.024,q); disc(.066,i%2?0xe2e4de:0xd9d5c2,x+a,y+b,z+.030,q); });
    [[-.28,-.22],[.06,-.22],[.34,-.10]].forEach(([a,b],i)=>{ pipe(L,[x+a,y+b,q*z],[x+a,y+b-.02,q*(z+.16)],i===2?.05:.072,0xb9bdb8,{metal:.6,rough:.25}); pipe(L,[x+a,y+b-.02,q*(z+.15)],[x+a,y+b-.02,q*(z+.19)],i===2?.06:.085,i?0xa8321f:0x2f5f9a,{rough:.4}); });
    [.02,.14,.26].forEach((a,i)=>{ pipe(L,[x+a,y+.08,q*z],[x+a,y+.08,q*(z+.07)],.012,0xb9bdb8); pad(L,.05,.05,.03,[0xa8321f,0x2f5f9a,0xd9a24a][i],x+a,y+.08,q*(z+.08),{r:.01}); }); });
}
/** 捲起來的水帶 */
const hoseRoll=(L,x,y,z)=>{ if (CAR_LOW) return; [.19,.11].forEach(r=>carPut(L,geo('hose'+r,()=>new THREE.TorusGeometry(r,.038,5,14)),0xb9a67a,{rough:.95,at:[x,y,z]})); };
/** 車身外側的小燈：大車才有 */
const sideLamps=(L,xs,y,z,c=BLINK)=>{ if (!CAR_LOW) xs.forEach(x=>[-1,1].forEach(q=>pad(L,.10,.045,.03,c,x,y,q*z,{r:.012,rough:.25,emissive:0x2a1404}))); };
/** 一疊截面接成一塊有弧度的殼：[x, y, 左右半寬, 厚度的一半, 厚度朝哪個方向（0 往前，π/2 往上）]。機車的面板、坐墊、土除都是這樣來的 */
function hull(L,S,c,o={}){
  const K=CAR_LOW?6:10, e=o.e||.7, pw=(v,p)=>Math.sign(v)*Math.abs(v)**p;
  return carPut(L,geo('hull'+K+S.join('|'),()=>{ const P=[], I=[], n=S.length, ring=(s,k)=>{ const a=k/K*Math.PI*2, w=pw(Math.cos(a),e)*s[2], t=pw(Math.sin(a),e)*s[3], d=s[4]||0; P.push(s[0]+Math.cos(d)*t,s[1]+Math.sin(d)*t,w); };
    S.forEach(s=>{ for (let k=0;k<K;k++) ring(s,k); }); for (let i=0;i<n-1;i++) for (let k=0;k<K;k++){ const a=i*K+k, b=i*K+(k+1)%K; I.push(a,b,a+K,b,b+K,a+K); }
    [0,n-1].forEach(i=>{ const m=P.length/3; P.push(S[i][0],S[i][1],0); for (let k=0;k<K;k++) I.push(...(i?[i*K+k,i*K+(k+1)%K,m]:[i*K+(k+1)%K,i*K+k,m])); });
    // 截面往哪個方向疊，面的正反就不一樣：體積算出來是負的就整個翻過來
    let vol=0; for (let i=0;i<I.length;i+=3){ const [a,b,c]=[0,1,2].map(k=>P.slice(I[i+k]*3,I[i+k]*3+3)); vol+=a[0]*(b[1]*c[2]-b[2]*c[1])+a[1]*(b[2]*c[0]-b[0]*c[2])+a[2]*(b[0]*c[1]-b[1]*c[0]); } if (vol<0) I.reverse();
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(P.length/3*2,2)); g.setIndex(I); g.computeVertexNormals();
    return g; }),c,{rough:.4,...o,at:o.at});
}
/* 機車：前擋板往上收、車頭圓、坐墊前低後高，兩邊都看得到輪圈 */
function scooterBody(L,c,o={}){
  const P={rough:o.dusty?.6:.26}, from=L.length, H=Math.PI/2, arc=(k,r=.285)=>[.64+Math.cos(k)*r,.25+Math.sin(k)*r];
  shell(L,c,{top:[[.12,.50],[.02,.62],[-.22,.70],[-.52,.73],[-.78,.70],[-.90,.60]],half:.165,low:.36,r:.08,lean:0,nose:[.2,.3],tail:[.4,.5],arch:[[-.58,.25,.27]],n:CAR_LOW?7:10,mat:P});
  hull(L,[[-.02,.745,.07,.025,H],[-.13,.775,.125,.045,H],[-.40,.775,.140,.045,H],[-.50,.805,.150,.050,H],[-.80,.820,.140,.050,H],[-.93,.800,.08,.030,H]],0x1a1e20,{rough:.75});
  hull(L,[[.50,.34,.10,.02],[.54,.44,.17,.035],[.515,.64,.205,.045],[.465,.84,.185,.045],[.43,.96,.12,.04]],c,P); hull(L,[[.43,.95,.09,.06],[.45,1.00,.155,.085],[.435,1.07,.165,.085],[.40,1.12,.11,.055]],c,P);
  hull(L,[2.5,2.1,1.6,1.1,.75].map((k,i)=>[...arc(k),[.045,.062,.066,.062,.035][i],.014,k]),c,P); pad(L,.46,.07,.30,shadeHex(c,.75),.28,.37,0,{rough:.8,r:.03});
  lens(L,0xd2d4ca,.525,1.03,0,.035,.050,.095,{rough:.08}); lens(L,0x8a1e1a,-.90,.66,0,.035,.040,.10,{emissive:0x2a0605}); [-1,1].forEach(q=>{ lens(L,BLINK,.50,.90,q*.135,.03,.022,.045); lens(L,BLINK,-.885,.66,q*.125,.03,.03,.03); });
  pipe(L,[.38,1.09,-.30],[.38,1.09,.30],.017,0x15191a); [-1,1].forEach(q=>{ pipe(L,[.38,1.09,q*.21],[.38,1.09,q*.32],.024,0x0e1112,DULL); pipe(L,[.40,1.09,q*.18],[.38,1.24,q*.26],.008,0x15191a); lens(L,0x15191a,.385,1.28,q*.27,.018,.050,.075); pipe(L,[.52,.56,q*.085],[.64,.26,q*.085],.018,0x4b5254); pipe(L,[-.66,.80,q*.15],[-1.00,.86,q*.12],.013,0x8d979a); });
  pipe(L,[-1.00,.86,-.12],[-1.00,.86,.12],.013,0x8d979a); pipe(L,[-.16,.27,.16],[-.60,.33,.17],.022,0x6c7477); pipe(L,[-.56,.32,.17],[-.92,.38,.18],.045,0x565e60); pad(L,.02,.13,.20,0xd6d8d0,-.95,.50,0,{r:.008});
  [.64,-.58].forEach(x=>{ wheel(L,x,.25,.001,.11); const m=carPut(L,L[L.length-(CAR_LOW?1:6)].geometry,0x858d90,{rough:.35,metal:.45,at:[x,.25,-.001],rot:[-H,0,0]}); m.userData.spin=[x,.25]; });
  if (o.box){ pad(L,.44,.38,.44,o.box,-.84,1.08,0,{r:.05,rough:.7}); pad(L,.46,.05,.46,shadeHex(o.box,.7),-.84,1.27,0,{r:.02,rough:.7}); pad(L,.01,.12,.30,0xd9d5c2,-1.065,1.08,0,{r:.004,rough:.5}); }
  if (o.at) for (let i=from;i<L.length;i++) L[i].position.add(new THREE.Vector3(...o.at));
}
