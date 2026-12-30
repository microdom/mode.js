/**
 * 2.4.0 — the whole phrase: A css variables, B on options and delegation, C before/remove/empty,
 * D htms, E the HTML seam, F µ.ax progress/abort/responseType, G after/before → null,
 * H cleanups (document container, core by fingerprint, tr, no console noise).
 * Environment: jsdom. The fingerprint tests load the built dist, like a real page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import µ, { html, htms } from '../src/mode.js'
import { atom } from '../src/atom.js'

const mk = h => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d }
const click = el => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
afterEach(() => { document.body.innerHTML = '' })

describe('A — css writes custom properties', () => {
  let d
  beforeEach(() => { d = mk('<p></p>').firstChild })
  it('a --key goes through setProperty; normal keys as before', () => {
    µ(d, { css: { '--gap': '4px', color: 'red' } })
    expect(d.style.getPropertyValue('--gap')).toBe('4px')
    expect(d.style.color).toBe('red')
  })
  it('null, undefined and "" remove a variable', () => {
    for (const v of [null, undefined, '']) {
      µ(d, { css: { '--gap': '4px' } }); expect(d.style.getPropertyValue('--gap')).toBe('4px')
      µ(d, { css: { '--gap': v } })
      expect(d.style.getPropertyValue('--gap')).toBe('')
    }
  })
  it('a number is written as is (no unit added)', () => {
    µ(d, { css: { '--n': 3 } }); expect(d.style.getPropertyValue('--n')).toBe('3')
  })
  it('fixed: css:{color:null} clears the property (style[k] = null, unchanged since 2.3.0)', () => {
    µ(d, { css: { color: 'red' } }); µ(d, { css: { color: null } })
    expect(d.style.color).toBe('')
  })
  it('on a set, every element', () => {
    const w = mk('<i></i><i></i>'); µ([...w.children], { css: { '--x': '1' } })
    expect([...w.children].map(e => e.style.getPropertyValue('--x'))).toEqual(['1', '1'])
  })
  it('bound to an atom: reactive theming', () => {
    const theme = atom({ '--bg': 'white', '--fg': 'black' })
    µ(d, { css: theme })
    expect(d.style.getPropertyValue('--bg')).toBe('white')
    theme.set({ '--bg': 'black', '--fg': 'white' })
    expect(d.style.getPropertyValue('--bg')).toBe('black')
    expect(d.style.getPropertyValue('--fg')).toBe('white')
  })
})

describe('B — on: options and delegation', () => {
  let host
  beforeEach(() => { host = mk('<ul><li class="it"><b>1</b></li><li class="it">2</li><li class="no">3</li></ul>').firstChild })

  it('sel: fn(e, el) with the matched element, also from a nested target', () => {
    const got = []
    µ(host, { on: { e: 'click', sel: '.it', fn: (e, el) => got.push([e.type, el.textContent]) } })
    click(host.querySelector('b')); click(host.children[1]); click(host.children[2])
    expect(got).toEqual([['click', '1'], ['click', '2']])
  })
  it('sel: the host itself never counts as a match, and matches outside the host do not either', () => {
    const outer = mk('<div class="it"><span class="it"><a>x</a></span></div>').firstChild
    const span = outer.firstChild, got = []
    µ(span, { on: { e: 'click', sel: '.it', fn: (e, el) => got.push(el) } })
    click(span.firstChild)
    expect(got).toEqual([])
  })
  it('sel: the event is not touched (no preventDefault, still bubbles)', () => {
    let seen = null, el = null
    document.body.addEventListener('click', e => { seen = e.defaultPrevented }, { once: true })
    µ(host, { on: { e: 'click', sel: '.it', fn: (e, m) => { el = m } } })
    click(host.children[0])
    expect(el).toBe(host.children[0])
    expect(seen).toBe(false)
  })
  it('sel survives re-rendering the children (one listener on the host)', () => {
    const got = []
    µ(host, { on: { e: 'click', sel: '.it', fn: (e, el) => got.push(el.textContent) } })
    host.innerHTML = '<li class="it">new</li>'
    click(host.firstChild)
    expect(got).toEqual(['new'])
  })
  it('signal: abort() removes the listener', () => {
    const ac = new AbortController(); let n = 0
    µ(host, { on: { e: 'click', fn: () => n++, signal: ac.signal } })
    click(host); ac.abort(); click(host)
    expect(n).toBe(1)
  })
  it('signal also removes a delegated listener', () => {
    const ac = new AbortController(); let n = 0
    µ(host, { on: { e: 'click', sel: '.it', fn: () => n++, signal: ac.signal } })
    click(host.children[1]); ac.abort(); click(host.children[1])
    expect(n).toBe(1)
  })
  it('once without sel: the browser once', () => {
    let n = 0
    µ(host, { on: { e: 'click', fn: () => n++, once: true } })
    click(host); click(host)
    expect(n).toBe(1)
  })
  it('once + sel: fn runs for the first matching event only, whatever child it hits', () => {
    const got = []
    µ(host, { on: { e: 'click', sel: '.it', once: true, fn: (e, el) => got.push(el.textContent) } })
    click(host.children[0]); click(host.children[1]); click(host.children[0])
    expect(got).toEqual(['1'])
  })
  it('once + sel: a non-matching event does not consume it', () => {
    const got = []
    µ(host, { on: { e: 'click', sel: '.it', once: true, fn: (e, el) => got.push(el.textContent) } })
    click(host.children[2]); click(host)              // neither matches
    click(host.children[1]); click(host.children[0])
    expect(got).toEqual(['2'])
  })
  it('once + sel on a set: once per host', () => {
    const a = mk('<b class="it">a</b><b class="it">b</b>'), b = mk('<b class="it">c</b>'); const got = []
    µ([a, b], { on: { e: 'click', sel: '.it', once: true, fn: (e, el) => got.push(el.textContent) } })
    click(a.children[0]); click(a.children[1]); click(b.children[0]); click(b.children[0])
    expect(got).toEqual(['a', 'c'])
  })
  it('passive and capture reach addEventListener', () => {
    const spy = vi.spyOn(host, 'addEventListener')
    const fn = () => {}
    µ(host, { on: { e: 'touchstart', fn, passive: true, capture: true } })
    expect(spy.mock.calls[0][2]).toMatchObject({ passive: true, capture: true })
  })
  it('capture: runs before a bubbling listener on a descendant', () => {
    const order = []
    host.children[0].addEventListener('click', () => order.push('child'))
    µ(host, { on: { e: 'click', fn: () => order.push('host'), capture: true } })
    click(host.children[0])
    expect(order).toEqual(['host', 'child'])
  })
  it('options also apply in the l/tg form', () => {
    const other = mk('<button></button>').firstChild; let n = 0
    µ(host, { on: { e: 'click', once: true, l: { fn: () => n++, tg: other } } })
    click(other); click(other)
    expect(n).toBe(1)
  })
  it('without new keys: same as 2.3.0 — the browser dedupes the same function', () => {
    let n = 0; const fn = () => n++
    µ(host, { on: { e: 'click', fn } }); µ(host, { on: { e: 'click', fn } })
    click(host)
    expect(n).toBe(1)
  })
  it('events array and entries array still work with options', () => {
    let n = 0
    µ(host, { on: [{ e: ['click', 'focus'], fn: () => n++ }] })
    click(host); host.dispatchEvent(new Event('focus'))
    expect(n).toBe(2)
  })
  it('on a set, each element gets its own delegated listener', () => {
    const a = mk('<p><i class="x">a</i></p><p><i class="x">b</i></p>'), got = []
    µ([...a.children], { on: { e: 'click', sel: '.x', fn: (e, el) => got.push(el.textContent) } })
    click(a.querySelectorAll('i')[1])
    expect(got).toEqual(['b'])
  })
})

describe('C — before, remove, empty (and after takes the same content as insert)', () => {
  let w, a
  beforeEach(() => { w = mk('<p id="a">A</p>'); a = w.firstChild })

  it('before/after: an HTML string, a Node, an array, a fragment', () => {
    µ(a, { before: '<i>1</i>' })
    µ(a, { after: document.createTextNode('t') })
    const b = document.createElement('b'), u = document.createElement('u')
    µ(a, { after: [b, u] })
    const f = document.createDocumentFragment(); f.append(document.createElement('s'))
    µ(a, { before: f })
    expect(w.innerHTML).toBe('<i>1</i><s></s><p id="a">A</p><b></b><u></u>t')
  })
  it('before/after on a set: the first element anchors', () => {
    const s = mk('<em>1</em><em>2</em>')
    µ([...s.children], { before: '<hr>' })
    expect(s.innerHTML).toBe('<hr><em>1</em><em>2</em>')
  })
  it('after keeps the reference element: the following keys apply to it', () => {
    µ(a, { after: '<i>n</i>', classes: { add: 'k' } })
    expect(a.className).toBe('k'); expect(w.querySelector('i').className).toBe('')
  })
  it('a string with text around the markup is not HTML (same rule as insert)', () => {
    µ(a, { after: 'a <i></i>' }); expect(w.children.length).toBe(1)
  })
  it('remove takes the element (and each of a set) out of the DOM; µ returns it', () => {
    const r = µ(a, { remove: 1 })
    expect(a.isConnected).toBe(false); expect(r).toBe(a)
    const s = mk('<i></i><i></i>'); µ([...s.children], { remove: 1 })
    expect(s.children.length).toBe(0)
  })
  it('empty clears the element (and each of a set)', () => {
    µ(a, { empty: 1 }); expect(a.childNodes.length).toBe(0)
    const s = mk('<i>1</i><i>2</i>'); µ([...s.children], { empty: true })
    expect([...s.children].map(e => e.textContent)).toEqual(['', ''])
  })
  it('only a truthy value runs: false, undefined, null, 0, "" do nothing', () => {
    for (const v of [false, undefined, null, 0, '']) {
      µ(a, { remove: v, empty: v })
      expect(a.isConnected).toBe(true); expect(a.textContent).toBe('A')
    }
    µ(a, { empty: true }); expect(a.textContent).toBe('')
    µ(a, { remove: 1 }); expect(a.isConnected).toBe(false)
  })
  it('remove releases the atom bindings on the element and its descendants', () => {
    a.innerHTML = '<span></span>'
    const t = atom('x'), c = atom({ '--k': '1' })
    const span = a.firstChild
    µ(span, { text: t }); µ(a, { css: c })
    µ(a, { remove: 1 })
    t.set('y'); c.set({ '--k': '2' })
    expect(span.textContent).toBe('x')
    expect(a.style.getPropertyValue('--k')).toBe('1')
  })
  it('empty releases the descendants, not the host', () => {
    a.innerHTML = '<span></span>'
    const kid = atom('k')
    µ(a.firstChild, { text: kid }); const span = a.firstChild
    const ha = atom({ 'data-h': 'h' }); µ(a, { attr: ha })
    µ(a, { empty: 1 })
    kid.set('k2'); expect(span.textContent).toBe('k')
    ha.set({ 'data-h': 'h2' }); expect(a.getAttribute('data-h')).toBe('h2')
  })
  it('a binding shared by a set is released with the LAST element, not the first', () => {
    const s = mk('<i></i><i></i>'), [x, y] = s.children, t = atom('1')
    µ([x, y], { text: t })
    µ(x, { remove: 1 }); t.set('2')
    expect(y.textContent).toBe('2')
    µ(y, { remove: 1 }); t.set('3')
    expect(y.textContent).toBe('2')
  })
  it('two-way value binding: remove also drops its input listeners', () => {
    const s = mk('<input>'), inp = s.firstChild, v = atom('a')
    µ(inp, { value: v }); µ(inp, { remove: 1 })
    inp.value = 'z'; inp.dispatchEvent(new Event('input'))
    expect(v.get()).toBe('a')
  })
  it('an extension that defines before/remove/empty still wins', () => {
    const prev = µ._ext, got = []
    µ._ext = el => ({ ...(prev ? prev(el) : {}), remove: p => { got.push(p) } })
    try { µ(a, { remove: 7 }) } finally { µ._ext = prev }
    expect(got).toEqual([7]); expect(a.isConnected).toBe(true)
  })
})

describe('D — htms escapes what is interpolated', () => {
  const evil = '<img src=x onerror=alert(1)>'
  it('literal parts stay HTML; interpolations are escaped', () => {
    expect(String(htms`<li class="a">${evil}</li>`)).toBe('<li class="a">&#60;img src=x onerror=alert(1)&#62;</li>')
    expect(String(htms`<b title="${'"x" & \'y\''}">`)).toBe('<b title="&#34;x&#34; &#38; &#39;y&#39;">')
  })
  it('a nested htms is not escaped twice', () => {
    expect(String(htms`<p>${htms`<i>${'<u>'}</i>`}</p>`)).toBe('<p><i>&#60;u&#62;</i></p>')
  })
  it('arrays: item by item, joined with nothing', () => {
    const items = ['Ana', 'Luis & Co']
    expect(String(htms`<ul>${items.map(i => htms`<li>${i}</li>`)}</ul>`)).toBe('<ul><li>Ana</li><li>Luis &#38; Co</li></ul>')
    expect(String(htms`${['<a>', ['<b>']]}`)).toBe('&#60;a&#62;&#60;b&#62;')
  })
  it('null/undefined → empty; 0 → "0"', () => {
    expect(String(htms`<p>${null}${undefined}${0}</p>`)).toBe('<p>0</p>')
  })
  it('enters µ wherever a string does: µ(), html, insert, before, after', () => {
    const w = mk('<p id="a"></p>'), a = w.firstChild
    expect(µ(htms`<em>${evil}</em>`).tagName).toBe('EM')
    µ(a, { html: htms`<b>${evil}</b>` }); expect(a.querySelector('img')).toBe(null); expect(a.textContent).toBe(evil)
    µ(a, { insert: htms`<i>${evil}</i>` }); expect(a.querySelector('i').textContent).toBe(evil)
    µ(a, { before: htms`<s>${evil}</s>`, after: htms`<u>${evil}</u>` })
    expect(w.querySelector('s').textContent).toBe(evil); expect(w.querySelector('u').textContent).toBe(evil)
    expect(w.querySelector('img')).toBe(null)
  })
  it('text: htms`…` shows the entities as they are', () => {
    const p = mk('<p></p>').firstChild
    µ(p, { text: htms`<b>${'<'}</b>` }); expect(p.textContent).toBe('<b>&#60;</b>')
  })
  it('µ.htms is the same tag (classic builds have no exports); html is still String.raw', () => {
    expect(typeof htms).toBe('function')
    expect(µ.htms).toBe(htms)
    expect(html`<p>${evil}</p>`).toBe(`<p>${evil}</p>`)
  })
  describe('the three limits (documented, not fixed): the data gets through', () => {
    it('an UNQUOTED attribute', () => {
      const a = µ(htms`<a href=${'x onmouseover=alert(1)'}>k</a>`)
      expect(a.hasAttribute('onmouseover')).toBe(true)
    })
    it('a URL', () => {
      const a = µ(htms`<a href="${'javascript:alert(1)'}">k</a>`)
      expect(a.getAttribute('href')).toBe('javascript:alert(1)')
    })
    it('inside a literal handler: the entity is decoded back into a quote', () => {
      const b = µ(htms`<b onclick="go('${"x');alert(1);('"}')">k</b>`)
      expect(b.getAttribute('onclick')).toBe("go('x');alert(1);('')")
    })
  })
})

describe('E — the HTML seam µ.hw', () => {
  let saved
  beforeEach(() => { saved = µ.hw })
  afterEach(() => { µ.hw = saved })

  it('html, the parser and insert/before/after all go through it', () => {
    const seen = []
    µ.hw = (el, v) => { seen.push(el.tagName ?? el.nodeName); return saved(el, v) }
    const w = mk('<p id="a"></p>'), a = w.firstChild
    µ(a, { html: '<b>1</b>' })
    µ('<i>2</i>')
    µ(a, { insert: '<u>3</u>', before: '<s>4</s>', after: '<em>5</em>' })
    expect(seen).toEqual(['P', 'TEMPLATE', 'TEMPLATE', 'TEMPLATE', 'TEMPLATE'])
    expect(w.innerHTML).toBe('<s>4</s><p id="a"><b>1</b><u>3</u></p><em>5</em>')
  })
  it('a replacement can change how it writes', () => {
    µ.hw = (el, v) => (el.innerHTML = String(v).replace(/<script.*?<\/script>/g, ''), true)
    const p = mk('<p></p>').firstChild
    µ(p, { html: '<b>ok</b><script>x</script>' })
    expect(p.innerHTML).toBe('<b>ok</b>')
  })
  it('a replacement can make µ accept a value that is not a string (a TrustedHTML stand-in)', () => {
    class Trusted { constructor(s) { this.s = s } toString() { return this.s } }
    µ.hw = (el, v) => v instanceof Trusted ? (el.innerHTML = v.s, true) : saved(el, v)
    const w = mk('<p id="a"></p>'), a = w.firstChild
    µ(a, { html: new Trusted('<b>1</b>') }); expect(a.innerHTML).toBe('<b>1</b>')
    expect(µ(new Trusted('<i>2</i>')).tagName).toBe('I')
    µ(a, { insert: new Trusted('<u>3</u>'), before: new Trusted('<s>4</s>'), after: new Trusted('<em>5</em>') })
    expect(w.innerHTML).toBe('<s>4</s><p id="a"><b>1</b><u>3</u></p><em>5</em>')
  })
  it('the default refuses what is not a string: same results as 2.3.0', () => {
    const p = mk('<p>k</p>').firstChild
    µ(p, { html: {} }); µ(p, { html: NaN }); expect(p.innerHTML).toBe('k')
    expect(µ({})).toBe(undefined); expect(µ(5)).toBe(undefined); expect(µ(undefined)).toBe(undefined)
  })
})

describe('F — µ.ax: progress, up, abort, responseType, credentials, body on rejection', () => {
  let last
  const stub = (over = {}) => vi.stubGlobal('XMLHttpRequest', class {
    constructor() { last = this; Object.assign(this, { status: 200, statusText: 'OK', responseText: '{"ok":true}', upload: { onprogress: null }, onprogress: null }, over) }
    open() {} setRequestHeader() {}
    send() { Promise.resolve().then(() => this.onload?.()) }
    abort() { this.status = 0; this.onabort?.() }
  })
  afterEach(() => vi.unstubAllGlobals())

  it('the promise carries xhr and abort() from the first moment', () => {
    stub(); const p = µ.ax({ url: '/x' })
    expect(p.xhr).toBe(last); expect(typeof p.abort).toBe('function'); expect(typeof p.then).toBe('function')
    return p
  })
  it('progress and up are attached only when passed', async () => {
    stub(); await µ.ax({ url: '/x' })
    expect(last.onprogress).toBe(null); expect(last.upload.onprogress).toBe(null)
    const g = () => {}, u = () => {}
    stub(); await µ.ax({ url: '/x', method: 'POST', progress: g, up: u })
    expect(last.onprogress).toBe(g); expect(last.upload.onprogress).toBe(u)
  })
  it('abort() rejects with status 0; a late abort() does nothing', async () => {
    vi.stubGlobal('XMLHttpRequest', class {
      constructor() { last = this; this.status = 0; this.upload = {} }
      open() {} setRequestHeader() {} send() {}
      abort() { this.onabort?.() }
    })
    const p = µ.ax({ url: '/x' }); p.abort()
    await expect(p).rejects.toMatchObject({ status: 0 })
    stub(); const q = µ.ax({ url: '/y' }); await q
    expect(() => q.abort()).not.toThrow()
  })
  it('without XMLHttpRequest: a rejected promise, not a sync throw', async () => {
    vi.stubGlobal('XMLHttpRequest', undefined)
    let p
    expect(() => { p = µ.ax({ url: '/x' }) }).not.toThrow()
    await expect(p).rejects.toBeInstanceOf(TypeError)
    expect(() => p.abort()).not.toThrow()
  })
  it('a rejection by status carries the body, parsed as on success', async () => {
    stub({ status: 422, statusText: 'Unprocessable', responseText: '{"field":"email"}' })
    await expect(µ.ax({ url: '/x' })).rejects.toMatchObject({ status: 422, error: 'Unprocessable', response: { field: 'email' } })
  })
  it('responseType: response is xhr.response and responseText is never read', async () => {
    const blob = { size: 3 }
    vi.stubGlobal('XMLHttpRequest', class {
      constructor() { last = this; this.status = 200; this.upload = {}; this.response = blob }
      get responseText() { throw new Error('InvalidStateError') }
      open() {} setRequestHeader() {}
      send() { Promise.resolve().then(() => this.onload?.()) }
    })
    const r = await µ.ax({ url: '/f', responseType: 'blob' })
    expect(last.responseType).toBe('blob'); expect(r.response).toBe(blob)
  })
  it('responseType "text" keeps the 2.3.0 path (JSON parsed when possible)', async () => {
    stub(); const r = await µ.ax({ url: '/x', responseType: 'text' })
    expect(r.response).toEqual({ ok: true }); expect(last.responseType).toBe(undefined)
  })
  it('credentials → withCredentials', async () => {
    stub(); await µ.ax({ url: '/x' }); expect(last.withCredentials).toBe(undefined)
    stub(); await µ.ax({ url: '/x', credentials: true }); expect(last.withCredentials).toBe(true)
  })
})

describe('G — after/before without an element to anchor on → null', () => {
  it('after/before on a non-element returns null and the following keys skip', () => {
    const w = mk('<p id="a"></p>'), a = w.firstChild
    const t = () => document.createTextNode('t') // proceed can leave a non-element in hand
    expect(µ(a, { proceed: t, after: '<i></i>' })).toBe(null)     // 2.3.0: false
    expect(µ(a, { proceed: t, before: '<i></i>', classes: { add: 'x' } })).toBe(null)
    expect(w.innerHTML).toBe('<p id="a"></p>')
  })
})

describe('H — cleanups', () => {
  it('[sel, document] as the container', () => {
    mk('<p class="q">1</p>')
    expect(µ(['.q', document]).textContent).toBe('1')
    expect(µ(['/.q/', document]).length).toBe(1)
  })
  it('a malformed array target: no console noise, still undefined', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(µ([1, 2])).toBe(undefined)
    expect(spy).not.toHaveBeenCalled(); spy.mockRestore()
  })
  it('selector normalization: trim + newline → space (unchanged)', () => {
    mk('<div class="a"><p class="b">x</p></div>')
    expect(µ('  .a\n.b  ').textContent).toBe('x')
  })

  describe('list and move pick the core by fingerprint between µdom and µ', () => {
    const read = f => readFileSync(`dist/${f}`, 'utf8')
    const load = f => (0, eval)(read(f))
    let saved
    beforeEach(() => { saved = { µ: window.µ, µdom: window.µdom, µatom: window.µatom }; for (const k in saved) delete window[k] })
    afterEach(() => { Object.assign(window, saved) })

    it('a foreign µdom does not hide a sane µ: list and move install on µ', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      window.µdom = { foreign: true }
      load('mode.min.js')                      // µdom taken: the core lands on µ only
      expect(window.µdom.foreign).toBe(true)
      load('atom.min.js'); load('list.min.js'); load('move.min.js')
      expect(warn).not.toHaveBeenCalled(); warn.mockRestore()
      const ext = window.µ._ext(document.body)
      expect(typeof ext.list).toBe('function'); expect(typeof ext.fadeIn).toBe('function')
    })
    it('a foreign function as µdom (no l/e/d) is skipped too', () => {
      window.µdom = function foreign() {}
      load('mode.min.js'); load('list.min.js')
      expect(window.µdom._ext).toBe(undefined)
      expect(typeof window.µ._ext(document.body).list).toBe('function')
    })
    it('nothing sane on the page: one warning, nothing installed', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      window.µ = { x: 1 }; window.µdom = { y: 1 }
      load('list.min.js')
      expect(warn).toHaveBeenCalledTimes(1); warn.mockRestore()
    })
    it('move fans out over a NodeList from another realm (an iframe)', () => {
      load('mode.min.js'); load('move.min.js')
      const f = document.createElement('iframe'); document.body.append(f)
      f.contentDocument.body.innerHTML = '<i></i><i></i>'
      const list = f.contentDocument.querySelectorAll('i')
      expect(NodeList.prototype.isPrototypeOf(list)).toBe(false) // really foreign
      expect(window.µ._ext(list).offset()).toEqual({ top: 0, left: 0 }) // read from the first element
    })
  })
})
