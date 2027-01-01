/* 在瀏覽器頁面裡執行：時間開到 ×8 跑大半天，看場景裡每一個人是不是都用走的。
   回傳找到的問題：走得比人快、在半路憑空出現或消失、沒有人來窗口。 */
export const walkers = () => {
  const out = new Set(), was = new Map(), dt = .05, G = () => [['你', M.player], ...M.npcs.map(n => [n.name, n.g]), ...(M.bodies || []).map((g, i) => ['來窗口的人' + i, g]), ...(M.helperNpcs || []).map((g, i) => ['幫手' + i, g]), ...comers.flatMap((c, k) => c.men.map((g, i) => ['走進來的人' + k + i, g])), ...M.sec.map((g, i) => ['巡邏' + i, g])];
  const by = k => pushJob(JOBS.find(j => j.kind === k) || RAW_JOBS.find(j => j.kind === k)); let most = 0;
  const walk = navWalk, moved = new Set(); navWalk = (g, ...a) => { if (moved.has(g)) out.add('同一格走了兩次'); moved.add(g); return walk(g, ...a); };
  const yieldTo = giveWay, gave = new Set(); giveWay = (g, ...a) => { if (gave.has(g)) out.add('同一格讓了兩次路'); gave.add(g); return yieldTo(g, ...a); };
  S.autopause = false; S.speed = 8; S.running = true; stepFigures(dt, 0); gave.clear();
  for (let i = 0; i < 5200; i++) {
    if (i % 700 === 5) ['con', 'lang', 'crowd', 'scav', 'help'].forEach(k => JOBS.some(j => j.kind === k) && by(k));
    if (i % 260 === 9) { const j = pending()[0]; if (j) j.status = 'done'; }
    if (i === 300) goTo('obs'); if (i === 900) goTo('pharm');
    if (i % 400 === 50) { const j = pushJob(RAW_JOBS.find(x => x.kind === 'rx')); startPickup(j); j.status = 'done'; }
    if (i === 1200) S.helpers.push({ h: { ...HELPERS[0], id: 'zz' }, scope: ['count'], active: true, briefed: true, joinedAt: 0, leaveAt: 1e9, away: 0, chats: 0 });
    if (i === 1800) S.helpers.at(-1).away = 30; if (i === 3200) S.helpers.at(-1).active = false;
    if (!$('modal').hidden) { S.modalQ.length = 0; closeModal(); } S.running = true;
    const d = dt * 8 * PACE.std; S.t += d; if (!S.over && S.t < 700) step(d); tickPickups(d); stepPlayer(dt); moved.clear(); gave.clear(); stepFigures(dt, i * 50);
    most = Math.max(most, visitors.length);
    for (const [n, g] of G()) { const p = g.position, q = was.get(g), at = Math.hypot(p.x - DOOR[0], p.z - DOOR[1]) < 1.2;
      if (q && q.v && g.visible) { const v = Math.hypot(p.x - q.x, p.z - q.z) / dt; if (v > 5.6) out.add(`${n.replace(/\d/, '')}一秒走了 ${v.toFixed(1)} 公尺`); }
      if (q && q.v !== g.visible && !at && !/幫手/.test(n)) out.add(`${n.replace(/\d/, '')}在半路${g.visible ? '出現' : '消失'}（${p.x.toFixed(1)}, ${p.z.toFixed(1)}）`);
      was.set(g, { x: p.x, z: p.z, v: g.visible }); }
  }
  navWalk = walk; giveWay = yieldTo; if (most < 2) out.add('沒有人走到窗口來'); return [...out];
};
