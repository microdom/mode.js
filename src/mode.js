/*!
 * Mode.js — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */
import { version } from './version.js'

function isArr(e) { return Array.isArray(e) }
// realm-free type checks: SVG, MathML and elements from another frame are elements too
const tag = e => Object.prototype.toString.call(e)
function isEl(e) { return e?.nodeType === 1 }
function isList(e) { return tag(e) === '[object NodeList]' }
function isColl(e) { return tag(e) === '[object HTMLCollection]' }
function isStr(e) { return typeof e === 'string' || e instanceof String }
function isHtml(e) { return e[0] === "<" && e[e.length - 1] === ">" }
// Atom protocol: any object exposing .get() and .sub() is a reactive source.
function isAtom(e) { return !!e && typeof e.get === 'function' && typeof e.sub === 'function' }
// only helpers where re-running means "set again" can be bound to an atom
const BINDABLE = ['text', 'html', 'value', 'css', 'attr', 'classes', 'clss']
// element -> { helper: unsubscribe } — re-binding a key releases the old subscription
const _µregs = new WeakMap()
function µ(el, fns) {
    const tr = (s) => s.replace(/^\s\s*/, '').replace(/\s\s*$/, '').replace(/[\r\n]+/g, ' ').replace(/>\s+</g, '><')
    const arr =  ( b , n=null) => n? n=='array'? Array.from(b) : Object[n](b) : Object.entries(b)
    const isSet = e => isList(e) || isArr(e)
    const set = () => isSet(_el) ? [..._el] : [_el]
    const one = () => isSet(_el) ? _el[0] : _el
    // a selection helper's result: an array, or null when nothing matched
    const pick = a => { _el = a.length ? a : null }
    let _el = el !== null ? getEl(el) : el
    // merge extension methods (µ._ext factory) into the dispatch table
    const ext = typeof µ._ext === 'function' ? µ._ext(_el) : {}
    const __ = Object.assign(Object.create(null), {
        html, text, value,
        insert, on, each, proceed, find,
        css, classes, clss, attr,
        prev, next, parents, childs, after, children,
        last, first, siblingsAll, siblings, filter, wrap,
    }, ext)
    if (!!fns) {
        const pending = []
        for (let [fn, p] of Object.entries(fns)) {
            fn = fn.replace(/_/g, '')
            if (_el && typeof __[fn] === 'function') {
                if (isAtom(p) && BINDABLE.includes(fn)) { bindAtom(fn, p); continue } // reactive source → granular binding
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
    function bindAtom(fn, a) {
        const els = set().filter(e => e && typeof e === 'object')
        if (!els.length) return
        const released = new Set()
        for (const el of els) {
            const prev = _µregs.get(el)?.[fn]
            if (prev && !released.has(prev)) { released.add(prev); prev() }
        }
        const off = fn === 'value' ? bindValue(a) : a.sub(v => {
            if (fn === 'text' || fn === 'html') return __[fn](String(v ?? ''))
            if (v == null) return // dict helpers (css/attr/clss…): null is not a valid command
            if (fn === 'attr') { v = { ...v }; for (const k in v) v[k] ??= undefined } // a bind can't read: null removes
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
        const els = set()
        const isCheck = el => el.type === 'checkbox' || el.type === 'radio'
        const off = a.sub(v => els.forEach(el => {
            if (isCheck(el)) { const b = !!v; if (el.checked !== b) el.checked = b }
            else { const s = v == null ? '' : String(v); if (el.value !== s) el.value = s }
        }))
        // a read-only source (no set) is one-way
        const onIn = e => a.set?.(isCheck(e.target) ? e.target.checked : e.target.value)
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
        } else if (isColl(e)) {
            return [...e] // live collections are snapshotted at the call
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
        if (p === null) return one()?.innerHTML ?? null
        p = numStr(p)
        if (!isStr(p)) return
        set().forEach(el => el.innerHTML = p)
    }
    function text(p) {
        if (p === null) return one()?.textContent ?? null
        p = numStr(p)
        if (!isStr(p)) return
        set().forEach(el => el.textContent = p)
    }
    // value: .value setter/getter (checkbox/radio → .checked with a boolean).
    function value(p) {
        const first = one()
        if (p === null) return (first?.type === 'checkbox' || first?.type === 'radio') ? first.checked : first?.value ?? null
        if (typeof p === 'boolean') {
            set().forEach(el => { if (el.type === 'checkbox' || el.type === 'radio') el.checked = p })
            return
        }
        p = numStr(p)
        if (!isStr(p)) return
        set().forEach(el => el.value = p)
    }
    function parseHTML(p) {
        const t = document.createElement('template')
        t.innerHTML = p.trim()
        const c = t.content
        return c.childElementCount === 1 ? c.firstElementChild : c
    }
    function insert(p) {
        // a node lives in one place: on a set, the first element receives it
        const h = one()
        if (!h) return
        // any DOM content: string, Node (element incl. SVG, text, fragment), or a list of nodes
        if (isStr(p)) { p = p.trim(); if (isHtml(p)) h.append(parseHTML(p)) }
        else if (isSet(p) || isColl(p)) h.append(...[...p]) // snapshot: nodes move, live lists shrink
        else if (p?.nodeType) h.appendChild(p)
    }
    function on(p) {
        const add = (e, fn, el = null) => {
            el = !!el ? el : _el
            isSet(el) ? el.forEach(l => l.addEventListener(e, fn, false)) :
                el.addEventListener(e, fn, false)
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
        set().forEach(p) // a snapshot: a callback that mutates a live list skips nothing
    }
    function proceed(p) {
        _el = p(_el)
    }
    // find never moves anything: matches are collected into an array
    function find(p) {
        if (!isSet(_el)) return void (_el = getEl([p, _el]))
        const all = p.at(0) == '/' && p.at(-1) == '/', s = all ? p.slice(1, -1) : p, found = []
        _el.forEach(el => all ? found.push(...el.querySelectorAll(s)) : found.push(el.querySelector(s) || []))
        pick(found.flat())
    }
    function css(p) {
        for (const [k, v] of Object.entries(p ?? {})) set().forEach(el => el.style[k] = v)
    }
    function classes(p) {
        const first = one()
        if (p === null) return first ? [...first.classList] : null
        for (const [k, v] of Object.entries(p)) {
            if (k === 'has')  return first?.classList.contains(v) ?? null
            if (k === 'list') return first ? [...first.classList] : null
            const apply = k === 'replace' ? el => el.classList.replace(v[0], v[1])
                : el => isArr(v) ? v.forEach(i => el.classList[k](i)) : el.classList[k](v)
            set().forEach(apply)
        }
    }
    function clss(p) { return classes(p) }
    function attr(p) {
        // writes iterate a snapshot of the set (live lists don't skip nodes); reads use the first
        const W = set()
        const first = W[0]
        const explicit = ['set','get','del','has','tog','list']
        // undefined removes; false removes too, except aria-*/data-* where "false" is a value;
        // anything else is written as a string (true → "true")
        const put = (e, k, v) => v === undefined || v === false && !/^(aria|data)-/.test(k) ? e.removeAttribute(k) : e.setAttribute(k, v)
        const bin = (s, v) => {
            switch (s) {
                case 'set':  W.forEach(e => put(e, arr(v)[0][0], arr(v)[0][1] ?? undefined)); break // no read here: null removes
                case 'get':  return first?.getAttribute(v) ?? null
                case 'del':  W.forEach(e => e.removeAttribute(v)); break
                case 'has':  return first?.hasAttribute(v) ?? null
                case 'tog':  W.forEach(e => e.toggleAttribute(v)); break // each by its own state
                case 'list': return first?.getAttributeNames() ?? null
            }
        }
        const reads = {}
        let hasRead = false
        for (const [k, v] of Object.entries(p ?? {})) {
            if (explicit.includes(k)) {
                const result = bin(k, v)
                if (result !== undefined) return result
            } else if (v === null) {
                reads[k] = first?.getAttribute(k) ?? null; hasRead = true
            } else {
                W.forEach(el => put(el, k, v))
            }
        }
        if (hasRead) return Object.keys(reads).length === 1 ? Object.values(reads)[0] : reads
    }
    // traversal: no result is null, always — the following keys are skipped
    function prev(p) {
        let n = isEl(_el) ? _el.previousElementSibling : null
        while (p && n && !n.matches(p)) n = n.previousElementSibling
        _el = n
    }
    function next(p) {
        let n = isEl(_el) ? _el.nextElementSibling : null
        while (p && n && !n.matches(p)) n = n.nextElementSibling
        _el = n
    }

    function parents(p) {
        const parents = []
        let el = isEl(_el) ? _el : null
        while ((el = el?.parentNode) && el.nodeType === 1) {
            if (!p || el.matches(p)) parents.push(el)
        }
        pick(parents)
    }

    function childs(p) {
        pick(isEl(_el) ? [..._el.childNodes].filter(e => isEl(e) && (!p || e.matches(p))) : [])
    }
    function after(p) {
        if (!isEl(_el)) return false
        _el.parentNode.insertBefore(p, _el.nextSibling);
    }
    function children(p) {
        pick(isEl(_el) ? [..._el.children].filter(c => !p || c.matches(p)) : [])
    }

    function last(p) {
        const a = isSet(_el) ? [..._el].filter(e => !isStr(p) || e.matches(p)) : []
        _el = a.at(-1) ?? null
    }
    function first(p) {
        _el = (isSet(_el) ? [..._el].find(e => !isStr(p) || e.matches(p)) : null) ?? null
    }
    function siblingsAll(p) {
        pick(isEl(_el) ? [..._el.parentNode.children].filter(c => !p || c.matches(p)) : [])
    }
    function siblings(p) {
        pick(isEl(_el) ? [..._el.parentNode.children].filter(c => c !== _el && (!p || c.matches(p))) : [])
    }
    function filter(p) {
        pick(isSet(_el) && p ? [..._el].filter(e => e.matches(p)) : [])
    }
    // the wrapper is cloned shallow, once per element; a fragment can't wrap anything
    function wrap(p) {
        if (!p?.nodeType || p.nodeType === 11) return
        set().forEach(e => {
            const w = p.cloneNode()
            e.parentNode.insertBefore(w, e)
            w.appendChild(e)
        })
    }
    return isArr(_el) && _el.length === 0 ? null : _el
}
//////// HELPERS
µ.version = version
µ.e = ( e , d=null , b = !0 )=> b? new CustomEvent( e, { detail: d, bubbles: b }):new Event(e)
µ.l = ( n , e , fn, o ) => n.addEventListener(e, fn, o)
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

    // timeout, abort and network errors all settle the promise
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
}
// µ is the only global; html is a named export (String.raw for tagged-template
// highlighting — µ itself takes plain strings).
const html = String.raw
// The window belongs to the first core on the page: never overwrite someone
// else's µ. The family's home is the reserved handle µdom. ES-module importers
// always get their own binding.
if (typeof window !== 'undefined') {
window.µ ??= µ
window.µdom ??= µ
}

export default µ
export { html }
export { µ }
