"use strict";
/* 還開著 STILL OPEN — 街上經過的人和車
   放誰出來、從哪裡到哪裡；怎麼走、怎麼讓，在 street-walk.js。每一種第一次出現才做，之後重複用。
   遇到誰由 nextMeet 決定（js/game/day-up.js）；沒有事的時候，畫面自己隨機放一組常見的。只用畫面的亂數。 */

/* 穿什麼：[衣服顏色, 躺著, 配件] */
const PASS_MAN={
  // 國軍：數位迷彩，背心是深綠的。half：只有褲子是軍服，上身穿自己的衣服
  army:[0x414b36,false,{helmet:0x3c4632,vest:0x35372a,trouser:0x3f4934,boot:true,pack:0x343c2b,camo:1}],
  bare:[0x414b36,false,{helmet:0x3c4632,vest:0x35372a,trouser:0x3f4934,boot:true,camo:1}],
  // 盟軍：乾草色的多地形、北約三色，各一種；有人只穿半身，有人整身便服
  ally1:[0x7d7154,false,{helmet:0x7b7053,vest:0x66543a,trouser:0x796d51,boot:true,pack:0x6a6148,camo:3}], ally1h:[0x3d444a,false,{cap:0x6a6148,vest:0x66543a,trouser:0x796d51,boot:true,camo:3,half:true}],
  ally2:[0x414f36,false,{helmet:0x3d4a33,vest:0x3b3a2b,trouser:0x3f4c34,boot:true,pack:0x36432d,camo:2}], ally2h:[0x8b8f92,false,{trouser:0x3f4c34,style:'short',boot:true,camo:2,half:true}],
  plain:[0x5b6670,false,{trouser:0x6f6550,cap:0x2f3438,vest:0x4b4a3e,boot:true,pack:0x3a3f3a}],
  police:[0x3a4f72,false,{cap:0x1d2a44,vest:0x1a2130,band:0xc9ccc4,trouser:0x1f2838,boot:true}],
  fireman:[0xa8802c,false,{helmet:0xd0b62c,lid:'fire',neck:false,glove:0x3a3630,band:0xe6e2c0,vest:0x96722a,trouser:0x8a6c28,boot:true}],
  civdef:[0x7a8488,false,{vest:0xd0701f,band:0xe8e2b4,cap:0xb0521c,trouser:0x343c42}],
  man:[0x6a7d8a,false,{trouser:0x353c42,style:'short'}], woman:[0x9a6d62,false,{trouser:0x3c4650,style:'bob'}], old:[0x8d8674,false,{trouser:0x4a463e,style:'thin',hair:0x8f8a84}],
  man2:[0x8a8f78,false,{trouser:0x2f3438,style:'short',cap:0x3a4a5a}], man3:[0x4a5a6e,false,{trouser:0x55504a,style:'short'}], boss:[0xb9b8ae,false,{trouser:0x2b3036,style:'thin'}], woman2:[0x6f7f9a,false,{trouser:0x2f3438,style:'tail'}], woman3:[0xa9946a,false,{trouser:0x4a3f3a,style:'bun'}], granny:[0x7a5a6e,false,{trouser:0x3a3a40,style:'bob',hair:0xa09a94}],
  stu:[0xc3c8c4,false,{trouser:0x2b3550,style:'short',pack:0x2f4a66}], stu2:[0xc3c8c4,false,{trouser:0x2b3550,style:'tail',pack:0x8a4a4a}], farmer:[0x7d8a6a,false,{trouser:0x4a4438,cap:0xb89a5a,boot:true}], worker:[0x5a6a72,false,{vest:0xc08a24,helmet:0xd6c44a,lid:'hard',trouser:0x343c42,boot:true}],
  emt:[0xa9b0ae,false,{vest:0xb0432c,band:0xe6e2c0,trouser:0x2b3036,boot:true,mask:0x9fc4d6}], medic:[0x414b36,false,{helmet:0x3c4632,vest:0x35372a,trouser:0x3f4934,boot:true,pack:0x343c2b,camo:1}], hurt:[0x414b36,false,{bonnet:0xc9c4b2,trouser:0x3f4934,boot:true,camo:1}], hurt2:[0x6e6a5e,false,{bonnet:0xbdb6a2,trouser:0x3f4934,boot:true,camo:1,half:true}],
  uav:[0x5a5650,false,{cap:0x2a2f2c,glasses:true,trouser:0x3f4934,boot:true,pack:0x2a2f2c,camo:1,half:true}], uav2:[0x414b36,false,{helmet:0x3c4632,vest:0x35372a,trouser:0x3f4934,boot:true,camo:1}], mech:[0x4b4a46,false,{cap:0x2a2f2c,camo:1,half:true,trouser:0x3f4934,boot:true,longSleeve:false}], crew:[0x353d2e,false,{helmet:0x23281f,lid:'crew',trouser:0x353d2e,boot:true}],
  guard:[0x414b36,false,{helmet:0x3c4632,vest:0x35372a,trouser:0x3f4934,boot:true,camo:1}], rider:[0x6a7d8a,false,{helmet:0x8a3a34,lid:'moto',trouser:0x353c42}],
  girl:[0xb08a58,false,{trouser:0x4a5a68,style:'tail'}], kid:[0x4f86a0,false,{child:.62,trouser:0x3b4a5a,pack:0xa04a3c}], bag:[0x5f6f5a,false,{trouser:0x40382f,pack:0x5a4a38}],
};
/* 一組人：每一個 [穿什麼, 往後多遠, 往旁邊多遠]；tool 是跟著走的東西；path 走哪裡：x 過路口、z 沿著人行道、in 走進急救站 */
const ROW2=(k,n,gap,side)=>Array.from({length:n},(_,i)=>[k,Math.floor(i/2)*gap+(i%2)*.7,i%2?side:-side]);
const PASS_WALK={
  squad:{m:ROW2('army',8,2.3,1.5), v:1.45, path:'x'}, ally1:{m:ROW2('ally1',6,2.2,1.3).map((x,i)=>[i===3?'ally1h':i===4?'plain':'ally1',x[1],x[2]]), v:1.5, path:'x'}, ally2:{m:[['ally2',0,.9],['ally2',.3,-.9],['ally2',2.6,.5],['ally2h',2.7,-.5]], tool:'dolly', v:1.3, path:'x'},
  litter:{m:[['bare',0,0],['bare',2.3,0]], tool:'litter', v:2.6, path:'x'}, dig:{m:[['army',0,.6],['bare',1.1,-.6],['bare',2.0,.5]], v:1.1, path:'x'},
  patrol:{m:[['police',0,.45],['police',.3,-.45]], v:1.2, path:'z'}, copbike:{m:[], veh:'bike', man:'police', v:3.2, path:'x'},
  firemen:{m:[['fireman',0,.5],['fireman',1.0,-.4],['fireman',2.2,.3]], v:1.15, path:'x'}, civdef:{m:[['civdef',0,0],['civdef',1.5,.7],['civdef',1.8,-.7]], tool:'cart', v:1.0, path:'z'},
  pair:{m:[['man',0,.4],['woman',.2,-.4]], v:1.05, path:'z'}, couple:{m:[['old',0,.34],['woman',.05,-.34]], v:.75, path:'z'}, one:{m:[['girl',0,0]], v:1.2, path:'z'}, old:{m:[['old',0,0]], v:.8, path:'z'},
  dogwalk:{m:[['man',0,0]], tool:'dog', v:1.05, path:'z'}, bags:{m:[['bag',0,.5],['woman',.9,-.5],['man',2.0,.4],['bag',3.0,-.3]], tool:'case', v:1.25, path:'x'}, kid:{m:[['woman',0,.32],['kid',.1,-.32]], v:1.25, path:'z'},
  pair2:{m:[['man3',0,.4],['woman2',.25,-.4]], v:1.1, path:'z'}, boss:{m:[['boss',0,0]], v:1.3, path:'z'}, students:{m:[['stu',0,.45],['stu2',.35,-.4],['stu',1.2,.2]], v:1.2, path:'z'}, farmer:{m:[['farmer',0,0]], tool:'barrow', v:.95, path:'z'}, workers:{m:[['worker',0,.5],['worker',.9,-.4]], v:1.15, path:'x'}, shop:{m:[['granny',0,0]], tool:'caddy', v:.8, path:'z'},
  // 走進急救站的：hold 是跟著走的東西離帶頭的人多遠（站裡轉彎的時候用）
  oldpair:{m:[['granny',0,.3],['old',.05,-.3]], v:.7, path:'in'}, wheel:{m:[['woman3',0,0]], tool:'chair', hold:-.72, v:.85, path:'in'}, dad:{m:[['man2',0,0],['kid',.15,.5]], v:1.3, path:'in'}, hand:{m:[['worker',0,0],['worker',.5,.5]], v:1.2, path:'in'},
  gurney:{m:[['emt',0,0],['emt',2.5,0]], tool:'gurney', hold:1.25, v:1.7, path:'in'}, litterin:{m:[['medic',0,0],['bare',2.3,0]], tool:'litter', hold:1.15, v:1.7, path:'in'}, blanket:{m:[['bare',0,.42],['bare',.05,-.42],['bare',1.9,.42],['medic',1.95,-.42]], tool:'sheet', hold:.98, v:1.35, path:'in'},
  walkw:{m:[['hurt',0,.27],['bare',.04,-.27]], v:.75, path:'in'}, walkw3:{m:[['hurt2',0,.1],['hurt',1.3,-.2],['bare',2.5,.2]], v:.8, path:'in'}, limp2:{m:[['hurt2',0,0]], tool:'stick', v:.6, path:'in'},
  uavteam:{m:[['uav',0,.45],['uav2',.5,-.45]], tool:'kit', v:1.35, path:'x'}, uavin:{m:[['uav',0,0],['uav2',.9,.3]], v:1.3, path:'in'}, mechin:{m:[['mech',0,0]], v:1.2, path:'in'}, crewin:{m:[['crew',0,.35],['crew',.5,-.35]], v:1.1, path:'in'}, medics:{m:[['medic',0,.5],['medic',1.0,-.4]], v:2.4, path:'x'},
  mailbike:{m:[], veh:'bike', man:'civdef', v:2.8, path:'x'},
  cart:{m:[['woman',0,0]], tool:'pram', v:1.1, path:'z'}, family:{m:[['man',0,.5],['woman',.3,-.5],['kid',.6,0]], v:1.0, path:'z'},
  patient:{m:[['man',0,.27],['old',.05,-.27]], v:.7, path:'in'}, mother:{m:[['woman',0,0],['kid',-.1,.5]], v:1.5, path:'in'}, limp:{m:[['man',0,0]], tool:'stick', v:.6, path:'in'},
};
const PASS_CAR={apc:{v:4.2,mil:1},apc2:{k:'apc',n:2,v:4.2,gap:15},truck:{v:5,mil:1},truck2:{k:'truck',n:2,v:4.4,gap:12},police:{v:3.6},fire:{v:6.5},amb:{v:7.5,gate:.7},amb2:{k:'amb',n:2,v:7.5,gap:8},van:{v:5.2},car:{v:5.6,civ:1},carload:{v:4.4},taxi:{v:5.2,gate:.4},bus:{v:4.8},scooter:{v:6},garbage:{v:2.2},bus2:{k:'bus',n:2,v:4.2,gap:14},white:{v:4.6},hatch:{v:5.4,civ:1,gate:.12},suv:{v:5.4,civ:1,gate:.12},mpv:{v:5,civ:1,gate:.2},pickup:{v:5,civ:1},suvload:{v:4.2,civ:1},crane:{v:3.8},digger:{v:1.6},hmv:{v:5.4,mil:1,gate:.15},hmv2:{k:'hmv',n:2,v:5,gap:9,mil:1},hmvg:{v:5.4,mil:1},hamb:{v:6.2,mil:1,gate:.7},hambx:{v:6,mil:1,drop:1},tank:{v:3.2,mil:1},tankn:{v:3,mil:1},tank2:{k:'tank',n:2,v:3,gap:15,mil:1},ifv:{v:3.8,mil:1},ifvn:{v:3.6,mil:1},ifv2:{k:'ifv',n:2,v:3.6,gap:12,mil:1},mule:{v:4.2,mil:1,drop:1},mulec:{v:4.4,mil:1},pickmed:{v:5.6,mil:1,drop:1},pickmil:{v:5.4,mil:1},
  white3:{k:'white',n:3,v:4.6,gap:8.5}};
/* 自己會經過的：d 白天、n 夜裡、p 停火的基本款，再加上戰局（move／hold）、剛挨打（hit）、地點。盟軍與傳聞裡的人不會自己出現，要「看一下來往的人」才會遇到 */
const PASS_COMMON={d:['car','pair','one','scooter','old','patrol','van','civdef','couple','taxi'], n:['pair','one','patrol','truck','civdef','scooter'], p:['car','family','pair','couple','bags','scooter','taxi','kid','dogwalk','garbage'],
  dmove:['truck','carload','bags','bus','bags','truck2','squad','amb','cart','patient'], dhold:['dogwalk','copbike','kid','dig','firemen','old','squad','cart','patient'], nmove:['truck2','squad','amb','apc','bags','patient'], nhold:['squad','patrol','dogwalk','police','one'],
  hit:['fire','amb','amb2','firemen','litter','dig','civdef'], front:['squad','apc','litter','amb','dig'], city:['taxi','bus','police','copbike','scooter'], rural:['van','old','scooter','couple'], town:['van','kid','dogwalk']};
/* 離前線多遠（postNow 的 0–3），路上常見的是什麼：後面是民車、救護車、救災的車、沒有武裝的悍馬；越往前，戰車和履帶車越多，載人的方式越簡單 */
const PASS_NEAR=[
  ['hatch','suv','mpv','pickup','car','hatch','suv','mpv','scooter','pair2','boss','students','farmer','workers','shop','crane','digger','hmv','hmv','hamb','amb','amb','patient','mother','oldpair','wheel','dad','hand'],
  ['hatch','suv','mpv','pickup','suvload','scooter','pair2','workers','crane','hmv','hmv','hmv2','hmvg','hamb','hamb','amb','truck','patient','mother','wheel','dad','hand','walkw','uavteam'],
  ['hmvg','hmvg','hmv2','apc','ifv','ifv','ifv2','tank','truck','pickmil','pickmil','hambx','hambx','pickmed','mulec','litterin','walkw','walkw','limp2','uavteam','medics','squad','suvload'],
  ['tankn','tankn','tank2','ifvn','ifvn','ifv2','hmvg','apc','mule','mule','pickmed','pickmed','pickmil','hambx','walkw','walkw3','limp2','litterin','blanket','uavteam','uavteam','medics','squad'],
];
/* 線推進來的那天：撤下來的人和傷兵多；退出去的那天：往前送的車多 */
const PASS_GO={in:['walkw','walkw3','suvload','carload','bags','limp2'], out:['truck2','tank','ifv2','hmv2','truck2','pickmil']}, CIVIL=new Set(['car','taxi','van','scooter','bus','garbage','dogwalk','old','couple','kid','pair','one','family','cart','copbike','patrol','police','civdef','patient','bags','amb','fire','firemen']), INDOORS=new Set(['kid','bus','taxi','van','dig','old','hatch','suv','mpv','pickup','pair2','boss','students','farmer','workers','shop','crane','digger','mother','wheel','dad','hand','oldpair','uavteam']);
function passNow(){
  const C=PASS_COMMON, t=S.over?'n':'d', night=S.over, hit=S.strikes?C.hit:[], sky=skyNow(), at=postNow().t;
  if (S.peace) return [...C.p,'hatch','suv','mpv','pickup','pair2','students','crane','workers'];
  const go=S.who&&frontGo('in')?PASS_GO.in:S.who&&frontGo('out')?PASS_GO.out:[], N=PASS_NEAR[at];
  let L=[...C[t],...C[t+warMood()],...(C[me().place]||[])]; if (at>1) L=L.filter((k,i)=>!CIVIL.has(k)||(at<3&&i%4===0)); L=[...L,...N,...(at>1?N:[]),...hit,...hit,...go.filter(k=>at||!/tank|ifv/.test(k))]; if (night) L=L.filter(k=>!INDOORS.has(k));
  return sky==='rain'?L.filter(k=>!['dogwalk','old','couple','kid','pair2','students','farmer','shop'].includes(k)):L;
}

const wheelsOn=(L,xs,w,r)=>xs.forEach(x=>[-1,1].forEach(q=>{ const o=rod(r,.22,0x0e1112,{seg:14,rough:.95}); o.position.set(x,r,q*w); o.rotation.x=Math.PI/2; L.push(o); const h=rod(r*.5,.24,0x596062,{seg:10,rough:.5,metal:.4}); h.position.copy(o.position); h.rotation.x=Math.PI/2; L.push(h); }));
/* 跟著走的東西：位置相對於第一個人 */
const TOOL={
  cart(b,L){ b(1.1,.07,.66,0x5c6a70,1.0,.42,0); b(.05,.9,.6,0x5c6a70,.46,.8,0); b(.5,.36,.5,0x8a7a5e,1.15,.64,0); b(.36,.5,.3,0x3f7a8a,.75,.7,.1); wheelsOn(L,[1.35,.65],.3,.14); },
  dolly(b,L){ b(1.3,.07,.7,0x3e4a44,1.1,.3,0); [.55,.95].forEach((y,i)=>[-.3,.3].forEach((x,k)=>b(.56,.38,.56,(i+k)%2?0xb5b09c:0x6f7a62,1.1+x,y,0))); b(.57,.05,.57,0xa23a30,.8,.97,0); wheelsOn(L,[1.5,.7],.32,.14); },
  litter(b,L){ litterMan(L,-1.15,.86,0); },
  sheet(b,L){ pad(L,1.9,.06,.62,0x6a6f5a,-.98,.62,0,{r:.03,rough:1}); pad(L,1.3,.20,.42,0x7a7460,-1.1,.74,0,{r:.09,rough:1}); lens(L,0xb08a6c,-.30,.74,0,.11,.10,.09,DULL); lens(L,0xc9c4b2,-.26,.77,0,.11,.085,.095,DULL); },
  gurney(b,L){ pad(L,1.95,.08,.58,0xc9ccc8,-1.25,.80,0,{r:.03}); pad(L,1.35,.20,.48,0xb7c4c8,-1.42,.92,0,{r:.09,rough:1}); lens(L,0xb08a6c,-.52,.95,0,.11,.10,.09,DULL); lens(L,0x2a2420,-.48,.98,0,.11,.09,.095,DULL); pad(L,.32,.07,.44,0xe0e2dc,-.50,.87,0,{r:.03}); [-.25,.25].forEach(z=>{ pipe(L,[-.5,.78,z],[-1.9,.18,z],.02,0x8d979a); pipe(L,[-2.0,.78,z],[-.6,.18,z],.02,0x8d979a); pipe(L,[-.5,1.02,z*1.2],[-1.9,1.02,z*1.2],.014,0xb4bab8); }); wheelsOn(L,[-.6,-1.9],.26,.09); pipe(L,[-2.1,.8,.2],[-2.1,1.75,.2],.012,0xb4bab8); pad(L,.05,.20,.13,0xdfe5e0,-2.05,1.68,.2,{r:.03}); },
  chair(b,L){ pad(L,.44,.05,.44,0x2f4a66,.72,.50,0,{r:.02}); pad(L,.05,.46,.44,0x2f4a66,.50,.76,0,{r:.02}); [-.27,.27].forEach(z=>{ carPut(L,geo('wcW',()=>new THREE.TorusGeometry(.29,.018,5,18)),0x1b2022,{at:[.62,.31,z]}); pipe(L,[.46,.96,z*.8],[.34,.96,z*.8],.016,0x8d979a); pipe(L,[.90,.62,z],[.50,.66,z],.02,0x8d979a); }); wheelsOn(L,[1.02],.24,.07);
    pad(L,.26,.50,.38,0x7a6a5a,.64,.80,0,{r:.10,rough:1}); pad(L,.46,.16,.36,0x4a5058,.82,.60,0,{r:.07,rough:1}); pad(L,.14,.42,.32,0x4a5058,1.02,.34,0,{r:.05,rough:1}); lens(L,0xb08a6c,.66,1.17,0,.10,.12,.09,DULL); lens(L,0xa09a94,.63,1.22,0,.11,.10,.10,DULL); },
  kit(b,L){ pad(L,.34,.44,.16,0x2a2f2c,.05,.50,.78,{r:.04}); pad(L,.30,.10,.30,0x3a4038,-.45,1.22,-.70,{r:.03}); [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([x,z])=>pipe(L,[-.45,1.26,-.70],[-.45+x*.2,1.28,-.70+z*.2],.012,0x1b2022)); },
  barrow(b,L){ pad(L,.75,.30,.56,0x3f6a4c,.95,.58,0,{r:.06}); [-.24,.24].forEach(z=>pipe(L,[.28,.84,z],[1.3,.34,z],.02,0x6a5a42)); wheel(L,1.42,.19,.001,.07); for (let i=0;i<5;i++) lens(L,[0x6a8a58,0x8a7a4a][i%2],.72+i*.11,.76,(i%2?.12:-.10),.15,.10,.14,{rough:1}); },
  caddy(b,L){ pad(L,.26,.54,.34,0x7a3f4a,-.46,.42,.16,{r:.05,rough:.8}); pipe(L,[-.40,.68,.16],[-.12,.92,.20],.014,0x8d979a); wheelsOn(L,[-.5],.0,.08); },
  dog(b){ const c=0x9a7748; b(.5,.2,.2,c,.75,.38,.5); b(.2,.2,.18,c,1.05,.52,.5); b(.12,.09,.1,0x4a3826,1.18,.49,.5); [[.56,.42],[.56,.58],[.92,.42],[.92,.58]].forEach(([x,z])=>b(.06,.3,.06,c,x,.15,z)); const t=b(.24,.05,.05,c,.42,.5,.5); t.rotation.z=-.6; const r=b(.9,.015,.015,0x7a2a2a,.5,.72,.35); r.rotation.z=-.5; },
  case(b,L){ [[-.5,.5,0x6b3b36],[-1.5,-.5,0x34506a],[-2.6,.4,0x59504a]].forEach(([x,z,c])=>{ placeOn(L,x-.1,0,z+.34,Math.PI/2,l=>suitcase(l,c)); }); },
  pram(b,L){ b(.75,.36,.44,0x3f5a78,.75,.66,0); b(.3,.55,.3,0x8a929a,.75,.95,0); b(.5,.04,.4,0x20262a,.35,.98,0); wheelsOn(L,[1.0,.5],.22,.14); },
  stick(b){ const a=b(.04,1.2,.04,0x8a6a44,.22,.6,.34); a.rotation.z=.12; b(.3,.1,.14,0xb0aca0,.24,.06,.34); },
};
function passBake(make){ const L=[], b=(w,h,d,c,x,y,z,o)=>{ const m=box(w,h,d,c,{rough:.8,...o}); m.position.set(x,y,z); L.push(m); return m; }; make(b,L);
  L.forEach(o=>o.updateMatrixWorld(true)); const m=new THREE.Mesh(bakeGeo(L,o=>o.matrixWorld,false,true),bakedShader(new THREE.MeshStandardMaterial({vertexColors:true}))); m.castShadow=true; m.userData.nav=0; return m; }

/** 街上的人：同一種人有好幾款打扮（js/looks.js），同一款只捏一個，其他的共用 */
const uniform=(w,i)=>{ const [n,c,kit]=outfitOf(w,i); return person(c,false,{...kit, share:w+n}); };
/* 民車的顏色；越靠近前線，車身蒙的灰越厚，越可能有彈孔 */
const CIV_COL=[0x5d6f7c,0xa9adac,0x7a3a34,0x3c4650,0x6a7a5c,0x8a7a58,0xc4c6c0,0x40586e], DIRT=[.10,.30,.62,.88], HOLED=[0,.15,.6,.85];
function dressCar(k,n){
  const C=PASS_CAR[k]||{}, at=Math.max(0,postNow().t), shot=at&&fxRnd(0,1)<HOLED[at]*(C.mil?.7:1);
  return carBake(L=>VEH[C.k||k||n](0,L,...(C.civ&&k!=='suvload'?[CIV_COL[Math.floor(fxRnd(0,CIV_COL.length))]]:[])),{camo:CAMO_CAR.test(C.k||k), dirt:DIRT[at]*(k==='amb'||k==='fire'?.7:1), hit:shot?Math.floor(fxRnd(3,5+at*3)):0, seed:Math.floor(fxRnd(1,1e6))});
}
/** 做一組，做一個人、一台車就停一次：出場前一格做一個，畫面才不會頓。最後回傳 {root, men, cars, v, path, len} */
function* passSteps(k){
  const root=new THREE.Group(), C=PASS_CAR[k], men=[], cars=[]; let len=0, v, path='x', tool=null;
  if (C){ const first=dressCar(k); yield; for (let i=0;i<(C.n||1);i++){ const m=i?new THREE.Mesh(first.geometry,first.material):first; m.castShadow=true; m.userData.nav=0; m.position.x=-i*(C.gap||0); root.add(m); } cars.push(first); v=C.v; len=(C.n||1)>1?C.gap:0;
    if (k==='scooter') men.push(rider(root,'rider')); if (/^mule/.test(k)){ const r=rider(root,'bare'); r.position.set(.02,.34,-.25); men.push(r); } }
  else { const W=PASS_WALK[k]; v=W.v; path=W.path;
    for (const [i,[w,back,side]] of W.m.entries()){ const m=uniform(w,i); m.position.set(-back,0,side); m.rotation.y=Math.PI/2; root.add(m); men.push(m); len=Math.max(len,back); yield; }
    if (W.veh){ const c=carBake(L=>VEH[W.veh](0,L)); yield; root.add(c); cars.push(c); men.push(rider(root,W.man)); }
    if (W.tool){ tool=new THREE.Group(); tool.add(passBake(TOOL[W.tool])); root.add(tool); } }
  // 夜裡的民車：車頭燈貼了膠帶，只留一條縫。軍車不開燈
  const lit=[]; if (C && !C.mil) for (let i=0;i<(C.n||1);i++) { const x=({bus:4.9,fire:3.8,garbage:3.7,scooter:.75,crane:3.3,digger:1.2}[C.k||k]||2.15)-i*(C.gap||0);
    const p=new THREE.Mesh(geo('spill',()=>new THREE.PlaneGeometry(3.4,4.6)),MC.spill||(MC.spill=new THREE.MeshBasicMaterial({map:headTex(),color:0xffdca0,transparent:true,opacity:.20,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}))); p.rotation.set(-Math.PI/2,0,-Math.PI/2+Math.PI); p.position.set(x+2.1,.05,0);
    const e=new THREE.Mesh(geo('slit'+(k==='scooter'),()=>new THREE.BoxGeometry(.06,.07,k==='scooter'?.16:1.5)),basicMat(0xffe2b0,1)); e.position.set(x,.72,0); root.add(p,e); lit.push(p,e); }
  root.visible=false; M.street.g.add(root); const car=!!cars.length, W=PASS_WALK[k], n=C&&C.n||1, row=car?Array.from({length:n},(_,i)=>root.children[i]):[]; let hw=0, front=0, rear=0;
  if (car){ const g=cars[0].geometry; g.computeBoundingBox(); const b=g.boundingBox; hw=Math.max(b.max.z,-b.min.z); front=b.max.x; rear=-b.min.x; }
  return {k, root, lit, men, cars:row, tool, car, hw, front, rear, gap:C&&C.gap||0, form:W?W.m.map(([w,b,q])=>[w,b,Math.abs(q)>.5?Math.sign(q)*.38:q*.9]):[], v, path, len, at:postNow().t, used:0};
}
/** 車頭燈照在地上：左右各一束，四周都淡出，不會看到貼片的邊 */
const headTex=()=>canvasTex(64,96,c=>{ c.fillStyle='#000'; c.fillRect(0,0,64,96); c.globalCompositeOperation='lighter'; [22,42].forEach(x=>{ c.save(); c.translate(x,30); c.scale(.62,1.25); const g=c.createRadialGradient(0,-8,1,0,0,30); g.addColorStop(0,'#aaa'); g.addColorStop(.4,'#555'); g.addColorStop(1,'#000'); c.fillStyle=g; c.beginPath(); c.arc(0,0,30,0,7); c.fill(); c.restore(); }); });
function rider(root,w){ const [,c,kit]=outfitOf(w,0), m=person(c,false,{...kit,sit:true,lo:true}); m.position.set(-.34,.24,0); m.rotation.y=Math.PI/2; root.add(m); m.userData.still=true; return m; }
/** 做好的留著重複用；離前線的距離變了要重做，太多就把最久沒出來的丟掉。民車每一種留兩台不同顏色的 */
const PASS_KEEP=22; let passUsed=0;
const makePass=k=>{ const g=passSteps(k); let r=g.next(); while (!r.done) r=g.next(); return r.value; };
const passId=k=>PASS_CAR[k]&&PASS_CAR[k].civ?k+'#'+Math.floor(fxRnd(0,2)):k;
/** 自己會經過的下一組，快出場的時候先挑好，一格做一點（M.passNext） */
function passWarm(){
  const N=M.passNext||(M.passNext={}), pool=M.pass||(M.pass={}); if (N.done) return;
  if (!N.k){ const L=passNow(); N.k=L[Math.floor(fxRnd(0,L.length))]; N.id=passId(N.k); N.at=postNow().t; const old=pool[N.id]; if (old&&(!PASS_CAR[N.k]||old.at===N.at||M.passOn.includes(old))){ N.done=true; return; } if (old) passDrop(N.id); N.g=passSteps(N.k); return; }
  const r=N.g.next(); if (r.done){ N.done=true; if (pool[N.id]) passBin(r.value); else pool[N.id]=r.value; }
}
function passGet(k,id=passId(k)){
  const pool=M.pass||(M.pass={}), on=M.passOn, old=pool[id];
  if (old && on.includes(old)) return null; if (old && PASS_CAR[k] && old.at!==postNow().t) passDrop(id);
  const o=pool[id]||(pool[id]=makePass(k)); o.used=++passUsed;
  const L=Object.keys(pool); if (L.length>PASS_KEEP){ const x=L.filter(n=>pool[n]!==o&&!on.includes(pool[n])).sort((a,b)=>pool[a].used-pool[b].used)[0]; if (x) passDrop(x); }
  return o;
}
function passDrop(id){ const o=M.pass[id]; delete M.pass[id]; passBin(o); }
function passBin(o){ M.street.g.remove(o.root); [...o.root.children,...(o.tool?o.tool.children:[])].forEach(m=>{ if (m.userData.nav===0){ m.geometry.dispose(); m.material.dispose(); } }); }

/* 開進來的車：從路口轉進來，停在門口，放人下來，再倒車出去。橫桿升起來的那一段在 stepBoom */
const LANE=.62, PASS_FAR=27;
/** 走路的一組從哪裡到哪裡：沿著橫路、往北邊那條街、或走進急救站 */
function walkPath(o){
  const q=fxRnd(0,1)<.5?1:-1, dir=fxRnd(0,1)<.5?1:-1, X=(d,a)=>d>0?[UP.x+a*10,UP.z+CROSS[0]+.15]:[UP.x+a*14,UP.z+CROSS[1]-.05];
  if (o.path==='x') return [X(dir,-dir),X(dir,dir),q];
  if (o.path!=='z') return [X(fxRnd(0,1)<.5?1:-1,q),doorUp(),q];
  const end=[UP.x+q*4.6,UP.z-36], a=fxRnd(0,1)<.6?[UP.x+q*4.7,UP.z+8]:X(1,q);      // 從轉角後面走出來
  return dir>0?[end,a,q]:[a,end,q];
}
/** 車怎麼走：轉進來停在門口放人、在路口轉彎、或直直開過去。回傳往哪一邊開 */
function carPath(o,k,on){
  const C=PASS_CAR[k]||{}, P=postNow(), zc=(CROSS[0]+CROSS[1])/2, big=on.find(c=>c.car&&(c.hw>1.3||o.hw>1.3));
  const dir=big&&!big.gate?(Math.cos(big.ry)>0?1:-1):fxRnd(0,1)<.5?1:-1;      // 戰車很寬，跟對向會車會擦到：同一個方向走，而且靠路中間
  const z=UP.z+zc+dir*(1.5-2*Math.max(0,o.hw-1.15)), from=[UP.x-dir*PASS_FAR,z], to=[UP.x+dir*(PASS_FAR+4),z];      // 靠右走：往右開的在靠近你的這一側
  o.turn=o.gate=false;
  if (C.gate && ['check','hard'].includes(P.k) && !on.some(x=>x.drop) && fxRnd(0,1)<C.gate){ const x=UP.x+LANE; o.drop=k==='amb'||k==='hamb'?'gurney':['patient','mother','oldpair','dad'][Math.floor(fxRnd(0,4))];
    o.gate=true; o.pts=[from,[x-dir*3.6,z],[x-dir*.9,z+1.6],[x,UP.z-10.6],[x,UP.z-3.9,6.5],[x,UP.z-11.5,0,1],[x-dir*.8,z+1.0,0,1],[x-dir*4.2,z,.6,1],to]; }
  else if (PASS_CAR[k] && P.t<2 && !big && o.cars.length===1 && o.hw<1.15 && !M.street.works.fix && fxRnd(0,1)<.38){      // 在路口轉彎：往北邊那條街去，或從那邊出來
    o.turn=true; const nx=UP.x+.95, sx=UP.x-.95, nz=UP.z+CROSS[1], cz=z-(dir>0?1.3:.9);
    o.pts=fxRnd(0,1)<.5?[from,[nx-dir*3.4,z],[nx-dir,cz],[nx,nz-1.6],[nx,UP.z-46]]:[[sx,UP.z-46],[sx,nz-1.4],[sx+dir,cz],[sx+dir*3.6,z],to]; return dir; }
  else { o.pts=[from,[UP.x+dir*(PASS_FAR+o.len+4),z]];
    if (C.drop && P.t>1 && !on.some(x=>x.drop)){ o.drop=k==='mule'?'litterin':['litterin','walkw','blanket'][Math.floor(fxRnd(0,3))]; o.pts.splice(1,0,[UP.x-dir*.5,z,5]); } }
  on.forEach(c=>{ if (c.car&&!c.turn&&Math.cos(c.ry)*dir>0){ const b=(c.x-UP.x)*dir-c.len-c.rear-o.front-9; if (b<(from[0]-UP.x)*dir) from[0]=UP.x+dir*b; } });      // 前面那台還沒開遠：從更後面來
  return dir;
}
/** 放一組出來走一趟。不給名字就挑一組常見的。畫面關著的時候什麼都不做 */
function passBy(k){
  const W=renderer&&M.street; if (!W || !W.g.visible) return;
  const on=M.passOn||(M.passOn=[]); let id;
  if (!k){ const N=M.passNext||{}; if (N.k&&N.at===postNow().t){ k=N.k; if (N.done) id=N.id; } else { const L=passNow(); k=L[Math.floor(fxRnd(0,L.length))]; } M.passNext=null; if (on.some(o=>o.k===k)) return; }
  const o=passGet(k,id); if (!o) return;
  o.hold=0; o.sp=o.v; o.drop=null; o.by=null; o.hide=false; o.stop=o.dive=0;
  if (!o.car){ let from,to,q,n=0; do [from,to,q]=walkPath(o); while (n++<5&&SB.some(b=>Math.hypot(b.x-from[0],b.z-from[1])<2.4));      // 起點有人就換一個地方出場
    o.R=swRoute(from,to); walkGo(o); sndPass(k,0,Math.sign(to[0]-from[0])||q,o.R.len/o.v); return; }
  const dir=carPath(o,k,on); passGo(o); const d=Math.hypot(o.pts[1][0]-o.x,o.pts[1][1]-o.z); sndPass(k,(PASS_CAR[k]||{}).v||0,dir,(o.drop?d+12:d)/o.v);
}
const doorUp=()=>[UP.x+.9,UP.z+8.7];
function passGo(o){ o.i=1; o.rev=false; o.stuck=o.jam=0; o.for=null; o.x=o.pts[0][0]; o.z=o.pts[0][1]; o.ry=Math.atan2(-(o.pts[1][1]-o.z),o.pts[1][0]-o.x); o.root.visible=true; o.lit.forEach(m=>{ m.visible=S.over; }); M.passOn.push(o); }
/** 走路的一組出發。keep：靠右邊走 */
function walkGo(o){ o.s=0; o.i=0; o.wait=0; o.keep=o.path==='z'?.22:0; o.pts=[]; o.x=o.z=1e6; o.root.position.set(0,0,0); o.root.rotation.y=0; o.root.visible=true; if (o.tool) o.tool.visible=false;
  o.men.forEach(m=>{ const u=m.userData; m.visible=false;      // 第一步才出現，不會在上次離開的地方閃一下
    u.sv=u.off=null; u.limbs.lp=null; u.limbs.ry=null; }); M.passOn.push(o); }
/** 車停下來，有人下車走進急救站 */
function passOut(o){
  const k=o.drop; o.drop='out'; const p=passGet(k); if (!p) return; const near=Math.abs(o.z-(UP.z-3.9))<1; p.hold=0; p.sp=p.v; p.by=o; p.drop=null; p.hide=true;
  p.R=swRoute(near?[o.x+o.hw+.45,o.z-2.2]:[o.x-Math.cos(o.ry)*(o.rear+1.2),UP.z+(CROSS[0]+CROSS[1])/2+(o.z>UP.z+(CROSS[0]+CROSS[1])/2?3.25:-3.25)],doorUp()); walkGo(p);
}
function passClear(){ (M.passOn||[]).forEach(o=>{ o.root.visible=false; }); M.passOn=[]; M.passT=1.5; M.passNext=null; }
/* 多久來一組、最多同時幾組：後面車多，前面稀稀落落，線在動的時候又多起來 */
const passGap=()=>{ const t=postNow().t, go=S.who&&!S.peace&&(frontGo('in')||frontGo('out'))?.65:1; return fxRnd(3.5,7.5)*(1+.18*Math.max(0,t))*go*(S.over?1.4:1); };
function stepPass(dt){
  const on=M.passOn||(M.passOn=[]); M.passT=(M.passT==null?2:M.passT)-dt;
  if (M.passT<1.2&&M.passT>0&&on.length<(MOBILE()?2:3)) passWarm();
  if (M.passT<=0){ M.passT=passGap(); if (on.length<(MOBILE()?2:3)) passBy(); }
  swBodies(on,M.street);
  for (let i=on.length-1;i>=0;i--){ const o=on[i]; if (!o.car){ if (!stepWalk(o,dt,on)){ o.root.visible=false; on.splice(i,1); } continue; }
    if (o.hold>0){ o.hold-=dt; o.sp=0; brakes(o,0,dt); if (o.drop && o.drop!=='out' && o.hold<3.5) passOut(o); continue; }
    const [tx,tz,stop,rev]=o.pts[o.i], dx=tx-o.x, dz=tz-o.z, d=Math.hypot(dx,dz), gate=o.gate, bend=gate?o.i>1&&o.i<8:o.turn&&o.i>1&&o.i<4; o.rev=!!rev;
    let want=carWant(o,Math.min(o.v*(rev?.32:bend?.5:1), stop?Math.max(.5,d*1.1):99),on);
    if ((gate||o.turn)&&o.stuck<12&&(o.i===1&&d<Math.max(.6,o.sp*o.sp/6)||gate&&o.i===6&&d>1.1)&&(!carClear(o,on)||o.i===6&&SB.some(b=>b.o&&backPath(o,b.x,b.z)))){ want=0; o.stuck+=dt; }
    if (!o.sp&&o.for&&o.for.car) o.jam+=dt; else if (o.sp) o.jam=Math.max(0,o.jam-dt*5); if (o.jam>18) want=Math.min(want,1.2);
    const was=o.sp; o.sp+=Math.max(-7*dt,Math.min(2.6*dt,want-o.sp)); if (want<.12 && o.sp<.15) o.sp=0; brakes(o,(o.sp-was)/dt,dt); askRoom(o,dt);
    const s=o.sp*dt; if (s<=0) continue;
    if (d<=s){ o.x=tx; o.z=tz; if (stop) o.hold=stop; if (++o.i>=o.pts.length){ o.root.visible=false; on.splice(i,1); continue; } }
    else { o.x+=dx/d*s; o.z+=dz/d*s; const want=Math.atan2(-dz,dx)+(rev?Math.PI:0), t=Math.atan2(Math.sin(want-o.ry),Math.cos(want-o.ry)); o.ry+=t*Math.min(1,s*.75); }      // 停著的車不會原地打轉
    o.cars[0].material.userData.roll.value+=s*(rev?-1:1);
    o.root.position.set(o.x,CALM?0:Math.abs(Math.sin(o.x*1.7+o.z))*.02,o.z); o.root.rotation.y=o.ry; }
  stepBoom(dt,on);
}
/** 你一直站在車前面：四秒後守路口的人請你讓一下，白天駕駛也會按喇叭。夜裡不按，聲音傳得遠 */
function askRoom(o,dt){
  if (o.sp||!o.for||o.for.g!==M.player){ o.ask=0; return; }
  const was=o.ask||0; o.ask=was+dt; if (o.ask>30||Math.floor((was+6)/10)===Math.floor((o.ask+6)/10)) return;      // 第 4、14、24 秒，之後就等
  if (!S.over) sndHorn(o.k); if (o.ask<10 && M.street.guards.some(b=>b.visible)) say('守路口的人',S.over?'藥師，有車。往旁邊站。':'藥師，車要過，往旁邊站一點。',3600);
}
/** 踩煞車：尾燈亮起來，車頭沉一點，停住以後彈回來 */
function brakes(o,acc,dt){
  const on=o.sp<.1||acc<-.6; o.stop=(o.stop||0)+((on?1:0)-(o.stop||0))*Math.min(1,dt*(on?16:7)); o.cars[0].material.userData.stop.value=o.stop;
  if (o.cars.length>1||CALM) return; const to=Math.max(-.022,Math.min(.012,acc*.006))*(o.rev?-1:1); o.dive=(o.dive||0)+(to-(o.dive||0))*Math.min(1,dt*7); o.root.rotation.z=o.dive;
}
/** 橫桿：有車要進出才升起來 */
function stepBoom(dt,on){ const B=M.street.dress&&M.street.dress.userData.boom; if (!B) return; const up=on.some(o=>o.gate&&o.car&&o.i>=2&&o.i<8&&o.z>UP.z-15.2); B.rotation.z+=((up?-1.25:0)*B.userData.q-B.rotation.z)*Math.min(1,dt*2.6); }
function passStep(m,dt,j,k,see){ const L=m.userData.limbs; if (L) animate(m,dt,{look:see?lookAtXZ(m,see.x,see.z):Math.sin(L.t*.5+j)*.35, slump:/^(firemen|limp|walkw)/.test(k)?.6:0, carry:/^(litter|blanket|gurney)/.test(k)||k==='mother'&&!j||k==='wheel'}); }
