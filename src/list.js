/*!
 * Mode List — Microdom Mode (mode.js family)
 * MIT License — Copyright (c) 2025 Silvio Corigliano
 *
 * Keyed list rendering with lifecycle: nodes keep their identity — a changed
 * item gets update, a new one gets mount, a removed one gets unmount, and
 * reordered items are MOVED without being recreated.
 *
 * Installable: importing this module registers the helper on µ._ext
 * (composing with previous extensions, e.g. Mode Move). From then on:
 *
 *   µ('#books', { list: {
 *     source: booksAtom,          // atom protocol { get, sub } — array
 *     key:    b => b.id,          // stable identity per item
 *     mount(item)  { ... return { el, update(next){}, unmount(){} } },
 *     update(inst, next, prev) { ... },   // optional
 *     unmount(inst) { ... },              // optional
 *     empty(host, arr) { ... },           // optional
 *   }})
 */

const isAtom = x => !!x && typeof x.get === 'function' && typeof x.sub === 'function'
const isList = e => NodeList.prototype.isPrototypeOf(e)

// Per-host cleanup registry — a WeakMap keyed by the host element (no expando
// on the node; entries die with the element), mirroring the core's _µregs.
const _regs = new WeakMap()

function mountList(host, cfg) {
  if (!isAtom(cfg.source)) throw new Error('µ list: source must speak the atom protocol')
  if (typeof cfg.key !== 'function') throw new Error('µ list: key is required')
  if (typeof cfg.mount !== 'function') throw new Error('µ list: mount is required')

  const pool = new Map() // key -> instance

  function render(arr) {
    const next = arr || []
    const seen = new Set()

    for (let i = 0; i < next.length; i++) {
      const item = next[i]
      const k = cfg.key(item, i)
      seen.add(k)
      let inst = pool.get(k)
      if (!inst) {
        inst = cfg.mount(item, i)
        if (!inst || !inst.el) throw new Error('µ list: mount must return { el, ... }')
        pool.set(k, inst)
        inst._data = item
      } else {
        cfg.update?.(inst, item, inst._data)
        inst._data = item
      }
    }

    for (const [k, inst] of pool.entries()) {
      if (seen.has(k)) continue
      cfg.unmount?.(inst, inst._data)
      pool.delete(k)
    }

    const frag = document.createDocumentFragment()
    for (let i = 0; i < next.length; i++) frag.appendChild(pool.get(cfg.key(next[i], i)).el)
    host.replaceChildren(frag)

    if (cfg.empty) cfg.empty(host, next)
  }

  const off = cfg.source.sub(render)

  return () => {
    off()
    for (const inst of pool.values()) cfg.unmount?.(inst, inst._data)
    pool.clear()
  }
}

// Auto-install: composes with the previous µ._ext (Move or others).
// Guarded: if the core is missing or not a function, warn instead of throwing.
function register(core) {
  if (typeof core !== 'function') {
    console.warn('[Mode List] mode.js core not found — extension not installed.')
    return false
  }
  const prev = core._ext
  core._ext = (_el) => {
    const base = typeof prev === 'function' ? prev(_el) : {}
    base.list = (cfg) => {
      const host = isList(_el) || Array.isArray(_el) ? _el[0] : _el
      if (!host) return
      const rec = _regs.get(host) || {}
      rec.list?.()                   // re-bind on the same host: release the previous one
      rec.list = mountList(host, cfg)
      _regs.set(host, rec)
    }
    return base
  }
  return true
}
register(typeof window !== 'undefined' ? window.µ : undefined)

export { mountList as list, register }
