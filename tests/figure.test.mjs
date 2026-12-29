/* 人物模型：不需要顯示卡，直接檢查雕出來的頂點與骨頭 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const open = () => { const g = loadGame({ seed: 'FIGURE' });
  g.run(`BLOB=new THREE.MeshBasicMaterial();   // 腳下的軟影子要畫在 canvas 上，這裡沒有，給它一份現成的
    const box3=o=>{ o.updateMatrixWorld(true); const b=new THREE.Box3(), v=new THREE.Vector3();
    o.traverse(m=>{ if(!m.isMesh||m.geometry===GC.blob) return; const P=m.geometry.attributes.position;
      for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i); if(m.isSkinnedMesh) m.boneTransform(i,v); v.applyMatrix4(m.matrixWorld); b.expandByPoint(v); } });
    return [b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z]; };
    const KITS={plain:{},doc:{coat:true,steth:true,mask:0x9fc4d6,glasses:true,badge:0x8fd6c9},nurse:{bonnet:0x7fb8c4,longSleeve:false,mask:0x9fc4d6},
      vol:{vest:0x6f8a5f,band:0xd9c05e,cap:0x4a5a3e},army:{vest:0x3a4238,helmet:0x4d5648,pack:0x3b4238,boot:true},ppe:{ppe:true},id:{lanyard:0x3f7f5a,style:'bun'},own:{own:true,style:'tail'}};`);
  return g; };
const near = (a, b, d, msg) => assert.ok(Math.abs(a - b) <= d, `${msg}：${a.toFixed(3)} 應該接近 ${b}`);

test('每一種裝備都雕得出來：頂點有限、骨頭編號有效、權重加總是 1', () => {
  const g = open();
  for (const k of Object.keys(g.run('KITS'))) for (const lo of [false, true]) {
    const bad = g.run(`(()=>{ const p=person(0x8899aa,false,{...KITS['${k}'],exact:true,lo:${lo}}), o=[]; let n=0;
      p.traverse(m=>{ if(!m.isMesh) return; const A=m.geometry.attributes; n+=A.position.count;
        ['position','normal','color'].forEach(a=>{ if(A[a]&&A[a].array.some(x=>!Number.isFinite(x))) o.push(a); });
        const ix=m.geometry.index.array; if (ix.some(i=>i>=A.position.count)) o.push('index');
        if (A.skinIndex){ if (A.skinIndex.array.some(i=>i>=RIG.length)) o.push('bone'); const w=A.skinWeight; for(let i=0;i<w.count;i++) if (Math.abs(w.getX(i)+w.getY(i)-1)>1e-5||w.getX(i)<0||w.getY(i)<0) o.push('weight'); } });
      return o.join() || (n<200?'太少頂點 '+n:''); })()`);
    assert.equal(bad, '', `${k}${lo ? '（遠處版）' : ''}`);
  }
});

test('站、坐、靠牆、躺：都貼著該貼的地方，不會浮起來也不會陷下去', () => {
  const g = open(), b = k => [...g.run(`box3(person(0x8899aa,${k.includes('lying')},{exact:true,style:'short',${k.replace('lying', '')}}))`)];
  for (const lo of ['', 'lo:true']) { const s = b(lo); near(s[1], 0, .02, '站著的鞋底'); near(s[4], 1.88, .06, '身高'); assert.ok(s[3] - s[0] < .62, '肩膀不能比門寬'); }
  near(b('sit:true,lo:true')[1], 0, .05, '坐著的鞋底');
  for (let i = 0; i < 6; i++) near(b('floor:true,lo:true')[1], 0, .06, '坐在地上的人');
  const l = b('lying lo:true'); assert.ok(l[1] > -.04 && l[4] < .36, `躺著的厚度 ${l[1]}～${l[4]}`);
  near(b('child:.6,lo:true')[4], 1.18, .06, '小孩的身高');
});

test('走路、做事、抱東西：關節不會壞掉，腳不會踩進地板', () => {
  const g = open();
  g.run(`const p=person(0x8899aa,false,{exact:true}); let low=9, nan=false;
    const go=(n,v,o)=>{ for(let i=0;i<n;i++){ p.position.z+=v*.05; animate(p,.05,o); if(i%4===0) low=Math.min(low,box3(p)[1]);
      for(const k of Object.keys(BONE)) if(![p.userData.limbs[k].rotation.x,p.userData.limbs[k].rotation.y,p.userData.limbs[k].rotation.z].every(Number.isFinite)) nan=true; } };
    go(60,1.45,{}); go(30,0,{work:true,slump:1}); go(30,1.1,{carry:true}); go(30,0,{look:9});`);
  assert.equal(g.run('nan'), false); assert.ok(g.run('low') > -.06, `最低點 ${g.run('low')}`);
  assert.ok(g.run('p.userData.limbs.head.rotation.y') < 1.3, '脖子不會轉過頭');
});

test('窗口前的人換衣服顏色，不會影響別人', () => {
  const g = open();
  g.run(`const a=person(0xffffff,false,{own:true}), b=person(0xffffff,false,{own:true}); a.userData.body.material.color.setHex(0xff0000)`);
  assert.equal(g.run('b.userData.body.material.color.getHex()'), 0xffffff);
});

test('走路時著地的那隻腳要定在地上，不能像溜冰一樣滑', () => {
  const g = open();
  g.run(`const p=person(0x8899aa,false,{exact:true}), L=p.userData.limbs, dt=1/60, foot=k=>{ p.updateMatrixWorld(true); return new THREE.Vector3(0,-.44,.03).applyMatrix4(L[k].matrixWorld).z; };
    const slip=v=>{ let sum=0, n=0, a=foot('k1'), b=foot('k2');
      for(let i=0;i<420;i++){ p.position.z+=v*dt; animate(p,dt); const c=foot('k1'), d=foot('k2');
        if(i>120){ sum+=Math.cos(L.ph)>0?Math.abs(c-a):Math.abs(d-b); n+=v*dt; } a=c; b=d; }
      return sum/n; };`);
  for (const v of [.8, 1.1, 1.4, 2, 3.2]) { const s = g.run(`slip(${v})`); assert.ok(s < .2, `每秒 ${v} 公尺時，腳滑了路程的 ${Math.round(s * 100)}%`); }
});

test('站著沒事做的姿勢：手不會穿進身體裡，走起來就放下', () => {
  const g = open();
  g.run(`const p=person(0x8899aa,false,{exact:true,coat:true}), L=p.userData.limbs, hand=e=>{ p.updateMatrixWorld(true); return new THREE.Vector3(0,-.32,0).applyMatrix4(L[e].matrixWorld); };
    const hold=(st,n)=>{ for(let i=0;i<n;i++) animate(p,.05,{stand:st}); };`);
  g.run('hold(1,90)');
  for (const e of ['e1', 'e2']) { const [x, y, z] = g.run(`hand('${e}').toArray()`); assert.ok(z > .11 && z < .3 && y > 1 && y < 1.35, `抱胸：${e} 在 ${[x, y, z].map(v => v.toFixed(2))}`); }
  assert.ok(g.run(`hand('e1').x`) > g.run(`hand('e2').x`), '兩隻手要交叉');
  g.run('hold(2,140)'); for (const [e, s] of [['e1', -1], ['e2', 1]]) { const [x, y] = g.run(`hand('${e}').toArray()`); near(x * s, .11, .05, '口袋左右'); near(y, .80, .09, '口袋高度'); }
  g.run('for(let i=0;i<40;i++){ p.position.z+=1.45*.05; animate(p,.05,{stand:0}); }');
  assert.ok(Math.abs(g.run('L.e1.rotation.z')) < .02, '走路時手要放下來');
});

test('頭皮不會從頭髮、帽子裡刺出來（精簡版的面數少，最容易發生）', () => {
  const g = open();
  const poke = (kit, front = false) => g.run(`(()=>{ const p=person(0x8899aa,false,{exact:true,hair:0x00ff00,skin:0xff0000,${kit}}); p.updateMatrixWorld(true);
    const R=new THREE.Raycaster(), o=new THREE.Vector3(), d=new THREE.Vector3(0,-1,0), f=new THREE.Vector3(0,0,-1), ms=[]; p.traverse(m=>{ if(m.isMesh&&m.geometry!==GC.blob) ms.push(m); }); let bad=0,n=0;
    ms.forEach(m=>{ m.material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}); });
    for(let x=-.06;x<=.061;x+=.01) for(let z=-.08;z<=.05;z+=.01){ R.set(o.set(x,2.2,z),d); const h=R.intersectObjects(ms)[0]; if(!h) continue; n++; const c=h.object.geometry.attributes.color; if(c.getX(h.face.a)>.5&&c.getY(h.face.a)<.2) bad++; }
    if (${front}) for(let x=-.09;x<=.091;x+=.01) for(let y=HEADY+.09;y<HEADY+.14;y+=.01){ R.set(o.set(x,y,2),f); const h=R.intersectObjects(ms)[0]; if(!h) continue; n++; const c=h.object.geometry.attributes.color; if(c.getX(h.face.a)>.5&&c.getY(h.face.a)<.2) bad++; } return [bad,n]; })()`);
  for (const lo of ['true', 'false']) for (const k of ["style:'short'", "style:'bob'", "style:'bun'", "style:'tail'", "style:'thin'", 'cap:0x0000ff', 'bonnet:0x0000ff', 'helmet:0x0000ff', 'ppe:true']) {
    const [bad, n] = poke(`lo:${lo},${k}`); assert.ok(n > 100, '量得到頭頂'); assert.equal(bad, 0, `lo:${lo} ${k} 有 ${bad}／${n} 處露出頭皮`);
  }
  // 戴帽子的人，頭髮也不能從帽頂穿出來（把髮色換成要找的紅色）
  for (const lo of ['true', 'false']) for (const st of ['short', 'bob', 'bun', 'tail', 'thin']) {
    const [bad] = poke(`lo:${lo},cap:0x0000ff,style:'${st}',hair:0xff0000,skin:0x00ff00`, true); assert.equal(bad, 0, `lo:${lo} ${st} 有 ${bad} 處頭髮穿出帽子`);
  }
});

test('毯子蓋得住底下的人：膝蓋、手、腳尖不會從布裡刺出來', () => {
  const g = open();
  const n = g.run(`(()=>{ const R=new THREE.Raycaster(), o=new THREE.Vector3(), d=new THREE.Vector3(0,-1,0), DS=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}); let bad=0, n=0;
    for (const [child,w,L,h] of [[0,.80,1.5,.33],[.6,.55,1,.22]]) for (let k=0;k<4;k++){
      const p=person(0x5d6a72,true,{child,lo:true}), b=new THREE.Mesh(blanketGeo(w,L,h,k),DS); p.position.y=.04; b.position.set(0,.03,L*.12); drape(b,p); b.updateMatrixWorld(true);
      const ms=[]; p.traverse(m=>{ if(m.isMesh){ m.material=DS; ms.push(m); } });
      for(let x=-w/2+.03;x<w/2-.03;x+=.04) for(let z=L*-.38+.12;z<L*.62-.04;z+=.04){ R.set(o.set(x,3,z),d); const a=R.intersectObjects(ms)[0], c=R.intersectObject(b)[0]; if(!a) continue; n++; if(!c||a.point.y>c.point.y) bad++; } }
    return [bad,n]; })()`);
  assert.ok(n[1] > 500, '量得到身體'); assert.equal(n[0], 0, `${n[0]}／${n[1]} 處刺出來`);
});

test('會眨眼：平常眼皮不畫，每次只閉一下', () => {
  const g = open();
  const [shut, times, run] = JSON.parse(g.run(`(()=>{ const p=person(0x8899aa,false,{exact:true}); let n=0,t=0,was=false,cur=0,max=0;
    for (let i=0;i<3600;i++){ animate(p,1/60,{speed:0,time:i/60}); const v=p.userData.lid.visible; if (v){ n++; cur++; max=Math.max(max,cur); if (!was) t++; } else cur=0; was=v; } return JSON.stringify([n/3600,t,max/60]); })()`));
  assert.ok(times >= 8 && times <= 45, `一分鐘眨 ${times} 次`); assert.ok(shut < .12, `閉眼比例 ${shut}`); assert.ok(run < .2, `最長閉眼 ${run} 秒`);
});

test('穿白袍走路：大腿不會從布的前後穿出來', () => {
  const g = open();
  const out = JSON.parse(g.run(`(()=>{ const R=[]; for (const v of [1.15,1.7]){ const p=person(0xffffff,false,{coat:true,own:true,exact:true,style:'short'}), q=new THREE.Vector3(), ray=new THREE.Raycaster();
    const cloth=p.userData.body; let rest; p.traverse(m=>{ if (m.isSkinnedMesh && m!==cloth) rest=m; }); cloth.material.side=THREE.DoubleSide; cloth.frustumCulled=false;
    const P=rest.geometry.attributes.position, B=rest.geometry.attributes.skinIndex, ids=[]; for (let i=0;i<P.count;i++) if ([BONE.l1,BONE.l2].includes(B.getX(i)) && P.getY(i)>.60 && P.getY(i)<.86) ids.push(i);
    let bad=0, all=0; for (let f=0;f<132;f++){ p.position.z+=v*.02; animate(p,.02); if (f<90 || f%5) continue; p.updateMatrixWorld(true); cloth.geometry.boundingSphere.radius=9;
      for (const i of ids){ q.fromBufferAttribute(P,i); rest.boneTransform(i,q); q.applyMatrix4(rest.matrixWorld); if (q.y<.62) continue;
        for (const d of [1,-1]){ ray.set(q,new THREE.Vector3(0,0,d)); all++; if (!ray.intersectObject(cloth).length) bad++; } } }
    R.push([v,ids.length,bad/all]); } return JSON.stringify(R); })()`));
  for (const [v, n, k] of out) { assert.ok(n > 10); assert.ok(k < .005, `每秒 ${v} 公尺：${(k * 100).toFixed(1)}% 的腿穿出布面`); }
});

test('叉腰、抱胸：手搭在身體表面，不能埋進身體裡，也不能懸空', () => {
  const g = open();
  for (const kit of ['{longSleeve:false}', '{coat:true}', '{vest:0x6f8a5f}']) for (const st of [1, 3]) {
    const [deep, gap] = JSON.parse(g.run(`(()=>{ const p=person(0xffffff,false,{...${kit},own:true,exact:true,style:'short'}), q=new THREE.Vector3(), ray=new THREE.Raycaster(), body=p.userData.body, A=body.geometry.attributes;
      for (let i=0;i<120;i++) animate(p,.03,{stand:${st}}); p.updateMatrixWorld(true);
      const at=(m,i)=>{ q.fromBufferAttribute(m.geometry.attributes.position,i); m.boneTransform(i,q); return q.applyMatrix4(m.matrixWorld); };
      const I=body.geometry.index.array, J=[], W=[]; for (let i=0;i<I.length;i+=3) if ([0,1,2].every(k=>[BONE.hip,BONE.chest,BONE.l1,BONE.l2].includes(A.skinIndex.getX(I[i+k])))) J.push(I[i],I[i+1],I[i+2]);
      for (let i=0;i<A.position.count;i++) at(body,i).toArray(W,i*3);
      const M=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({side:THREE.DoubleSide})); M.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(W),3)); M.geometry.setIndex(J);
      let deep=0, gap=9; p.traverse(m=>{ if (!m.isSkinnedMesh) return; const B=m.geometry.attributes.skinIndex; for (let i=0;i<B.count;i++){ if (B.getX(i)!==BONE.e1) continue; at(m,i); let d=9;
        for (const r of [[0,0,1],[0,0,-1],[1,0,0],[-1,0,0]]){ ray.set(q,new THREE.Vector3(...r)); const h=ray.intersectObject(M); d=Math.min(d,h.length%2?h[0].distance:0); if (h.length) gap=Math.min(gap,h[0].distance); } deep=Math.max(deep,d); } });
      return JSON.stringify([deep,gap]); })()`));
    assert.ok(deep < .025, `${kit} 姿勢 ${st}：手埋進身體 ${(deep * 100).toFixed(1)} 公分`); assert.ok(gap < .05, `${kit} 姿勢 ${st}：手離身體 ${(gap * 100).toFixed(1)} 公分`);
  }
});

test('轉頭的時候，馬尾整束跟著頭走，不會有一截被肩膀扯住', () => {
  const g = open();
  const r = g.run(`(()=>{ const p=person(0xffffff,false,{coat:true,style:'tail',exact:true,hair:0x0000ff}), v=new THREE.Vector3(), out=[]; let n=0;
    for (let i=0;i<120;i++) animate(p,1/30,{look:1.05}); p.updateMatrixWorld(true);
    p.traverse(m=>{ if (!m.isSkinnedMesh) return; const A=m.geometry.attributes; for (let i=0;i<A.position.count;i++){ if (A.color.getZ(i)<.5||A.color.getX(i)>.1) continue; n++;
      if (A.skinWeight.getX(i)<.999 || A.skinIndex.getX(i)!==BONE.head) out.push(A.position.getY(i).toFixed(2)); } }); return {n,out:out.length}; })()`);
  assert.ok(r.n > 50, `沒有找到頭髮（${r.n}）`); assert.equal(r.out, 0);
});

test('小孩不會是白頭髮，也不會頭髮稀疏', () => {
  const g = open();
  const bad = g.run(`(()=>{ const K=[], s=sculptPerson; sculptPerson=(c,k,l)=>{ K.push(k); return s(c,k,l); }; for (let i=0;i<60;i++) person(0x8899aa,false,{lo:true,floor:true,child:.6}); sculptPerson=s;
    return K.filter(k=>k.hair===HAIR[HAIR.length-1]||k.style==='thin').length; })()`);
  assert.equal(bad, 0);
});
