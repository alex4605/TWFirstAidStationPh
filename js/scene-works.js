"use strict";
/* 還開著 STILL OPEN — 街上正在做的事：修戰車的人、放無人機的人
   跟著路口的擺設一起換（dressStreet）。今天有沒有，看離前線多遠和第幾天；只管畫面。 */
/** 今天街上有沒有人在修車、有沒有人在放無人機 */
function worksNow(){
  const p=postNow(), at='work'+DAY; if (p.t<0) return {};
  return {fix:p.t>1&&warRand(at)<.65?(p.t>2||warRand(at+'k')<.4?'tankfix':'ifv'):'', fly:warRand(at+'f')<[.3,.35,.7,.8][p.t]&&skyNow()!=='rain'};
}
/** 四軸：機身、四支腳架、轉起來看不清楚的槳 */
function quad(){
  const g=new THREE.Group(), b=passBake((_,L)=>{ pad(L,.20,.07,.12,0x2a2f2c,0,0,0,{r:.03}); pad(L,.07,.06,.07,0x14181a,.10,-.05,0,{r:.02}); [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([x,z])=>{ pipe(L,[0,0,0],[x*.17,.01,z*.17],.010,0x1b2022); pipe(L,[x*.17,-.01,z*.17],[x*.17,.04,z*.17],.016,0x3a4038); pipe(L,[x*.06,-.03,z*.05],[x*.09,-.12,z*.09],.006,0x1b2022); }); });
  g.add(b); g.userData.fan=[[1,1],[1,-1],[-1,1],[-1,-1]].map(([x,z])=>{ const m=new THREE.Mesh(geo('fan',()=>new THREE.CircleGeometry(.11,12).rotateX(-Math.PI/2)),MC.fan||(MC.fan=new THREE.MeshBasicMaterial({color:0x8d979a,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false}))); m.position.set(x*.17,.045,z*.17); g.add(m); return m; }); return g;
}
function buildWorks(W,D,L,p,night){
  const now=worksNow(), K=W.works={men:[], drone:null, arc:null};
  const man=(w,x,z,ry,o)=>{ const m=uniform(w,0); m.position.set(...at3(x,0,z)); m.rotation.y=ry; D.add(m); K.men.push([m,o]); return m; };
  if (now.fix){      // 一側的履帶拆下來攤在地上，引擎蓋掀著，兩三個人圍著修
    const c=carBake(l=>VEH[now.fix](0,l),{camo:true,dirt:DIRT[p.t],hit:6,seed:DAY*7+3}); c.position.set(...at3(.15,0,-26.6)); c.rotation.y=-Math.PI/2+.22; D.add(c);
    for (let i=0;i<20;i++) pad(L,.55,.05,.155,i%2?0x2b2c2a:0x35352f,...at3(2.9-i*.012,.04,-23.2-i*.18),{r:.01,rough:1}); pad(L,.7,.34,.36,0x8a3a2c,...at3(-2.5,.17,-22.9),{r:.03}); pad(L,.5,.05,.3,0x8d979a,...at3(-2.5,.36,-22.9),{r:.01}); [0,1].forEach(i=>carPut(L,geo('drumF',()=>new THREE.CylinderGeometry(.28,.28,.86,14)),[0x4f5942,0x6b4a2c][i],{rough:.8,at:at3(-3.1+i*.1,.43,-23.9-i*.65)})); pipe(L,at3(2.0,0,-22.4),at3(1.3,1.5,-23.2),.03,0x8d979a);
    man('mech',1.75,-22.1,Math.PI+.35,{work:1}); man('mech',-1.9,-22.6,Math.PI-.5,{work:1}); man('crew',-.9,-21.9,2.5,{stand:1});
    if (!night){ const a=glowSprite(0xbfdcff,.9,1); scene.remove(a); a.position.set(...at3(1.6,1.0,-22.75)); D.add(a); K.arc=a; } }
  if (now.fly){      // 兩個人：一個戴著眼鏡盯著畫面，一個把飛機放到地上
    const [x,z]=p.t>1?[-.45,-7.75]:[-3.15,-7.55], ci=p.t<1; man(ci?'civdef':'uav',x,z,Math.PI+.25,{work:1}); man(ci?'civdef':'uav2',x+.8,z+.15,Math.PI-.3,{}); pad(L,.52,.20,.36,0x2a2f2c,...at3(x-.55,.10,z+.1),{r:.03}); pad(L,.52,.03,.36,0x3a4038,...at3(x-.55,.30,z-.10),{r:.01,rot:[1.1,0,0]});
    const q=quad(); q.userData.home=at3(x+.35,.13,z-.75); q.position.set(...q.userData.home); D.add(q); K.drone=q; K.t=fxRnd(0,4); }
}
function stepWorks(W,dt){
  const K=W.works; if (!K) return; K.men.forEach(([m,o],i)=>animate(m,dt,{...o,work:!!o.work,look:seeYou(m,Math.sin(W.t*.3+i*1.9)*.4)}));
  if (K.arc){ const on=Math.sin(W.t*.55)>-.1; K.arc.visible=on; K.arc.material.opacity=on?(CALM?.35:fxRnd(.25,1)):0; if (!CALM) K.arc.scale.setScalar(fxRnd(.5,1.1)); }
  const q=K.drone; if (!q) return; K.t+=dt; const t=K.t%38, [hx,hy,hz]=q.userData.home, run=t>4&&t<35, up=Math.max(0,Math.min(1,(t-5.5)/3)), e=up*up*(3-2*up), away=Math.max(0,t-11), back=Math.max(0,t-25);
  // 開機 → 垂直升起 → 停一下 → 往北飛遠 → 飛回來、降落
  const far=back>0?Math.max(0,1-back/6):Math.min(1,away*away/36), down=t>31?Math.min(1,(t-31)/3.2):0, h=(2.6*e+far*7)*(1-down*down*(3-2*down)); q.visible=far<.995;
  q.position.set(hx+Math.sin(t*1.3)*.06*e+far*3, hy+h+Math.sin(t*2.1)*.03*e, hz-far*44); q.rotation.set(away>0&&far<1&&!down?(back>0?.18:-.22):0, Math.sin(t*.7)*.1*e, Math.sin(t*1.7)*.04*e);
  q.userData.fan.forEach((m,i)=>{ m.visible=run; m.scale.setScalar(.92+.08*Math.sin(t*47+i)); });
}
