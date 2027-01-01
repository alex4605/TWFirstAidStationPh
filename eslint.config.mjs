/* 只開「會變成 bug」的規則，不管排版風格。
   遊戲的 js/ 是一般 <script>，共用一個全域範圍；所以先把每個檔案最外層宣告的名稱收集起來，
   no-undef 才分得出「別的檔案宣告的」和「根本不存在的」。 */
import * as espree from 'espree';
import { read, scriptList } from './tests/lib/game.mjs';

const names = {};
const bind = p => {
  if (p.type === 'Identifier') names[p.name] = 'readonly';
  else if (p.type === 'ObjectPattern') p.properties.forEach(x => bind(x.value || x.argument));
  else if (p.type === 'ArrayPattern') p.elements.forEach(x => x && bind(x));
  else if (p.type === 'AssignmentPattern') bind(p.left);
};
for (const f of scriptList().filter(f => f.startsWith('js/')))
  for (const n of espree.parse(read(f), { ecmaVersion: 2022, sourceType: 'script' }).body) {
    if (n.type === 'VariableDeclaration') n.declarations.forEach(d => { bind(d.id); if (n.kind === 'let') names[d.id.name] = 'writable'; });
    else if (n.type === 'FunctionDeclaration' || n.type === 'ClassDeclaration') bind(n.id);
  }

const browser = Object.fromEntries(['window', 'document', 'location', 'history', 'navigator', 'localStorage', 'sessionStorage', 'performance',
  'requestAnimationFrame', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'addEventListener', 'matchMedia',
  'innerWidth', 'innerHeight', 'devicePixelRatio', 'screen', 'console', 'THREE', 'AudioContext', 'ResizeObserver', 'getComputedStyle',
  'visualViewport', 'URL', 'Blob', 'Image'].map(n => [n, 'readonly']));
const node = Object.fromEntries(['process', 'console', 'URL', 'setTimeout'].map(n => [n, 'readonly']));

const rules = {
  'no-undef': 'error', 'no-template-curly-in-string': 'error', 'no-const-assign': 'error', 'no-func-assign': 'error',
  'no-dupe-keys': 'error', 'no-dupe-args': 'error', 'no-dupe-else-if': 'error', 'no-duplicate-case': 'error',
  'no-unreachable': 'error', 'no-self-assign': 'error', 'no-self-compare': 'error', 'use-isnan': 'error', 'valid-typeof': 'error',
  'no-fallthrough': 'error', 'no-unsafe-negation': 'error', 'no-unsafe-finally': 'error', 'no-sparse-arrays': 'error',
  'no-compare-neg-zero': 'error', 'no-loss-of-precision': 'error', 'no-unused-expressions': ['error', { allowShortCircuit: true, allowTernary: true }],
  'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error', 'no-script-url': 'error', 'no-debugger': 'error',
  'no-constant-condition': 'error', 'no-constant-binary-expression': 'error', 'no-cond-assign': ['error', 'except-parens'], 'for-direction': 'error', 'no-redeclare': ['error', { builtinGlobals: false }],
  'no-unsafe-optional-chaining': 'error', 'no-ex-assign': 'error', 'no-global-assign': 'error', 'no-setter-return': 'error', 'getter-return': 'error', 'no-invalid-regexp': 'error',
  'no-misleading-character-class': 'error', 'no-empty-character-class': 'error', 'no-irregular-whitespace': ['error', { skipStrings: true, skipTemplates: true, skipComments: true, skipRegExps: true }],
  'no-useless-backreference': 'error', 'no-obj-calls': 'error', 'no-shadow-restricted-names': 'error', 'no-delete-var': 'error', 'no-octal': 'error', 'no-empty-pattern': 'error', 'no-unused-labels': 'error',
};
export default [
  { ignores: ['vendor/**', 'node_modules/**'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  { files: ['js/**/*.js'], languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: { ...browser, ...names } },
    rules: { ...rules, 'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none' }] } },
  { files: ['tests/**/*.mjs', 'tools/**/*.mjs', '*.mjs'], languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: node },
    rules: { ...rules, 'no-template-curly-in-string': 'off', 'no-unused-vars': 'error' } },
  // 這支的程式有一部分是送進瀏覽器頁面裡執行的，看得到遊戲的全域名稱
  { files: ['tests/e2e/*.mjs'], languageOptions: { globals: { ...browser, ...names } }, rules: { 'no-global-assign': 'off' } },
];
