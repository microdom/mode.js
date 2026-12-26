/**
 * 2.3.0 — the sand sweep, reactive side and µ.ax (REPORT A4, A7, B1–B5, C-7, C-8, Tier D).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import µ from '../src/mode.js'
import '../src/list.js'
import { atom, computed, effect } from '../src/atom.js'
import DataStore from '../src/data.js'

const mk = h => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d }
afterEach(() => { document.body.innerHTML = '' })
// re-thrown subscriber errors surface asynchronously; collect them instead of failing the run
const catchAsync = () => {
  const errs = [], h = e => { errs.push(e.message ?? e); return true }
  const prev = globalThis.onerror; process.removeAllListeners('uncaughtException')
  process.on('uncaughtException', h)
  return { errs, done: () => { process.off('uncaughtException', h); globalThis.onerror = prev } }
}
const tick = () => new Promise(r => setTimeout(r, 0))

describe('A4 / D2 — list: keyed minimal move', () => {
  const setup = () => {
    const host = mk('').appendChild(document.createElement('ul'))
    const src = atom([1, 2, 3])
    µ(host, { list: { source: src, key: n => n, mount: n => ({ el: µ(`<li>${n}<input></li>`) }) } })
    const log = []
    const mo = new MutationObserver(rs => rs.forEach(r => log.push(r.removedNodes.length + r.addedNodes.length)))
    mo.observe(host, { childList: true })
    return { host, src, log, flush: async () => { await tick(); mo.takeRecords().forEach(r => log.push(r.removedNodes.length + r.addedNodes.length)); return log.reduce((a, b) => a + b, 0) } }
  }
  it('an unchanged render touches no node', async () => {
    const { src, flush } = setup()
    src.set(src.get().slice())
    expect(await flush()).toBe(0)
  })
  it('a node that does not move keeps focus', async () => {
    const { host, src } = setup()
    const input = host.children[0].querySelector('input'); input.focus()
    src.set([1, 3, 2])                      // 1 stays in place
    expect(document.activeElement).toBe(input)
    expect([...host.children].map(e => e.textContent)).toEqual(['1', '3', '2'])
  })
  it('removing an item removes only that node', async () => {
    const { host, src, flush } = setup()
    const keep = [...host.children]
    src.set([1, 3])
    expect(await flush()).toBe(1)
    expect([...host.children]).toEqual([keep[0], keep[2]])
  })
  it('foreign host children are removed on render (documented)', () => {
    const host = mk('<ul><li>old</li></ul>').firstChild, src = atom(['a'])
    µ(host, { list: { source: src, key: x => x, mount: x => ({ el: µ(`<li>${x}</li>`) }) } })
    expect(host.textContent).toBe('a')
  })
})

describe('C-7 — list assorted', () => {
  it('a failing first render leaves no live subscription', () => {
    const host = mk(''), src = atom([1]); let mounts = 0
    expect(() => µ(host, { list: { source: src, key: x => x, mount: () => { mounts++; throw new Error('m') } } })).toThrow('m')
    src.set([2])
    expect(mounts).toBe(1)
  })
  it('key runs once per item per render', () => {
    const host = mk(''), src = atom([1, 2]), key = vi.fn(x => x)
    µ(host, { list: { source: src, key, mount: x => ({ el: µ(`<i>${x}</i>`) }) } })
    expect(key).toHaveBeenCalledTimes(2)
    src.set([2, 1]); expect(key).toHaveBeenCalledTimes(4)
  })
  it('duplicate keys collapse to one node (documented: keys must be unique)', () => {
    const host = mk(''), src = atom(['a', 'a', 'b'])
    µ(host, { list: { source: src, key: x => x, mount: x => ({ el: µ(`<i>${x}</i>`) }) } })
    expect(host.textContent).toBe('ab')
  })
  it('list: null does not throw', () => {
    expect(() => µ(mk(''), { list: null })).not.toThrow()
  })
})

describe('A7 / D3 — subscriber isolation', () => {
  it('atom: a throwing subscriber starves nobody; set() does not throw', async () => {
    const t = catchAsync()
    const a = atom(1), seen = []
    a.sub(() => { throw new Error('bad') }, false); a.sub(v => seen.push(v), false)
    expect(() => a.set(2)).not.toThrow()
    expect(seen).toEqual([2])
    await tick(); t.done()
    expect(t.errs).toContain('bad')
  })
  it('DataStore: a throwing subscriber starves nobody, and the same payload can be re-sent', async () => {
    const t = catchAsync()
    const s = new DataStore(), seen = []
    s.update({ fields: ['id', 'v'], values: [[1, 'a'], [2, 'b']] })
    s.subscribe(1, () => { throw new Error('row1') }); s.subscribe(2, c => seen.push(c.v))
    expect(() => s.update({ fields: ['id', 'v'], values: [[1, 'A'], [2, 'B']] })).not.toThrow()
    expect(seen).toEqual(['B'])
    await tick(); t.done()
    expect(t.errs).toContain('row1')
  })
})

describe('B1–B5 / D6 — DataStore is honest', () => {
  it('B1: a schema change with equal values is ingested', () => {
    const s = new DataStore()
    s.update({ fields: ['id', 'a'], values: [[1, 'x']] })
    s.update({ fields: ['id', 'z'], values: [[1, 'x']] })
    expect(s.fields).toEqual(['id', 'z']); expect(s.getValue(1, 'z')).toBe('x')
  })
  it('B2: the feed wins — an identical resend overwrites a patch', () => {
    const s = new DataStore(), p = { fields: ['id', 'a'], values: [[1, 'x']] }
    s.update(p); s.patch(1, { a: 'L' }); s.update({ fields: ['id', 'a'], values: [[1, 'x']] })
    expect(s.getValue(1, 'a')).toBe('x')
  })
  it('B3: a feed that mutates its payload in place still notifies', () => {
    const s = new DataStore(), p = { fields: ['id', 'a'], values: [[1, 'x']] }, ch = []
    s.update(p); s.subscribe(1, c => ch.push(c))
    p.values[0][1] = 'y'; s.update(p)
    expect(ch).toEqual([{ a: 'y' }])
  })
  it('B3: patch never writes into the caller\'s array', () => {
    const s = new DataStore(), p = { fields: ['id', 'a'], values: [[1, 'x']] }
    s.update(p); s.patch(1, { a: 'L' })
    expect(p.values[0][1]).toBe('x')
  })
  it('B4: a removed row notifies null and its cells/subscriptions are pruned', () => {
    const s = new DataStore(), got = []
    s.update({ fields: ['id', 'a'], values: [[1, 'x'], [2, 'y']] })
    const c = s.cell(2, 'a'); c.sub(v => got.push(v), false)
    s.update({ fields: ['id', 'a'], values: [[1, 'x']] })
    expect(got).toEqual([null]); expect(c.get()).toBe(null)
    expect(s.subscriptions.has('2')).toBe(false)
    expect(s.cell(2, 'a')).not.toBe(c)
  })
  it('B4: a removed field notifies null', () => {
    const s = new DataStore(), got = []
    s.update({ fields: ['id', 'a', 'b'], values: [[1, 'x', 'q']] })
    s.cell(1, 'b').sub(v => got.push(v), false)
    s.update({ fields: ['id', 'a'], values: [[1, 'x']] })
    expect(got).toEqual([null])
  })
  it('B5: cell keys do not collide', () => {
    const s = new DataStore()
    s.update({ fields: ['id', 'c', 'b c'], values: [['a b', 'C1', 'X'], ['a', 'Y', 'C2']] })
    expect(s.cell('a b', 'c')).not.toBe(s.cell('a', 'b c'))
  })
})

describe('Tier D — atom semantics', () => {
  it('computed evaluates its getter once at creation', () => {
    const a = atom(1), g = vi.fn(() => a.get() * 2)
    const c = computed(g, [a])
    expect(g).toHaveBeenCalledTimes(1); expect(c.get()).toBe(2)
    a.set(2); expect(g).toHaveBeenCalledTimes(2); expect(c.get()).toBe(4)
  })
  it('effect: stop twice runs the cleanup once', () => {
    const a = atom(1), cl = vi.fn()
    const stop = effect(() => cl, [a])
    stop(); stop()
    expect(cl).toHaveBeenCalledTimes(1)
  })
  it('effect: a re-run that throws does not call the old cleanup again', async () => {
    const t = catchAsync()
    const a = atom(1), cl = vi.fn(); let n = 0
    effect(() => { n++; if (n === 2) throw new Error('rerun'); return cl }, [a])
    a.set(2); a.set(3)
    await tick(); t.done()
    expect(cl).toHaveBeenCalledTimes(1)
  })
})

describe('C-8 — µ.ax always settles', () => {
  const xhrs = []
  class FakeXHR { constructor() { xhrs.push(this) } open() {} setRequestHeader() {} send() {} }
  it.each(['ontimeout', 'onabort', 'onerror'])('%s rejects the promise', async ev => {
    const real = globalThis.XMLHttpRequest; globalThis.XMLHttpRequest = FakeXHR
    const p = µ.ax({ url: '/x', timeout: 10 })
    xhrs.at(-1)[ev]()
    globalThis.XMLHttpRequest = real
    await expect(p).rejects.toMatchObject({ status: undefined })
  })
})
