/*!
 * Mode List — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */

const isAtom = x => !!x && typeof x.get === 'function' && typeof x.sub === 'function'
const isList = e => Object.prototype.toString.call(e) === '[object NodeList]' // realm-free

// Per-host cleanup registry (WeakMap: no expandos, entries die with the element)
const _regs = new WeakMap()

function mountList(host, cfg) {
  if (!isAtom(cfg.source)) throw new Error('µ list: source must speak the atom protocol')
  if (typeof cfg.key !== 'function') throw new Error('µ list: key is required')
  if (typeof cfg.mount !== 'function') throw new Error('µ list: mount is required')

  const pool = new Map() // key -> instance

  function render(arr) {
    const next = arr || []
    const seen = new Set()
    const keys = next.map((item, i) => cfg.key(item, i))   // key runs once per item per render

    for (let i = 0; i < next.length; i++) {
      const item = next[i]
      const k = keys[i]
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

    // keyed minimal move: a node already in place is never touched, so focus,
    // selection, media, iframes and transitions survive a render
    const want = keys.map(k => pool.get(k).el)
    const keep = new Set(want)
    for (const n of [...host.childNodes]) if (!keep.has(n)) n.remove()
    let cur = host.firstChild
    for (const n of want) n === cur ? cur = cur.nextSibling : host.insertBefore(n, cur)

    if (cfg.empty) cfg.empty(host, next)
  }

  // subscribe silently, then render: a failing first render leaves no live subscription
  const off = cfg.source.sub(render, false)
  try { render(cfg.source.get()) } catch (e) { off(); throw e }

  return () => {
    off()
    for (const inst of pool.values()) cfg.unmount?.(inst, inst._data)
    pool.clear()
  }
}

// composes with any previously registered extension; warns if the core is missing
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
      if (!host || !cfg) return
      const rec = _regs.get(host) || {}
      rec.list?.()                   // re-bind on the same host: release the previous one
      rec.list = mountList(host, cfg)
      _regs.set(host, rec)
    }
    return base
  }
  return true
}
// the core by fingerprint (a function with l, e, d), µdom first: a foreign µdom doesn't hide a sane µ
const isCore = c => typeof c === 'function' && !!(c.l && c.e && c.d)
register(typeof window !== 'undefined' ? [window.µdom, window.µ].find(isCore) : undefined)

export { mountList as list, register }
