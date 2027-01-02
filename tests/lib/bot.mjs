/* 會亂按的玩家：跑完一整班，把看得到的按鈕都按過。
   它不求答對，只求走過每一條路；答對的機率由 skill 決定。
   自己有一條亂數，跟遊戲的種子無關，所以同樣的參數永遠跑出同一場。 */
function prng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function playShift(g, { seed = 1, skill = 0.6, ms = 100, maxFrames = 60000, onStep, who, rest, duty, handAt, until } = {}) {
  const r = prng(seed), pick = a => a[Math.floor(r() * a.length)];
  const D = g.dom, seen = new Set();
  let acts = 0;
  const live = a => a.filter(e => !e.disabled);
  const inDetail = s => live(D.get('detail').querySelectorAll(s));
  const click = (el, box) => { acts++; D.click(el, box); };
  const check = (el, box) => { el.checked = !el.checked; D.change(el, box); };
  const refresh = () => g.run('uiClock=-1e9; dirty.detail=dirty.q=true; flushUI()');

  function modal() {
    const sh = D.get('sheet'), opts = live(sh.querySelectorAll('.opt'));
    if (sh.querySelector('[data-m]')) {                      // 20:00 交班
      sh.querySelectorAll('input').forEach(c => { if (r() < .5) { c.checked = true; if (c.onchange) c.onchange(); } });
      click(pick(opts)); click(D.get('hdone')); return;
    }
    if (sh.querySelector('#eve-walk')) { click(D.get(r() < .7 ? 'eve-walk' : 'eve-bed')); return; }      // 20:00：走走，或直接睡
    if (opts.length) { click(pick(opts)); if (sh.querySelector('#coldgo')) click(D.get('coldgo')); return; }      // 冷藏庫：先選做法，再確認
    if (sh.querySelector('#o-go')) {                         // 開局三題：who 指定要選哪幾個，沒指定就用畫面上預選的
      for (const [k, v] of Object.entries(who || {})) {
        const many = ['past', 'skills', 'also'].includes(k), q = x => sh.querySelector(`[data-${many ? 'multi' : 'who'}="${k}"][data-v="${x}"]`);
        if (many) sh.querySelectorAll(`[data-multi="${k}"]`).filter(b => b.getAttribute('aria-pressed') === 'true').forEach(b => click(b));      // 複選：先把畫面上預選的取消
        for (const x of [].concat(v)) if (x !== 'no') click(q(x)); }
      click(D.get('o-go')); return;
    }
    if (sh.querySelector('#start')) {                        // 開站前的地圖：有時候換掉一兩個志工要去的地方
      if (duty) click(sh.querySelector(`[data-duty="${duty}"]`));
      for (let i = 0; i < 2; i++) if (r() < .5) { const L = live(sh.querySelectorAll('[data-go]')); if (L.length) click(pick(L)); }
      click(D.get('start')); return;
    }
    if (sh.querySelector('#mp-x')) { const L = live(sh.querySelectorAll('[data-send]')); click(L.length && r() < .6 ? pick(L) : D.get('mp-x')); return; }      // 白天的地圖
    if (rest && sh.querySelector('#fw-rest1')) { click(D.get('fw-rest1')); return; }      // 有人代班：有時候留下來休息
    const btns = live(sh.querySelectorAll('button')).filter(b => !['nextday', 'again', 'readdoc'].includes(b.id));
    if (btns.length) click(btns[0]); else g.run('closeModal()');
  }

  function detail() {
    const kind = g.run('(S.jobs.find(x=>x.n===S.sel)||{}).kind');
    if (kind) seen.add(kind);
    if (inDetail('[data-cmd="cntgo"]').length) {             // 數藥台：依 skill 決定數對還是數錯
      g.run(`{ const j=S.jobs.find(x=>x.n===S.sel), v=vialOf(j), s=v?null:sigOf(j);
        const n=(v?v.need:s.total)+(${r() < skill}?0:1), bl=!v&&j.drug.pk.type==='blister';
        if (bl){ j.cnt.strips=Math.floor(n/j.drug.pk.per); j.cnt.loose=n%j.drug.pk.per; } else j.cnt.total=n; if (j.cnt.odd&&${r() < skill}) j.cnt.odd.out=j.cnt.odd.at.slice(); }`);
      click(pick(inDetail('[data-cmd="cntgo"]'))); return;
    }
    while (inDetail('[data-say]').length) {                  // 一句一句決定：一口氣講完
      const ok = g.run('(j=>!!j.pts[j.at||0].ok)(S.jobs.find(x=>x.n===S.sel))'), yes = r() < skill ? ok : !ok; click(inDetail(`[data-say="${yes ? 1 : 0}"]`)[0], 'detail');
    }
    inDetail('[data-ck]').forEach(c => {                     // 複選題
      const ok = g.run(`!!S.jobs.find(x=>x.n===S.sel).pts[${+c.dataset.ck}].ok`);
      if ((r() < skill ? ok : !ok) !== c.checked) check(c, 'detail');
    });
    if (inDetail('[data-way]').length) { click(pick(inDetail('[data-way]'))); return; }      // 交出去之前貼用法標籤
    if (inDetail('[data-step]').length) { const B = inDetail('[data-step]').filter(b => !b.disabled), n = Math.min(...B.map(b => +b.dataset.step)); click(r() < skill ? B.find(b => +b.dataset.step === n) : pick(B)); return; }   // 示範用法
    inDetail('[data-lg]').forEach(c => { if (r() < .25) check(c, 'detail'); });
    inDetail('[data-sc]').forEach(c => { if (r() < .3) check(c, 'detail'); });
    ['lg-rec', 'lg-book', 'cl-led', 'cl-dual'].forEach(id => {
      const c = D.get('detail').querySelector('#' + id); if (c && !c.checked && r() < .7) check(c, 'detail'); });
    if (inDetail('[data-cmd="flowgo"]').length) {           // 出入庫：照 skill 做對或做錯
      g.run(`{ const j=S.jobs.find(x=>x.n===S.sel), ok=${r() < skill}; j.rec=${r() < .7};
        if (j.mode==='recv'||j.mode==='bags') j.ans=j.rows.map(x=>ok?x.err:'ok'); if (j.mode==='cold') j.ans=j.rows.map(x=>ok?x.to:'ok'); if (j.mode==='pack') j.ans=j.rows.map(x=>x.ans+(ok?0:-1)||1);
        if (j.mode==='fefo'){ j.seq=fefoWant(j); if (!ok) j.seq.reverse(); j.out=j.rows.map((x,i)=>i).filter(i=>expired(j.rows[i].e)); }
        if (j.mode==='write') j.ans=j.rows.map(x=>({w:ok?x.when:'睡前',q:x.q+(ok?0:-1)||1})); if (j.mode==='route') j.seq=ok?j.best.slice():routePerm(5).filter(s=>routeOpen(j,s)).pop(); if (j.mode==='roll') j.ans=ok?j.rows.map(x=>x.from):j.rows.map((x,i)=>i); if (j.mode==='match') j.ans=ok?j.rows.map(x=>x.bag):j.rows.map((x,i)=>i); if (j.mode==='put') j.ans=j.rows.map(x=>ok?x.to:'oral');
        if (j.mode==='tally') j.ans=j.rows.map(x=>{ const f=Math.floor(x.q/x.per); return [Math.floor(f/TIE),f%TIE,ok?x.q%x.per:0]; }).map(a=>a[0]+a[1]+a[2]?a:[0,1,0]); if (j.mode==='par') j.ans=j.rows.map(x=>ok?x.ans:1); if (j.mode==='share') j.ans=ok?j.rows.map(x=>x.ans):j.rows.map((x,i)=>i?0:HANDS.share.total(j)); if (j.mode==='evac') j.ans=j.rows.map((x,i)=>ok?+x.best:0).map((v,i,L)=>L.some(Boolean)?v:+(i===0));
        if (j.mode==='recall') j.out=j.rows.map((x,i)=>i).filter(i=>ok?j.rows[i].hit:!j.rows[i].hit); dirty.detail=true; }`);
      refresh(); click(inDetail('[data-cmd="flowgo"]')[0], 'detail'); return;
    }
    const mx = inDetail('#mix-n')[0];                        // 臨場調製：算對或算錯
    if (inDetail('.gsvg').length) { g.run(`{ const j=S.jobs.find(x=>x.n===S.sel); j.num=String(${r() < skill}?j.ans:j.ans+2*gaugeOf(j).step*5); dirty.detail=true; }`); refresh(); }      // 量取：拉到對的或錯的刻度
    if (inDetail('.air').length) { g.run(`{ const j=S.jobs.find(x=>x.n===S.sel); j.purged=${r() < skill}; dirty.detail=true; }`); refresh(); }      // 敲氣泡
    if (inDetail('.susp').length) { g.run(`{ const j=S.jobs.find(x=>x.n===S.sel); j.bot={w:${r() < skill}?j.line:j.line+20,loose:true,clump:0,still:false}; dirty.detail=true; }`); refresh(); }
    if (inDetail('.dripbox').length) { g.run(`{ const j=S.jobs.find(x=>x.n===S.sel); j.roller=1; while (!dripRight(j)&&j.roller<DRIP.max) j.roller++; if (!${r() < skill}) j.roller=5; dirty.detail=true; }`); refresh(); }
    if (inDetail('.scalebox').length) { g.run(`{ const j=S.jobs.find(x=>x.n===S.sel); j.scale={jar:true,tare:${r() < skill}?jarG(j):0,w:0,n:0}; j.scale.w=g1(j.ans+j.scale.tare-jarG(j)); j.num=String(j.scale.w); dirty.detail=true; }`); refresh(); }      // 電子秤：有沒有歸零
    if (inDetail('.msvg').length) { g.run(`{ const j=S.jobs.find(x=>x.n===S.sel); j.num=String(j.ans+(${r() < skill}?0:2)); j.grind=100; dirty.detail=true; }`); refresh(); }
    if (inDetail('.bags').length) { g.run(`{ const j=S.jobs.find(x=>x.n===S.sel); j.fill=j.bags.items.map(x=>x.at.slice()); if (!${r() < skill}) j.fill[0]=[0,2]; j.num=String(j.fill.flat().reduce((a,x)=>a+x,0)*j.bags.days); dirty.detail=true; }`); refresh(); }
    if (inDetail('[data-th]').length) { g.run(`{ const j=S.jobs.find(x=>x.n===S.sel); j.wrote=${r() < skill}?Math.round(S.fridge*2)/2:12; dirty.detail=true; }`); refresh(); }
    if (mx) { mx.value = g.run(`String(S.jobs.find(x=>x.n===S.sel).ans*${r() < skill ? 1 : 2})`); mx.oninput(); }
    if (inDetail('[data-scv]').length) {                     // 搜刮回來的藥
      g.run(`{ const j=S.jobs.find(x=>x.n===S.sel);
        j.rows.forEach((x,i)=>{ j.ch[i]=x.ok; j.cnt[i]=String(x.total); }); j.rec=${r() < .7}; dirty.detail=true; }`);
      refresh();
    }
    [...inDetail('#askreason'), ...inDetail('#retreason')].forEach(s => {      // 問開立者、退回之前要先說出懷疑哪一點
      s.value = g.run(`(x=>x.flag&&${r() < skill}?x.flag:'dose')(S.jobs.find(x=>x.n===S.sel))`); s.onchange(); });
    const cmds = inDetail('button').filter(b => !['ret', 'subs', 'ask', 'cntno', 'doubt'].includes(b.dataset.cmd) && !b.dataset.j
      && !['retno', 'subno', 'askno'].includes(b.id));
    if (cmds.length) {
      const b = pick(cmds);
      if (b.id === 'retgo') D.get('retreason').value =
        g.run(`(x=>x.flag&&${r() < skill}?x.flag:'dose')(S.jobs.find(x=>x.n===S.sel))`);
      if (b.id === 'subgo') { D.get('subsel').value =
        g.run(`(x=>(x.altD||(subList(x)[0]||{}).id||''))(S.jobs.find(x=>x.n===S.sel))`); D.get('sub-vo').checked = r() < .7; }
      click(b, 'detail');
    }
  }

  let parked = 0, handed = false;
  g.run('S.speed=8');
  for (let i = 0; i < maxFrames; i++) {
    g.frame(ms);
    if (onStep) onStep(g, i);
    if (g.run('S.over') && g.run('S.night') && /行動後檢討|休息日結束/.test(D.get('sheet').innerHTML)) return { frames: i, acts, seen, parked };
    if (until && g.run(until)) return { frames: i, acts, seen, parked, stopped: true };      // 走到這裡就好，接下來換測試自己按
    if (handAt != null && !handed && D.get('modal').hidden && g.run('S.t') >= handAt && g.run('!S.over')) { handed = true; g.run('askEndEarly()'); click(D.get('handon')); continue; }      // 累了：請同事接手到 20:00
    if (!D.get('modal').hidden) { modal(); continue; }
    if (g.run('eveOn()')) {                                  // 夜裡：走到哪裡就做那裡的事，有時候早點睡
      g.run('uiClock=-1e9; dirty.detail=true; flushUI()');
      if (g.run('!!S.eve.go')) continue;
      const same = inDetail('[data-eve-same]');
      if (same.length) { const ok = g.run('(d=>d.have===ctrlBook(d))(S.eve.ctrl.L[S.eve.ctrl.i])'); const say = g.run('S.eve.ctrl.miss') || r() < skill ? ok : !ok; click(same.find(b => (b.dataset.eveSame === '1') === say), 'detail'); continue; }
      const L = inDetail('[data-eve-do],[data-eve-row],[data-eve-cmd]'), bed = L.find(b => b.dataset.eveCmd === 'bed');
      click(bed && r() < .6 ? bed : L.length && r() < .7 ? pick(L) : pick(inDetail('[data-eve-go]').concat(L)), 'detail'); continue;
    }
    if (g.run('S.over')) continue;
    if (g.run('offDay()&&!gateOn()')) {                      // 休息日：到處走、做點什麼
      if (g.run('!!S.task||!!S.restAt')) continue;
      refresh(); const L = inDetail('[data-rest]'); click(pick(L.length && r() < .7 ? L : inDetail('button')), 'detail'); continue;
    }
    if (g.run('!S.running') && r() < .5) g.run('setSpeed(8)');
    if (g.run('canPark()') && r() < .3) { refresh(); click(inDetail('[data-cmd="park"]')[0], 'detail'); parked++; continue; }      // 有 STAT 在等：先放下手上的事
    if (g.run('!!S.task') || g.run('!!S.skip') || r() < .8) continue;
    if (g.run('!S.task && canWait().length>0')) { acts++; g.run('askWait()'); continue; }      // 有人來催：先應一聲
    if (g.run('TURN() && !flowRate') && r() < .12) { g.run('skipAhead()'); continue; }      // 「動手才走」：有事也可以決定先等一下
    if (r() < .5) { const p = g.run('pending().map(j=>j.n)');
      if (p.length) { g.run(`S.sel=${pick([...p])}`); } }
    if (r() < .04) { const bg = live(D.get('bgbar').querySelectorAll('button')); if (bg.length) { click(pick(bg), 'bgbar'); continue; } }
    if (r() < .02) g.run(`goTo(pick.call(null,['pharm','fridge']))`.replace('pick.call(null,', '(a=>a[' + Math.floor(r() * 2) + '])('));
    refresh(); detail();
  }
  return { frames: maxFrames, acts, seen, stuck: true };
}
