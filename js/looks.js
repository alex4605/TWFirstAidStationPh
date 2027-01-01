"use strict";
/* 還開著 STILL OPEN — 同一種人的不同打扮
   PASS_MAN（scene-pass.js）是每一種人的基本款，這裡是其他款：第一格是上衣顏色（不寫就用基本款的），第二格是配件，會蓋過基本款的同名配件；寫 null 是拿掉。
   at：離前線多遠才看得到（postNow 的 0–3），'r' 後面、'f' 前面，不寫就是都有。只影響畫面，用畫面的亂數。 */
const LOOKS={
  /* 國軍：步兵、揹無線電的、軍官、憲兵、後備、女兵、下雨的雨衣 */
  army:[[0,{rifle:true,glove:0x2c2f28,knee:0x2b3226,goggles:true}],[0,{radio:true,ear:true}],[0,{rifle:true,glove:0x2c2f28,pack:null,style:'bun',build:[.92,.95]}],[0,{helmet:null,cap:0x3c4632,pack:null,belt:0x22261f,mic:true},'r'],[0,{rifle:true,glove:0x2c2f28,mask:0x3a4034,glasses:true}],[0,{poncho:0x3d4634,pack:null,vest:null},'f'],[0,{helmet:null,hat:['sun',0x3f4934],rifle:true}],[0,{scarf:null,towel:0x6a6a52,rifle:true,goggles:true},'f']],
  bare:[[0,{rifle:true}],[0,{style:'bun',build:[.92,.95],knee:0x2b3226}],[0,{longSleeve:false,knee:0x2b3226}],[0,{goggles:true,ear:true}],[0,{glasses:true,towel:0x6a6a52}],[0,{helmet:null,hat:['sun',0x3f4934]}],[0,{vest:null,helmet:null,cap:0x3c4632,belt:0x22261f},'r']],
  // 守門的憲兵與衛兵：白頭盔、臂章、貝雷帽
  guard:[[0,{rifle:true,glove:0x2c2f28,knee:0x2b3226}],[0,{helmet:0xd8d8d0,lid:'mp',badge:0x9a2f2a,belt:0xd8d8d0,mic:true},'r'],[0,{helmet:null,hat:['beret',0x23283a],belt:0x22261f,rifle:true},'r'],[0,{rifle:true,glove:0x2c2f28,ear:true,goggles:true}],[0,{rifle:true,glove:0x2c2f28,poncho:null,style:'bun',build:[.92,.95]}],[0,{rifle:true,glove:0x2c2f28,mask:0x3a4034,towel:0x6a6a52},'f']],
  medic:[[0,{badge:0xe6e6e0,cross:true}],[0,{pack:0x6a2f2a,style:'bun',build:[.92,.95],badge:0xe6e6e0}],[0,{longSleeve:false,cross:true,knee:0x2b3226}],[0,{helmet:null,cap:0x3c4632,mask:0x9fc4d6,cross:true},'r']],
  ally1:[[0,{rifle:true,glove:0x2c2f28,ear:true,goggles:true}],[0,{helmet:null,hat:['sun',0x7b7053],rifle:true}],[0,{radio:true}],[0,{rifle:true,glove:0x2c2f28,pack:null,style:'tail',build:[.93,.97]}],[0,{helmet:null,cap:0x6a6148,ear:true,glasses:true}]],
  ally2:[[0,{rifle:true,glove:0x2c2f28,knee:0x313b2a}],[0,{helmet:null,hat:['beret',0x5a2f2f],rifle:true}],[0,{radio:true,ear:true}],[0,{rifle:true,glove:0x2c2f28,style:'bun',build:[.93,.96]}]],
  ally1h:[[0x5a4a3e,{vest:0x5d553e}],[0x2f3a44,{cap:null,hat:['sun',0x7b7053],glasses:true}],[0x8a8478,{vest:null,sling:0x5d553e}]], ally2h:[[0x4a5560,{cap:0x313b2a}],[0xa09a8c,{vest:0x313b2a}],[0x5f6a52,{glasses:true,sling:0x36432d}]],
  plain:[[0x7a7466,{glasses:true}],[0x3f4a52,{cap:null,pack:null,sling:0x3a3f3a,lanyard:0x2f5f8a}],[0x6a5a4a,{style:'tail',build:[.93,.96]}]],
  hurt:[[0,{longSleeve:false}],[0,{bonnet:null,style:'short',badge:0xc9c4b2}],[0,{towel:0xbdb6a2}]], hurt2:[[0x7d7a70,{longSleeve:false}],[0x55594e,{bonnet:null,badge:0xbdb6a2}]],
  uav:[[0x3f4a52,{cap:null,ear:true}],[0x6a6456,{glasses:false,sling:0x2a2f2c,pack:null}]], uav2:[[0,{goggles:true,ear:true}],[0,{helmet:null,hat:['sun',0x3f4934],radio:true}]],
  mech:[[0x5a5a52,{towel:0x8a8672}],[0x3c4148,{cap:null,style:'short',belt:0x4a3a28}],[0x6a5e4a,{style:'bun',glasses:true}]], crew:[[0,{goggles:true}],[0,{helmet:null,lid:null,cap:0x23281f,ear:true}],[0,{vest:0x2b3226}]],
  /* 警察：巡邏、交通、霹靂小組、便衣、雨衣 */
  police:[[0,{belt:0x15181c,mic:true}],[0,{style:'bun',build:[.92,.94],belt:0x15181c}],[0x4a6a9a,{vest:0xb9c43a,band:0xe8e8e0,label:0xe8e8e0,belt:0x15181c}],[0x20242a,{cap:null,helmet:0x1a1d22,lid:'riot',glove:0x15181c,vest:0x15181c,band:null,trouser:0x1d2126,rifle:true,knee:0x15181c,label:0xc9ccc4}],[0x6a6e70,{cap:null,band:null,vest:0x1a2130,label:0xc9ccc4,trouser:0x3a3f48,belt:0x15181c,boot:false}],[0xc9c43a,{vest:null,band:null,coat:true,shirt:0xc9c43a,hat:['hood',0xc9c43a],cap:null,reflect:0xe8e8e0}],[0x4a6a9a,{cap:null,helmet:0xd8dad8,lid:'moto',stripe2:0x2a4a7a,vest:null,belt:0x15181c,mic:true,longSleeve:false}]],
  /* 消防：黃、深藍、卡其的消防衣，帶氣瓶的，搜救隊 */
  fireman:[[0x2a3038,{vest:null,helmet:0xc8b23a,lid:'fire',glove:0x3a3630,trouser:0x2a3038,reflect:0xd9d68a,legband:0xd9d68a,stripe:0xd9d68a}],[0xa08a58,{vest:null,helmet:0x9a2a24,lid:'fire',glove:0x3a3630,trouser:0x96804e,reflect:0xd9d68a,legband:0xd9d68a,stripe:0xd9d68a,tank:0xc8b23a}],[0x2a3038,{vest:null,helmet:0xe0e0d8,lid:'fire',glove:0x3a3630,trouser:0x2a3038,tank:0x4a5a5e,reflect:0xd9d68a,legband:0xd9d68a,mask:0x2a3034}],[0xc8641e,{vest:0x2a3038,helmet:0xd8d8d0,lid:'rescue',trouser:0xb85a1c,knee:0x22262a,goggles:true,pack:0x3a3f44}],[0x8a2a24,{helmet:null,lid:null,vest:null,trouser:0x2a3038,style:'short',longSleeve:false,towel:0xc9c4b2,legband:0xd9d68a}],[0xc8641e,{vest:0x2a3038,helmet:0xd8d8d0,lid:'rescue',style:'bun',build:[.93,.96],trouser:0xb85a1c,sling:0x3a3f44}]],
  /* 救護：白上衣背心、橘外套、深藍連身、紅十字志工 */
  emt:[[0xc8641e,{vest:null,coat:false,reflect:0xe8e8e0,stripe:0xe8e8e0,legband:0xe8e8e0,steth:true}],[0x22304a,{vest:null,stripe:0xe8e8e0,reflect:0xe8e8e0,trouser:0x22304a,legband:0xe8e8e0,sling:0xa83a2a}],[0xa9b0ae,{style:'tail',build:[.93,.95],label:0xe8e8e0}],[0xd6d8d4,{vest:0xe2e2da,band:null,cross:true,cap:0xa8322a,mask:null}],[0x3a6a5a,{vest:0xb9c43a,label:0xe8e8e0,helmet:0xe2e2da,lid:'rescue',pack:0xa83a2a}],[0x22304a,{vest:0xb0432c,cap:0x22304a,mic:true,belt:0x15181c,glasses:true}]],
  civdef:[[0,{style:'bun',build:[.93,.95]}],[0x5a6a5a,{vest:0xb9c43a,cap:null,helmet:0xe2e2da,lid:'hard',label:0xe8e8e0}],[0x6a5a52,{cap:null,style:'thin',hair:0x8f8a84,towel:0xd8d4c4}],[0x4f5a66,{glasses:true,sling:0x4a4438}],[0xc9c43a,{vest:0xd0701f,cap:null,hat:['hood',0xc9c43a]}]],
  /* 民眾 */
  man:[[0x3f5a4a,{pack:0x2f3438}],[0xa44a3a,{stripe:0xd8d4c8,trouser:0x3a4454}],[0xc9c4b4,{longSleeve:false,trouser:0x6a6250}],[0x2f3a4a,{coat:true,shirt:0x8a8478,glasses:true}],[0x7a7f84,{sling:0x3a3028,cap:0x2f3a4a}],[0x4a5a8a,{longSleeve:false,trouser:0x2a2e33,towel:0xd8d4c4}],[0xc9b43a,{coat:true,shirt:0xc9b43a,hat:['hood',0xc9b43a],boot:true}],[0x5a4a3e,{build:[1.14,.98]}]],
  man2:[[0xc2702a,{cap:null,helmet:0xe0e0d8,lid:'hard',pack:0xc2702a}],[0x3f4a42,{cap:0x6a3a30,glasses:true}],[0x8a7a6a,{cap:null,coat:true,shirt:0xa8a294}],[0x6a7f8a,{longSleeve:false,cap:0xd0cdc0}]],
  man3:[[0x6a3f3a,{glasses:true}],[0xb5b0a2,{coat:true,shirt:0x4a5a6e,tie:0x6a2a2a}],[0x3a3f44,{hat:['hood',0x3a3f44]}],[0x7f8a5a,{longSleeve:false,sling:0x4a4438}]],
  woman:[[0x6a8a7a,{style:'tail',tote:0xc0a878}],[0xb8a894,{coat:true,shirt:0x8a4a4a,style:'bob'}],[0x7a6a9a,{style:'bun',glasses:true}],[0xc9b0a8,{coat:true,shirt:0xc9b0a8,belly:true,style:'tail'}],[0x8a5a4a,{scarf:0x6a8a9a}],[0xd0cbbc,{longSleeve:false,style:'tail',sling:0x6a4a3a}],[0x4a6a9a,{coat:true,shirt:0x4a6a9a,hat:['hood',0x4a6a9a],boot:true}],[0x9a4a5a,{apron:0x3a5a52,style:'bun'}]],
  woman2:[[0xb88a9a,{style:'bob',tote:0x5a6a52}],[0x3a4a5a,{coat:true,shirt:0xd0cbbc,style:'bun',lanyard:0x2f5f8a}],[0x9a9a6a,{style:'tail',cap:0xd0cdc0}],[0x7a4a6a,{scarf:0xc0a890}]],
  woman3:[[0x5a7a8a,{style:'tail',sling:0x3a3028}],[0x9a5a4a,{style:'bob',glasses:true}],[0x7a8a6a,{scarf:0x4a4a6a}],[0xc4bcae,{style:'bun',apron:0x8a4a3a}]],
  girl:[[0xc0604a,{style:'bob',stripe:0xe0dccf}],[0x5a7a9a,{pack:0xb08a3a,style:'tail'}],[0x8a9a7a,{longSleeve:false,style:'bun',ear:true}],[0xd0c8ba,{coat:true,shirt:0x6a5a7a,style:'tail'}]],
  old:[[0x6a7a72,{hat:['sun',0xa8a088]}],[0x9a8a72,{coat:true,shirt:0xc4bfb0,glasses:true}],[0xd0ccc0,{longSleeve:false,towel:0xa8b0b0}],[0x5a5e62,{cap:0x4a4438,sling:0x5a4a38}]],
  granny:[[0x8a4a52,{style:'bun',tote:0xa04a3c}],[0x4a6a62,{hat:['sun',0xc4b48a],style:'bob'}],[0x9a8a9a,{coat:true,shirt:0xb0a0a8,style:'bun',glasses:true}],[0x6a5a4a,{apron:0x7a8a9a,style:'bun'}]],
  boss:[[0x2b3340,{coat:true,shirt:0xe0ded6,tie:0x7a2a2a,trouser:0x2b3340}],[0x5a5650,{coat:true,shirt:0xc4cdd4,tie:0x2a4a6a,trouser:0x3a3834,glasses:true}],[0xc4cdd4,{tie:0x3a3a42,style:'short',sling:0x2a2420}],[0x3a3a42,{coat:true,shirt:0xe0ded6,trouser:0x2a2a30,style:'bun',build:[.93,.95],tote:0x2a2420}]],
  stu:[[0xe0e0d8,{longSleeve:false,trouser:0x4a4f58}],[0x2f5a7a,{stripe:0xe0e0d8,trouser:0x2f5a7a,glasses:true}],[0x8a8f94,{hat:['hood',0x8a8f94]}]], stu2:[[0xe0e0d8,{longSleeve:false,style:'bob',trouser:0x4a4f58}],[0x2f5a7a,{stripe:0xe0e0d8,trouser:0x2f5a7a,style:'tail'}],[0xb06a7a,{glasses:true,style:'bun'}]],
  farmer:[[0x6a7a8a,{cap:null,hat:['cone',0xc4a868],towel:0xd8d4c4}],[0x9a8a6a,{cap:null,hat:['sun',0x8a9a7a],style:'bun',build:[.93,.94]}],[0x5a6a4a,{cap:null,hat:['cone',0xb89a5a],longSleeve:false}]],
  worker:[[0x7a6a52,{helmet:0xe0e0d8,lid:'hard',glasses:true}],[0x4a5a66,{helmet:0x3a6aa0,lid:'hard',belt:0x6a4a28,knee:0x2a2e30}],[0x8a7f6a,{vest:null,towel:0xd8d4c4,belt:0x6a4a28,longSleeve:false}],[0x3f4a52,{vest:0xc2b832,mask:0xd0d4d4}]],
  bag:[[0x7a5a4a,{style:'tail',tote:0x4a5a6a}],[0x4a5a72,{pack:0x3a4a3a,sling:0x6a5a4a,cap:0x3a3a3a}],[0x8a8a7a,{poncho:0x8a9a9a,pack:null,hat:['hood',0x8a9a9a]}],[0x9a6a4a,{scarf:0x6a6a72,pack:0x4a3a4a}]],
  kid:[[0xc0904a,{style:'bob'}],[0xa04a4a,{stripe:0xe0dccf,pack:null,cap:0x3a5a7a}],[0xd0c43a,{coat:true,shirt:0xd0c43a,hat:['hood',0xd0c43a],pack:null,boot:true}],[0x7a9a6a,{style:'tail',pack:0x6a4a7a}]],
  // 騎機車的：安全帽、雨衣、外送箱
  rider:[[0x6a7d8a,{helmet:0xd8d8d0,lid:'moto'}],[0x3a3f44,{helmet:0x22262a,lid:'moto',visor:0x3a4448,mask:0x2a3034}],[0xc2702a,{helmet:0xc2702a,lid:'moto',pack:0xc2702a}],[0xc9b43a,{helmet:0x9a2a24,lid:'moto',stripe2:0xe8e8e0,coat:true,shirt:0xc9b43a}],[0x8a5a6a,{helmet:0xb0a0c0,lid:'moto',style:'tail'}]],
};
/** 挑一款：[編號, 上衣, 配件]。0 是基本款；太靠近前線、太後面才有的先拿掉 */
function outfitOf(w,i){
  const [c,,kit]=PASS_MAN[w], t=postNow().t>1?'f':'r', L=(LOOKS[w]||[]).map((x,n)=>[n+1,x]).filter(([,x])=>!x[2]||x[2]===t);
  const n=Math.floor(fxRnd(0,L.length+1)+i*1.37)%(L.length+1), x=n?L[n-1]:null;
  return x ? [x[0],x[1][0]||c,{...kit,...x[1][1]}] : [0,c,kit];
}
/* 來窗口的民眾：六個身體各一種打扮，上衣顏色看是誰（crew.js） */
const WINDOW_KIT=[{style:'short'},{style:'bun',sling:0x4a3a30},{style:'thin',hair:0x8f8a84,glasses:true},{style:'tail',pack:0x3a4a5a},{scarf:0x7a8a92,tote:0x8a6a4a},{style:'bob',trouser:0x5a5246,towel:0xd0ccbc}];
/* 站裡的避難民眾、幫手、街上排隊的人：加在原本的衣服上 */
const CIV_KIT=[{},{glasses:true},{style:'bun'},{coat:true,shirt:0x8a8478},{style:'tail',stripe:0xd8d4c8},{cap:0x3f4a52},{scarf:0x6a7a8a},{longSleeve:false},{style:'thin',hair:0x8f8a84},{towel:0xd0ccbc},{sling:0x4a3a30},{hat:['sun',0xa8a088]}];
const civKit=i=>CIV_KIT[i%CIV_KIT.length];
const SEAT_KIT=CIV_KIT.filter(k=>!k.coat&&!k.sling&&!k.hat), seatKit=i=>SEAT_KIT[i%SEAT_KIT.length];      // 坐著的人：長外套、側背包會穿進椅子
