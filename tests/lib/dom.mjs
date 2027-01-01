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

  /* 一班會生出幾十萬個元素：方法放在共用的類別上，不要每個元素各生一份 */
  class ClassList {
    constructor(c) { this.set = new Set(c ? c.split(/\s+/).filter(Boolean) : []); }
    add(...c) { c.forEach(x => this.set.add(x)); }
    remove(...c) { c.forEach(x => this.set.delete(x)); }
    contains(c) { return this.set.has(c); }
    toggle(c, on) { const v = on === undefined ? !this.set.has(c) : !!on; v ? this.set.add(c) : this.set.delete(c); return v; }
  }
  const BOX = { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
  class El {
    #html = ''; #text = ''; #kids = []; #stale = false; #raw = null; #data = null; #root; #cls = null; #own = null;      // raw：還沒有人讀過的文字（[整段, 從, 到]）
    constructor(tag, attrs, root) {
      this.#root = root || null; this.attrs = attrs; this.id = attrs.id || ''; this.tagName = tag.toUpperCase(); this.type = attrs.type || '';
      this.hidden = 'hidden' in attrs; this.disabled = 'disabled' in attrs; this.checked = 'checked' in attrs; this.value = attrs.value || '';
      this.scrollTop = 0; this.scrollHeight = 0; this.clientWidth = 1280; this.clientHeight = 720; this.nextSibling = null;
    }
    /* 大部分的元素從頭到尾沒有人碰：這些等到有人用才生（一班少生幾十萬個空物件） */
    #lazy(k, v) { const o = this.#own ||= {}; return k in o ? o[k] : (o[k] = v()); }
    get classList() { return this.#cls ||= new ClassList(this.attrs.class); }
    get style() { return this.#lazy('style', () => ({})); }
    get children() { return this.#lazy('children', () => []); }
    set children(v) { (this.#own ||= {}).children = v; }
    get listeners() { return this.#lazy('listeners', () => ({})); }
    get firstChild() { return this.#lazy('firstChild', () => ({ textContent: '' })); }
    click() {}                                             // 程式自己去按的（選檔案）
    querySelectorAll(s) { return this.#all().filter(k => matches(k, s)); }
    querySelector(s) { return this.#all().find(k => matches(k, s)) || null; }      // 找不到就跟瀏覽器一樣回 null——「面板上沒有那顆按鈕」本身就是一種錯
    #parse() {
      const html = this.#html; this.#stale = false; this.#kids = [];
      const open = [];                                       // 還沒關上的標籤：新元素同時是它們每一個的後代
      for (const m of html.matchAll(TAG)) {
        const tag = m[2].toLowerCase();
        if (m[1]) {
          const at = open.findLastIndex(o => o.tag === tag);
          if (at >= 0) { const o = open[at]; o.el.#raw = [html, o.from, m.index]; open.length = at; }
          continue;
        }
        const a = {};
        if (m[3]) for (const x of m[3].matchAll(ATTR)) a[x[1]] = x[2] ?? x[3] ?? x[4] ?? '';
        const k = new El(tag, a, this);
        if (a.id) byId.set(a.id, k);
        this.#kids.push(k); for (const o of open) o.el.#kids.push(k);
        if (!VOID.has(tag)) open.push({ tag, el: k, from: m.index + m[0].length });
      }
    }
    #all() { if (this.#stale) this.#parse(); return this.#kids; }
    get dataset() { if (!this.#data) { const d = this.#data = {}, A = this.attrs; for (const k in A) if (k.startsWith('data-')) d[camel(k.slice(5))] = A[k]; } return this.#data; }
    get parentNode() { return this.#root; }
    get innerHTML() { return this.#html; }
    set innerHTML(v) {
      this.#html = String(v); onHtml(this.id, this.#html);
      this.#stale = true; if (this.#html.includes(' id="')) this.#parse();      // 有 id 的馬上建，其餘等到有人來查才建（快很多）
    }
    get textContent() { const r = this.#raw; if (r) { this.#text = r[0].slice(r[1], r[2]).replace(/<[^>]*>/g, ''); this.#raw = null; } return this.#text; }
    set textContent(v) { this.#raw = null; this.#text = String(v); onHtml(this.id, this.#text); }
    get className() { return [...this.classList.set].join(' '); }
    set className(v) { const c = this.classList.set; c.clear(); String(v).split(/\s+/).filter(Boolean).forEach(x => c.add(x)); }
    closest(s) { return matches(this, s) ? this : null; }
    contains() { return false; }
    addEventListener(t, f, cap) { const k = cap === true ? `${t}·先` : t, L = this.listeners; (L[k] = L[k] || []).push(f); }      // 捕獲階段的另外記
    removeEventListener() {}
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    insertAdjacentHTML(_, h) { onHtml(this.id, h); }
    appendChild(c) { return c; }
    insertBefore(c) { return c; }
    scrollIntoView() {}
    remove() {}
    focus() {}
    getBoundingClientRect() { return { ...BOX }; }
    getContext() { return null; }
  }
  const element = (tag, attrs, root) => new El(tag, attrs, root);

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
    document.querySelectorAll = s => host.querySelectorAll(s);      // 有些程式把方法拿下來單獨用
    document.querySelector = s => host.querySelector(s);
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
