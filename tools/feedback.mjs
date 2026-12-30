// 列出「回饋/審題」裡還沒處理的意見，並附上那一題現在的內容。用法：npm run feedback
import { readdirSync, readFileSync } from 'node:fs';
import { loadGame } from '../tests/lib/game.mjs';

const dir = new URL('../回饋/審題/', import.meta.url), g = loadGame();
const items = new Map(JSON.parse(g.run('JSON.stringify(Object.keys(REVIEW).flatMap(c=>reviewItems(c).map(x=>[x.id,{c:REVIEW[c].n,t:plain(x.t),ans:(x.ans||[]).map(a=>[a.v,plain(a.t)])}])))')));
let n = 0;
for (const f of readdirSync(dir).filter(f => /\.(md|txt)$/.test(f) && f !== '說明.md').sort()) {
  const text = readFileSync(new URL(encodeURIComponent(f), dir), 'utf8').replace(/\r/g, ''), L = [...text.matchAll(/^意見：([\s\S]*?)\n代號：(.+)$/gm)];
  console.log(`\n■ ${f}（${L.length} 則${L.length ? '' : '，沒有代號，請直接打開看'}）`);
  for (const [, v, id] of L) { const x = items.get(id.trim()); n++;
    console.log(`\n${n}. ${x ? `【${x.c}】${x.t}` : `（題目已經改過或刪掉）${id}`}\n   意見：${v.trim().replace(/\n/g, '\n         ')}`);
    (x ? x.ans : []).forEach(([m, t]) => console.log(`   ${{ good: '✔', mid: '△', bad: '✘' }[m]} ${t}`)); }
}
console.log(n ? `\n共 ${n} 則。處理完，把檔案移到「回饋/已處理」。` : '\n目前沒有還沒處理的意見。');
