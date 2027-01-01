"use strict";
/* 還開著 STILL OPEN — 聲音
   全部用 WebAudio 即時合成，沒有任何音檔：不必下載，file:// 雙擊開啟也能用。
   聲音只跟著遊戲狀態走，不另外判斷劇情：
   ・發電機在轉：低頻的引擎聲（離發電機越近越大）、日光燈管的嗡聲、通風的氣流聲
   ・地下室裡有兩百多人：一層壓低的人聲（越靠近公共空間越清楚）
   ・空襲威脅：第 2 段遠處的低頻嗡鳴，第 3 段變近、在左右之間移動
   ・打擊：爆炸、低頻的震、之後一陣碎屑落地
   ・停電：發電機減速停下、燈管聲消失；緊急照明的繼電器「喀」一聲
   ・冷鏈脫離 2–8℃：冷藏庫的警示嗶聲（走近才聽得清楚）
   瀏覽器規定要使用者先點一下才能出聲，所以第一次點擊或按鍵時才啟動。
   頂列「聲音」按鈕或 M 鍵開關，選擇記在這台瀏覽器裡。 */
const SND={ctx:null, on:true, L:{}, last:{}};
try { if (localStorage.getItem('stillopen.sound')==='0') SND.on=false; } catch(e){}

function sndInit(){
  if (SND.ctx) { if (SND.ctx.state==='suspended') SND.ctx.resume().catch(()=>{}); return; }
  const AC=window.AudioContext||window.webkitAudioContext; if (!AC) return;
  let c; try { c=SND.ctx=new AC(); } catch(e){ return; }
  const master=SND.master=c.createGain(); master.gain.value=SND.on?SET.vol/100:0;
  const comp=c.createDynamicsCompressor(); comp.threshold.value=-18; comp.ratio.value=4;
  master.connect(comp); comp.connect(c.destination);
  // 兩秒的白噪音，所有「沙沙」「轟」的底
  const nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate), d=nb.getChannelData(0);
  for (let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  SND.noise=nb;
  const amb=SND.ambBus=c.createGain(), sfx=SND.sfxBus=c.createGain();      // 設定裡分開調的兩路
  amb.gain.value=SET.amb/100; sfx.gain.value=SET.sfx/100; amb.connect(master); sfx.connect(master);
  const noiseSrc=()=>{ const s=c.createBufferSource(); s.buffer=nb; s.loop=true; s.start(); return s; };
  const gain=(v,to)=>{ const g=c.createGain(); g.gain.value=v; g.connect(to||amb); return g; };
  const L=SND.L;
  // 發電機：兩個鋸齒波疊一個八度，過低通，再用 6 Hz 的起伏做出引擎的「突突」
  L.gen=gain(0);
  { const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=240; lp.connect(L.gen);
    const am=c.createGain(); am.gain.value=.75; am.connect(lp);
    L.genOsc=[49,98.6].map((f,i)=>{ const o=c.createOscillator(); o.type='sawtooth'; o.frequency.value=f;
      const g=c.createGain(); g.gain.value=i?.35:.6; o.connect(g); g.connect(am); o.start(); return o; });
    const lfo=c.createOscillator(); lfo.frequency.value=6.2; const lg=c.createGain(); lg.gain.value=.25;
    lfo.connect(lg); lg.connect(am.gain); lfo.start(); }
  // 日光燈管：120 Hz 與它的倍頻，很小聲
  L.buzz=gain(0);
  [120,240,360].forEach((f,i)=>{ const o=c.createOscillator(); o.frequency.value=f;
    const g=c.createGain(); g.gain.value=[.5,.25,.08][i]; o.connect(g); g.connect(L.buzz); o.start(); });
  // 通風：帶通的噪音
  L.vent=gain(0);
  { const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=700; bp.Q.value=.6;
    noiseSrc().connect(bp); bp.connect(L.vent); }
  // 人聲：低沉的帶通噪音，音量由 tick 隨機起伏，聽起來像很多人在壓低聲音講話
  L.crowd=gain(0);
  { const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.frequency.value=380; bp.Q.value=1.4;
    const bp2=c.createBiquadFilter(); bp2.type='peaking'; bp2.frequency.value=900; bp2.gain.value=5;
    L.crowdAM=c.createGain(); L.crowdAM.gain.value=.5;
    noiseSrc().connect(bp); bp.connect(bp2); bp2.connect(L.crowdAM); L.crowdAM.connect(L.crowd); }
  // 雨：高頻的沙沙聲，只有下雨天站在街上才聽得到
  L.rain=gain(0);
  { const hp=c.createBiquadFilter(); hp.type='highpass'; hp.frequency.value=1500; noiseSrc().connect(hp); hp.connect(L.rain); }
  // 空襲的嗡鳴：兩個差幾赫茲的鋸齒波互相拍頻，左右聲道之間慢慢移動
  L.drone=gain(0);
  { const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=420; lp.connect(L.drone);
    const pan = c.createStereoPanner ? c.createStereoPanner() : null;
    if (pan){ pan.connect(lp); L.dronePan=pan; }
    L.droneOsc=[86,91.5].map(f=>{ const o=c.createOscillator(); o.type='sawtooth'; o.frequency.value=f;
      o.connect(pan||lp); o.start(); return o; }); }
  // 冷藏庫警示：方波，由 tick 開關
  L.alarm=gain(0);
  { const o=c.createOscillator(); o.type='square'; o.frequency.value=1750;
    const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=3200;
    o.connect(lp); lp.connect(L.alarm); o.start(); }
  SND.last.strikes = (typeof S!=='undefined' && S.strikes) || 0;
}
const sndT=()=>SND.ctx.currentTime;
function ramp(param,v,tc){ param.setTargetAtTime(v,sndT(),tc||.25); }

/** 一次性的聲音：噪音或振盪器，經濾波，套一個起音—衰減的包絡 */
function sndBurst({noise=true,freq=60,type='sine',f0,f1,fType='lowpass',fFrom=1200,fTo=150,dur=1,vol=.5,delay=0,pan=0,bus}){
  const c=SND.ctx; if (!c) return;
  const t=sndT()+delay;
  const g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+.008);
  g.gain.exponentialRampToValueAtTime(.0005,t+dur);
  let out=g;
  if (pan && c.createStereoPanner){ const p=c.createStereoPanner(); p.pan.value=pan; g.connect(p); out=p; }
  out.connect(bus||SND.master);
  const f=c.createBiquadFilter(); f.type=fType; f.frequency.setValueAtTime(fFrom,t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20,fTo),t+dur*.8); f.connect(g);
  let src;
  if (noise){ src=c.createBufferSource(); src.buffer=SND.noise; src.loop=true; }
  else { src=c.createOscillator(); src.type=type; src.frequency.setValueAtTime(f0||freq,t);
    if (f1) src.frequency.exponentialRampToValueAtTime(f1,t+dur*.9); }
  src.connect(f); src.start(t); src.stop(t+dur+.05);
}
function sndStrike(){
  // 爆炸：寬頻的轟、低頻的悶震，接著一陣碎屑落地（左右散開）
  sndBurst({noise:true,fFrom:2400,fTo:90,dur:3.2,vol:.9});
  sndBurst({noise:false,f0:62,f1:24,dur:1.8,vol:.95,fFrom:400,fTo:200});
  for (let i=0;i<14;i++) sndBurst({noise:true,fType:'highpass',fFrom:2600+Math.random()*2500,fTo:1800,
    dur:.05+Math.random()*.16,vol:.08+Math.random()*.16,delay:.25+Math.random()*1.9,pan:Math.random()*1.6-.8});
  for (let i=0;i<5;i++) sndBurst({noise:true,fFrom:600,fTo:120,dur:.35,vol:.18,delay:.4+Math.random()*1.4,pan:Math.random()*1.2-.6});
}
/** 街上有東西經過：慢慢靠近、從一邊到另一邊、再遠去。車是引擎和輪胎，行軍是腳步。sec 是走完要幾秒 */
const PASS_LOW={apc:[34,.5],tank:[26,.62],tankn:[26,.62],ifv:[31,.5],ifvn:[31,.5],digger:[38,.36],crane:[44,.3],hmv:[46,.34],hmvg:[46,.34],hamb:[48,.32],hambx:[48,.32],mule:[92,.14],mulec:[92,.14],pickmed:[56,.22],pickmil:[56,.22],truck:[42,.34],fire:[46,.3],bus:[48,.28],garbage:[44,.3],scooter:[118,.10],bike:0};
function sndPass(k,v,dir,sec){
  const c=SND.ctx; if (!c || c.state!=='running') return; const t=sndT(), base=k.replace(/\d$/,'');
  if (!v){ if (!/squad|ally|dig|patrol|firemen|litter/.test(base)) return;      // 腳步
    const n=Math.min(40,Math.floor(sec*1.9)); for (let i=0;i<n;i++){ const u=i/n; sndBurst({fFrom:520,fTo:120,dur:.09,vol:.05*Math.sin(u*Math.PI)*(.7+Math.random()*.6)+.002,delay:i/1.9+Math.random()*.09,pan:dir*(u*1.4-.7),bus:SND.ambBus}); } return; }
  const g=c.createGain(), mid=t+sec*.5, end=t+sec, [f,low]=PASS_LOW[base]||[62,.14]; g.gain.setValueAtTime(.0008,t); g.gain.exponentialRampToValueAtTime(.5,mid); g.gain.exponentialRampToValueAtTime(.0008,end);
  let out=g; if (c.createStereoPanner){ const p=c.createStereoPanner(); p.pan.setValueAtTime(-dir*.8,t); p.pan.linearRampToValueAtTime(dir*.8,end); g.connect(p); out=p; } out.connect(SND.ambBus);
  const n=c.createBufferSource(), lp=c.createBiquadFilter(), ng=c.createGain(); n.buffer=SND.noise; n.loop=true; lp.type='lowpass'; lp.frequency.value=base==='apc'?420:760; ng.gain.value=.16; n.connect(lp); lp.connect(ng); ng.connect(g);
  const o=c.createOscillator(), ol=c.createBiquadFilter(), og=c.createGain(); o.type='sawtooth'; o.frequency.setValueAtTime(f*1.05,t); o.frequency.linearRampToValueAtTime(f*.94,end); ol.type='lowpass'; ol.frequency.value=f*5; og.gain.value=low; o.connect(ol); ol.connect(og); og.connect(g);
  [n,o].forEach(s=>{ s.start(t); s.stop(end+.05); });
}
/** 喇叭：短短兩聲。大車低，機車高 */
function sndHorn(k){
  const f=/^(scooter|bike)/.test(k)?620:(PASS_LOW[k.replace(/\d$/,'')]||[62])[0]<50?233:415;
  for (const delay of [0,.24]) for (const m of [1,1.26]) sndBurst({noise:false,type:'sawtooth',f0:f*m,f1:f*m*.995,dur:.2,vol:.16,delay,fFrom:1900,fTo:1300,bus:SND.ambBus});
}
function sndRelay(){ sndBurst({noise:false,f0:150,f1:90,dur:.09,vol:.35,fFrom:900,fTo:400});
  sndBurst({noise:true,fType:'bandpass',fFrom:2500,fTo:2000,dur:.03,vol:.25}); }

function audioTick(dt, now){
  const c=SND.ctx; if (!c || c.state!=='running') return;
  const L=SND.L, mode=(typeof M!=='undefined' && M.power) ? M.power.mode : 'main';
  const powered = mode==='main' && S.genOn;
  const near=(x,z,r)=>Math.max(0,1-Math.hypot(player.pos[0]-x,player.pos[1]-z)/r);
  // 在街上：地下室的聲音退得很遠，剩下風
  const up=upOn(); ramp(L.rain.gain,skyNow()==='rain'?(up?.055:.006):0,.6);
  // 發電機與燈、通風
  if (powered){
    ramp(L.gen.gain, up?.008:.035+.13*near(-12,-2.4,20), .4);
    L.genOsc[0].frequency.setTargetAtTime(49,sndT(),.6); L.genOsc[1].frequency.setTargetAtTime(98.6,sndT(),.6);
    ramp(L.buzz.gain,up?0:.0045,.3); ramp(L.vent.gain,up?.034+.014*Math.sin(now/2300):.022,.5);
  } else {
    // 斷電：引擎減速、慢慢停
    L.genOsc[0].frequency.setTargetAtTime(14,sndT(),.7); L.genOsc[1].frequency.setTargetAtTime(28,sndT(),.7);
    ramp(L.gen.gain,0,.9); ramp(L.buzz.gain,0,.05); ramp(L.vent.gain,0,1.2);
  }
  // 人聲：每 0.3 秒換一個目標音量，靠近公共空間更清楚；停電後一陣騷動再壓低
  SND.last.cr=(SND.last.cr||0)-dt;
  if (SND.last.cr<=0){ SND.last.cr=.3;
    const base=up?.006:.022+.06*near(1.5,3.5,14), stir=(mode==='cut'?2.2:1);
    ramp(L.crowdAM.gain,(.35+Math.random()*.65)*stir,.15); ramp(L.crowd.gain,base,.6); }
  // 空襲嗡鳴：依威脅段數
  const st=S.stage||1, dv = st===2?.018 : st===3?.06 : S.buzz>S.t?.026 : 0;       // 只是經過的那幾台，也聽得到
  ramp(L.drone.gain,dv,1.5);
  if (L.dronePan) L.dronePan.pan.setTargetAtTime(Math.sin(now/7000)*(st===3?.8:.4),sndT(),.5);
  L.droneOsc[1].frequency.setTargetAtTime(91.5+Math.sin(now/3100)*1.8,sndT(),.4);
  // 冷藏庫警示：脫離 2–8℃ 時，嗶—嗶—，每 1.4 秒一組
  if (S.fridge>8){
    const ph=(now/1000)%1.4, on=ph<.12||(ph>.22&&ph<.34);
    L.alarm.gain.setTargetAtTime(on ? .006+.05*near(FRIDGE[0],FRIDGE[1],12) : 0, sndT(), .004);
  } else ramp(L.alarm.gain,0,.05);
  // 事件：打擊、緊急照明亮起
  if ((S.strikes||0)>(SND.last.strikes||0)){ SND.last.strikes=S.strikes; sndStrike(); }
  if (mode==='emg' && SND.last.mode==='cut') sndRelay();
  SND.last.mode=mode;
}

function sndSet(on){
  SND.on=on;
  try { localStorage.setItem('stillopen.sound',on?'1':'0'); } catch(e){}
  const b=document.getElementById('btn-snd');
  if (b){ b.setAttribute('aria-pressed',String(on)); b.querySelector('b').textContent=on?'開':'關'; }
  if (on) sndInit();
  sndLevels();
}
/** 設定裡的三個音量 */
function sndLevels(){
  if (!SND.master) return;
  const to=(g,v)=>g.gain.setTargetAtTime(v,SND.ctx.currentTime,.05);
  to(SND.master, SND.on?SET.vol/100:0); to(SND.ambBus, SET.amb/100); to(SND.sfxBus, SET.sfx/100);
}
/* 操作音：很短、很小聲，讓手上的事有「做到了」的回應 */
const SFX={
  pill: ()=>[{noise:false,type:'triangle',f0:1500+Math.random()*500,f1:700,dur:.05,vol:.10,fFrom:5000,fTo:2500}],       // 藥片落在盤上
  strip:()=>[{fType:'bandpass',fFrom:4200,fTo:2600,dur:.09,vol:.17},{fType:'highpass',fFrom:5200,fTo:4000,dur:.05,vol:.10,delay:.05}],   // 鋁箔
  cut:  ()=>[{fType:'highpass',fFrom:3000,fTo:5200,dur:.07,vol:.16},{fType:'highpass',fFrom:4800,fTo:2800,dur:.05,vol:.13,delay:.09}],   // 剪刀開、合
  vial: ()=>[{noise:false,f0:2900+Math.random()*400,f1:2500,dur:.16,vol:.06,fFrom:8000,fTo:5000},{noise:false,f0:4700,f1:4400,dur:.08,vol:.03,fFrom:9000,fTo:6000}],
  bag:  ()=>[{fFrom:900,fTo:300,dur:.16,vol:.36}],
  back: ()=>[{noise:false,type:'triangle',f0:520,f1:330,dur:.07,vol:.08,fFrom:2500,fTo:900}],
  done: ()=>[{noise:false,type:'triangle',f0:660,f1:655,dur:.16,vol:.10,fFrom:4000,fTo:2000},{noise:false,type:'triangle',f0:880,f1:875,dur:.24,vol:.09,delay:.09,fFrom:4000,fTo:2000}],
  call: ()=>[{noise:false,type:'sine',f0:740,f1:735,dur:.18,vol:.08,fFrom:4000,fTo:2000}],
  stat: ()=>[0,.16].map(delay=>({noise:false,type:'square',f0:980,f1:975,dur:.09,vol:.11,delay,fFrom:3000,fTo:1800})),
  bad:  ()=>[{noise:false,type:'triangle',f0:196,f1:165,dur:.30,vol:.11,fFrom:1400,fTo:500}],           // 出了事：低低的一聲
  far:  ()=>[0,.5,.9].map((delay,i)=>({fFrom:260,fTo:40,dur:1.5,vol:.34-i*.08,delay})),      // 遠處的砲擊：悶的
  jet:  ()=>[{fType:'bandpass',fFrom:900,fTo:160,dur:3.2,vol:.16},{fFrom:240,fTo:40,dur:1.6,vol:.30,delay:2.4},{fFrom:220,fTo:36,dur:1.5,vol:.22,delay:2.9}],      // 低空的飛機，然後是悶響
  ui:   ()=>[{noise:false,type:'triangle',f0:420,f1:380,dur:.04,vol:.07,fFrom:2500,fTo:1200}],
};
const sfxAt={};                                   // 同一種聲音擠在一起（同一刻好幾件事）只響一次
function sfx(name){
  if (!SND.ctx || !SND.on || SND.ctx.state!=='running') return;
  const now=performance.now(); if (now-(sfxAt[name]||-1e9)<60) return;
  sfxAt[name]=now; SFX[name]().forEach(x=>sndBurst({...x,bus:SND.sfxBus}));
}
(function bindSound(){
  // 每一顆按鈕都有回應；數藥台的加減鈕有自己的聲音
  document.addEventListener('click',e=>{ const b=e.target.closest && e.target.closest('button,.job'); if (b && !b.disabled && b.dataset.st==null) sfx('ui'); });
  const start=()=>{ if (SND.on) sndInit(); };
  addEventListener('pointerdown',start,{passive:true});
  addEventListener('keydown',e=>{
    // 跟 main.js 一樣：打字中（含注音、倉頡組字）、按著 Ctrl／Alt／⌘ 時不算
    const el=e.target, typing=!!el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName||'') || el.isContentEditable);
    if ((e.key==='m'||e.key==='M') && !typing && !e.isComposing && !e.ctrlKey && !e.metaKey && !e.altKey){
      sndSet(!SND.on); e.preventDefault(); return; }
    start();
  });
  // 切到別的分頁就安靜下來
  document.addEventListener('visibilitychange',()=>{ if (!SND.ctx) return;
    if (document.hidden) SND.ctx.suspend().catch(()=>{}); else if (SND.on) SND.ctx.resume().catch(()=>{}); });
  const b=document.getElementById('btn-snd');
  if (b){ b.onclick=()=>sndSet(!SND.on); sndSet(SND.on); }
})();
