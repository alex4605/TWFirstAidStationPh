/* 人物的打扮：每一款都雕得出來、顏色看得到、不會胖到穿牆；同一種人真的有好幾款 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadGame } from './lib/game.mjs';

const open = () => { const g = loadGame({ seed: 'LOOKS' }); g.run('BLOB=new THREE.MeshBasicMaterial()'); return g; };
test('每一款打扮：頂點、骨頭、權重都正確，配件名稱沒有打錯，寬度過得了門', () => {
  const g = open();
  const bad = JSON.parse(g.run(`(()=>{ const out=[], KEYS=new Set('helmet vest trouser boot pack camo cap half band style hair mask glasses longSleeve child bonnet badge belt mic rifle knee goggles radio ear build hat poncho towel scarf cross label tank reflect legband stripe steth sling coat shirt tie tote apron lanyard belly own lid visor stripe2 lidband chin neck glove'.split(' '));
    const see=(id,c,kit)=>{ for (const k in kit) if (!KEYS.has(k)) out.push(id+' 沒有這種配件 '+k); if (kit.lid && (!HELM[kit.lid] || kit.helmet==null)) out.push(id+' 沒有這種頭盔，或沒有給顏色 '+kit.lid); if (kit.hat && !(kit.hat[0] in HAT_LOW)) out.push(id+' 沒有這種帽子 '+kit.hat[0]);
      for (const det of [0,2]){ const B=sculptPerson(c,{hair:HAIR[0],style:'short',...kit},det); let w=0; for (const v of B.V){ if (v.some(x=>!Number.isFinite(x))) { out.push(id+' 頂點壞掉'); break; } if (v[6]>=RIG.length||v[7]>=RIG.length||v[8]<0||v[8]>1){ out.push(id+' 骨頭'); break; } w=Math.max(w,Math.abs(v[0])); }
        if (B.I.flat().some(i=>i>=B.V.length||i<0)) out.push(id+' 索引'); if (w>.34) out.push(id+' 太寬 '+w.toFixed(2)); } };
    for (const w in LOOKS){ if (!PASS_MAN[w]) { out.push('沒有這種人 '+w); continue; } LOOKS[w].forEach((x,i)=>see(w+i,x[0]||PASS_MAN[w][0],{...PASS_MAN[w][2],...x[1]})); }
    WINDOW_KIT.forEach((k,i)=>see('window'+i,0xffffff,{...k,own:true})); CIV_KIT.forEach((k,i)=>see('civ'+i,0x8899aa,k)); return JSON.stringify(out); })()`));
  assert.deepEqual(bad, []);
});
test('挑打扮：軍人、警察、消防、救護、民眾都不只一款；太前面、太後面才有的不會出現在不對的地方', () => {
  const g = open();
  for (const w of ['army', 'guard', 'police', 'fireman', 'emt', 'man', 'woman']) for (const t of [0, 3]) {
    const s = new Set(JSON.parse(g.run(`postNow=()=>({t:${t},k:'open',anti:[]}); JSON.stringify(Array.from({length:200},(_,i)=>outfitOf('${w}',i%4)[0]))`)));
    assert.ok(s.size >= 5, `${w} 只有 ${s.size} 款`);
    for (const n of s) if (n) { const a = g.run(`LOOKS.${w}[${n - 1}][2]||''`); assert.ok(!a || a === (t > 1 ? 'f' : 'r'), w + n); } }
  assert.ok(!g.run('SEAT_KIT.some(k=>k.coat||k.sling)'));
});
test('同一款只捏一次：再叫一次，用的是同一個形狀', () => {
  const g = open(); g.run('globalThis.fxOld=fxRnd; var A=person(0x414b36,false,{...PASS_MAN.army[2],share:"army0"}), C=person(0x414b36,false,{...PASS_MAN.army[2],share:"army0"}); var geoOf=p=>{ let q=null; p.traverse(m=>{ if (m.isSkinnedMesh) q=q||m.geometry; }); return q; }');
  assert.ok(g.run('geoOf(A)===geoOf(C)'));
});
