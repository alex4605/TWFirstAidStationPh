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
{ const n = +(/id="boot" data-n="(\d+)"/.exec(html) || [])[1]; if (n !== list.length) fail('index.html', `載入畫面的 data-n 寫 ${n}，實際要載 ${list.length} 支：進度條會不準`); if (list[0] !== 'js/boot.js') fail('index.html', 'js/boot.js 必須最先載入（載入畫面）'); }
walk('css').filter(f => !html.includes(f)).forEach(f => fail(f, '沒有掛進 index.html'));

/* 2. 雙擊就能開、離線也能玩：不用 ES module、不連外（字型除外） */
if (/<script[^>]+type=["']?module/i.test(html)) fail('index.html', '不能用 type=module：file:// 下會載入失敗');
for (const [, u] of html.matchAll(/(?:src|href)=["'](https?:\/\/[^"']+)/g))
  if (!/^https:\/\/fonts\.(googleapis|gstatic)\.com/.test(u)) fail('index.html', `不能載入外部資源：${u}`);

/* 3. 每支程式 */
/* 只管畫面與聲音的檔案：js/ 底下除了這幾支都是。新檔案自動算在內，不用記得來加 */
const VISUAL = /^js\/(?!(?:boot|core|debug|guard|settings|scenario|main)\.js$)[\w-]+\.js$/;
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
    const visual = VISUAL.test(f), ok = /rng-ok/.test(raw);
    if (!visual && f !== 'js/core.js' && /Math\.random/.test(l)) fail(at, '劇情不能用 Math.random：同一個種子會跑出不同的班。用 rnd／pick／chance，或 fxRnd（純畫面）');
    if ((visual || f.startsWith('js/ui/')) && !ok && /(?<![\w.$])(rng|rnd|rint|pick|chance|shuffle|sample)\(/.test(l))
      fail(at, '畫面、聲音不能抽主亂數：每秒幾幀會改變劇情。用 fxRnd。確定要抽就在行尾註明 // rng-ok：原因');
  });
}

/* 3a. 先一支一支看語法：全部接在一起才看的話，只會說「某個地方少了括號」，不知道是哪一支 */
/* 名字打錯不會報錯，只會靜靜地變成 undefined：狀態欄位要有人寫過，藥品代號、工作種類要真的存在 */
{ const all = js.map(f => code(read(f))).join('\n'), raw = js.map(read).join('\n'), state = /const S = \{([\s\S]*?)\n\};/.exec(read('js/game/state.js'))[1];
  const wrote = new Set([...all.matchAll(/(?<![\w$.])S\.(\w+)\s*(?:\?\?|\|\||[-+*/])?=(?!=)/g), ...all.matchAll(/(?<![\w$.])S\.(\w+)(?:\+\+|--)/g), ...state.matchAll(/(?:^|[,{\s])(\w+):/g)].map(m => m[1]));
  const drugs = new Set([...read('js/data/drugs.js').matchAll(/\bid:'(\w+)'/g)].map(m => m[1])), kinds = new Set([...raw.matchAll(/\bkind:\s*'(\w+)'/g)].map(m => m[1]));
  for (const f of js.filter(f => /^js\/(game|ui)\/|main\.js$/.test(f))) eachLine(f, (l, at, src) => {      // 街景那幾支的 S、kind 是別的東西
    for (const [, k] of l.matchAll(/(?<![\w$.])S\.(\w+)/g)) if (!wrote.has(k)) fail(at, `S.${k}：沒有任何地方寫過，可能是名字打錯`);
    for (const [, k] of l.matchAll(/\bdrugById\.(\w+)/g)) if (!drugs.has(k)) fail(at, `drugById.${k}：沒有這個藥品代號`);
    for (const [, k] of src.matchAll(/(?<!\bodd\.|\bo\.)\bkind\s*[!=]==\s*'(\w+)'/g)) if (!kinds.has(k)) fail(at, `kind '${k}'：沒有這一種工作`); }); }
/* 結束一張單子只用 endJob()：漏記時間，檢討報告的等候就會算錯 */
js.filter(f => f !== 'js/game/worklist.js').forEach(f => eachLine(f, (l, at) => { if (/\bj\.(status|doneAt)\s*=(?!=)/.test(l)) fail(at, '結束工作用 endJob(j)'); }));
/* 疲勞只從 tire() 加減（上下限才不會漏）；指定一個值（讀存檔、開場）可以 */
js.filter(f => f !== 'js/game/state.js').forEach(f => eachLine(f, (l, at) => { if (/S\.fatigue\s*([-+]=|=[^=;]*S\.fatigue)/.test(l)) fail(at, '疲勞用 tire(n) 加減'); }));
/* 架上、帳面、核對過，三個數字要一起動。只有 stock.js（和開場擺庫存的 data/drugs.js）可以直接寫 */
js.filter(f => !['js/game/stock.js', 'js/data/drugs.js'].includes(f)).forEach(f => eachLine(f, (l, at) => {
  if (/\.(have|book)\s*([-+*/]?=(?!=)|\+\+|--)/.test(l.replace(/\b(j|S\.sup)\.(have|book)\b/g, '')) || /\bd\.counted\s*=(?!=)\s*true/.test(l)) fail(at, '不要直接改庫存：用 stockIn／stockOut／stockLeak／stockFix／stockSet（js/game/stock.js）'); }));
for (const f of js) try { new vm.Script(read(f), { filename: f }); } catch (e) { fail(`${f}:${(/:(\d+)/.exec(e.stack) || [])[1] || '?'}`, `語法錯誤：${e.message}`); }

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

/* 8. 程式找的東西真的有：元素的 id、CSS 變數、動畫名稱。打錯字不會有錯誤，只會安靜地沒有作用，或按下去才壞 */
const css = walk('css').map(read).join('\n'), src = js.map(f => code(read(f))).join('\n'), page = html + src;
const ids = new Set([...page.matchAll(/\bid=\\?["']([\w-]+)\\?["']/g), ...page.matchAll(/\.id\s*=\s*['"]([\w-]+)['"]/g)].map(m => m[1]));
const made = [...page.matchAll(/\bid=\\?["']([\w-]*)\$\{/g), ...page.matchAll(/\bid=\\?["']([\w-]*)'\s*\+/g)].map(m => m[1]).filter(Boolean);      // id="wf-${k}" 這種，認前半段
for (const f of js) eachLine(f, (l, at) => { for (const [, id] of l.matchAll(/\$\('([\w-]+)'\)/g)) if (!ids.has(id) && !made.some(p => id.startsWith(p))) fail(at, `$('${id}')：沒有任何地方做出這個 id`); });
const vars = new Set([...(css + page).matchAll(/(--[\w-]+)\s*:/g), ...page.matchAll(/setProperty\(['"](--[\w-]+)/g)].map(m => m[1]));
for (const [, v, d] of (css + page).matchAll(/var\((--[\w-]+)(?![\w$-])\s*(,)?/g)) if (!d && !vars.has(v)) fail('css', `用了沒有定義的變數 ${v}`);
const frames = new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m => m[1]));
for (const n of frames) if (!new RegExp(`animation[^;}]*(?<![\\w-])${n}(?![\\w-])`).test(css + page)) fail('css', `動畫 ${n} 沒有人用`);
const styled = new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.([a-zA-Z_][\w-]*)/g)].map(m => m[1])), bare = page.replace(/class="[^"]*"/g, '');
const asked = c => new RegExp(`[.'"\\s]${c}(?![\\w-])`).test(bare.match(/(?:querySelector(?:All)?|closest|matches|classList\.\w+|getElementsByClassName|reveal)\([^;]*/g)?.join('\n') || '');
for (const f of [...js, 'index.html']) eachLine(f, (l, at) => { for (const [, v] of l.matchAll(/class="([^"]*)"/g)) for (const c of v.replace(/\S*\$\{[^}]*\}\S*/g, ' ').split(/\s+/))
  if (/^[a-zA-Z][\w-]*[a-zA-Z0-9]$/.test(c) && !styled.has(c) && !asked(c)) fail(at, `class「${c}」：CSS 沒有這個名字，也沒有程式找它`); });

/* 9. 每支程式在 README 的檔案結構裡都有一行：下一個人才知道改哪裡 */
const readme = read('README.md'), told = [...readme.matchAll(/^\s+([\w*-]+)\.js\s/gm)].map(m => new RegExp(`^${m[1].replace(/\*/g, '[\\w-]+')}$`));
js.filter(f => !told.some(r => r.test(path.basename(f, '.js')))).forEach(f => fail(f, 'README 的「檔案結構」沒有這一支'));

/* 10. 寫外面的事、聊天、街景的檔案裡不能出現劑量：這些檔案不在臨床內容鎖的清單裡，寫進去不會有人審到 */
const PLAIN = ['data/arrivals', 'data/street-meet', 'data/street-know', 'data/rest-day', 'data/night-talk', 'data/echo', 'data/front-says', 'game/leave', 'game/farewell', 'game/rest', 'game/war-voices', 'game/story', 'ui/rest-pane', 'ui/night-pane', 'ui/gate-pane'];
for (const f of PLAIN.map(x => `js/${x}.js`)) { if (!js.includes(f)) { fail(f, '檔案改名了：tools/check.mjs 的 PLAIN 也要跟著改'); continue; }
  eachLine(f, (l, at) => { const m = /\d\s*(?:mg|mcg|μg|mL|ml|cc|IU|毫克|毫升|單位)(?![\w])|(?:每次|一次|吃)\s*[\d一二兩三四半]+\s*[顆錠粒片]|每\s*[\d一二兩三四五六八]+\s*小時(?:一次|吃|給)/.exec(l); if (m) fail(at, `這裡不放劑量與用法（「${m[0].trim()}」）：這個檔案沒有藥師審閱。要寫就放進題庫`); }); }

/* 11. 測試只能變多。真的要合併或拿掉，先跟使用者說，再改這個數字 */
const tests = walk('tests').filter(f => f.endsWith('.test.mjs')).reduce((a, f) => a + (code(read(f)).match(/(?<![\w.])test\(/g) || []).length, 0), TESTS = 421;
if (tests < TESTS) fail('tests/', `測試從 ${TESTS} 條變成 ${tests} 條：不可以刪測試來讓檢查變綠`);

if (bad.length) { console.error(`✖ 靜態檢查：${bad.length} 個問題\n` + bad.map(b => '  ' + b).join('\n')); process.exit(1); }
console.log(`✔ 靜態檢查（${js.length} 支程式）`);
