"use strict";
/* 還開著 STILL OPEN — 檯面工作：出入庫的幾種（其他要動手的在 hands.js）
   點收：送貨單跟實際的東西一項一項對。備出庫：幾個人、幾天，換算成幾排。
   排效期：先到期的先出，過期的挑出來。找批號：通報停用的那一批，從長得很像的批號裡找出來。
   題目用固定亂數排，不動主亂數；做了什麼都記在 j 上。 */
const FLOW_NAME={recv:'點收', pack:'備出庫', bags:'覆核藥袋', fefo:'排效期', recall:'找批號'};
const FLOW_MIN=j=>Math.round(T.flow+j.rows.length*T.flowRow);
const FLOW_SIGN=['recv','pack'];                                      // 東西換手的，要雙方簽收
const RECV_CH={ok:'相符', item:'東西不對', qty:'數量不對', exp:'效期不行', cold:'沒有保冷'};
const BAG_CH={ok:'都對', item:'藥不對', qty:'顆數不對', who:'名字不對', use:'用法不對'};
const flowCh=j=>j.mode==='bags'?BAG_CH:RECV_CH;                       // 兩種逐項核對共用同一套判定
const ymN=e=>e.y*12+e.m, ymTxt=e=>`${e.y}/${String(e.m).padStart(2,'0')}`, ymAdd=(e,n)=>{ const k=ymN(e)-1+n; return {y:Math.floor(k/12), m:k%12+1}; };
const expired=e=>ymN(e)<ymN(FLOW_NOW);
const flowPick=(a,k)=>a[Math.floor(keyedRand(k)*a.length)], flowInt=(a,b,k)=>a+Math.floor(keyedRand(k)*(b-a+1));
const flowBatch=k=>'ABCDEFGHJKLMNPRSTUVWXYZ'[flowInt(0,22,k)]+'ABCDEFGHJKLMNPRSTUVWXYZ'[flowInt(0,22,k+'b')]+String(flowInt(10000,99999,k+'n'));

/** 外面送來、本站清單上沒有的：先挑還沒有人來問過的，之後才有機會被問到 */
function flowNew(key, n){
  const met=id=>(S.oddSeen||[]).includes(id)||!!oddOf(id), L=[];
  SCAV_CHRONIC.forEach(x=>x.mg.forEach(mg=>{ const id=chronicId(x,mg); if (OFF_CASES[id]&&!met(id)) L.push({id,x,mg}); }));
  const M=keyedShuffle(L,key), c=M.find(o=>o.x.cold);
  return (c && n>2 && keyedRand(key+'cold')<.5 ? [c,...M.filter(o=>o!==c)] : M).slice(0,n);        // 點收一箱，一半有一樣要冷藏的
}
/** 送錯的那一樣：同一種藥的另一個含量，或同一種容器的另一種藥 */
function flowWrong({x,mg},key){
  const other=x.mg.find(m=>m!==mg); if (other) return {id:chronicId(x,other), n:chronicName(x,other)};
  const same=SCAV_CHRONIC.filter(y=>y.k!==x.k && (x.each ? y.each===x.each && (y.art||'')===(x.art||'') : !y.each && !y.bottle===!x.bottle));
  const y=flowPick(same.length?same:SCAV_CHRONIC.filter(z=>z.k!==x.k), key); return {id:chronicId(y,y.mg[0]), n:chronicName(y,y.mg[0])};
}
const FLOW_MAKE={
  recv(k){
    const own=keyedShuffle(DRUGS.filter(d=>d.st==='rt'&&d.f!=='輸液'&&d.f!=='外用'),k+'own').slice(0,2).map(d=>({id:d.id, own:true, n:d.n, u:d.u, q:Math.max(2,Math.round(d.q*(.06+.1*keyedRand(k+d.id))))}));
    const odd=flowNew(k+'new',3).map(o=>{ const f=OFFLIST[o.id]; return {id:o.id, o, n:f.n, u:f.u, q:o.x.each?flowInt(1,4,k+o.id):o.x.per[0]*flowInt(1,3,k+o.id), chill:!!o.x.cold}; });
    const rows=keyedShuffle([...own,...odd],k+'mix');
    const bad=keyedShuffle(rows.map((r,i)=>i),k+'bad').slice(0,keyedRand(k+'n')<.12?0:flowInt(1,2,k+'n2'));
    return rows.map((r,i)=>{
      const e=ymAdd(FLOW_NOW, flowInt(5,30,k+'e'+i)), row={id:r.id, own:!!r.own, n:r.n, u:r.u, q:r.q, exp:ymTxt(e), chill:r.chill, got:{id:r.id, n:r.n, q:r.q, exp:ymTxt(e)}, err:'ok'};
      if (bad.includes(i)){
        const can=[...(r.o?['item','item']:[]), 'qty','exp', ...(r.chill?['cold','cold','cold']:[])], er=flowPick(can,k+'er'+i); row.err=er;
        if (er==='item') Object.assign(row.got, flowWrong(r.o,k+'w'+i));
        if (er==='qty') row.got.q = r.q>9 ? r.q-flowInt(1,Math.max(1,Math.floor(r.q*.2)),k+'q'+i) : r.q>1 ? r.q-1 : r.q+1;
        if (er==='exp'){ row.got.exp=ymTxt(ymAdd(FLOW_NOW,-flowInt(1,9,k+'x'+i))); if (keyedRand(k+'same'+i)<.5) row.exp=row.got.exp; }      // 一半是單子上就寫著過期的日期：兩邊一樣，照樣不能收
        if (er==='cold') row.got.warm=true;
      }
      return row; });
  },
  pack(k){
    const L=keyedShuffle(FLOW_PACK,k).map((p,i)=>{ const d=drugById[p.id], men=flowInt(3,8,k+'m'+p.id), days=flowInt(2,5,k+'d'+p.id), need=men*p.per*p.day*days, per=d.pk.per;
      return {id:p.id, n:d.n, per, men, days, dose:p.per, day:p.day, need, ans:Math.ceil(need/per)}; });
    return L.filter(r=>drugById[r.id].have>=r.ans*r.per).slice(0,4);
  },
  bags(k){
    const L=keyedShuffle(FLOW_BAGS,k).slice(0,4), days=pickDays(k), pair=keyedShuffle([0,1,2,3,4,5,6,7],k+'p');
    const bad=keyedShuffle([0,1,2,3],k+'bad').slice(0,keyedRand(k+'n')<.15?0:flowInt(1,2,k+'n2'));
    return L.map(([id,per,day,when],i)=>{
      const x=SCAV_CHRONIC.find(y=>y.mg.some(m=>chronicId(y,m)===id)), mg=x.mg.find(m=>chronicId(x,m)===id), side=flowInt(0,1,k+'s'+i), nm=FLOW_NAMES[pair[i]*2+side], q=per*day*days;
      const row={id, x, n:chronicName(x,mg), nm, per, day, when, days, q, err:'ok', got:{id, n:chronicName(x,mg), nm, day, when, q}};
      if (bad.includes(i)){ const er=row.err=flowPick(['item','item','qty','who','use'],k+'er'+i);
        if (er==='item') Object.assign(row.got, flowWrong({x,mg},k+'w'+i));
        if (er==='qty') row.got.q=q+(keyedRand(k+'q'+i)<.7?-1:1)*per*day;                       // 差一天份
        if (er==='who') row.got.nm=FLOW_NAMES[pair[i]*2+1-side];
        if (er==='use'){ const alt=[[1,'早上'],[2,'早晚'],[3,'三餐後']].filter(a=>a[0]!==day); [row.got.day,row.got.when]=flowPick(alt,k+'u'+i); } }
      return row; });
  },
  fefo(k){
    const o=flowNew(k,1)[0]||{id:'ceti'}, offs=keyedShuffle([-4,-1,2,3,5,8,11,14,20],k+'o').slice(0,5); if (!offs.some(x=>x>0)) offs[0]=2;
    const EN='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' '), style=keyedShuffle([0,1,2,3,4],k+'s');
    return offs.map((n,i)=>{ const e=ymAdd(FLOW_NOW,n), last=new Date(e.y,e.m,0).getDate(), made=ymAdd(e,-36);
      const lab=[`EXP ${ymTxt(e)}`, `有效期限 ${e.y-1911} 年 ${e.m} 月`, `EXP ${EN[e.m-1]} ${e.y}`, `有效日期 ${e.y}.${String(e.m).padStart(2,'0')}.${last}`, `製造日期 ${ymTxt(made)}　保存三年`][style[i]];
      return {id:o.id, e, lab, batch:flowBatch(k+'b'+i)}; });
  },
  recall(k){
    const L=flowNew(k,2), a=(L[0]||{id:'ceti'}).id, b=(L[1]||{id:'famo'}).id, hit=flowBatch(k+'hit'), n=flowInt(1,3,k+'n');
    const near=i=>{ const c=hit.split(''), p=2+flowInt(0,4,k+'p'+i); if (keyedRand(k+'t'+i)<.5 && p<6 && c[p]!==c[p+1]) [c[p],c[p+1]]=[c[p+1],c[p]]; else c[p]=String((+c[p]+1+flowInt(0,7,k+'c'+i))%10); return c.join(''); };
    return keyedShuffle([...Array.from({length:n},()=>({id:a,batch:hit,hit:true})), ...Array.from({length:6-n},(_,i)=>({id:a,batch:near(i)})), {id:b,batch:hit}],k+'z');
  },
};
const pickDays=k=>flowPick([3,5,7],k+'days');
/** 進到佇列的那一刻才排內容：架上有什麼、哪些藥還沒有人問過，那時候才知道 */
function openFlow(j){
  const k='flow'+DAY+'|'+j.k;
  let rows=FLOW_MAKE[j.mode](k,j);
  if (['pack','tally','par'].includes(j.mode) && rows.length<2){ j.mode='fefo'; rows=FLOW_MAKE.fefo(k); }      // 架上不夠出這一題
  j.from=flowPick(FLOW_FROM[j.mode],k+'f'); j.who=j.from.who; j.rows=rows; j.title=`${FLOW_NAME[j.mode]}：${j.from.where}`;
  j.ans=HANDS[j.mode]?rows.map(HANDS[j.mode].blank):j.mode==='pack'?rows.map(()=>0):[]; j.seq=[]; j.out=[]; j.rec=false;
  if (j.mode==='recall') j.hit=rows.find(r=>r.hit);
}
/** 開站時排好今天的檯面工作。點收與覆核每天都有，其他的輪流：連著兩天遇到的不太一樣 */
const FLOW_TURN=['write','match','put','tally','par','share','pack','fefo','recall','evac','roll'];
function startFlow(){
  const L0=byWar(FLOW_TURN.map(id=>({id})),'flowm').map(x=>x.id), at=warDay()*5, turn=[0,1,2,3,4].map(i=>L0[(at+i)%L0.length]), L=['recv',turn[0],'bags',...turn.slice(1),'recv'];
  L.forEach((mode,i)=>JOBS.push({kind:'flow', mode, k:i, t:freeTime('flow'+i, 25+i*620/L.length, 25+(i+1)*620/L.length)}));
}

/* ---------- 對不對 ---------- */
const fefoWant=j=>j.rows.map((r,i)=>i).filter(i=>!expired(j.rows[i].e)).sort((a,b)=>ymN(j.rows[a].e)-ymN(j.rows[b].e));
const flowReady=j=>HANDS[j.mode]?HANDS[j.mode].ready(j):({recv:()=>j.rows.every((r,i)=>j.ans[i]), bags:()=>j.rows.every((r,i)=>j.ans[i]), pack:()=>j.ans.some(n=>n>0), fefo:()=>j.seq.length+j.out.length===j.rows.length, recall:()=>j.out.length>0})[j.mode]();
/** 每一列的判定：good／mid／bad */
function flowMark(j,i){
  if (HANDS[j.mode]) return HANDS[j.mode].mark(j,i);
  const r=j.rows[i];
  if (j.mode==='recv'||j.mode==='bags') return j.ans[i]===r.err?'good':r.err==='ok'||j.ans[i]!=='ok'?'mid':'bad';
  if (j.mode==='pack') return j.ans[i]===r.ans?'good':j.ans[i]>r.ans?'mid':'bad';
  if (j.mode==='fefo'){ if (expired(r.e)) return j.out.includes(i)?'good':'bad'; return j.out.includes(i)?'mid':fefoWant(j).indexOf(i)===j.seq.filter(x=>!expired(j.rows[x].e)).indexOf(i)?'good':'bad'; }
  return !!r.hit===j.out.includes(i)?'good':r.hit?'bad':'mid';
}
/** 動手做：排下一個、拿出來、加減一排 */
function flowTap(j,what,i,v){
  if (HANDS[j.mode]) HANDS[j.mode].tap(j,what,i,v);
  else if (j.mode==='recv'||j.mode==='bags') j.ans[i]=v;
  else if (j.mode==='pack') j.ans[i]=Math.max(0,Math.min(40,j.ans[i]+v));
  else { const L=what==='out'?j.out:j.seq, other=what==='out'?j.seq:j.out, at=L.indexOf(i);
    if (at>=0) L.splice(at,1); else { L.push(i); const o=other.indexOf(i); if (o>=0) other.splice(o,1); } }
  sfx('pill'); dirty.detail=true;
}
function answerFlow(j){
  if (!flowReady(j)) return;
  const helper=availHelper('count'), hn=helper?helper.h.name:null;
  startWork(`${j.title}${hn?`・${hn}協助`:''}`, Math.max(1,Math.round(FLOW_MIN(j)*(helper?.7:1))), ()=>{
    j.status='done'; j.doneAt=S.t;
    const m=j.rows.map((r,i)=>flowMark(j,i)), bad=m.filter(x=>x==='bad').length, mid=m.filter(x=>x==='mid').length;
    j.score=[m.length-bad-mid, bad, mid]; FLOW_AFTER[j.mode](j,m);
    mark(HANDS[j.mode]?HANDS[j.mode].comp:'P4', !bad&&!mid, `${j.title}：${m.length} 項${bad||mid?`，${bad?`${bad} 項做錯`:''}${bad&&mid?'、':''}${mid?`${mid} 項不夠準`:''}`:'都正確'}`);
    if (FLOW_SIGN.includes(j.mode)) mark('P14', j.rec, `${j.title}：${j.rec?'雙方在單子上簽收':'沒有留下簽收紀錄'}`);
    if (hn) mark('P10', true, `${hn} 協助${FLOW_NAME[j.mode]}`);
    log(`${j.title}：正確 ${j.score[0]}／${m.length}。`, bad?'l-bad':mid?'l-warn':'l-ok');
    dirty.q=dirty.detail=dirty.stock=true;
  }, j);
}
const FLOW_AFTER={
  recv(j,m){
    j.rows.forEach((r,i)=>{
      const kept = j.ans[i]==='ok' || (r.err==='qty'&&j.ans[i]==='qty'); if (!kept) return;
      const d=r.own&&drugById[r.id];
      if (d){ d.have+=r.err==='exp'?0:r.got.q; d.book+=j.ans[i]==='ok'?r.q:r.got.q; return; }
      if (r.err==='exp'||r.err==='cold') return;                       // 上架前貼標籤的時候才發現，只能報廢
      addOdd(r.got.id, r.got.q, `${j.from.where}送來的`); queueOdd(r.got.id, S.t+15+keyedRand('flowq'+r.got.id)*80);
    });
    if (m.includes('bad')) say('蘇護理師','藥師，剛剛那一箱我上架的時候覺得怪怪的，跟單子不一樣。',5200);
    else if (j.rows.some(r=>r.err!=='ok')) say(j.who,pick2(['真的欸。你不說我還沒發現，我把差異寫在單子上帶回去。','少的我簽，多的你留著。下一趟我再跟他們對。','我回去再找一次。找不到就是真的沒有。'],j),5200);
  },
  pack(j,m){
    j.rows.forEach((r,i)=>takeStock(drugById[r.id], Math.min(drugById[r.id].have, j.ans[i]*r.per)));
    const i=m.indexOf('bad');
    if (i>=0) S.pending.push({at:S.t+60+keyedRand('flows'+j.k)*60, note:{who:j.who, txt:`藥師，${drugShort(drugById[j.rows[i].id])} 不夠，還沒到最後一天就沒了。`}});
    say(j.who, m.includes('mid')?'這麼多？我還以為不夠分。那我帶走了。':'好，我清點過了，走了。',4400);
  },
  bags(j,m){
    const i=m.indexOf('bad'), r=j.rows[i];
    if (i>=0) S.pending.push({at:S.t+40+keyedRand('flowb'+j.k)*60, note:{who:j.rows[i].nm, txt:{item:`藥師，這包藥跟我平常吃的不一樣，我不敢吃。`, qty:`藥師，我數了好幾次，${r.days} 天的藥不夠啊。`, who:'藥師，這包上面不是我的名字欸，我的呢？', use:'藥師，袋子上寫的跟醫師講的不一樣，到底一天吃幾次？'}[r.err]}});
    say(j.who, i>=0||m.includes('mid')?'好，那我拿去發了。':j.rows.some(x=>x.err!=='ok')?pick2(['還好有你看第二眼。我把那幾包拆掉重裝。','差一個字就給錯人了。我重裝，裝完再拿給你看。','我裝到後面眼睛都花了。這幾包我重來。'],j):'呼，都對。那我拿去發了。',5000);
  },
  fefo(j,m){
    const id=j.rows[0].id; addOdd(id, 1, '剛排好效期的'); queueOdd(id, S.t+20+keyedRand('flowf'+id)*70);
    if (m.includes('bad')) log('※ 架上的順序跟效期對不起來。先拿到的那一盒，不是最快到期的。','l-warn');
  },
  recall(j,m){
    if (j.rows.some((r,i)=>r.hit&&m[i]==='bad')) { S.pending.push({at:S.t+40+keyedRand('flowr'+j.k)*40, note:{who:'蘇護理師', txt:`我剛剛在架上又看到一盒 ${j.hit.batch}。這不是要停用的那一批嗎？`}}); }
    else say('站長','找齊了就好。我回報出去：數量、放在哪裡、有沒有已經發出去的。',5200);
  },
};
