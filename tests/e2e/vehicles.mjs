/* 街上每一種車、每一種路口都真的蓋一次：座標要是數字、輪子著地、不會大到卡住人走的地方，面數有上限。
   這支整個送進瀏覽器裡執行，不能用外面的東西。 */
export const vehicles = () => {
  const bad = [], box = new THREE.Box3(), tri = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const finite = g => g.attributes.position.array.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite);
  for (const k of Object.keys(VEH)) for (const low of [false, true]) {
    const m = carBake(l => VEH[k](0, l, k === 'car' ? 0x5d6f7c : undefined), { low, dirt: low ? .6 : 0, hit: low ? 0 : 6 }), g = m.geometry, n = tri(g); g.computeBoundingBox(); box.copy(g.boundingBox);
    if (!finite(g)) bad.push(`${k} 有算不出來的座標`);
    if (Math.abs(box.min.y) > .06) bad.push(`${k} 沒有著地：${box.min.y.toFixed(2)}`);
    if (box.max.z - box.min.z > 3.1 || box.max.x - box.min.x > 10.2 || box.max.y > 3.5) bad.push(`${k} 太大：${box.getSize(new THREE.Vector3()).toArray().map(v => v.toFixed(1))}`);
    if (n > (low ? 4500 : 8000)) bad.push(`${k} 面數太多：${n}`); g.dispose();
  }
  for (const k of Object.keys(POST)) for (const a of Object.keys(ANTI)) {
    const D = new THREE.Group(), L = [], top = buildPost(D, L, { t: { hesco: 2, dug: 3 }[k] || 0, k, anti: [a] }); addBaked(D, L); let n = 0;
    D.traverse(o => { if (o.isMesh) { n += tri(o.geometry); if (!finite(o.geometry)) bad.push(`${k}＋${a} 有算不出來的座標`); } });
    if (n > 14000) bad.push(`${k}＋${a} 面數太多：${n}`); if (!top.every(Number.isFinite)) bad.push(`${k} 沒有給貓趴的地方`);
  }
  return bad;
};
