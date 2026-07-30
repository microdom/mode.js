/**
 * Mode List — keyed rendering with lifecycle
 * Environment: jsdom (via Vitest)
 */

import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import µ from '../src/mode.js'
import '../src/list.js'          // the import IS the installation (registers on µ._ext)
import { atom } from '../src/atom.js'

let host
beforeEach(() => {
  host = document.createElement('ul')
  host.id = 'host'
  document.body.appendChild(host)
})
afterEach(() => { document.body.removeChild(host) })

function cfg(source, spies = {}) {
  return {
    source,
    key: item => item.id,
    mount: item => {
      const el = document.createElement('li')
      el.textContent = item.n
      return { el, update(next) { el.textContent = next.n } }
    },
    update: (inst, next) => { inst.update(next); spies.update?.(next) },
    unmount: (inst, data) => spies.unmount?.(data),
    empty: (h, arr) => spies.empty?.(arr),
  }
}

describe('Mode List', () => {
  it('mounts N items', () => {
    const src = atom([{ id: 1, n: 'a' }, { id: 2, n: 'b' }, { id: 3, n: 'c' }])
    µ('#host', { list: cfg(src) })
    expect(host.children.length).toBe(3)
    expect([...host.children].map(li => li.textContent)).toEqual(['a', 'b', 'c'])
  })

  it('keyed update preserves node identity', () => {
    const src = atom([{ id: 1, n: 'a' }, { id: 2, n: 'b' }])
    µ('#host', { list: cfg(src) })
    const firstNode = host.children[0]
    src.set([{ id: 1, n: 'A' }, { id: 2, n: 'b' }])
    expect(host.children[0]).toBe(firstNode)          // same DOM node
    expect(host.children[0].textContent).toBe('A')    // updated in place
  })

  it('reorder MOVES nodes without recreating them', () => {
    const src = atom([{ id: 1, n: 'a' }, { id: 2, n: 'b' }])
    µ('#host', { list: cfg(src) })
    const nodeA = host.children[0]
    const nodeB = host.children[1]
    src.set([{ id: 2, n: 'b' }, { id: 1, n: 'a' }])
    expect(host.children[0]).toBe(nodeB)
    expect(host.children[1]).toBe(nodeA)
  })

  it('removed item gets unmount', () => {
    const unmount = vi.fn()
    const src = atom([{ id: 1, n: 'a' }, { id: 2, n: 'b' }])
    µ('#host', { list: cfg(src, { unmount }) })
    src.set([{ id: 1, n: 'a' }])
    expect(host.children.length).toBe(1)
    expect(unmount).toHaveBeenCalledWith({ id: 2, n: 'b' })
  })

  it('empty renderer fires on empty array', () => {
    const empty = vi.fn()
    const src = atom([{ id: 1, n: 'a' }])
    µ('#host', { list: cfg(src, { empty }) })
    src.set([])
    expect(host.children.length).toBe(0)
    expect(empty).toHaveBeenLastCalledWith([])
  })

  it('source must speak the atom protocol (throws otherwise)', () => {
    expect(() => µ('#host', { list: { source: [1, 2, 3], key: x => x, mount: () => ({ el: document.createElement('li') }) } }))
      .toThrow(/atom protocol/)
  })
})
