/**
 * 2.3.0 — the sand sweep, Mode Move (REPORT A2, A5, A6, B9, B10, B11).
 * The import registers move on the page's core (composition), so these tests go
 * through the same path as a real page — including the set fan-out.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import µ from '../src/mode.js'
import '../src/move.js'

const mk = h => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d }
const settled = p => Promise.race([p.then(() => 'resolved', () => 'rejected'), new Promise(r => setTimeout(() => r('pending'), 60))])
afterEach(() => { document.body.innerHTML = '' })

describe('A2 / D1 — move iterates sets', () => {
  let d
  beforeEach(() => { d = mk('<i class="c">1</i><i class="c">2</i><i class="c">3</i>') })
  it('fadeOut on a set settles and hides every element', async () => {
    const r = µ(['/.c/', d], { fadeOut: { t: 0 } })
    expect(await settled(r)).toBe('resolved')
    expect([...d.children].every(e => e.style.display === 'none')).toBe(true)
  })
  it('the callback runs once per element', async () => {
    let n = 0
    await µ(['/.c/', d], { delay: { t: 0, fn: () => n++ } })
    expect(n).toBe(3)
  })
  it('an array target fans out too', async () => {
    await µ([...d.children], { slideUp: { t: 0 } })
    expect([...d.children].every(e => e.style.display === 'none')).toBe(true)
  })
  it('reads answer from the first element (offset / pos), no throw', () => {
    expect(µ(['/.c/', d], { offset: null })).toMatchObject({ top: expect.any(Number), left: expect.any(Number) })
    expect(µ(['/.c/', d], { pos: null })).toMatchObject({ top: expect.any(Number) })
  })
  it('the queue is per ELEMENT: an array and a NodeList over the same element share it', async () => {
    const a = d.firstChild, log = []
    const p1 = µ([a], { delay: { t: 20, fn: () => log.push('first') } })
    const p2 = µ(['/.c:first-child/', d], { delay: { t: 0, fn: () => log.push('second') } })   // a NodeList holding the same element
    await Promise.all([p1, p2])
    expect(log).toEqual(['first', 'second'])
  })
  it('an empty set is a silent no-op', () => {
    expect(() => µ('/.none/', { fadeOut: { t: 0 } })).not.toThrow()
  })
})

describe('A5 — stop({ clear }) empties the real queue', () => {
  it('a queued item never runs, and a new one runs alone', async () => {
    const el = mk('<p></p>').firstChild, log = []
    µ(el, { delay: { t: 30, fn: () => log.push('inflight') } })
    µ(el, { delay: { t: 0, fn: () => log.push('queued') } })
    µ(el, { stop: { clear: true } })
    await µ(el, { delay: { t: 0, fn: () => log.push('new') } })
    await new Promise(r => setTimeout(r, 50))
    expect(log).not.toContain('queued')
    expect(log.filter(x => x === 'new')).toHaveLength(1)
  })
})

describe('A6 — the queue always advances', () => {
  it('a throwing fn rejects ITS entry; the next one runs', async () => {
    const el = mk('<p></p>').firstChild
    const bad = µ(el, { delay: { t: 0, fn: () => { throw new Error('boom') } } })
    const next = µ(el, { delay: { t: 0 } })
    await expect(bad).rejects.toThrow('boom')
    expect(await settled(next)).toBe('resolved')
  })
  it('animate: null rejects; the queue is not poisoned', async () => {
    const el = mk('<p></p>').firstChild
    const bad = µ(el, { animate: null })
    await expect(bad).rejects.toBeTruthy()
    expect(await settled(µ(el, { fadeOut: { t: 0 } }))).toBe('resolved')
  })
  it('a throwing callback in the CSS-transition family rejects and advances', async () => {
    const el = mk('<p></p>').firstChild
    const bad = µ(el, { fadeOut: { t: 0, fn: () => { throw new Error('cb') } } })
    await expect(bad).rejects.toThrow('cb')
    expect(await settled(µ(el, { fadeIn: { t: 0 } }))).toBe('resolved')
  })
})

describe('B9 / D10 — a paused tween can be stopped, and it settles', () => {
  let raf
  beforeEach(() => { raf = globalThis.requestAnimationFrame; globalThis.requestAnimationFrame = () => 1 })   // frames never come: the tween stays in flight
  afterEach(() => { globalThis.requestAnimationFrame = raf })
  it('pause → stop settles the promise and resume does not resurrect it', async () => {
    const el = mk('<p style="width:0px"></p>').firstChild
    const r = µ(el, { animate: { props: { width: 100 }, t: 1000 } })
    µ(el, { pause: {} })
    µ(el, { stop: {} })
    expect(await settled(r)).toBe('resolved')
    let ran = false; globalThis.requestAnimationFrame = () => { ran = true; return 1 }
    µ(el, { resume: {} })
    expect(ran).toBe(false)
  })
})

describe('B10 — easing accepts `easing` and `e`', () => {
  let raf, frames
  beforeEach(() => { raf = globalThis.requestAnimationFrame; frames = []; globalThis.requestAnimationFrame = f => frames.push(f) })
  afterEach(() => { globalThis.requestAnimationFrame = raf })
  const at25 = cfg => {
    frames.length = 0                                // drop the previous tween's pending frame
    const el = mk('<p style="width:0px"></p>').firstChild
    µ(el, { animate: { props: { width: 100 }, t: 100, ...cfg } })
    frames.shift()(1); frames.shift()(26)      // rAF timestamps are never 0
    return parseFloat(el.style.width)
  }
  it('e: "linear" is honoured (25 at p = .25), like easing: "linear"', () => {
    expect(at25({ e: 'linear' })).toBeCloseTo(25)
    expect(at25({ easing: 'linear' })).toBeCloseTo(25)
    expect(at25({})).toBeCloseTo(14.64, 1)          // default swing
  })
})

describe('B11 — slideUp is idempotent', () => {
  it('slideUp twice, then slideDown restores the real display', async () => {
    const el = mk('<p style="display:flex"></p>').firstChild
    await µ(el, { slideUp: { t: 0 } })
    await µ(el, { slideUp: { t: 0 } })
    await µ(el, { slideDown: { t: 0 } })
    expect(el.style.display).toBe('flex')
  })
})
