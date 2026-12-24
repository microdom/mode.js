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
