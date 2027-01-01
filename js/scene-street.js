"use strict";
/* 還開著 STILL OPEN — 夜裡的地面層：車道口上去的那條街
   蓋在地下室北邊一百公尺外，第一次上去才蓋。天邊一排小燈是附近的急救站，亮著的就是今晚有回答的。
   只管畫面；能走到哪裡看 UP（js/game/night-up.js）。 */

/* 每個地點的街：[樓高最低, 最高, 多少機率是空地, 樓離路多遠] */
const STREET={rural:[2.6,4.2,.55,6.4], town:[7,13,.08,5.6], city:[14,26,0,5.6], front:[3,11,.2,5.8]};
function buildStreet(place){
  const R=mulberry(0x51e7+place.length*97), [lo,hi,gap,set]=STREET[place], L=[], g=new THREE.Group(), cx=UP.x, cz=UP.z;
  const put=(w,h,d,c,x,y,z,ry,rz,o)=>{ const m=box(w,h,d,c,{rough:.95,...o}); m.position.set(cx+x,y,cz+z); m.rotation.set(0,ry||0,rz||0); L.push(m); return m; };
  put(70,.1,110,0x1d2224,0,-.05,-30); [-1,1].forEach(q=>put(2.2,.16,100,0x2c3233,q*4.4,.03,-34));                        // 路面、人行道
  for (let i=0;i<14;i++) put(.14,.02,1.5,0x70735f,0,.02,3-i*4);                                                             // 路中間的虛線
  // 兩邊的房子：窗戶幾乎都是黑的，偶爾一格有蠟燭
  [-1,1].forEach(q=>{ for (let z=6;z>-52;){ const w=5+R()*4, h=lo+R()*(hi-lo), c=[0x343b3d,0x3b3a37,0x2f3638,0x403c38][Math.floor(R()*4)], x=q*(set+3.4);
      if (R()<gap){ z-=w; continue; }
      put(6.8,h,w-.25,c,x,h/2,z-w/2); put(6.9,.16,w-.2,shadeHex(c,.7),x,h+.05,z-w/2);
      if (place==='rural'){ const r=put(5.0,.16,w,0x4a3a34,x-q*1.6,h+.55,z-w/2,0,-q*.35); r.castShadow=false; }
      if (place==='front'&&R()<.7) put(3.0,2.2,w*.6,0x2a2e30,x-q*2.2,.5,z-w/2,R()*.5,q*.5);                                 // 垮下來的那一片
      for (let y=1.7;y<h-.7;y+=3) for (let k=1;k<w-1;k+=1.7){ const lit=y>3&&R()<.035; put(.08,1.15,.95,lit?0x8a5a2a:0x12181b,x-q*3.42,y+.3,z-k-.3,0,0,lit?{emissive:0xc98238,ei:.55}:{rough:.3}); }
      if (place!=='rural') put(.9,.10,w-.6,shadeHex(c,.8),x-q*3.7,2.9,z-w/2);                                               // 騎樓的雨遮
      z-=w+(R()<.2?1.4:0); } });
  // 身後：車道口的棚子
  put(3.4,3.0,.4,0x3b4244,-4.0,1.5,9.0); put(3.4,3.0,.4,0x3b4244,4.0,1.5,9.0); put(11.4,1.0,.5,0x30383a,0,3.5,9.0); put(4.6,2.6,.1,0x080b0c,0,1.3,9.3); put(24,9,3,0x2b3234,0,5,11.2);
  // 電線桿、停著的車、路障
  for (let i=0;i<4;i++){ const z=-3-i*13, ry=place==='front'&&i%2?.16:0; put(.20,7.4,.20,0x4a4a46,4.0,3.7,z,0,ry); put(1.7,.10,.10,0x4a4a46,4.0,7.0,z,0,ry); if (i<3) [-.7,.7].forEach(k=>put(.025,.025,13,0x0e1214,4.0+k,6.95,z-6.5)); }
  [[-3.2,-1.5,0x39484f],[-3.2,-15,0x55504a],[3.0,-22,0x4a3a3a]].forEach(([x,z,c])=>{ put(1.7,.62,4.1,c,x,.58,z); put(1.5,.55,2.1,shadeHex(c,.55),x,1.14,z+.1); [[-.8,1.3],[.8,1.3],[-.8,-1.3],[.8,-1.3]].forEach(([a,b])=>put(.2,.58,.58,0x0d1012,x+a,.29,z+b)); });
  [-1.7,0,1.7].forEach((x,i)=>put(1.5,.75,.4,0x6f746e,x,.38,-8.6,i*.07-.07));                                            // 擋車的水泥塊
  L.forEach(o=>o.updateMatrixWorld(true));
  const m=new THREE.Mesh(bakeGeo(L,o=>o.matrixWorld,false,true),bakedShader(new THREE.MeshStandardMaterial({vertexColors:true}))); m.userData.nav=0; g.add(m);
  // 天邊：跟車道口看出去的同一張，只是夜裡的顏色
  const sky=new THREE.Mesh(new THREE.PlaneGeometry(120,60),new THREE.MeshBasicMaterial({map:skyTex(),color:0x1b2733,fog:false})); sky.position.set(cx,23,cz-58); g.add(sky);
  const fire=new THREE.Mesh(sky.geometry,new THREE.MeshBasicMaterial({map:fireTex(),transparent:true,opacity:place==='front'?.2:.34,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})); fire.position.set(cx,23,cz-57.8); g.add(fire);
  // 附近的急救站：一站一盞，照點名的順序從左排到右
  const lamps=NET_ST.map((_,i)=>{ const s=glowSprite(0xffc070,1,1); scene.remove(s); s.position.set(cx-3.7+i*.82,6.6+((i*7)%5)*.62,cz-50); g.add(s); return s; });
  scene.add(g); return {g, fire, lamps, place};
}
/** 上去：第一次才蓋。鏡頭跟人都直接換過去，不要從一百公尺外跑過來 */
function showStreet(on){
  if (!renderer) return;
  if (on && (!M.street || M.street.place!==me().place)){
    if (M.street) M.street.g.visible=false;
    OUT=me().place; M.street=buildStreet(OUT); }
  if (M.street){ M.street.g.visible=on; M.street.fire.visible=!S.peace;
    const gone=S.who&&warDay()>1?netNow().gone:[]; M.street.lamps.forEach((s,i)=>{ const lit=!gone.includes(NET_ST[i]); s.scale.setScalar(lit?1.05:.001); }); }
  if (on){ M.upHemi=M.hemi.intensity; M.hemi.intensity=1.05; } else if (M.upHemi!=null){ M.hemi.intensity=M.upHemi; M.upHemi=null; }
  M.chase=false; M.player.position.set(player.pos[0],0,player.pos[1]); M.player.rotation.y=player.yaw;
  if (M.camS){ M.camS.x=player.pos[0]; M.camS.z=player.pos[1]; M.camS.yaw=player.yaw; }
}
