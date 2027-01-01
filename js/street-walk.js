"use strict";
/* 還開著 STILL OPEN — 街上的人怎麼走、車怎麼開
   人走人行道，過馬路走斑馬線，繞過電線桿、停著的車和路障；迎面遇到人各讓一邊，車來不及停就先在路邊等。
   車看前面：有人要過就停下來等他過，前面有車就跟著。位置都從這裡算，放誰出來在 scene-pass.js。 */

/* 街上的格子：z 從車道口的棚子一直到遠處，x 到兩邊轉角後面 */
const SW={r:.25, x0:-20, z0:-38, w:160, h:192, solid:null, near:null};
const swCell=(x,z)=>{ const c=Math.floor((x-UP.x-SW.x0)/SW.r), r=Math.floor((z-UP.z-SW.z0)/SW.r); return c<0||r<0||c>=SW.w||r>=SW.h?-1:r*SW.w+c; };
const swOpen=(x,z)=>{ const i=swCell(x,z); return i<0||!SW.solid||!SW.solid[i]; };
/** 腳下是什麼：0 人行道、1 斑馬線、3 車道口前面、6 車道、12 橫的那條路 */
function swGround(a,z){
  const x=Math.abs(a), side=x>3.3&&x<5.55, cross=z<CROSS[0]&&z>CROSS[1];
  if (x>=3.3&&(Math.abs(z-CROSS[0])<=.7||Math.abs(z-CROSS[1])<=.7)) return 0;
  if (cross) return side?1:x<=3.3&&(z>CROSS[0]-.25||z<CROSS[1]+.25)?1:12;
  if (side) return 0; if (x>3.3) return 9;
  return z>=CROSS[0]&&z<CROSS[0]+2.4||z<=CROSS[1]&&z>CROSS[1]-.8?1:z>-1?3:6;
}
/** 人行道比路面高 */
const swHigh=(x,z)=>swGround(x-UP.x,z-UP.z)===0?.105:0;
/** 擺設換過以後，重新算哪裡走得過去 */
function swBuild(W){
  const N=SW.w*SW.h, S0=SW.solid=new Uint8Array(N), C=SW.near=new Uint8Array(N);
  for (let i=0;i<N;i++){ const x=SW.x0+(i%SW.w+.5)*SW.r, z=SW.z0+(Math.floor(i/SW.w)+.5)*SW.r, k=swGround(x,z), e=.35; C[i]=k<2&&[[e,0],[-e,0],[0,e],[0,-e]].some(([a,b])=>swGround(x+a,z+b)>5)?k+1:k; }      // 不貼著路緣走
  const stamp=([x0,z0,x1,z1],d,f)=>{ const a=Math.max(0,Math.ceil((x0-d-UP.x-SW.x0)/SW.r-.5)), b=Math.min(SW.w-1,Math.floor((x1+d-UP.x-SW.x0)/SW.r-.5)), p=Math.max(0,Math.ceil((z0-d-UP.z-SW.z0)/SW.r-.5)), q=Math.min(SW.h-1,Math.floor((z1+d-UP.z-SW.z0)/SW.r-.5)); for (let r=p;r<=q;r++) for (let c=a;c<=b;c++) f(r*SW.w+c); };
  const men=[...W.line,...W.guards[0].children].map(m=>[m.position.x-.16,m.position.z-.16,m.position.x+.16,m.position.z+.16]);
  [...W.g.userData.blocks||[],...W.dress.userData.blocks||[],...men].forEach(b=>{ stamp(b,.24,i=>{ S0[i]=1; }); stamp(b,.5,i=>{ if (C[i]<2) C[i]+=1; }); });
}
/** 離這一點最近、站得住的格子 */
function swFree(x,z){
  const c=Math.floor((x-UP.x-SW.x0)/SW.r), r=Math.floor((z-UP.z-SW.z0)/SW.r); let best=-1, bd=1e9;
  for (let j=-6;j<=6;j++) for (let i=-6;i<=6;i++){ const a=c+i, b=r+j, d=i*i+j*j; if (a<0||b<0||a>=SW.w||b>=SW.h||d>=bd||SW.solid[b*SW.w+a]) continue; best=b*SW.w+a; bd=d; }
  return best;
}
/** 兩點之間的一條路：{p: 點, l: 每一點走了多遠, len}。轉角修圓，才不會走到那裡突然轉一個直角 */
function swRoute(a,b){
  const at=i=>[UP.x+SW.x0+(i%SW.w+.5)*SW.r, UP.z+SW.z0+(Math.floor(i/SW.w)+.5)*SW.r], s=SW.solid?swFree(...a):-1, g=SW.solid?swFree(...b):-1, ids=s<0||g<0?null:gridPath(SW,s,g); let P=[a];
  // 格子拉直：直直走過去不會比較貴（走到車道上、貼著牆）才拉，不然會斜斜地穿過馬路
  if (ids){ const w=i=>1+.7*SW.near[i], sum=[0]; for (let i=1;i<ids.length;i++) sum.push(sum[i-1]+Math.hypot(ids[i]%SW.w-ids[i-1]%SW.w,Math.floor(ids[i]/SW.w)-Math.floor(ids[i-1]/SW.w))*SW.r*w(ids[i]));
    for (let i=0;i<ids.length-1;){ let j=i+1; const u=at(ids[i]);
      for (let k=i+2;k<ids.length;k++){ const v=at(ids[k]), d=Math.hypot(v[0]-u[0],v[1]-u[1]), n=Math.ceil(d/.12); let c=0; for (let m=1;m<=n;m++){ const q=swCell(u[0]+(v[0]-u[0])*m/n,u[1]+(v[1]-u[1])*m/n); c+=SW.solid[q]?1e9:w(q)*d/n; } if (c<=(sum[k]-sum[i])*1.02+.05) j=k; else if (k>j+16) break; }
      i=j; if (i<ids.length-1) P.push(at(ids[i])); } }
  P.push(b);
  for (let n=0;n<3;n++){ const Q=[P[0]]; for (let i=1;i<P.length-1;i++){ const c=P[i], cut=[P[i-1],P[i+1]].map(o=>{ const d=Math.hypot(o[0]-c[0],o[1]-c[1])||1, k=Math.min(n?.25:.3,.6/d); return [c[0]+(o[0]-c[0])*k,c[1]+(o[1]-c[1])*k]; }), [u,v]=cut; if (swOpen((u[0]+v[0])/2,(u[1]+v[1])/2)) Q.push(u,v); else Q.push(c); } Q.push(P[P.length-1]); P=Q; }
  const l=[0]; for (let i=1;i<P.length;i++) l.push(l[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1])); return {p:P,l,len:l[l.length-1]};
}
/** 走了 s 公尺的時候在哪裡、朝哪裡。還沒出發和走過頭都順著直線延長 */
function swAt(R,s){ const P=R.p; let i=1, hi=P.length-1; while (i<hi){ const m=(i+hi)>>1; if (R.l[m]<s) i=m+1; else hi=m; } const a=P[i-1], b=P[i], d=R.l[i]-R.l[i-1]||1, x=(b[0]-a[0])/d, z=(b[1]-a[1])/d, k=s-R.l[i-1]; return [a[0]+x*k,a[1]+z*k,x,z]; }

/* 路上有誰：{g, x, z, vx, vz, o}。每一格重列一次 */
const SB=[];
function swBodies(on,W){
  SB.length=0; SB.push({g:M.player,x:player.pos[0],z:player.pos[1],vx:0,vz:0,o:null});
  for (const o of on) if (!o.car) o.men.forEach(g=>{ if (g.visible){ const v=g.userData.sv||[0,0]; SB.push({g,x:g.position.x,z:g.position.z,vx:v[0],vz:v[1],o}); } });
  for (const g of [...W.line,...(W.guards.find(b=>b.visible)||{children:[]}).children]) if (g.visible) SB.push({g,x:g.position.x,z:g.position.z,vx:0,vz:0,o:null,post:true});
}
/** 車子自己的座標：往前多遠、往旁邊多遠 */
const carSee=(c,x,z)=>{ const h=Math.cos(c.ry), k=-Math.sin(c.ry), a=x-c.x, b=z-c.z; return [a*h+b*k, a*k-b*h]; };
const carHits=(c,x,z,m)=>{ const [u,w]=carSee(c,x,z); if (Math.abs(w)>c.hw+m) return false; for (let i=0;i<c.cars.length;i++) if (u+i*c.gap<c.front+m&&u+i*c.gap>-c.rear-m) return true; return false; };

/** 倒車出來會掃到的那一段斑馬線：車 c 正在倒、或正要倒的時候 */
const backPath=(c,x,z)=>c.gate&&c.i>=5&&c.i<8&&(x-UP.x)*(c.pts[7][0]-UP.x)>0&&Math.abs(x-UP.x)<6.6&&z<UP.z+CROSS[0]-.1&&z>UP.z+CROSS[1]+.1;
/** 要走下人行道了：有沒有車已經近到停不下來，或者就擋在面前 */
function swTraffic(o,on){
  for (const c of on){ if (!c.car) continue; const far=c.sp*c.sp/5+1.2;
    let down=false;
    for (let s=.4;s<8;s+=.6){ const [x,z]=swAt(o.R,o.s+s); if (!swGround(x-UP.x,z-UP.z)){ if (down) break; continue; } down=true; if (backPath(c,x,z)) return true; if (s<2&&carHits(c,x,z,.35)) return true; if (c.sp<.3) continue; const [u,w]=carSee(c,x,z), f=c.rev?-u-c.rear:u-c.front; if (Math.abs(w)<c.hw+.5&&f>-c.len-c.front-c.rear&&f<far) return true; } }
  return false;
}
const footOn=(R,s)=>{ const [x,z]=swAt(R,s); return swGround(x-UP.x,z-UP.z); };
/** 路線交叉的人：照現在的走法會不會撞在一起。兩邊只有後出來的那一組放慢，才不會互相讓 */
function crossing(o,x,z,dx,dz){
  return SB.some(b=>{ if (!b.o||b.o===o||b.o.used>o.used) return false; const q=-b.vx*dz+b.vz*dx, v=b.vx*dx+b.vz*dz; if (Math.abs(q)<.4||Math.abs(q)<Math.abs(v)*1.2) return false;
    const ax=b.x-x, az=b.z-z, f=ax*dx+az*dz, w=-ax*dz+az*dx, t=-w/q; return f>.2&&f<2.8&&t>-.3&&t<2.2&&Math.abs(f+v*t-o.v*t)<.9; });
}
/** 前面有人的時候往旁邊讓多少。交叉走過去的人看他等一下會在哪，不看現在在哪，不然會一路跟著他閃。一次把前面所有的人都算進去，挑代價最小的位置：只看最近的那一個，遇到並排的人會左右反覆 */
function dodge(o,t,to,x,z,dx,dz,open){
  const W=[]; let hit=false, head=0;
  for (const b of SB){ if (b.o===o) continue; const ax=b.x-x, az=b.z-z, f=ax*dx+az*dz, v=b.vx*dx+b.vz*dz, q=-b.vx*dz+b.vz*dx, w=-ax*dz+az*dx+(Math.abs(q)>.45&&Math.abs(q)>Math.abs(v)*1.5?q*Math.min(1.5,Math.max(0,f)/Math.max(.4,o.v-v)):0); if (f<-.35||f>2.6||Math.abs(w)>1.7||v>o.v*.6&&f>.3) continue;
    W.push([w,1/(.35+Math.max(0,f))]); if (v<-.2) head=1; if (Math.abs(w-t)<.56||Math.abs(w-to)<.56) hit=true; }
  if (!hit) return t;
  const cost=v=>W.reduce((n,[w,k])=>n+Math.max(0,.58-Math.abs(v-w))*k*4,Math.abs(v-t)*.3+Math.abs(v-to)*.45-head*v*.12);      // 迎面來的：差不多的話靠右
  return [t,to,t+.3,t-.3,...W.flatMap(([w])=>[w-.58,w+.58])].filter(v=>Math.abs(v)<1).map(v=>[cost(v),v]).sort((a,b)=>a[0]-b[0]).map(q=>q[1]).find(open)??t;
}
/** 走路的一組：帶頭的人決定快慢，每個人踩著同一條路、各自讓開迎面來的人 */
function stepWalk(o,dt,on){
  let want=o.v; const [lx,lz,hx,hz]=swAt(o.R,o.s);
  if (o.s>0&&o.s<o.R.len-.5){
    const edge=!footOn(o.R,o.s)&&footOn(o.R,o.s+.45);
    if (edge&&o.wait<9&&swTraffic(o,on)){ want=0; o.wait+=dt; }                     // 在路邊等車過
    else if (!edge&&on.some(c=>c.car&&o.i<10&&carHits(c,lx+hx*.9,lz+hz*.9,.3)&&(!carHits(c,lx,lz,.3)||carHits(c,lx+hx*.5,lz+hz*.5,0)))){ want=0; o.i+=dt; o.wait=Math.max(o.wait,.01); }      // 車就停在面前：等一下，真的不走才繞過去
    else if (!edge) o.wait=0;
    for (const b of SB) if (b.o&&b.o!==o&&want){ const ax=b.x-lx, az=b.z-lz, u=ax*hx+az*hz; if (u>.1&&u<1.5&&Math.abs(ax*hz-az*hx)<.5){ const s=b.vx*hx+b.vz*hz; if (s>.2&&s<o.v) want=Math.min(want,Math.max(.35,s)); } } }      // 前面的人走得慢就跟著
  if (want&&o.s>0&&crossing(o,lx,lz,hx,hz)) want=Math.min(want,o.v*.3);
  o.see=want?null:on.filter(c=>c.car).sort((a,b)=>Math.hypot(a.x-lx,a.z-lz)-Math.hypot(b.x-lx,b.z-lz))[0]||null;      // 停下來等的時候看著那台車
  o.sp+=Math.max(-5*dt,Math.min(2.2*dt,want-o.sp)); if (!want&&o.sp<.05) o.sp=0; o.s+=o.sp*dt; let alive=false;
  o.men.forEach((m,j)=>{
    const [,back,side]=o.form[j], s=o.s-back, [x,z]=swAt(o.R,s), A=swAt(o.R,s-.5), B=swAt(o.R,s+.5), n=Math.hypot(B[0]-A[0],B[1]-A[1])||1, dx=(B[0]-A[0])/n, dz=(B[1]-A[1])/n, u=m.userData;      // 方向看前後半公尺：轉角的外側才不會一下子跳過去
    m.visible=s<o.R.len&&(s>=0||!o.hide); if (s<o.R.len) alive=true; if (!m.visible) return;
    const way=[[x,z,dx,dz],swAt(o.R,s+.28),B,swAt(o.R,s+.8),swAt(o.R,s+1.15),swAt(o.R,s+1.5),swAt(o.R,s+1.9)], open=v=>way.every(([a,b,c,d])=>swOpen(a-d*v,b+c*v)), to=(u.off==null?0:u.off); let t=side+o.keep; const curb=v=>{ const e=v+Math.sign(v)*.25; return swHigh(x,z)&&!swHigh(x-dz*e,z+dx*e); }; while (Math.abs(t)>.08&&(!open(t)||curb(t))) t*=.7;      // 並排走也不貼著路緣      // 右手邊是 (-dz, dx)
    t=dodge(o,t,to,x,z,dx,dz,open);
    const k=u.off==null?1:Math.min(1,1.1*dt/(Math.abs(t-to)||1)); u.off=to+(t-to)*k; const nx=x-dz*u.off, nz=z+dx*u.off, px=m.position.x, pz=m.position.z;
    if (u.sv==null){ u.sv=[0,0]; m.rotation.y=Math.atan2(dx,dz); m.position.set(nx,swHigh(nx,nz),nz); }
    else { u.sv=[(nx-px)/dt,(nz-pz)/dt]; m.position.x=nx; m.position.z=nz; m.position.y+=(swHigh(nx,nz)-m.position.y)*Math.min(1,dt*9); turnTo(m,o.sp>.1?Math.atan2(dx*o.sp-dz*(t-to)*k/dt*.6,dz*o.sp+dx*(t-to)*k/dt*.6):Math.atan2(dx,dz),dt*7); }
    passStep(m,dt,j,o.k,o.see); });
  if (o.tool){ const a=o.men[0].visible?o.men[0].position:{x:lx,y:swHigh(lx,lz),z:lz}, last=o.men[o.men.length-1], far=/^(litter|sheet|gurney)$/.test(PASS_WALK[o.k].tool)&&last.visible&&o.men[0].visible; o.tool.visible=o.s<o.R.len&&(o.s>=o.len||!o.hide); let ry=o.men[0].rotation.y-Math.PI/2;
    if (far) ry=Math.atan2(-(a.z-last.position.z),a.x-last.position.x); o.tool.position.set(a.x,a.y,a.z); o.tool.rotation.y=ry;
    const D=o.tool.userData.legs; if (D) D.forEach((g,i)=>{ g.rotation.z=Math.sin(o.s*8.5+(i%4<2?i:i-2)*Math.PI)*.42*Math.min(1,o.sp); }); }      // 前後抬的照兩個人的連線擺，一個人推的跟著他轉
  return alive;
}

/** 正要轉彎的車：前面看不到，但等一下車身會掃過去的地方也要看 */
function turnSee(o,nose,x,z,hit){
  if (!o.gate&&!o.turn||o.i<1||o.i>7) return; let a=[o.x,o.z], gone=0;
  for (let i=o.i;i<o.pts.length-1&&gone<8;i++){ const b=o.pts[i], dx=b[0]-a[0], dz=b[1]-a[1], d=Math.hypot(dx,dz)||1, u=((x-a[0])*dx+(z-a[1])*dz)/d, w=Math.abs((x-a[0])*dz-(z-a[1])*dx)/d;
    if (u>0&&u<d+.5&&w<o.hw+.45&&gone+u>nose-.4) return hit(gone+u-nose); gone+=d; a=b; if (b[2]||!!(o.pts[i+1]||[])[3]!==!!o.rev) return; }
}
/** 車要開多快：前面的人、前面的車、要停的地方 */
function carWant(o,v,on){
  const f=o.rev?-1:1, nose=o.rev?o.rear+(o.cars.length-1)*o.gap:o.front; let want=v; o.for=null;
  const slack=o.sp<.1?1.3:0, gap=(d,who)=>{ const s=Math.sqrt(5*Math.max(0,d-slack));      // 停下來以後，前面空出一段才再開，不會一點一點往前蹭
    if (s<want){ want=s; o.for=who; } };
  for (const b of SB){ if (b.post||b.o&&b.o.by===o&&b.o.s<1.5) continue;      // 守路口的、排隊的人不是要過馬路；剛從這台車下來的也不算
    for (let i=0;i<(o.rev?1:o.cars.length);i++){ const [u,w]=carSee(o,b.x,b.z), d=(u+i*o.gap)*f-nose; if (d<-.6||d>16||d>.5&&b.o&&b.o.wait&&swHigh(b.x,b.z)) continue;      // 站在人行道上等的人：車不會開上去
      const vw=b.vx*-Math.sin(o.ry)-b.vz*Math.cos(o.ry), to=vw*Math.sign(w)<-.25&&(!b.o||!b.o.wait), near=Math.abs(w)<o.hw+(!b.o||!b.o.wait?.5:swHigh(b.x,b.z)?0:.25);      // 在路邊等的人是在讓車，不要兩邊互相等
      if (near||to&&Math.abs(w)<o.hw+2.7&&swGround(b.x-UP.x+b.vx*.9,b.z-UP.z+b.vz*.9)) gap(d-1.5,b.o||b); }
    if (!b.o||!b.o.wait) turnSee(o,nose,b.x,b.z,d=>gap(d-1.5,b.o||b)); }
  if (o.jam>18) return want;      // 互相等到卡死了：慢慢開過去，不要整條路停在那裡
  for (const c of on) if (c!==o&&c.gate&&c.i>=5&&c.i<8&&!o.gate&&o.i<2&&Math.abs(Math.sin(o.ry))<.3){      // 有車正要倒出來：在它掃得到的範圍外面等
    const q=Math.cos(o.ry)>0?1:-1, k=c.pts[7][0], e=Math.sign(k-UP.x)===q?UP.x-q*2.4:k-q*(c.rear+.6), d=(e-o.x)*q-nose; if (d>-.5) gap(d,c); }
  for (const c of on){ if (c===o||!c.car||c.for===o) continue;
    for (let i=0;i<c.cars.length;i++) for (const e of [c.front,0,-c.rear]){ const k=e-i*c.gap, [u,w]=carSee(o,c.x+Math.cos(c.ry)*k,c.z-Math.sin(c.ry)*k), d=u*f-nose; if (d>-1&&d<14&&Math.abs(w)<o.hw+c.hw*(Math.abs(Math.sin(c.ry-o.ry))>.5?1.1:.9)) gap(d-(c.drop?3.6:1.6),c); } }      // 前面那台會有人下車，從兩台中間走出來
  return want;
}
/** 轉彎或倒車出來之前，看橫的那條路有沒有車 */
const waitsFor=(c,o)=>{ for (let n=0;c&&n<5;n++,c=c.for){ if (c.for===o) return true; if (!c.car||c.sp>.3) return false; } return false; };      // 順著「誰在等誰」往前找
const carClear=(o,on)=>!on.some(c=>{ if (c===o||!c.car||c.sp<.3&&waitsFor(c,o)) return false; const a=c.x-UP.x; if (c.gate) return !!o.turn&&c.i>4&&Math.abs(a)<7; const to=Math.cos(c.ry)*a<0; return Math.abs(a)<(to?15:7)+c.len; });
