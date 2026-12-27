/**
 * 2.3.0 — the sand sweep, core. The core audit's probes (dev/cleanroom/core-audit,
 * REPORT.md) turned into assertions, one block per finding. Environment: jsdom.
 * Layout-, focus- and timing-dependent findings are also smoke-tested in Chrome
 * (see the release notes); here they are asserted through what jsdom can see.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import µ from '../src/mode.js'
import { atom } from '../src/atom.js'

const SVG = 'http://www.w3.org/2000/svg'
const mk = h => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d }
afterEach(() => { document.body.innerHTML = '' })

describe('A1 — find on a set never moves nodes', () => {
  it('collects matches; the document keeps them', () => {
    const d = mk('<ul><li><b>1</b></li><li><b>2</b></li></ul>')
    const r = µ(['/li/', d], { find: 'b' })
    expect(d.innerHTML).toBe('<ul><li><b>1</b></li><li><b>2</b></li></ul>')
    expect(Array.isArray(r) && r.map(e => e.textContent)).toEqual(['1', '2'])
    expect(r.every(e => document.contains(e))).toBe(true)
  })
  it('/sel/ on a set collects every match (no "[object NodeList]" text nodes)', () => {
    const d = mk('<p><i>a</i><i>b</i></p><p><i>c</i></p>')
    const r = µ(['/p/', d], { find: '/i/' })
    expect(r.map(e => e.textContent)).toEqual(['a', 'b', 'c'])
    expect(d.querySelectorAll('i')).toHaveLength(3)
  })
  it('no match on a set is null, like on a single element', () => {
    const d = mk('<p></p><p></p>')
    expect(µ(['/p/', d], { find: 'b' })).toBe(null)
    expect(µ(d.firstChild, { find: 'b' })).toBe(null)
  })
  it('following keys act on the collected matches', () => {
    const d = mk('<p><i></i></p><p><i></i></p>')
    µ(['/p/', d], { find: 'i', classes: { add: 'k' } })
    expect(d.querySelectorAll('i.k')).toHaveLength(2)
  })
})

describe('A3 — insert trims an HTML string before deciding', () => {
  it('template-literal markup with surrounding whitespace is inserted', () => {
    const d = mk('')
    µ(d, { insert: `\n  <li>x</li>\n` })
    µ(d, { insert: ' <b>y</b>' })
    expect(d.innerHTML).toBe('<li>x</li><b>y</b>')
  })
  it('text before or after the markup is still not HTML (documented rule)', () => {
    const d = mk('')
    µ(d, { insert: 'a <i></i>' }); µ(d, { insert: '<b>x</b> tail' }); µ(d, { insert: 'plain' })
    expect(d.innerHTML).toBe('')
  })
})

describe('B — HTMLCollection is a set, snapshotted at the call', () => {
  it('a target HTMLCollection writes every element', () => {
    const d = mk('<i></i><i></i>')
    µ(d.children, { attr: { a: '1' }, classes: { add: 'x' } })
    expect(d.querySelectorAll('[a].x')).toHaveLength(2)
  })
  it('the live trap: removing the class that defines the collection skips nothing', () => {
    const d = mk('<i class="on"></i><i class="on"></i><i class="on"></i>')
    µ(d.getElementsByClassName('on'), { classes: { remove: 'on' } })
    expect(d.querySelectorAll('.on')).toHaveLength(0)
  })
  it('an HTMLCollection as insert content moves every node', () => {
    const src = mk('<b></b><b></b>'), host = mk('')
    µ(host, { insert: src.children })
    expect(host.children).toHaveLength(2)
    expect(src.children).toHaveLength(0)
  })
})

describe('B6 — classes.replace works', () => {
  it('replaces one class with another on every element', () => {
    const d = mk('<i class="a"></i><i class="a"></i>')
    µ(['/i/', d], { classes: { replace: ['a', 'b'] } })
    expect(d.querySelectorAll('.b')).toHaveLength(2)
    expect(d.querySelectorAll('.a')).toHaveLength(0)
  })
})

describe('B7 — the read sentinel never throws on dict helpers', () => {
  it("attr / css with null or 'get' do not throw", () => {
    const d = mk('<i></i>').firstChild
    expect(() => µ(d, { attr: null })).not.toThrow()
    expect(() => µ(d, { attr: 'get' })).not.toThrow()
    expect(() => µ(d, { css: null })).not.toThrow()
    expect(() => µ(d, { css: 'get' })).not.toThrow()
  })
})

describe('B8 / §3 — reads on an empty set are null, not a TypeError', () => {
  it.each([
    ['attr', { a: null }], ['attr', { get: 'a' }], ['attr', { has: 'a' }], ['attr', { list: 1 }],
    ['classes', null], ['classes', { has: 'x' }], ['classes', { list: 1 }],
    ['text', null], ['html', null], ['value', null],
  ])('%s %j on /.none/ → null', (k, v) => {
    expect(µ('/.none/', { [k]: v })).toBe(null)
  })
  it('writes on an empty set are silent no-ops', () => {
    expect(() => µ('/.none/', { attr: { a: 1 }, classes: { add: 'x' }, css: { color: 'red' }, text: 't' })).not.toThrow()
  })
})

describe('§3 / D7 — no result is null, always (traversal)', () => {
  let d
  beforeEach(() => { d = mk('<ul><li id="a"></li><li id="b"></li></ul>') })
  it.each([
    ['prev on the first child', () => µ('#a', { prev: null })],
    ['next on the last child', () => µ('#b', { next: null })],
    ['prev with no match', () => µ('#b', { prev: '.nope' })],
    ['first with no match', () => µ('/li/', { first: '.nope' })],
    ['last with no match', () => µ('/li/', { last: '.nope' })],
    ['filter with no match', () => µ('/li/', { filter: '.nope' })],
    ['children with no match', () => µ('ul', { children: '.nope' })],
    ['siblings with no match', () => µ('#a', { siblings: '.nope' })],
    ['parents with no match', () => µ('#a', { parents: '.nope' })],
    ['first on a single element (wrong type)', () => µ('#a', { first: null })],
    ['prev on a set (wrong type)', () => µ('/li/', { prev: null })],
  ])('%s → null', (_, f) => { expect(f()).toBe(null) })
  it('after no result, the following keys are skipped (nothing written)', () => {
    µ('#a', { prev: null, text: 'x' })
    expect(d.textContent).toBe('')
  })
  it('first / last keep the phrase going when they match (C-10)', () => {
    µ('/li/', { first: null, text: 'F' })
    µ('/li/', { last: null, text: 'L' })
    expect([...d.querySelectorAll('li')].map(e => e.textContent)).toEqual(['F', 'L'])
  })
})

describe('B13 — traversal returns an array and leaves no marks', () => {
  it('children inside a detached tree work and no _modekey leaks', () => {
    const d = document.createElement('div'); d.innerHTML = '<i></i><b></b>'
    const r = µ(d, { children: null })
    expect(Array.isArray(r) && r.length).toBe(2)
    expect(d.innerHTML).not.toContain('_modekey')
  })
  it('children inside a shadow root work', () => {
    const host = mk('').appendChild(document.createElement('div'))
    const sr = host.attachShadow({ mode: 'open' }); sr.innerHTML = '<p><i></i><i></i></p>'
    expect(µ(sr.firstChild, { children: null })).toHaveLength(2)
    expect(sr.innerHTML).not.toContain('_modekey')
  })
  it('children inside <template>.content work and leave no marks', () => {
    const t = document.createElement('template'); t.innerHTML = '<p><i></i><b></b></p>'
    expect(µ(t.content.firstChild, { children: null })).toHaveLength(2)
    expect(t.innerHTML).not.toContain('_modekey')
  })
  it('filter on a traversal result works (array result)', () => {
    mk('<ul id="u"><li class="x"></li><li></li><li class="x"></li></ul>')
    expect(µ('#u', { children: null, filter: '.x' })).toHaveLength(2)
  })
})

describe('B14 — wrap: shallow clone; a fragment wrapper bails out', () => {
  it('a fragment wrapper leaves the element in place', () => {
    const d = mk('<p id="p"></p>'), p = d.firstChild
    µ(p, { wrap: µ('<i></i><b></b>') })
    expect(p.isConnected).toBe(true)
    expect(p.parentNode).toBe(d)
  })
  it('each element gets its own shallow clone', () => {
    const d = mk('<p></p><p></p>')
    µ(['/p/', d], { wrap: µ('<section class="w"><b>x</b></section>') })
    expect(d.querySelectorAll('section.w > p')).toHaveLength(2)
    expect(d.querySelectorAll('b')).toHaveLength(0)
  })
})

describe('B15 — a newline in a selector is a space', () => {
  it('a multi-line descendant selector keeps its meaning', () => {
    mk('<div class="list"><i class="item">x</i></div>')
    expect(µ(`.list
      .item`)?.textContent).toBe('x')
  })
  it('a newline does not fuse two compounds', () => {
    mk('<span id="nl"></span>')
    expect(µ('span\n#nl')).toBe(null)
  })
})

describe('B16 — dispatch keys never reach Object.prototype', () => {
  it.each(['valueOf', 'constructor', 'toString', 'hasOwnProperty', 'isPrototypeOf'])('%s is not a helper', k => {
    const p = mk('<p></p>').firstChild
    const r = µ(p, { [k]: 1, text: 'x' })
    expect(r).toBe(p)
    expect(p.textContent).toBe('x')
  })
})

describe('B17 — parents stops at the element tree', () => {
  it('inside a shadow root: no throw, only elements', () => {
    const host = mk('').appendChild(document.createElement('div'))
    const sr = host.attachShadow({ mode: 'open' }); sr.innerHTML = '<p><i id="i"></i></p>'
    const i = sr.getElementById('i')
    expect(() => µ(i, { parents: 'p' })).not.toThrow()
    expect(µ(i, { parents: null }).map(e => e.tagName)).toEqual(['P'])
  })
  it('inside a fragment: no throw, only elements', () => {
    const f = document.createDocumentFragment(); f.append(µ('<p><i></i></p>'))
    expect(µ(f.querySelector('i'), { parents: null }).map(e => e.tagName)).toEqual(['P'])
  })
})

describe('C-1 / D5 — SVG, MathML and other realms are elements (the SVG column)', () => {
  let svg, c
  beforeEach(() => {
    const d = mk('<svg><g id="g"><circle id="c" class="a"></circle><rect id="r"></rect></g></svg>')
    svg = d.querySelector('svg'); c = d.querySelector('#c')
  })
  it('attr', () => { µ(c, { attr: { r: '5' } }); expect(c.getAttribute('r')).toBe('5'); expect(µ(c, { attr: { r: null } })).toBe('5') })
  it('classes', () => { µ(c, { classes: { add: 'k', remove: 'a' } }); expect(c.getAttribute('class')).toBe('k') })
  it('css', () => { µ(c, { css: { fill: 'red' } }); expect(c.style.fill).toBe('red') })
  it('on', () => { let n = 0; µ(c, { on: { e: 'click', fn: () => n++ } }); c.dispatchEvent(new Event('click')); expect(n).toBe(1) })
  it('traversal', () => {
    expect(µ(c, { next: null })?.id).toBe('r')
    expect(µ(c, { parents: 'g' })[0].id).toBe('g')
    expect(µ(svg.querySelector('g'), { children: null })).toHaveLength(2)
    expect(µ('#g', { children: null })).toHaveLength(2)
  })
  it('insert into an SVG target', () => {
    const n = document.createElementNS(SVG, 'line')
    µ('#g', { insert: n }); expect(n.parentNode.id).toBe('g')
  })
  it('a set of SVG elements', () => {
    µ(['/circle, rect/', svg], { attr: { 'data-x': '1' } })
    expect(svg.querySelectorAll('[data-x]')).toHaveLength(2)
  })
  it('SVG markup is created with its <svg> in place', () => {
    const s = µ('<svg><circle r="1"></circle></svg>')
    expect(s.namespaceURI).toBe(SVG)
    expect(s.firstChild.namespaceURI).toBe(SVG)
  })
  it('MathML', () => {
    const m = mk('<math><mi>x</mi></math>').firstChild
    µ(m, { attr: { display: 'block' } }); expect(m.getAttribute('display')).toBe('block')
  })
  it('an element from another realm (iframe document)', () => {
    const fr = document.createElement('iframe'); document.body.append(fr)
    const p = fr.contentDocument.createElement('p'); fr.contentDocument.body.append(p)
    µ(p, { text: 'x', attr: { a: '1' } })
    expect(p.textContent).toBe('x'); expect(p.getAttribute('a')).toBe('1')
    µ(fr.contentDocument.querySelectorAll('p'), { classes: { add: 'k' } })
    expect(p.className).toBe('k')
  })
  it('value on a non-form element stays an expando (as everywhere)', () => {
    µ(c, { value: 'v' }); expect(c.value).toBe('v'); expect(c.hasAttribute('value')).toBe(false)
  })
})

describe('C-2 / D4 — attr booleans (rule as amended by the 2.3.0 addendum)', () => {
  let b
  beforeEach(() => { b = mk('<button disabled data-x="1"></button>').firstChild })
  it('false removes the attribute (disabled:false enables)', () => {
    µ(b, { attr: { disabled: false } })
    expect(b.disabled).toBe(false); expect(b.hasAttribute('disabled')).toBe(false)
  })
  it('undefined removes', () => { µ(b, { attr: { 'data-x': undefined } }); expect(b.hasAttribute('data-x')).toBe(false) })
  it('true writes "true" (present: hidden/disabled still apply)', () => {
    µ(b, { attr: { hidden: true } }); expect(b.getAttribute('hidden')).toBe('true'); expect(b.hidden).toBe(true)
  })
  it('explicit set follows the same idiom', () => {
    µ(b, { attr: { set: { disabled: false } } }); expect(b.hasAttribute('disabled')).toBe(false)
    µ(b, { attr: { set: { hidden: true } } }); expect(b.getAttribute('hidden')).toBe('true')
  })
  it('null still reads (the documented read form)', () => {
    expect(µ(b, { attr: { 'data-x': null } })).toBe('1')
    expect(b.getAttribute('data-x')).toBe('1')
  })
  it('on a set, false removes from every element', () => {
    const d = mk('<i hidden></i><i hidden></i>')
    µ(['/i/', d], { attr: { hidden: false } })
    expect(d.querySelectorAll('[hidden]')).toHaveLength(0)
  })
})

describe('C-5 / D8 — atoms bind only idempotent helpers', () => {
  it('insert / on with an atom do not bind (no accumulation per emission)', () => {
    const host = mk('')
    const a = atom('<b>x</b>')
    µ(host, { insert: a }); a.set('<b>y</b>'); a.set('<b>z</b>')
    expect(host.querySelectorAll('b')).toHaveLength(0)
    let n = 0; const ev = atom({ e: 'click', fn: () => n++ })
    µ(host, { on: ev }); ev.set({ e: 'click', fn: () => n++ })
    host.click(); expect(n).toBe(0)
  })
  it('text / attr / classes / css still bind', () => {
    const p = mk('<p></p>').firstChild, t = atom('a')
    µ(p, { text: t }); t.set('b'); expect(p.textContent).toBe('b')
  })
})

describe('C-6 — value bound to a read-only source', () => {
  it('typing does not throw when the source has no set', () => {
    const input = mk('<input>').firstChild
    let v = 'a'; const ro = { get: () => v, sub: (f, now = true) => { if (now) f(v); return () => {} } }
    µ(input, { value: ro })
    input.value = 'b'
    const errs = []; const h = e => { errs.push(e.message); e.preventDefault() }
    window.addEventListener('error', h)                // jsdom reports listener throws here, not to the caller
    input.dispatchEvent(new Event('input'))
    window.removeEventListener('error', h)
    expect(errs).toEqual([])
  })
})

describe('A — the window belongs to the first core', () => {
  const read = f => readFileSync(`dist/${f}`, 'utf8')     // vitest runs from the package root
  const load = f => (0, eval)(read(f))
  let saved
  beforeEach(() => { saved = { µ: window.µ, µdom: window.µdom, µatom: window.µatom, µdata: window.µdata }; for (const k in saved) delete window[k] })
  afterEach(() => { Object.assign(window, saved) })

  it('virgin page: the classic core installs µ, atom and data install theirs', () => {
    load('mode.min.js'); load('atom.min.js'); load('data.min.js')
    expect(typeof window.µ.l).toBe('function')
    expect(typeof window.µatom.atom).toBe('function')
    expect(typeof window.µdata.DataStore).toBe('function')
  })
  it('classic twice: the second does not overwrite; bindings and extensions on the first survive', () => {
    load('mode.min.js'); load('atom.min.js'); load('list.min.js')
    const A = window.µ, a = window.µatom.atom('x'), p = mk('<p></p>').firstChild
    A(p, { text: a })
    load('mode.min.js'); load('atom.min.js')
    expect(window.µ).toBe(A)
    a.set('y'); expect(p.textContent).toBe('y')
    expect(typeof A._ext).toBe('function')             // list is still registered on the page's core
  })
  it('classic first, ESM import after (the Kuber scenario)', async () => {
    load('mode.min.js'); const A = window.µ
    const { default: B } = await import('../dist/mode.esm.min.js?kuber')
    expect(window.µ).toBe(A)
    expect(B).not.toBe(A)
    const d = mk('<i></i><b></b>')
    A(d.firstChild, { text: 'a' }); B(d.lastChild, { text: 'b' })
    expect(d.textContent).toBe('ab')
  })
  it('ESM first, classic after: the window stays the ESM core and the classic does not break', async () => {
    const { default: B } = await import('../dist/mode.esm.min.js?esmfirst')
    expect(window.µ).toBe(B)
    expect(() => load('mode.min.js')).not.toThrow()
    expect(window.µ).toBe(B)
  })
  it('the guard is written as ??= in every build that writes a global', () => {
    for (const f of ['mode.js', 'mode.esm.min.js', 'mode.min.js']) expect(read(f)).toMatch(/window\.(\\u00B5|µ) \?\?= ?|window\.(\\u00B5|µ)\?\?=/)
    expect(read('atom.min.js')).toMatch(/\?\?=/)
    expect(read('data.min.js')).toMatch(/\?\?=/)
    for (const f of ['atom.min.js', 'data.min.js', 'list.min.js', 'move.min.js']) expect(read(f)).not.toMatch(/^var /m)
  })
})
