/**
 * mode.js — core reactive binding (atom protocol) + numeric coercion + getters
 * Environment: jsdom (via Vitest)
 */

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import µ from '../src/mode.js'
import { atom, computed, effect } from '../src/atom.js'

let root
beforeEach(() => {
  root = document.createElement('div')
  root.innerHTML = `
    <p id="price"></p>
    <input id="name" type="text">
    <input id="agree" type="checkbox">
    <ul id="list"><li class="row"></li><li class="row"></li><li class="row"></li></ul>
    <div id="box"></div>
  `
  document.body.appendChild(root)
})
afterEach(() => { document.body.removeChild(root) })

// ---------------------------------------------------------------------------
// atom primitives
// ---------------------------------------------------------------------------

describe('atom / computed / effect', () => {
  it('atom: get, set, sub (runNow), unsubscribe', () => {
    const a = atom(1)
    const seen = []
    const off = a.sub(v => seen.push(v)) // runNow → fires with 1
    a.set(2)
    a.set(2) // Object.is → no-op
    off()
    a.set(3) // after unsub → not seen
    expect(seen).toEqual([1, 2])
  })

  it('computed derives and recomputes on dependency change', () => {
    const a = atom(2)
    const c = computed(() => a.get() * 10, [a])
    expect(c.get()).toBe(20)
    a.set(3)
    expect(c.get()).toBe(30)
  })

  it('effect runs now and on change, with cleanup', () => {
    const a = atom(0)
    const runs = []
    const cleanups = []
    const stop = effect(() => { runs.push(a.get()); return () => cleanups.push(a.get()) }, [a])
    a.set(1)
    stop()
    expect(runs).toEqual([0, 1])
    expect(cleanups.length).toBe(2) // cleanup before re-run, then on stop
  })
})

// ---------------------------------------------------------------------------
// binding: text / html from an atom
// ---------------------------------------------------------------------------

describe('atom binding — text/html', () => {
  it('initial paint from an atom, then granular update on set()', () => {
    const price = atom(42)
    µ('#price', { text: price })
    expect(document.getElementById('price').textContent).toBe('42')
    price.set(99)
    expect(document.getElementById('price').textContent).toBe('99')
  })

  it('a plain value writes once; an atom keeps writing', () => {
    µ('#price', { text: 7 })
    expect(document.getElementById('price').textContent).toBe('7')
    // no subscription: nothing keeps it in sync (contrast with atom)
    const a = atom('a')
    µ('#price', { text: a })
    a.set('b')
    expect(document.getElementById('price').textContent).toBe('b')
  })

  it('chained computed drives the DOM', () => {
    const n = atom(2)
    const doubled = computed(() => n.get() * 2, [n])
    µ('#price', { text: doubled })
    expect(document.getElementById('price').textContent).toBe('4')
    n.set(5)
    expect(document.getElementById('price').textContent).toBe('10')
  })
})

// ---------------------------------------------------------------------------
// value: two-way binding
// ---------------------------------------------------------------------------

describe('value — two-way', () => {
  it('text input: atom → input and input/change → atom', () => {
    const name = atom('Alice')
    µ('#name', { value: name })
    const input = document.getElementById('name')
    expect(input.value).toBe('Alice')

    name.set('Bob')
    expect(input.value).toBe('Bob')

    input.value = 'Carol'
    input.dispatchEvent(new Event('input'))
    expect(name.get()).toBe('Carol')

    input.value = 'Dave'
    input.dispatchEvent(new Event('change'))
    expect(name.get()).toBe('Dave')
  })

  it('checkbox: boolean atom ↔ checked', () => {
    const agree = atom(false)
    µ('#agree', { value: agree })
    const box = document.getElementById('agree')
    expect(box.checked).toBe(false)

    agree.set(true)
    expect(box.checked).toBe(true)

    box.checked = false
    box.dispatchEvent(new Event('change'))
    expect(agree.get()).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// re-bind releases the previous subscription (WeakMap registry)
// ---------------------------------------------------------------------------

describe('re-bind releases old subscription', () => {
  it('re-binding the same key on the same element drops the old atom', () => {
    const a1 = atom('one')
    const a2 = atom('two')
    µ('#price', { text: a1 })
    expect(document.getElementById('price').textContent).toBe('one')

    µ('#price', { text: a2 })                 // re-bind same key
    expect(document.getElementById('price').textContent).toBe('two')

    a1.set('one-changed')                     // old atom must no longer write
    expect(document.getElementById('price').textContent).toBe('two')

    a2.set('two-changed')
    expect(document.getElementById('price').textContent).toBe('two-changed')
  })

  it('re-binding through a DIFFERENT element of a bound set releases the shared subscription', () => {
    const shared = atom('S')
    µ('/.row/', { text: shared })             // one subscription across 3 <li>
    const rows = [...document.querySelectorAll('.row')]
    rows.forEach(r => expect(r.textContent).toBe('S'))

    // re-bind through just ONE element of the set with a new atom
    const solo = atom('X')
    µ(rows[0], { text: solo })

    shared.set('S2')                          // shared sub was released via registry
    expect(rows[0].textContent).toBe('X')
    // the other rows are no longer driven by `shared` either (shared sub released)
    expect(rows[1].textContent).toBe('S')
    expect(rows[2].textContent).toBe('S')
  })
})

// ---------------------------------------------------------------------------
// dict helpers via computed (clss / css / attr)
// ---------------------------------------------------------------------------

describe('atom binding — dict helpers', () => {
  it('classes from a computed', () => {
    const active = atom(true)
    const cmd = computed(() => (active.get() ? { add: 'on' } : { remove: 'on' }), [active])
    µ('#box', { classes: cmd })
    expect(document.getElementById('box').classList.contains('on')).toBe(true)
    active.set(false)
    expect(document.getElementById('box').classList.contains('on')).toBe(false)
  })

  it('css and attr from atoms', () => {
    const color = atom({ color: 'red' })
    µ('#box', { css: color })
    expect(document.getElementById('box').style.color).toBe('red')
    color.set({ color: 'blue' })
    expect(document.getElementById('box').style.color).toBe('blue')

    const role = atom({ role: 'note' })
    µ('#box', { attr: role })
    expect(document.getElementById('box').getAttribute('role')).toBe('note')
  })
})

// ---------------------------------------------------------------------------
// numeric coercion
// ---------------------------------------------------------------------------

describe('numeric coercion for text/html', () => {
  it('finite number writes its string form', () => {
    µ('#price', { text: 42 })
    expect(document.getElementById('price').textContent).toBe('42')
  })
  it('NaN and ±Infinity write nothing', () => {
    µ('#price', { text: 'seed' })
    µ('#price', { text: NaN })
    expect(document.getElementById('price').textContent).toBe('seed')
    µ('#price', { text: Infinity })
    expect(document.getElementById('price').textContent).toBe('seed')
    µ('#price', { text: -Infinity })
    expect(document.getElementById('price').textContent).toBe('seed')
  })
  it('bigint writes', () => {
    µ('#price', { text: 10n })
    expect(document.getElementById('price').textContent).toBe('10')
  })
  it('plain object writes nothing', () => {
    µ('#price', { text: 'seed' })
    µ('#price', { text: { toString() { return 'obj' } } })
    expect(document.getElementById('price').textContent).toBe('seed')
  })
})

// ---------------------------------------------------------------------------
// getters intact
// ---------------------------------------------------------------------------

describe('getters', () => {
  it('text: null / html: null read', () => {
    document.getElementById('price').textContent = 'hi'
    expect(µ('#price', { text: null })).toBe('hi')
    expect(µ('#price', { html: null })).toBe('hi')
  })
  it('value: null reads control value', () => {
    document.getElementById('name').value = 'zzz'
    expect(µ('#name', { value: null })).toBe('zzz')
  })
})
