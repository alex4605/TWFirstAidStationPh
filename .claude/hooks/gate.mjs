/* Claude Code 的關卡（設定在 .claude/settings.json）。
   commit：git commit 之前跑檢查，沒過就擋下來。
   stop：  Claude 說「做完了」之前跑檢查，沒過就請它先修好；臨床內容有變動則提醒它要告訴使用者。
   離開代碼 2 ＝ 擋下，並把 stderr 的內容交給 Claude 看。 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), mode = process.argv[2];
let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { /* 沒有輸入就照一般情況檢查 */ }

const sh = (cmd, args) => spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', timeout: 100000 });
const block = msg => { console.error(msg); process.exit(2); };

if (mode === 'commit' && !/\bgit\b[^|;&]*\bcommit\b/.test(input.tool_input?.command || '')) process.exit(0);
if (mode === 'stop') {
  if (input.stop_hook_active) process.exit(0);            // 已經提醒過一次，不要無限迴圈
  const dirty = sh('git', ['status', '--porcelain', '--', 'js', 'css', 'index.html', 'vendor', 'tests', 'tools']).stdout;
  if (!dirty) process.exit(0);                            // 這一輪沒有動程式；已經提交的在 commit 那一關檢查過
}

const steps = [['node', ['tools/check.mjs']]];
if (!fs.existsSync(path.join(ROOT, 'node_modules/eslint'))) sh('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund']);
if (fs.existsSync(path.join(ROOT, 'node_modules/eslint'))) steps.push(['node', ['node_modules/eslint/bin/eslint.js', '.']]);
steps.push(['node', ['--test', '--test-reporter=dot', ...fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.test.mjs')).map(f => `tests/${f}`)]]);

for (const [cmd, args] of steps) {
  const r = sh(cmd, args);
  if (r.status !== 0) block(`檢查沒有過（${args[0]}），${mode === 'commit' ? '先不要提交' : '還沒有做完'}。修的是程式，不是把測試改鬆。\n`
    + (r.stdout + r.stderr).split('\n').map(l => l.slice(0, 300)).slice(0, 80).join('\n'));
}
if (mode === 'stop') {
  const r = sh('node', ['tools/clinical-lock.mjs']);
  if (r.status !== 0) block('程式檢查通過，但臨床內容有還沒審閱的變動。把下面這幾則的「改之前／改之後」列給使用者看，請他決定；不要自己執行 approve。\n' + r.stderr.slice(0, 4000));
}
