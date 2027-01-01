"use strict";
/* 還開著 STILL OPEN — 街上的車：車身是曲面，不是方塊疊起來的
   一台車＝幾段「車殼」（沿著車長一個截面一個截面接起來，輪拱直接挖在下緣）＋貼著車殼長的窗戶、飾條、門縫＋圓角的零件。
   車頭朝 +x，輪子著地在 y=0。全部烘成一個網格，一台車只畫一次。只管畫面。 */

const carPut=(L,g,c,o={})=>{ const m=new THREE.Mesh(g,stdMat(c,o.rough==null?.34:o.rough,o.metal||0,o.emissive||0,o.ei)); if (o.at) m.position.set(...o.at); if (o.rot) m.rotation.set(...o.rot); if (o.sc) m.scale.set(...o.sc); L.push(m); return m; };
/* 停在遠處的、一整排的，用簡化的版本：零件少切幾刀，輪圈不挖孔 */
let CAR_LOW=false;
const GLASS=0x12191d, TRIM=0x1b2022, DULL={rough:.8}, GLOSS={rough:.12,metal:.1};

/** 圓角的方塊：每個面三格，邊上那一圈的法線朝外斜，看起來就是圓的 */
const roundGeo=(w,h,d,r)=>geo(`R${w}|${h}|${d}|${r}`,()=>{
  const g=new THREE.BoxGeometry(w,h,d,3,3,3), P=g.attributes.position, N=g.attributes.normal, H=[w/2,h/2,d/2], v=new THREE.Vector3();
  const snap=(a,i)=>{ const s=Math.sign(a), q=Math.abs(a)>H[i]*.5; return [s*(H[i]-r),q]; };
  for (let k=0;k<P.count;k++){ const p=[P.getX(k),P.getY(k),P.getZ(k)], n=[N.getX(k),N.getY(k),N.getZ(k)], f=n.findIndex(a=>Math.abs(a)>.5), c=p.map((a,i)=>snap(a,i)[0]);
    v.set(...p.map((a,i)=>i===f?n[i]:Math.abs(a)>H[i]-1e-4?Math.sign(a):0)).normalize(); P.setXYZ(k,...c.map((a,i)=>a+v.getComponent(i)*r)); N.setXYZ(k,v.x,v.y,v.z); }
  return g; });
/* 薄的板子（不到 6 公分、圓角不到 2 公分）圓角看不出來，直接用方塊 */
const pad=(L,w,h,d,c,x,y,z,o={})=>carPut(L,(CAR_LOW&&Math.min(w,h,d)<.2)||(Math.min(w,h,d)<=.06&&(o.r||.05)<=.02)?geo(`B${w}|${h}|${d}`,()=>new THREE.BoxGeometry(w,h,d)):roundGeo(w,h,d,Math.min(o.r||.05,w*.45,h*.45,d*.45)),c,{rough:.5,...o,at:[x,y,z]});
const lens=(L,c,x,y,z,sx,sy,sz,o)=>carPut(L,geo('lens'+CAR_LOW,()=>new THREE.SphereGeometry(1,CAR_LOW?6:9,CAR_LOW?3:6)),c,{rough:.15,...o,at:[x,y,z],sc:[sx,sy,sz]});
/** 兩點之間的一根管子 */
const pipe=(L,a,b,r,c,o)=>{ const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), d=B.clone().sub(A), m=carPut(L,geo('pipe'+r+CAR_LOW,()=>new THREE.CylinderGeometry(r,r,1,CAR_LOW||r<.02?4:6,1,r<.03)),c,{rough:.45,metal:.3,...o}); m.scale.y=d.length(); m.position.copy(A.add(B).multiplyScalar(.5)); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()); return m; };

/** 輪子：胎肩是圓的，輪圈凹進去，五個孔 */
function wheel(L,x,r,z,w,rim=0x858d90){ const from=L.length;
  const q=Math.sign(z)||1, h=w/2, rot=[q*Math.PI/2,0,0], V=(a,b)=>new THREE.Vector2(a,b);
  carPut(L,geo(`tyre${r}|${w}${CAR_LOW}`,()=>new THREE.LatheGeometry([V(.001,-h*.7),V(r*.9,-h),V(r,-h*.55),V(r,h*.55),V(r*.9,h),V(r*.62,h*.95)],CAR_LOW?12:18)),0x101314,{rough:.95,at:[x,r,z],rot});
  carPut(L,geo(`rim${r}|${w}${CAR_LOW}`,()=>new THREE.LatheGeometry(CAR_LOW?[V(r*.63,h*.95),V(r*.24,h*.72),V(.001,h*.9)]:[V(r*.64,h*.95),V(r*.55,h*.55),V(r*.24,h*.72),V(r*.16,h*.95),V(.001,h*.98)],CAR_LOW?10:16)),rim,{rough:.35,metal:.45,at:[x,r,z],rot});
  for (let i=0;i<(CAR_LOW?0:5);i++){ const a=i*1.2566; carPut(L,geo('hole'+r,()=>new THREE.CircleGeometry(r*.1,7)),0x0c0f10,{rough:.9,at:[x+Math.cos(a)*r*.4,r+Math.sin(a)*r*.4,z+q*h*.72],rot:[0,q>0?0:Math.PI,0]}); }
  for (let i=from;i<L.length;i++) L[i].userData.spin=[x,r];
}
const wheels=(L,xs,z,r,w=.22,rim)=>xs.forEach(x=>[-1,1].forEach(q=>wheel(L,x,r,q*z,w,rim)));

/** 車殼。top：上緣的輪廓 [x,y]，從車頭到車尾；half：半寬；low：下緣；arch：[x,y,半徑] 的輪拱；
    r：肩部圓角；lean：ly 以上每高一公尺往內收多少；nose/tail：車頭車尾從多遠開始收窄、收多少。回傳貼東西用的工具 */
function shell(L,c,o){
  const {top,half,low=.3,arch=[],r=.14,lean=0,ly=.8,nose=[.5,.16],tail=[.4,.12],rake=0,n=top.length*(CAR_LOW?2:3),raw}=o;
  const C=raw?top.map(([x,y])=>({x,y})):new THREE.CatmullRomCurve3(top.map(([x,y])=>new THREE.Vector3(x,y,0)),false,'catmullrom',.35).getPoints(n), A=C[0].x, Z=C[C.length-1].x;
  const st=C.map(p=>({x:p.x,y:p.y}));
  arch.forEach(([ax,,R])=>{ for (let k=0, K=CAR_LOW?6:10;k<=K;k++){ const x=ax+R*Math.cos(k/K*Math.PI), i=st.findIndex((s,j)=>j&&s.x<=x&&st[j-1].x>x); if (i>0){ const a=st[i-1], b=st[i], w=a.x-b.x, f=(a.x-x)/w; if (f*w>.004&&(1-f)*w>.004) st.splice(i,0,{x,y:a.y+(b.y-a.y)*f}); } } });
  const ease=(d,[len,k])=>{ const t=Math.max(0,1-d/len); return 1-k*t*t; };
  const wide=x=>half*ease(A-x,nose)*ease(x-Z,tail), side=(x,y)=>wide(x)-lean*Math.max(0,y-ly)-.10*Math.pow(Math.max(0,ly-y),2);
  const floor=x=>arch.reduce((m,[ax,ay,R])=>Math.abs(x-ax)<R-1e-4?Math.max(m,ay+Math.sqrt(R*R-(x-ax)*(x-ax))):m,low), skew=y=>rake*Math.max(0,y-ly);
  const ring=s=>{ const b=Math.min(floor(s.x),s.y-.03), q=Math.min(r,(s.y-b)*.48,half*.6), y0=s.y-q, z0=side(s.x,y0), P=[[0,s.y+.012],[(z0-q)*.6,s.y+.006]];
    for (let k=0;k<4;k++){ const a=k/3*Math.PI/2; P.push([z0-q+q*Math.sin(a),y0+q*Math.cos(a)]); }
    for (let k=1;k<4;k++){ const y=y0+(b-y0)*k/3; P.push([side(s.x,y),y]); } return P; };
  const R=st.map(ring), M=R[0].length, pos=[], idx=[], W=2*M-1, grid=(f,nu,nv,flip)=>{ const p=[], ix=[]; for (let i=0;i<=nu;i++) for (let j=0;j<=nv;j++) p.push(...f(i/nu,j/nv)); for (let i=0;i<nu;i++) for (let j=0;j<nv;j++){ const a=i*(nv+1)+j, b=a+nv+1; ix.push(...(flip?[a,a+1,b,b,a+1,b+1]:[a,b,a+1,b,b+1,a+1])); }
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  st.forEach((s,i)=>{ for (let j=0;j<W;j++){ const k=Math.abs(j-M+1), [z,y]=R[i][k]; pos.push(s.x+skew(y),y,j<M-1?-z:z); } });
  for (let i=0;i<st.length-1;i++) for (let j=0;j<W-1;j++){ const a=i*W+j, b=a+W; idx.push(a,b,a+1,b,b+1,a+1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3)); g.setIndex(idx); g.computeVertexNormals(); const mat=o.mat||{}; carPut(L,g,c,mat);
  // 前後兩面
  [0,st.length-1].forEach((i,e)=>{ const p=[], ix=[], s=st[i], my=(s.y+R[i][M-1][1])/2; p.push(s.x+skew(my),my,0); for (let j=0;j<W;j++) p.push(...pos.slice((i*W+j)*3,(i*W+j)*3+3)); for (let j=1;j<=W;j++){ const k=j%W+1; ix.push(...(e?[0,k,j]:[0,j,k])); }
    const f=new THREE.BufferGeometry(); f.setAttribute('position',new THREE.BufferAttribute(new Float32Array(p),3)); f.setIndex(ix); f.computeVertexNormals(); carPut(L,f,c,mat); });
  const at=(x,t)=>{ let i=1; while (i<st.length-1&&st[i].x>x) i++; const a=st[i-1], b=st[i], f=Math.max(0,Math.min(1,(a.x-x)/((a.x-b.x)||1))), j=Math.min(M-2,Math.floor(t)), u=t-j, P=(Q,k)=>Q[j][k]+(Q[j+1][k]-Q[j][k])*u; return [P(R[i-1],0)+(P(R[i],0)-P(R[i-1],0))*f, P(R[i-1],1)+(P(R[i],1)-P(R[i-1],1))*f]; };
  return {
    side, skew,
    /** 貼在側面的一片：從 x0 到 x1、從 y0 到 y1，兩邊都貼。x 可以給 [下緣, 上緣]（斜的窗框）。pick 只貼一邊 */
    patch(x0,x1,y0,y1,col,m,out=.008,pick){ const X=(a,v)=>Array.isArray(a)?a[0]+(a[1]-a[0])*v:a; [-1,1].forEach(q=>{ if (!pick||pick===q) carPut(L,grid((u,v)=>{ const x=X(x1,v)+(X(x0,v)-X(x1,v))*u, y=y0+(y1-y0)*v; return [x+skew(y),y,q*(side(x,y)+out)]; },Math.max(1,Math.min(12,Math.round(Math.abs(X(x1,0)-X(x0,0))/.3))),y1-y0>.3?2:1,q<0),col,m); }); },
    /** 沿著截面貼的一片：t 是 0 車頂正中、2 到 5 肩部、8 下緣。兩邊都貼；t0 是 0 就連成一整片 */
    band(x0,x1,t0,t1,col,m,out=.010){ const nx=Math.max(2,Math.min(12,Math.round(Math.abs(x1-x0)/.14))), nt=Math.max(1,Math.ceil(t1-t0)); [-1,1].forEach(q=>carPut(L,grid((u,v)=>{ const x=x1+(x0-x1)*u, t=t1+(t0-t1)*v, [z,y]=at(x,t), k=Math.min(1,t/3); return [x+skew(y),y+out*(1-k*.6),q*(z+out*k)]; },nx,nt,q<0),col,m)); } };
}
/** 圓角箱型的車殼：客車、廂型車、車頭。front：車頭上半往後斜多少 */
const slab=(L,c,a,z,low,hi,half,o={})=>{ const e=o.e||.16, f=o.f||e; return shell(L,c,{raw:1,top:[[a,hi-f*.9],[a-f*.12,hi-f*.5],[a-f*.4,hi-f*.18],[a-f,hi],[(a+z)/2,hi+.01],[z+e,hi],[z+e*.4,hi-e*.18],[z+e*.1,hi-e*.5],[z,hi-e*.9]],half,low,r:o.r||.14,nose:[f,.13],tail:[e,.10],...o}); };

/* ---------- 共用的零件 ---------- */
const mirrors=(L,x,y,z,c=TRIM,h=.13)=>[-1,1].forEach(q=>{ pipe(L,[x,y-.06,q*(z-.05)],[x+.02,y,q*(z+.06)],.016,TRIM); pad(L,.08,h,.17,c,x+.02,y,q*(z+.11),{r:.035}); });
const plate=(L,x,y)=>{ pad(L,.02,.13,.36,0xd6d8d0,x,y,0,{r:.01}); };
const beacon=(L,x,y,w,c,e)=>{ pad(L,.24,.05,w+.06,TRIM,x,y-.06,0,{r:.02}); pad(L,.20,.11,w,c,x,y+.01,0,{r:.045,rough:.2,emissive:e,ei:.8}); };
const belly=(L,x,w,y,h,d)=>pad(L,w,h,d,0x111516,x,y,0,{r:.04,rough:.95});

/* 轎車：車身一殼、座艙一殼（整個是玻璃），再把車頂、窗柱貼回車身的顏色 */
function sedan(L,c=0x5d6f7c,o={}){
  const P={rough:o.dusty?.62:.24,metal:.12};
  const B=shell(L,c,{top:[[2.14,.44],[2.17,.58],[2.08,.70],[1.72,.79],[1.1,.865],[.5,.90],[-.6,.925],[-1.45,.94],[-1.95,.925],[-2.13,.84],[-2.17,.64],[-2.13,.46]],half:.865,low:.27,arch:[[1.32,.30,.385],[-1.30,.30,.385]],r:.13,lean:.18,ly:.66,nose:[.75,.24],tail:[.6,.17],mat:P});
  const K=shell(L,GLASS,{top:[[1.02,.88],[.66,1.12],[.26,1.345],[-.10,1.43],[-.62,1.445],[-1.02,1.38],[-1.36,1.19],[-1.70,.93]],half:.79,low:.84,r:.10,lean:.36,ly:.90,nose:[.5,.10],tail:[.5,.10],mat:GLOSS});
  K.band(.22,-1.04,0,4.6,c,P,.014); K.band(.94,.22,2.6,5.2,c,P,.012); K.band(-1.04,-1.62,2.2,5.6,c,P,.012);                                        // 車頂、前後窗柱
  K.patch([-.24,-.28],[-.34,-.36],.90,1.33,TRIM,P,.010); K.patch([-1.06,-.98],[-1.60,-1.16],.92,1.30,c,P,.012);                                       // 中柱、後柱
  [.74,-.30].forEach(x=>B.patch(x,x-.012,.36,.90,0x14181a,DULL,.003)); B.patch(-1.0,-1.012,.66,.90,0x14181a,DULL,.003); B.patch(.84,-.94,.50,.525,0x14181a,DULL,.006);
  [.0,-.86].forEach(x=>B.patch(x,x-.16,.765,.795,TRIM,{rough:.3},.022)); mirrors(L,.66,.98,.83,c);
  eyes(L,2.045,.655,.60); tails(L,-2.135,.745,.56); pad(L,.08,.13,.72,0x0e1213,2.155,.60,0,{r:.03}); pad(L,.10,.10,1.30,TRIM,2.12,.38,0,{r:.045}); pad(L,.10,.12,1.36,TRIM,-2.12,.40,0,{r:.05}); plate(L,2.185,.48); plate(L,-2.18,.62);
  civBits(L,B,{fog:true,a:2.14,f:1.0,belt:.90,z:-2.13,low:.27,half:.865,ant:[-1.0,1.40]});
  belly(L,0,3.9,.34,.22,1.36); wheels(L,[1.32,-1.30],.765,.315,.21);
  return {B,K};
}
/* 廂型車：救護車、白色廂型車 */
function vanBody(L,c,o={}){
  const P={rough:.3,metal:.05}, B=shell(L,c,{top:[[2.50,.52],[2.54,.72],[2.44,.96],[2.05,1.10],[1.78,1.22],[1.30,1.92],[1.08,2.16],[.72,2.28],[-.6,2.32],[-2.05,2.31],[-2.34,2.22],[-2.44,1.95],[-2.45,.6]],half:.985,low:.33,arch:[[1.66,.38,.47],[-1.58,.38,.47]],r:.15,lean:.10,ly:1.1,nose:[.8,.17],tail:[.3,.06],n:42,mat:P});
  B.band(1.74,1.24,0,2.5,GLASS,GLOSS,.014); B.patch([1.52,1.16],[.74,.74],1.24,1.86,GLASS,GLOSS);                                                     // 擋風玻璃、前門窗
  [.66,-.42].forEach(x=>B.patch(x,x-.014,.44,2.0,0x3a4244,DULL,.004)); B.patch(.60,.44,1.08,1.11,TRIM,DULL,.02); B.patch(-.24,-.40,1.08,1.11,TRIM,DULL,.02); B.patch(-.46,-2.2,1.20,1.215,0x3a4244,DULL,.006);
  eyes(L,2.465,.86,.68,.10,.16,.30); tails(L,-2.44,1.02,.84,.17,.06); pad(L,.06,.14,.8,0x12171a,2.535,.80,0,{r:.03}); pad(L,.14,.20,1.66,TRIM,2.48,.46,0,{r:.06}); pad(L,.14,.14,1.84,TRIM,-2.45,.44,0,{r:.05}); plate(L,2.56,.50); plate(L,-2.53,.60);
  pad(L,.02,.52,1.5,GLASS,-2.452,1.74,0,{...GLOSS,r:.01}); pad(L,.03,1.6,.02,0x3a4244,-2.455,1.3,0,{r:.005}); mirrors(L,1.42,1.36,1.0,TRIM,.26);
  belly(L,0,4.6,.42,.26,1.5); wheels(L,[1.66,-1.58],.86,.38,.24); return B;
}
/* 卡車的車頭：平頭，擋風玻璃往後斜一點 */
function cabBody(L,c,a,o={}){
  const hi=o.hi||2.62, len=o.len||1.75, P={rough:o.matt?.82:.3,metal:.05}, B=slab(L,c,a,a-len,o.low||.62,hi,o.half||1.12,{f:.30,e:.12,r:.13,rake:-.16,ly:1.5,lean:.05,arch:o.arch||[],mat:P});
  const y0=hi-.98, y1=hi-.30; pad(L,.03,y1-y0,1.84,GLASS,a-.16*((y0+y1)/2-1.5)+.005,(y0+y1)/2,0,{...GLOSS,r:.012,rot:[0,0,.158]}); B.patch(a-.34,a-len+.34,y0,y1-.02,GLASS,GLOSS); [a-.26,a-len+.24].forEach(x=>B.patch(x,x-.014,(o.low||.62)+.1,y1+.06,0x15191a,DULL,.004)); B.patch(a-len+.46,a-len+.30,y0-.16,y0-.12,TRIM,DULL,.022);
  eyes(L,a-.01,(o.low||.62)+.44,(o.half||1.12)*.76,.085,.15,.14); pad(L,.05,.26,1.2,0x101416,a+.01,1.14,0,{r:.02}); pad(L,.16,.26,2.2,o.bump||TRIM,a+.02,.70,0,{r:.06}); plate(L,a+.11,.70); mirrors(L,a-.12,y0+.34,1.12,TRIM,.40);
  [-1,1].forEach(q=>pipe(L,[a+.03,y0+.03,q*.10],[a-.05,y0+.42,q*.62],.012,0x0a0d0e)); return B;
}
/* 機車：龍頭、前擋板、踏板、坐墊下面一殼 */
function scooterBody(L,c,o={}){
  const P={rough:o.dusty?.6:.26}; if (o.at==null) o.at=[0,0,0]; const from=L.length;
  shell(L,c,{top:[[.12,.50],[.02,.62],[-.22,.70],[-.52,.73],[-.78,.70],[-.90,.60]],half:.165,low:.36,r:.08,lean:0,nose:[.2,.3],tail:[.4,.5],arch:[[-.58,.25,.27]],n:CAR_LOW?7:10,mat:P});
  pad(L,.72,.09,.27,0x1a1e20,-.42,.765,0,{r:.04,rough:.75}); pad(L,.46,.08,.30,c,.26,.37,0,{...P,r:.035}); pad(L,.10,.62,.40,c,.485,.70,0,{...P,r:.045,rot:[0,0,.22]}); pad(L,.16,.17,.34,c,.43,1.01,0,{...P,r:.07});
  lens(L,0xd2d4ca,.515,1.01,0,.035,.055,.10,{rough:.08}); lens(L,0x8a1e1a,-.90,.64,0,.03,.045,.10,{emissive:0x2a0605}); pipe(L,[.40,1.06,-.33],[.40,1.06,.33],.017,0x15191a);
  [-1,1].forEach(q=>{ pipe(L,[.40,1.06,q*.20],[.38,1.22,q*.29],.008,0x15191a); pad(L,.025,.08,.13,0x15191a,.38,1.25,q*.30,{r:.012}); pipe(L,[.50,.56,q*.085],[.64,.26,q*.085],.018,0x4b5254); }); pad(L,.34,.05,.15,c,.64,.535,0,{...P,r:.022,rot:[0,0,-.1]});
  pipe(L,[-.16,.27,.16],[-.78,.34,.17],.035,0x6c7477); pad(L,.02,.13,.20,0xd6d8d0,-.94,.50,0,{r:.008}); [.64,-.58].forEach(x=>wheel(L,x,.25,.001,.11));
  if (o.box){ pad(L,.44,.38,.44,o.box,-.80,1.02,0,{r:.05,rough:.7}); pad(L,.46,.05,.46,shadeHex(o.box,.7),-.80,1.20,0,{r:.02,rough:.7}); }
  if (o.at.some(v=>v)) for (let i=from;i<L.length;i++) L[i].position.add(new THREE.Vector3(...o.at));
}

/** 車窗裡坐著的人：隔著深色玻璃，只看得到肩膀、臉和頭髮的輪廓 */
function seated(L,x,y,z,i){
  const k=.04; lens(L,[0x2c3b44,0x46342f,0x3a4232,0x3a3a44][i%4],x,y-.25,z,.20,.14,k,DULL); lens(L,0x6e5140,x,y,z*1.002,.082,.105,k,DULL); lens(L,[0x15120f,0x1c1713,0x4a4844][i%3],x-.012,y+.045,z*1.004,.092,.082,k,DULL); if (i%3===1) lens(L,0x8f9a9a,x+.05,y-.035,z*1.006,.045,.04,k,DULL);      // 有人戴口罩
}
/* ---------- 每一種車 ---------- */
const VEH={
  apc(b,L){ const c=0x3a4430, d=0x2c3325, P={rough:.86};                                       // 八輪甲車：裝甲本來就是平的板子，只把邊角磨圓
    const B=shell(L,c,{raw:1,top:[[3.52,1.16],[3.42,1.34],[2.10,1.86],[1.9,1.93],[-3.0,1.95],[-3.18,1.88],[-3.34,1.2]],half:1.34,low:.66,r:.06,lean:.42,ly:1.30,nose:[.9,.22],tail:[.2,.05],arch:[[2.35,.55,.66],[1.0,.55,.66],[-.85,.55,.66],[-2.2,.55,.66]],mat:P}); belly(L,0,6.2,.72,.5,1.9);
    B.patch(3.0,-3.2,1.27,1.31,d,P,.02); [1.5,.2,-1.1,-2.4].forEach(x=>B.patch(x,x-.03,1.34,1.80,d,P,.012)); B.patch(-1.3,-2.3,1.42,1.74,0x6a6248,DULL,.10); [-1,1].forEach(q=>{ lens(L,0xc8c8b8,3.34,1.30,q*.82,.06,.08,.08,DULL); pad(L,.30,.16,.05,0x10161a,2.32,1.86,q*.72,{r:.02,rough:.2}); for (let i=0;i<3;i++) pipe(L,[-2.75+i*.16,1.62,q*1.18],[-2.69+i*.16,1.86,q*1.14],.035,d,P); });
    shell(L,c,{raw:1,top:[[.42,2.12],[.28,2.36],[-.2,2.42],[-1.05,2.40],[-1.22,2.10]],half:.72,low:1.88,r:.10,lean:.35,ly:1.95,nose:[.5,.35],tail:[.5,.3],mat:P}); pipe(L,[.3,2.22,0],[2.0,2.28,0],.045,0x1c211b); pipe(L,[1.75,2.27,0],[2.05,2.28,0],.065,0x1c211b); carPut(L,geo('hatch',()=>new THREE.CylinderGeometry(.30,.33,.14,14)),d,{...P,at:[-.55,2.47,.2]}); pad(L,.34,.20,.20,d,-.1,2.52,-.3,{r:.05}); pipe(L,[-.1,2.55,-.3],[.55,2.60,-.3],.025,0x1c211b); pipe(L,[-2.9,1.95,.9],[-3.05,3.3,.95],.012,0x1c211b);
    pad(L,1.0,.34,1.5,0x5a6350,-2.45,2.10,0,{r:.12,rough:.95}); armBits(L,c,{nose:[3.44,1.02,.72],lamp:[3.34,1.30,.82],cans:[-3.44,1.50,.62],tool:[.9,1.60,1.24],hatch:[[1.25,1.96,-.55],[1.25,1.96,.55]],cable:[1.9,-1.1,1.24,-1.37],smoke:[-.02,2.18,.60]}); pad(L,.05,.40,1.9,d,3.42,1.02,0,{...P,r:.02,rot:[0,0,-.30]});      // 下水用的擋浪板
    wheels(L,[2.35,1.0,-.85,-2.2],1.17,.55,.30,0x454e3c); },
  truck(b,L){ const c=0x3e4833, P={rough:.86}; pad(L,7.0,.24,1.1,0x1c2122,0,.86,0,{r:.04,rough:.95}); cabBody(L,c,3.72,{matt:1,len:1.85,hi:2.58,half:1.14,bump:c,arch:[[2.78,.52,.62]]});
    slab(L,shadeHex(c,.9),1.62,-3.55,1.08,1.66,1.17,{r:.04,e:.06,mat:P}).patch(1.5,-3.45,1.34,1.38,shadeHex(c,.7),DULL,.02);
    const T=[]; for (let i=0;i<=32;i++){ const x=1.58-i*5.06/32; T.push([x,2.90-.055*Math.abs(Math.sin(i/32*Math.PI*4))]); }                                 // 帆布：撐竿之間凹下去一點
    const V=shell(L,0x5d6450,{raw:1,top:T,half:1.16,low:1.58,r:.34,lean:.03,ly:1.7,nose:[.05,.01],tail:[.05,.01],mat:{rough:1}}); [.31,-.95,-2.22].forEach(x=>V.band(x+.04,x-.04,0,8,0x4a5140,{rough:1},.014)); pad(L,.03,1.05,1.7,0x191d18,-3.47,2.18,0,{r:.01,rough:1}); tails(L,-3.56,1.12,.92,.07,.10);
    [-1,1].forEach(q=>{ pad(L,.9,.42,.34,0x3b4334,.95,.82,q*.92,{r:.08,rough:.8}); pad(L,1.9,.05,.34,0x1c2122,-2.0,1.10,q*1.0,{r:.02}); }); wheels(L,[2.78,-1.42,-2.58],1.0,.52,.30,0x454e3c); if (!CAR_LOW){ wheel(L,1.34,.50,-1.06,.26,0x454e3c); L.slice(-7).forEach(m=>{ m.position.y+=.62; delete m.userData.spin; }); } armBits(L,c,{nose:[3.80,.60,.62],cans:[-3.66,1.30,-.56]}); sideLamps(L,[-.2,-3.2],1.16,1.19); pad(L,.05,.34,.95,OD.k,3.84,1.10,0,{r:.02}); if (!CAR_LOW) for (let i=0;i<6;i++) pad(L,.03,.30,.03,shadeHex(c,.8),3.87,1.10,-.38+i*.152,{r:.005}); },
  fire(b,L){ const c=0xa02a22, P={rough:.24}; pad(L,7.2,.26,1.4,0x1c2122,0,.72,0,{r:.04}); cabBody(L,c,3.78,{len:2.15,hi:2.78,half:1.18,bump:0xb9bdb8,arch:[[2.66,.52,.62]]});
    const B=slab(L,c,1.58,-3.72,.66,2.72,1.18,{r:.07,e:.08,arch:[[-1.72,.52,.62],[-2.85,.52,.62]],mat:P}); [[1.42,.30],[.18,-.94],[-1.06,-2.18],[-2.30,-3.50]].forEach(([x,z],i)=>{ B.patch(x,z,i>1?1.34:.98,2.42,0xa3a9a6,{rough:.4,metal:.35},.012); for (let y=i>1?1.48:1.12;y<2.4;y+=.15) B.patch(x,z,y,y+.016,0x6e7674,DULL,.016); });
    B.patch(1.5,-3.6,2.50,2.60,0xd9d5c2,{rough:.4},.012); B.patch(1.5,-3.6,.76,.90,0xd6b92e,{rough:.35},.012); if (!CAR_LOW) for (let i=0;i<15;i++) B.patch([1.44-i*.34,1.56-i*.34],[1.30-i*.34,1.42-i*.34],.76,.90,0xa02a22,{rough:.3},.017);      // 斜紋
    pumpPanel(L,.66,1.58,1.20); hoseRoll(L,-.38,1.30,1.25); hoseRoll(L,-.38,1.30,-1.25); sideLamps(L,[1.2,-.6,-2.3,-3.5],2.66,1.17,0x8a2620); [-1,1].forEach(q=>pad(L,1.5,.05,.20,0x8d979a,.65,.62,q*1.20,{r:.015,metal:.4})); if (!CAR_LOW) [-.5,.5].forEach(z=>pipe(L,[-3.80,.9,z],[-3.80,2.9,z],.022,0xb4bab8));
    pad(L,.04,1.5,1.9,0xa3a9a6,-3.73,1.7,0,{rough:.4,metal:.3,r:.015}); tails(L,-3.74,.92,.95,.08,.12); beacon(L,2.86,2.90,1.7,0x8a2620,0x7a1712);
    [.22,.62].forEach(z=>pipe(L,[1.4,2.98,z],[-3.5,2.98,z],.035,0xb4bab8)); for (let i=0;i<11;i++) pipe(L,[1.2-i*.44,2.98,.22],[1.2-i*.44,2.98,.62],.018,0xb4bab8); carPut(L,geo('reel',()=>new THREE.CylinderGeometry(.24,.24,.5,14)),0x6a5a42,{rough:.9,at:[.6,2.94,-.55],rot:[Math.PI/2,0,0]}); wheels(L,[2.66,-1.72,-2.85],1.02,.52,.30,0xa8aeb0); },
  amb(b,L){ const r=0xb0352c, B=vanBody(L,0xa4aba9); B.patch(1.95,-2.20,.90,1.05,r,{rough:.35},.014); B.patch(.5,-2.20,1.19,1.225,r,{rough:.35},.014); B.patch(-.56,-2.1,1.50,1.94,0x1c2529,GLOSS,.008);
    B.patch(.36,-.06,1.55,1.67,r,{rough:.35},.012); B.patch(.21,.09,1.40,1.82,r,{rough:.35},.013); pad(L,.44,.02,.13,r,2.10,1.095,0,{r:.005,rough:.35,rot:[0,0,-.35]}); pad(L,.13,.02,.44,r,2.10,1.097,0,{r:.005,rough:.35,rot:[0,0,-.35]}); pad(L,.03,.07,.94,r,2.515,.935,0,{r:.01,rough:.35}); [-1,1].forEach(q=>pad(L,.02,.15,.78,r,-2.462,1.0,q*.44,{r:.005,rough:.35})); beacon(L,.72,2.42,1.45,0x8a2620,0x9a1a14); pad(L,.16,.08,1.0,0x8a2620,-2.25,2.36,0,{r:.03,emissive:0x5a100c}); pad(L,.8,.16,.9,0xb4bab8,-1.1,2.38,0,{r:.07}); },
  car(b,L,c,o){ sedan(L,c,o); },
  taxi(b,L){ sedan(L,0xc09a2c); pad(L,.20,.14,.48,0xe6dfc0,-.24,1.53,0,{r:.06,emissive:0x3a3420}); },
  carload(b,L){ sedan(L,0x7a5a50); [-.72,.10].forEach(x=>pipe(L,[x,1.49,-.62],[x,1.49,.62],.02,TRIM)); pad(L,1.35,.22,1.14,0xa9aeb0,-.34,1.62,0,{r:.10,rough:.95}); pad(L,.9,.28,.62,0x6a5a42,-.44,1.86,.2,{r:.05,rough:.85}); pad(L,.46,.40,.42,0x3c5a6a,.05,1.90,-.34,{r:.12,rough:.9});      // 行李、棉被、腳踏車，用繩子綁著
    const w=[[-.98,2.34],[-.02,2.34]]; w.forEach(([x,y])=>carPut(L,geo('bikeT',()=>new THREE.TorusGeometry(.31,.018,5,18)),0x14181a,{rough:.9,at:[x,y,.06]})); pipe(L,[-.98,2.34,.06],[-.62,2.62,.06],.016,0x7a3a34); pipe(L,[-.62,2.62,.06],[-.14,2.62,.06],.016,0x7a3a34); pipe(L,[-.52,2.32,.06],[-.14,2.62,.06],.016,0x7a3a34); pipe(L,[-.02,2.34,.06],[-.14,2.72,.06],.016,0x7a3a34);
    [-.72,.02].forEach(x=>[-1,1].forEach(q=>pipe(L,[x,1.47,q*.62],[x,2.0,q*.30],.008,0xc8b070))); },
  police(b,L){ const {B}=sedan(L,0xd2d6d4); B.patch(1.62,-1.80,.692,.775,0x2b4a86,{rough:.3},.014); beacon(L,-.22,1.55,1.05,0x26407a,0x2a3f9a); },
  van(b,L,o){ const c=0xb9beb9, d=o&&o.dusty, P={rough:d?.6:.3}; cabBody(L,c,2.30,{len:1.42,hi:2.02,half:.86,low:.42,arch:[[1.52,.34,.42]]}); pad(L,4.4,.18,1.2,0x1c2122,0,.56,0,{r:.04});                                                // 載菜的小貨車
    const B=slab(L,0x4f6f86,.82,-2.28,.62,1.18,.88,{r:.03,e:.05,arch:[[-1.42,.34,.42]],mat:P}); [.3,-.3,-.9,-1.5].forEach(x=>B.patch(x,x-.04,.84,1.12,0x3c5668,DULL,.018)); B.patch(.78,-2.2,1.10,1.15,0x3c5668,DULL,.02); tails(L,-2.29,.84,.72,.08,.07); plate(L,-2.30,.72);
    [[-1.9,-.42,0x6a8a58],[-1.15,-.42,0x8a7a5a],[-.4,-.42,0x6a8a58],[.3,-.42,0x94624a],[-1.9,.42,0x8a7a5a],[-1.15,.42,0x6a8a58],[-.4,.42,0x94624a],[.3,.42,0x6a8a58]].forEach(([x,z,k],i)=>{ pad(L,.66,.34,.72,[0x3c6a86,0x8a4a3a,0x4c7a5a][i%3],x,1.34,z,{r:.03,rough:.8}); [-.18,.02,.2].forEach((a,j)=>lens(L,shadeHex(k,.9+j*.12),x+a,1.53,z+(j%2?.15:-.14),.17,.11,.17,{rough:.95})); }); wheels(L,[1.52,-1.42],.76,.34,.22); },
  bus(b,L){ const c=0x3f7a86, P={rough:.24}, B=slab(L,c,4.86,-4.84,.42,3.04,1.22,{f:.26,e:.20,r:.20,lean:.04,ly:1.3,rake:-.05,arch:[[3.25,.5,.62],[-2.75,.5,.62]],mat:P});
    B.patch(4.4,-4.5,1.17,1.40,0xc8ccc6,{rough:.35},.008); B.patch(4.4,-4.5,1.42,1.46,0xd9a24a,{rough:.35},.009); B.patch(4.42,-4.5,1.56,2.58,GLASS,GLOSS,.008); for (let i=0;i<7;i++) B.patch(3.3-i*1.22,3.22-i*1.22,1.56,2.58,0x0a0e10,DULL,.013); B.patch(4.42,-4.5,2.20,2.225,0x0a0e10,DULL,.013);
    [[4.3,3.5],[.5,-.5]].forEach(([x,z])=>{ B.patch(x,z,.56,2.56,GLASS,GLOSS,.014,-1); [x,(x+z)/2+.02,z+.03].forEach(a=>B.patch(a,a-.035,.56,2.56,0x8d979a,DULL,.018,-1)); }); pad(L,.04,1.28,2.1,GLASS,4.83,1.98,0,{...GLOSS,r:.015,rot:[0,0,.05]}); pad(L,.05,.26,1.5,0xd9a24a,4.79,2.80,0,{r:.02,emissive:0xc07a20,ei:.6}); for (let i=0;i<7;i++) if (i%3) [-1,1].forEach(q=>seated(L,2.7-i*1.22+q*.08,1.95,q*1.19,i+(q>0?3:0)));
    eyes(L,4.83,.92,.86,.10,.17,.12); sideLamps(L,[4.2,2.1,-.2,-2.2,-4.2],.74,1.225); [-1,1].forEach(q=>pipe(L,[4.90,1.42,q*.12],[4.86,1.98,q*.72],.014,0x0a0d0e)); pad(L,.14,.30,2.3,TRIM,4.84,.56,0,{r:.07}); pad(L,.05,.9,1.8,GLASS,-4.865,2.2,0,{...GLOSS,r:.02}); tails(L,-4.84,1.1,1.0,.22,.07); plate(L,4.93,.60); mirrors(L,4.72,2.36,1.2,TRIM,.42); pad(L,2.4,.20,1.5,0xb4bab8,-1.2,3.12,0,{r:.09}); belly(L,0,9.0,.52,.3,2.0); wheels(L,[3.25,-2.75],1.06,.5,.28); },
  scooter(b,L,o){ scooterBody(L,0x8a3a30,{box:0x46604a,...o}); },
  garbage(b,L){ const c=0xc4a82e, P={rough:.3}; pad(L,7.0,.24,1.3,0x1c2122,0,.80,0,{r:.04}); cabBody(L,0xd0b83a,3.72,{len:1.8,hi:2.66,half:1.14,arch:[[2.72,.5,.60]]});
    const B=slab(L,c,1.66,-2.9,1.02,3.0,1.17,{r:.28,e:.10,mat:P}); [1.0,.1,-.8,-1.7,-2.5].forEach(x=>B.band(x+.05,x-.05,0,8,0x9a8426,P,.03)); B.patch(1.5,-2.75,1.50,1.86,0x3f7a4c,{rough:.4},.012);                                       // 桶身的肋條
    shell(L,0x9a8426,{raw:1,top:[[-2.85,2.94],[-3.1,2.96],[-3.5,2.55],[-3.98,1.72],[-4.0,1.2]],half:1.12,low:.86,r:.16,nose:[.05,.01],tail:[.1,.03],mat:P}); pad(L,.06,.72,1.7,0x14181a,-3.96,1.42,0,{r:.02,rough:.9,rot:[0,0,-.12]}); [-1,1].forEach(q=>pipe(L,[-2.9,2.75,q*1.19],[-3.75,1.5,q*1.17],.045,0x8d979a)); pad(L,.3,.06,2.1,TRIM,-4.1,.66,0,{r:.02}); tails(L,-4.02,1.02,.98,.08,.09);
    beacon(L,2.9,2.82,1.1,0xa8521c,0xb0561a); wheels(L,[2.72,-1.3,-2.42],1.02,.5,.28); },
  white(b,L){ const u=0x3c7fae, B=vanBody(L,0xb2b8b6); B.patch(-.56,-2.1,1.50,1.94,0x1c2529,GLOSS,.008); B.patch(.4,-2.2,.90,1.12,u,{rough:.35},.014); B.band(-.5,-1.5,0,1.4,u,{rough:.35},.012); },
  bike(b,L){ [.56,-.53].forEach(x=>{ carPut(L,geo('bikeW',()=>new THREE.TorusGeometry(.31,.02,6,22)),0x14181a,{rough:.9,at:[x,.33,0]}); for (let i=0;i<5;i++){ const a=i*Math.PI/5; pipe(L,[x-Math.cos(a)*.3,.33-Math.sin(a)*.3,0],[x+Math.cos(a)*.3,.33+Math.sin(a)*.3,0],.004,0x8d979a); } });
    const c=0x39464a, F=[[-.53,.33],[-.06,.30],[.42,.80],[-.20,.78]]; [[0,1],[1,2],[2,3],[3,0],[1,3]].forEach(([i,j])=>pipe(L,[...F[i],0],[...F[j],0],.017,c)); [-.05,.05].forEach(z=>pipe(L,[.43,.84,z*.5],[.56,.33,z],.012,c)); pipe(L,[.43,.84,0],[.40,1.02,0],.015,c); pipe(L,[.40,1.02,-.27],[.40,1.02,.27],.013,0x20262a); pipe(L,[-.20,.78,0],[-.23,.88,0],.014,c); pad(L,.25,.055,.15,0x15191a,-.24,.90,0,{r:.025}); carPut(L,geo('crank',()=>new THREE.CylinderGeometry(.085,.085,.02,14)),0x8d979a,{rough:.4,metal:.4,at:[-.06,.30,.05],rot:[Math.PI/2,0,0]});
    [-1,1].forEach(q=>pad(L,.10,.025,.08,0x15191a,-.06+q*.15,.30,q*.13,{r:.01})); pad(L,.30,.24,.36,0x7d8484,.66,.92,0,{r:.03,rough:.7}); pad(L,.36,.02,.14,c,-.52,.72,0,{r:.008}); },
};
/* 兩廂的民車：掀背、休旅、廂旅、皮卡，同一套畫法，只差尺寸。a 車頭、z 車尾；f0→f1 前擋、r1→r0 後擋 */
const TWO={
  hatch:{a:1.92,z:-1.86,hood:.84,belt:.92,roof:1.48,f0:1.02,f1:.24,r1:-1.30,r0:-1.80,low:.26,half:.84,ax:[1.22,-1.20],wr:.30,mid:[-.28]},
  suv:{a:2.22,z:-2.16,hood:1.00,belt:1.06,roof:1.70,f0:1.08,f1:.40,r1:-1.72,r0:-2.08,low:.36,half:.92,ax:[1.40,-1.34],wr:.37,mid:[-.22,-1.16],rail:1},
  mpv:{a:2.24,z:-2.28,hood:.98,belt:1.02,roof:1.78,f0:1.42,f1:.46,r1:-1.92,r0:-2.22,low:.30,half:.90,ax:[1.46,-1.42],wr:.33,mid:[-.12,-1.14]},
  pick:{a:2.52,z:-2.50,hood:1.02,belt:1.06,roof:1.74,f0:1.02,f1:.44,r1:-.46,r0:-.66,low:.42,half:.90,ax:[1.62,-1.56],wr:.39,mid:[],bed:1},
};
function twoBox(L,k,c,o={}){
  const s=TWO[k], {a,z,hood,belt,roof,f0,f1,r1,r0,low,half,ax,wr}=s, P={rough:o.dusty?.62:.26,metal:.12}, R=wr+.07, h=low+.03;
  const B=shell(L,c,{top:[[a-.04,low+.15],[a,low+.30],[a-.09,hood-.13],[a-.42,hood-.02],[f0+.1,belt-.01],[(f0+z)/2,belt+.025],[z+.28,belt+.03],[z+.05,belt-.09],[z,low+.36],[z+.05,low+.17]],half,low,arch:ax.map(x=>[x,wr-.01,R]),r:.12,lean:.16,ly:belt-.24,nose:[.7,.20],tail:[.45,.12],mat:P});
  const K=shell(L,GLASS,{top:[[f0+.06,belt-.02],[(f0+f1)/2+.05,(belt+roof)/2+.03],[f1,roof-.05],[f1-.32,roof],[Math.min(f1-.4,r1+.3),roof],[r1,roof-.05],[(r1+r0)/2-.04,(belt+roof)/2],[r0,belt]],half:half-.06,low:belt-.06,r:.10,lean:.28,ly:belt,nose:[.5,.08],tail:[.4,.06],mat:GLOSS});
  K.band(f1-.02,r1+.02,0,4.5,c,P,.014); K.band(f0-.04,f1,2.6,5.2,c,P,.012); K.band(r1,r0+.06,2.2,5.6,c,P,.024); K.patch([r1+.12,r1+.18],[r0+.04,r1-.02],belt+.02,roof-.10,c,P,.012); s.mid.forEach(x=>K.patch([x+.04,x+.02],[x-.05,x-.06],belt+.02,roof-.10,TRIM,P,.010));
  [f0-.26,...s.mid,(s.bed?-.62:null)].forEach(x=>{ if (x!=null){ B.patch(x,x-.012,h+.05,belt-.02,0x14181a,DULL,.004); } }); [f0-.9,...(s.bed?[]:[s.mid[0]-.55])].forEach(x=>B.patch(x,x-.16,belt-.15,belt-.12,TRIM,{rough:.3},.022)); mirrors(L,f0-.30,belt+.10,half-.03,c);
  if (k==='suv'||k==='pick'){ [[a-.5,ax[0]+R],[ax[0]-R,ax[1]+R],[ax[1]-R,z+.3]].forEach(([p,q])=>{ if (p-q>.05) B.patch(p,q,low+.01,low+.11,TRIM,DULL,.018); }); ax.forEach(x=>{ for (let q=-1;q<2;q+=2) carPut(L,geo('flare'+R,()=>new THREE.TorusGeometry(R+.01,.03,4,9,Math.PI)),TRIM,{rough:.9,at:[x,wr,q*(half-.03)]}); }); } if (s.rail) [-1,1].forEach(q=>pipe(L,[f1-.3,roof+.07,q*.56],[r1+.2,roof+.07,q*.56],.02,0x8d979a));
  if (s.bed){ pad(L,1.72,.02,1.44,0x15191b,-1.62,belt+.045,0,{r:.008,rough:.95}); [-.79,.79].forEach(q=>pad(L,1.84,.08,.10,c,-1.60,belt+.06,q,{...P,r:.03})); pad(L,.08,.10,1.60,c,z+.09,belt+.05,0,{...P,r:.03}); }
  eyes(L,a-.10,hood-.20,half*.70,.075,.18); tails(L,z+.022,belt-.17,half*.76,k==='hatch'?.10:.16,k==='hatch'?.14:.08); pad(L,.07,k==='hatch'?.10:.20,.8,0x0e1213,a-.02,low+.33,0,{r:.03}); pad(L,.10,.12,1.3,TRIM,a-.05,low+.10,0,{r:.05}); pad(L,.10,.14,1.4,TRIM,z+.03,low+.13,0,{r:.05}); plate(L,a+.02,low+.20); plate(L,z-.02,low+.34);
  civBits(L,B,{fog:!s.bed,a,f:f0,belt,z,low,half,ant:k==='hatch'?[r1,roof]:null});
  belly(L,(a+z)/2,a-z-.5,low+.06,.22,half*1.55); wheels(L,ax,half-.10,wr,.22); return {B,K,s};
}
Object.assign(VEH,{
  hatch(b,L,c=0x9a3a34,o){ twoBox(L,'hatch',c,o); }, suv(b,L,c=0x4a5a52,o){ twoBox(L,'suv',c,o); }, mpv(b,L,c=0xaeb2b0,o){ twoBox(L,'mpv',c,o); }, pickup(b,L,c=0x3d5668,o){ twoBox(L,'pick',c,o); },
  // 車頂綁著床墊、後面塞滿的休旅車
  suvload(b,L,c=0x6a5a52){ twoBox(L,'suv',c); pad(L,1.7,.20,1.2,0xc4bca8,-.60,1.90,0,{r:.08,rough:.95}); pad(L,.7,.3,.5,0x7a5a3a,-.2,2.14,.25,{r:.04,rough:.9}); pad(L,.6,.26,.46,0x3f5a78,-.95,2.12,-.2,{r:.1,rough:.9}); [-.1,-1.1].forEach(x=>[-1,1].forEach(q=>pipe(L,[x,1.74,q*.62],[x,2.02,q*.61],.012,0xc8b070))); },
  // 台電、自來水的工程車：斗臂收在車頂
  crane(b,L){ const c=0xd2d4cc, P={rough:.3}; pad(L,6.2,.22,1.3,0x1c2122,0,.78,0,{r:.04}); cabBody(L,c,3.25,{len:1.6,hi:2.45,half:1.05,arch:[[2.35,.45,.54]]}); const B=slab(L,0x3b6a8a,1.5,-3.1,.74,1.42,1.08,{r:.05,e:.06,arch:[[-1.75,.45,.54]],mat:P}); [[1.35,.35],[.2,-.95]].forEach(([x,z])=>B.patch(x,z,.92,1.32,0xa9b0ae,{rough:.4,metal:.3},.014));
    carPut(L,geo('turnt',()=>new THREE.CylinderGeometry(.34,.40,.34,14)),0xc08a24,{at:[-2.3,1.6,0]}); pipe(L,[-2.3,1.9,0],[2.5,2.72,0],.13,0xd29a2c); pipe(L,[-1.2,2.16,.22],[1.9,2.74,.22],.03,0x22282a); pad(L,.72,.80,.80,0xd6d8d0,2.7,2.98,0,{r:.08}); pad(L,.60,.06,.66,0x2a3032,2.7,3.37,0,{r:.02}); beacon(L,2.5,2.57,.6,0xa8521c,0xb0561a); wheels(L,[2.35,-1.75],.94,.45,.27); },
  // 特搜隊的器材車，後面拖一台挖土機太長，挖土機自己開
  digger(b,L){ const c=0xc08a24, P={rough:.5}; track(L,-1.35,1.35,.30,.95,.46,.72); pad(L,1.9,.34,1.5,0x2a2f30,0,.60,0,{r:.06}); const B=slab(L,c,.95,-1.75,.86,1.62,1.16,{r:.14,e:.18,mat:P}); B.patch(-.6,-1.5,1.05,1.40,0x22282a,DULL,.01); shell(L,GLASS,{raw:1,top:[[.95,1.60],[1.02,2.0],[.84,2.62],[.74,2.70],[-.28,2.70],[-.34,2.62],[-.36,1.6]],half:.50,low:1.5,r:.06,mat:GLOSS}).band(.72,-.30,0,4.2,c,P,.02);
    pipe(L,[.9,1.5,-.72],[2.5,3.05,-.72],.15,c); pipe(L,[2.5,3.05,-.72],[3.55,1.55,-.72],.12,c); pipe(L,[1.3,1.35,-.72],[1.95,2.45,-.72],.05,0xb4bab8); pipe(L,[2.1,3.0,-.72],[3.0,2.65,-.72],.045,0xb4bab8); pad(L,.62,.70,.85,0x3a3f40,3.42,1.15,-.72,{r:.14,rot:[0,0,.5]}); for (let i=0;i<4;i++) pad(L,.20,.06,.08,0x8d979a,3.15,.80,-1.02+i*.20,{r:.02,rot:[0,0,.9]}); },
});
/** 履帶：一片一片的履板繞一圈，裡面一排路輪 */
function track(L,x0,x1,r,z,w,top){
  const yb=.05, h=top-yb, R=h/2, a=x0+R, b=x1-R, len=(b-a)*2+Math.PI*2*R, n=Math.round(len/(CAR_LOW?.38:.23)), g=geo(`link${w}|${CAR_LOW}`,()=>new THREE.BoxGeometry(CAR_LOW?.34:.20,.055,w));
  [-1,1].forEach(q=>{ for (let i=0;i<n;i++){ let d=i/n*len, x,y,t; if (d<b-a){ x=a+d; y=yb; t=0; } else if ((d-=b-a)<Math.PI*R){ const u=d/R; x=b+Math.sin(u)*R; y=yb+R-Math.cos(u)*R; t=u; } else if ((d-=Math.PI*R)<b-a){ x=b-d; y=top-.03*Math.sin(d/(b-a)*Math.PI*3); t=Math.PI; } else { const u=(d-(b-a))/R; x=a-Math.sin(u)*R; y=yb+R+Math.cos(u)*R; t=Math.PI+u; }
      carPut(L,g,i%2?0x2b2c2a:0x35352f,{rough:.95,at:[x,y,q*z],rot:[0,0,t]}); }
    const m=Math.max(4,Math.round((b-a)/(r*2.15))); for (let i=0;i<=m;i++) roadWheel(L,a+(b-a)*i/m,r+.07,q*z,r,w*.86); [a-.02,b+.02].forEach(x=>roadWheel(L,x,yb+R,q*z,R*.82,w*.8)); });
}
/** 路輪：外面看得到的才做——胎面、輪盤、輪轂，各一圈；朝裡的那一面沒有 */
function roadWheel(L,x,y,z,r,w){ const q=Math.sign(z), h=w/2, V=(a,b)=>new THREE.Vector2(a,b), n=CAR_LOW?7:12, rot=[q*Math.PI/2,0,0], from=L.length;
  [['t',[V(r,-h),V(r,h*.9),V(r*.78,h)],0x1a1c1b],['d',[V(r*.79,h),V(r*.28,h*.72)],0x454b3c],['h',[V(r*.29,h*.7),V(.001,h*1.2)],0x2e332a]].forEach(([k,P,c])=>carPut(L,geo(`rw${k}${r.toFixed(3)}|${w.toFixed(3)}|${n}`,()=>new THREE.LatheGeometry(P,n)),c,{rough:.9,at:[x,y,z],rot}));
  if (!CAR_LOW) for (let i=0;i<5;i++){ const t=i*1.2566; carPut(L,geo('rwh'+r.toFixed(3),()=>new THREE.CircleGeometry(r*.10,5)),0x15181a,{rough:1,at:[x+Math.cos(t)*r*.5,y+Math.sin(t)*r*.5,z+q*h*.84],rot:[0,q>0?0:Math.PI,0]}); }
  for (let i=from;i<L.length;i++) L[i].userData.spin=[x,y]; }

/* ---------- 髒污和彈孔 ---------- */
const DUST=[.33,.29,.215];
/** 越靠近前線，蒙上的灰越厚、越暗，也越不反光。k：0 到 1。直接改頂點的顏色，不多一張貼圖 */
function grime(g,k){
  if (!k) return; const P=g.attributes.position.array, N=g.attributes.normal.array, C=g.attributes.color.array, F=g.attributes.surf.array, E=g.attributes.self.array;
  for (let i=0,n=P.length/3;i<n;i++){ const a=i*3, y=P[a+1], spot=.5+.5*Math.sin(P[a]*3.1+y*5.3+Math.sin(P[a+2]*4.7+P[a]*1.3)*2), up=Math.max(0,N[a+1]), low=Math.max(0,1-y/1.5), glass=F[i*2]<.2?.55:1, m=Math.min(.88,k*(.34+.55*low+.25*up)*(.65+.5*spot)*glass), d=1-.34*k;
    for (let j=0;j<3;j++){ C[a+j]=(C[a+j]+(DUST[j]*(.75+.3*spot)-C[a+j])*m)*d; E[a+j]*=1-.9*k; } F[i*2]+=(.95-F[i*2])*Math.min(1,k*1.25*glass); F[i*2+1]*=1-k*.7; }
}
/** 彈孔：從旁邊往車身打線，打到哪裡就留一個洞，洞口的漆掉了一圈 */
const _hr=new THREE.Raycaster();
function holes(L,mesh,n,seed){
  const g=mesh.geometry, R=mulberry(seed), bb=g.boundingBox||(g.computeBoundingBox(),g.boundingBox), z=new THREE.Vector3(0,0,1), side=mesh.material.side; mesh.material.side=THREE.FrontSide;
  const cx=bb.min.x+(.25+.5*R())*(bb.max.x-bb.min.x), cy=.75+R()*.5; let ok=0;
  for (let i=0;i<n*2&&ok<n;i++){ const q=i%4?1:-1, x=cx+(R()+R()-1)*1.1, y=cy+(R()+R()-1)*.55; _hr.set(new THREE.Vector3(x,y,q*4),new THREE.Vector3((R()-.5)*.3,0,-q).normalize()); const h=_hr.intersectObject(mesh)[0]; if (!h) continue; ok++;
    const r=.022+R()*.022; [[r*2.1,0x8a8a80,.005],[r,0x060707,.009]].forEach(([a,c,out])=>{ const m=carPut(L,geo('hole7|'+a.toFixed(3),()=>new THREE.CircleGeometry(a,7)),c,{rough:.8}); m.position.copy(h.point).addScaledVector(h.face.normal,out); m.quaternion.setFromUnitVectors(z,h.face.normal); m.rotateZ(R()*3); }); }
  mesh.material.side=side;
}
/** 烤漆和玻璃映著天：越亮面、看過去的角度越斜，映得越多。天的顏色由 lightStreet 給。輪子照開了多遠轉（spin 是軸心） */
const SHINE={value:new THREE.Color(0,0,0)};
function carShader(mat,camo){
  bakedShader(mat); const base=mat.onBeforeCompile, roll=mat.userData.roll={value:0}, stop=mat.userData.stop={value:0};
  mat.onBeforeCompile=sh=>{ base(sh); sh.uniforms.uSky=SHINE; sh.uniforms.uRoll=roll; sh.uniforms.uStop=stop; if (camo) camoShader(sh,true);
    sh.vertexShader='attribute vec3 spin;\nuniform float uRoll;\nvarying float vStop;\n'+sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n float sa=-uRoll*spin.z, ss=sin(sa), sc=cos(sa); objectNormal.xy=vec2(objectNormal.x*sc-objectNormal.y*ss,objectNormal.x*ss+objectNormal.y*sc);').replace('#include <begin_vertex>','#include <begin_vertex>\n vStop=step(spin.y,-.5);\n { vec2 sp=transformed.xy-spin.xy; transformed.xy=spin.xy+vec2(sp.x*sc-sp.y*ss,sp.x*ss+sp.y*sc); }');
    sh.fragmentShader='uniform vec3 uSky;\nuniform float uStop;\nvarying float vStop;\n'+sh.fragmentShader.replace('totalEmissiveRadiance+=vSelf;',`totalEmissiveRadiance+=vSelf+vec3(.95,.07,.04)*vStop*uStop;
    { vec3 cv=normalize(vViewPosition); float cu=(vec4(reflect(-cv,normal),0.)*viewMatrix).y, cf=pow(1.-clamp(dot(cv,normal),0.,1.),3.), cg=1.-smoothstep(.15,.7,vSurf.x);
      totalEmissiveRadiance+=uSky*cg*(.10+.75*cf)*mix(.18,1.,smoothstep(-.05,.40,cu)); }`); };
  mat.customProgramCacheKey=()=>camo?'baked-car-camo':'baked-car'; return mat;
}
/** 軸心寫進頂點；煞車燈記成 y=-1（沒有輪子的軸心在地底下）。沒有輪子的車也要有這個屬性：沒給的話，有的顯示卡會讀到亂數 */
function spinAttr(g,L){ const A=new Float32Array(g.attributes.position.count*3); let o=0; L.forEach(m=>{ const n=m.geometry.attributes.position.count, s=m.userData.brake?[0,-1]:m.userData.spin; if (s) for (let i=0;i<n;i++) A.set([s[0],s[1],s[1]<0?0:1/s[1]],(o+i)*3); o+=n; }); g.setAttribute('spin',new THREE.BufferAttribute(A,3)); return g; }
/** 車身上三色迷彩的底色（軍綠）：帆布、輪胎、皮卡不上 */
const CAMO_ON=[0x3a4430,0x37412d,0x3e4833], CAMO_CAR=/^(tank|ifv|apc|hmv|hamb|truck)/;
/** 蓋一台車。low 簡化；dirt 0 到 1；hit 幾個彈孔 */
function carBake(make,{low=false,dirt=0,hit=0,seed=1,camo=false}={}){
  const L=[]; CAR_LOW=low; make(L); const bake=()=>{ L.forEach(o=>o.updateMatrixWorld(true)); return spinAttr(bakeGeo(L,o=>o.matrixWorld,false,true),L); };
  const m=new THREE.Mesh(bake(),carShader(new THREE.MeshStandardMaterial({vertexColors:true}),camo)); if (hit){ holes(L,m,hit,seed); m.geometry.dispose(); m.geometry=bake(); } CAR_LOW=false;
  if (camo) m.geometry.setAttribute('camo',new THREE.BufferAttribute(camoMask(m.geometry.attributes.color.array,CAMO_ON,2),1));      // 要在蒙灰之前認顏色
  grime(m.geometry,dirt); m.castShadow=true; m.userData.nav=0; return m;
}
/** 停著的車：同一頭的合成一個網格，一次畫完。list：[x, 高, z, 轉多少, 怎麼蓋, 要不要簡化] */
function carLot(g,list,dirt=0){
  const all=[]; list.forEach(([x,y,z,ry,make,low])=>{ const l=[], t=new THREE.Group(); CAR_LOW=!!low; make(l); CAR_LOW=false; l.forEach(o=>{ delete o.userData.spin; t.add(o); }); t.position.set(UP.x+x,y,UP.z+z); t.rotation.y=ry; t.updateMatrixWorld(true); l.forEach(o=>blockAdd(blocksOf(g),_sb.setFromObject(o))); all.push(...l); });
  const m=new THREE.Mesh(spinAttr(bakeGeo(all,o=>o.matrixWorld,false,true),all),carShader(new THREE.MeshStandardMaterial({vertexColors:true}))); grime(m.geometry,dirt); m.castShadow=true; m.userData.nav=0; g.add(m);
}
