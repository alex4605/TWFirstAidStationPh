/* 在 Node 裡無頭執行整個遊戲（不需要瀏覽器，也不需要安裝任何套件）。
   做法：照 index.html 的 <script> 順序，把每個檔案放進同一個 vm context——
   跟瀏覽器一樣共用全域範圍，所以載入順序錯了、名稱打錯了，這裡就會直接炸開。
   這裡沒有 WebGL，因此走的是「無 3D」那條路，也就是舊裝置的玩家會走的那條。 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { makeDom } from './dom.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const read = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
export const scriptList = () =>
  [...read('index.html').matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);

/** 只想量某一個選項的作用時，先把附近的設施、外面的事和戰線進退關掉；那些在 world.test.mjs 測 */
export const CALM = 'Object.values(FACILITY).forEach(f=>{ f.fx={}; }); WORLD_EVENTS.length=0; for (const k in PUSH_N) PUSH_N[k]=PUSH_S[k]=0; netFx=()=>({});';

const compiled = new Map();
const scriptOf = f => {
  if (!compiled.has(f)) compiled.set(f, new vm.Script(read(f), { filename: f }));
  return compiled.get(f);
};

/** 載入遊戲。until：只載到哪個檔案為止（例如 'js/scenario.js'，只驗資料與編排時用） */
export function loadGame({ seed = 'TEST01', day, until, storage = {}, noThree = false } = {}) {
  const html = [];                      // 每一次寫進畫面的內容，之後檢查有沒有 undefined、${ 漏出來
  const dom = makeDom((id, h) => html.push([id, h]));
  dom.mount(read('index.html').split('<body>')[1]);
  html.length = 0;
  let now = 0, raf = null, mr = 1;
  const timers = [];
  const store = new Map(Object.entries(storage));
  const noop = () => {};
  const sandbox = {
    console: { log: noop, warn: noop, info: noop, error: noop },
    document: dom.document, navigator: { userAgent: 'node' },
    location: { hash: `#seed=${seed}${day ? '&day=' + day : ''}`, href: 'file:///index.html', reload: noop },
    history: { replaceState: noop },
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k),
    },
    performance: { now: () => now },
    requestAnimationFrame: cb => { raf = cb; return 1; }, cancelAnimationFrame: noop,
    setTimeout: (cb, ms = 0) => { timers.push({ at: now + ms, cb }); return timers.length; }, clearTimeout: noop,
    addEventListener: noop, removeEventListener: noop,
    matchMedia: () => ({ matches: false, addEventListener: noop }),
    innerWidth: 1600, innerHeight: 900, devicePixelRatio: 1, screen: { width: 1600, height: 900 },
  };
  sandbox.sessionStorage = sandbox.localStorage;      // 用同一份存：把 g.store 交給下一次 loadGame，就等於重新載入同一個分頁
  sandbox.window = sandbox.self = sandbox;
  vm.createContext(sandbox);
  // 畫面效果用的亂數也固定住，測試才能重跑出同一個結果
  sandbox.__rand = () => { mr = (mr * 16807) % 2147483647; return mr / 2147483647; };
  vm.runInContext('Math.random=__rand', sandbox);
  for (const f of scriptList()) {
    if (noThree && f.startsWith('vendor/')) continue;
    if (noThree && f.startsWith('js/scene')) {   // 瀏覽器會記一筆錯誤然後繼續載下一支
      try { scriptOf(f).runInContext(sandbox); } catch { /* 預期中的 ReferenceError: THREE */ }
      continue;
    }
    scriptOf(f).runInContext(sandbox);
    if (f === until) break;
  }
  if (!until) vm.runInContext('TROUBLE.strict=true', sandbox);      // 遊戲裡會接住錯誤、讓畫面繼續跑（js/guard.js）；測試要看得到，所以照樣往外丟
  const run = code => vm.runInContext(code, sandbox);
  /** 往前一個畫面 */
  const frame = (ms = 100) => {
    now += ms;
    for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= now) timers.splice(i, 1)[0].cb();
    const cb = raf; raf = null; if (cb) cb(now);
  };
  return { run, frame, html, store, dom };
}
