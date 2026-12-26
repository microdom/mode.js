/**
 * Core — traversal helpers (parents / children / siblings / siblingsAll / filter)
 * and the µ.l listener shorthand. Environment: jsdom (via Vitest)
 *
 * The traversal helpers had no suite, so two independent audits read their
 * reuse of µ's `el` parameter as a ReferenceError. These tests pin the
 * behaviour; since 2.1.0 each helper declares its own local temporary.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import µ from '../src/mode.js'

const ids = (r) => [...r].map(e => e.id)

let root
beforeEach(() => {
  document.body.innerHTML = `
    <section id="root" class="wrap">
      <div id="outer" class="box">
        <ul id="list">
          <li id="a" class="item"></li>
          <li id="b" class="item on"></li>
          <li id="c" class="item"></li>
          <li id="d" class="other"></li>
        </ul>
      </div>
    </section>`
  root = document.getElementById('root')
})
afterEach(() => { document.body.innerHTML = '' })

describe('traversal helpers', () => {
  it('parents: every ancestor up to <html>, or only the matching ones', () => {
    const b = document.getElementById('b')
    expect(µ(b, { parents: null }).map(e => e.id || e.tagName))
      .toEqual(['list', 'outer', 'root', 'BODY', 'HTML'])
    expect(ids(µ(b, { parents: '.box' }))).toEqual(['outer'])
  })

  it('parents: no match → null (empty array result)', () => {
    expect(µ(document.getElementById('b'), { parents: '.nope' })).toBeNull()
  })

  it('children: all element children, or only the matching ones', () => {
    const list = document.getElementById('list')
    expect(ids(µ(list, { children: null }))).toEqual(['a', 'b', 'c', 'd'])
    expect(ids(µ(list, { children: '.item' }))).toEqual(['a', 'b', 'c'])
    expect(µ(list, { children: '.nope' }).length).toBe(0)
  })

  it('siblings: the others, never the element itself', () => {
    const b = document.getElementById('b')
    expect(ids(µ(b, { siblings: null }))).toEqual(['a', 'c', 'd'])
    expect(ids(µ(b, { siblings: '.item' }))).toEqual(['a', 'c'])
  })

  it('siblingsAll: the whole family, element included', () => {
    const b = document.getElementById('b')
    expect(ids(µ(b, { siblingsAll: null }))).toEqual(['a', 'b', 'c', 'd'])
    expect(ids(µ(b, { siblingsAll: '.item' }))).toEqual(['a', 'b', 'c'])
  })

  it('filter: narrows a NodeList; a null selector returns false', () => {
    const lis = document.querySelectorAll('li')
    expect(ids(µ(lis, { filter: '.on' }))).toEqual(['b'])
    expect(µ(lis, { filter: null })).toBe(false)
  })

  it('a non-element target returns false', () => {
    const lis = document.querySelectorAll('li')      // a NodeList, not an element
    expect(µ(lis, { parents: null })).toBe(false)
    expect(µ(lis, { children: null })).toBe(false)
    expect(µ(lis, { siblings: null })).toBe(false)
    expect(µ(lis, { siblingsAll: null })).toBe(false)
    expect(µ(document.getElementById('b'), { filter: '.on' })).toBe(false) // element, not a list
  })

  it('chains with other commands in the same call', () => {
    µ(document.getElementById('list'), { children: '.item', classes: { add: 'hit' } })
    expect(ids(document.querySelectorAll('.hit'))).toEqual(['a', 'b', 'c'])
  })

  it('leaves no trace: no window.el, argument untouched, no _modekey left', () => {
    const b = document.getElementById('b')
    const lis = document.querySelectorAll('li')
    const before = lis.length
    µ(b, { parents: null })
    µ(document.getElementById('list'), { children: null })
    µ(b, { siblings: null })
    µ(b, { siblingsAll: null })
    µ(lis, { filter: '.item' })
    expect('el' in window).toBe(false)
    expect(b.id).toBe('b')
    expect(lis.length).toBe(before)
    expect(document.querySelectorAll('[_modekey]').length).toBe(0)
  })

  it('declares its own temporary — µ\'s `el` parameter is never reassigned', () => {
    // guards the 2.1.0 legibility cleanup: a bare `el = …` statement would be
    // the parameter-shadowing pattern the audits misread as a bug
    const src = µ.toString()
    for (const name of ['parents', 'children', 'siblingsAll', 'siblings', 'filter']) {
      const body = src.slice(src.indexOf(`function ${name}(`)).split(/\n    function /)[0]
      expect(body, name).not.toMatch(/^\s*el = /m)
    }
  })
})

describe('µ.l', () => {
  // two-level tree: #outer > #list; the listener order shows the phase
  const tree = () => [document.getElementById('outer'), document.getElementById('list')]

  it('no fourth argument → bubble phase (target before container)', () => {
    const [cap, target] = tree()
    const order = []
    µ.l(cap, 'ping', () => order.push('cap'))
    µ.l(target, 'ping', () => order.push('target'))
    target.dispatchEvent(new Event('ping', { bubbles: true }))
    expect(order).toEqual(['target', 'cap'])
  })

  it('true → capture phase (container before target)', () => {
    const [cap, target] = tree()
    const order = []
    µ.l(cap, 'ping', () => order.push('cap'), true)
    µ.l(target, 'ping', () => order.push('target'))
    target.dispatchEvent(new Event('ping', { bubbles: true }))
    expect(order).toEqual(['cap', 'target'])
  })

  it('{ once: true } fires a single time', () => {
    const fn = vi.fn()
    µ.l(root, 'ping', fn, { once: true })
    root.dispatchEvent(new Event('ping'))
    root.dispatchEvent(new Event('ping'))
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('{ signal } unsubscribes on abort — µ.l\'s inverse', () => {
    const fn = vi.fn()
    const ac = new AbortController()
    µ.l(root, 'ping', fn, { signal: ac.signal })
    root.dispatchEvent(new Event('ping'))
    ac.abort()
    root.dispatchEvent(new Event('ping'))
    expect(fn).toHaveBeenCalledTimes(1)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Sets are sets (2.1.1). The options table promises that every option iterates
// the whole set when the target is a NodeList. attr's explicit write forms
// (set / del / tog) acted on the first element only, and insert threw.
// Matrix: helper × set. Writes iterate (on a snapshot); reads return the first.
// ─────────────────────────────────────────────────────────────────────────────
describe('sets are sets — helper × set matrix', () => {
  let box
  const S = () => ['/i/', box]
  const all = () => [...box.querySelectorAll('i')]
  beforeEach(() => {
    document.body.innerHTML = '<div id="box"><i aria-current="page">A</i><i aria-current="page">B</i><i>C</i></div>'
    box = document.getElementById('box')
  })

  describe('attr — explicit write forms iterate', () => {
    it('set writes exactly one pair on every element (3/3)', () => {
      µ(S(), { attr: { set: { 'data-x': '1' } } })
      expect(all().map(e => e.getAttribute('data-x'))).toEqual(['1', '1', '1'])
    })
    it('set keeps "exactly one pair": only the first pair is written', () => {
      µ(S(), { attr: { set: { 'data-x': '1', 'data-z': '2' } } })
      expect(all().every(e => e.getAttribute('data-x') === '1' && !e.hasAttribute('data-z'))).toBe(true)
    })
    it('del removes the attribute from every element', () => {
      µ(S(), { attr: { del: 'aria-current' } })
      expect(all().filter(e => e.hasAttribute('aria-current'))).toHaveLength(0)
    })
    it('tog flips each element by its OWN state (mixed set)', () => {
      µ(S(), { attr: { tog: 'aria-current' } })
      expect(all().map(e => e.hasAttribute('aria-current'))).toEqual([false, false, true])
    })
    it('get / has / list read the first element', () => {
      box.querySelectorAll('i')[0].setAttribute('data-k', 'first')
      box.querySelectorAll('i')[1].setAttribute('data-k', 'second')
      expect(µ(S(), { attr: { get: 'data-k' } })).toBe('first')
      expect(µ(S(), { attr: { has: 'aria-current' } })).toBe(true)
      expect(µ(S(), { attr: { list: true } })).toEqual(['aria-current', 'data-k'])
    })
    it('the value form still iterates and the null read still reads the first', () => {
      µ(S(), { attr: { 'data-y': '1' } })
      expect(all().map(e => e.getAttribute('data-y'))).toEqual(['1', '1', '1'])
      expect(µ(S(), { attr: { 'aria-current': null } })).toBe('page')
    })
    it('single element: explicit forms unchanged', () => {
      const one = box.querySelector('i')
      µ(one, { attr: { set: { 'data-s': 'v' } } })
      expect(one.getAttribute('data-s')).toBe('v')
      µ(one, { attr: { tog: 'hidden' } }); expect(one.hidden).toBe(true)
      µ(one, { attr: { del: 'data-s' } }); expect(one.hasAttribute('data-s')).toBe(false)
      expect(µ(one, { attr: { get: 'aria-current' } })).toBe('page')
    })
    it('array of elements behaves like a NodeList', () => {
      µ(all(), { attr: { del: 'aria-current' } })
      expect(all().filter(e => e.hasAttribute('aria-current'))).toHaveLength(0)
    })
  })

  it('snapshot: deleting the attribute that defines a LIVE list skips no node', () => {
    document.body.innerHTML = '<input name="q"><input name="q"><input name="q">'
    const live = document.getElementsByName('q') // live NodeList (µ accepts NodeList, not HTMLCollection)
    expect(live.length).toBe(3)
    µ(live, { attr: { del: 'name' } })
    expect(document.querySelectorAll('[name]')).toHaveLength(0)
  })

  describe('insert — a node has one home', () => {
    it('node on a set: the first element receives it, no throw', () => {
      const n = document.createElement('b')
      expect(() => µ(S(), { insert: n })).not.toThrow()
      expect(n.parentElement).toBe(all()[0])
      expect(box.querySelectorAll('b')).toHaveLength(1)
    })
    it('HTML string on a set: same rule, first element only, no throw', () => {
      expect(() => µ(S(), { insert: '<b>x</b>' })).not.toThrow()
      expect(all()[0].querySelector('b')).not.toBeNull()
      expect(box.querySelectorAll('b')).toHaveLength(1)
    })
    it('single element unchanged', () => {
      const one = box.querySelector('i'), n = document.createElement('u')
      µ(one, { insert: n }); expect(n.parentElement).toBe(one)
    })
  })

  it('siblings control (regression): classes / css / text / html / value iterate 3/3', () => {
    µ(S(), { classes: { add: 'k' }, css: { color: 'red' } })
    expect(all().every(e => e.classList.contains('k') && e.style.color === 'red')).toBe(true)
    µ(S(), { text: 'T' }); expect(all().map(e => e.textContent)).toEqual(['T', 'T', 'T'])
    µ(S(), { html: '<s>h</s>' }); expect(all().every(e => e.querySelector('s'))).toBe(true)
    document.body.innerHTML = '<input><input><input>'
    µ('/input/', { value: 'v' })
    expect([...document.querySelectorAll('input')].map(e => e.value)).toEqual(['v', 'v', 'v'])
  })
})
