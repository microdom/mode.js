// src/mode.js
/*!
 * Mode.js — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */
function isArr(e2) {
  return Array.isArray(e2);
}
function isEl(e2) {
  return e2 instanceof HTMLElement;
}
function isList(e2) {
  return NodeList.prototype.isPrototypeOf(e2);
}
function isStr(e2) {
  return typeof e2 === "string" || e2 instanceof String;
}
function isHtml(e2) {
  return e2[0] === "<" && e2[e2.length - 1] === ">";
}
function isAtom(e2) {
  return !!e2 && typeof e2.get === "function" && typeof e2.sub === "function";
}
var _\u00B5regs = /* @__PURE__ */ new WeakMap();
function \u00B5(el, fns) {
  const tr = (s) => s.replace(/^\s\s*/, "").replace(/\s\s*$/, "").replace(/(\r\n|\n|\r)/gm, "").replace(/>\s+</g, "><");
  const arr = (b, n = null) => n ? n == "array" ? Array.from(b) : Object[n](b) : Object.entries(b);
  function el_(s) {
    s.forEach((e2) => e2.setAttribute(`_modekey`, "1"));
    _el = getEl(`/[_modekey]/`);
    _el.forEach((e2) => e2.removeAttribute(`_modekey`));
  }
  let _el = el !== null ? getEl(el) : el;
  const ext = typeof \u00B5._ext === "function" ? \u00B5._ext(_el) : {};
  const __ = {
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
    children,
    last,
    first,
    siblingsAll,
    siblings,
    filter,
    wrap,
    ...ext
  };
  if (!!fns) {
    const pending = [];
    for (let [fn, p] of Object.entries(fns)) {
      fn = fn.replace(/_/g, "");
      if (_el && typeof __[fn] === "function") {
        if (isAtom(p)) {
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
    const els = (isList(_el) || isArr(_el) ? [..._el] : [_el]).filter((e2) => e2 && typeof e2 === "object");
    if (!els.length) return;
    const released = /* @__PURE__ */ new Set();
    for (const el2 of els) {
      const prev2 = _\u00B5regs.get(el2)?.[fn];
      if (prev2 && !released.has(prev2)) {
        released.add(prev2);
        prev2();
      }
    }
    const off = fn === "value" ? bindValue(a) : a.sub((v) => {
      if (fn === "text" || fn === "html") return __[fn](String(v ?? ""));
      if (v == null) return;
      __[fn](v);
    });
    for (const el2 of els) {
      const reg = _\u00B5regs.get(el2) || {};
      reg[fn] = off;
      _\u00B5regs.set(el2, reg);
    }
  }
  function bindValue(a) {
    const els = isList(_el) || isArr(_el) ? [..._el] : [_el];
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
    const onIn = (e2) => a.set(isCheck(e2.target) ? e2.target.checked : e2.target.value);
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
  function getEl(e2) {
    const sel = (s, c) => s.at(0) == "/" && s.at(-1) == "/" ? c.querySelectorAll(s.replace(/^\/|\/$/g, "")) : c.querySelector(s);
    if (isEl(e2) || isList(e2)) {
      return e2;
    } else if (isArr(e2)) {
      let s, c;
      if (isStr(e2[1])) {
        c = document.querySelector(e2[1]);
      } else if (isEl(e2[1])) {
        c = e2[1];
      }
      if (isStr(e2[0])) {
        s = e2[0];
        return sel(s, c);
      }
      if (isEl(e2[0])) {
        return e2;
      }
      return console.error("Array error");
    } else if (isStr(e2)) {
      const s = e2.trim();
      if (isHtml(s)) return parseHTML(s);
      return sel(tr(e2), document);
    }
  }
  function numStr(p) {
    if (typeof p === "number") return Number.isFinite(p) ? String(p) : void 0;
    if (typeof p === "bigint") return String(p);
    return p;
  }
  function html2(p) {
    const first2 = isList(_el) || isArr(_el) ? _el[0] : _el;
    if (p === null) return first2?.innerHTML ?? null;
    p = numStr(p);
    if (!isStr(p)) return;
    isList(_el) || isArr(_el) ? _el.forEach((el2) => el2.innerHTML = p) : _el.innerHTML = p;
  }
  function text(p) {
    const first2 = isList(_el) || isArr(_el) ? _el[0] : _el;
    if (p === null) return first2?.textContent ?? null;
    p = numStr(p);
    if (!isStr(p)) return;
    isList(_el) || isArr(_el) ? _el.forEach((el2) => el2.textContent = p) : _el.textContent = p;
  }
  function value(p) {
    const first2 = isList(_el) || isArr(_el) ? _el[0] : _el;
    if (p === null) return first2?.type === "checkbox" || first2?.type === "radio" ? first2.checked : first2?.value ?? null;
    if (typeof p === "boolean") {
      const ap = (el2) => {
        if (el2.type === "checkbox" || el2.type === "radio") el2.checked = p;
      };
      isList(_el) || isArr(_el) ? _el.forEach(ap) : ap(_el);
      return;
    }
    p = numStr(p);
    if (!isStr(p)) return;
    isList(_el) || isArr(_el) ? _el.forEach((el2) => el2.value = p) : _el.value = p;
  }
  function parseHTML(p) {
    const t = document.createElement("template");
    t.innerHTML = p.trim();
    const c = t.content;
    return c.childElementCount === 1 ? c.firstElementChild : c;
  }
  function insert(p) {
    const h = isList(_el) || isArr(_el) ? _el[0] : _el;
    if (!h) return;
    if (isStr(p)) {
      if (isHtml(p)) h.append(parseHTML(p));
    } else if (isArr(p) || isList(p)) h.append(...[...p]);
    else if (p instanceof Node) h.appendChild(p);
  }
  function on(p) {
    const add = (e2, fn, el2 = null) => {
      el2 = !!el2 ? el2 : _el;
      isList(el2) || isArr(el2) ? el2.forEach((l) => l.addEventListener(e2, fn, false)) : el2.addEventListener(e2, fn, false);
    };
    const ctm = (c, t, fn) => {
      _el.addEventListener(e, fn, false);
    };
    const on2 = (o) => {
      if (o.e)
        isArr(o.e) ? o.e.forEach((n) => add(n, o.fn)) : add(o.e, o.fn);
      if (o.l) {
        isArr(o.l) ? o.l.forEach((n) => add(o.e, n.fn, n.tg)) : add(o.e, o.l.fn, o.l.tg);
      }
    };
    isArr(p) ? p.forEach((e2) => on2(e2)) : on2(p);
  }
  function each(p) {
    isList(_el) || isArr(_el) ? _el.forEach(p) : p(_el);
  }
  function proceed(p) {
    _el = p(_el);
  }
  function find(p) {
    const xel = (s, c) => s.at(0) == "/" && s.at(-1) == "/" ? c.querySelectorAll(s.replace(/^\/|\/$/g, "")) : c.querySelector(s);
    let n, found = document.createElement("div");
    isList(_el) || isArr(_el) ? _el.forEach((el2) => {
      n = xel(p, el2);
      if (n != null) found.append(n);
    }) : _el = getEl([p, _el]);
    if (found.childNodes.length > 0) _el = found.childNodes;
  }
  function css(p) {
    const add = (s, v) => {
      isList(_el) || isArr(_el) ? _el.forEach((el2) => el2.style[s] = v) : _el.style[s] = v;
    };
    Object.keys(p).map((k) => add(k, p[k]));
  }
  function classes(p) {
    const first2 = isList(_el) || isArr(_el) ? _el[0] : _el;
    if (p === null) return [...first2.classList];
    for (const [k, v] of Object.entries(p)) {
      if (k === "has") return first2.classList.contains(v);
      if (k === "list") return [...first2.classList];
      const apply = (el2) => isArr(v) ? v.forEach((i) => el2.classList[k](i)) : el2.classList[k](v);
      isList(_el) || isArr(_el) ? _el.forEach(apply) : apply(_el);
    }
  }
  function clss(p) {
    return classes(p);
  }
  function attr(p) {
    const W = isList(_el) || isArr(_el) ? [..._el] : [_el];
    const first2 = W[0];
    const explicit = ["set", "get", "del", "has", "tog", "list"];
    const bin = (s, v) => {
      switch (s) {
        case "set":
          W.forEach((e2) => e2.setAttribute(arr(v)[0][0], arr(v)[0][1]));
          break;
        case "get":
          return first2.getAttribute(v);
        case "del":
          W.forEach((e2) => e2.removeAttribute(v));
          break;
        case "has":
          return first2.hasAttribute(v);
        case "tog":
          W.forEach((e2) => e2.toggleAttribute(v));
          break;
        // each by its own state
        case "list":
          return first2.getAttributeNames();
      }
    };
    const reads = {};
    let hasRead = false;
    for (const [k, v] of Object.entries(p)) {
      if (explicit.includes(k)) {
        const result = bin(k, v);
        if (result !== void 0) return result;
      } else if (v === null) {
        reads[k] = first2.getAttribute(k);
        hasRead = true;
      } else {
        isList(_el) || isArr(_el) ? _el.forEach((el2) => el2.setAttribute(k, v)) : _el.setAttribute(k, v);
      }
    }
    if (hasRead) return Object.keys(reads).length === 1 ? Object.values(reads)[0] : reads;
  }
  function prev(p) {
    if (isList(_el)) return false;
    if (p) {
      let prev2 = _el.previousElementSibling;
      while (prev2 && !prev2.matches(p)) prev2 = prev2.previousElementSibling;
      _el = prev2;
    } else {
      _el = _el.previousElementSibling;
    }
  }
  function next(p) {
    if (isList(_el)) return false;
    if (p) {
      let next2 = _el.nextElementSibling;
      while (next2 && !next2.matches(p)) next2 = next2.nextElementSibling;
      _el = next2;
    } else {
      _el = _el.nextElementSibling;
    }
  }
  function parents(p) {
    if (!isEl(_el)) return false;
    const parents2 = [];
    let el2 = _el;
    while ((el2 = el2.parentNode) && el2 !== document) {
      if (!p || el2.matches(p)) parents2.push(el2);
    }
    _el = parents2;
  }
  function childs(p) {
    if (!isEl(_el)) return false;
    let el2 = [];
    for (const e2 of _el.childNodes) {
      if (isEl(e2) && (!p || e2.matches(p))) el2.push(e2);
    }
    el_(el2);
  }
  function after(p) {
    if (!isEl(_el)) return false;
    _el.parentNode.insertBefore(p, _el.nextSibling);
  }
  function children(p) {
    if (!isEl(_el)) return false;
    const el2 = [..._el.children].filter((child) => p ? child.matches(p) : child);
    el_(el2);
  }
  function last(p) {
    if (!isList(_el) && !isArr(_el)) return null;
    let child;
    if (isStr(p)) _el.forEach((e2) => {
      if (e2.matches(p)) child = e2;
    });
    else _el.forEach((e2) => child = e2);
    _el = child;
  }
  function first(p) {
    if (!isList(_el) && !isArr(_el)) return null;
    if (!isStr(p)) return _el = _el[0] ?? null;
    for (const el2 of _el) {
      if (el2.matches(p)) return _el = el2;
    }
    return _el = null;
  }
  function siblingsAll(p) {
    if (!isEl(_el)) return false;
    const el2 = [..._el.parentNode.children].filter((child) => p ? child.matches(p) : child);
    el_(el2);
  }
  function siblings(p) {
    if (!isEl(_el)) return false;
    const el2 = [..._el.parentNode.children].filter((child) => p ? child.matches(p) && child !== _el : child !== _el);
    el_(el2);
  }
  function filter(p) {
    if (!isList(_el) || !p) return false;
    const el2 = [..._el].filter((item) => item.matches(p));
    el_(el2);
  }
  function wrap(p) {
    const add = (e2, w) => {
      e2.parentElement.insertBefore(w, e2);
      w.appendChild(e2);
    };
    isList(_el) || isArr(_el) ? _el.forEach((e2) => add(e2, p.cloneNode())) : add(_el, p.cloneNode());
  }
  return isArr(_el) && _el.length === 0 ? null : _el;
}
\u00B5.e = (e2, d = null, b = true) => b ? new CustomEvent(e2, { detail: d, bubbles: b }) : new Event(e2);
\u00B5.l = (n, e2, fn, o) => n.addEventListener(e2, fn, o);
\u00B5.d = (e2, n = null) => n ? n.dispatchEvent(e2) : null;
\u00B5.t = (e2, o = null) => (e2.preventDefault(), e2.stopPropagation(), o) ? \u00B5(e2.target.closest(o)) : e2.target;
\u00B5.a = (b, t = null) => t ? t == "array" ? Array.from(b) : Object[t](b) : Object.entries(b);
\u00B5.ar = \u00B5.a;
\u00B5.ax = (options) => {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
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
    xhr.onload = () => {
      const isSuccess = xhr.status >= 200 && xhr.status < 300;
      let response = xhr.responseText;
      try {
        response = JSON.parse(response);
      } catch (e2) {
      }
      if (isSuccess) {
        resolve({ response, status: xhr.status, xhr });
      } else {
        reject({ error: xhr.statusText, status: xhr.status, xhr });
      }
    };
    xhr.onerror = () => {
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
};
var html = String.raw;
if (typeof window !== "undefined") {
  window.\u00B5 = \u00B5;
}
var mode_default = \u00B5;
export {
  mode_default as default,
  html,
  \u00B5
};
