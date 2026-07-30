/*!
 * Mode.js — Microdom Mode
 * MIT License
 * Copyright (c) 2025 Silvio Corigliano
 * https://github.com/microdom/mode.js
 * https://microdom.dev/mode
 */

function isArr(e) { return Array.isArray(e) }
function isEl(e) { return e instanceof HTMLElement /* || e.nodeType  */ }
function isList(e) { return NodeList.prototype.isPrototypeOf(e) }
function isStr(e) { return typeof e === 'string' || e instanceof String }
function isColl(e) { return HTMLCollection.prototype.isPrototypeOf(e) }
function isHtml(e) { return e[0] === "<" && e[e.length - 1] === ">" }
// Atom protocol: any object exposing .get() and .sub() is a reactive source.
function isAtom(e) { return !!e && typeof e.get === 'function' && typeof e.sub === 'function' }
// Binding registry: element -> { helperKey: unsubscribe }. A WeakMap keeps it
// GC-safe (no expando properties; entries die with their elements) and the
// registry is shared across every element of a bound set, so re-binding a key
// through ANY element of a previous set releases the old subscription.
const _µregs = new WeakMap()
function µ(el, fns) {
    const tr = (s) => s.replace(/^\s\s*/, '').replace(/\s\s*$/, '').replace(/(\r\n|\n|\r)/gm, "").replace(/>\s+</g, '><')
    const arr =  ( b , n=null) => n? n=='array'? Array.from(b) : Object[n](b) : Object.entries(b)
    function el_(s) {
        s.forEach(e => e.setAttribute(`_modekey`, "1"))
        _el = getEl(`/[_modekey]/`)
        _el.forEach(e => e.removeAttribute(`_modekey`))
    }
    let _el = el !== null ? getEl(el) : el
    // Merge extension methods (e.g. the Mode Move installer registered on µ._ext)
    // into the dispatch table. Extensions receive _el via factory closure.
    const ext = typeof µ._ext === 'function' ? µ._ext(_el) : {}
    const __ = {
        html, text, value,
        insert, on, each, proceed, find,
        css, classes, clss, attr,
        prev, next, parents, childs, after, children,
        last, first, siblingsAll, siblings, filter, wrap,
        ...ext
    }
    if (!!fns) {
        const pending = []
        for (let [fn, p] of Object.entries(fns)) {
            fn = fn.replace(/_/g, '')
            if (_el && typeof __[fn] === 'function') {
                if (isAtom(p)) { bindAtom(fn, p); continue } // reactive source → granular binding
                if (p === 'get') p = null
                const result = __[fn](p)
                if (result !== undefined) {
                    if (typeof result?.then === 'function') pending.push(result)
                    else return result
                }
            }
        }
        if (pending.length) return pending.length === 1 ? pending[0] : Promise.all(pending)
    }
    // Reactive binding: subscribes the helper to the atom and registers the
    // cleanup on EVERY element of the set (WeakMap registry). Re-binding the
    // same key on any of those elements releases the previous subscription
    // first (no leaks, no double writers).
    function bindAtom(fn, a) {
        const els = (isList(_el) || isArr(_el) ? [..._el] : [_el]).filter(e => e && typeof e === 'object')
        if (!els.length) return
        const released = new Set()
        for (const el of els) {
            const prev = _µregs.get(el)?.[fn]
            if (prev && !released.has(prev)) { released.add(prev); prev() }
        }
        const off = fn === 'value' ? bindValue(a) : a.sub(v => {
            if (fn === 'text' || fn === 'html') return __[fn](String(v ?? ''))
            if (v == null) return // dict helpers (css/attr/clss…): null is not a valid command
            __[fn](v)
        })
        for (const el of els) {
            const reg = _µregs.get(el) || {}
            reg[fn] = off
            _µregs.set(el, reg)
        }
    }
    // value 2-way: atom → control and control → atom (input/change).
    function bindValue(a) {
        const els = isList(_el) || isArr(_el) ? [..._el] : [_el]
        const isCheck = el => el.type === 'checkbox' || el.type === 'radio'
        const off = a.sub(v => els.forEach(el => {
            if (isCheck(el)) { const b = !!v; if (el.checked !== b) el.checked = b }
            else { const s = v == null ? '' : String(v); if (el.value !== s) el.value = s }
        }))
        const onIn = e => a.set(isCheck(e.target) ? e.target.checked : e.target.value)
        els.forEach(el => { el.addEventListener('input', onIn); el.addEventListener('change', onIn) })
        return () => {
            off()
            els.forEach(el => { el.removeEventListener('input', onIn); el.removeEventListener('change', onIn) })
        }
    }
    function getEl(e) {
        const sel = (s, c) => s.at(0) == '/' && s.at(-1) == '/' ? c.querySelectorAll(s.replace(/^\/|\/$/g, '')) : c.querySelector(s)
        if (isEl(e) || isList(e)) {
            return e
        } else if (isArr(e)) {
            let s, c
            if (isStr(e[1])) {
                c = document.querySelector(e[1])
            } else if (isEl(e[1])) {
                c = e[1]
            }
            if (isStr(e[0])) {
                s = e[0]
                return sel(s, c)
            }
            if (isEl(e[0])) {
                return e
            }
            return console.error('Array error')
        } else if (isStr(e)) {
            const s = e.trim()
            // HTML strings reach the parser raw (only trimmed) so <pre>/<textarea>
            // whitespace is preserved; selector strings still get normalized by tr().
            if (isHtml(s)) return parseHTML(s)
            return sel(tr(e), document)
        }
    }
// Helpers
    // Numeric coercion: finite numbers and bigints pass as strings; NaN and
    // ±Infinity are ignored; everything else passes through unchanged.
    function numStr(p) {
        if (typeof p === 'number') return Number.isFinite(p) ? String(p) : undefined
        if (typeof p === 'bigint') return String(p)
        return p
    }
    function html(p) {
        const first = isList(_el) || isArr(_el) ? _el[0] : _el
        if (p === null) return first?.innerHTML ?? null
        p = numStr(p)
        if (!isStr(p)) return
        isList(_el) || isArr(_el) ? _el.forEach(el => el.innerHTML = p) : _el.innerHTML = p
    }
    function text(p) {
        const first = isList(_el) || isArr(_el) ? _el[0] : _el
        if (p === null) return first?.textContent ?? null
        p = numStr(p)
        if (!isStr(p)) return
        isList(_el) || isArr(_el) ? _el.forEach(el => el.textContent = p) : _el.textContent = p
    }
    // value: .value setter/getter (checkbox/radio → .checked with a boolean).
    function value(p) {
        const first = isList(_el) || isArr(_el) ? _el[0] : _el
        if (p === null) return (first?.type === 'checkbox' || first?.type === 'radio') ? first.checked : first?.value ?? null
        if (typeof p === 'boolean') {
            const ap = el => { if (el.type === 'checkbox' || el.type === 'radio') el.checked = p }
            isList(_el) || isArr(_el) ? _el.forEach(ap) : ap(_el)
            return
        }
        p = numStr(p)
        if (!isStr(p)) return
        isList(_el) || isArr(_el) ? _el.forEach(el => el.value = p) : _el.value = p
    }
    function parseHTML(p) {
        const t = document.createElement('template')
        t.innerHTML = p.trim()
        const c = t.content
        return c.childElementCount === 1 ? c.firstElementChild : c
    }
    function insert(p) {
        if (isHtml(p)) _el.append(parseHTML(p))
        else if (isEl(p)) _el.appendChild(p)
    }
    function on(p) {
        const add = (e, fn, el = null) => {
            el = !!el ? el : _el
            isList(el) || isArr(el) ? el.forEach(l => l.addEventListener(e, fn, false)) :
                el.addEventListener(e, fn, false)
        }
        const ctm = (c, t, fn) => {
            _el.addEventListener(e, fn, false)
        }
        const on = (o) => {
            if (o.e)
                isArr(o.e) ? o.e.forEach(n => add(n, o.fn)) : add(o.e, o.fn)
            if (o.l) {
                isArr(o.l) ? o.l.forEach(n => add(o.e, n.fn, n.tg)) : add(o.e, o.l.fn, o.l.tg)
            }
        }
        isArr(p) ? p.forEach(e => on(e)) : on(p)
    }

    function each(p) {
        isList(_el) || isArr(_el) ? _el.forEach(p) : p(_el)
    }
    function proceed(p) {
        _el = p(_el)
    }
    function find(p) {
        const xel = (s, c) => s.at(0) == '/' && s.at(-1) == '/' ? c.querySelectorAll(s.replace(/^\/|\/$/g, '')) : c.querySelector(s)
        let n, found = document.createElement('div')
        isList(_el) || isArr(_el) ? _el.forEach(el => {
            n = xel(p, el)
            if (n != null) found.append(n)
        }) : _el = getEl([p, _el])
        if (found.childNodes.length > 0) _el = found.childNodes
    }
    function css(p) {
        const add = (s, v) => {
            isList(_el) || isArr(_el) ? _el.forEach(el => el.style[s] = v) : _el.style[s] = v
        }
        Object.keys(p).map((k) => add(k, p[k]))
    }
    function classes(p) {
        const first = isList(_el) || isArr(_el) ? _el[0] : _el
        if (p === null) return [...first.classList]
        for (const [k, v] of Object.entries(p)) {
            if (k === 'has')  return first.classList.contains(v)
            if (k === 'list') return [...first.classList]
            const apply = el => isArr(v) ? v.forEach(i => el.classList[k](i)) : el.classList[k](v)
            isList(_el) || isArr(_el) ? _el.forEach(apply) : apply(_el)
        }
    }
    function clss(p) { return classes(p) }
    function attr(p) {
        const first = isList(_el) || isArr(_el) ? _el[0] : _el
        const explicit = ['set','get','del','has','tog','list']
        const bin = (el, s, v) => {
            switch (s) {
                case 'set':  el.setAttribute(arr(v)[0][0], arr(v)[0][1]); break
                case 'get':  return el.getAttribute(v)
                case 'del':  el.removeAttribute(v); break
                case 'has':  return el.hasAttribute(v)
                case 'tog':  el.toggleAttribute(v); break
                case 'list': return el.getAttributeNames()
            }
        }
        const reads = {}
        let hasRead = false
        for (const [k, v] of Object.entries(p)) {
            if (explicit.includes(k)) {
                const result = bin(first, k, v)
                if (result !== undefined) return result
            } else if (v === null) {
                reads[k] = first.getAttribute(k); hasRead = true
            } else {
                isList(_el) || isArr(_el) ? _el.forEach(el => el.setAttribute(k, v)) : _el.setAttribute(k, v)
            }
        }
        if (hasRead) return Object.keys(reads).length === 1 ? Object.values(reads)[0] : reads
    }
    function prev(p) {
        if (isList(_el)) return false
        if (p) {
            let prev = _el.previousElementSibling
            while (prev && !prev.matches(p)) prev = prev.previousElementSibling
            _el = prev
        } else {
            _el = _el.previousElementSibling
        }
    }
    function next(p) {
        if (isList(_el)) return false
        if (p) {
            let next = _el.nextElementSibling
            while (next && !next.matches(p)) next = next.nextElementSibling
            _el = next;
        } else {
            _el = _el.nextElementSibling
        }
    }

    function parents(p) {
        if (!isEl(_el)) return false
        const parents = []
        el = _el
        while ((el = el.parentNode) && el !== document) {
            if (!p || el.matches(p)) parents.push(el)
        }
        _el = parents
    }

    function childs(p) {
        if (!isEl(_el)) return false
        let el = []
        for (const e of _el.childNodes) {
            if (isEl(e) && (!p || e.matches(p))) el.push(e)
        }
        el_(el)
    }
    function after(p) {
        if (!isEl(_el)) return false
        _el.parentNode.insertBefore(p, _el.nextSibling);
    }
    function children(p) {
        if (!isEl(_el)) return false
        el = [..._el.children].filter((child) => p ? child.matches(p) : child)
        el_(el)
    }

    function last(p) {
        if (!isList(_el) && !isArr(_el)) return null
        let child
        if (isStr(p)) _el.forEach(e => { if (e.matches(p)) child = e })
        else _el.forEach(e => child = e)
        _el = child
    }

   function first(p) {
        if (!isList(_el) && !isArr(_el)) return null;

        if (!isStr(p)) return (_el = _el[0] ?? null);

        for (const el of _el) {
            if (el.matches(p)) return (_el = el);
        }
        return (_el = null);
    }
    function siblingsAll(p) {
        if (!isEl(_el)) return false
        el = [..._el.parentNode.children].filter((child) => p ? child.matches(p) : child)
        el_(el)
    }
    function siblings(p) {
        if (!isEl(_el)) return false
        el = [..._el.parentNode.children].filter((child) => p ? child.matches(p) && child !== _el : child !== _el)
        el_(el)
    }
    function filter(p) {
        if (!isList(_el) || !p) return false
        el = [..._el].filter((item) => item.matches(p))
        el_(el)
    }
    function wrap(p) {
        const add = (e, w) => {
            e.parentElement.insertBefore(w, e)
            w.appendChild(e)
        }
        (isList(_el) || isArr(_el)) ? _el.forEach(e => add(e, p.cloneNode())) : add(_el, p.cloneNode())
    }
    return isArr(_el) && _el.length === 0 ? null : _el
}
//////// HELPERS
µ.e = ( e , d=null , b = !0 )=> b? new CustomEvent( e, { detail: d, bubbles: b }):new Event(e)
µ.l = ( n , e , fn) => n.addEventListener(e,(fn))
µ.d =  ( e, n=null  )=> n ? n.dispatchEvent(e) : null
µ.t = ( e, o=null) =>  ( e.preventDefault(), e.stopPropagation(), o)? µ(e.target.closest(o)): e.target
µ.a = ( b , t=null) => t? t=='array'? Array.from(b) : Object[t](b) : Object.entries(b)
// t= Object types ( keys, values)
µ.ar =µ.a
µ.ax = ( options ) =>{
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const method = options.method ? options.method.toUpperCase() : 'GET';
    let url = options.url || '';
    const isGet = method === 'GET';
    const headers = options.headers || {};
    if (isGet && options.data) {
      const queryString = new URLSearchParams(options.data).toString();
      url += (url.includes('?') ? '&' : '?') + queryString;
    }

    xhr.open(method, url, true);
    for (let key in headers) {
      xhr.setRequestHeader(key, headers[key]);
    }
    if (!headers['Content-Type'] && !(options.data instanceof FormData) && method !== 'GET') {
      xhr.setRequestHeader('Content-Type', 'application/json');
    }

    if (options.timeout) {
      xhr.timeout = options.timeout;
    }

    xhr.onload = () => {
      const isSuccess = xhr.status >= 200 && xhr.status < 300;
      let response = xhr.responseText;

      try {
        response = JSON.parse(response);
      } catch (e) { /* Not JSON */ }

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
}
// µ is the only global; html is a named export (String.raw for tagged-template
// highlighting — µ itself takes plain strings).
const html = String.raw
if (typeof window !== 'undefined') {
window.µ = µ
}

export default µ
export { html }
export { µ }
