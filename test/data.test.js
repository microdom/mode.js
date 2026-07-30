/**
 * Mode Data — columnar store with triple diff + atom-protocol cells
 * Environment: jsdom (via Vitest)
 */

import { describe, expect, it, vi } from 'vitest'
import DataStore from '../src/data.js'

const feed = (fields, values) => ({ fields, values })

describe('Mode Data — diff levels', () => {
  it('Level 1: an identical payload produces no notifications', () => {
    const s = new DataStore('id')
    const p = feed(['id', 'px'], [[1, 10], [2, 20]])
    s.update(p)
    const cb = vi.fn()
    s.subscribe(1, cb)
    s.update(feed(['id', 'px'], [[1, 10], [2, 20]])) // same content
    expect(cb).not.toHaveBeenCalled()
  })

  it('Level 2/3: only the changed row and only its changed fields notify', () => {
    const s = new DataStore('id')
    s.update(feed(['id', 'px', 'qty'], [[1, 10, 100], [2, 20, 200]]))
    const cb1 = vi.fn(), cb2 = vi.fn()
    s.subscribe(1, cb1)
    s.subscribe(2, cb2)
    s.update(feed(['id', 'px', 'qty'], [[1, 11, 100], [2, 20, 200]])) // only row 1 px
    expect(cb2).not.toHaveBeenCalled()
    expect(cb1).toHaveBeenCalledTimes(1)
    expect(cb1).toHaveBeenCalledWith({ px: 11 })                       // only px
  })

  it('column reorder with unchanged values → no notifications', () => {
    const s = new DataStore('id')
    s.update(feed(['id', 'px', 'qty'], [[1, 10, 100]]))
    const cb = vi.fn()
    s.subscribe(1, cb)
    s.update(feed(['id', 'qty', 'px'], [[1, 100, 10]])) // columns swapped, same values by name
    expect(cb).not.toHaveBeenCalled()
  })
})

describe('Mode Data — keys, patch, ghosts', () => {
  it('patch normalizes string vs numeric pk to the same row', () => {
    const s = new DataStore('id')
    s.update(feed(['id', 'px'], [[1, 10]]))
    s.patch('1', { px: 15 })                 // string key
    expect(s.getValue(1, 'px')).toBe(15)     // numeric read hits the same row
  })

  it('a user field survives a feed that re-injects it', () => {
    const s = new DataStore('id')
    s.update(feed(['id', 'px', 'rank'], [[1, 10, 0]]))
    s.patch(1, { rank: 5 })
    expect(s.getValue(1, 'rank')).toBe(5)
    // feed re-injects the user value → it survives
    s.update(feed(['id', 'px', 'rank'], [[1, 12, 5]]))
    expect(s.getValue(1, 'rank')).toBe(5)
    expect(s.getValue(1, 'px')).toBe(12)
  })

  it('removed rows leave no ghosts', () => {
    const s = new DataStore('id')
    s.update(feed(['id', 'px'], [[1, 10], [2, 20]]))
    s.update(feed(['id', 'px'], [[1, 10]]))   // row 2 gone
    expect(s.getValue(2, 'px')).toBeNull()
    expect(s.rowHashes.has('2')).toBe(false)  // no stale hash
  })
})

describe('Mode Data — cell (atom protocol)', () => {
  it('get / sub(runNow) / set', () => {
    const s = new DataStore('id')
    s.update(feed(['id', 'px'], [[1, 10]]))
    const c = s.cell(1, 'px')
    expect(c.get()).toBe(10)

    const seen = []
    c.sub(v => seen.push(v))                  // runNow → 10
    s.update(feed(['id', 'px'], [[1, 11]]))    // feed change → 11
    c.set(12)                                  // writable cell → patch → 12
    expect(s.getValue(1, 'px')).toBe(12)
    expect(seen).toEqual([10, 11, 12])
  })

  it('cell caching: same instance for the same id/field', () => {
    const s = new DataStore('id')
    s.update(feed(['id', 'px'], [[1, 10]]))
    expect(s.cell(1, 'px')).toBe(s.cell(1, 'px'))
  })
})
