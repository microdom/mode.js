/*!
 * Mode Atom — mode.js family · MIT
 * (c) 2025 Silvio Corigliano · https://microdom.dev/mode-js
 */

export function atom(initial) {
  let v = initial
  const subs = new Set()

  function get() { return v }

  function set(next) {
    if (Object.is(v, next)) return
    v = next
    // a throwing subscriber doesn't starve the others: its error is re-thrown asynchronously
    subs.forEach(fn => { try { fn(v) } catch (e) { queueMicrotask(() => { throw e }) } })
  }

  function update(fn) { set(fn(v)) }
  const upd = update

  function sub(fn, runNow = true) {
    subs.add(fn)
    if (runNow) fn(v)
    return () => subs.delete(fn)
  }

  return { get, set, update, upd, sub }
}

export function computed(getter, deps) {
  const out = atom(getter())                       // the getter runs once at creation
  const off = deps.map(d => d.sub(() => out.set(getter()), false))
  out.dispose = () => off.forEach(f => f())
  return out
}

export function effect(fn, deps) {
  let cleanup = fn()
  // a cleanup runs at most once: it is dropped as soon as it is called
  const clean = () => { const c = cleanup; cleanup = undefined; if (typeof c === 'function') c() }
  const off = deps.map(d => d.sub(() => { clean(); cleanup = fn() }, false))
  return () => { clean(); off.forEach(f => f()) }
}
