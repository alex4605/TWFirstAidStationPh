"use strict";
/* 還開著 STILL OPEN — 地面層：車道口上去的那條街，白天和夜裡
   蓋在地下室北邊一百公尺外，第一次上去才蓋。分兩塊：房子和路（一個地點蓋一次），
   和跟著戰局換的擺設（行李箱、沙包、偽裝網、彈坑、亮著的窗戶）。來往的人車在 scene-pass.js。
   只管畫面；能走到哪裡看 UP（js/game/night-up.js）。 */

/* 每個地點的街：[樓高最低, 最高, 多少機率是空地, 樓離路多遠] */
const STREET={rural:[2.6,4.2,.55,6.4], town:[7,13,.08,5.6], city:[14,26,0,5.6], front:[3,11,.2,5.8]};
const CROSS=[-12,-19];                                          // 橫的那條路，從哪裡到哪裡
const streetBake=L=>{ L.forEach(o=>o.updateMatrixWorld(true)); const m=new THREE.Mesh(bakeGeo(L,o=>o.matrixWorld,false,true),bakedShader(new THREE.MeshStandardMaterial({vertexColors:true}))); m.userData.nav=0; return m; };
/** 一整批東西分成兩塊：看得出影子的，和細到看不出影子的（鐵窗、膠帶、電線、路面標線），後者不重畫影子 */
const _ss=new THREE.Vector3(), _sb=new THREE.Box3();
/* 擋在腳到胸口之間的東西：街上的人要繞過去（street-walk.js） */
const blocksOf=g=>g.userData.blocks||(g.userData.blocks=[]), blockAdd=(B,b)=>{ if (b.max.y>.24&&b.min.y<1.7) B.push([b.min.x,b.min.z,b.max.x,b.max.z]); };
const addBaked=(g,L)=>{ const big=[], thin=[], B=blocksOf(g); L.forEach(o=>{ const a=_sb.setFromObject(o).getSize(_ss).toArray().sort((p,q)=>p-q); if (!o.userData.slim) blockAdd(B,_sb); (a[1]>=.12&&a[2]>=.45&&_sb.max.y>.12?big:thin).push(o); });
  [big,thin].forEach((l,i)=>{ if (!l.length) return; const m=streetBake(l); m.userData.thin=!!i; g.add(m); }); };
const streetPut=L=>(w,h,d,c,x,y,z,ry,rz,o)=>{ const m=box(w,h,d,c,{rough:.95,...o}); m.position.set(UP.x+x,y,UP.z+z); m.rotation.set(0,ry||0,rz||0); L.push(m); return m; };
function buildStreet(place){
  const R=mulberry(0x51e7+place.length*97), [lo,hi,gap,set]=STREET[place], L=[], g=new THREE.Group(), cx=UP.x, cz=UP.z, put=streetPut(L), wins=[];
  put(110,.1,110,0x1d2224,0,-.05,-30);
  [-1,1].forEach(q=>{ put(2.2,.16,28,0x2c3233,q*4.4,.03,2); put(2.2,.16,62,0x2c3233,q*4.4,.03,-50); CROSS.forEach(z=>put(42.1,.14,1.4,0x2c3233,q*24.35,.03,z)); });      // 路面、人行道
  for (let i=0;i<14;i++) if (3-i*4>CROSS[0]||3-i*4<CROSS[1]) put(.14,.02,1.5,0x70735f,0,.02,3-i*4);
  [CROSS[0]+.3,CROSS[1]-.2].forEach(z=>{ for (let i=0;i<7;i++) put(.5,.02,1.7,0x6a6d62,-3+i,.02,z); });
  [-1,1].forEach(q=>{ for (let i=0;i<5;i++) put(1.9,.02,.5,0x6a6d62,q*4.4,.02,CROSS[0]-1.4-i*1.05); });                  // 斑馬線：過直的那條、過橫的那條
  for (let i=-7;i<8;i++) if (Math.abs(i)>1) put(1.5,.02,.14,0x70735f,i*4,.02,(CROSS[0]+CROSS[1])/2);
  // 兩邊的房子：窗戶先都是黑的，哪幾扇亮著由戰局決定
  const shops=[], R2=mulberry(23);
  const grille=(x,y,z)=>{ for (let i=0;i<5;i++) put(.025,1.2,.025,0x7b8486,x,y,z-.48+i*.24); [-.58,0,.58].forEach(k=>put(.03,.03,1.02,0x7b8486,x,y+k,z)); };        // 鐵窗
  const tape=(x,y,z)=>[-1,1].forEach(d=>{ const m=put(.012,1.34,.05,0x8f8a78,x,y,z); m.rotation.x=d*.66; });        // 玻璃上貼的米字膠帶
  const plant=(x,z)=>{ put(.30,.26,.30,[0x7a4a34,0x5b6468,0x8a3b30][Math.floor(R2()*3)],x,.24,z); [0,1,2].forEach(i=>put(.10,.44,.34,[0x3e5a36,0x4a6a3c,0x35502f][i],x,.56,z,i*1.05,.25)); };        // 門口的盆栽
  [-1,1].forEach(q=>{ for (let z=6;z>-52;){ if (z<=CROSS[0]+.6&&z>CROSS[1]-1) z=CROSS[1]-1; let w=5+R()*4; if (z>CROSS[0]) w=Math.min(w,z-CROSS[0]-.6);
      const h=lo+R()*(hi-lo), c=[0x343b3d,0x3b3a37,0x2f3638,0x403c38][Math.floor(R()*4)], x=q*(set+3.4);
      if (w<1.5){ z-=w; continue; }
      if (R()<gap){ z-=w; continue; }
      put(6.8,h,w-.25,c,x,h/2,z-w/2); put(6.9,.16,w-.2,shadeHex(c,.7),x,h+.05,z-w/2);
      if (place==='rural') put(5.0,.16,w,0x4a3a34,x-q*1.6,h+.55,z-w/2,0,-q*.35);
      else if (R()<.6){ for (let k=0;k<(w>7?2:1);k++){ const t=rod(.62,1.25,0x8d979a,{seg:12,rough:.35}); t.position.set(cx+x-q*1.5,h+1.15,cz+z-w*.4-k*1.5); L.push(t); put(1.3,.42,1.3,0x3a4244,x-q*1.5,h+.28,z-w*.4-k*1.5); } put(.05,1.6,.05,0x1c2224,x-q*2.6,h+.8,z-w*.7); }        // 屋頂的水塔、天線
      if (place==='front'&&R()<.7) put(3.0,2.2,w*.6,0x2a2e30,x-q*2.2,.5,z-w/2,R()*.5,q*.5);                                 // 垮下來的那一片
      for (let y=1.7;y<h-.7;y+=3) for (let k=1;k<w-1;k+=1.7){ if (y<3&&place!=='rural') continue; put(.08,1.15,.95,0x12181b,x-q*3.42,y+.3,z-k-.3,0,0,{rough:.3}); wins.push([x-q*3.47,y+.3,z-k-.3]); if (z>-24&&R2()<.6) tape(x-q*3.47,y+.3,z-k-.3); if (R()<.22) put(.5,.42,.7,0x6d7573,x-q*3.7,y-.55,z-k-.3); else if (z>-24&&R2()<.38) grille(x-q*3.62,y+.28,z-k-.3); }      // 冷氣機
      if (place!=='rural'){ put(.9,.10,w-.6,shadeHex(c,.8),x-q*3.7,2.9,z-w/2); put(.06,2.5,w-1.1,[0x4a5254,0x3c4a50,0x51493f][Math.floor(R()*3)],x-q*3.43,1.3,z-w/2); if (z>-26){ for (let y=.28;y<2.5;y+=.24) put(.02,.025,w-1.15,0x262d30,x-q*3.475,y,z-w/2); put(.05,.07,.5,0x20272a,x-q*3.49,.22,z-w/2); shops.push([x-q*3.78,3.34,z-w/2,q,w]); if (R2()<.5) plant(x-q*3.95,z-.7-R2()*.5); }       // 騎樓的雨遮、拉下來的鐵門
        if (R()<.75) put(.14,1.9,.62,[0x6b2f2a,0x2d5547,0x35506b,0x7a6330][Math.floor(R()*4)],x-q*3.9,4.4,z-w*.3); }          // 直的招牌
      z-=w+(R()<.2?1.4:0); } });
  // 身後：車道口的棚子
  put(3.4,3.0,.4,0x3b4244,-4.0,1.5,9.0); put(3.4,3.0,.4,0x3b4244,4.0,1.5,9.0); put(11.4,1.0,.5,0x30383a,0,3.5,9.0); put(4.6,2.6,.1,0x080b0c,0,1.3,9.3); put(24,9,3,0x2b3234,0,5,11.2);
  [-2.3,2.3].forEach(x=>{ for (let i=0;i<5;i++) put(.1,.5,.42,i%2?0x1c2022:0xa8862c,x,.27+i*.5,8.78); });
  // 電線桿：靠著路緣，人行道才走得過去
  const P=[-4,-11,-21,-33,-45]; P.forEach((z,i)=>{ const ry=place==='front'&&i%2?.16:0; put(.20,7.4,.20,0x4a4a46,3.56,3.7,z,0,ry); put(1.7,.10,.10,0x4a4a46,3.56,7.0,z,0,ry); if (i<4) [-.7,.7].forEach(k=>put(.025,.025,z-P[i+1],0x0e1214,3.56+k,6.95,(z+P[i+1])/2)); });
  // 停著的車：積了灰，一台少了輪子
  const row=n=>l=>[0x5a3a36,0x3a4a55,0x6a6a66,0x3f4f42,0x2c3033].slice(0,n).forEach((c,i)=>scooterBody(l,c,{dusty:1,at:[0,0,i*.72]})), dust={dusty:1}, dirt=DIRT[Math.max(0,postNow().t)], shop=place!=='rural';
  carLot(g,[[-3.45,0,-4.4,-1.54,l=>VEH.car(0,l,0x4d5f68,dust)],[3.5,0,1.6,.55,l=>VEH.scooter(0,l,dust),1],[3.62,0,.9,.65,l=>VEH.scooter(0,l,dust),1],...(shop?[[-3.5,0,2.2,.28,row(5),1]]:[])],dirt);
  carLot(g,[[-3.05,0,-25,1.60,l=>VEH.van(0,l,dust),1],[3.1,0,-29,-1.54,l=>VEH.car(0,l,0x6a4a46,dust),1],...(shop&&place!=='front'?[[2.75,0,-24.6,2.94,row(3),1]]:[])],dirt);
  (place==='rural'?[[-6.2,-7],[5.8,-22],[-6.4,-27]]:[[-3.75,-21.2],[3.75,-26.6],[-3.75,-34]]).forEach(([x,z],i)=>{ const trunk=rod(.15,2.7,0x4a3d30,{seg:7,top:.10}); trunk.position.set(cx+x,1.35,cz+z); trunk.rotation.z=.04; L.push(trunk); put(.10,1.1,.10,0x4a3d30,x+.3,2.9,z,0,-.6);
    [[0,3.5,0,1.0],[.75,3.2,.3,.72],[-.7,3.3,-.3,.70],[.15,4.25,.1,.66],[.1,3.2,.75,.62]].forEach(([a,y,b,r],k)=>{ const m=new THREE.Mesh(geo('leaf'+(k%2),()=>new THREE.IcosahedronGeometry(1,1)),stdMat([0x33472f,0x3b5235,0x2e402b,0x425a3a,0x374c31][k],.95,0,0,1)); m.position.set(cx+x+a,y,cz+z+b); m.scale.set(r,r*.78,r); m.rotation.y=k*1.3+i; L.push(m); }); });
  { const m=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.43),new THREE.MeshStandardMaterial({map:textTex('↓ 避難 急救站','#8a6a14','#14181a'),roughness:.9,side:THREE.DoubleSide})); m.position.set(cx+2.75,3.75,cz-4.05); g.add(m); put(1.76,.49,.04,0x2a3032,2.75,3.75,-4.08); [-.6,.6].forEach(k=>put(.03,.6,.03,0x2a3032,2.75+k,4.2,-4.08)); put(2.2,.07,.07,0x4a4a46,3.0,4.5,-4.08); }
  // 人孔蓋、水溝蓋
  [[-.9,-2.6],[1.3,-11.5],[-1.1,-20]].forEach(([x,z])=>{ put(.62,.012,.62,0x2b3133,x,.022,z); put(.62,.014,.05,0x3d4547,x,.024,z); put(.05,.014,.62,0x3d4547,x,.024,z); });
  for (let z=5;z>-24;z-=2.1) if (z>CROSS[0]||z<CROSS[1]) [-3.55,3.55].forEach(x=>put(.26,.012,.7,0x252b2d,x,.022,z));
  // 招牌：店還在，只是關著
  const named=keyedShuffle(SHOP_SIGN,'shop'); shops.sort((a,b)=>b[2]-a[2]).slice(0,7).forEach(([x,y,z,q,w],i)=>{ const [t,c]=named[i%named.length], n=Math.min(w-.8,3.4);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(n,.62),new THREE.MeshStandardMaterial({map:textTex(t,c,'#d9d4c6'),roughness:.9})); m.position.set(cx+x,y,cz+z); m.rotation.y=-q*Math.PI/2; g.add(m); put(.10,.70,n+.1,0x2a3032,x+q*.07,y,z); });
  addBaked(g,L);
  // 天邊：跟車道口看出去的同一張
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(120,60),new THREE.MeshBasicMaterial({map:skyTex(),fog:false})); sky.position.set(cx,23,cz-58); g.add(sky); [-1,1].forEach(q=>{ const m=new THREE.Mesh(sky.geometry,sky.material); m.position.set(q*58,0,58); m.rotation.y=-q*Math.PI/2; m.scale.x=-1; sky.add(m); });      // 左右兩側也有天空，房子的空隙後面才不會是一片黑
  const fire=new THREE.Mesh(sky.geometry,new THREE.MeshBasicMaterial({map:fireTex(),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})); fire.position.set(cx,23,cz-57.8); g.add(fire);
  const glow=(c,s,x,y,z)=>{ const o=glowSprite(c,s,1); scene.remove(o); o.position.set(cx+x,y,cz+z); g.add(o); return o; };
  const lamps=NET_ST.map((_,i)=>glow(0xff8a2c,1,-3.7+i*.82,6.6+((i*7)%5)*.62,-50));       // 附近的急救站：一站一盞，照點名的順序從左排到右
  // 僵持的夜裡，沙包後面守夜的人，手裡有一點光
  const watch=new THREE.Group(), wm=uniform('bare',0); wm.position.set(cx+3.35,.1,cz-7.75); wm.rotation.y=-.5; watch.add(wm); g.add(watch); const ember=glow(0xff5a20,.24,3.45,.99,-7.45);
  // 晴天的夜裡：停電以後，星星變得很多
  const ss=new Float32Array(150*3), sr=mulberry(31); for (let i=0;i<150;i++) ss.set([cx-34+sr()*68,11+Math.pow(sr(),.8)*30,cz-56.5],i*3);
  const stars=new THREE.Points(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(ss,3)),new THREE.PointsMaterial({color:0xcfdcea,size:.26,transparent:true,opacity:.85,fog:false})); stars.userData.nav=0;
  const moon=new THREE.Mesh(new THREE.CircleGeometry(1.15,28),new THREE.MeshBasicMaterial({color:0xe6e4d4,fog:false})); moon.position.set(cx-.4,21,cz-56.4); const halo=glow(0x9fb4c8,9,-.4,21,-56.3); g.add(stars,moon);
  const drone=glow(0xff5a48,.5,0,15,-46);
  // 守路口的人：士兵和員警各兩個，只有一組看得到
  const guards=['guard','police'].map(k=>{ const b=new THREE.Group(); [[-1.9,-7.5,.5],[2.1,-7.3,-.4]].forEach(([x,z,ry],i)=>{ const m=uniform(k,i); m.position.set(cx+x,0,cz+z); m.rotation.y=ry; b.add(m); }); g.add(b); return b; });
  // 白天在騎樓下排隊等看診的人
  const line=[0,1,2,3,4].map(i=>{ const m=person([0x6f7f86,0x8a6a55,0x55705c,0x7a6a86,0x9a8a60][i],false,{trouser:0x30383c,skin:SKIN[i%4],...(i===2?{style:'bob'}:{}),...civKit(i*5+1+Math.floor(fxRnd(0,3)))}); m.position.set(cx+3.9-(i%2)*.12,0,cz+7.3-i*.95); m.rotation.y=(i%2?-.3:.2); g.add(m); return m; });
  // 雨：一批短線，繞著鏡頭落下。撐傘的人是排隊的人
  const N=MOBILE()?220:420, rp=new Float32Array(N*6), rr=mulberry(5); for (let i=0;i<N;i++){ const x=cx-11+rr()*22, y=rr()*10, z=cz+9-rr()*26; rp.set([x,y,z,x+.03,y+.42,z],i*6); }
  const rain=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(rp,3)),new THREE.LineBasicMaterial({color:0xaebfca,transparent:true,opacity:.34,fog:false})); rain.frustumCulled=false; rain.userData.nav=0; g.add(rain);
  const wet=new THREE.Mesh(new THREE.PlaneGeometry(8,34),new THREE.MeshBasicMaterial({map:spillTex(),color:0x8fa6b4,transparent:true,opacity:.20,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})); wet.rotation.x=-Math.PI/2; wet.position.set(cx,.04,cz-8); g.add(wet);
  line.forEach((m,i)=>{ const u=passBake(b=>{ b(.03,.9,.03,0x2a2e30,.2,1.75,.1); [[.9,.05,.9,2.16],[.62,.06,.62,2.22],[.3,.06,.3,2.28]].forEach(([w,h,d,y])=>b(w,h,d,[0x2f4a66,0x6a3a3a,0x3a5a4a,0x4a4a50,0x8a7a3a][i],.2,y,.1)); }); u.visible=false; m.add(u); m.userData.umb=u; });
  const life=streetLife(g); takeShade(g); scene.add(g); return {stars, moon, halo, watch, wm, ember, life, rain, wet, g, sky, fire, lamps, drone, guards, line, wins, place, dress:null, key:'', t:0, flash:0};
}
/** 跟著戰局換的擺設 */
function dressStreet(W,night){
  const mood=warMood(), hit=Math.min(3,S.strikes||0), F=S.who?nearby():[], old=Math.min(5,Math.floor(warDay()/4)), key=[mood,JSON.stringify(postNow()),hit,night,F.map(f=>f.id),old].join(); if (key===W.key) return; W.key=key;
  if (W.dress){ W.g.remove(W.dress); W.dress.traverse(o=>{ if (o.geometry && o.userData.nav===0){ o.geometry.dispose(); if (o.geometry.type==='PlaneGeometry'){ o.material.map.dispose(); o.material.dispose(); } } }); }
  const L=[], put=streetPut(L), R=mulberry(0x77+warDay()*13), D=W.dress=new THREE.Group();
  const post=postNow(); W.life.cat.position.set(...buildPost(D,L,post));                                                // 路口擋著什麼：看離前線多遠（scene-post.js）
  if (mood==='move'){      // 沒有人領的行李、推車、噴在路上的箭頭
    [[3.3,-3.2,0x6b3b36],[3.7,-3.9,0x34506a],[3.4,-5.6,0x7a6a3c],[-3.5,-7.35,0x3a5a4c],[-3.6,-6.95,0x59504a]].forEach(([x,z,c],i)=>{ put(.46,.62,.26,c,x,.42,z,i*.7); put(.05,.34,.05,0x14181a,x,.88,z); });
    put(.9,.08,1.3,0x5c5f58,-3.45,.42,-.9,.3); put(.06,.8,.06,0x5c5f58,-3.75,.8,-.3); put(.6,.34,.5,0x8a7a5e,-3.45,.63,-1.0,.5); put(.16,.02,2.0,0xa8a48c,1.1,.025,-3.5); [-1,1].forEach(q=>{ const a=put(.16,.02,.9,0xa8a48c,1.1+q*.28,.026,-4.2,q*.75); a.castShadow=false; }); }
  if (mood==='hold'){      // 沙包、汽油桶、種在箱子裡的菜
    [-1,1].forEach(q=>{ if (post.t<2||q>0) bags(L,q*3.65,-6.9,1.9,4); });
    if (post.t<2) camoNet(D,L);
    [[3.9,-2.2,0x6b4a2c],[4.3,-2.9,0x3b4a52]].forEach(([x,z,c])=>{ const o=rod(.28,.86,c,{seg:14,rough:.7}); o.position.set(UP.x+x,.46,UP.z+z); L.push(o); });
    [0,1].forEach(i=>{ put(.5,.36,1.1,0x8d9a98,-5.2,.28,-9.3-i*1.3); for (let k=0;k<5;k++) put(.14,.22,.14,0x4f7a45,-5.27+(k%2)*.14,.55,-9.7-i*1.3+k*.2,k); }); }
  if (mood==='peace') [[-1,-3,6.2],[1,-6,7.6]].forEach(([q,z,y])=>{ for (let i=0;i<4;i++) put(.05,1.2,.8,[0x9a6a6a,0x8a95a0,0xb0a880,0x6f8f80][i],q*(STREET[W.place][3]-.5),Math.min(y,STREET[W.place][1]-1),z-i*.95); });      // 曬出來的被子
  for (let i=0;i<old;i++){ const q=i%2?1:-1, x=q*(5.2+R()*.3), z=[-22.4,-23.4,-30,-36,-38][i]; for (let k=0;k<7;k++) put(.3+R()*.8,.2+R()*.5,.3+R()*.8,[0x565b59,0x6a6661,0x474d4f][k%3],x+q*(R()*.7-.3),.15+R()*.3,z+R()*1.8,R()*3,R()-.5); }      // 日子久了，路邊的瓦礫越來越多
  for (let i=0;i<hit;i++){ const x=[1.9,-1.6,.6][i], z=[4.6,-3.6,-6][i]; const c=rod(1.0,.05,0x0c0e0f,{seg:18,rough:1}); c.position.set(UP.x+x,.03,UP.z+z); L.push(c); for (let k=0;k<16;k++){ const a=k/16*6.283, r=1+R()*.5; put(.16+R()*.3,.1+R()*.2,.16+R()*.3,[0x4c5150,0x5f5c57][k%2],x+Math.cos(a)*r,.08,z+Math.sin(a)*r,a,R()*.6); } }      // 今天打在門口的那一下
  const share={move:.018,hold:.035,peace:.34}[mood]*(W.place==='front'&&mood!=='peace'?.5:1);
  if (night) W.wins.forEach(([x,y,z],i)=>{ const r=keyedRand('win'+warDay()+'|'+i); if (r<share) put(.06,1.12,.92,0x8a5a2a,x,y,z,0,0,{emissive:r<share*.3?0xd9b070:0xc98238,ei:mood==='peace'?1.1:.55}); });
  buildWorks(W,D,L,post,night); addBaked(D,L);
  // 鐵門上的公告：照現在的狀況換
  if (W.place!=='rural') keyedShuffle(NOTICE[mood],'note'+Math.floor(warDay()/3)).slice(0,3).forEach((n,i)=>{ const q=[-1,1,1][i], x=STREET[W.place][3]-.09, p=new THREE.Mesh(new THREE.PlaneGeometry(.74,.98),new THREE.MeshStandardMaterial({map:noticeTex(n),roughness:.95}));
    p.position.set(UP.x+q*x,1.55-i*.05,UP.z+[-.6,-2.1,-1.3][i]); p.rotation.set(0,-q*Math.PI/2,0); p.rotateZ((i-1)*.05); p.userData.nav=0; D.add(p); });
  F.slice(0,3).forEach((f,i)=>{ const q=i%2?1:-1, z=[-9.6,-10.4,-20][i], x=q*3.5; const up=i===2?1.15:0, p=streetPut([])(.07,2.5+up,.07,0x59605f,x,1.25+up/2,z); D.add(p);      // 路牌：附近有什麼
    const s=new THREE.Mesh(new THREE.PlaneGeometry(1.9,.47),new THREE.MeshStandardMaterial({map:textTex(`${q<0?'←':''}${f.n}${q>0?'→':''}`,'#1d4a3c','#e6ece4'),roughness:.8,emissive:0x1d4a3c,emissiveIntensity:.25})); s.position.set(UP.x+x,2.35+up,UP.z+z+.05); D.add(s); });
  takeShade(D); W.g.add(D); if (W.works) W.works.men.forEach(([m])=>blocksOf(D).push([m.position.x-.2,m.position.z-.2,m.position.x+.2,m.position.z+.2])); swBuild(W);
}
/** 沒有人經過的時候：一群鳥、路障上的貓、被風吹著走的紙 */
function streetLife(g){
  const wing=new THREE.BufferGeometry().setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,-.10,.42,.02,.04,0,0,.14]),3)), bm=new THREE.MeshBasicMaterial({color:0x14191c,side:THREE.DoubleSide});
  const flock=new THREE.Group(); for (let i=0;i<9;i++){ const b=new THREE.Group(); b.add(new THREE.Mesh(wing,bm)); const q=new THREE.Mesh(wing,bm); q.scale.x=-1; b.add(q); b.position.set((i%3)*1.1-(i*.37),(i*.61)%1.3,i*.8); b.userData.p=i*.9; flock.add(b); }
  flock.visible=false; flock.userData.nav=0; g.add(flock);
  const cat=new THREE.Group(), body=passBake(b=>{ b(.20,.17,.34,0xa9743c,0,.15,0); b(.17,.20,.14,0xa9743c,0,.16,.14); [-.06,.06].forEach(x=>b(.05,.16,.05,0xe8dcc8,x,.07,.18)); }), head=passBake(b=>{ b(.17,.15,.15,0xa9743c,0,0,0); [-.055,.055].forEach(x=>{ b(.05,.06,.03,0x7d5228,x,.10,0); b(.025,.025,.01,0x1a2018,x*.8,.02,.078); }); b(.07,.05,.02,0xe8dcc8,0,-.035,.08); }), tail=passBake(b=>b(.05,.05,.26,0x8a5c30,0,0,-.13));
  head.position.set(0,.33,.19); tail.position.set(0,.10,-.15); cat.add(body,head,tail); cat.position.set(UP.x+1.05,.86,UP.z-7.45); cat.rotation.y=.35; cat.userData={head,tail,nav:0}; g.add(cat);
  const bits=[0,1,2,3].map(i=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(.21,.29),new THREE.MeshStandardMaterial({color:i%2?0xc9c3b2:0xd8d6cc,roughness:.95,side:THREE.DoubleSide})); m.position.set(UP.x-2+i*1.3,.05,UP.z-2-i*2.2); m.rotation.x=-Math.PI/2; m.userData={v:0,nav:0}; g.add(m); return m; });
  return {flock, cat, bits, t:9, boom:14};
}
function stepLife(W,dt){
  const L=W.life, sky=skyNow(), dry=sky!=='rain', night=S.over, C=L.cat, t=W.t;
  C.visible=dry && !S.strikes && warRand('cat'+DAY+(night?'n':'d'))<.55; if (C.visible){ const hy=Math.hypot(player.pos[0]-C.position.x,player.pos[1]-C.position.z)<4.5?Math.max(-1.3,Math.min(1.3,lookAtXZ(C,player.pos[0],player.pos[1]))):Math.sin(t*.4)*.7+Math.sin(t*1.7)*.12, hd=C.userData.head.rotation; hd.y+=(hy-hd.y)*Math.min(1,dt*3); C.userData.tail.rotation.y=Math.sin(t*1.3)*.5; }
  // 遠方的悶響：線在動的時候比較密。夜裡是先看到光，才聽到聲音
  if (!S.peace && !(night&&warMood()==='move')){ L.boom-=dt; if (L.boom<=0){ L.boom=fxRnd(18,40)*(warMood()==='move'?.7:1.4); sndFar(0); } }
  if (CALM) return;
  if (!L.flock.visible){ L.t-=dt; if (L.t<=0 && !night && dry && sky!=='fog'){ L.flock.visible=true; L.dir=fxRnd(0,1)<.5?1:-1; L.flock.position.set(UP.x-L.dir*16,fxRnd(8,11),UP.z-fxRnd(20,30)); L.flock.rotation.y=L.dir>0?Math.PI/2:-Math.PI/2; } }
  else { const F=L.flock; F.position.x+=L.dir*dt*5.2; F.position.y+=Math.sin(t*.8)*dt*.5; F.children.forEach(b=>{ const w=Math.sin(t*11+b.userData.p)*.7; b.children[0].rotation.z=w; b.children[1].rotation.z=-w; }); if (Math.abs(F.position.x-UP.x)>18){ F.visible=false; L.t=fxRnd(14,34); } }
  const wind=Math.max(0,Math.sin(t*.31)+Math.sin(t*.83)*.6-.5);                                 // 一陣一陣的風
  L.bits.forEach((m,i)=>{ m.visible=dry; const u=m.userData; u.v+=(wind*(1.1+i*.3)-u.v)*Math.min(1,dt*1.5); if (u.v<.02) return; m.position.x+=u.v*dt*(.5+i*.1); m.position.z-=u.v*dt*.8; m.position.y=.05+Math.abs(Math.sin(t*2.2+i))*u.v*.22; m.rotation.x=-Math.PI/2+Math.sin(t*3+i)*u.v*.9; m.rotation.z+=u.v*dt*2;
    if (m.position.x>UP.x+4.2||m.position.z<UP.z-16){ m.position.set(UP.x-4,.05,UP.z+1-i*2); } });
}
function sndFar(delay){ sndBurst({fFrom:170,fTo:42,dur:2.6,vol:.17,delay,pan:fxRnd(-.6,.6),bus:SND.ambBus}); }
/* 鐵門上的公告：[標題, 下面那一行, 紙的顏色] */
const NOTICE={move:[['撤離路線','沿水圳往南|不要走橋','#d9c9a0'],['尋人','看到請帶他|到急救站','#d8d6cc'],['集合點','國小操場|上午六點','#c9d2c4'],['不要撿','路上的東西|先通報','#d9b0a0']],
  hold:[['領水時間','每天 18:00|自備容器','#bccbd2'],['尋人','已經登記的|有 41 位','#d8d6cc'],['燈火管制','天黑後請|拉上窗簾','#d9c9a0'],['徵志工','會水電的|請到里辦','#c9d2c4']],
  peace:[['回家登記','請先到里辦|確認房子','#c9d2c4'],['尋人','找到了|謝謝大家','#d8d6cc'],['清除中','有紅布的地方|先別進','#d9b0a0'],['供電時間','今晚 18:00|到 22:00','#d9c9a0']]};
const noticeTex=([t,s,c])=>canvasTex(192,256,g=>{ g.fillStyle=c; g.fillRect(0,0,192,256); g.fillStyle='#2a2a26'; g.textAlign='center'; g.font=`700 ${t.length>3?40:54}px "Noto Sans TC",sans-serif`; g.fillText(t,96,70); g.fillRect(20,92,152,4);
  s.split('|').forEach((x,i)=>{ g.font=`500 ${Math.min(27,Math.floor(170/x.length))}px "Noto Sans TC",sans-serif`; g.fillText(x,96,136+i*38); }); g.fillStyle='rgba(40,40,36,.35)'; [0,1].forEach(i=>g.fillRect(30,218+i*14,132-i*40,4)); g.fillStyle='rgba(120,110,80,.5)'; g.fillRect(0,0,26,12); g.fillRect(166,0,26,12); });
/* 店名：都是編的，只寫做什麼 */
const SHOP_SIGN=[['早餐 蛋餅 豆漿','#6a3a22'],['五金水電','#2b4a63'],['家庭理髮','#5d2f3f'],['機車修理','#3b3f44'],['便當 自助餐','#6b2c28'],['眼鏡鐘錶','#2d5547'],['影印 文具','#3a4a6a'],['洗衣 修改衣服','#4b4262'],['牛肉麵','#70301f'],['青草茶','#2f5a3a']];
/** 街上的東西都接得到影子、也都有影子；天空、燈、雨不算 */
function takeShade(g){ g.traverse(o=>{ if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.transparent){ o.receiveShadow=true; if (o.geometry.type!=='PlaneGeometry') o.castShadow=!o.userData.thin; } }); }
const _gold=new THREE.Color();
/** 白天幾點、夜裡：天的顏色、霧、看不看得到火光 */
function lightStreet(W,night){
  const c=W.sky.material.color, mood=warMood(), go=S.who&&!S.peace?(frontGo('in')?1:frontGo('out')?-1:0):0, k=night?0:Math.max(.25,Math.min(1,1-Math.max(0,(8+S.t/60)-16.5)/4));
  if (night) c.setHex(mood==='peace'?0x22324a:0x1b2733); else c.setRGB(.34*k+.04,.38*Math.pow(k,1.3)+.04,.42*Math.pow(k,1.5)+.05);
  W.fireK=S.peace?0:(mood==='move'?.38:.20)*(W.place==='front'?.65:1)*(1+go*.45)*(night?1:.25); W.fire.material.opacity=W.fireK;
  const f=scene.fog; f.color.setRGB(...(night?[.024,.031,.039]:[.20*k+.02,.225*k+.02,.245*k+.025])); f.density=night?.026:.012;
  M.hemi.color.setHex(night?0x5f7c86:0xb9c6cc); M.hemi.groundColor.setHex(night?0x14110d:0x5a564c); M.upHemi=night?1.05:.35+.42*k; M.sun.color.setHex(night?0x93a8ad:0xfff0d8); M.sun.intensity=night?.30:.15+.62*k;
  const sky=skyNow(), wet=sky==='rain'; W.rain.visible=W.wet.visible=wet; W.line.forEach(m=>{ m.userData.umb.visible=wet; });
  if (wet){ c.multiplyScalar(.62); f.density*=1.7; M.sun.intensity*=.35; W.fireK*=.5; } if (sky==='fog'){ if (!night) f.color.setRGB(.44,.47,.49); f.density=.085; W.fireK=0; M.sun.intensity*=.3; }
  // 太陽從右邊的屋頂走到左邊：早上影子往左、傍晚往右，下班前那一個多小時整條街是橘色的
  const h=8+S.t/60, a=night?1.2:Math.PI*(.17+.66*Math.min(1,S.t/720)), gold=night||wet||sky==='fog'?0:Math.exp(-Math.pow((h-17.4)/1.15,2))*(sky==='clear'||sky==='hot'||S.peace?1:.6);
  M.sun.position.set(UP.x+13*Math.cos(a),5+13*Math.sin(a),UP.z-13);
  W.sky.visible=sky!=='fog'; scene.background.copy(f.color);
  if ((sky==='clear'||sky==='hot') && !night){ c.setRGB(.26*k+.03,.44*k+.03,.66*k+.04); M.sun.intensity*=1.35; }
  if (gold>.02){ _gold.setRGB(.66,.33,.12); c.lerp(_gold,gold*.7); f.color.lerp(_gold,gold*.35); scene.background.copy(f.color); M.sun.color.lerp(_gold.setHex(0xff9a4a),gold*.85); M.sun.intensity*=1+gold*.8; M.hemi.color.lerp(_gold.setHex(0xc9a48c),gold*.5); }
  W.fire.material.opacity=W.fireK; SHINE.value.copy(scene.background).lerp(c,.5).multiplyScalar(night?1.2:1.5);
  const starry=night&&!wet&&sky!=='fog', moonlit=starry&&mood!=='hold'; W.stars.visible=starry; W.moon.visible=W.halo.visible=moonlit; W.halo.material.opacity=.30; if (moonlit){ c.setHex(0x2a3c55); M.sun.intensity=.42; }      // 僵持的那幾晚沒有月亮（NIGHT_SKY 有寫）
  W.lamps.forEach(s=>{ s.visible=night; s.material.opacity=sky==='fog'?.18:wet?.5:1; }); W.drone.visible=night&&mood==='hold'; W.watch.visible=W.ember.visible=night&&mood==='hold'&&!wet;
  const G=night||S.peace?'':guardOf()===GUARD_SAY.army?'army':'police'; W.guards[0].visible=G==='army'; W.guards[1].visible=G==='police';
  const n=night?0:Math.min(5,outside()); W.line.forEach((m,i)=>{ m.visible=i<n; });
}
/** 上去和下來。第一次才蓋；鏡頭跟人都直接換過去，不要從一百公尺外跑過來 */
function prepStreet(){
  if (!renderer || (M.street && M.street.place===me().place)) return;
  if (M.street) scene.remove(M.street.g); OUT=me().place; M.street=buildStreet(OUT); M.street.g.visible=false;
}
/** 走上去之前分兩次備好：先蓋房子，再擺東西、編好車漆和網子的著色器。一次做完會頓一下 */
function prepSoon(){
  if (!renderer) return; setTimeout(prepStreet,250);
  setTimeout(()=>{ const W=M.street; if (!W || W.g.visible || W.place!==me().place) return; dressStreet(W,S.over); renderer.compile(scene,cam); },600);
}
function showStreet(on){
  document.body.classList.toggle('up',on);                     // 小手機：在街上時場景放大，才看得到街
  if (!renderer) return; const night=S.over;
  if (on) prepStreet();
  const W=M.street; if (W) W.g.visible=on;
  if (on){ dressStreet(W,night); lightStreet(W,night); passClear();
    const gone=S.who&&warDay()>1?netNow().gone:[]; W.lamps.forEach((s,i)=>s.scale.setScalar(gone.includes(NET_ST[i])?.001:1.05)); }
  else if (M.upHemi!=null){ M.upHemi=null; M.hazeSet=-1; M.hemi.color.setHex(0x5f7c86); M.hemi.groundColor.setHex(0x14110d); M.sun.color.setHex(0x93a8ad); M.sun.intensity=.30; M.hemi.intensity={main:.50,emg:.22}[M.power.mode]||.08; passClear(); }
  M.chase=false; M.player.position.set(player.pos[0],0,player.pos[1]); M.player.rotation.y=player.yaw;
  if (M.camS){ M.camS.x=player.pos[0]; M.camS.z=player.pos[1]; M.camS.yaw=player.yaw; M.camS.fly=0; }
  // 影子跟著人走：在街上時，太陽從街的另一頭斜照過來；調劑檯那盞燈的影子先不重畫（render3D）
  const t=M.sun.target; if (on){ t.position.set(UP.x,0,UP.z-5); } else { t.position.set(0,0,0); M.sun.position.set(6,18,2); }
  [t,M.sun].forEach(o=>{ o.updateMatrix(); o.updateMatrixWorld(true); });
  renderer.shadowMap.needsUpdate=true;
}
/** 地下室這一頭：白天站在車道口的那個人。走近了會看你 */
function buildGateMen(){ M.gateMen=['guard','police'].map(k=>{ const m=uniform(k,0); m.position.set(3.3,0,-12.3); m.rotation.y=.5; m.visible=false; scene.add(m); return m; }); }
function stepGateMen(dt){
  const k=S.over||S.peace||!S.started||!S.who?-1:guardOf()===GUARD_SAY.army?0:1;
  M.gateMen.forEach((m,i)=>{ m.visible=i===k; if (i===k) animate(m,dt,{look:Math.hypot(player.pos[0]-3.3,player.pos[1]+12.3)<4?lookAtXZ(m,player.pos[0],player.pos[1]):0, stand:3}); });
}
/** 每一格：遠處一閃一閃、天上慢慢走的紅點、守路口的人看來看去 */
/** 你走近的時候，他會轉頭看你；不然就看他自己的 */
const seeYou=(m,own)=>Math.hypot(player.pos[0]-m.position.x,player.pos[1]-m.position.z)<3.6?lookAtXZ(m,player.pos[0],player.pos[1]):own;
function stepStreet(dt){
  const W=M.street; if (!W || !W.g.visible) return;
  M.hemi.intensity=M.upHemi; W.t+=dt;
  if (!S.over && Math.floor(S.t/5)!==W.at){ W.at=Math.floor(S.t/5); lightStreet(W,false); }
  if (S.over && warMood()==='move' && !CALM){ W.flash=Math.max(0,W.flash-dt*2.6); if (fxRnd(0,1)<dt*.22) { W.flash=fxRnd(.5,1); sndFar(fxRnd(1.2,2.6)); } W.fire.material.opacity=Math.min(1,W.fireK+W.flash*.45); }
  if (W.drone.visible) W.drone.position.set(UP.x+Math.sin(W.t*.05)*13,15+Math.sin(W.t*.13)*1.2,UP.z-46);
  if (W.rain.visible && !CALM){ const p=W.rain.geometry.attributes.position, a=p.array; for (let i=0;i<a.length;i+=6){ let y=a[i+1]-dt*13; if (y<0) y+=10; a[i+1]=y; a[i+4]=y+.42; } p.needsUpdate=true; }
  W.guards.forEach((b,k)=>{ if (b.visible) b.children.forEach((m,i)=>animate(m,dt,{look:seeYou(m,Math.sin(W.t*.35+i*2.1)*.8),stand:i?1:0})); });
  W.line.forEach((m,i)=>{ if (m.visible) animate(m,dt,{look:seeYou(m,Math.sin(W.t*.2+i*1.7)*.6),stand:i===1?1:i===3?3:0}); });
  if (W.watch.visible){ animate(W.wm,dt,{look:seeYou(W.wm,Math.sin(W.t*.27)*.9)}); W.ember.material.opacity=.35+.65*Math.max(0,Math.sin(W.t*.9))**3; }
  stepLife(W,dt); stepPass(dt); stepWorks(W,dt);
}
