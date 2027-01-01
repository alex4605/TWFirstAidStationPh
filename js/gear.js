"use strict";
/* 還開著 STILL OPEN — 身上另外帶的東西：帽子、雨衣、圍裙、槍、無線電、氣瓶、腰帶、包包
   都寫在 kit 裡，由 figure.js 的 sculptPerson 最後呼叫，跟身體是同一個網格，不會多一次 draw call。
   hat：[哪一種, 顏色]；cross：背心前後的紅十字；label：背心後面那塊反光字底 */
const HAT_LOW={beret:.070,sun:.056,cone:.060,hood:.078};
function gearUp(B,kit,det,col){
  const lo=det===0, H=HEADY, hd={bone:BONE.head}, ch={bone:BONE.chest}, N=(a,b,c)=>[a,b,c][det], dark=0x1b1d1c;
  const edge=(f,s,b)=>t=>{ const a=Math.abs(t), u=Math.max(0,Math.min(1,(a-.6)/1.5)); return u<.5?f+(s-f)*u*2:s+(b-s)*(u*2-1); };
  if (kit.hat){ const [k,c]=kit.hat, L=HAT_LOW[k];
    if (k==='hood'){ B.shell(.158,edge(L,-.145,-.150),N(5,6,7),N(12,16,20),c,{k:.024,puff:.2});
      B.loft([[1.43,.135,.108],[1.49,.100,.098,0,.002],[1.53,.090,.094,0,.002],[1.575,.094,.104,0,.002]],N(8,12,16),c,{bone:BONE.chest,open:3}); }
    else B.shell(.158,edge(L,L-.016,L-.030),N(3,4,5),N(10,14,18),c,{k:.018,puff:.3});
    if (k==='beret') B.loft([[H+.082,.116,.126,.006,-.012],[H+.112,.142,.142,.024,-.014],[H+.142,.120,.122,.034,-.016],[H+.158,.060,.060,.034,-.016]],N(8,12,16),c,{...hd,dome:.2});
    if (k==='beret' && !lo) B.block(.026,.030,.008,-.050,H+.096,.118,0xc2a650,{...hd,ry:-.3});
    if (k==='sun') B.loft([[H+.050,.196,.212,0,-.006],[H+.058,.198,.214,0,-.006],[H+.074,.126,.138,0,-.008]],N(10,14,20),(t,y)=>y<H+.055?shadeHex(c,.72):c,hd);
    if (k==='cone') B.loft([[H+.098,.226,.226,0,-.008],[H+.106,.228,.228,0,-.008],[H+.166,.140,.140,0,-.008],[H+.236,.030,.030,0,-.008]],N(10,16,22),(t,y)=>Math.round((y-H)*50)%2?c:shadeHex(c,.92),{...hd,dome:.6});
  }
  if (kit.scarf!=null){                                                                               // 頭巾：包住頭髮，垂到胸前
    B.shell(.158,edge(.070,-.140,-.150),N(5,6,7),N(12,16,20),kit.scarf,{k:.020,puff:.2});
    B.loft([[1.36,.150,.136,0,.010],[1.42,.150,.128,0,.008],[1.48,.116,.112,0,.006],[1.54,.092,.098,0,.006],[1.585,.088,.098,0,.006]],N(8,12,16),(t,y)=>y<1.39?shadeHex(kit.scarf,.86):kit.scarf,{...ch,open:3}); }
  if (kit.poncho!=null){ const c=kit.poncho;                                                         // 斗篷雨衣：手臂包在裡面
    B.loft([[.60,.292,.252],[.64,.290,.250],[.84,.274,.236],[1.06,.258,.214],[1.26,.246,.186],[1.39,.222,.154],[1.45,.176,.120],[1.495,.112,.094],[1.525,.088,.088]],N(8,14,20),(t,y)=>y<.62?shadeHex(c,.7):Math.cos(t*7)>.55?shadeHex(c,.92):c,{bone:blend(BONE.chest,BONE.hip,1.0,.12),open:3}); }
  if (kit.apron!=null){ B.patch(TORSO,2.35,[[.80,.95],[.90,.95],[1.02,.92],[1.12,.84],[1.22,.52],[1.36,.44]].map(([y,w])=>[y,-w,w]),N(4,6,8),kit.apron,{bone:blend(BONE.chest,BONE.hip,1.10,.09),pad:.012});
    if (!lo){ [-1,1].forEach(s=>B.cord([[s*.074,1.35,.128],[s*.080,1.44,.096],[s*.066,1.505,.010],[0,1.52,-.074]],.006,shadeHex(kit.apron,.7),BONE.chest)); B.patch(TORSO,2.35,[[.93,.40],[1.0,.42]].map(([y,w])=>[y,-w,w]),4,shadeHex(kit.apron,.84),{bone:BONE.hip,pad:.016}); } }
  if (kit.tie!=null && !lo) B.loft([[1.17,.006,.004,0,.126],[1.20,.019,.005,0,.126],[1.38,.013,.005,0,.126],[1.45,.014,.006,0,.098],[1.475,.018,.007,0,.086]],6,kit.tie,ch);
  if (kit.label!=null) B.patch(VEST,2.6,[1.27,1.34].map(y=>[y,Math.PI-.62,Math.PI+.62]),N(2,4,6),kit.label,{...ch,pad:.009});
  if (kit.cross) [[0,1.27,.055,.018],[Math.PI,1.27,.075,.024]].forEach(([t,y,a,b])=>{ const r=kit.vest!=null?VEST:TORSO, W=a/.17, w=b/.17; B.patch(r,2.6,[y-b,y+b].map(q=>[q,t-W,t+W]),2,0xb3261e,{...ch,pad:.012}); B.patch(r,2.6,[y-a,y+a].map(q=>[q,t-w,t+w]),2,0xb3261e,{...ch,pad:.012}); });
  if (kit.belt!=null){ const at=ringAt(TORSO,2.35,.014), r=y=>{ const z=at(0,y)[1], q=at(Math.PI,y)[1]; return [y,at(Math.PI/2,y)[0],(z-q)/2,0,(z+q)/2]; };
    B.loft([r(.905),r(.950)],N(8,12,18),kit.belt,{bone:BONE.hip,e:2.35,open:3});
    B.block(.045,.15,.075,.198,.860,.005,shadeHex(kit.belt,1.25),{bone:BONE.hip}); if (!lo){ B.block(.040,.075,.055,-.196,.905,.020,shadeHex(kit.belt,1.2),{bone:BONE.hip}); B.block(.060,.060,.040,-.090,.915,.142,shadeHex(kit.belt,1.3),{bone:BONE.hip}); B.block(.046,.040,.014,0,.928,.146,0x8f9290,{bone:BONE.hip}); } }
  if (kit.mic && !lo){ B.block(.036,.062,.026,-.110,1.345,.138,dark,ch); B.cord([[-.110,1.31,.142],[-.150,1.20,.130],[-.176,1.06,.090],[-.190,.95,.040]],.005,dark,BONE.chest); }
  if (kit.rifle){ const m=new THREE.Matrix4().makeRotationZ(-.86).setPosition(.01,1.10,kit.vest!=null?.225:.170), o={...ch,m}, g1=0x232625, g2=0x2e3230;      // 步槍揹在胸前，槍口朝下
    B.block(.20,.050,.036,-.02,.002,0,dark,o); B.block(.20,.044,.042,.175,.006,0,g2,o); B.block(.16,.016,.016,.345,.010,0,g1,o);                          // 機匣、護木、槍管
    B.block(.11,.022,.024,-.165,.008,0,g1,o); B.block(.085,.082,.030,-.245,-.010,0,g2,o); B.block(.036,.082,.026,-.085,-.058,0,g2,o);                      // 伸縮槍托、握把
    B.block(.042,.070,.024,.030,-.056,0,g1,o); B.block(.040,.060,.024,.044,-.112,0,g1,o);                                                                // 彈匣：下半往前彎
    if (!lo){ B.block(.036,.020,.022,.430,.010,0,g1,o); B.block(.014,.046,.012,.290,.040,0,dark,o); B.block(.17,.012,.022,.01,.034,0,g1,o); B.block(.070,.034,.030,-.01,.056,0,g2,o); B.block(.010,.026,.024,.028,.056,0,0x4f6a70,o);      // 槍口、準星、導軌、瞄具
      [.12,.17,.22].forEach(x=>B.block(.010,.046,.046,x,.006,0,g1,o)); B.cord([[-.16,1.33,.17],[-.10,1.45,.10],[.02,1.49,-.09],[.15,1.30,-.13],[.19,1.02,.06],[.16,.94,.17]],.009,0x3a3c34,BONE.chest); } }
  if (kit.radio){ B.cord([[.100,1.36,-.235],[.108,1.66,-.255],[.120,2.02,-.300]],.006,dark,BONE.chest); B.block(.20,.22,.09,0,1.26,-.300,shadeHex(kit.pack||0x343c2b,.8),ch); if (!lo) B.block(.030,.110,.034,.120,1.38,.120,dark,ch); }
  if (kit.tank!=null){ B.loft([[.965,.030,.030,0,-.198],[.985,.064,.064,0,-.200],[1.345,.064,.064,0,-.200],[1.380,.040,.040,0,-.200],[1.415,.018,.018,0,-.200]],N(7,10,14),(t,y)=>y>1.28&&y<1.31?0xe6e2c0:kit.tank,ch); B.block(.20,.34,.030,0,1.17,-.142,dark,ch);
    if (!lo){ [-1,1].forEach(s=>B.cord([[s*.095,1.02,-.13],[s*.130,1.10,.085],[s*.108,1.32,.150],[s*.094,1.455,.066],[s*.090,1.42,-.12]],.014,dark,BONE.chest)); B.block(.110,.090,.050,.045,1.20,.165,0x2a3034,{...ch,ry:.15}); B.cord([[.060,1.16,.180],[.150,1.05,.120],[.170,1.10,-.080]],.010,dark,BONE.chest); } }
  if (kit.knee!=null) [[-1,BONE.k1],[1,BONE.k2]].forEach(([s,k])=>B.loft([[.445,.044,.016,s*.088,.062],[.500,.056,.024,s*.088,.070],[.560,.044,.016,s*.088,.066]],N(5,6,8),kit.knee,{bone:k,dome:.3,e:2.6}));
  if (kit.ear) [-1,1].forEach(s=>B.loft([[H-.040,.012,.026,s*.128,-.006],[H-.004,.017,.036,s*.130,-.006],[H+.032,.012,.026,s*.128,-.006]],N(5,6,8),0x31362f,{...hd,dome:.3}));
  if (kit.sling!=null){ const c=kit.sling; B.block(.085,.20,.25,.222,.94,-.015,c,{bone:BONE.hip}); B.cord([[.190,1.05,.090],[.050,1.24,.142],[-.084,1.40,.118],[-.092,1.455,.010],[-.060,1.40,-.120],[.090,1.20,-.124],[.196,1.04,-.090]],.011,shadeHex(c,.75),BONE.chest); }
  if (kit.tote!=null){ const c=kit.tote; B.block(.075,.25,.27,.200,.575,.030,c,{bone:BONE.e2}); B.block(.065,.035,.20,.200,.715,.030,shadeHex(c,1.25),{bone:BONE.e2}); if (!lo) B.cord([[.200,.70,-.050],[.200,.775,.000],[.200,.775,.050],[.200,.70,.110]],.006,shadeHex(c,.7),BONE.e2); }
  if (kit.towel!=null) B.loft([[1.405,.120,.108],[1.455,.112,.104],[1.495,.088,.092],[1.515,.076,.084]],N(8,12,16),kit.towel,{...ch,open:3});      // 毛巾掛在脖子上
  if (kit.stripe!=null) B.patch(TORSO,2.35,[1.19,1.235].map(y=>[y,-Math.PI,Math.PI]),N(8,12,18),kit.stripe,{...ch,pad:.004});      // 上衣一圈條紋
  if (kit.reflect!=null) [[-1,BONE.e1],[1,BONE.e2]].forEach(([s,e])=>B.loft([[.985,.049,.052,s*.186,.003],[1.025,.050,.053,s*.186,.003]],N(6,8,11),kit.reflect,{bone:e,open:3}));      // 袖子的反光條
  if (kit.legband!=null) [[-1,BONE.k1],[1,BONE.k2]].forEach(([s,k])=>B.loft([[.300,.068,.076,s*.088,-.008],[.345,.069,.077,s*.088,-.009]],N(6,8,10),kit.legband,{bone:k,open:3}));
  return col;
}
