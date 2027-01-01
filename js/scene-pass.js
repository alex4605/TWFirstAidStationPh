"use strict";
/* 還開著 STILL OPEN — 街上經過的人和車
   車從橫的那條路開過去，走路的人沿著人行道或過馬路。每一種第一次出現才做，之後重複用。
   遇到誰由 nextMeet 決定（js/game/day-up.js）；沒有事的時候，畫面自己隨機放一組常見的。只用畫面的亂數。 */

/* 穿什麼：[衣服顏色, 躺著, 配件] */
const PASS_MAN={
  army:[0x4c5640,false,{helmet:0x47503c,vest:0x3b4434,trouser:0x4a523e,boot:true,pack:0x3d4534}],
  bare:[0x4c5640,false,{helmet:0x47503c,vest:0x3b4434,trouser:0x4a523e,boot:true}],
  ally1:[0x8a7c60,false,{helmet:0x8c8064,vest:0x6f6549,trouser:0x857759,boot:true,pack:0x75694c}],
  ally2:[0x556048,false,{helmet:0x3a4838,vest:0x46523e,trouser:0x4f5a44,boot:true,pack:0x37452f}],
  police:[0x3a4f72,false,{cap:0x1d2a44,vest:0x1a2130,band:0xc9ccc4,trouser:0x1f2838,boot:true}],
  fireman:[0xa8802c,false,{helmet:0xd0b62c,band:0xe6e2c0,vest:0x96722a,trouser:0x8a6c28,boot:true}],
  civdef:[0x7a8488,false,{vest:0xd0701f,band:0xe8e2b4,cap:0xb0521c,trouser:0x343c42}],
  man:[0x6a7d8a,false,{trouser:0x353c42,style:'short'}], woman:[0x9a6d62,false,{trouser:0x3c4650,style:'bob'}], old:[0x8d8674,false,{trouser:0x4a463e,style:'thin',hair:0x8f8a84}],
  girl:[0xb08a58,false,{trouser:0x4a5a68,style:'tail'}], kid:[0x4f86a0,false,{child:.62,trouser:0x3b4a5a,pack:0xa04a3c}], bag:[0x5f6f5a,false,{trouser:0x40382f,pack:0x5a4a38}],
};
/* 一組人：每一個 [穿什麼, 往後多遠, 往旁邊多遠]；tool 是跟著走的東西；path 走哪裡：x 過路口、z 沿著人行道、in 走進急救站 */
const ROW2=(k,n,gap,side)=>Array.from({length:n},(_,i)=>[k,Math.floor(i/2)*gap+(i%2)*.7,i%2?side:-side]);
const PASS_WALK={
  squad:{m:ROW2('army',8,2.3,1.5), v:1.45, path:'x'}, ally1:{m:ROW2('ally1',6,2.2,1.3), v:1.5, path:'x'}, ally2:{m:[['ally2',0,.9],['ally2',.3,-.9],['ally2',2.6,.5],['ally2',2.7,-.5]], tool:'dolly', v:1.3, path:'x'},
  litter:{m:[['bare',0,0],['bare',2.3,0]], tool:'litter', v:2.6, path:'x'}, dig:{m:[['army',0,.6],['bare',1.1,-.6],['bare',2.0,.5]], v:1.1, path:'x'},
  patrol:{m:[['police',0,.45],['police',.3,-.45]], v:1.2, path:'z'}, copbike:{m:[], veh:'bike', man:'police', v:3.2, path:'x'},
  firemen:{m:[['fireman',0,.5],['fireman',1.0,-.4],['fireman',2.2,.3]], v:1.15, path:'x'}, civdef:{m:[['civdef',0,0],['civdef',1.5,.7],['civdef',1.8,-.7]], tool:'cart', v:1.0, path:'z'},
  pair:{m:[['man',0,.4],['woman',.2,-.4]], v:1.05, path:'z'}, couple:{m:[['old',0,.34],['woman',.05,-.34]], v:.75, path:'z'}, one:{m:[['girl',0,0]], v:1.2, path:'z'}, old:{m:[['old',0,0]], v:.8, path:'z'},
  dogwalk:{m:[['man',0,0]], tool:'dog', v:1.05, path:'z'}, bags:{m:[['bag',0,.5],['woman',.9,-.5],['man',2.0,.4],['bag',3.0,-.3]], tool:'case', v:1.25, path:'x'}, kid:{m:[['woman',0,.32],['kid',.1,-.32]], v:1.25, path:'z'},
  mailbike:{m:[], veh:'bike', man:'civdef', v:2.8, path:'x'},
  cart:{m:[['woman',0,0]], tool:'pram', v:1.1, path:'z'}, family:{m:[['man',0,.5],['woman',.3,-.5],['kid',.6,0]], v:1.0, path:'z'},
  patient:{m:[['man',0,.27],['old',.05,-.27]], v:.7, path:'in'}, mother:{m:[['woman',0,0],['kid',-.1,.5]], v:1.5, path:'in'}, limp:{m:[['man',0,0]], tool:'stick', v:.6, path:'in'},
};
const PASS_CAR={apc:{v:4.2},apc2:{k:'apc',n:2,v:4.2,gap:15},truck:{v:5},truck2:{k:'truck',n:2,v:4.4,gap:12},police:{v:3.6},fire:{v:6.5},amb:{v:7.5},amb2:{k:'amb',n:2,v:7.5,gap:8},van:{v:5.2},car:{v:5.6},carload:{v:4.4},taxi:{v:5.2},bus:{v:4.8},scooter:{v:6},garbage:{v:2.2},bus2:{k:'bus',n:2,v:4.2,gap:14},white:{v:4.6},white3:{k:'white',n:3,v:4.6,gap:8.5}};
/* 自己會經過的：d 白天、n 夜裡、p 停火的基本款，再加上戰局（move／hold）、剛挨打（hit）、地點。盟軍與傳聞裡的人不會自己出現，要「看一下來往的人」才會遇到 */
const PASS_COMMON={d:['car','pair','one','scooter','old','patrol','van','civdef','couple','taxi'], n:['pair','one','patrol','truck','civdef','scooter'], p:['car','family','pair','couple','bags','scooter','taxi','kid','dogwalk','garbage'],
  dmove:['truck','carload','bags','bus','bags','truck2','squad','amb','cart','patient'], dhold:['dogwalk','copbike','kid','dig','firemen','old','squad','cart','patient'], nmove:['truck2','squad','amb','apc','bags','patient'], nhold:['squad','patrol','dogwalk','police','one'],
  hit:['fire','amb','amb2','firemen','litter','dig','civdef'], front:['squad','apc','litter','amb','dig'], city:['taxi','bus','police','copbike','scooter'], rural:['van','old','scooter','couple'], town:['van','kid','dogwalk']};
function passNow(){
  if (S.peace) return PASS_COMMON.p; const C=PASS_COMMON, t=S.over?'n':'d', night=S.over, hit=S.strikes?C.hit:[], sky=skyNow();
  let L=[...C[t],...C[t+warMood()],...hit,...hit,...(C[me().place]||[])]; if (night) L=L.filter(k=>!['kid','bus','taxi','van','dig','old'].includes(k));
  return sky==='rain'?L.filter(k=>!['dogwalk','old','couple','kid'].includes(k)):L;
}

/* ---------- 車 ----------
   車頭朝 +x，輪子著地在 y=0。 */
const wheelsOn=(L,xs,w,r)=>xs.forEach(x=>[-1,1].forEach(q=>{ const o=rod(r,.22,0x0e1112,{seg:14,rough:.95}); o.position.set(x,r,q*w); o.rotation.x=Math.PI/2; L.push(o); const h=rod(r*.5,.24,0x596062,{seg:10,rough:.5,metal:.4}); h.position.copy(o.position); h.rotation.x=Math.PI/2; L.push(h); }));
const VEH={
  apc(b,L){ const c=0x4b553f, d=0x3d4633; b(6.6,.95,2.5,c,0,1.15,0); const a=b(1.5,.9,2.42,shadeHex(c,1.08),3.3,1.1,0); a.rotation.z=-.5; b(5.4,.42,2.1,shadeHex(c,1.06),-.3,1.82,0); b(1.5,.42,1.3,d,-.5,2.2,0); b(1.9,.10,.10,0x1c211b,.9,2.3,0); b(.5,.5,.5,d,-.6,2.6,.1); b(.7,.5,.9,0x5a6350,-3.1,1.5,0);
    [-1,1].forEach(q=>{ b(5.8,.10,.14,d,0,1.5,q*1.3); b(.6,.28,.1,0x14181a,2.3,1.72,q*1.06); b(1.2,.4,.3,0x6a6248,-1.6,1.75,q*1.15); }); wheelsOn(L,[2.5,.95,-.75,-2.3],1.18,.55); },
  truck(b,L){ const c=0x4f5942; b(7.2,.30,2.2,0x23292a,0,.95,0); b(1.9,1.5,2.3,c,2.6,1.8,0); b(.10,.66,1.9,0x141b1e,3.58,2.1,0); b(.9,.7,2.0,c,3.7,1.3,0); b(4.9,.7,2.4,shadeHex(c,.9),-1.0,1.45,0); b(4.8,1.25,2.3,0x59604a,-1.0,2.4,0); [-2.6,-1.5,-.4,.7].forEach(x=>b(.07,1.3,2.36,0x4a5140,x,2.42,0)); wheelsOn(L,[2.9,-1.2,-2.4],1.05,.52); },
  fire(b,L){ const c=0xa02a22; b(7.4,1.3,2.35,c,0,1.35,0); b(1.9,1.1,2.3,c,2.7,2.3,0); b(.1,.75,2.0,0x141b1e,3.67,2.4,0); b(5.2,.9,2.3,0xb4b9b6,-1.0,2.2,0); [-1,1].forEach(q=>{ b(7.3,.14,.02,0xd9d5c2,0,1.3,q*1.19); [-2.6,-1.2,.2].forEach(x=>b(1.2,.9,.03,0x8a9190,x,2.15,q*1.16)); b(.8,.5,.03,0x141b1e,2.7,2.45,q*1.16); }); b(5.4,.10,.5,0x9aa09d,-.8,2.95,.4); for (let i=0;i<9;i++) b(.06,.06,.5,0xc4c8c4,-3.2+i*.6,2.98,.4); b(.3,.2,1.7,0x6a2420,2.7,2.95,0,{emissive:0x7a1712,ei:.8}); wheelsOn(L,[2.5,-1.5,-2.6],1.08,.52); },
  amb(b,L){ const c=0xc3c9c6; b(3.6,1.75,1.95,c,-.9,1.45,0); b(1.9,.85,1.9,c,1.7,1.0,0); const a=b(.95,.85,1.8,0x141b1e,1.15,1.75,0); a.rotation.z=.35; [-1,1].forEach(q=>{ b(5.2,.20,.02,0xb0352c,0,1.05,q*.985); b(.8,.45,.02,0x1c2529,-1.4,1.85,q*.985); b(.4,.13,.02,0xa02c24,-.3,1.7,q*.985); b(.13,.4,.02,0xa02c24,-.3,1.7,q*.987); }); b(.25,.18,1.5,0x8a2620,.7,2.42,0,{emissive:0x9a1a14,ei:.8}); wheelsOn(L,[1.6,-1.7],.88,.38); },
  car(b,L,c=0x5d6f7c,top){ b(4.1,.55,1.72,c,0,.68,0); b(2.2,.52,1.55,0x171e21,-.2,1.2,0); b(1.9,.06,1.5,c,-.25,1.48,0); [-1,1].forEach(q=>{ b(.07,.5,.05,c,-.25,1.2,q*.78); b(.05,.14,.34,0xb9b6a2,2.06,.75,q*.6); b(.05,.14,.34,0x7a2420,-2.06,.78,q*.6); }); wheelsOn(L,[1.3,-1.3],.78,.32); if (top) top(b); },
  taxi(b,L){ VEH.car(b,L,0xc09a2c); b(.3,.16,.6,0xe6dfc0,-.2,1.6,0); },
  carload(b,L){ VEH.car(b,L,0x7a5a50); b(1.9,.22,1.5,0xa9aeb0,-.2,1.65,0); b(1.5,.3,.8,0x6a5a42,-.3,1.9,.2,0); b(.5,.5,.5,0x3c5a6a,.3,1.98,-.4); b(1.3,.05,.05,0x20262a,-.4,2.3,.1); [-.9,-.2].forEach(x=>{ const o=rod(.33,.05,0x14181a,{seg:16}); o.position.set(x,2.28,-.1); o.rotation.x=Math.PI/2; L.push(o); }); },
  police(b,L){ VEH.car(b,L,0xd2d6d4); [-1,1].forEach(q=>b(3.9,.22,.02,0x2b4a86,0,.72,q*.87)); b(.24,.14,1.1,0x26407a,-.1,1.58,0,{emissive:0x2a3f9a,ei:.7}); },
  van(b,L){ b(4.5,.3,1.7,0x23292a,0,.6,0); b(1.5,1.35,1.72,0xb9beb9,1.5,1.3,0); const a=b(.1,.6,1.5,0x141b1e,2.27,1.6,0); a.rotation.z=.12; b(2.9,.5,1.75,0x4f6f86,-.8,1.0,0); [-1,1].forEach(q=>b(.6,.45,.02,0x141b1e,1.5,1.6,q*.87)); [[-1.7,-.4],[-.9,.35],[-.2,-.3],[-1.4,.45]].forEach(([x,z],i)=>b(.62,.42,.6,[0x6a8a58,0x8a7a5a,0x6a8a58,0x94624a][i],x,1.42,z)); wheelsOn(L,[1.4,-1.4],.8,.34); },
  bus(b,L){ const c=0x3f7a86; b(9.6,2.5,2.4,c,0,1.75,0); b(9.7,.5,2.42,0xc8ccc6,0,.95,0); b(.05,1.3,2.1,0x141b1e,4.82,2.1,0); b(.06,.3,1.5,0xd9a24a,4.83,2.85,0,{emissive:0xc07a20,ei:.6}); [-1,1].forEach(q=>{ for (let i=0;i<7;i++){ b(1.05,.9,.03,0x1a2428,-3.9+i*1.25,2.25,q*1.2); if (i%3) b(.3,.34,.04,[0xb08a6c,0x9a7a60][i%2],-3.9+i*1.25,2.05,q*1.195); } }); wheelsOn(L,[3.2,-2.8],1.1,.5); },
  scooter(b,L){ b(1.0,.22,.28,0x8a3a30,-.1,.48,0); b(.55,.3,.34,0x8a3a30,-.4,.68,0); b(.12,.75,.3,0x8a3a30,.48,.72,0); b(.06,.06,.66,0x20262a,.42,1.1,0); b(.5,.42,.42,0x46604a,-.78,1.0,0); wheelsOn(L,[.62,-.58],.02,.26); },
  garbage(b,L){ b(7.0,.3,2.2,0x23292a,0,.9,0); b(1.7,1.7,2.3,0xd0b83a,2.7,1.85,0); b(.1,.7,1.9,0x141b1e,3.58,2.2,0); b(4.6,1.9,2.3,0xc4a82e,-.8,2.0,0); const a=b(1.2,1.7,2.2,0x9a8426,-3.3,1.8,0); a.rotation.z=.3; [-1,1].forEach(q=>b(4.4,.4,.02,0x3f7a4c,-.8,1.7,q*1.16)); b(.3,.2,1.2,0xa8521c,2.7,2.8,0,{emissive:0xb0561a,ei:.9}); wheelsOn(L,[2.7,-1.3,-2.4],1.05,.5); },
  white(b,L){ b(4.6,1.5,1.95,0xdfe3e0,-.3,1.35,0); b(1.3,.8,1.9,0xdfe3e0,2.1,.95,0); const a=b(.8,.75,1.8,0x141b1e,1.9,1.65,0); a.rotation.z=.4; [-1,1].forEach(q=>{ b(2.6,.5,.02,0x1c2529,-.6,1.75,q*.985); b(1.2,.3,.02,0x3c7fae,-.8,1.15,q*.985); }); b(1.1,.02,1.1,0x3c7fae,-.8,2.12,0); wheelsOn(L,[1.7,-1.6],.88,.38); },
  bike(b,L){ b(.95,.05,.05,0x39464a,0,.66,0); const a=b(.6,.05,.05,0x39464a,-.1,.5,0); a.rotation.z=.8; b(.05,.55,.05,0x39464a,.5,.72,0); b(.05,.05,.5,0x20262a,.48,1.0,0); b(.34,.26,.36,0x7d8484,.78,.84,0); wheelsOn(L,[.58,-.55],.0,.33); },
};
/* 跟著走的東西：位置相對於第一個人 */
const TOOL={
  cart(b,L){ b(1.1,.07,.66,0x5c6a70,1.0,.42,0); b(.05,.9,.6,0x5c6a70,.46,.8,0); b(.5,.36,.5,0x8a7a5e,1.15,.64,0); b(.36,.5,.3,0x3f7a8a,.75,.7,.1); wheelsOn(L,[1.35,.65],.3,.14); },
  dolly(b,L){ b(1.3,.07,.7,0x3e4a44,1.1,.3,0); [.55,.95].forEach((y,i)=>[-.3,.3].forEach((x,k)=>b(.56,.38,.56,(i+k)%2?0xb5b09c:0x6f7a62,1.1+x,y,0))); b(.57,.05,.57,0xa23a30,.8,.97,0); wheelsOn(L,[1.5,.7],.32,.14); },
  litter(b){ [-.28,.28].forEach(z=>b(2.3,.045,.045,0x6a5a42,-1.15,.86,z)); b(1.8,.03,.54,0x6f7a5a,-1.15,.84,0); },
  dog(b){ const c=0x9a7748; b(.5,.2,.2,c,.75,.38,.5); b(.2,.2,.18,c,1.05,.52,.5); b(.12,.09,.1,0x4a3826,1.18,.49,.5); [[.56,.42],[.56,.58],[.92,.42],[.92,.58]].forEach(([x,z])=>b(.06,.3,.06,c,x,.15,z)); const t=b(.24,.05,.05,c,.42,.5,.5); t.rotation.z=-.6; const r=b(.9,.015,.015,0x7a2a2a,.5,.72,.35); r.rotation.z=-.5; },
  case(b,L){ [[-.5,.5,0x6b3b36],[-1.5,-.5,0x34506a],[-2.6,.4,0x59504a]].forEach(([x,z,c])=>{ b(.24,.6,.42,c,x-.1,.4,z+.34); b(.04,.4,.2,0x14181a,x-.02,.86,z+.34); }); },
  pram(b,L){ b(.75,.36,.44,0x3f5a78,.75,.66,0); b(.3,.55,.3,0x8a929a,.75,.95,0); b(.5,.04,.4,0x20262a,.35,.98,0); wheelsOn(L,[1.0,.5],.22,.14); },
  stick(b){ const a=b(.04,1.2,.04,0x8a6a44,.22,.6,.34); a.rotation.z=.12; b(.3,.1,.14,0xb0aca0,.24,.06,.34); },
};
function passBake(make){ const L=[], b=(w,h,d,c,x,y,z,o)=>{ const m=box(w,h,d,c,{rough:.8,...o}); m.position.set(x,y,z); L.push(m); return m; }; make(b,L);
  L.forEach(o=>o.updateMatrixWorld(true)); const m=new THREE.Mesh(bakeGeo(L,o=>o.matrixWorld,false,true),bakedShader(new THREE.MeshStandardMaterial({vertexColors:true}))); m.castShadow=true; m.userData.nav=0; return m; }

/** 做一組。回傳 {root, men, v, path, len} */
/** 街上的人：同一種打扮只捏兩個，其他的共用 */
const uniform=(w,i)=>{ const [c,l,kit]=PASS_MAN[w]; return person(c,l,{...kit, share:w+i%2}); };
function makePass(k){
  const root=new THREE.Group(), C=PASS_CAR[k], men=[]; let len=0, v, path='x';
  if (C){ for (let i=0;i<(C.n||1);i++){ const m=passBake(VEH[C.k||k]); m.position.x=-i*(C.gap||0); root.add(m); } v=C.v; len=(C.n||1)>1?C.gap:0;
    if (k==='scooter') men.push(rider(root,'man')); }
  else { const W=PASS_WALK[k]; v=W.v; path=W.path;
    W.m.forEach(([w,back,side],i)=>{ const m=uniform(w,i); m.position.set(-back,0,side); m.rotation.y=Math.PI/2; root.add(m); men.push(m); len=Math.max(len,back); });
    if (W.veh){ root.add(passBake(VEH[W.veh])); men.push(rider(root,W.man)); }
    if (W.tool) root.add(passBake(TOOL[W.tool])); }
  // 夜裡的民車：車頭燈貼了膠帶，只留一條縫。軍車不開燈
  const lit=[]; if (C && !/apc|truck/.test(k)) for (let i=0;i<(C.n||1);i++) { const x=({bus:4.9,fire:3.8,garbage:3.7,scooter:.75}[C.k||k]||2.15)-i*(C.gap||0);
    const p=new THREE.Mesh(new THREE.PlaneGeometry(4.6,2.0),new THREE.MeshBasicMaterial({map:spillTex(),color:0xffdca0,transparent:true,opacity:.55,blending:THREE.AdditiveBlending,depthWrite:false,fog:false})); p.rotation.set(-Math.PI/2,0,-Math.PI/2+Math.PI); p.position.set(x+1.9,.05,0);
    const e=new THREE.Mesh(new THREE.BoxGeometry(.06,.07,k==='scooter'?.16:1.5),new THREE.MeshBasicMaterial({color:0xffe2b0})); e.position.set(x,.72,0); root.add(p,e); lit.push(p,e); }
  root.visible=false; M.street.g.add(root); return {k, root, lit, men, v, path, len};
}
function rider(root,w){ const [c,l,kit]=PASS_MAN[w], m=person(c,l,{...kit,sit:true,lo:true}); m.position.set(-.34,.24,0); m.rotation.y=Math.PI/2; root.add(m); m.userData.still=true; return m; }

/** 放一組出來走一趟。不給名字就挑一組常見的。畫面關著的時候什麼都不做 */
function passBy(k){
  const W=renderer&&M.street; if (!W || !W.g.visible) return;
  const pool=M.pass||(M.pass={}), on=M.passOn||(M.passOn=[]);
  if (!k){ const L=passNow(); k=L[Math.floor(fxRnd(0,L.length))]; if (on.some(o=>o.k===k)) return; }
  const o=pool[k]||(pool[k]=makePass(k)); if (on.includes(o)) return;
  const C2=PASS_CAR[k], dir=fxRnd(0,1)<.5?1:-1, q=fxRnd(0,1)<.5?1:-1, walk=!PASS_CAR[k]&&k!=='copbike', far=walk?15:27;
  // 走路的從近一點的地方開始，不用等太久
  if (o.path==='x'){ const z=UP.z+(walk?(dir>0?-13.6:-17.4):(CROSS[0]+CROSS[1])/2-dir*1.5); o.pts=[[UP.x-dir*far,z],[UP.x+dir*(far+o.len+4),z]]; }
  else if (o.path==='z'){ const x=UP.x+q*4.75; o.pts=dir>0?[[x,UP.z-22],[x,UP.z+9+o.len]]:[[x,UP.z+6],[x,UP.z-34]]; }
  else o.pts=[[UP.x+q*4.7,UP.z-20],[UP.x+q*4.7,UP.z-5],[UP.x+q*2.9,UP.z+1],[UP.x+q*.9,UP.z+8.7]];
  o.i=1; o.x=o.pts[0][0]; o.z=o.pts[0][1]; o.ry=Math.atan2(-(o.pts[1][1]-o.z),o.pts[1][0]-o.x); o.root.visible=true; o.lit.forEach(m=>{ m.visible=S.over; }); on.push(o); sndPass(k,C2?C2.v:0,Math.sign(o.pts[1][0]-o.pts[0][0])||q,Math.hypot(o.pts[1][0]-o.x,o.pts[1][1]-o.z)/o.v);
}
function passClear(){ (M.passOn||[]).forEach(o=>{ o.root.visible=false; }); M.passOn=[]; M.passT=2.5; }
const _pw=new THREE.Vector3();
function stepPass(dt){
  const on=M.passOn||(M.passOn=[]); M.passT=(M.passT==null?2:M.passT)-dt;
  if (M.passT<=0){ M.passT=fxRnd(6,13); if (on.length<2) passBy(); }
  for (let i=on.length-1;i>=0;i--){ const o=on[i], [tx,tz]=o.pts[o.i], dx=tx-o.x, dz=tz-o.z, d=Math.hypot(dx,dz), s=o.v*dt;
    if (d<=s){ o.x=tx; o.z=tz; if (++o.i>=o.pts.length){ o.root.visible=false; on.splice(i,1); continue; } }
    else { o.x+=dx/d*s; o.z+=dz/d*s; const want=Math.atan2(-dz,dx), t=Math.atan2(Math.sin(want-o.ry),Math.cos(want-o.ry)); o.ry+=t*Math.min(1,dt*4); }
    o.root.position.set(o.x,PASS_CAR[o.k]&&!CALM?Math.abs(Math.sin(o.x*1.7))*.02:0,o.z); o.root.rotation.y=o.ry;
    o.men.forEach((m,j)=>{ if (!m.userData.still) passStep(m,o.v,dt,j,o.k); }); }
}
/** 人是跟著整組移動的，自己的座標不變：把走了多遠告訴動作那邊，腳才會跟著走 */
function passStep(m,v,dt,j,k){ const L=m.userData.limbs; if (!L) return; L.lp=[m.position.x-v*dt,m.position.z]; animate(m,dt,{look:Math.sin(L.t*.5+j)*.35, slump:k==='firemen'||k==='limp'?.6:0, carry:k==='litter'||k==='mother'&&!j}); }
