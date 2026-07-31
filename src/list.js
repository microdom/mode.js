/*!
 * Mode List — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */

const isAtom = x => !!x && typeof x.get === 'function' && typeof x.sub === 'function'
const isList = e => NodeList.prototype.isPrototypeOf(e)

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
