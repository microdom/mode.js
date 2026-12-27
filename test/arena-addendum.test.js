/**
 * 2.3.0 addendum (P1 attr booleans, P2 the reserved handle µdom, P3 µ.version,
 * D stop({clear}) settles what it drops, E the three interpretations).
 * Environment: jsdom. The window tests load the built dist, like a real page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import µ from '../src/mode.js'
import { atom, computed } from '../src/atom.js'
import '../src/move.js'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const mk = h => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d }
const settled = p => Promise.race([p.then(() => 'resolved', () => 'rejected'), new Promise(r => setTimeout(() => r('pending'), 60))])
const wait = t => new Promise(r => setTimeout(r, t))
afterEach(() => { document.body.innerHTML = '' })

describe('A / P1 — attr booleans: undefined removes, false removes except aria-*/data-*, true writes "true"', () => {
  let b
  beforeEach(() => { b = mk('<button id="b" data-x="1"></button>').firstChild })
  it('disabled:true → present, "true"; disabled:false → absent', () => {
    µ(b, { attr: { disabled: true } })
    expect(b.getAttribute('disabled')).toBe('true'); expect(b.disabled).toBe(true)
    µ(b, { attr: { disabled: false } })
    expect(b.hasAttribute('disabled')).toBe(false)
  })
  it('aria-*/data-*: true → "true", false → "false"; undefined removes', () => {
    µ(b, { attr: { 'aria-hidden': true, 'aria-expanded': false, 'data-on': false } })
    expect(b.getAttribute('aria-hidden')).toBe('true')
    expect(b.getAttribute('aria-expanded')).toBe('false')
    expect(b.getAttribute('data-on')).toBe('false')
    µ(b, { attr: { 'aria-x': 'y' } }); µ(b, { attr: { 'aria-x': undefined } })
    expect(b.hasAttribute('aria-x')).toBe(false)
  })
  it('draggable:false removes (documented edge: enumerated attrs outside aria/data)', () => {
    b.setAttribute('draggable', 'true')
    µ(b, { attr: { draggable: false } })
    expect(b.hasAttribute('draggable')).toBe(false)
  })
  it('explicit set: null removes there; aria-x:false writes "false"', () => {
    µ(b, { attr: { set: { 'data-x': null } } })
    expect(b.hasAttribute('data-x')).toBe(false)
    µ(b, { attr: { set: { 'aria-x': false } } })
    expect(b.getAttribute('aria-x')).toBe('false')
  })
  it('bind: a dict atom that emits {x:null} removes x', () => {
    const a = atom({ x: '1' })
    µ(b, { attr: a })
    expect(b.getAttribute('x')).toBe('1')
    a.set({ x: null })
    expect(b.hasAttribute('x')).toBe(false)
  })
  it('bind: a computed dict that emits null for a key removes it', () => {
    const cur = atom('page')
    µ(b, { attr: computed(() => ({ 'aria-current': cur.get() }), [cur]) })
    expect(b.getAttribute('aria-current')).toBe('page')
    cur.set(null)
    expect(b.hasAttribute('aria-current')).toBe(false)
  })
  it('on a set the rule iterates every element', () => {
    const d = mk('<i></i><i></i><i></i>')
    µ(['/i/', d], { attr: { 'aria-hidden': true, hidden: true } })
    expect([...d.children].map(e => e.getAttribute('aria-hidden') + e.getAttribute('hidden'))).toEqual(['truetrue', 'truetrue', 'truetrue'])
    µ(['/i/', d], { attr: { 'aria-hidden': false, hidden: false } })
    expect([...d.children].map(e => e.getAttribute('aria-hidden') + e.hasAttribute('hidden'))).toEqual(['falsefalse', 'falsefalse', 'falsefalse'])
  })
  it('regression: {id:null} reads; a mixed dict writes and reads', () => {
    expect(µ(b, { attr: { id: null } })).toBe('b')
    b.setAttribute('x', '1')
    expect(µ(b, { attr: { y: '2', x: null } })).toBe('1')
    expect(b.getAttribute('y')).toBe('2')
  })
  // pack lines, verified on 2.3.0 before writing them
  it('pack: a null in attr returns the read and the rest of the phrase does not run', () => {
    b.title = 'old'
    expect(µ(b, { attr: { title: null }, classes: { add: 'x' }, text: 'T' })).toBe('old')
    expect(b.classList.contains('x')).toBe(false); expect(b.textContent).toBe('')
  })
  it('pack: the falsy zoo in `cond && "v"`', () => {
    µ(b, { attr: { a: '1', u: '1', z: '1', e: '1', n: '1' } })
    const r = µ(b, { attr: { a: false, u: undefined, z: 0, e: '' } })
    expect(r).toBe(b)                                  // a write returns the target
    expect([b.hasAttribute('a'), b.hasAttribute('u'), b.getAttribute('z'), b.getAttribute('e')]).toEqual([false, false, '0', ''])
    expect(µ(b, { attr: { n: null } })).toBe('1')
  })
  it('pack: a mixed dict with reads on a set answers from the first', () => {
    const d = mk('<i x="1"></i><i x="2"></i>')
    expect(µ(['/i/', d], { attr: { y: 'w', x: null } })).toBe('1')
    expect([...d.children].map(e => e.getAttribute('y'))).toEqual(['w', 'w'])
  })
})

describe('B / P2 — the reserved handle µdom', () => {
  const read = f => readFileSync(`dist/${f}`, 'utf8')
  const load = f => (0, eval)(read(f))
  const keys = ['µ', 'µdom', 'µatom', 'µdata']
  let saved
  beforeEach(() => { saved = Object.fromEntries(keys.map(k => [k, window[k]])); keys.forEach(k => delete window[k]) })
  afterEach(() => { keys.forEach(k => delete window[k]); Object.assign(window, saved) })
  const isCore = c => typeof c === 'function' && typeof c.l === 'function' && typeof c.ax === 'function'
  const extKeys = c => Object.keys(c._ext(document.createElement('p')))

  it('virgin page: µdom === µ', () => {
    load('mode.min.js')
    expect(isCore(window.µdom)).toBe(true); expect(window.µdom).toBe(window.µ)
  })
  for (const [kind, foreign] of [['function', () => function jq() {}], ['object', () => ({ l: 1 })]]) {
    it(`foreign µ (${kind}) before the core: µ intact, µdom is the core, list and move register on the core`, () => {
      const F = foreign(); window.µ = F
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      load('mode.min.js'); load('list.min.js'); load('move.min.js')
      expect(window.µ).toBe(F)
      expect(isCore(window.µdom)).toBe(true)
      expect(F._ext).toBe(undefined)
      expect(extKeys(window.µdom)).toEqual(expect.arrayContaining(['list', 'slideUp', 'stop']))
      expect(warn).not.toHaveBeenCalled()
      warn.mockRestore()
    })
  }
  it('core first, foreign µ assigned later: µdom is still the core, extensions find it', () => {
    load('mode.min.js'); const A = window.µ
    window.µ = function jq() {}
    load('move.min.js')
    expect(window.µdom).toBe(A); expect(extKeys(A)).toContain('slideUp')
  })
  it('classic twice: µdom is the first', () => {
    load('mode.min.js'); const A = window.µdom
    load('mode.min.js')
    expect(window.µdom).toBe(A); expect(window.µ).toBe(A)
  })
  it('Kuber regression: classic, then ESM import — both handles stay the classic', async () => {
    load('mode.min.js'); const A = window.µ
    const { default: B } = await import('../dist/mode.esm.min.js?addendum-kuber')
    expect(B).not.toBe(A)
    expect(window.µ).toBe(A); expect(window.µdom).toBe(A)
  })
})

describe('C / P3 — µ.version is stamped in every core build', () => {
  it('src', () => { expect(µ.version).toBe(pkg.version) })
  it('dist/mode.min.js (classic)', () => {
    const saved = [window.µ, window.µdom]; delete window.µ; delete window.µdom
    ;(0, eval)(readFileSync('dist/mode.min.js', 'utf8'))
    expect(window.µ.version).toBe(pkg.version)
    ;[window.µ, window.µdom] = saved
  })
  it('dist/mode.js and dist/mode.esm.min.js (ESM)', async () => {
    const { default: A } = await import('../dist/mode.js?version')
    const { default: B } = await import('../dist/mode.esm.min.js?version')
    expect(A.version).toBe(pkg.version); expect(B.version).toBe(pkg.version)
  })
})

describe('D — stop({clear}) settles what it drops', () => {
  it('three queued entries: all three promises resolve and no dropped fn runs', async () => {
    const el = mk('<p></p>').firstChild, log = []
    const ps = ['a', 'b', 'c'].map((x, i) => µ(el, { delay: { t: i ? 0 : 30, fn: () => log.push(x) } }))
    µ(el, { stop: { clear: true } })
    expect(await Promise.all(ps.map(settled))).toEqual(['resolved', 'resolved', 'resolved'])
    await wait(50)
    expect(log).toEqual([])
  })
  it('stop({clear}) during a delay: it resolves, its callback never runs, a new entry runs alone', async () => {
    const el = mk('<p></p>').firstChild, log = []
    const d = µ(el, { delay: { t: 30, fn: () => log.push('old') } })
    µ(el, { stop: { clear: true } })
    expect(await settled(d)).toBe('resolved')
    await µ(el, { delay: { t: 0, fn: () => log.push('new') } })
    await wait(50)
    expect(log).toEqual(['new'])
  })
  it('on a set: each element, its queue — everything settles, nothing dropped runs', async () => {
    const d = mk('<i></i><i></i>'), log = []
    const ps = [µ(['/i/', d], { delay: { t: 30, fn: () => log.push(1) } }), µ(['/i/', d], { delay: { t: 0, fn: () => log.push(2) } })]
    µ(['/i/', d], { stop: { clear: true } })
    expect(await Promise.all(ps.map(settled))).toEqual(['resolved', 'resolved'])
    await wait(50)
    expect(log).toEqual([])
  })
})

describe('E — the interpretations', () => {
  it('E1: every Move key on an empty set resolves at once, without error', async () => {
    const calls = { slideUp: {}, slideDown: {}, slideToggle: {}, fadeIn: {}, fadeOut: {}, fadeTo: { o: 0.5 },
      fadeToggle: {}, show: {}, hide: {}, toggle: {}, animate: { props: { opacity: 0 } }, delay: { t: 0 } }
    for (const [k, p] of Object.entries(calls)) {
      const r = µ('/.nomatch/', { [k]: p })
      expect(typeof r?.then, k).toBe('function')
      expect(await settled(r), k).toBe('resolved')
    }
  })
  it('E2: a write that mutates a live childNodes target does not skip nodes', () => {
    const p = mk('<p><i>1</i><i>2</i><i>3</i></p>').firstChild
    µ(p.childNodes, { each: n => n.remove() })
    expect(p.childNodes).toHaveLength(0)
    const q = mk('<p><i>1</i><i>2</i><i>3</i></p>').firstChild
    µ(q.childNodes, { wrap: document.createElement('b') })
    expect(q.innerHTML).toBe('<b><i>1</i></b><b><i>2</i></b><b><i>3</i></b>')
  })
})
