/**
 * Composition — importing multiple µ-extensions stacks their vocabularies
 * on a single dispatch, and registration is guarded.
 * Environment: jsdom (via Vitest)
 */

import { describe, expect, it, vi } from 'vitest'
import µ from '../src/mode.js'
import { register as registerList } from '../src/list.js'
import { register as registerMove } from '../src/move.js'
// both imports auto-register (composing) against window.µ on load

describe('compose list + move', () => {
  it('one dispatch exposes both vocabularies', () => {
    const el = document.createElement('div')
    const methods = µ._ext(el)                 // the composed factory
    expect(typeof methods.list).toBe('function')     // from Mode List
    expect(typeof methods.slideUp).toBe('function')  // from Mode Move
    expect(typeof methods.offset).toBe('function')   // from Mode Move
  })

  it('animation + a plain command in the same call', async () => {
    const box = document.createElement('div')
    box.id = 'cbox'
    document.body.appendChild(box)
    const off = µ('#cbox', { offset: null })   // move getter
    expect(off).toMatchObject({ top: expect.any(Number), left: expect.any(Number) })
    await µ('#cbox', { fadeOut: { t: 0 } })     // move animation
    expect(box.style.display).toBe('none')
    document.body.removeChild(box)
  })
})

describe('guarded registration', () => {
  it('register(undefined) returns false and warns — both modules', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(registerList(undefined)).toBe(false)
    expect(registerMove(undefined)).toBe(false)
    expect(warn).toHaveBeenCalledTimes(2)
    expect(warn.mock.calls[0][0]).toMatch(/Mode List.*not found/)
    expect(warn.mock.calls[1][0]).toMatch(/Mode Move.*not found/)
    warn.mockRestore()
  })
})
