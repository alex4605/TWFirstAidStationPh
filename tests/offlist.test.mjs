/* 非標準品項、臨場調製、交戰區外圍與兩項新背景 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { loadGame } from './lib/game.mjs';
import { playShift } from './lib/bot.mjs';

const BASE = { from: 'none', also: 'emt2', place: 'town' };
const start = (who, opt = {}) => { const g = loadGame({ seed: 'ODD', ...opt });
  g.run(`setWho(${JSON.stringify({ ...BASE, ...who })}); applyWho(); S.started=true; S.autopause=false; $('modal').hidden=true; player.pos=[BENCH[0],BENCH[1]+2.5]; S.atBench=true;
    const finish=()=>{ while (S.task){ const f=S.task.then; S.task=null; if (f) f(); } }`); return g; };
const J = (g, code) => JSON.parse(g.run(`JSON.stringify(${code})`));

test('每一題都有一個正解，扣掉的數量不會比架上的多，要用到的地點都存在', () => {
  const g = loadGame({ seed: 'ODD' });
  for (const [id, c] of Object.entries(J(g, 'OFF_CASES'))) { const o = J(g, `OFFLIST['${id}']`);
    assert.equal(c.opts.filter(x => x.v === 'good').length, 1, id); assert.ok(c.use === 'all' || c.use <= o.q, id);
    assert.ok((o.at.length || o.scav) && o.at.every(p => g.run(`!!PLACE['${p}']`)), id); }
  for (const m of J(g, 'MIX_JOBS')) { assert.ok(m.ans >= m.lo && m.ans <= m.hi, m.id); assert.ok(m.pts.filter(p => p.ok).length >= m.need, m.id);
    if (m.drug) assert.ok(g.run(`drugById['${m.drug}'].have`) >= m.dn, m.id); }
});

test('開站時架上就有清單以外的東西；地點不同，東西不同；不進庫存', () => {
  const sets = ['rural', 'town', 'city', 'front'].map(place => { const g = start({ place }); const L = J(g, 'S.odd.map(x=>x.id).sort()');
    assert.equal(L.length, g.run('placeOf().odd'), place); assert.equal(J(g, 'JOBS.filter(j=>j.kind==="mix")').length, g.run('placeOf().mix'), place);
    assert.ok(g.run(`${JSON.stringify(L)}.every(id=>OFFLIST[id].at.includes('${place}'))`), place); return L.join(); });
  assert.ok(new Set(sets).size > 1, '四個地點不會都一樣');
});

test('搜刮來的東西：留下就用得到，丟掉的來要就沒有', () => {
  const id = "Object.keys(OFFLIST).find(k=>OFFLIST[k].scav&&OFF_CASES[k].use&&!oddOf(k))";
  const a = start({ place: 'front' }); a.run(`const ID=${id}; oddFromScav(OFFLIST[ID].scav,7,true); spawnOdd({odd:ID})`);
  assert.equal(a.run('oddOf(ID).q'), 7); assert.equal(a.run('pending().filter(j=>j.kind==="odd"&&j.id===ID).length'), 1);
  a.run('{ const j=pending().find(j=>j.id===ID); answerOdd(j,j.opts.findIndex(o=>o.v==="good")); finish(); }');
  assert.equal(a.run('oddOf(ID)?oddOf(ID).q:0'), a.run('OFF_CASES[ID].use==="all"?0:Math.max(0,7-OFF_CASES[ID].use)'));
  const b = start({ place: 'front' }); b.run(`const ID=${id}; oddFromScav(OFFLIST[ID].scav,7,false); const n0=pending().length; spawnOdd(S.pending.find(c=>c.odd===ID))`);
  assert.equal(b.run('pending().length'), b.run('n0'), '沒有東西就沒有題目'); assert.match(b.run('S.log.map(l=>l.x||l.text||JSON.stringify(l)).join("")'), /你沒有留/);
});

test('臨場調製：算對、標示完整才有人拿走；算錯要整份作廢', () => {
  const go = (k, pick) => { const g = start({}); g.run(`const j=pushJob({...MIX_JOBS.find(m=>m.drug),kind:'mix'}); j.num=String(j.ans*${k}); j.purged=true; j.picked=j.pts.map((p,i)=>i).filter(i=>j.pts[i].ok===${pick});
    const h0=drugById[j.drug].have; answerMix(j); finish(); const c=S.pending.find(c=>c.mixed);`);
    assert.equal(g.run('h0-drugById[j.drug].have'), g.run('j.dn'), '用掉的原料要扣'); assert.ok(g.run("S.odd.some(x=>x.id==='mix'+j.n)"));
    g.run('pickMixed(c.mixed)'); assert.ok(!g.run("S.odd.some(x=>x.id==='mix'+j.n)")); return g.run('S.mixGood||0'); };
  assert.equal(go(1, true), 1); assert.equal(go(2, true), 0); assert.equal(go(1, false), 0);
});

test('原料不夠時調不出來，但可以如實告知，不會卡住', () => {
  const g = start({}); g.run(`const j=pushJob({...MIX_JOBS.find(m=>m.drug),kind:'mix'}); drugById[j.drug].have=0; S.sel=j.n; renderDetail();`);
  assert.match(g.dom.get('detail').innerHTML, /告訴對方沒辦法調/);
});

test('醫院藥師：調劑比較快，民眾來問比較慢，同事來問不變', () => {
  const g = start({ from: 'hosp' });
  assert.ok(g.run('T.conPub>T_BASE.conPub && T.wq>T_BASE.wq && T.con===T_BASE.con && T.vial<T_BASE.vial'));
  assert.equal(g.run("askMins({role:'民眾',who:'王先生'})"), g.run('T.conPub')); assert.equal(g.run("askMins({role:'護理師',who:'護理師'})"), g.run('T.con'));
  assert.equal(g.run("askMins({role:'外部',who:'國軍無線電'})"), g.run('T.con'));
});

test('交戰區外圍比城市更難：等候更短、鎖定更快、有警報與砲聲', () => {
  const c = start({ place: 'city' }), f = start({ place: 'front' });
  assert.ok(f.run('T.goneRx') < c.run('T.goneRx') && f.run('T.goneStat') < c.run('T.goneStat')); assert.ok(f.run('placeOf().heat') > c.run('placeOf().heat'));
  assert.ok(f.run('JOBS.some(j=>j.kind==="evt"&&j.id==="raid")')); assert.equal(f.run('S.pending.filter(c=>c.boom).length'), f.run('placeOf().boom'));
});

test('自己的身體狀況與熟不熟：只影響時間、體力和搬抬的工作', () => {
  const a = start({ body: 'chronic' }); assert.equal(a.run('S.pending.filter(c=>c.own).length'), 2);
  a.run('S.task={then(){}}; ownMeds({own:true,i:0})'); assert.ok(a.run('S.pending.some(c=>c.own&&c.at===S.t+4)'), '手上有事就晚一點再吃');
  const b = start({ body: 'preg' }); assert.ok(!b.run("canTake({kind:'emt2',title:LIFT_JOBS[0]})")); assert.ok(b.run("canTake({kind:'emt2',title:'量生命徵象'})"));
  assert.ok(start({ site: 'first' }).run('T.pace') < start({ site: 'old' }).run('T.pace'));
});

test('架上的東西隔天還在；沒有這兩欄的舊存檔也讀得進來', () => {
  const g = start({}); const c = g.run('JSON.stringify(buildCarry())'), o = JSON.parse(c);
  assert.ok(Array.isArray(o.odd) && o.odd.length); assert.ok(g.run(`!!usableCarry(${c})`));
  delete o.odd; delete o.oddSeen; delete o.who.site; delete o.who.body; assert.ok(g.run(`!!usableCarry(${JSON.stringify(o)})`));
});

test('交戰區外圍、第一天到、自己也有慢性病：一整班跑得完', () => {
  const g = loadGame({ seed: 'ODD9' }); playShift(g, { seed: 3, skill: .7, who: { ...BASE, place: 'front', site: 'first', body: 'chronic' } });
  assert.ok(g.run('S.over')); assert.ok(g.run('S.jobs.some(j=>j.kind==="odd"&&j.status==="done") && S.jobs.some(j=>j.kind==="mix"&&j.status==="done")'));
});

test('Glimepiride 一片 8×2 格、有一格沒有藥，總共 15 顆；剪、拿、剩下的都照 15 顆算', () => {
  const g = start({}); g.run("const d=drugById.glim; d.have=d.book=90; const c={strips:1,loose:6,total:0}, j={kind:'rx',drug:d,pat:PATIENTS[0],dose:'5 mg PO qd ×21 天份',cnt:c}");
  assert.equal(g.run('d.pk.per'), 15); assert.equal(g.run('sigOf(j).total'), 21); assert.equal(g.run('c.strips*d.pk.per+c.loose'), 21);
  assert.ok(g.run('picksOf(d,c).every(m=>m.length===15)'));
  assert.equal(g.run("JSON.stringify(cutPath('1'.repeat(15),'0'.repeat(14)+'1'))"), '{"cuts":1,"turns":0}', '空格旁邊那一顆，一刀就能剪下來');
  g.run('useStrips(d,c)'); assert.equal(g.run('ones(leftOf(d).join(""))'), 9);
  g.run("S.cutLeft.glim=['1111100000']"); assert.ok(g.run('leftOf(d)[0].length===15 && ones(leftOf(d).join(""))===5'), '上一版存檔記的是 10 格');
  assert.match(g.run('pillPane(j,true)'), /8×2 格，有一格沒有藥/); assert.equal(g.run("blisterSvg(15,15).split('class=\"nil\"').length-1"), 1);
  const t = +g.run('(()=>{const a=Date.now(); S.cutLeft.glim=["1".repeat(13)+"00","1".repeat(12)+"000"]; bestCut(d,7); return Date.now()-a;})()'); assert.ok(t < 1500, `找最省的剪法花了 ${t} 毫秒`);
});

test('Glimepiride 的空格在下排第七格：剪的、整排的、搜刮箱裡的都一樣', () => {
  const g = start({}); g.run('const d=drugById.glim'); assert.deepEqual(J(g, '[12,13,14].map(i=>slotOf(i,15))'), [12, 14, 15]); assert.equal(g.run('pillAt(13,15)'), -1);
  const at = h => (h.match(/<i class="nil"|<button data-cut|<i class=""|<svg/g) || []).map(x => /nil/.test(x) ? 'n' : 'o');
  assert.equal(at(g.run('blisterSvg(15,15)')).indexOf('n'), 14); assert.equal(at(g.run("cutStrip(d,{loose:0}).replace(/<svg/g,'')")).indexOf('n'), 14);
  assert.equal(g.run("snip('h','1'.repeat(15),'0'.repeat(15),14)").split('1').length - 1, 7, '下排只有 7 顆'); assert.equal(g.run("snip('v','1'.repeat(15),'0'.repeat(15),13)"), '1'.repeat(15));
  assert.equal(g.run("snip('v','1'.repeat(15),'0'.repeat(15),12)"), '1'.repeat(13) + '00'); assert.equal(g.run("slotOf(9,10)+pillAt(9,10)"), 18, '雙數的排不受影響');
});

test('另外存放的每一項都有人會來要，品名對得上', () => {
  const g = start({}); const miss = J(g, "SCAV_SEP.filter(s=>!Object.values(OFFLIST).some(o=>o.scav===s.name)).map(s=>s.name)");
  assert.deepEqual(miss, []); assert.ok(g.run("Object.values(OFFLIST).every(o=>!o.scav||SCAV_SEP.some(s=>s.name===o.scav)||SCAV_CHRONIC.some(x=>x.mg.some(m=>chronicName(x,m)===o.scav))||SCAV_PENS.some(p=>p.n===o.scav))"));
});

test('社區處方藥：每排顆數照指定的、每種含量都是架上的一項、每一箱至少有一種', () => {
  const g = loadGame(), per = JSON.parse(g.run("JSON.stringify(Object.fromEntries(SCAV_CHRONIC.map(x=>[x.k,[x.mg.length,...x.per]])))"));
  const want = { rosu: [3, 14], losa: [2, 14], vals: [3, 14], amva: [3, 7], amol: [2, 7], avh: [2, 14], ezet: [1, 14], pita: [2, 14, 7], ator: [3, 7], biso: [2, 10], carv: [2, 10], feno: [1, 10], pio: [2, 10], levo: [2, 100], dapa: [1, 14], empa: [2, 10], emme: [2, 10], ezro: [2, 10], sime: [2, 7], dame: [1, 7], alpra: [2, 10], mirt: [1, 10], pseu: [1, 10], dphe: [1, 10], cpc: [1, 10], benz: [1, 1], colc: [1, 10], tams: [1, 10], lina: [1, 10], lime: [1, 10], warf: [1, 10], salb: [1, 1], zolp: [1, 10], acyo: [1, 1], alen: [1, 4], sild: [1, 4], glic: [2, 30], acar: [2, 10], flud: [1, 10], calt: [1, 10], repa: [1, 10], spir: [1, 10], digo: [1, 10], nife: [1, 10], meto: [1, 10], allo: [1, 10], ldop: [1, 10], valp: [1, 10], lith: [1, 10], sert: [1, 10], doxy: [1, 10], timo: [1, 1], bufo: [1, 1], clot: [1, 1], iron: [1, 100], osel: [1, 10], metr: [1, 10], ecp: [1, 1], ki: [1, 10], isot: [1, 10], carb: [1, 10], quet: [1, 10], tiot: [1, 10], perm: [1, 1], flsa: [1, 1], ente: [1, 10], done: [1, 10], prop: [1, 10], mont: [1, 7], mgo: [1, 10], nico: [1, 10], lata: [1, 1], nore: [1, 1], keta: [1, 1], succ: [1, 1], mero: [1, 1], clin: [1, 1], prot: [1, 1], cyan: [1, 1], pral: [1, 1], antv: [1, 1], rhig: [1, 1], albu: [1, 1], tpa: [1, 1], lipd: [1, 1], metb: [1, 1], cagg: [1, 1], hemo: [1, 1], glue: [1, 1], clor: [1, 1], zinc: [1, 1], vita: [1, 1], fstr: [1, 1], gaba: [1, 10], dulo: [1, 7], lamo: [1, 14], clnz: [1, 10], trih: [1, 10], amio: [1, 10], dabi: [1, 10], tica: [1, 14], rivx: [1, 14], ismn: [1, 10], fina: [1, 14], azat: [1, 10], hcq: [1, 10], febu: [1, 10], cele: [1, 10], rifi: [1, 10], smz: [1, 10], tdf: [1, 30], taco: [1, 10], nirm: [1, 6], pyri: [1, 10], bacl: [1, 10], tmxf: [1, 10], lbta: [1, 10], bhis: [1, 10], epia: [1, 1], hbig: [1, 1], risl: [1, 1], flul: [1, 1], povs: [1, 1], deet: [1, 1], morl: [1, 1], digl: [1, 1], levl: [1, 1], gluj: [1, 1], prog: [1, 1], flup: [1, 1], mupi: [1, 1], tacr: [1, 1], triv: [1, 1], cagl: [1, 1], caps: [1, 1], dime: [1, 1], simd: [1, 1], mtxp: [1, 1], sesu: [1, 1], cbmr: [1, 1], azel: [1, 1], nalx: [1, 1], mico: [1, 1], mesa: [1, 7], mann: [1, 1], ibus: [1, 1], flub: [1, 1], erye: [1, 1], cipo: [1, 1], scop: [1, 1], becl: [1, 1], glsu: [1, 5], tism: [1, 1], fluv: [1, 1], lens: [1, 1], mgoh: [1, 1], aden: [1, 1], vitd: [1, 1], estg: [1, 1], hydc: [1, 1], hcol: [1, 1], salb5n: [1, 1], carbo: [1, 1], doti: [1, 1], tirz: [1, 1], imiq: [1, 1], phee: [1, 1], omal: [1, 1], octr: [1, 1], fenp: [1, 1], pyra: [1, 1], acsu: [1, 1], genv: [1, 1], onda: [1, 1], gent: [1, 1], vanc: [1, 1], nicp: [1, 1], desn: [1, 1], prom: [1, 1], amin: [1, 1], b12i: [1, 1], leup: [1, 1], ring: [1, 1], tret: [1, 1], degl: [1, 1], thrm: [1, 1], camp: [1, 1], phos: [1, 1], fesy: [1, 1], metoi: [1, 1], cper: [1, 1], emla: [1, 1], evol: [1, 1], minx: [1, 1], zino: [1, 1], fusi: [1, 1], ktcz: [1, 1], fluo: [1, 1], ntgs: [1, 1], diar: [1, 1], pali: [1, 1], kcls: [1, 1], sali: [1, 1], cycl: [1, 1], keto: [1, 1], rabi: [1, 1], domp: [1, 1], zana: [1, 1], povg: [1, 1], tesg: [1, 1], sucr: [1, 1], lidp: [1, 1], budn: [1, 1], hyos: [1, 1], teri: [1, 1], filg: [1, 1], olop: [1, 1], hper: [1, 1], alco: [1, 1], petr: [1, 1], urea: [1, 1], trop: [1, 1], bnzo: [1, 1], char: [1, 1], clob: [1, 1], bupr: [1, 1], ipmd: [1, 1], phet: [1, 1], bpen: [1, 1], epoe: [1, 1], lis: [1, 1], chx: [1, 1], cala: [1, 1], nasl: [1, 1], hepa: [1, 1], rocu: [1, 1], atre: [1, 1], brim: [1, 1], ppc: [1, 1], suma: [1, 1], umvi: [1, 1], cets: [1, 1], azis: [1, 1], biss: [1, 1], hems: [1, 1], dula: [1, 1], deno: [1, 1], adal: [1, 1], tigg: [1, 1], lidv: [1, 1], flum: [1, 1], msal: [1, 1], bude: [1, 1], dexm: [1, 1], lact: [1, 1], nyst: [1, 1], terb: [1, 1], lido: [1, 1], clov: [1, 1], ntgp: [1, 1], mpa: [1, 1], nalo: [1, 1], vitk: [1, 1], kgel: [1, 1], halo: [1, 1], imix: [1, 1], cmc: [1, 1], levx: [1, 1], todx: [1, 1], ctc: [1, 1], oxym: [1, 1], oflo: [1, 1], mome: [1, 1], dicg: [1, 1], dics: [1, 1], glye: [1, 1], rivp: [1, 1], enox: [1, 1], gluc: [1, 1], lira: [1, 1], tria: [1, 1], flun: [1, 1], smec: [1, 1], peg: [1, 1], algi: [1, 12], fexo: [1, 10], levc: [1, 10], bila: [1, 10], lora: [1, 10], sily: [1, 10], nac: [1, 1], acca: [1, 10], oxet: [1, 10], lyso: [1, 1000], simt: [1, 10], mosa: [1, 21, 14], dipr: [1, 1000], pant: [1, 10] };
  for (const [k, v] of Object.entries(want)) assert.deepEqual(per[k], v, k);
  assert.deepEqual(JSON.parse(g.run("JSON.stringify(SCAV_CHRONIC.flatMap(x=>x.mg.filter(m=>!OFFLIST[chronicId(x,m)]||OFFLIST[chronicId(x,m)].n!==chronicName(x,m))))")), []);
  assert.deepEqual(JSON.parse(g.run('JSON.stringify(SCAV_CHRONIC.filter(x=>x.like&&!drugById[x.like]).map(x=>x.k))')), [], 'like 要指到本站真的有的藥');
  const n = JSON.parse(g.run("JSON.stringify(Array.from({length:60},()=>{ const L=makeScav().rows; return [L.length, L.filter(r=>SCAV_CHRONIC.some(x=>r.name.startsWith(x.n+' '))).length, L.filter(r=>SCAV_PENS.some(p=>p.n===r.name)).length, L.every(r=>oddFromScav.length===3&&(r.ok!=='sep'||r.total>0))]; }))"));
  assert.ok(n.every(x => x[1] >= 1 && x[2] <= 1 && x[3] && x[0] <= 10), JSON.stringify(n)); assert.ok(n.some(x => x[2] === 1));
  assert.match(g.run("scavPackText({per:100,bottles:2}).txt+scavPackText({per:100,bottles:2}).total"), /2 罐（每罐 100 錠）.*200$/);
  assert.match(g.run('blisterSvg(28,28)'), /repeat\(7,1fr\)/); assert.match(g.run('blisterSvg(21,21)'), /repeat\(7,1fr\)/);
});

test('有人來要的題目：恰好一個正解、四個選項都有回饋；用掉的數量不超過架上的', () => {
  const bad = JSON.parse(loadGame().run("JSON.stringify(Object.entries(OFF_CASES).filter(([id,c])=>!OFFLIST[id]||c.opts.length!==4||c.opts.filter(o=>o.v==='good').length!==1||c.opts.some(o=>!o.t||!o.fb||!['good','mid','bad'].includes(o.v))||(c.use>OFFLIST[id].q)).map(x=>x[0]))"));
  assert.deepEqual(bad, []);
});

test('一排 7 顆的三種排法都是 7 顆、兩排；Rosuvastatin 5mg 黃色、10mg 橘色', () => {
  const g = loadGame();
  for (const [lay, top] of [['a', 3], ['b', 4], ['c', 4]]) {
    const h = g.run(`blisterSvg(7,5,{lay:'${lay}'})`);
    assert.equal(h.split('<i ').length - 1, 7, lay); assert.equal(h.split('grid-area:1/').length - 1, top, lay); assert.equal(h.split('class="x"').length - 1, 2, lay);
  }
  const L = J(g, "['5mg','10mg','20mg'].map(m=>chronicLook(SCAV_CHRONIC.find(x=>x.k==='rosu'),m).foil||'')");
  assert.ok(L[0] && L[1] && L[0] !== L[1]); assert.match(g.run("OFFLIST.rosu5.tell+OFFLIST.rosu10.tell"), /黃色.*橘色/);
  assert.match(g.run("scavArt({pack:{per:14,loose:1,...chronicLook(SCAV_CHRONIC[0],'5mg')}})"), /background:#e3bd36/);
});

test('更正過成分的品項：舊存檔讀得進來，換成現在的寫法，還答得完', () => {
  const g = start({ place: 'town' });
  assert.deepEqual(J(g, 'Object.entries(ODD_WAS).filter(([a,b])=>OFFLIST[a]||!OFFLIST[b])'), []);
  g.run("S.odd=[{id:'loam50_5',n:'舊',q:28,u:'顆'},{id:'losa100',n:'舊',q:14,u:'顆'},{id:'losa50',n:'新',q:14,u:'顆'}]; S.oddSeen=['loam50_5','lah100_5_25']; S.pending.push({at:9e3,odd:'lah100_5_25'}); const j=pushJob({kind:'odd',id:'amva5_80',t:S.t,who:'x',role:'y',q:'舊',ctx:'舊',opts:[]}); j.id='loam50_5'; oddRenew(); S.sel=j.n; renderDetail();");
  assert.deepEqual(J(g, 'S.odd.map(x=>[x.id,x.q])'), [['amva5_80', 28], ['losa50', 28]]); assert.deepEqual(J(g, 'S.oddSeen'), ['amva5_80', 'avh5_160_25']);
  assert.equal(g.run('S.pending.at(-1).odd'), 'avh5_160_25'); assert.match(g.run('j.q'), /Valsartan/);
  g.run("answerOdd(j,j.opts.findIndex(o=>o.v==='good')); finish();"); assert.equal(g.run('j.status'), 'done');
});

test('同一個成分的錠劑外形一樣，含量不同只差顏色；跟本站的也對得上', () => {
  const g = loadGame();
  assert.deepEqual(JSON.parse(g.run(`JSON.stringify(SCAV_CHRONIC.filter(x=>x.mg.length>1&&!x.art).filter(x=>new Set(x.mg.map(mg=>(x.pill||pillLook(chronicName(x,mg)))[0])).size>1).map(x=>x.n))`)), []);
  assert.equal(g.run("pillLook('Ibuprofen 400mg 膜衣錠')[0]===lookOf(DRUGS.find(d=>/^Ibuprofen 200mg/.test(d.n)))[0]"), true);
  assert.equal(g.run("['5mg','10mg','20mg'].every(m=>pillLook('Rosuvastatin '+m+' 膜衣錠')[0]==='round')"), true);
});

test('每一項非標準品項在藥架和窗口上都有圖', () => {
  const g = start({});      // 錠劑的排裝是一格一格排出來的，其他是 SVG
  assert.deepEqual(J(g, `Object.keys(OFFLIST).filter(id=>{ const a=oddArt(id), b=oddIcon(id);
    return !/<svg|class="blister/.test(a) || !/<svg|class="pill/.test(b) || /undefined|NaN/.test(a+b); })`), []);
});

test('特殊劑型交出去之前要貼用法標籤：每一種都有正確的那一張，貼一次就定了', () => {
  const g = loadGame({ seed: 'TAG' });
  assert.deepEqual([...g.run('SCAV_FORMS.filter(x=>!WAYS[wayOf(x)]).map(x=>x.n)')], []);
  for (const [k, w] of Object.entries({ levx: 'eye', oflo: 'ear', cper: 'ear', sali: 'patch', chx: 'mouth', nyst: 'mouth', diar: 'rect', ring: 'vag', alco: 'skin', thrm: 'skin', desn: 'nose', scop: 'patch', gluj: 'oral', hemo: 'wound', clor: 'water', cagg: 'skin', fstr: 'eye', antv: 'inj', cell: 'tool', naoc: 'tool', frml: 'food', entl: 'food', cacb: 'oral', lico: 'oral' }))
    assert.equal(g.run(`wayOf(SCAV_FORMS.find(x=>x.k==='${k}'))`), w, k);
  g.run("var j=pushJob({kind:'odd',id:'levx0.5',...OFF_CASES['levx0.5']}); j.id='levx0.5'; j.status='done'; j.picked=j.opts.findIndex(o=>o.v==='good'); S.sel=j.n; dirty.detail=true; renderDetail()");
  const B = g.dom.get('detail').querySelectorAll('[data-way]'); assert.equal(B.length, 4); assert.ok(B.some(b => b.dataset.way === 'eye'));
  const before = g.run('S.comp.P2.good'); B.find(b => b.dataset.way === 'eye').onclick(); g.run("stickTag(j,'ear')");
  assert.equal(g.run('j.tag'), 'eye'); assert.equal(g.run('S.comp.P2.good'), before + 1);
});

test('教他怎麼用：照順序按四步，按錯會記下來，做完就定了；護理師不用示範', () => {
  const g = loadGame({ seed: 'DEMO' });
  assert.deepEqual([...g.run('DEMOS.filter(d=>d.steps.length!==4||!d.of.length||d.of.some(k=>!SCAV_FORMS.some(x=>x.k===k&&x.mg.some(m=>(OFF_CASES[chronicId(x,m)]||{}).use)))).map(d=>d.n)')], []);
  const open = () => g.run("var j=pushJob({kind:'odd',id:'levx0.5',...OFF_CASES['levx0.5']}); j.id='levx0.5'; j.status='done'; j.picked=j.opts.findIndex(o=>o.v==='good'); S.sel=j.n; dirty.detail=true; renderDetail()");
  const steps = () => g.dom.get('detail').querySelectorAll('[data-step]'), press = i => { steps().find(b => +b.dataset.step === i).onclick(); g.run('dirty.detail=true; renderDetail()'); };
  open(); assert.equal(steps().length, 0, '還沒貼標籤，先不示範');
  g.run("stickTag(j,'eye'); renderDetail()"); assert.equal(steps().length, 4);
  let good = g.run('S.comp.P7.good'); [0, 1, 2, 3].forEach(press);
  assert.equal(g.run('S.comp.P7.good'), good + 1); assert.equal(steps().length, 0);
  open(); g.run("stickTag(j,'eye'); renderDetail()"); good = g.run('S.comp.P7.good'); press(2); assert.equal(g.run('j.show.at'), 0); [0, 1, 2, 3].forEach(press); g.run('showStep(j,3)');
  assert.equal(g.run('S.comp.P7.good'), good); assert.equal(g.run('j.show.miss'), 1);
  g.run("j.role; OFF_CASES['levx0.5'].role='護理師'"); assert.equal(g.run('demoOf(j)'), null);
});

test('開站那天的架上，一定有一樣是要示範用法的', () => {
  for (let i = 0; i < 12; i++) { const g = loadGame({ seed: 'SHOW' + i }); g.run('startOdd()'); assert.ok(g.run('S.odd.some(x=>canShow(x.id))'), 'SHOW' + i); }
});

test('題目和搜刮品項的代號不可以重複，後面的會把前面的整題蓋掉', () => {
  const dir = new URL('../js/data/', import.meta.url), text = readdirSync(dir).map(f => readFileSync(new URL(f, dir), 'utf8'));
  for (const re of [/^  (?:'([^']+)'|([\w$]+)):\{who:/gm, /^  \{k:'(\w+)', n:/gm]) {
    const ids = text.flatMap(t => [...t.matchAll(re)].map(m => m[1] || m[2]));
    assert.ok(ids.length > 100); assert.deepEqual(ids.filter((k, i) => ids.indexOf(k) !== i), []);
  }
});

test('不能靠「挑最長的那一個」猜中：後來加的這幾批，正解是最長選項的不到四成', () => {
  const [n, k] = J(loadGame(), `(()=>{ const C=[...FORMS_HOUSEHOLD,...FORMS_EMERGENCY,...TABLETS_SPECIALIST,...TABLETS_CLINIC,...FORMS_PLACES,...TABLETS_PLACES].flatMap(x=>x.mg.map(m=>OFF_CASES[chronicId(x,m)])).filter(Boolean);
    return [C.length, C.filter(c=>{ const L=c.opts.map(o=>o.t.length), m=Math.max(...L); return L.filter(x=>x===m).length===1&&c.opts[L.indexOf(m)].v==='good'; }).length]; })()`);
  assert.ok(n > 55 && k / n < .4, `${k}／${n}`);
});
