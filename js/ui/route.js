"use strict";
/* 還開著 STILL OPEN — 檯面工作第九種：送藥路線
   一台機車、五間站、一條今天不能走的路。冷藏的有時間限制，油只夠繞一小段。
   題目用固定亂數；走到哪裡記在 j.seq。規則跟畫面都在這一份。 */
const ROUTE_HOME=[160,112];
const ROUTE_AT=[[44,40],[150,30],[272,44],[286,124],[238,196],[112,200],[34,132]];
const legMin=(a,b)=>Math.max(3,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/11));
const routeCut=(j,a,b)=>j.cut[0]===a&&j.cut[1]===b||j.cut[0]===b&&j.cut[1]===a;
const routeXY=(j,i)=>i<0?ROUTE_HOME:j.rows[i].at;
/** 照這個順序走，每一站是第幾分鐘到的 */
function routeTimes(j,seq=j.seq){ let t=0, p=-1; return seq.map(i=>{ t+=legMin(routeXY(j,p),routeXY(j,i)); p=i; return t; }); }
const routeOpen=(j,seq)=>seq.every((i,n)=>!routeCut(j,n?seq[n-1]:-1,i));
function routePerm(n){ const out=[]; (function go(a,left){ if (!left.length) out.push(a); left.forEach(x=>go([...a,x],left.filter(y=>y!==x))); })([],Array.from({length:n},(_,i)=>i)); return out; }
HANDS.route={ name:'送藥路線', comp:'P14',
  make(k,j){
    const open=NET_ST.filter(n=>!netNow().gone.includes(n)), st=keyedShuffle(open.length>=5?open:NET_ST,k+'s').slice(0,5), at=keyedShuffle(ROUTE_AT,k+'at').slice(0,5), ids=keyedShuffle(DRUGS.filter(d=>d.f==='口服'&&d.st==='rt'),k+'d'), cold=keyedShuffle(DRUGS.filter(d=>d.st==='cold'),k+'c')[0];
    const R=j.rows=st.map((n,i)=>({n, at:at[i], id:i?ids[i].id:cold.id, drug:i?ids[i].n:cold.n, cold:!i})), all=routePerm(5), len=s=>routeTimes(j,s)[4], sort=()=>all.filter(s=>routeOpen(j,s)&&routeTimes(j,s)[s.indexOf(0)]<=j.lim).sort((a,b)=>len(a)-len(b));
    j.lim=legMin(ROUTE_HOME,R[0].at)+flowInt(9,15,k+'lim'); j.cut=[9,9]; const b=sort()[0], c=flowInt(0,3,k+'cut'); j.cut=[b[c],b[c+1]];      // 斷掉的是原本最順的那條路
    j.best=sort()[0]; j.top=len(j.best); j.max=Math.round(j.top*1.1)+1; return R; },
  blank:()=>null,
  ready:j=>j.seq.length===j.rows.length,
  tap(j,what,i){ if (what==='undo') j.seq.pop(); else if (!j.seq.includes(i) && !routeCut(j,j.seq.length?j.seq[j.seq.length-1]:-1,i)) j.seq.push(i); },
  mark(j,i){ const t=routeTimes(j); if (j.rows[i].cold && t[j.seq.indexOf(i)]>j.lim) return 'bad'; return t[t.length-1]>j.max && i===j.seq[j.seq.length-1]?'mid':'good'; },
  left:j=>`走了 ${j.seq.length}／${j.rows.length} 站，${routeTimes(j).pop()||0} 分鐘`,
  miss(j,i){ const t=routeTimes(j); return j.rows[i].cold && t[j.seq.indexOf(i)]>j.lim?`第 ${t[j.seq.indexOf(i)]} 分鐘才到，冰寶只撐 ${j.lim} 分鐘`:`整趟 ${t[4]} 分鐘，油只夠 ${j.max} 分鐘。可以走：${j.best.map(x=>j.rows[x].n).join('→')}，${j.top} 分鐘`; },
  after(j,m){ const i=m.indexOf('bad');
    if (i>=0) S.pending.push({at:S.t+40+keyedRand('handq'+j.k)*60, note:{who:`${j.rows[i].n}的藥師`, txt:`${drugShort(drugById[j.rows[i].id])} 到了，可是冰寶已經是溫的。我先隔離，不敢用。`}});
    else if (m.includes('mid')) say(j.who,'最後一段是牽著走的。藥有到，腿快斷了。',5200);
    else { say(j.who,pick2(['五間都到了，油還剩一點點。我明天照這個順序走。','最後那一站的人站在門口等。他說聽到引擎聲就知道是我們。'],j),5400); if (!chose('route',0)) S.wldDid=askDone().concat([['route',0]]); } } };
FLOW_NAME.route=HANDS.route.name; FLOW_MAKE.route=HANDS.route.make; FLOW_AFTER.route=HANDS.route.after; FLOW_TURN.push('route');
FLOW_HINT.route='點下一站要去哪裡。<b>紅色那條路今天不能走；冷藏的要在時間內到；總時間不能超過油量。</b>';
FLOW_GO.route='照這樣走';
FLOW_BODY.route=function(j,done){
  const now=done?-2:j.seq.length?j.seq[j.seq.length-1]:-1, t=routeTimes(j), tot=t[t.length-1]||0, P=i=>routeXY(j,i), line=(a,b,c)=>`<path class="${c}" d="M${P(a)}L${P(b)}"/>`, mid=(a,b)=>P(a).map((v,n)=>(v+P(b)[n])/2);
  const [cx,cy]=mid(...j.cut), left=j.rows.map((r,i)=>i).filter(i=>!j.seq.includes(i));
  const map=`<svg class="rtmap" viewBox="0 0 320 232" role="img" aria-label="附近五間站的位置"><path class="river" d="M0 92C70 60 120 96 176 70S270 96 320 74"/>
    ${line(...j.cut,'cut')}${done?'':left.filter(i=>!routeCut(j,now,i)).map(i=>line(now,i,'may')).join('')}${j.seq.map((i,n)=>line(n?j.seq[n-1]:-1,i,'went')).join('')}<text class="x" x="${cx}" y="${cy+5}">✕</text>
    <g class="home"><rect x="${ROUTE_HOME[0]-7}" y="${ROUTE_HOME[1]-7}" width="14" height="14"/><text x="${ROUTE_HOME[0]}" y="${ROUTE_HOME[1]+20}">這一站</text></g>
    ${j.rows.map((r,i)=>{ const n=j.seq.indexOf(i), [x,y]=r.at; return `<g class="st${n>=0?' in':''}${r.cold?' cold':''}" ${done?'':`data-fl="go" data-i="${i}"`}><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y+4}" class="n">${n>=0?n+1:r.cold?'冰':''}</text><text x="${x}" y="${y+25}">${r.n}</text></g>`; }).join('')}</svg>`;
  const row=i=>{ const r=j.rows[i], n=j.seq.indexOf(i); return `<b>${n>=0?`${n+1}. `:''}${r.n}</b><small>${r.drug}${r.cold?`　<em>冷藏，${j.lim} 分鐘內要到</em>`:''}</small>`; };
  if (done) return map+j.seq.map((i,n)=>`<div class="flow-r ${flowMark(j,i)}">${row(i)}　第 ${t[n]} 分鐘到${flowMark(j,i)==='good'?'':handDone(j,i)}</div>`).join('');
  return `<div class="packbar${tot>j.max?' over':''}"><i style="width:${Math.min(100,tot/j.max*100)}%"></i><b>${tot}／${j.max} 分鐘的油${tot>j.max?'　不夠':''}</b></div>${map}
    <div class="rtgo">${left.map(i=>{ const no=routeCut(j,now,i); return `<button data-fl="go" data-i="${i}" ${no?'disabled':''}>${row(i)}<span>${no?'路斷了':`＋${legMin(P(now),P(i))} 分，第 ${tot+legMin(P(now),P(i))} 分鐘到`}</span></button>`; }).join('')}</div>
    ${j.seq.length?'<div class="btnrow"><button class="sbtn" data-fl="undo" data-i="0">退回上一站</button></div>':''}`;
};
