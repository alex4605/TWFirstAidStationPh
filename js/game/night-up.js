"use strict";
/* 還開著 STILL OPEN — 夜裡走上地面層
   從車道口上去。外面看得到附近哪幾站還有燈；待得越久，隔天早上的曝光越高，也可以花時間把遮光布拉好，把它壓回來。
   上面還在盤旋的晚上，站長不讓人上去。 */
const UP={x:0, z:-100, w:3.3, n:7.2, s:3.2};                  // 街道中心，以及往左右、往前、往後能走多遠
const UP_HEAT=.4, UP_COVER=8, UP_MIN=-6, EVE_WATCH=4;                      // 在上面每分鐘加多少曝光、遮光布壓多少、最多壓到多少
const upOn=()=>dayUp() || (eveOn() && !!S.eve.up);
const canClimb=()=>!!S.peace || S.stage<3;
function eveClimb(){
  const E=S.eve; if (!canClimb()) return;
  hush(); E.up=true; E.go=null; player.pos=[UP.x-.4,UP.z+2.4]; player.yaw=Math.PI; player.face=null; showStreet(true);
}
/** 回到車道口。不在上面就什麼都不做 */
function eveDown(){
  const E=S.eve; if (!E || !E.up) return;
  E.up=false; E.go=null; S.meetAsk=S.leave=null; player.pos=spotOf('ramp').slice(); player.yaw=0; player.face=null; showStreet(false); dirty.detail=true;
}
/** 街上走得到的範圍：兩邊是房子，前面是路障，後面是車道口 */
/** 鏡頭離人多遠：背後就是房子的時候拉近，不要卡進牆裡 */
const upBack=(x,sn,dist,z,cs)=>{ const room=5.2+(sn>0?1:-1)*(x-UP.x), south=cs<-.01?(UP.z+8.5-z)/-cs:dist; return Math.min(dist,south,Math.abs(sn)<.01?dist:room/Math.abs(sn)); };      // 左右是房子，後面是車道口的橫樑
/** 你和鏡頭之間停著車：鏡頭要升高，從車頂上方看過去 */
const upBlocked=(x,z,sn,cs,dist)=>(M.passOn||[]).some(c=>{ if (!c.car) return false; for (let d=1;d<dist+.3;d+=.3) if (carHits(c,x-sn*d,z-cs*d,.3)) return true; return false; });
const upCar=(x,z)=>{ for (const o of M.passOn||[]) if (PASS_CAR[o.k]&&Math.abs(z-o.z)<2.9&&Math.abs(x-o.x)<1.3) x=o.x+(x<o.x?-1.3:1.3);
  const a=x-UP.x, b=z-UP.z; return [(b>-6.9&&b<-.1||b>1.3)&&a<-2.35?UP.x-2.35:b>.1&&b<2.5&&a>2.75?UP.x+2.75:x, z]; };      // 路邊停著的車，人走不進去
const upClamp=(x,z)=>upCar(Math.max(UP.x-UP.w,Math.min(UP.x+UP.w,x)), Math.max(UP.z-UP.n,Math.min(UP.z+UP.s,z)));
function upActs(add){
  if (S.leave){ add('turn','回頭','走到路口之前，都還來得及。',0); return; }
  meetActs(add); const n=S.eve.watch||0; add('watch','看一下誰會經過',n>=EVE_WATCH?'街上沒有人了。':'站在騎樓的影子裡，等一下。',T.eveWatch,n>=EVE_WATCH);
  add('sky','站一會兒，什麼都不做','吹一下風。回去會比較好睡。',T.eveSky);
  add('flash','用手電筒往那排燈閃三下','天邊那一排小燈，是附近的急救站。有人看到，就會閃回來。',T.eveFlash);
  add('cover','把車道口的遮光布拉好','從外面看，縫裡漏著光。拉好、壓上磚頭，明天早上的曝光會低一點。',T.eveCover);
  if (!S.peace) add('leave','走出去，不回來','離開這一站，去找你要找的人。沒有人會怪你。',0);
}
Object.assign(EVE_SAID,{
  climb:()=>streetLook(true)+byDay(NIGHT_UP[warMood()]),
  watch:()=>{ S.eve.watch=(S.eve.watch||0)+1; return nextMeet(true); },
  say0:()=>meetSay(0), say1:()=>meetSay(1), say2:()=>meetSay(2),
  sky:()=>byDay(NIGHT_STILL),
  flash:()=>{ const n=S.who&&warDay()>1?netNow():{all:NET_ST.length,gone:[],kept:[]}, on=NET_ST.filter(x=>!n.gone.includes(x)), a=on[DAY%on.length];
    return `過了一下，${a}的方向也閃了三下。你數了數，${n.all} 盞裡有 ${on.length} 盞亮著。${n.gone.length?`${n.gone.slice(0,2).join('、')}的位置是黑的。`:''}${n.kept.length?`${n.kept[0]}本來要關的，今晚還亮著。`:''}`; },
  cover:()=>'你退到馬路中間回頭看，整個車道口是黑的。再走近一點，才聽得到裡面有人在說話。',
});
