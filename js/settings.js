"use strict";
/* 還開著 STILL OPEN — 玩家的設定
   只管「怎麼看、怎麼聽、多快」，不影響劇情與對錯：同一個種子在任何設定下都是同一場。
   存在這台瀏覽器裡；存不了（隱私模式）就用預設值，這一場照樣有效。 */
const SET_KEY='stillopen.set';
/* 每一項：預設值與可以選的值。讀回來的值不在清單裡（舊版、手改過）就用預設值 */
const SETTINGS={
  vol:     {d:60,  n:'主音量', range:true},
  amb:     {d:100, n:'環境音', range:true, hint:'發電機、燈管、人聲、空襲的嗡鳴'},
  sfx:     {d:100, n:'操作音', range:true, hint:'剪藥排、拿藥瓶、有人來找你'},
  clock:   {d:'turn', n:'時間怎麼走', of:{turn:'動手才走',live:'一直走'}, hint:'「動手才走」：看單和想的時候時鐘不動，做了決定才扣掉按鈕上寫的分鐘數。「一直走」：像真的上班，邊看邊過時間，每件事都要等它做完'},
  pace:    {d:'std', n:'時間流速', of:{slow:'慢',std:'標準',fast:'快'}, hint:'×1 的時候，一秒是幾分鐘'},
  read:    {d:'slow', n:'讀新工作單時', of:{stop:'時間停下',slow:'時間放慢',off:'照常走'}, hint:'第一次打開一張單，先讓你看完。動手之後就照常走'},
  autopause:{d:'on', n:'新事件自動暫停', of:{on:'開',off:'關'}},
  auto:    {d:'on', n:'空檔工作', of:{on:'自動做',off:'自己挑'}, hint:'沒有人在等的時候，盤點、製冰、分裝這些會自己接著做，有人來就放下'},
  coach:   {d:'on', n:'新手提示', of:{on:'開',off:'關'}, hint:'第一次遇到一種工作時，用一句話說怎麼做'},
  speech:  {d:'std', n:'對話停留', of:{std:'標準',long:'久一點',hold:'點了才換'}},
  text:    {d:'std', n:'文字大小', of:{std:'標準',big:'大',huge:'特大'}},
  quality: {d:'auto', n:'畫質', of:{auto:'自動',high:'高',mid:'中',low:'省電'}},
  calm:    {d:'auto', n:'減少動態', of:{auto:'跟系統',on:'開'}, hint:'畫面不震、不閃'},
};
const SET=(()=>{
  let got={}; try { got=JSON.parse(localStorage.getItem(SET_KEY)||'{}')||{}; } catch(e){ got={}; }
  return Object.fromEntries(Object.entries(SETTINGS).map(([k,x])=>{ const v=got[k];
    return [k, (x.range ? Number.isFinite(v)&&v>=0&&v<=100 : Object.hasOwn(x.of,v)) ? v : x.d]; }));
})();
const PACE={slow:.24, std:.4, fast:.6};              // ×1 時一實秒走幾分鐘
const SPEECH_MS={std:1, long:1.8, hold:1e4};
/* 讀單：第一次打開的工作單，照字數給一段閱讀時間；這段時間裡時鐘走得慢（或停下） */
const READ_RATE={stop:0, slow:.2, off:1}, READ_CPS=7;   // 每秒讀 7 個字
function setOption(k,v){
  SET[k]=v;
  try { localStorage.setItem(SET_KEY,JSON.stringify(SET)); } catch(e){ /* 存不了：這一場仍然有效 */ }
  applySettings(k);
}
/** 把設定套用到畫面、聲音與遊戲。k：只改了哪一項（開場時不給，全部套用） */
function applySettings(k){
  const is=x=>!k||k===x;
  if (is('text')) document.documentElement.dataset.text=SET.text;
  if (is('calm')) syncCalm();
  if (is('clock')){ document.documentElement.classList.toggle('turn',SET.clock==='turn'); dirty.detail=dirty.bg=true; }
  if (is('auto')) dirty.detail=dirty.bg=true;
  if (is('autopause')) S.autopause=SET.autopause==='on';
  if (is('vol')||is('amb')||is('sfx')) sndLevels();
  if (is('quality') && renderer) forceQuality();
}
/* 系統設定「減少動態效果」的人：畫面不震、打擊的白閃壓到很淡、燈管不閃爍。新工作不閃一下。劇情與聲音不變。
   沒有 WebGL 的人只有面板，也要看得到這個設定 */
let CALM=false, sysCalm=false;
function syncCalm(){ CALM=sysCalm||SET.calm==='on'; }
{ const q=window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)');
  if (q){ sysCalm=q.matches; if (q.addEventListener) q.addEventListener('change',e=>{ sysCalm=e.matches; syncCalm(); }); }
  syncCalm(); }
