"use strict";
/* 還開著 STILL OPEN — 頭盔與安全帽
   遠遠就要分得出是哪一種人，靠的是輪廓，不是顏色：
   mil    戰術頭盔：壓到眉毛、蓋住耳朵上半，後面往下包；前面有夜視鏡座，兩側有滑軌
   mp     憲兵、交管的白盔：同樣的輪廓，外面一圈色帶，沒有滑軌
   hard   工地安全帽：坐得高，耳朵整個露出來；頂上三條凸稜，前面一片帽舌，看得到裡面的頭帶
   rescue 搜救盔：短而圓，兩側有通氣孔，前面一盞頭燈
   moto   機車安全帽：又大又圓，包到下巴旁邊；kit.visor 是鏡片的顏色
   riot   防暴盔：面罩往上掀，後面一片護頸
   fire   消防盔：中間一道高起的脊，帽簷後面長、前面一塊牌子，面罩收在額頭上
   crew   戰車兵的皮帽：一條一條的軟墊，兩邊是耳機
   寫在 kit.lid，沒寫就是 mil。都跟身體是同一個網格 */
const HELM={
  //      前緣   耳邊   後緣   厚度  鼓起
  mil:   [.046, -.036, -.058, .031, .24],
  mp:    [.048, -.030, -.050, .030, .26],
  hard:  [.078,  .058,  .050, .034, .34],
  rescue:[.066,  .018, -.006, .027, .22],
  moto:  [.050, -.088, -.112, .044, .34],
  riot:  [.054, -.056, -.066, .036, .30],
  fire:  [.056, -.006, -.034, .036, .30],
  crew:  [.060, -.020, -.072, .024, .30],
};
const lidOf=kit=>kit.helmet==null?null:HELM[kit.lid]?kit.lid:'mil';
function lidUp(B,kit,det){
  const k=lidOf(kit); if (!k) return;
  const lo=det===0, N=(a,b,c)=>[a,b,c][det], H=HEADY, hd={bone:BONE.head}, c=kit.helmet, dark=0x22251f, [F,S,K,T,P]=HELM[k];
  const ease=u=>{ u=Math.max(0,Math.min(1,u)); return u*u*(3-2*u); };
  const edge=t=>{ const a=Math.abs(t); return a<1.25?F+(S-F)*ease((a-.50)/.70):S+(K-S)*ease((a-1.60)/.80); };
  /** 帽殼表面：角度 t、離頭中心高度 y、再往外 out */
  const on=(t,y,out)=>{ const h=skullAt(Math.min(y,.150)), u=Math.pow(Math.max(0,Math.min(1,(.158-y)/(.158-edge(t)))),1/1.35), p=T*(1+P*Math.sin(u*Math.PI))+(out||0); return [(h[0]+p)*Math.sin(t), H+y+p*Math.max(0,1-h[0]/.100)*.75, h[2]+(h[1]+p)*Math.cos(t)]; };
  /** 從前面越過頭頂到後面的一條線，離中線 x，貼著帽殼走 */
  const over=(x,y0,y1,out)=>{ const at=(y,back)=>{ const h=skullAt(y), r=h[0]+T*1.2+out, t=Math.asin(Math.min(1,Math.abs(x)/r))*Math.sign(x||1); return on(back?Math.PI-t:t,y,out); }, Y=y=>[y,y+(.140-y)*.5,.138,.150];
    return [...Y(y0).map(y=>at(y,false)),[x,H+.160+T*.62+out,-.011],...Y(y1).reverse().map(y=>at(y,true))]; };
  const M9=N(7,10,16), arc=(y,w,a,b)=>Array.from({length:M9+1},(_,i)=>{ const t=-w+2*w*i/M9; return [a*Math.sin(t),H+y,-.006+b*Math.cos(t)]; });      // 面罩的一列
  const rim=shadeHex(c,k==='moto'||k==='hard'?.86:.74);
  const tint=k==='crew'?(t,y)=>Math.cos(t*9)>.2?c:shadeHex(c,.80) : (t,y)=>y<edge(t)+.010?rim:c;
  B.shell(.158,edge,N(4,6,8),N(12,18,26),tint,{k:T,puff:P});
  if (!lo){                                                                                          // 帽沿：一圈收邊，厚度才看得出來
    const L=[]; for (let i=0;i<=12;i++){ const t=-Math.PI+i/12*Math.PI*2; L.push(on(t,edge(t)+.003,-T*.10)); } B.cord(L,k==='moto'?.0075:.0055,rim,BONE.head); }
  const strap=(x,y,z)=>{ if (!lo) [-1,1].forEach(s=>B.cord([[s*.112,H+S+.01,.016],[s*.100,H-.082,.034],[s*.046,H-.142,.062],[0,H-.153,.068]],.0042,0x2a2c28,BONE.head)); };
  if (k==='mil' || k==='mp'){
    strap(); if (!lo) [-1,1].forEach(s=>B.cord([[s*.108,H-.045,-.070],[s*.104,H-.078,-.020],[s*.098,H-.088,.034]],.0038,0x2a2c28,BONE.head));      // 後面也拉一條，帽子才不會往前掉
    if (k==='mil'){ const q=on(0,.094,.006); B.block(.040,.046,.016, 0,q[1],q[2]-.004, dark, hd);                                                   // 夜視鏡座
      if (!lo) [-1,1].forEach(s=>{ const a=on(s*1.42,.040,.004); B.block(.012,.020,.110, a[0],a[1],a[2]-.006, dark, hd); }); }                     // 側面的滑軌
    else { const r=(y,o)=>{ const h=skullAt(y), p=T*1.16+o; return [H+y,h[0]+p,h[1]+p,0,h[2]]; }; B.loft([r(.058,.006),r(.084,.007)],N(12,18,26),kit.lidband!=null?kit.lidband:0x9a2f2a,{...hd,open:3}); }
  }
  if (k==='hard'){
    const peak=[[H+.064,.108,.118,0,.082],[H+.070,.118,.128,0,.084],[H+.082,.112,.108,0,.066]]; B.loft(peak,N(9,14,20),shadeHex(c,.92),hd);          // 帽舌：往前伸
    B.loft([[H+.050,.152,.170,0,-.012],[H+.056,.156,.174,0,-.012],[H+.066,.146,.162,0,-.012]],N(10,16,24),shadeHex(c,.95),{...hd,open:3});          // 帽簷一圈窄的
    if (!lo){ [-.046,0,.046].forEach(x=>B.cord(over(x,.100,.090,.000),x?.0090:.0120,shadeHex(c,1.06),BONE.head));                   // 三條凸稜
      B.loft([[H+.030,.114,.130,0,-.006],[H+.052,.116,.132,0,-.006]],N(10,14,20),0x30343a,{...hd,open:3}); }                                         // 裡面的頭帶
    if (kit.chin) strap();
  }
  if (k==='rescue'){ const q=on(0,.090,.010); B.block(.046,.032,.026, 0,q[1],q[2], 0x1d2022, hd); B.block(.026,.020,.008, 0,q[1],q[2]+.015, 0xf2ecd0, hd);      // 頭燈
    if (!lo) { B.cord([-1.9,-1.2,-.6,0,.6,1.2,1.9].map(t=>on(t,.088-.012*Math.abs(t)/1.9,.008)),.0060,0x1d2022,BONE.head);
      [-1,1].forEach(s=>[.75,1.25,1.75].forEach(t=>{ const a=on(s*t,.116,.002); B.block(.010,.014,.046, a[0],a[1],a[2], 0x2a2e30, {...hd}); }));      // 通氣孔
      B.cord(over(0,.118,.030,.000),.0085,shadeHex(c,.90),BONE.head); } strap(); }
  if (k==='moto'){ strap();
    if (kit.visor!=null) B.sheet([[-.074,1.06,.166,.172],[-.045,1.14,.178,.184],[.000,1.18,.183,.190],[.045,1.18,.183,.190],[.074,1.14,.179,.186]].map(([y,w,a,b])=>arc(y,w,a,b)),kit.visor,hd);      // 鏡片放下來
    else { const q=on(0,.066,.006); B.loft([[q[1]-.006,.078,.052,0,q[2]-.018],[q[1]+.002,.086,.060,0,q[2]-.020],[q[1]+.014,.074,.036,0,q[2]-.026]],N(7,10,14),shadeHex(c,.70),hd); }      // 沒有鏡片的：前面一小片遮陽
    if (!lo && kit.stripe2!=null) B.cord(over(0,.080,-.020,-.006),.015,kit.stripe2,BONE.head); }
  if (k==='riot'){ strap();
    B.loft([[H-.150,.104,.070,0,-.072],[H-.110,.118,.076,0,-.080],[H-.060,.132,.084,0,-.078]],N(8,12,16),shadeHex(c,.80),{...hd,open:3});            // 護頸
    B.sheet([[.060,1.24,.170,.186],[.095,1.24,.172,.188],[.130,1.16,.162,.178],[.158,1.00,.142,.158],[.176,.84,.120,.136]].map(([y,w,a,b])=>arc(y,w,a,b)),0x6c828c,hd); if (!lo) B.cord(arc(.060,1.24,.171,.187).filter((_,i)=>!(i%2)),.006,0x15181c,BONE.head);
    if (!lo) [-1,1].forEach(s=>B.block(.016,.034,.034, s*.158,H+.068,.030, 0x15181c, hd)); }
  if (k==='fire'){ strap();
    const brim=(t,o)=>{ const a=Math.abs(t)/Math.PI, w=.020+.052*a*a+(o||0), q=on(t,edge(t)+.004,w); return [q[0],q[1]-.020*a*a-(o?.006:0),q[2]]; }, M=N(12,18,26), row=f=>Array.from({length:M+1},(_,i)=>f(Math.PI-i/M*2*Math.PI));
    B.sheet([row(t=>on(t,edge(t)+.016,-.002)),row(t=>brim(t))],shadeHex(c,.90),hd); B.sheet([row(t=>brim(t)),row(t=>on(t,edge(t)-.002,-.008))],shadeHex(c,.62),hd);      // 帽簷：上面、下面
    B.cord(over(0,.085,.010,.004),.017,shadeHex(c,1.05),BONE.head); if (!lo) [-.062,.062].forEach(x=>B.cord(over(x,.095,.050,-.002),.007,shadeHex(c,.88),BONE.head));
    const q=on(0,.092,.014); B.block(.058,.062,.012, 0,q[1],q[2], 0xc2a650, {...hd}); B.block(.034,.034,.016, 0,q[1],q[2], 0x8a2a24, hd);                                 // 前面的牌子
    B.sheet([[.050,.80,.166,.182],[.068,.84,.168,.186],[.086,.78,.166,.184]].map(([y,w,a,b])=>arc(y,w,a,b)),0x5c6f76,hd);
    if (kit.neck!==false) B.loft([[H-.150,.112,.074,0,-.066],[H-.090,.126,.086,0,-.070],[H-.036,.136,.094,0,-.070]],N(8,12,16),shadeHex(kit.stripe!=null?kit.trouser||c:c,.80),{...hd,open:3}); }      // 後面的護頸布
  if (k==='crew'){ [-1,1].forEach(s=>B.loft([[H-.060,.016,.030,s*.130,-.004],[H-.016,.026,.046,s*.134,-.004],[H+.030,.018,.034,s*.130,-.004]],N(6,9,12),0x1f221d,{...hd,dome:.3}));
    if (!lo) B.cord([[.140,H-.030,.030],[.128,H-.078,.080],[.060,H-.092,.122],[.022,H-.086,.126]],.0045,0x1f221d,BONE.head); strap(); }
  /* 掛在頭盔上的護目鏡：一條束帶、一片鏡片 */
  if (kit.goggles){ const y=k==='hard'?.096:.104, out=k==='mil'?.018:.010, q=on(0,y,out);
    if (!lo) B.cord([-3.1,-2.2,-1.4,-.7].concat([.7,1.4,2.2,3.1]).map(t=>on(t,y-.014*Math.abs(t)/3,.004)),.0085,0x26292a,BONE.head);
    B.loft([[q[1]-.024,.058,.018,0,q[2]-.008],[q[1],.070,.024,0,q[2]-.008],[q[1]+.022,.058,.018,0,q[2]-.012]],N(6,8,12),0x26292a,{...hd,e:3}); B.loft([[q[1]-.015,.048,.010,0,q[2]+.010],[q[1],.057,.014,0,q[2]+.010],[q[1]+.014,.048,.010,0,q[2]+.008]],N(6,8,12),0x4f6a70,{...hd,e:3}); }
}
