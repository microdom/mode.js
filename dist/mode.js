// src/version.js
var version = "2.4.0";

// src/mode.js
/*!
 * Mode.js — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */
function isArr(e) {
  return Array.isArray(e);
}
var tag = (e) => Object.prototype.toString.call(e);
function isEl(e) {
  return e?.nodeType === 1;
}
function isList(e) {
  return tag(e) === "[object NodeList]";
}
function isColl(e) {
  return tag(e) === "[object HTMLCollection]";
}
function isStr(e) {
  return typeof e === "string" || e instanceof String;
}
function isHtml(e) {
  return e[0] === "<" && e[e.length - 1] === ">";
}
var Htms = class extends String {
};
var esc = (v) => isArr(v) ? v.map(esc).join("") : v instanceof Htms ? v : String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
var htms = (s, ...v) => new Htms(String.raw(s, ...v.map(esc)));
function isAtom(e) {
  return !!e && typeof e.get === "function" && typeof e.sub === "function";
}
var BINDABLE = ["text", "html", "value", "css", "attr", "classes", "clss"];
var _\u00B5regs = /* @__PURE__ */ new WeakMap();
function \u00B5(el, fns) {
  const tr = (s) => s.trim().replace(/[\r\n]+/g, " ").replace(/>\s+</g, "><");
  const arr = (b, n = null) => n ? n == "array" ? Array.from(b) : Object[n](b) : Object.entries(b);
  const isSet = (e) => isList(e) || isArr(e);
  const set = () => isSet(_el) ? [..._el] : [_el];
  const one = () => isSet(_el) ? _el[0] : _el;
  const pick = (a) => {
    _el = a.length ? a : null;
  };
  let _el = el !== null ? getEl(el) : el;
  const ext = typeof \u00B5._ext === "function" ? \u00B5._ext(_el) : {};
  const __ = Object.assign(/* @__PURE__ */ Object.create(null), {
    html: html2,
    text,
    value,
    insert,
    on,
    each,
    proceed,
    find,
    css,
    classes,
    clss,
    attr,
    prev,
    next,
    parents,
    childs,
    after,
    before,
    children,
    remove,
    empty,
    last,
    first,
    siblingsAll,
    siblings,
    filter,
    wrap
  }, ext);
  if (!!fns) {
    const pending = [];
    for (let [fn, p] of Object.entries(fns)) {
      fn = fn.replace(/_/g, "");
      if (_el && typeof __[fn] === "function") {
        if (isAtom(p) && BINDABLE.includes(fn)) {
          bindAtom(fn, p);
          continue;
        }
        if (p === "get") p = null;
        const result = __[fn](p);
        if (result !== void 0) {
          if (typeof result?.then === "function") pending.push(result);
          else return result;
        }
      }
    }
    if (pending.length) return pending.length === 1 ? pending[0] : Promise.all(pending);
  }
  function bindAtom(fn, a) {
    const els = set().filter((e) => e && typeof e === "object");
    if (!els.length) return;
    const released = /* @__PURE__ */ new Set();
    for (const el2 of els) {
      const prev2 = _\u00B5regs.get(el2)?.[fn];
      if (prev2 && !released.has(prev2)) {
        released.add(prev2);
        prev2();
      }
    }
    const sub = fn === "value" ? bindValue(a) : a.sub((v) => {
      if (fn === "text" || fn === "html") return __[fn](String(v ?? ""));
      if (v == null) return;
      if (fn === "attr") {
        v = { ...v };
        for (const k in v) v[k] ??= void 0;
      }
      __[fn](v);
    });
    const off = () => sub();
    off.n = els.length;
    for (const el2 of els) {
      const reg = _\u00B5regs.get(el2) || {};
      reg[fn] = off;
      _\u00B5regs.set(el2, reg);
    }
  }
  function bindValue(a) {
    const els = set();
    const isCheck = (el2) => el2.type === "checkbox" || el2.type === "radio";
    const off = a.sub((v) => els.forEach((el2) => {
      if (isCheck(el2)) {
        const b = !!v;
        if (el2.checked !== b) el2.checked = b;
      } else {
        const s = v == null ? "" : String(v);
        if (el2.value !== s) el2.value = s;
      }
    }));
    const onIn = (e) => a.set?.(isCheck(e.target) ? e.target.checked : e.target.value);
    els.forEach((el2) => {
      el2.addEventListener("input", onIn);
      el2.addEventListener("change", onIn);
    });
    return () => {
      off();
      els.forEach((el2) => {
        el2.removeEventListener("input", onIn);
        el2.removeEventListener("change", onIn);
      });
    };
  }
  function getEl(e) {
    const sel = (s, c) => s.at(0) == "/" && s.at(-1) == "/" ? c.querySelectorAll(s.replace(/^\/|\/$/g, "")) : c.querySelector(s);
    if (isEl(e) || isList(e)) {
      return e;
    } else if (isColl(e)) {
      return [...e];
    } else if (isArr(e)) {
      let s, c;
      if (isStr(e[1])) {
        c = document.querySelector(e[1]);
      } else if (isEl(e[1]) || e[1]?.nodeType === 9) {
        c = e[1];
      }
      if (isStr(e[0])) {
        s = e[0];
        return sel(s, c);
      }
      if (isEl(e[0])) {
        return e;
      }
    } else if (isStr(e)) {
      const s = e.trim();
      if (isHtml(s)) return parseHTML(s);
      return sel(tr(e), document);
    }
    return parseHTML(e);
  }
  function numStr(p) {
    if (typeof p === "number") return Number.isFinite(p) ? String(p) : void 0;
    if (typeof p === "bigint") return String(p);
    return p;
  }
  function html2(p) {
    if (p === null) return one()?.innerHTML ?? null;
    p = numStr(p);
    set().forEach((el2) => \u00B5.hw(el2, p));
  }
  function text(p) {
    if (p === null) return one()?.textContent ?? null;
    p = numStr(p);
    if (!isStr(p)) return;
    set().forEach((el2) => el2.textContent = p);
  }
  function value(p) {
    const first2 = one();
    if (p === null) return first2?.type === "checkbox" || first2?.type === "radio" ? first2.checked : first2?.value ?? null;
    if (typeof p === "boolean") {
      set().forEach((el2) => {
        if (el2.type === "checkbox" || el2.type === "radio") el2.checked = p;
      });
      return;
    }
    p = numStr(p);
    if (!isStr(p)) return;
    set().forEach((el2) => el2.value = p);
  }
  function parseHTML(p) {
    const t = document.createElement("template");
    if (!\u00B5.hw(t, p)) return;
    const c = t.content;
    return c.childElementCount === 1 ? c.firstElementChild : c;
  }
  function node(p) {
    if (isStr(p)) return isHtml(p = p.trim()) ? parseHTML(p) : void 0;
    if (isSet(p) || isColl(p)) {
      const f = document.createDocumentFragment();
      f.append(...[...p]);
      return f;
    }
    return p?.nodeType ? p : parseHTML(p);
  }
  function insert(p) {
    const h = one(), n = h && node(p);
    if (n) h.append(n);
  }
  function adj(p, a) {
    const h = one();
    if (!isEl(h)) return null;
    const n = node(p);
    if (n) h.parentNode.insertBefore(n, a ? h.nextSibling : h);
  }
  function after(p) {
    return adj(p, 1);
  }
  function before(p) {
    return adj(p);
  }
  function cut(p, r) {
    if (p) set().forEach((e) => {
      for (const n of r ? [e, ...e.querySelectorAll("*")] : e.querySelectorAll("*")) {
        const g = _\u00B5regs.get(n);
        _\u00B5regs.delete(n);
        for (const k in g) --g[k].n || g[k]();
      }
      r ? e.remove() : e.replaceChildren();
    });
  }
  function remove(p) {
    cut(p, 1);
  }
  function empty(p) {
    cut(p);
  }
  function on(p) {
    const del = (fn, h, o) => function w(e) {
      const m = e.target.closest?.(o.sel);
      if (m && m !== h && h.contains(m)) {
        o.once && h.removeEventListener(e.type, w, o);
        fn(e, m);
      }
    };
    const add = (e, fn, el2, o) => {
      if (fn) (isSet(el2 ||= _el) ? [...el2] : [el2]).forEach((h) => h.addEventListener(e, o.sel ? del(fn, h, o) : fn, o.sel ? { ...o, once: false } : o));
    };
    const on2 = (o) => {
      if (o.e)
        isArr(o.e) ? o.e.forEach((n) => add(n, o.fn, 0, o)) : add(o.e, o.fn, 0, o);
      if (o.l) {
        isArr(o.l) ? o.l.forEach((n) => add(o.e, n.fn, n.tg, o)) : add(o.e, o.l.fn, o.l.tg, o);
      }
    };
    isArr(p) ? p.forEach((e) => on2(e)) : on2(p);
  }
  function each(p) {
    set().forEach(p);
  }
  function proceed(p) {
    _el = p(_el);
  }
  function find(p) {
    if (!isSet(_el)) return void (_el = getEl([p, _el]));
    const all = p.at(0) == "/" && p.at(-1) == "/", s = all ? p.slice(1, -1) : p, found = [];
    _el.forEach((el2) => all ? found.push(...el2.querySelectorAll(s)) : found.push(el2.querySelector(s) || []));
    pick(found.flat());
  }
  function css(p) {
    for (const [k, v] of Object.entries(p ?? {})) set().forEach((el2) => /^--/.test(k) ? el2.style.setProperty(k, v ?? "") : el2.style[k] = v);
  }
  function classes(p) {
    const first2 = one();
    if (p === null) return first2 ? [...first2.classList] : null;
    for (const [k, v] of Object.entries(p)) {
      if (k === "has") return first2?.classList.contains(v) ?? null;
      if (k === "list") return first2 ? [...first2.classList] : null;
      const apply = k === "replace" ? (el2) => el2.classList.replace(v[0], v[1]) : (el2) => isArr(v) ? v.forEach((i) => el2.classList[k](i)) : el2.classList[k](v);
      set().forEach(apply);
    }
  }
  function clss(p) {
    return classes(p);
  }
  function attr(p) {
    const W = set();
    const first2 = W[0];
    const explicit = ["set", "get", "del", "has", "tog", "list"];
    const put = (e, k, v) => v === void 0 || v === false && !/^(aria|data)-/.test(k) ? e.removeAttribute(k) : e.setAttribute(k, v);
    const bin = (s, v) => {
      switch (s) {
        case "set":
          W.forEach((e) => put(e, arr(v)[0][0], arr(v)[0][1] ?? void 0));
          break;
        // no read here: null removes
        case "get":
          return first2?.getAttribute(v) ?? null;
        case "del":
          W.forEach((e) => e.removeAttribute(v));
          break;
        case "has":
          return first2?.hasAttribute(v) ?? null;
        case "tog":
          W.forEach((e) => e.toggleAttribute(v));
          break;
        // each by its own state
        case "list":
          return first2?.getAttributeNames() ?? null;
      }
    };
    const reads = {};
    let hasRead = false;
    for (const [k, v] of Object.entries(p ?? {})) {
      if (explicit.includes(k)) {
        const result = bin(k, v);
        if (result !== void 0) return result;
      } else if (v === null) {
        reads[k] = first2?.getAttribute(k) ?? null;
        hasRead = true;
      } else {
        W.forEach((el2) => put(el2, k, v));
      }
    }
    if (hasRead) return Object.keys(reads).length === 1 ? Object.values(reads)[0] : reads;
  }
  function prev(p) {
    let n = isEl(_el) ? _el.previousElementSibling : null;
    while (p && n && !n.matches(p)) n = n.previousElementSibling;
    _el = n;
  }
  function next(p) {
    let n = isEl(_el) ? _el.nextElementSibling : null;
    while (p && n && !n.matches(p)) n = n.nextElementSibling;
    _el = n;
  }
  function parents(p) {
    const parents2 = [];
    let el2 = isEl(_el) ? _el : null;
    while ((el2 = el2?.parentNode) && el2.nodeType === 1) {
      if (!p || el2.matches(p)) parents2.push(el2);
    }
    pick(parents2);
  }
  function childs(p) {
    pick(isEl(_el) ? [..._el.childNodes].filter((e) => isEl(e) && (!p || e.matches(p))) : []);
  }
  function children(p) {
    pick(isEl(_el) ? [..._el.children].filter((c) => !p || c.matches(p)) : []);
  }
  function last(p) {
    const a = isSet(_el) ? [..._el].filter((e) => !isStr(p) || e.matches(p)) : [];
    _el = a.at(-1) ?? null;
  }
  function first(p) {
    _el = (isSet(_el) ? [..._el].find((e) => !isStr(p) || e.matches(p)) : null) ?? null;
  }
  function siblingsAll(p) {
    pick(isEl(_el) ? [..._el.parentNode.children].filter((c) => !p || c.matches(p)) : []);
  }
  function siblings(p) {
    pick(isEl(_el) ? [..._el.parentNode.children].filter((c) => c !== _el && (!p || c.matches(p))) : []);
  }
  function filter(p) {
    pick(isSet(_el) && p ? [..._el].filter((e) => e.matches(p)) : []);
  }
  function wrap(p) {
    if (!p?.nodeType || p.nodeType === 11) return;
    set().forEach((e) => {
      const w = p.cloneNode();
      e.parentNode.insertBefore(w, e);
      w.appendChild(e);
    });
  }
  return isArr(_el) && _el.length === 0 ? null : _el;
}
\u00B5.version = version;
\u00B5.htms = htms;
\u00B5.hw = (el, v) => isStr(v) && (el.innerHTML = v, true);
\u00B5.e = (e, d = null, b = true) => b ? new CustomEvent(e, { detail: d, bubbles: b }) : new Event(e);
\u00B5.l = (n, e, fn, o) => n.addEventListener(e, fn, o);
\u00B5.d = (e, n = null) => n ? n.dispatchEvent(e) : null;
\u00B5.t = (e, o = null) => (e.preventDefault(), e.stopPropagation(), o) ? \u00B5(e.target.closest(o)) : e.target;
\u00B5.a = (b, t = null) => t ? t == "array" ? Array.from(b) : Object[t](b) : Object.entries(b);
\u00B5.ar = \u00B5.a;
\u00B5.ax = (options) => {
  let xhr;
  const p = new Promise((resolve, reject) => {
    xhr = new XMLHttpRequest();
    const method = options.method ? options.method.toUpperCase() : "GET";
    let url = options.url || "";
    const isGet = method === "GET";
    const headers = options.headers || {};
    if (isGet && options.data) {
      const queryString = new URLSearchParams(options.data).toString();
      url += (url.includes("?") ? "&" : "?") + queryString;
    }
    xhr.open(method, url, true);
    for (let key in headers) {
      xhr.setRequestHeader(key, headers[key]);
    }
    if (!headers["Content-Type"] && !(options.data instanceof FormData) && method !== "GET") {
      xhr.setRequestHeader("Content-Type", "application/json");
    }
    if (options.timeout) {
      xhr.timeout = options.timeout;
    }
    const { responseType: rt, credentials, progress, up } = options;
    const raw = rt && rt !== "text";
    if (raw) xhr.responseType = rt;
    if (credentials) xhr.withCredentials = true;
    if (progress) xhr.onprogress = progress;
    if (up) xhr.upload.onprogress = up;
    xhr.onload = () => {
      const isSuccess = xhr.status >= 200 && xhr.status < 300;
      let response = raw ? xhr.response : xhr.responseText;
      if (!raw) try {
        response = JSON.parse(response);
      } catch (e) {
      }
      if (isSuccess) {
        resolve({ response, status: xhr.status, xhr });
      } else {
        reject({ error: xhr.statusText, status: xhr.status, xhr, response });
      }
    };
    xhr.onerror = xhr.ontimeout = xhr.onabort = () => {
      reject({ error: xhr.statusText, status: xhr.status, xhr });
    };
    let payload = null;
    if (!isGet && options.data) {
      if (options.data instanceof FormData) {
        payload = options.data;
      } else {
        payload = JSON.stringify(options.data);
      }
    }
    xhr.send(payload);
  });
  return Object.assign(p, { xhr, abort: () => xhr?.abort() });
};
var html = String.raw;
if (typeof window !== "undefined") {
  window.\u00B5 ??= \u00B5;
  window.\u00B5dom ??= \u00B5;
}
var mode_default = \u00B5;
export {
  mode_default as default,
  html,
  htms,
  \u00B5
};
