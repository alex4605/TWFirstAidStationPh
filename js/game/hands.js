"use strict";
/* 還開著 STILL OPEN — 檯面工作裡，要自己動手的八種
   寫藥袋、叫號發藥、退藥歸位、點架上、補急救箱、分給附近的站、裝撤離背包、點名換藥。跟點收那幾種共用同一張單子（kind:'flow'），差別只在玩法。
   每一種自己成一格：make 出題、ready 做完了沒、tap 點下去、mark 每一列對不對、left 進度、after 做完之後。
   畫面在 js/ui/hands-pane.js。題目用固定亂數，不動主亂數；做到哪裡都記在 j 上。 */

/* ---------- 寫藥袋：處方上的縮寫，換成看得懂的話 ---------- */
const SIG_WORD={'早上':'qam', '早晚':'bid', '早晚飯後':'bid pc', '睡前':'hs', '三餐前':'tid ac', '三餐後':'tid pc'};
/* ---------- 歸位：放哪裡，看品項本身的保存方式 ---------- */
const BINS={oral:'口服架', inj:'針劑抽屜', iv:'輸液區', cold:'冷藏庫', ctrl:'管制櫃', no:'隔離籃'};
const BACK_BAD=[['包裝裂開了','rt'],['效期過了','rt'],['標籤糊掉，看不出批號','rt'],['在窗台上放了一夜','cold']];
const binOf=d=>d.st==='ctrl'?'ctrl':d.st==='cold'?'cold':d.f==='輸液'?'iv':d.f==='針劑'?'inj':'oral';
/* ---------- 補急救箱：卡片上寫定量，箱子裡剩多少自己數 ---------- */
const KIT=['epi','atr','nabic','d50','amio','furoi','hydro','txa','dphi','dexa','ceftx','ns','lr'];
const KIT_BAD=['過期','裂了','沒有標籤'];
const TIE=10;      // 十排綁一捆

const HANDS={
  write:{ name:'寫藥袋', comp:'P2',
    make(k){ return keyedShuffle(FLOW_BAGS.filter(b=>SIG_WORD[b[3]]),k).slice(0,3).map(([id,per,day,when],i)=>{
      const x=SCAV_CHRONIC.find(y=>y.mg.some(m=>chronicId(y,m)===id)), mg=x.mg.find(m=>chronicId(x,m)===id), days=flowPick([3,5,7,10,14],k+'d'+i);
      return {id, n:chronicName(x,mg), nm:FLOW_NAMES[(flowInt(0,7,k+'nm')*2+i*2+flowInt(0,1,k+'s'+i))%FLOW_NAMES.length], per, day, when, days, sig:`${per}# ${SIG_WORD[when]} × ${days} 天`, q:per*day*days}; }); },
    blank:()=>({w:'',q:0}),
    ready:j=>j.ans.every(a=>a.w&&a.q>0),
    tap(j,what,i,v){ const a=j.ans[i]; if (what==='w') a.w=v; else a.q=Math.max(0,Math.min(99,a.q+ +v)); },
    mark(j,i){ const a=j.ans[i], r=j.rows[i]; return a.w!==r.when||a.q<r.q?'bad':a.q>r.q?'mid':'good'; },
    left:j=>`寫好 ${j.ans.filter(a=>a.w&&a.q>0).length}／${j.rows.length} 袋`,
    miss:(j,i)=>`你寫「${j.ans[i].w}，共 ${j.ans[i].q} 顆」，應該是「${j.rows[i].when}，共 ${j.rows[i].q} 顆」`,
    after(j,m){ const i=m.indexOf('bad'), r=j.rows[i];
      if (i>=0) S.pending.push({at:S.t+40+keyedRand('handw'+j.k)*60, note:{who:r.nm, txt:j.ans[i].w!==r.when?'藥師，袋子上寫的時間，跟醫師跟我講的不一樣。':`藥師，寫 ${r.days} 天，可是我怎麼數都不夠 ${r.days} 天。`}});
      else say(j.who,pick2(['字好清楚。我阿嬤一定看得懂。','這幾袋我照名字排好，等一下好叫。'],j),4600); } },

  match:{ name:'叫號發藥', comp:'P2',
    make(k,j){
      const born=i=>`${flowInt(28,88,k+'y'+i)} 年 ${flowInt(1,12,k+'m'+i)} 月`, pair=keyedShuffle([0,1,2,3,4,5,6,7],k+'p').slice(0,4), drug=keyedShuffle(FLOW_BAGS,k+'b');
      const P=pair.map((p,i)=>({nm:FLOW_NAMES[p*2+flowInt(0,1,k+'s'+i)], born:born(i)})), twin=n=>{ const i=FLOW_NAMES.indexOf(n); return FLOW_NAMES[i%2?i-1:i+1]; };
      // 四個人來領：一位的藥袋不在這裡，只有同名不同生日的；另外多一袋名字很像、但是人沒有來的
      const bags=P.map((p,i)=>({nm:p.nm, born:i===0?born('x'):p.born, own:i===0?-1:i})); bags.push({nm:twin(P[1].nm), born:born('z'), own:-1}); if (bags[0].born===P[0].born) bags[0].born='27 年 1 月';
      j.bagsOn=keyedShuffle(bags.map((b,i)=>({...b, id:drug[i][0]})),k+'o');
      const people=keyedShuffle(P.map((p,i)=>({...p, own:i})),k+'q'); return people.map(p=>({n:p.nm, nm:p.nm, born:p.born, bag:j.bagsOn.findIndex(b=>b.own===p.own)})); },
    blank:()=>null,
    at:j=>j.ans.findIndex(a=>a===null),
    ready:j=>j.ans.every(a=>a!==null),
    tap(j,what,i){ if (what==='undo'){ const n=j.ans.filter(a=>a!==null).length; if (n) j.ans[n-1]=null; return; } const at=HANDS.match.at(j); if (at>=0 && !j.ans.includes(i<0?NaN:i)) j.ans[at]=i; },
    mark(j,i){ const a=j.ans[i], r=j.rows[i]; return a===r.bag?'good':a===-1?'mid':'bad'; },
    left:j=>`發了 ${j.ans.filter(a=>a!==null).length}／${j.rows.length} 位`,
    miss(j,i){ const r=j.rows[i], b=j.bagsOn[j.ans[i]]; return `${r.nm}（${r.born}）：你${b?`給了 ${b.nm}（${b.born}）那一袋`:'說沒有他的'}，${r.bag<0?'他的藥袋其實不在這裡':'應該給寫著同一個名字和生日的那一袋'}`; },
    after(j,m){ const i=m.indexOf('bad');
      if (i>=0) S.pending.push({at:S.t+25+keyedRand('handm'+j.k)*50, note:{who:j.rows[i].nm, txt:'藥師，我回去打開才發現，這袋的生日不是我的。我還沒有吃。'}});
      else say(j.who,j.rows.some(r=>r.bag<0)?'同名同姓的那位，我請他先坐著，我去後面找他的單子。':'今天沒有人拿錯。',5000); } },

  put:{ name:'退藥歸位', comp:'P4',
    make(k){
      const of=t=>keyedShuffle(DRUGS.filter(d=>['口服','針劑','輸液'].includes(d.f)&&binOf(d)===t),k+t), L=[...of('oral').slice(0,3),...of('inj').slice(0,3),...of('ctrl').slice(0,1),...of('cold').slice(0,1),...of('iv').slice(0,flowInt(0,1,k+'iv'))].map(d=>({id:d.id, n:d.n, to:binOf(d), why:''}));
      const cold=keyedRand(k+'cold')<.4, rt=keyedShuffle(L.filter(r=>r.to==='oral'||r.to==='inj'),k+'bad').slice(0,cold?1:2);
      rt.forEach((r,i)=>{ r.why=BACK_BAD[(flowInt(0,2,k+'w')+i)%3][0]; r.to='no'; }); if (cold){ const r=L.find(x=>x.to==='cold'); r.why=BACK_BAD[3][0]; r.to='no'; }
      return keyedShuffle(L,k+'mix'); },
    blank:()=>null,
    at:j=>j.ans.findIndex(a=>a===null),
    ready:j=>j.ans.every(a=>a!==null),
    tap(j,what,i,v){ if (what==='undo'){ const n=j.ans.filter(a=>a!==null).length; if (n) j.ans[n-1]=null; return; } const at=HANDS.put.at(j); if (at>=0) j.ans[at]=v; },
    mark(j,i){ const a=j.ans[i], r=j.rows[i]; return a===r.to?'good':['ctrl','cold','no'].includes(r.to)?'bad':'mid'; },
    left:j=>`放好 ${j.ans.filter(a=>a!==null).length}／${j.rows.length} 樣`,
    miss:(j,i)=>`你放${BINS[j.ans[i]]}，應該放${BINS[j.rows[i].to]}${j.rows[i].why?`（${j.rows[i].why}）`:''}`,
    after(j,m){ const i=m.indexOf('bad'), r=j.rows[i];
      if (i>=0){ S.pending.push({at:S.t+30+keyedRand('handp'+j.k)*60, note:{who:'蘇護理師', txt:r.to==='ctrl'?`藥師，${drugShort(drugById[r.id])} 怎麼放在外面？我先拿在手上，沒有放下來過。`:r.to==='cold'?`藥師，${drugShort(drugById[r.id])} 不在冰箱裡，我摸到的時候是溫的。`:`藥師，我拿到一個${r.why}的 ${drugShort(drugById[r.id])}，差一點就用了。`}});
        if (r.to==='ctrl') mark('P3',false,'退回的管制藥品沒有放回管制櫃'); }
      else say(j.who,pick2(['籃子空了。這是今天第一個空的東西。','都回家了。我把籃子拿去洗。'],j),4600); } },

  tally:{ name:'點架上', comp:'P4',
    make(k){ return keyedShuffle(DRUGS.filter(d=>d.f==='口服'&&d.pk&&d.pk.type==='blister'&&d.st==='rt'&&d.have>d.pk.per&&d.have<=d.pk.per*39),k).sort((a,b)=>!!a.counted-!!b.counted).slice(0,3).map(d=>({id:d.id, n:d.n, per:d.pk.per, q:d.have, book:d.book})); },
    min:2,
    blank:()=>[0,0,0],
    total:(j,i)=>(j.ans[i][0]*TIE+j.ans[i][1])*j.rows[i].per+j.ans[i][2],
    ready:j=>j.rows.every((r,i)=>HANDS.tally.total(j,i)>0),
    tap(j,what,i,v){ const p=+what, a=j.ans[i]; a[p]=Math.max(0,Math.min([9,9,j.rows[i].per-1][p],a[p]+ +v)); },
    mark(j,i){ const e=Math.abs(HANDS.tally.total(j,i)-j.rows[i].q); return !e?'good':e<j.rows[i].per?'mid':'bad'; },
    left:j=>`點好 ${j.rows.filter((r,i)=>HANDS.tally.total(j,i)>0).length}／${j.rows.length} 樣`,
    miss:(j,i)=>`你點 ${HANDS.tally.total(j,i)} 顆，架上 ${j.rows[i].q} 顆`,
    after(j,m){ j.rows.forEach((r,i)=>{ const d=drugById[r.id]; if (m[i]==='good'){ d.counted=true; d.book=d.have; } else { d.counted=false; d.book=Math.max(0,HANDS.tally.total(j,i)-(r.q-d.have)); } });
      const off=j.rows.filter((r,i)=>m[i]==='good'&&r.book!==r.q).length; say(j.who,off?`帳面有 ${off} 樣不對，還好你點過。`:'數字都對得上。這種日子，對得上就很好了。',4800); } },

  par:{ name:'補急救箱', comp:'P12',
    make(k){ return keyedShuffle(KIT.map(id=>drugById[id]),k).filter(d=>d.have>=6).slice(0,5).map((d,i)=>{ const par=d.f==='輸液'?flowInt(1,2,k+'p'+i):flowInt(2,5,k+'p'+i), n=i===0?flowInt(0,par-1,k+'n'+i):flowInt(0,par,k+'n'+i), bad=n&&keyedRand(k+'b'+i)<.35?1:0;
      return {id:d.id, n:d.n, u:d.u||'支', par, has:n, bad, why:bad?flowPick(KIT_BAD,k+'w'+i):'', ans:par-n+bad}; }); },
    blank:()=>0,
    ready:j=>j.ans.some(a=>a>0),
    tap(j,what,i,v){ j.ans[i]=Math.max(0,Math.min(9,j.ans[i]+ +v)); },
    mark(j,i){ const a=j.ans[i], n=j.rows[i].ans; return a===n?'good':a>n?'mid':'bad'; },
    left:j=>`共拿 ${j.ans.reduce((a,b)=>a+b,0)} 支／瓶`,
    miss:(j,i)=>`你補 ${j.ans[i]}，要補 ${j.rows[i].ans}`,
    after(j,m){ j.rows.forEach((r,i)=>takeStock(drugById[r.id],Math.min(drugById[r.id].have,j.ans[i]),{}));
      const i=m.indexOf('bad');
      if (i>=0) S.pending.push({at:S.t+30+keyedRand('handk'+j.k)*70, note:{who:j.who, txt:`藥師，剛剛箱子打開，${drugShort(drugById[j.rows[i].id])} 少一支。我們找了一下才發現不是找不到，是沒有。`}});
      else say(j.who,m.includes('mid')?'蓋子蓋不太起來，不過多的總比少的好。':'封條貼上去了，寫了時間。下一個打開的人會謝謝你。',5000); } },

  /* 這一區只分到這些，三間站一起用。剛好分完、每一間都撐到同一天，只有一種分法 */
  share:{ name:'分給附近的站', comp:'P14',
    make(k,j){
      const d=keyedShuffle(DRUGS.filter(x=>x.f==='口服'&&x.pk&&x.pk.type==='blister'&&x.st==='rt'),k)[0], days=flowInt(4,6,k+'d'), use=keyedShuffle([1,2,3],k+'u'), gone=netNow().gone;
      const at=[...keyedShuffle(NET_ST.filter(n=>!gone.includes(n)),k+'s').slice(0,2),'這一站'];
      j.d=d.id; j.days=days; return at.map((n,i)=>{ const left=flowInt(0,(days-1)*use[i],k+'l'+i); return {id:d.id, n, use:use[i], left, ans:days*use[i]-left}; }); },
    total:j=>j.rows.reduce((a,r)=>a+r.ans,0),
    rest:j=>HANDS.share.total(j)-j.ans.reduce((a,b)=>a+b,0),
    blank:()=>0,
    ready:j=>HANDS.share.rest(j)===0,
    tap(j,what,i,v){ j.ans[i]=Math.max(0,Math.min(j.ans[i]+HANDS.share.rest(j),j.ans[i]+ +v)); },
    mark(j,i){ const e=j.ans[i]-j.rows[i].ans; return !e?'good':e<=-j.rows[i].use?'bad':'mid'; },
    left:j=>HANDS.share.rest(j)?`還有 ${HANDS.share.rest(j)} 排沒有分`:'都分完了',
    miss(j,i){ const r=j.rows[i]; return `你給 ${j.ans[i]} 排，撐 ${dayTxt((r.left+j.ans[i])/r.use)}；給 ${r.ans} 排，三間都撐到第 ${j.days} 天`; },
    after(j,m){ const i=m.indexOf('bad');
      if (i>=0) S.pending.push({at:S.t+30+keyedRand('hands'+j.k)*60, note:{who:j.rows[i].n==='這一站'?'蘇護理師':`${j.rows[i].n}的藥師`, txt:j.rows[i].n==='這一站'?'藥師，你把我們自己的也分出去了。大家都說你人很好，可是我們明天就要開始數了。':'我們會先斷。沒有怪你，只是先跟你說一聲。'}});
      else { say(`${j.rows[0].n}的藥師`,'收到。算得剛剛好，三間一起撐。晚上點名見。',5200); if (!m.includes('mid') && !chose('share',0)) S.wldDid=askDone().concat([['share',0]]); } } },

  /* 五間站各缺一樣、各多一樣。四間配得起來；剩下那一間，只有同一個藥、不同含量的 */
  roll:{ name:'點名換藥', comp:'P14',
    make(k,j){
      const two=keyedShuffle(SCAV_CHRONIC.filter(x=>x.mg.length>1),k+'two')[0], [m0,m1]=keyedShuffle(two.mg,k+'mg'), rest=keyedShuffle(SCAV_CHRONIC.filter(x=>x!==two),k+'r').slice(0,4), it=(x,m)=>({id:chronicId(x,m), n:chronicName(x,m)});
      const lack=[...rest.map((x,i)=>it(x,flowPick(x.mg,k+'m'+i))), it(two,m0)], step=flowInt(1,4,k+'st'), have=[]; lack.forEach((d,i)=>{ have[(i+step)%5]=i===4?it(two,m1):d; });
      const st=['這一站',...keyedShuffle(NET_ST.filter(n=>!netNow().gone.includes(n)),k+'s').slice(0,4)]; while (st.length<5) st.push(NET_ST.find(n=>!st.includes(n)));
      const at=keyedShuffle(st,k+'at'); j.have=at.map((n,i)=>({...have[i], at:n})); return keyedShuffle(at.map((n,i)=>({id:lack[i].id, n, want:lack[i].n, own:i, from:i===4?-1:(i+step)%5})),k+'q'); },
    blank:()=>null,
    at:j=>j.ans.findIndex(a=>a===null),
    ready:j=>j.ans.every(a=>a!==null),
    tap(j,what,i){ HANDS.match.tap(j,what,i); },
    mark(j,i){ const a=j.ans[i], r=j.rows[i]; return a===r.from?'good':a===-1?'mid':'bad'; },
    left:j=>`問過 ${j.ans.filter(a=>a!==null).length}／${j.rows.length} 站`,
    miss(j,i){ const r=j.rows[i], b=j.have[j.ans[i]]; return `缺 ${r.want}。你${b?`配了${b.at}的 ${b.n}`:'說沒有'}，${r.from<0?'其實沒有一樣的：同一個藥，含量不同':`${j.have[r.from].at}有一樣的`}`; },
    after(j,m){ const i=m.indexOf('bad');
      if (i>=0) S.pending.push({at:S.t+40+keyedRand('handr'+j.k)*60, note:{who:j.rows[i].n==='這一站'?'吳志工':`${j.rows[i].n}的藥師`, txt:'騎了四十分鐘換到了，打開來不是我們缺的那一種。沒關係，我們先記著，下次點名再問。'}});
      else { say(j.who,'配到四對。最後那一站說「沒關係，明天再問」，他每天都這樣說。',5400); if (!m.includes('mid') && !chose('roll',0)) S.wldDid=askDone().concat([['roll',0]]); } } },

  /* 背得動的有限。旁邊寫的是今天有幾個人靠它：在重量裡面，讓最多人有藥 */
  evac:{ name:'裝撤離背包', comp:'P8',
    make(k,j){
      const L=[...keyedShuffle(DRUGS.filter(d=>d.f==='輸液'),k+'iv').slice(0,1),...keyedShuffle(DRUGS.filter(d=>d.f==='針劑'&&d.have>0),k+'in').slice(0,2),...keyedShuffle(DRUGS.filter(d=>d.f==='口服'&&d.have>0),k+'po').slice(0,3)];
      const R=keyedShuffle(L.map((d,i)=>({id:d.id, n:d.n, kg:d.f==='輸液'?flowInt(5,7,k+'w'+i):flowInt(1,4,k+'w'+i), who:flowInt(2,14,k+'p'+i)})),k+'z');
      j.max=Math.round(R.reduce((a,r)=>a+r.kg,0)*.55); let best=[0,0];
      for (let b=1;b<1<<R.length;b++){ let kg=0, who=0; R.forEach((r,i)=>{ if (b>>i&1){ kg+=r.kg; who+=r.who; } }); if (kg<=j.max && who>best[1]) best=[b,who]; }
      j.top=best[1]; R.forEach((r,i)=>{ r.best=!!(best[0]>>i&1); }); return R; },
    kg:j=>j.rows.reduce((a,r,i)=>a+(j.ans[i]?r.kg:0),0),
    who:j=>j.rows.reduce((a,r,i)=>a+(j.ans[i]?r.who:0),0),
    blank:()=>0,
    ready:j=>HANDS.evac.kg(j)>0 && HANDS.evac.kg(j)<=j.max,
    tap(j,what,i){ j.ans[i]=j.ans[i]?0:1; },
    mark(j,i){ if (HANDS.evac.who(j)>=j.top*.95) return 'good'; const r=j.rows[i]; return !!j.ans[i]===r.best?'good':r.best?'bad':'mid'; },
    left:j=>`${HANDS.evac.kg(j)}／${j.max} 公斤，${HANDS.evac.who(j)} 個人有藥`,
    miss:(j,i)=>j.rows[i].best?`留下來了。換掉別的就背得動，會多 ${j.rows[i].who} 個人有藥`:'帶了這一樣，別的就背不動',
    after(j,m){ const i=m.indexOf('bad');
      if (i>=0) S.pending.push({at:S.t+30+keyedRand('hande'+j.k)*60, note:{who:'站長', txt:`背包我試背了，走得動。可是裡面沒有 ${drugShort(drugById[j.rows[i].id])}。有 ${j.rows[i].who} 個人每天靠它，他們會問我。`}});
      else say(j.who,pick2(['背起來了，樓梯也走得上去。希望用不到。','我把背包放在門邊。大家看到它，反而比較安心。'],j),5200); } },
};
const dayTxt=n=>`${Number.isInteger(n)?n:n.toFixed(1)} 天`;
for (const m in HANDS){ FLOW_NAME[m]=HANDS[m].name; FLOW_MAKE[m]=HANDS[m].make; FLOW_AFTER[m]=HANDS[m].after; }      // 其餘的由 flow.js 看 HANDS 分派
