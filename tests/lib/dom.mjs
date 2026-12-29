/* 夠用就好的假 DOM。
   把寫進 innerHTML 的標籤用正規式掃一遍，做成可以查詢、可以點的假元素——
   只支援這個專案實際用到的選擇器：.class、#id、[data-x]、[data-x="v"]，以及它們的組合。 */

const VOID = new Set(['input', 'br', 'img', 'hr', 'link', 'meta']);
const TAG = /<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*\/?>/g;
const ATTR = /([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());

/** 選擇器只解析一次：同一批選擇器整班要比對幾十萬次。後代選擇器只看最後一段 */
const parsed = new Map();
function parseSel(sel) {
  let P = parsed.get(sel);
  if (!P) parsed.set(sel, P = sel.split(',').map(one => (one.trim().split(/\s+/).pop().match(/\.[\w-]+|#[\w-]+|\[[^\]]+\]|^[a-z]+\d?/gi) || []).map(p => {
    if (p[0] === '.' || p[0] === '#') return { k: p[0], v: p.slice(1) };
    if (p[0] === '[') { const [, a, v] = /^\[([\w-]+)(?:="?([^"\]]*)"?)?\]$/.exec(p); return { k: '[', a, v }; }
    return { k: 't', v: p.toLowerCase() };
  })));
  return P;
}
const hit = (el, p) => p.k === '.' ? el.classList.contains(p.v) : p.k === '#' ? el.id === p.v
  : p.k === '[' ? p.a in el.attrs && (p.v === undefined || el.attrs[p.a] === p.v) : el.tagName.toLowerCase() === p.v;
function matches(el, sel) {
  for (const parts of parseSel(sel)) if (parts.length && parts.every(p => hit(el, p))) return true;
  return false;
}

export function makeDom(onHtml) {
  const byId = new Map();

  function element(tag, attrs, root) {
    let html = '', text = '', kids = [], stale = false;
    const cls = new Set((attrs.class || '').split(/\s+/).filter(Boolean));
    const listeners = {};
    function parse() {
        stale = false; kids = [];
        const open = [];                                     // 還沒關上的標籤：新元素同時是它們每一個的後代
        for (const m of html.matchAll(TAG)) {
          const tag = m[2].toLowerCase();
          if (m[1]) {
            const at = open.findLastIndex(o => o.tag === tag);
            if (at >= 0) { const o = open[at]; o.el.setText(html.slice(o.from, m.index).replace(/<[^>]*>/g, '')); open.length = at; }
            continue;
          }
          const a = {};
          for (const x of m[3].matchAll(ATTR)) a[x[1]] = x[2] ?? x[3] ?? x[4] ?? '';
          const k = element(tag, a, el);
          if (a.id) byId.set(a.id, k);
          kids.push(k); open.forEach(o => o.el.adopt(k));
          if (!VOID.has(tag)) open.push({ tag, el: k, from: m.index + m[0].length });
        }
    }
    const all = () => { if (stale) parse(); return kids; };
    const el = {
      attrs, id: attrs.id || '', tagName: tag.toUpperCase(), type: attrs.type || '',
      dataset: Object.fromEntries(Object.entries(attrs).filter(([k]) => k.startsWith('data-'))
        .map(([k, v]) => [camel(k.slice(5)), v])),
      style: {}, children: [], hidden: 'hidden' in attrs, disabled: 'disabled' in attrs,
      checked: 'checked' in attrs, value: attrs.value || '', scrollTop: 0, scrollHeight: 0,
      clientWidth: 1280, clientHeight: 720, firstChild: { textContent: '' }, nextSibling: null, listeners,
      get parentNode() { return root || null; },
      get innerHTML() { return html; },
      set innerHTML(v) {
        html = String(v); onHtml(el.id, html);
        stale = true; if (html.includes(' id="')) parse();   // 有 id 的馬上建，其餘等到有人來查才建（快很多）
      },
      adopt: k => kids.push(k), setText: t => { text = t; },
      get textContent() { return text; },
      set textContent(v) { text = String(v); onHtml(el.id, text); },
      get className() { return [...cls].join(' '); },
      set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach(c => cls.add(c)); },
      classList: {
        add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)),
        contains: c => cls.has(c),
        toggle: (c, on) => { const v = on === undefined ? !cls.has(c) : !!on; v ? cls.add(c) : cls.delete(c); return v; },
      },
      querySelectorAll: s => all().filter(k => matches(k, s)),
      // 找不到就跟瀏覽器一樣回 null——「面板上沒有那顆按鈕」本身就是一種錯
      querySelector: s => all().find(k => matches(k, s)) || null,
      closest: s => (matches(el, s) ? el : null),
      contains: () => false,
      addEventListener: (t, f, cap) => { const k = cap === true ? `${t}·先` : t; (listeners[k] = listeners[k] || []).push(f); },   // 捕獲階段的另外記
      removeEventListener() {},
      setAttribute(k, v) { attrs[k] = String(v); }, getAttribute: k => (k in attrs ? attrs[k] : null),
      insertAdjacentHTML(_, h) { onHtml(el.id, h); },
      appendChild: c => c, insertBefore: c => c, scrollIntoView() {}, remove() {}, focus() {},
      getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 }),
      getContext: () => null,
    };
    return el;
  }

  const document = element('document', {}, null);
  Object.assign(document, {
    hidden: false, activeElement: null,
    documentElement: element('html', {}, null), body: element('body', {}, null),
    getElementById: id => byId.get(id) || null,
    createElement: t => element(t, {}, null), createElementNS: (_, t) => element(t, {}, null),
  });

  /** 把 index.html 的 <body> 灌進來：之後 getElementById 找得到的，就是頁面上真的有的 */
  function mount(bodyHtml) {
    const host = element('div', {}, null);
    host.innerHTML = bodyHtml;
    document.querySelectorAll = host.querySelectorAll;
    document.querySelector = host.querySelector;
    byId.get('expodots').children = byId.get('expodots').querySelectorAll('i');
  }

  /** 點一下：元素自己的 onclick，再依序交給上層的委派處理 */
  function click(el, containerId) {
    let halt = false;
    const ev = { target: el, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() { halt = true; } };
    const box = containerId && byId.get(containerId);
    ((box && box.listeners['click·先']) || []).forEach(f => f(ev)); if (halt) return;
    if (el.onclick) el.onclick(ev);
    ((box && box.listeners.click) || []).forEach(f => f(ev));
    (document.listeners.click || []).forEach(f => f(ev));
  }
  function change(el, containerId) {
    let halt = false;
    const ev = { target: el, preventDefault() {}, stopImmediatePropagation() { halt = true; } }, box = byId.get(containerId);
    ((box && box.listeners['change·先']) || []).forEach(f => f(ev)); if (halt) return;
    if (el.onchange) el.onchange(ev);
    ((box && box.listeners.change) || []).forEach(f => f(ev));
  }
  return { document, get: id => byId.get(id), mount, click, change };
}
