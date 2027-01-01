/* 靜態檢查：這個專案特有、一般 linter 不知道的規矩。不需要安裝任何套件。
   用法：node tools/check.mjs */
import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { ROOT, read, scriptList } from '../tests/lib/game.mjs';

const bad = [], fail = (where, what) => bad.push(`${where}　${what}`);
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]);
/** 去掉註解，行號不變。字串裡的 // 只有網址，前面是冒號，不會誤判 */
const code = src => src.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:\\'"`])\/\/.*$/gm, '$1');
const eachLine = (f, fn) => { const raw = read(f).split('\n'); code(read(f)).split('\n').forEach((l, i) => fn(l, `${f}:${i + 1}`, raw[i])); };

const html = read('index.html'), list = scriptList(), js = walk('js').filter(f => f.endsWith('.js'));

/* 1. index.html 與檔案對得上：漏掛、掛了不存在的、掛兩次 */
js.filter(f => !list.includes(f)).forEach(f => fail(f, '沒有掛進 index.html，等於不存在'));
list.filter(f => !fs.existsSync(path.join(ROOT, f))).forEach(f => fail('index.html', `載入了不存在的檔案 ${f}`));
list.filter((f, i) => list.indexOf(f) !== i).forEach(f => fail('index.html', `重複載入 ${f}`));
if (list.at(-1) !== 'js/main.js') fail('index.html', 'js/main.js 必須最後載入（它負責啟動）');
walk('css').filter(f => !html.includes(f)).forEach(f => fail(f, '沒有掛進 index.html'));

/* 2. 雙擊就能開、離線也能玩：不用 ES module、不連外（字型除外） */
if (/<script[^>]+type=["']?module/i.test(html)) fail('index.html', '不能用 type=module：file:// 下會載入失敗');
for (const [, u] of html.matchAll(/(?:src|href)=["'](https?:\/\/[^"']+)/g))
  if (!/^https:\/\/fonts\.(googleapis|gstatic)\.com/.test(u)) fail('index.html', `不能載入外部資源：${u}`);

/* 3. 每支程式 */
const owner = new Map();
for (const f of js) {
  if (!/^"use strict";/.test(read(f))) fail(f, '第一行要是 "use strict";');
  eachLine(f, (l, at, raw) => {
    if (/^\s*(import|export)\s/.test(l)) fail(at, '不能用 import／export：這些是一般 <script>');
    if (/\b(fetch|importScripts|WebSocket|EventSource|XMLHttpRequest)\s*\(|sendBeacon|\bimport\(/.test(l)) fail(at, '遊戲不連網，不能送出或讀取外部資料');
    if (/\beval\(|new Function\(|document\.write/.test(l)) fail(at, '不能用 eval／new Function／document.write');
    // 同名的 function 會被後面的檔案靜靜蓋掉，不會有任何錯誤訊息
    const fn = /^(?:async )?function\*?\s+([\w$]+)/.exec(l);
    if (fn) { if (owner.has(fn[1])) fail(at, `function ${fn[1]} 已經在 ${owner.get(fn[1])} 宣告過，後面的會蓋掉前面的`); else owner.set(fn[1], at); }
    // 亂數：劇情吃種子，畫面與聲音不吃種子
    const visual = /^js\/(scene3d|scene-[\w-]+|audio)\.js$/.test(f), ok = /rng-ok/.test(raw);
    if (!visual && f !== 'js/core.js' && /Math\.random/.test(l)) fail(at, '劇情不能用 Math.random：同一個種子會跑出不同的班。用 rnd／pick／chance，或 fxRnd（純畫面）');
    if ((visual || f.startsWith('js/ui/')) && !ok && /(?<![\w.$])(rng|rnd|rint|pick|chance|shuffle|sample)\(/.test(l))
      fail(at, '畫面、聲音不能抽主亂數：每秒幾幀會改變劇情。用 fxRnd。確定要抽就在行尾註明 // rng-ok：原因');
  });
}

/* 3b. 全部接在一起要能通過語法檢查：兩支檔案各自宣告同名的 const／let，後面那一支會整支載不進來，單獨看每一支都沒有錯 */
try { new vm.Script(js.map(read).join('\n;\n')); }
catch (e) { const n = /Identifier '(.+?)'/.exec(e.message), at = n ? js.filter(f => new RegExp(`^(?:const|let|class|function)\\s[^\\n]*(?<![\\w$.])${n[1].replace(/\$/g, '\\$')}(?![\\w$])`, 'm').test(read(f))) : []; fail(at.join('、') || 'js/', `所有程式共用一個全域範圍：${e.message}`); }

/* 4. 宣告了卻沒有人用的函式：改到一半忘了接上，或該刪沒刪 */
const all = js.map(f => code(read(f))).join('\n') + html;
for (const [name, at] of owner) if ((all.match(new RegExp(`(?<![\\w$])${name.replace(/\$/g, '\\$')}(?![\\w$])`, 'g')) || []).length < 2)
  fail(at, `function ${name} 沒有任何地方用到`);
for (const f of js) for (const m of code(read(f)).matchAll(/^(?:const|let)\s+([\w$]+)\s*=/gm)) if ((all.match(new RegExp(`(?<![\\w$])${m[1].replace(/\$/g, '\\$')}(?![\\w$])`, 'g')) || []).length < 2)
  fail(f, `${m[1]} 宣告了，沒有任何地方用到`);

/* 5. 第三方檔案沒有被改過 */
const THREE = '9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2';
if (createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'vendor/three.min.js'))).digest('hex') !== THREE)
  fail('vendor/three.min.js', '內容被改過。vendor/ 不能手改；真的要升級版本，連同這裡的指紋一起更新');

/* 6. 測試不能靠跳過來過關 */
walk('tests').filter(f => f.endsWith('.test.mjs')).forEach(f => eachLine(f, (l, at) => {
  if (/\b(test|it|describe)\.(skip|only|todo)\(|\b(skip|only|todo):/.test(l)) fail(at, '不能跳過測試');
}));

/* 7. 這是公開的專案：金鑰與憑證不能進來 */
const SECRET = /ghp_\w{30}|github_pat_\w{30}|sk-[\w-]{20}|AKIA[0-9A-Z]{16}|AIza[\w-]{30}|xox[bp]-\w{10}|-----BEGIN [A-Z ]*PRIVATE KEY/;
let files = [];
try { files = execFileSync('git', ['-c', 'core.quotePath=false', 'ls-files', '-co', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean); }
catch { /* 不是從 git 取得的副本就略過這一項 */ }
files.filter(f => /(^|\/)(\.env|.*\.pem|.*\.key|id_rsa)/.test(f)).forEach(f => fail(f, '憑證檔不能放進專案'));
files.filter(f => !/^vendor\/|\.png$/.test(f) && fs.existsSync(path.join(ROOT, f)))
  .forEach(f => read(f).split('\n').forEach((l, i) => { if (SECRET.test(l)) fail(`${f}:${i + 1}`, '看起來像金鑰。拿掉，並且到發行的網站把它作廢'); }));

if (bad.length) { console.error(`✖ 靜態檢查：${bad.length} 個問題\n` + bad.map(b => '  ' + b).join('\n')); process.exit(1); }
console.log(`✔ 靜態檢查（${js.length} 支程式）`);
