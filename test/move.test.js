/**
 * mode.js — test suite
 * Environment: jsdom (via Vitest)
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import µ from '../src/mode.js'
import install from '../src/move.js'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Mount a container with standard fixture HTML and return it. */
function mount() {
  const root = document.createElement('div')
  root.id = 'root'
  root.innerHTML = `
    <ul id="list">
      <li class="item first" data-idx="0">Item 1</li>
      <li class="item middle" data-idx="1">Item 2</li>
      <li class="item last" data-idx="2">Item 3</li>
    </ul>
    <p id="para">Hello</p>
    <div id="wrapper">
      <span id="inner">Inner</span>
    </div>
  `
  document.body.appendChild(root)
  return root
}

let root

beforeEach(() => {
  root = mount()
})

afterEach(() => {
  document.body.removeChild(root)
})

// ---------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------

describe('µ — selection', () => {
  it('returns null for null input', () => {
    expect(µ(null)).toBeNull()
  })

  it('selects a single element by CSS selector', () => {
    const el = µ('#para')
    expect(el).toBeInstanceOf(HTMLElement)
    expect(el.id).toBe('para')
  })

  it('returns null when selector matches nothing', () => {
    expect(µ('#does-not-exist')).toBeNull()
  })

  it('returns an HTMLElement when given an element directly', () => {
    const para = document.getElementById('para')
    expect(µ(para)).toBe(para)
  })

  it('returns a NodeList when given a NodeList directly', () => {
    const nl = document.querySelectorAll('.item')
    expect(µ(nl)).toBe(nl)
  })

  it('returns an HTMLElement array when given an array directly', () => {
    const arr = [...document.querySelectorAll('.item')]
    expect(µ(arr)).toBe(arr)
  })

  it('creates an element from an HTML string (angle-bracket syntax)', () => {
    const el = µ('<span>new</span>')
    expect(el).toBeInstanceOf(HTMLSpanElement)
    expect(el.textContent).toBe('new')
  })

  it('selects all matches with /selector/ (querySelectorAll) syntax', () => {
    const result = µ('/[data-idx]/')
    expect(result).toBeInstanceOf(NodeList)
    expect(result.length).toBe(3)
  })

  it('scopes selection with [selector, contextEl] array form', () => {
    const list = document.getElementById('list')
    const result = µ(['.item', list])
    // Returns the first matching element within `list`
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.classList.contains('item')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// html command
// ---------------------------------------------------------------------------

describe('html command', () => {
  it('sets innerHTML on a single element', () => {
    µ('#para', { html: '<b>bold</b>' })
    expect(document.getElementById('para').innerHTML).toBe('<b>bold</b>')
  })

  it('sets innerHTML on every element in a NodeList', () => {
    µ('/[data-idx]/', { html: 'x' })
    const items = [...document.querySelectorAll('[data-idx]')]
    items.forEach(el => expect(el.innerHTML).toBe('x'))
  })
})

// ---------------------------------------------------------------------------
// text command
// ---------------------------------------------------------------------------

describe('text command', () => {
  it('sets textContent on a single element', () => {
    µ('#para', { text: 'plain text' })
    expect(document.getElementById('para').textContent).toBe('plain text')
  })

  it('does not interpret HTML tags as markup', () => {
    µ('#para', { text: '<b>not bold</b>' })
    expect(document.getElementById('para').textContent).toBe('<b>not bold</b>')
    expect(document.getElementById('para').innerHTML).not.toContain('<b>')
  })
})

// ---------------------------------------------------------------------------
// css command
// ---------------------------------------------------------------------------

describe('css command', () => {
  it('sets a single CSS property', () => {
    µ('#para', { css: { color: 'red' } })
    expect(document.getElementById('para').style.color).toBe('red')
  })

  it('sets multiple CSS properties in one call', () => {
    µ('#para', { css: { color: 'blue', fontSize: '20px' } })
    const style = document.getElementById('para').style
    expect(style.color).toBe('blue')
    expect(style.fontSize).toBe('20px')
  })

  it('applies to every element in a NodeList', () => {
    µ('/[data-idx]/', { css: { display: 'none' } })
    const items = [...document.querySelectorAll('[data-idx]')]
    items.forEach(el => expect(el.style.display).toBe('none'))
  })
})

// ---------------------------------------------------------------------------
// classes command
// ---------------------------------------------------------------------------

describe('classes command', () => {
  it('adds a class to an element', () => {
    µ('#para', { classes: { add: 'highlight' } })
    expect(document.getElementById('para').classList.contains('highlight')).toBe(true)
  })

  it('adds multiple classes at once', () => {
    µ('#para', { classes: { add: ['highlight', 'active'] } })
    const el = document.getElementById('para')
    expect(el.classList.contains('highlight')).toBe(true)
    expect(el.classList.contains('active')).toBe(true)
  })

  it('removes a class from an element', () => {
    µ('.first', { classes: { remove: 'first' } })
    expect(document.querySelector('[data-idx="0"]').classList.contains('first')).toBe(false)
  })

  it('toggles a class', () => {
    const para = document.getElementById('para')
    µ('#para', { classes: { toggle: 'visible' } })
    expect(para.classList.contains('visible')).toBe(true)
    µ('#para', { classes: { toggle: 'visible' } })
    expect(para.classList.contains('visible')).toBe(false)
  })

  it('applies to every element in a NodeList', () => {
    µ('/[data-idx]/', { classes: { add: 'marked' } })
    const items = [...document.querySelectorAll('[data-idx]')]
    items.forEach(el => expect(el.classList.contains('marked')).toBe(true))
  })
})

// ---------------------------------------------------------------------------
// attr command
// ---------------------------------------------------------------------------

describe('attr command', () => {
  it('sets an attribute via the set operation', () => {
    µ('#para', { attr: { set: { role: 'note' } } })
    expect(document.getElementById('para').getAttribute('role')).toBe('note')
  })

  it('removes an attribute via the del operation', () => {
    const firstItem = document.querySelector('[data-idx="0"]')
    µ('[data-idx="0"]', { attr: { del: 'data-idx' } })
    expect(firstItem.hasAttribute('data-idx')).toBe(false)
  })

  it('toggles a boolean attribute via the tog operation', () => {
    const firstItem = document.querySelector('[data-idx="0"]')
    µ('[data-idx="0"]', { attr: { tog: 'hidden' } })
    expect(firstItem.hasAttribute('hidden')).toBe(true)
    µ('[data-idx="0"]', { attr: { tog: 'hidden' } })
    expect(firstItem.hasAttribute('hidden')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// insert command
// ---------------------------------------------------------------------------

describe('insert command', () => {
  it('appends HTML string content', () => {
    µ('#para', { insert: '<em>appended</em>' })
    expect(document.getElementById('para').querySelector('em')).not.toBeNull()
  })

  it('appends an HTMLElement', () => {
    const newEl = document.createElement('span')
    newEl.textContent = 'appended span'
    µ('#para', { insert: newEl })
    expect(document.getElementById('para').querySelector('span')).not.toBeNull()
  })
})

// ---------------------------------------------------------------------------
// each command
// ---------------------------------------------------------------------------

describe('each command', () => {
  it('calls the callback for every element in a NodeList', () => {
    const seen = []
    µ('/[data-idx]/', { each: el => seen.push(el.dataset.idx) })
    expect(seen).toEqual(['0', '1', '2'])
  })

  it('calls the callback once for a single element', () => {
    const seen = []
    µ('#para', { each: el => seen.push(el.id) })
    expect(seen).toEqual(['para'])
  })
})

// ---------------------------------------------------------------------------
// find command
// ---------------------------------------------------------------------------

describe('find command', () => {
  it('finds the first descendant matching a CSS selector', () => {
    const result = µ('#list', { find: '.item' })
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.dataset.idx).toBe('0')
  })

  it('finds all descendants with /selector/ syntax', () => {
    const result = µ('#list', { find: '/[data-idx]/' })
    expect(result).toBeInstanceOf(NodeList)
    expect(result.length).toBe(3)
  })
})

// ---------------------------------------------------------------------------
// proceed command
// ---------------------------------------------------------------------------

describe('proceed command', () => {
  it('replaces the selection with the return value of the function', () => {
    const para = document.getElementById('para')
    const result = µ('#para', { proceed: () => para.parentElement })
    expect(result).toBe(para.parentElement)
  })
})

// ---------------------------------------------------------------------------
// Traversal — prev / next
// ---------------------------------------------------------------------------

describe('prev command', () => {
  it('returns the previous sibling element', () => {
    const middle = document.querySelector('[data-idx="1"]')
    const result = µ('[data-idx="1"]', { prev: '' })
    // result holds the previous sibling — compare via data-idx
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.dataset.idx).toBe('0')
  })

  it('skips siblings that do not match an optional selector', () => {
    // Traverse from item[2] backwards looking for .first
    const result = µ('[data-idx="2"]', { prev: '.first' })
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.classList.contains('first')).toBe(true)
  })
})

describe('next command', () => {
  it('returns the next sibling element', () => {
    const result = µ('[data-idx="0"]', { next: '' })
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.dataset.idx).toBe('1')
  })

  it('skips siblings that do not match an optional selector', () => {
    const result = µ('[data-idx="0"]', { next: '.last' })
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.classList.contains('last')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Traversal — parents
// ---------------------------------------------------------------------------

describe('parents command', () => {
  it('returns an array of all ancestor elements', () => {
    const result = µ('#inner', { parents: '' })
    expect(Array.isArray(result)).toBe(true)
    // #inner → #wrapper → #root → body → html
    expect(result.length).toBeGreaterThanOrEqual(3)
  })

  it('filters ancestors by selector', () => {
    const result = µ('#inner', { parents: '#root' })
    expect(Array.isArray(result)).toBe(true)
    result.forEach(el => expect(el.id).toBe('root'))
  })
})

// ---------------------------------------------------------------------------
// Traversal — childs
// ---------------------------------------------------------------------------

describe('childs command', () => {
  it('returns all direct HTMLElement children', () => {
    µ('#list', { childs: '' })
    // After childs, the internal selection becomes an array; we test via each
    const collected = []
    µ('#list', { childs: '', each: el => collected.push(el) })
    expect(collected.length).toBe(3)
  })

  it('filters children by selector', () => {
    const collected = []
    µ('#list', { childs: '.first', each: el => collected.push(el) })
    expect(collected.length).toBe(1)
    expect(collected[0].classList.contains('first')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// Traversal — siblings / siblingsAll
// ---------------------------------------------------------------------------

describe('siblings command', () => {
  it('returns all siblings excluding the element itself', () => {
    const result = µ('[data-idx="1"]', { siblings: '' })
    // Result is an array marked via µicro attribute trick
    // We verify via each
    const collected = []
    µ('[data-idx="1"]', { siblings: '', each: el => collected.push(el.dataset.idx) })
    expect(collected).not.toContain('1')
    expect(collected).toContain('0')
    expect(collected).toContain('2')
  })
})

describe('siblingsAll command', () => {
  it('returns all siblings including the element itself', () => {
    const collected = []
    µ('[data-idx="1"]', { siblingsAll: '', each: el => collected.push(el.dataset.idx) })
    expect(collected).toContain('1')
    expect(collected).toContain('0')
    expect(collected).toContain('2')
  })
})

// ---------------------------------------------------------------------------
// Traversal — first / last (on NodeList)
// ---------------------------------------------------------------------------

describe('first command', () => {
  it('returns the first element of a NodeList', () => {
    const result = µ('/[data-idx]/', { first: null })
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.dataset.idx).toBe('0')
  })

  it('returns the first element matching a selector', () => {
    const result = µ('/[data-idx]/', { first: '.middle' })
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.classList.contains('middle')).toBe(true)
  })
})

describe('last command', () => {
  it('returns the last element of a NodeList', () => {
    const result = µ('/[data-idx]/', { last: null })
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.dataset.idx).toBe('2')
  })

  it('returns the last element matching a selector', () => {
    const result = µ('/[data-idx]/', { last: '.middle' })
    expect(result).toBeInstanceOf(HTMLElement)
    expect(result.classList.contains('middle')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// filter command
// ---------------------------------------------------------------------------

describe('filter command', () => {
  it('filters a NodeList to matching elements', () => {
    const collected = []
    µ('/[data-idx]/', { filter: '.first', each: el => collected.push(el) })
    expect(collected.length).toBe(1)
    expect(collected[0].classList.contains('first')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// children command (filtered children of a single element)
// ---------------------------------------------------------------------------

describe('children command', () => {
  it('returns all children of a single element', () => {
    const collected = []
    µ('#list', { children: '', each: el => collected.push(el) })
    expect(collected.length).toBe(3)
  })

  it('filters children by selector', () => {
    const collected = []
    µ('#list', { children: '.last', each: el => collected.push(el) })
    expect(collected.length).toBe(1)
    expect(collected[0].classList.contains('last')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
// wrap command
// ---------------------------------------------------------------------------

describe('wrap command', () => {
  it('wraps a single element inside a clone of the wrapper', () => {
    const wrapEl = document.createElement('section')
    µ('#para', { wrap: wrapEl })
    const para = document.getElementById('para')
    expect(para.parentElement.tagName).toBe('SECTION')
  })
})

// ---------------------------------------------------------------------------
// after command
// ---------------------------------------------------------------------------

describe('after command', () => {
  it('inserts an element immediately after the current element', () => {
    const newNode = document.createElement('hr')
    µ('#para', { after: newNode })
    const para = document.getElementById('para')
    expect(para.nextElementSibling).toBe(newNode)
  })
})

// ---------------------------------------------------------------------------
// on command
// ---------------------------------------------------------------------------

describe('on command', () => {
  it('attaches an event handler to the element', () => {
    const handler = vi.fn()
    µ('#para', { on: { e: 'click', fn: handler } })
    document.getElementById('para').dispatchEvent(new Event('click'))
    expect(handler).toHaveBeenCalledOnce()
  })

  it('attaches handlers for multiple event names', () => {
    const handler = vi.fn()
    µ('#para', { on: { e: ['mouseenter', 'mouseleave'], fn: handler } })
    const para = document.getElementById('para')
    para.dispatchEvent(new Event('mouseenter'))
    para.dispatchEvent(new Event('mouseleave'))
    expect(handler).toHaveBeenCalledTimes(2)
  })

  it('accepts an array of event configs', () => {
    const click = vi.fn()
    const focus = vi.fn()
    µ('#para', {
      on: [
        { e: 'click', fn: click },
        { e: 'focus', fn: focus },
      ],
    })
    const para = document.getElementById('para')
    para.dispatchEvent(new Event('click'))
    para.dispatchEvent(new Event('focus'))
    expect(click).toHaveBeenCalledOnce()
    expect(focus).toHaveBeenCalledOnce()
  })
})

// ---------------------------------------------------------------------------
// Static — µ.e
// ---------------------------------------------------------------------------

describe('µ.e', () => {
  it('creates a CustomEvent with detail when detail is provided', () => {
    const ev = µ.e('test:event', { value: 42 })
    expect(ev).toBeInstanceOf(CustomEvent)
    expect(ev.detail).toEqual({ value: 42 })
    expect(ev.bubbles).toBe(true)
  })

  it('creates a plain Event when bubbles is false', () => {
    const ev = µ.e('test:event', null, false)
    expect(ev).toBeInstanceOf(Event)
    expect(ev.bubbles).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Static — µ.l
// ---------------------------------------------------------------------------

describe('µ.l', () => {
  it('attaches an event listener to an element', () => {
    const handler = vi.fn()
    const para = document.getElementById('para')
    µ.l(para, 'click', handler)
    para.dispatchEvent(new Event('click'))
    expect(handler).toHaveBeenCalledOnce()
  })
})

// ---------------------------------------------------------------------------
// Static — µ.d
// ---------------------------------------------------------------------------

describe('µ.d', () => {
  it('dispatches an event on the given element', () => {
    const handler = vi.fn()
    const para = document.getElementById('para')
    para.addEventListener('custom:ping', handler)
    µ.d(µ.e('custom:ping'), para)
    expect(handler).toHaveBeenCalledOnce()
  })
})

// ---------------------------------------------------------------------------
// Static — µ.t
// ---------------------------------------------------------------------------

describe('µ.t', () => {
  it('calls preventDefault and stopPropagation and returns the target', () => {
    const para = document.getElementById('para')
    const event = new MouseEvent('click', { bubbles: true })
    const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
    const stopPropagationSpy = vi.spyOn(event, 'stopPropagation')

    // Simulate target by dispatching from para and intercepting
    para.addEventListener('click', e => {
      const result = µ.t(e)
      expect(result).toBeInstanceOf(HTMLElement)
    })
    para.dispatchEvent(event)
    expect(preventDefaultSpy).toHaveBeenCalled()
    expect(stopPropagationSpy).toHaveBeenCalled()
  })

  it('returns the closest ancestor matching the selector', () => {
    const firstItem = document.querySelector('[data-idx="0"]')
    firstItem.addEventListener('click', e => {
      const result = µ.t(e, '#list')
      expect(result.id).toBe('list')
    })
    firstItem.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
})

// ---------------------------------------------------------------------------
// Static — µ.a
// ---------------------------------------------------------------------------

describe('µ.a', () => {
  it('returns Object.entries by default', () => {
    const result = µ.a({ color: 'red', size: 'lg' })
    expect(result).toEqual([['color', 'red'], ['size', 'lg']])
  })

  it('converts a NodeList to an Array with type "array"', () => {
    const nl = document.querySelectorAll('.item')
    const result = µ.a(nl, 'array')
    expect(Array.isArray(result)).toBe(true)
    expect(result.length).toBe(3)
  })

  it('returns Object.keys with type "keys"', () => {
    const result = µ.a({ a: 1, b: 2 }, 'keys')
    expect(result).toEqual(['a', 'b'])
  })

  it('returns Object.values with type "values"', () => {
    const result = µ.a({ a: 1, b: 2 }, 'values')
    expect(result).toEqual([1, 2])
  })

  it('µ.ar is an alias for µ.a', () => {
    expect(µ.ar).toBe(µ.a)
  })
})

// ---------------------------------------------------------------------------
// Static — µ.ax (AJAX)
// ---------------------------------------------------------------------------

describe('µ.ax', () => {
  beforeEach(() => {
    // Stub XMLHttpRequest so no real network calls are made
    vi.stubGlobal('XMLHttpRequest', class {
      open = vi.fn()
      send = vi.fn()
      setRequestHeader = vi.fn()
      status = 200
      responseText = JSON.stringify({ ok: true })
      onload = null
      onerror = null

      constructor() {
        // Trigger onload asynchronously after send() is called
        this.send = vi.fn(() => {
          Promise.resolve().then(() => this.onload && this.onload())
        })
      }
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('resolves with parsed JSON for a successful GET', async () => {
    const result = await µ.ax({ url: '/api/test', method: 'GET' })
    expect(result.response).toEqual({ ok: true })
    expect(result.status).toBe(200)
  })

  it('appends data as query-string for GET requests', async () => {
    let openArgs = []
    vi.stubGlobal('XMLHttpRequest', class {
      open = vi.fn((...args) => { openArgs = args })
      send = vi.fn(() => { Promise.resolve().then(() => this.onload && this.onload()) })
      setRequestHeader = vi.fn()
      status = 200
      responseText = '{}'
      onload = null
      onerror = null
    })

    await µ.ax({ url: '/api/items', method: 'GET', data: { page: '1' } })
    expect(openArgs[1]).toContain('page=1')
  })

  it('rejects with error info when the request fails', async () => {
    vi.stubGlobal('XMLHttpRequest', class {
      open = vi.fn()
      setRequestHeader = vi.fn()
      status = 0
      statusText = 'Network Error'
      responseText = ''
      onload = null
      onerror = null
      send = vi.fn(() => {
        Promise.resolve().then(() => this.onerror && this.onerror())
      })
    })

    await expect(µ.ax({ url: '/api/fail' })).rejects.toMatchObject({
      error: 'Network Error',
      status: 0,
    })
  })
})

// ---------------------------------------------------------------------------
// Window globals
// ---------------------------------------------------------------------------

describe('window globals', () => {
  it('exposes µ on window', () => {
    expect(window.µ).toBe(µ)
  })

  it('registers a composable µ._ext factory after move.js is imported', () => {
    // move.js auto-installs on import, composing onto window.µ._ext. The factory
    // returns the animation methods for a given element.
    expect(typeof µ._ext).toBe('function')
    expect(typeof µ._ext(document.createElement('div')).slideUp).toBe('function')
  })

})

// ---------------------------------------------------------------------------
// html getter
// ---------------------------------------------------------------------------

describe('html — getter', () => {
  it('returns innerHTML when passed null', () => {
    expect(µ('#para', { html: null })).toBe('Hello')
  })

  it('returns first element innerHTML on a NodeList', () => {
    expect(µ('/[data-idx]/', { html: null })).toBe('Item 1')
  })
})

// ---------------------------------------------------------------------------
// text getter
// ---------------------------------------------------------------------------

describe('text — getter', () => {
  it('returns textContent when passed null', () => {
    expect(µ('#para', { text: null })).toBe('Hello')
  })

  it('returns first element textContent on a NodeList', () => {
    expect(µ('/[data-idx]/', { text: null })).toBe('Item 1')
  })
})

// ---------------------------------------------------------------------------
// classes — getters
// ---------------------------------------------------------------------------

describe('classes — getter (null)', () => {
  it('returns all classes as an array', () => {
    const result = µ('.first', { classes: null })
    expect(Array.isArray(result)).toBe(true)
    expect(result).toContain('item')
    expect(result).toContain('first')
  })

  it('returns class array from the first element of a NodeList', () => {
    const result = µ('/[data-idx]/', { classes: null })
    expect(Array.isArray(result)).toBe(true)
    expect(result).toContain('first')
  })
})

describe('classes — getter ({ has })', () => {
  it('returns true when the class is present', () => {
    expect(µ('.first', { classes: { has: 'first' } })).toBe(true)
  })

  it('returns false when the class is absent', () => {
    expect(µ('.first', { classes: { has: 'missing' } })).toBe(false)
  })
})

describe('classes — getter ({ list })', () => {
  it('returns class array via explicit list key', () => {
    const result = µ('.first', { classes: { list: null } })
    expect(Array.isArray(result)).toBe(true)
    expect(result).toContain('item')
  })
})

// ---------------------------------------------------------------------------
// attr — shorthand getter / setter
// ---------------------------------------------------------------------------

describe('attr — shorthand getter ({ name: null })', () => {
  it('returns a single attribute value', () => {
    expect(µ('[data-idx="0"]', { attr: { 'data-idx': null } })).toBe('0')
  })

  it('returns an object when multiple attributes are read', () => {
    const result = µ('[data-idx="0"]', { attr: { 'data-idx': null, class: null } })
    expect(typeof result).toBe('object')
    expect(result['data-idx']).toBe('0')
    expect(result.class).toContain('item')
  })

  it('returns null for a non-existent attribute', () => {
    expect(µ('#para', { attr: { 'data-missing': null } })).toBeNull()
  })
})

describe('attr — shorthand setter ({ name: value })', () => {
  it('sets an attribute on a single element', () => {
    µ('#para', { attr: { role: 'note' } })
    expect(document.getElementById('para').getAttribute('role')).toBe('note')
  })

  it('sets multiple attributes in one call', () => {
    µ('#para', { attr: { role: 'note', 'aria-label': 'test' } })
    const el = document.getElementById('para')
    expect(el.getAttribute('role')).toBe('note')
    expect(el.getAttribute('aria-label')).toBe('test')
  })
})

describe('attr — explicit get / has now return values', () => {
  it('get returns the attribute value', () => {
    expect(µ('[data-idx="1"]', { attr: { get: 'data-idx' } })).toBe('1')
  })

  it('has returns true when attribute exists', () => {
    expect(µ('[data-idx="0"]', { attr: { has: 'data-idx' } })).toBe(true)
  })

  it('has returns false when attribute is absent', () => {
    expect(µ('[data-idx="0"]', { attr: { has: 'data-nope' } })).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Mode Move extension (µ._ext) — integration
// ---------------------------------------------------------------------------

describe('Mode Move extension', () => {
  beforeEach(() => { µ._ext = install })

  it('merges animation methods into the dispatch table', () => {
    // Selecting with no command still works while _ext is installed.
    expect(µ('#para')).toBeInstanceOf(HTMLElement)
  })

  it('offset getter returns { top, left }', () => {
    const result = µ('#para', { offset: null })
    expect(result).toMatchObject({ top: expect.any(Number), left: expect.any(Number) })
  })

  it('pos getter returns { top, left }', () => {
    const result = µ('#para', { pos: null })
    expect(result).toMatchObject({ top: expect.any(Number), left: expect.any(Number) })
  })

  it('slideUp resolves and hides the element', async () => {
    const para = document.getElementById('para')
    // µ returns the slideUp Promise (non-undefined short-circuits the dispatch).
    await µ('#para', { slideUp: { t: 0 } })
    expect(para.style.display).toBe('none')
  })

  it('slideUp fires its completion callback', async () => {
    const fn = vi.fn()
    await new Promise(resolve => {
      µ('#para', { slideUp: { t: 0, fn: () => { fn(); resolve() } } })
    })
    expect(fn).toHaveBeenCalledOnce()
  })

  it("offset 'get' sentinel matches the null form", () => {
    const a = µ('#para', { offset: null })
    const b = µ('#para', { offset: 'get' })
    expect(b).toEqual(a)
    expect(b).toMatchObject({ top: expect.any(Number), left: expect.any(Number) })
  })

  it('dispatches every animation key and returns one awaitable promise', async () => {
    const para = document.getElementById('para')
    const result = µ('#para', { fadeOut: { t: 0 }, fadeIn: { t: 0 }, _fadeOut: { t: 0 } })
    // Not cut after the first animation — µ returns a single thenable.
    expect(typeof result?.then).toBe('function')
    await result
    // Runs in author order; final state is the last animation (fadeOut → hidden).
    expect(para.style.display).toBe('none')
  })
})

// ---------------------------------------------------------------------------
// v-next: 'get' / null read sentinel (dispatch level only)
// ---------------------------------------------------------------------------

describe("read sentinel ('get' / null)", () => {
  it("html: 'get' reads innerHTML like html: null", () => {
    expect(µ('#para', { html: 'get' })).toBe('Hello')
    expect(µ('#para', { html: null })).toBe('Hello')
  })

  it("text: 'get' reads textContent", () => {
    expect(µ('#para', { text: 'get' })).toBe('Hello')
  })

  it("attr: { name: 'get' } is NOT a sentinel — it SETS the attribute", () => {
    const form = document.createElement('form')
    document.body.appendChild(form)
    µ(form, { attr: { method: 'get' } })
    expect(form.getAttribute('method')).toBe('get')
    document.body.removeChild(form)
  })
})

// ---------------------------------------------------------------------------
// v-next: template-based parser (whitespace-preserving, wrapper-free)
// ---------------------------------------------------------------------------

describe('template parser', () => {
  it('parses a bare <tr> without dropping it (template context)', () => {
    const el = µ('<tr><td>a</td></tr>')
    expect(el).toBeInstanceOf(HTMLTableRowElement)
    expect(el.querySelector('td').textContent).toBe('a')
  })

  it('returns a DocumentFragment for multi-root HTML', () => {
    const el = µ('<span>a</span><span>b</span>')
    expect(el).toBeInstanceOf(DocumentFragment)
    expect(el.childElementCount).toBe(2)
  })

  it('preserves internal newlines/whitespace in HTML', () => {
    const el = µ('<pre>a\n  b</pre>')
    expect(el).toBeInstanceOf(HTMLPreElement)
    expect(el.textContent).toBe('a\n  b')
  })

  it('trims only the outer whitespace of an HTML string', () => {
    const el = µ('\n  <b>x</b>\n')
    expect(el).toBeInstanceOf(HTMLElement)
    expect(el.tagName).toBe('B')
  })
})
