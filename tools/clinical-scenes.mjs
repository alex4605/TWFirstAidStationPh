/* 直接寫在程式裡的情境題：突發事件、打擊後的傷患、用藥出事之後的處理。
   它們不是資料，是函式。這裡把函式放進一個假的環境重跑一次：
   對話框和工作不會真的出現，只留下玩家看到的字，以及每個選項按下去遊戲怎麼判。
   隨機的地方寫成佔位字（〔藥名〕、6～10），所以跟種子無關；
   範圍或可能的人物改了，內容也會跟著變。
   用法：在載到 js/game/events.js 的遊戲裡執行這段字串，會得到全域的 SCENES。 */
export const SCENES_UNTIL = 'js/game/events.js';
export const SCENES = `const SCENES = (()=>{
  const text = h => String(h).replace(/\\s*\\n\\s*/g,'').replace(/<br\\s*\\/?>|<\\/p>|<\\/div>/g,'\\n').replace(/<[^>]+>/g,'').trim();
  /* yes：盤點過、保冷袋備好、有寫理由。同一題兩種狀況都看一次 */
  const play = (fn, arg, yes) => {
    const out = {marks:[], jobs:[], shown:null};
    const pick = a => typeof a[0]==='string' ? '〔'+a.join('／')+'〕' : {...a[0], id:'', n:'〔藥名〕', u:'〔單位〕', have:10, book:10};
    const rint = (a,b) => a+'～'+b, rnd = (a,b) => ({toFixed:()=>a+'～'+b, valueOf:()=>a}), chance = () => false;
    const drugById = Object.fromEntries(DRUGS.map(d=>[d.id,{...d, have:d.q, book:d.q}]));
    const S = {t:300, counted:yes, iceReady:yes, fridge:8, fatigue:0, iceMin:0, coldBreach:0, ctrlSkipped:0, strikes:0, errors:0,
      pending:[], decisions:[], modalQ:[], jobs:[], log:[]};
    const mark = (k,ok,t) => { out.marks.push([k,!!ok,t]); }, pushJob = j => { out.jobs.push(j); };
    const log = () => {}, narrate = log, startWork = log, closeModal = log, shuffleOpts = log, whenFree = f => f();
    let btns = [], shake = 0, debris = 0; const dirty = {};
    const ui = {}, $ = id => id==='sheet' ? {querySelectorAll:()=>btns} : ui[id] ??= {value:yes?'理由':'', style:{}};
    const evtChoice = (title,k,body,opts) => { out.shown = {title, k:text(k), say:text(body), opts:opts.map(o=>({t:o.t, s:o.s, go:o.go}))}; };
    const openModal = (html,mount) => {
      const at = html.search(/<button class="opt"/), head = at<0 ? html : html.slice(0,at), get = r => text((r.exec(html)||[,''])[1]);
      btns = [...html.matchAll(/<button class="opt" data-c="(\\w+)">([\\s\\S]*?)<\\/button>/g)].map(([,c,h])=>({dataset:{c}, h, classList:{toggle(){}}, querySelector:()=>({textContent:text(h)})}));
      if (mount) mount();
      out.shown = {title:get(/<h1>([\\s\\S]*?)<\\/h1>/), k:get(/<p class="kicker">([\\s\\S]*?)<\\/p>/).replace(/^\\d\\d:\\d\\d · /,''),
        say:text(head.replace(/<h1>[\\s\\S]*?<\\/h1>|<p class="kicker">[\\s\\S]*?<\\/p>/g,'')), hint:get(/placeholder="([^"]*)"/)||undefined,
        opts:btns.map(b=>({t:text(b.h.split('<span>')[0]), s:text(b.h.split('<span>')[1]||''), go:()=>{ b.onclick(); if (ui.coldgo) ui.coldgo.onclick(); }}))}; };      // 冷藏庫：選了還要按確認
    eval('('+fn+')')(arg);
    if (out.shown) out.shown.opts = out.shown.opts.map(({t,s,go})=>{ const n=out.marks.length; if (go) go(); return {t, s, marks:out.marks.splice(n)}; });
    return out;
  };
  const scene = (fn, arg) => {
    const a = play(fn, arg, true), b = play(fn, arg, false); if (!a.shown || !a.shown.opts.length) return [];
    const other = b.shown || {marks:b.marks};
    return [JSON.stringify(other)===JSON.stringify(a.shown) ? a.shown : {...a.shown, other}]; };
  const job = ({kind,title,zone,intro,steps,who,role,q,opts}) => JSON.parse(JSON.stringify({kind,title,zone,intro,steps,who,role,q,opts}));
  const after = (flag, more) => job(play(spawnFollowUp, {cause:'rx', j:{n:1, flag, fx:'〔症狀〕', doneAt:200, enName:'〔藥名〕', drug:{n:'〔藥名〕'}, dose:'',
    pat:{nm:'〔病人〕', sex:'男', harm:0, events:[]}, ...more}}, true).jobs[0]);
  const events = [...String(fireEvent).matchAll(/if \\(id==='(\\w+)'\\)/g)].flatMap(([,id])=>scene(fireEvent,id));
  return {
    events: [...events, ...scene(openColdChoice), job(play(strike, undefined, true).jobs[0])],
    after: [{id:'缺貨', ...after('stock')}, {id:'管制藥品對不起來', ...after('ctrl')},
      {id:'用藥後出現狀況', ...after('dose'), 隔天:after('dose',{prevDay:true}).q}, {id:'通用症狀', sym:FU_GENERIC}],
  };
})();`;
