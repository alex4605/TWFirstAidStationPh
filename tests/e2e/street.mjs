/* 在瀏覽器頁面裡執行：街上的人車跑幾分鐘，看車會不會撞到人、人有沒有走在人行道上、有沒有卡住、走路是不是一頓一頓。
   用真的模型尺寸量。回傳找到的問題；detail=true 時連數字一起回傳。 */
export const street = ({ seed = 1, mins = 2.5, detail = false } = {}) => {
  const out = [], all = [], dt = 1 / 30, rnd = Math.random, post = postNow, draw = render3D, place = me().place; let q = seed * 7919 >>> 0;
  Math.random = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; };
  render3D = () => {}; S.running = false; S.t = 200; S.over = false; S.modalQ.length = 0; if (!$('modal').hidden) closeModal();
  for (const [t, pl] of [[0, 'town'], [1, 'city'], [2, 'town'], [3, 'front']]) {
    const R = { 在哪: '離前線 ' + t, 人秒: 0, 車道秒: 0, 走車道: 0, 車撞人: 0, 車撞車: 0, 人撞人: 0, 撞電線桿: 0, 瞬移: 0, 讓人次: 0, 最久卡住: 0 }, seen = new Set(), last = new Map(), still = new Map(), note = [], hit = (k, id, at) => { if (!seen.has(k + id)) { seen.add(k + id); R[k]++; if (at) note.push(k + ' ' + at()); } }, at = (o, p) => `${o.k} ${(p.x - UP.x).toFixed(1)},${(p.z - UP.z).toFixed(1)} 速${o.sp.toFixed(1)} 第${o.i}段`;
    me().place = pl; postNow = () => ({ t, k: ['check', 'hard', 'hesco', 'dug'][t], anti: [] }); player.pos = [UP.x - 1, UP.z + 2.5]; passClear(); (Object.keys(M.pass || {})).forEach(passDrop); showStreet(true); M.passT = 0; let 靠左 = false;
    for (let i = 0; i < mins * 60 / dt; i++) {
      stepPass(dt); const on = M.passOn, cars = on.filter(o => o.car), men = on.filter(o => !o.car).flatMap(o => o.men.filter(m => m.visible).map(m => ({ o, m, x: m.position.x, z: m.position.z })));
      for (const p of men) { const a = Math.abs(p.x - UP.x), z = p.z - UP.z, l = last.get(p.m); R.人秒 += dt;
        if (!p.o.by && (a > 5.7 && z < CROSS[0] - .9 && z > CROSS[1] + .9 || a < 3 && (z < CROSS[1] - 1.2 || z > CROSS[0] + 2.6 && z < -3))) { R.車道秒 += dt; hit('走車道', p.o.k + p.o.used, () => at(p.o, p)); }
        if (l && l.o === p.o && l.i === i - 1 && Math.hypot(p.x - l.x, p.z - l.z) / dt > p.o.v + 2.2) hit('瞬移', p.o.k + p.o.used, () => `${at(p.o, p)} 每秒 ${(Math.hypot(p.x - l.x, p.z - l.z) / dt).toFixed(1)} 旁移 ${p.m.userData.off.toFixed(2)} 走了 ${p.o.s.toFixed(1)}`);
        last.set(p.m, { x: p.x, z: p.z, o: p.o, i });
        for (const c of cars) if (!(p.o.by === c && p.o.s < 2) && carHits(c, p.x, p.z, .12)) hit('車撞人', c.k + p.o.k + c.used, () => `${at(c, c)}${c.for ? ' 在讓' + (c.for.k || '') : ''} → ${at(p.o, p)}${p.o.by ? ' 剛下車' : ''}`);
        for (const r of men) if (r.o !== p.o && r.o.used < p.o.used && Math.hypot(r.x - p.x, r.z - p.z) < .34) hit('人撞人', r.o.k + p.o.k + r.o.used);
        for (const y of [-4, -11, -21, -33]) if (Math.hypot(p.x - UP.x - 3.56, z - y) < .2) hit('撞電線桿', p.o.k + p.o.used, () => at(p.o, p)); }
      if (cars.some(c => !c.gate && !c.turn && Math.cos(c.ry) * (c.z - UP.z - (CROSS[0] + CROSS[1]) / 2) < 0)) 靠左 = true;
      for (const c of cars) { const s = c.sp < .05 && !(c.hold > 0) ? (still.get(c) || 0) + dt : 0; if (s && !still.get(c) && c.for && c.for.men) R.讓人次++; still.set(c, s); R.最久卡住 = Math.max(R.最久卡住, s);
        for (const d of cars) if (d.used < c.used) for (const e of [d.front, 0, -d.rear]) if (carHits(c, d.x + Math.cos(d.ry) * e, d.z - Math.sin(d.ry) * e, -.05)) hit('車撞車', c.k + d.k + c.used); }
    }
    if (靠左) out.push(`${R.在哪}：車靠左邊開`); R.例 = note.slice(0, 12); all.push(R); if (R.車撞人 > 1) out.push(`${R.在哪}：車撞到人 ${R.車撞人} 次`); if (R.車撞車 > 1) out.push(`${R.在哪}：車撞到車 ${R.車撞車} 次`); if (R.人撞人 > 2) out.push(`${R.在哪}：人穿過人 ${R.人撞人} 次`);
    if (R.撞電線桿 > 1) out.push(`${R.在哪}：人穿過電線桿 ${R.撞電線桿} 次`); if (R.瞬移 > 2) out.push(`${R.在哪}：街上的人忽然跳了一段 ${R.瞬移} 次`); if (R.車道秒 > R.人秒 * .06) out.push(`${R.在哪}：人走在車道上 ${Math.round(R.車道秒 / R.人秒 * 100)}%`);
    if (R.最久卡住 > 30) out.push(`${R.在哪}：車停在路上 ${Math.round(R.最久卡住)} 秒不走`); if (R.人秒 < 60) out.push(`${R.在哪}：街上幾乎沒有人`); }
  // 擺設不能把人行道堵死：每一種地點、路口、氣氛，兩邊都要留得下一個人走
  const mood = warStage, calm = S.peace, tight = new Set(); for (const md of ['move', 'hold', 'peace']) for (const pl of ['town', 'city', 'rural', 'front']) for (const t of [0, 1, 2, 3]) {
    warStage = () => md === 'peace' ? 'hold' : md; S.peace = md === 'peace'; me().place = pl; postNow = () => ({ t, k: ['check', 'hard', 'hesco', 'dug'][t], anti: [] }); passClear(); showStreet(true); stepPass(dt);
    for (const side of [-1, 1]) for (let z = 3; z > -30; z -= .25) { if (z < CROSS[0] + .5 && z > CROSS[1] - .5) continue; let best = 0, n = 0; for (let x = 3; x < 5.6; x += .1) { n = swOpen(UP.x + side * x, UP.z + z) ? n + 1 : 0; best = Math.max(best, n); } if (best < 4) tight.add(`${md} ${pl}${t} ${side < 0 ? '左' : '右'} ${Math.round(z)}`); } }
  warStage = mood; S.peace = calm; if (tight.size) out.push('人行道被擺設堵住：' + [...tight].join('、'));
  me().place = place; postNow = post; showStreet(false); S.pending = S.pending || [];
  // 走進站裡的人：後面的人跟著走，速度不能一快一慢；走得慢的人不能踏小碎步
  listBodies(); const fr = 1 / 60, keep = S.arrive, done = new Set();
  // 牽著、拉著、拄著東西的人：右手要在把手上，不能自己甩
  showStreet(true); for (const [k, n, at] of [['dogwalk', 1, [.06, .86, .24]], ['limp', 1, [.13, .90, .29]], ['shop', 1, [-.17, .90, .20]], ['cart', 1, [.28, .98, .19]], ['civdef', 1, [.28, .96, .29]], ['bags', 3, null]]) { passClear(); M.passT = 1e9; passBy(k); const w = M.passOn[0]; let far = 0;
    for (let i = 0; i < 60 * 9; i++) { M.passT = 1e9; stepPass(fr); if (i < 300 || i % 10) continue; w.root.updateMatrixWorld(true);
      w.men.slice(0, n).forEach(m => { if (!m.visible) return; const h = m.userData.limbs.e1.localToWorld(new THREE.Vector3(0, -.325, 0)), q = at ? w.tool.worldToLocal(h) : m.worldToLocal(h); far = Math.max(far, q.distanceTo(new THREE.Vector3(...(at || [-.32, .98, -.38])))); }); }
    if (far > .2) out.push(`${k} 的手離把手 ${far.toFixed(2)} 公尺`); }
  {      // 你站在車前面：守路口的人開口一次，喇叭最多三次，車不會碰到你
    passClear(); M.passT = 1e9; postNow = () => ({ t: 0, k: 'check', anti: [] }); showStreet(true); player.pos = [UP.x + .4, UP.z - 4.2]; for (let i = 0; i < 60 && !(M.passOn[0] && M.passOn[0].gate); i++) { passClear(); M.passT = 1e9; passBy('amb'); }
    const o = M.passOn[0], horn = sndHorn, talk = say; let h = 0, s = 0, hit = false; sndHorn = () => { h++; }; say = () => { s++; };
    const B = M.street.dress.userData.boom; let low = 1, high = -1;      // 橫桿：桿子要往上，不是往地底下
    for (let i = 0; i < 60 * 60; i++) { stepPass(fr); const y = Math.sin(B.rotation.z) * B.userData.q; low = Math.min(low, y); high = Math.max(high, y); if (carHits(o, ...player.pos, .3)) hit = true; } sndHorn = horn; say = talk;
    if (low < -.05 || high < .8) out.push(`車來的時候橫桿沒有往上升（最低 ${low.toFixed(2)}、最高 ${high.toFixed(2)}）`);
    if (!o.gate || hit || s !== 1 || h !== 3) out.push(`你擋在車前面：碰到 ${hit}、開口 ${s} 次、喇叭 ${h} 次`); passClear(); }
  for (const a of COME_IN) { if (done.has(a.g)) continue; done.add(a.g); while (comers.length) comers.pop().men.forEach(g => { scene.remove(g); M.comers.splice(M.comers.indexOf(g), 1); }); comeIn(a); S.arrive = { ...keep, now: a.id }; const L = new Map(), c = comers[0]; let acc = 0, n = 0, steps = 0, mv = 0, fid = 0, rest = 0;
    for (let i = 0; i < 60 * 26; i++) { rest = c.here ? rest + fr : 0; listBodies(); stepComers(fr); poseComers(fr); c.men.forEach(g => { if (!g.visible) return; const p = g.position, l = L.get(g), ph = g.userData.limbs.ph, v = l ? Math.hypot(p.x - l.x, p.z - l.z) / fr : 0; if (rest > 3 && v > .1) fid += fr; if (l && v > .1) { mv += fr; steps += (ph - l.ph) / Math.PI; if (l.v > .1) { acc += Math.abs(v - l.v) / fr; n++; } } L.set(g, { x: p.x, z: p.z, v, ph }); }); }
    if (c.tool && c.W.hold < 0) { c.tool.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(c.tool), m = b.getCenter(new THREE.Vector3()), p = c.men[0].position, r = c.men[0].rotation.y, f = (m.x - p.x) * Math.sin(r) + (m.z - p.z) * Math.cos(r); if (f < .45) out.push(`走進站裡的 ${a.g}：推的東西不在面前（前方 ${f.toFixed(2)} 公尺）`); }
    if (fid > .5) out.push(`走進站裡的 ${a.g} 站定了還在原地挪來挪去 ${fid.toFixed(1)} 秒`);
    if (n && acc / n > 3) out.push(`走進站裡的 ${a.g} 走得一頓一頓（${(acc / n).toFixed(1)}）`); if (mv && c.W.v < .8 && steps / mv > 1.7) out.push(`走進站裡的 ${a.g} 走得慢卻踏小碎步（每秒 ${(steps / mv).toFixed(1)} 步）`); }
  while (comers.length) { const c = comers.pop(); c.men.forEach(g => { scene.remove(g); M.comers.splice(M.comers.indexOf(g), 1); }); if (c.tool) scene.remove(c.tool); } S.arrive = keep; Math.random = rnd; render3D = draw;
  return detail ? { out, all } : out;
};
